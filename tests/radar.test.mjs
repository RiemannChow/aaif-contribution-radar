import test from 'node:test';
import assert from 'node:assert/strict';
import { config, projectOf, classify, updatePull, reviewState, checkState, interaction,
  fromCommit, fromPublicEvent, itemEvents, snapshot } from '../scripts/radar.mjs';
import { collect, search, request } from '../scripts/sync.mjs';
import {displayTitle} from '../site/titles.js';
import { escape, radar } from '../site/graphics.js';
import { projectCounts } from '../site/projects.js';

test('project filters include zero counts and rank only PRs in the selected period',()=>{
  const projects = [{id:'goose'}, {id:'skills'}, {id:'mcp'}];
  const items = [
    {kind:'pr', project:'skills', state:'closed'},
    {kind:'issue', project:'goose'},
    {kind:'pr', project:'mcp', state:'merged'},
    {kind:'pr', project:'mcp', state:'open'}
  ];
  const data = {projects, items, events:[]};
  const counts = rows => projectCounts(data,rows).map(p=>[p.id,p.n]);
  assert.deepEqual(counts(), [['mcp',2],['skills',1],['goose',0]]);
  assert.deepEqual(counts(items.slice(0,3)), [['skills',1],['mcp',1],['goose',0]]);
  assert.deepEqual(counts([]), [['goose',0],['skills',0],['mcp',0]]);
  assert.deepEqual(projects, [{id:'goose'}, {id:'skills'}, {id:'mcp'}]);
});

test('foundation activity remains selectable without counting events as PRs',()=>{
  const data = {projects:config.projects, items:[], events:[{project:'radar'}]};
  const groups = projectCounts(data);
  assert.equal(groups.length, config.projects.length+1);
  assert.deepEqual(groups.at(-1), {id:'radar',name:'AAIF',n:0});
});

test('each radar echo coincides with the sweep crossing its stationary label',()=>{
  const projects=Array.from({length:5},(_,i)=>({id:'p'+i,name:'Project '+i,n:10-i}));
  const svg=radar(projects);
  const start=Number(svg.match(/rotate\(([-\d.]+)\)">\s*<g class="radar-sweep"/)[1]);
  const points=[...svg.matchAll(/translate\(([-\d]+) ([-\d]+)\)" style="--phase:([-\d.]+)"/g)];
  assert.equal(points.length,4);
  const scale=Number(svg.match(/<g transform="scale\(1 ([0-9.]+)\)/)[1]);
  for (const [,x,y,phase] of points) {
    const theta=(start+360*(1+Number(phase)))*Math.PI/180;
    assert.ok(Math.abs(Math.cos(theta)*Math.hypot(x,y/scale)-x)<.001);
    assert.ok(Math.abs(Math.sin(theta)*Math.hypot(x,y/scale)*scale-y)<.001);
  }
  assert.equal((radar(projects.slice(0,1)).match(/class="radar-echo"/g)||[]).length,1);
  assert.doesNotMatch(radar([]),/class="radar-echo"/);
});

test('project labels are clickable, capped at four and safely escaped',()=>{
  const projects=Array.from({length:5},(_,i)=>({id:'p'+i,name:'A < B',n:10-i}));
  const svg=radar(projects);
  assert.equal((svg.match(/data-group=/g)||[]).length,4);
  assert.match(svg,/data-group="p0"/);
  assert.match(svg,/A &lt; B/);
  assert.doesNotMatch(svg,/data-group="p4"/);
});

test('only an exact match for both repository record and title gets a Chinese caption',()=>{
  const item={id:'a2aproject/a2a-samples#827',title:'fix(cli): send push notifications through the SDK message configuration'};
  assert.equal(displayTitle(item),'通过 SDK 消息配置发送推送通知');
  assert.equal(displayTitle({...item,id:'openenv/openenv#827'}),item.title);
  assert.equal(displayTitle({...item,title:'renamed'}),'renamed');
});

const repo='a2aproject/a2a-js', url='https://github.com/'+repo+'/pull/7';
const t='2026-01-01T00:00:00Z', later='2026-01-02T00:00:00Z';
const user={login:config.user}, other={login:'reviewer'};
const raw={number:7,title:'One',user,created_at:t,updated_at:t,state:'open',pull_request:{},
  repository_url:'https://api.github.com/repos/'+repo,body:'Fixes #6 and resolves #6'};
const pull={head:{sha:'abc'},html_url:url,updated_at:later,state:'open',mergeable:true};
const row=classify(raw);
const initial=snapshot([row],[],t);

test('all four groups, SDKs, samples and AAIF itself are included',()=>{
  assert.equal(config.projects.length,53);
  assert.deepEqual(config.groups.map(g=>config.projects.filter(p=>p.group===g.id).length),[10,20,19,4]);
  for(const p of config.projects)assert.equal(projectOf(p.repo),p.id);
  assert.equal(projectOf('A2Aproject/a2a-samples'),'a2a');
  assert.equal(projectOf('aaif/community'),'radar');
  assert.equal(projectOf('RiemannChow/a2a-js'),undefined);
  assert.equal(classify({...raw,repository:{private:true}}),undefined);
  assert.equal(classify({...raw,repository_url:'https://api.github.com/repos/other/a2a-js'}),undefined);
  assert.deepEqual(row.related,[6]);
  assert.equal('body' in row,false);
});

test('a closed PR, a draft and a confirmed merge have distinct states and events',()=>{
  const draft=classify({...raw,draft:true});
  assert.equal(draft.state,'draft');
  const closed=classify({...raw,state:'closed',closed_at:later});
  assert.equal(closed.state,'closed');
  assert.deepEqual(itemEvents(closed).map(e=>e.kind),['pr','closed']);
  updatePull(draft,{...pull,state:'closed',closed_at:later,merged_at:later});
  assert.equal(draft.state,'merged');
  assert.deepEqual(itemEvents(draft).map(e=>e.kind),['pr','merged']);
  assert.equal(classify(raw,draft).state,'merged');
});

test('CI reports combined status, excludes skipped checks and never implies merge',()=>{
  assert.equal(checkState([],[]),null);
  assert.equal(checkState([{conclusion:'skipped'}],[]).state,'skipped');
  assert.equal(checkState([{conclusion:'success'}],[{state:'pending'}]).state,'pending');
  assert.equal(checkState([{conclusion:'failure'}],[{state:'success'}]).state,'failure');
  const r=classify(raw);
  updatePull(r,pull);
  r.detail.ci=checkState([{conclusion:'success'}],[]);
  updatePull(r,{...pull,head:{sha:'def'}});
  assert.equal(r.detail.ci,null);
  assert.equal(r.state,'open');
});

test('use latest human decision for each reviewer and keep comments as metadata',()=>{
  const request={user:other,id:1,submitted_at:t,state:'CHANGES_REQUESTED',html_url:url+'#pullrequestreview-1',body:'not exported'};
  assert.equal(reviewState([request,{...request,user:{login:'bot',type:'Bot'},state:'APPROVED'}]),'changes');
  assert.equal(reviewState([request,{...request,id:2,state:'APPROVED'}]),'approved');
  assert.equal(reviewState([request,{...request,id:2,state:'DISMISSED'}]),null);
  const e=interaction(row,request,'review');
  assert.equal(e.kind,'changes');
  assert.equal('body' in e,false);
  assert.equal(interaction({...row,own:false},request,'review'),undefined);
  assert.equal(interaction(row,{...request,html_url:'https://example.com'},'review'),undefined);
});

test('public events and commits are scoped, de-duplicated and persist across refreshes',()=>{
  const star={actor:user,created_at:t,id:'star',repo:{name:repo},type:'WatchEvent',public:true};
  const commit={author:user,repository:{full_name:repo},commit:{author:{date:t},message:'commit\nsecond'},html_url:url,sha:'123'};
  const e=fromPublicEvent(star);
  assert.equal(e.kind,'star');
  assert.equal(fromPublicEvent({...star,public:false}),undefined);
  assert.equal(fromPublicEvent({...star,actor:other}),undefined);
  assert.equal(fromCommit({...commit,author:other}),undefined);
  assert.equal(fromCommit(commit).title,'commit');
  const history=snapshot([row],[e,e,...initial.events,fromCommit(commit)],later);
  assert.equal(history.events.length,3);
  assert.deepEqual(snapshot([row],history.events,later),history);
});

test('retry an incomplete commit search without publishing the partial page', async()=>{
  const replies=[{incomplete_results:true,items:['partial']},{total_count:1,items:['complete']}];
  const paths=[];
  const get=path=>request(path,async url=>{
    paths.push(url);
    return Response.json(replies.shift());
  },async()=>{});
  assert.deepEqual(await search('commits','author:'+config.user,get),['complete']);
  assert.equal(paths.length,2);
  assert.equal(paths[0],paths[1]);
});

test('retry a short search limit, and keep PR requests working after a long limit',async()=>{
  const waits=[];
  const wait=async ms=>waits.push(ms);
  const limited=seconds=>new Response(null,{status:403,headers:{
    'x-ratelimit-remaining':'0','retry-after':String(seconds)
  }});
  const responses=[limited(3),Response.json({items:[]})];
  const path='/search/commits?q=test';
  await request(path,async()=>responses.shift(),wait);
  assert.deepEqual(waits,[3000]);
  await assert.rejects(()=>request(path,async()=>limited(180),wait),/HTTP 403/);
  assert.deepEqual(waits,[3000]);
  assert.deepEqual(await request('/repos/oceanbase/seekdb/pulls/2382',
    async()=>Response.json({merged:true}),wait),{merged:true});
});

test('a timed out search is retried, persistent partial results still fail',async()=>{
  let attempts=0;
  const get=path=>request(path,async()=>{
    if (++attempts===1) throw new DOMException('timeout','TimeoutError');
    return Response.json({incomplete_results:true,items:[]});
  },async()=>{});
  await assert.rejects(()=>search('commits','author:'+config.user,get),/incomplete search/);
  assert.equal(attempts,3);
});

test('split searches above 1000, abort on incomplete result',async()=>{
  const hits=await search('issues','author:'+config.user,async path=>{
    assert.match(decodeURIComponent(path),/org:aaif is:public/);
    return path.includes('created')?{total_count:1,items:[1]}:{total_count:1001,items:[]};
  });
  assert.deepEqual(hits,[1,1]);
  await assert.rejects(()=>search('issues','q',async()=>({incomplete_results:true})));
});

test('multiple searches never double-count a PR and optional outages preserve history',async()=>{
  const mock=async path=>{
    if(path.includes('/issues/7/events'))return [];
    if(path.startsWith('/search/issues'))return {total_count:1,items:[raw]};
    if(path.startsWith('/search/commits'))return {total_count:0,items:[]};
    if(path.includes('events/public'))return [];
    if(path.endsWith('/pulls/7'))return pull;
    if(path.includes('/reviews'))return [];
    if(path.includes('check-runs'))return {check_runs:[{conclusion:'success'}]};
    if(path.includes('check-suites'))return {check_suites:[]};
    if(path.includes('/status?'))return {statuses:[]};
    throw new Error('unexpected endpoint '+path);
  };
  const data=await collect(initial,mock);
  assert.equal(data.items.length,1);
  assert.deepEqual(data.warnings,[]);
  assert.equal(data.items[0].detail.ci.state,'success');
  const again=await collect(data,mock);
  assert.deepEqual(again.events,data.events);
  assert.deepEqual(again.items,data.items);
  const partial=await collect(data,async path=>{
    if(path.includes('events/public'))throw new Error('test outage');
    return mock(path);
  });
  assert.deepEqual(partial.warnings,['events']);
  assert.deepEqual(partial.events,data.events);
  await assert.rejects(()=>collect(data,async()=>({items:[],total_count:0})),/preserving/);
});

test('untrusted titles render as plain text',()=>{
  assert.equal(escape('<b title="a&b">'), '&lt;b title=&quot;a&amp;b&quot;&gt;');
});

test('deployment authorization and checks needing action differ from test failures',()=>{
  const access={context:'Preview',state:'failure',description:'Authorization required to deploy.'};
  const wait=checkState([], [access]);
  assert.equal(wait.state,'authorization');
  assert.equal(wait.blocked,1);
  assert.equal(wait.bad,0);
  assert.deepEqual(wait.problems,['Preview']);
  assert.equal(checkState([{conclusion:'action_required'}],[]).state,'action');
  const mixed=checkState([{name:'build',conclusion:'failure'}],[access]);
  assert.equal(mixed.state,'failure');
  assert.deepEqual(mixed.problems,['Preview','build']);
});

test('only actual CI state transitions add events, even if the PR update date is unchanged',async()=>{
  const r=classify(raw);
  updatePull(r,pull);
  r.detail.ci=checkState([{conclusion:'failure'}],[]);
  const data=snapshot([r],[],t);
  data.refreshed=new Date().toISOString();
  const mock=async path=>{
    if(path.startsWith('/search/issues'))return {total_count:1,items:[raw]};
    if(path.startsWith('/search/commits'))return {total_count:0,items:[]};
    if(path.includes('events/public'))return [];
    if(path.endsWith('/pulls/7'))return pull;
    if(path.includes('check-runs'))return {check_runs:[{conclusion:'success'}]};
    if(path.includes('check-suites'))return {check_suites:[]};
    if(path.includes('/status?'))return {statuses:[]};
    throw new Error('unexpected endpoint '+path);
  };
  const result=await collect(data,mock);
  assert.equal(result.events[0].kind,'ci_success');
  assert.equal(result.events[0].ref,r.id);
  assert.equal(data.items[0].detail.ci.state,'failure');
  const next=await collect(result,mock);
  assert.deepEqual(result.events,next.events);
});

test('draft transitions use the timeline even when the search index is stale',async()=>{
  const data=snapshot([classify({...raw,draft:true})],[],t);
  data.refreshed=new Date().toISOString();
  const readyAt='2026-01-01T13:00:00Z';
  let requests=0;
  const mock=async path=>{
    if(path.startsWith('/search/issues'))return {total_count:1,items:[{...raw,draft:true}]};
    if(path.startsWith('/search/commits'))return {total_count:0,items:[]};
    if(path.includes('events/public'))return [{actor:user,created_at:readyAt,id:'feed',repo:{name:repo},
      type:'PullRequestEvent',public:true,payload:{action:'ready_for_review',number:7}}];
    if(path.endsWith('/pulls/7'))return {...pull,draft:false};
    if(path.includes('/issues/7/events')) {
      requests++;
      return [
        {event:'convert_to_draft',created_at:'2026-01-01T12:00:00Z',id:10,actor:user},
        {event:'ready_for_review',created_at:readyAt,id:11,actor:user},
        {event:'labeled',created_at:later,id:12,actor:other}
      ];
    }
    if(path.includes('/reviews'))return [];
    if(path.includes('check-runs'))return {check_runs:[]};
    if(path.includes('check-suites'))return {check_suites:[]};
    if(path.includes('/status?'))return {statuses:[]};
    throw new Error('unexpected endpoint '+path);
  };
  const result=await collect(data,mock);
  assert.equal(result.items[0].state,'open');
  assert.deepEqual(result.warnings,[]);
  assert.deepEqual(result.events.map(e=>e.kind),['ready_for_review','convert_to_draft','pr']);
  assert.equal(result.events[0].at,readyAt);
  assert.equal(result.events[0].url,url);
  assert.deepEqual((await collect(result,mock)).events,result.events);
  assert.equal(requests,1);
  assert.deepEqual((await collect({...result,refreshed:null},mock)).events,result.events);
  assert.equal(requests,2);
  const partial=await collect(data,async path=>{
    if(path.includes('/issues/7/events')) throw new Error('timeline unavailable');
    return mock(path);
  });
  assert.deepEqual(partial.warnings,['stages']);
  assert.equal(partial.items[0].state,'open');
  const restored=await collect(partial,mock);
  assert.deepEqual(restored.warnings,[]);
  assert.deepEqual(restored.events,result.events);
});

test('sort offset commit times by instant and avoid a duplicate update on merge',()=>{
  const merged=classify({...raw,state:'closed',closed_at:later,pull_request:{merged_at:later}});
  const update=fromPublicEvent({actor:user,created_at:later,id:'close',repo:{name:repo},type:'PullRequestEvent',
    public:true,payload:{action:'closed',number:7}});
  const commit=fromCommit({author:user,repository:{full_name:repo},sha:'abc',html_url:url,
    commit:{author:{date:'2026-01-02T07:59:59+08:00'},message:'change'}});
  const result=snapshot([merged],[update,commit],later);
  assert.deepEqual(result.events.map(e=>e.kind),['merged','commit','pr']);
});

test('a passed sign-off check cannot hide a GitHub Actions suite awaiting approval',()=>{
  const dco={name:'DCO',conclusion:'success',check_suite:{id:10}};
  const approval={id:20,app:{slug:'github-actions'},conclusion:'action_required',latest_check_runs_count:0};
  const suites=[approval,{...approval,id:10,app:{slug:'dco'},conclusion:'success',latest_check_runs_count:1}];
  assert.deepEqual(checkState([dco],[],suites),{
    state:'approval',total:2,bad:0,good:1,blocked:1,pending:0,problems:['GitHub Actions']
  });
  assert.equal(checkState([],[],[approval]).state,'approval');
  assert.equal(checkState([dco],[],[{...approval,conclusion:'success'}]).state,'success');
  assert.equal(checkState([dco],[],[{...approval,app:{slug:'other'}}]).state,'success');
  const job={name:'test',conclusion:'failure',check_suite:{id:20}};
  assert.deepEqual(checkState([job,dco],[],suites),checkState([job,dco],[]));
  assert.equal(checkState([dco],[{context:'build',state:'failure'}],suites).state,'failure');
});

test('a run can move from approval to testing without changing the PR timestamp',async()=>{
  let approved=false;
  const suite={id:42,app:{slug:'github-actions'},conclusion:'action_required',latest_check_runs_count:0};
  const mock=async path=>{
    if(path.startsWith('/search/issues'))return {total_count:1,items:[raw]};
    if(path.startsWith('/search/commits'))return {total_count:0,items:[]};
    if(path.includes('events/public')||path.includes('/reviews')||path.includes('/issues/7/events'))return [];
    if(path.endsWith('/pulls/7'))return pull;
    if(path.includes('/check-runs'))return {check_runs:approved
      ? [{name:'Test',check_suite:{id:42},status:'in_progress',app:suite.app}]
      : [{name:'DCO',conclusion:'success'}]};
    if(path.includes('/check-suites'))return {check_suites:approved?[]:[suite]};
    if(path.includes('/status?'))return {statuses:[]};
    throw new Error('unexpected endpoint '+path);
  };
  const first=await collect(initial,mock);
  assert.equal(first.items[0].detail.ci.state,'approval');
  approved=true;
  const second=await collect(first,mock);
  assert.equal(second.items[0].detail.ci.state,'pending');
  assert.equal(second.events.filter(e=>e.kind==='ci_pending').length,1);
  assert.deepEqual(second.warnings,[]);
});

test('a limited daily pass continues with older PRs, and rotates CI-only checks', async()=>{
  const calls=[], history=[];
  const items=[7,8,9,10].map(number=>({...raw,number,
    updated_at:'2026-01-'+number.toString().padStart(2,'0')+'T00:00:00Z'}));
  const mock=async path=>{
    if(path.startsWith('/search/issues'))return {total_count:items.length,items};
    if(path.startsWith('/search/commits'))return {total_count:0,items:[]};
    if(path.includes('events/public')||path.includes('/reviews'))return [];
    if(path.includes('/events')){history.push(Number(path.split('/')[5]));return [];}
    if(path.includes('/pulls/')){
      const n=Number(path.split('/').pop());
      calls.push(n);
      return {...pull,updated_at:items.find(r=>r.number===n).updated_at};
    }
    if(path.includes('check-runs'))return {check_runs:[]};
    if(path.includes('check-suites'))return {check_suites:[]};
    if(path.includes('/status?'))return {statuses:[]};
    throw new Error('unexpected endpoint '+path);
  };
  let data=snapshot(items.map(r=>classify(r)),[],t);
  for(let i=0;i<4;i++) {
    data=await collect(data,mock,()=>calls.length>i?0:100);
    assert.equal(calls.length,i+1);
    assert.deepEqual(data.warnings,['budget']);
    assert.equal(data.items.length,4);
    if(i<3)assert.equal(data.refreshed,null);
  }
  assert.deepEqual(calls,[10,9,8,7]);
  assert.deepEqual(history,[10,9,8,7]);
  assert.ok(data.refreshed);
  for(let i=4;i<8;i++)data=await collect(data,mock,()=>calls.length>i?0:100);
  assert.deepEqual(calls.slice(4),[10,9,8,7]);
  assert.equal(history.length,4);
  items[1].updated_at='2026-02-01T00:00:00Z';
  data=await collect(data,mock,()=>calls.length>8?0:100);
  assert.equal(calls.at(-1),8);
  const completed=await collect(data,mock);
  assert.equal(completed.deferred,undefined);
  assert.deepEqual(completed.warnings,[]);
  assert.equal(completed.items.length,4);
});

test('reopening an issue with no comments does not require a detail request',async()=>{
  const issue={...raw,pull_request:undefined};
  const before=snapshot([classify({...issue,state:'closed',closed_at:t})],[],t);
  const result=await collect(before,async path=>{
    if(path.startsWith('/search/issues'))return {total_count:1,items:[{...issue,updated_at:later}]};
    if(path.startsWith('/search/commits'))return {total_count:0,items:[]};
    if(path.includes('events/public'))return [];
    throw new Error('unexpected endpoint '+path);
  },()=>0);
  assert.deepEqual(result.warnings,[]);
  assert.equal(result.events.filter(e=>e.kind==='reopened').length,1);
  assert.equal(result.items[0].state,'open');
});
