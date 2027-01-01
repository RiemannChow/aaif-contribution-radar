import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { batchActive } from './active.mjs';
import {
  config, scopes, classify, itemKey, itemUrl, updatePull, checkState, reviewState,
  fromPublicEvent, fromCommit, interaction, snapshot, publicRepo, event
} from './radar.mjs';

const file = new URL('../site/data.json',import.meta.url);
const delay = ms => new Promise(resolve=>setTimeout(resolve,ms));
const limit = 720;
let budget = limit;

export async function request(path, fetcher=fetch, wait=delay) {
  const searching=path.startsWith('/search/');
  const headers = {Accept:'application/vnd.github+json', 'User-Agent':'aaif-contribution-radar'};
  if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;
  for (let i=0;i<3;i++) {
    if (--budget < 0) throw new Error('request budget exhausted');
    let pause=1200*(i+1);
    try {
      const res=await fetcher('https://api.github.com'+path,{headers,signal:AbortSignal.timeout(22000)});
      if (res.ok) {
        const data=await res.json();
        // Return the final partial response to search() so it can reject
        // the page and preserve the last snapshot for this project.
        if (!searching || !data.incomplete_results || i===2) return data;
      } else {
        const exhausted=res.headers.get('x-ratelimit-remaining')==='0';
        // Search and the endpoints for PR details have separate quotas.
        if (!searching && exhausted) budget=0;
        const retry=Number(res.headers.get('retry-after'))*1000;
        const reset=Number(res.headers.get('x-ratelimit-reset'))*1000-Date.now();
        const limited=searching && (res.status===429 || res.status===403) &&
          (retry>0 || (exhausted && reset>0));
        if (limited) pause=Math.max(pause,retry || reset+1000);
        if (i===2 || pause>65000 || (!limited && res.status<500))
          throw new Error('HTTP '+res.status);
      }
    } catch (err) {
      if (!searching || i===2 || !(err.name==='TimeoutError' || err instanceof TypeError)) throw err;
    }
    await wait(pause);
  }
}

async function pages(path, field, max=10, get=request) {
  const entries=[];
  for (let page=1;page<=max;page++) {
    const res=await get(path+(path.includes('?')?'&':'?')+'per_page=100&page='+page);
    const list=field?res[field]:res;
    if (!Array.isArray(list) || res.incomplete_results) throw new Error('incomplete result');
    entries.push(...list);
    if (list.length<100 || res.total_count<=entries.length) break;
    if (page===max && max!==3) throw new Error('too many results');
  }
  return entries;
}

// GitHub Search returns at most 1,000 hits. Split large ranges into smaller windows.
export async function search(type, query, get=request, scope=scopes[0].query, start, end) {
  const iso=n=>new Date(n).toISOString().slice(0,19)+'Z';
  const range=start==null?'':(type==='issues'?' created:':' author-date:')+iso(start)+'..'+iso(end);
  const scoped=query+' '+scope+(type==='issues'?' is:public':'')+range;
  const path='/search/'+type+'?q='+encodeURIComponent(scoped)+'&per_page=100';
  const first=await get(path+'&page=1');
  if (first.incomplete_results || !Array.isArray(first.items)) throw new Error('incomplete search');
  if (first.total_count>1000) {
    start??=Date.UTC(2008,0);
    end??=Date.now();
    const middle=Math.floor((start+end)/2000)*1000;
    if (middle<=start || middle>=end) throw new Error('unsplittable result');
    return [...await search(type,query,get,scope,start,middle), ...await search(type,query,get,scope,middle+1000,end)];
  }
  const rows=first.items;
  for (let page=2;page<=Math.ceil(first.total_count/100);page++) {
    const res=await get(path+'&page='+page);
    if(res.incomplete_results) throw new Error('incomplete page');
    rows.push(...res.items);
  }
  return rows;
}

function observeCI(row,prior,ci,extra) {
  row.detail.ci=ci;
  const prev=prior?.detail?.ci;
  if (prev && 'blocked' in prev && ci && prev.state!==ci.state) {
    const at=new Date().toISOString();
    extra.push(event('ci_'+ci.state,row.repo,at,row.number+'-'+at,row.title,itemUrl(row)+'/checks',row.id));
  }
}

export async function collect(old, get=request, remaining=()=>budget, batch=get===request ? batchActive : null) {
  const previous=new Map(old.items.map(r=>[r.id,r]));
  const rows=new Map(structuredClone(previous));
  const extra=[...old.events];
  const warnings=new Set();
  const attempt=async (label,run) => {
    try {return await run()} catch (e) {
      if (!warnings.has(label)) console.warn(label+': '+e.message);
      warnings.add(label); return null;
    }
  };
  const {user}=config;
  // One unavailable group should not prevent the others from refreshing.
  // The original snapshot stays in rows and extra until new records arrive.
  const searchAll=async (type,query,source) => {
    const records=[];
    let successful=0;
    for (const scope of scopes) {
      const part=await attempt(scope.id+':'+source,()=>search(type,query,get,scope.query));
      if (part) {
        successful++;
        records.push(...part);
      }
    }
    if (!successful && source==='own') throw new Error('author search failed for all groups');
    return records;
  };
  const own=await searchAll('issues','author:'+user,'own');
  if (!own.length && old.items.length) throw new Error('empty search, preserving last snapshot');
  const activity=await searchAll('issues','involves:'+user,'involvement');
  const reviews=await searchAll('issues','is:pr reviewed-by:'+user,'reviews');
  const touched=new Set();
  for (const x of [...own,...activity,...reviews]) {
    const repo=x.repository_url?.split('/repos/')[1];
    if(!publicRepo(repo)) continue;
    const id=itemKey(repo,x.number);
    if(touched.has(id)) continue;
    touched.add(id);
    const item=classify(x,rows.get(id));
    if(item) rows.set(id,item);
  }
  const commits=await searchAll('commits','author:'+user,'commits');
  extra.push(...commits.map(fromCommit));
  const feed=await attempt('events',()=>pages('/users/'+user+'/events/public',null,3,get));
  if(feed) extra.push(...feed.map(fromPublicEvent));

  // The full history can take several polls. Give new activity first priority,
  // then continue the saved queue in order so older PRs also get checked.
  const daily=!old.refreshed || Date.now()-Date.parse(old.refreshed)>86400000;
  const waiting=new Map((old.deferred?.rows || []).map(({id,history},index)=>[id,{index,history}]));
  const startDaily=daily && !old.deferred?.daily;
  const retryHistory=old.warnings?.some(key=>['comments','reviews','pulls','stages'].includes(key));
  const candidates=[];
  for (const row of rows.values()) {
    const prior=previous.get(row.id);
    const pending=waiting.get(row.id);
    const updated=prior?.updated!==row.updated || prior?.state!==row.state;
    const history=!!(updated || startDaily || pending?.history || retryHistory);
    const active=['open','draft'].includes(row.state);
    if (prior?.state==='closed' && active && !extra.some(e=>e.kind==='reopened'&&e.ref===row.id&&e.at>prior.closed)) {
      extra.push(event('reopened',row.repo,row.updated,row.number+'-'+row.updated,row.title,itemUrl(row),row.id));
    }
    if (!history && !(row.kind==='pr' && row.own && active)) continue;
    if (row.kind!=='pr' && !row.comments) continue;
    const priority=updated && row.own ? 0 : pending ? 1 : history ? 2 : 3;
    candidates.push({row,prior,history,priority,order:pending?.index ?? 0});
  }
  candidates.sort((a,b)=>a.priority-b.priority || a.order-b.order || Date.parse(b.row.updated)-Date.parse(a.row.updated));
  const unchanged=candidates.filter(({row,history})=>!history && row.own && row.kind==='pr' && row.detail?.sha);
  const current=await batch?.(unchanged.map(({row})=>row));
  if (batch===batchActive && unchanged.length)
    console.log('Batched checks for '+current.size+' of '+unchanged.length+' unchanged PRs');
  const queue=candidates.filter(({row,prior})=>{
    const result=current?.get(row.id);
    if (!result) return true;
    row.detail.conflict=result.conflict;
    observeCI(row,prior,result.ci,extra);
    return false;
  });
  let deferred;
  for (const [index,{row,prior,history:changed}] of queue.entries()) {
    if (remaining()<8) {
      warnings.add('budget');
      const rest=queue.slice(index).map(({row,history})=>({id:row.id,history}));
      deferred={daily:daily && rest.some(r=>r.history),rows:rest};
      break;
    }
    const root='/repos/'+row.repo;
    const pull=root+'/pulls/'+row.number;
    if (changed && row.comments) {
      const replies=await attempt('comments',()=>pages(root+'/issues/'+row.number+'/comments',null,10,get));
      if(replies) extra.push(...replies.map(c=>interaction(row,c,'comment')));
    }
    if(row.kind!=='pr') continue;
    const before=row.detail?.sha;
    const pr=await attempt('pulls',()=>get(pull));
    if(!pr) continue;
    if(row.own) {
      updatePull(row,pr);
      // A poll can miss both transitions if a PR returns to its original state.
      // Use GitHub's event IDs and timestamps, not the last edit time.
      if (changed || prior?.state!==row.state || prior?.updated!==row.updated) {
        const history=await attempt('stages',()=>pages(root+'/issues/'+row.number+'/events',null,10,get));
        for (const entry of history || []) {
          if (!['ready_for_review','convert_to_draft'].includes(entry.event)) continue;
          extra.push(event(entry.event,row.repo,entry.created_at,entry.id,
            row.title,itemUrl(row),row.id,entry.actor?.login));
        }
      }
      if(before && before!==row.detail.sha) extra.push(event('push',row.repo,pr.updated_at,
        row.detail.sha,row.title,pr.html_url+'/commits/'+row.detail.sha,row.id,user));
    }
    if(changed || !row.detail || row.detail.sha!==before) {
      const ratings=await attempt('reviews',()=>pages(pull+'/reviews',null,10,get));
      if(ratings){
        if(row.detail) row.detail.review=reviewState(ratings);
        extra.push(...ratings.map(r=>interaction(row,r,'review')));
      }
      if(pr.review_comments) {
        const threads=await attempt('comments',()=>pages(pull+'/comments',null,10,get));
        if(threads) extra.push(...threads.map(c=>interaction(row,c,'comment')));
      }
    }
    if(row.own && pr.state==='open') {
      const head=root+'/commits/'+pr.head.sha;
      const checks=await attempt('checks',()=>pages(head+'/check-runs','check_runs',10,get));
      const suites=await attempt('checks',()=>pages(head+'/check-suites','check_suites',10,get));
      const statuses=await attempt('status',()=>pages(head+'/status','statuses',10,get));
      if(checks && statuses && suites) observeCI(row,prior,checkState(checks,statuses,suites),extra);
    }
  }
  const result=snapshot([...rows.values()],extra,new Date().toISOString(),[...warnings]);
  if (deferred) result.deferred=deferred;
  const historyComplete=!deferred?.daily && [...warnings].every(key=>key==='budget');
  result.refreshed=daily && historyComplete ? result.syncedAt : old.refreshed || null;
  return result;
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const old=JSON.parse(await readFile(file,'utf8'));
  const data=await collect(old);
  const comparable=({syncedAt, ...rest})=>JSON.stringify(rest);
  if(comparable(data)!==comparable(old) || process.argv.includes('--stamp')) {
    const tmp=new URL('data.json.tmp',file);
    await writeFile(tmp,JSON.stringify(data,null,2)+'\n');
    await rename(tmp,file);
  }
  console.log(data.items.length+' contributions, '+data.events.length+' events. Warnings: '+(data.warnings.join(', ')||'none'));
}
