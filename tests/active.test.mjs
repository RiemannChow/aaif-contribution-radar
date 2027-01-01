import test from 'node:test';
import assert from 'node:assert/strict';
import { activeQuery, activeResult, batchActive } from '../scripts/active.mjs';
import { classify, updatePull, snapshot, checkState, config } from '../scripts/radar.mjs';
import { collect } from '../scripts/sync.mjs';

const repo='agentgateway/agentgateway';
const time='2027-01-01T12:00:00Z';
const raw=number=>({number,title:'Test '+number,user:{login:config.user},state:'open',
  created_at:time,updated_at:time,repository_url:'https://api.github.com/repos/'+repo,pull_request:{}});
const row=number=>{
  const r=classify(raw(number));
  updatePull(r,{state:'open',head:{sha:'head-'+number},updated_at:time,mergeable:true});
  r.detail.ci=checkState([{name:'DCO',conclusion:'success'}],[]);
  return r;
};
const page=nodes=>({nodes,pageInfo:{hasNextPage:false}});
const dco={app:{slug:'dco'},conclusion:'SUCCESS',checkRuns:page([
  {name:'DCO',status:'COMPLETED',conclusion:'SUCCESS'}])};
const approval={app:{slug:'github-actions'},conclusion:'ACTION_REQUIRED',checkRuns:page([])};
function github(number) {
  const head='head-'+number;
  return {isPrivate:false,nameWithOwner:repo,pr:{
    updatedAt:time,state:'OPEN',isDraft:false,headRefOid:head,mergeable:'MERGEABLE',
    commits:{nodes:[{commit:{oid:head,status:null,checkSuites:page(structuredClone([dco,approval]))}}]}
  }};
}
function old(rows) {
  const data=snapshot(rows,[],time);
  data.refreshed=new Date().toISOString();
  return data;
}
function search(records,detail) {
  return async path=>{
    if (path.startsWith('/search/issues')) {
      const p=Number(new URL(path,'https://api.github.com').searchParams.get('page'));
      return {total_count:records.length,items:records.slice((p-1)*100,p*100)};
    }
    if (path.startsWith('/search/commits')) return {total_count:0,items:[]};
    if (path.includes('/events/public')) return [];
    return detail(path);
  };
}

test('batched results preserve blocked workflows, conflicts, status contexts and missing checks',()=>{
  const r=row(1), result=github(1);
  result.pr.mergeable='CONFLICTING';
  const commit=result.pr.commits.nodes[0].commit;
  assert.deepEqual(activeResult(r,result),{conflict:true,ci:{
    state:'approval',bad:0,blocked:1,good:1,total:2,pending:0,problems:['GitHub Actions']}});
  commit.checkSuites.nodes[1].checkRuns=page([{name:'Branch',status:'IN_PROGRESS',conclusion:null}]);
  assert.equal(activeResult(r,result).ci.state,'pending');
  commit.status={contexts:[{context:'deploy',state:'FAILURE',description:'Authorization required to deploy'}]};
  assert.equal(activeResult(r,result).ci.state,'authorization');
  commit.status.contexts.push({context:'build',state:'ERROR'});
  assert.equal(activeResult(r,result).ci.state,'failure');
  commit.checkSuites=page([]);
  commit.status=null;
  assert.equal(activeResult(r,result),undefined);
  r.detail.ci=null;
  assert.equal(activeResult(r,result).ci,null);
});

test('never apply incomplete results, a different repository, or a stale PR revision',()=>{
  const r=row(2);
  for (const change of [
    obj=>obj.isPrivate=true, obj=>obj.nameWithOwner='another/project',
    obj=>obj.pr.state='MERGED',obj=>obj.pr.isDraft=true,obj=>obj.pr.updatedAt='2027-02-01T00:00:00Z',
    obj=>obj.pr.headRefOid='new',obj=>obj.pr.mergeable='UNKNOWN',
    (_,c)=>c.oid='old',(_,c)=>c.status={},(_,c)=>c.checkSuites.pageInfo.hasNextPage=true,
    (_,c)=>c.checkSuites.nodes[0].checkRuns.pageInfo.hasNextPage=true,
    (_,c)=>c.checkSuites.nodes[1]=null
  ]) {
    const result=github(2);
    change(result,result.pr.commits.nodes[0].commit);
    assert.equal(activeResult(r,result),undefined);
  }
  assert.throws(()=>activeQuery([{...r,number:'1)'}]));
  assert.throws(()=>activeQuery([{...r,repo:'other/owner'}]));
});

test('400 unchanged PRs can refresh their CI without spending REST detail requests',async()=>{
  const numbers=Array.from({length:400},(_,i)=>i+1);
  const input=old(numbers.map(row));
  input.deferred={daily:false,rows:[{id:row(32).id,history:false}]};
  let calls=0,reads=0;
  const fetcher=async(url,options)=>{
    calls++;
    assert.equal(url,'https://api.github.com/graphql');
    const {query}=JSON.parse(options.body);
    const data={};
    for(const [_,index,n] of query.matchAll(/r(\d+):repository[^{}]+\{[^{}]+number:(\d+)/g)) {
      data['r'+index]=github(Number(n));
    }
    assert.equal(Object.keys(data).length,10);
    return {ok:true,json:async()=>({data})};
  };
  const mock=search(numbers.map(raw),()=>{reads++});
  const next=await collect(input,mock,()=>0,list=>batchActive(list,fetcher,'test-value'));
  assert.equal(calls,40);
  assert.equal(reads,0);
  assert.equal(next.items.length,400);
  assert.deepEqual(next.warnings,[]);
  assert.equal(next.deferred,undefined);
  assert.equal(next.events.filter(e=>e.kind==='ci_approval').length,400);
  assert.ok(next.items.every(r=>r.detail.ci.state==='approval'));
  assert.ok(input.items.every(r=>r.detail.ci.state==='success'));
  const repeat=await collect(next,mock,()=>0,list=>batchActive(list,fetcher,'test-value'));
  assert.deepEqual(repeat.events,next.events);
});

test('failed and partial batches fall back to REST, including statuses past page one',async()=>{
  const rows=[row(1),row(2)];
  const records=[raw(1),raw(2)];
  let reads=[];
  const mock=search(records,path=>{
    reads.push(path);
    if (path.includes('/pulls/2')) return {state:'open',head:{sha:'head-2'},updated_at:time};
    if (path.includes('/check-runs')) return {check_runs:[]};
    if (path.includes('/check-suites')) return {check_suites:[]};
    if (path.endsWith('/status?per_page=100&page=1')) return {total_count:101,statuses:
      Array.from({length:100},(_,i)=>({context:'job'+i,state:'success'}))};
    if (path.endsWith('/status?per_page=100&page=2')) return {total_count:101,statuses:[{context:'last',state:'failure'}]};
    throw Error('unexpected '+path);
  });
  const stale=github(2);
  stale.pr.headRefOid='wrong';
  const result=await collect(old(rows),mock,()=>50,list=>batchActive(list,async()=>({
    ok:true,json:async()=>({data:{r0:github(1),r1:stale}})
  }),'test-value'));
  assert.deepEqual(result.warnings,[]);
  assert.equal(reads.length,5);
  assert.equal(result.items.find(r=>r.number===1).detail.ci.state,'approval');
  assert.deepEqual(result.items.find(r=>r.number===2).detail.ci.problems,['last']);
  for (const fetcher of [async()=>{throw Error('timeout')},async()=>({ok:false}),
    async()=>({ok:true,json:async()=>({data:{r0:github(1)},errors:[{}]})})]) {
    const fallback=await collect(old(rows),mock,()=>0,list=>batchActive(list,fetcher,'test-value'));
    assert.equal(fallback.deferred.rows.length,2);
    assert.deepEqual(fallback.warnings,['budget']);
  }
});

test('changed records and daily history retain priority in the REST queue',async()=>{
  const rows=[row(1),row(2),row(3)];
  const input=old(rows);
  input.deferred={daily:true,rows:[{id:row(2).id,history:true}]};
  const incoming=[{...raw(1),updated_at:'2027-01-02T15:00:00Z'},raw(2),raw(3)];
  const result=await collect(input,search(incoming,()=>{}),()=>0,async list=>{
    assert.deepEqual(list.map(r=>r.number),[3]);
    return new Map([[row(3).id,activeResult(row(3),github(3))]]);
  });
  assert.deepEqual(result.deferred.rows,[{id:row(1).id,history:true},{id:row(2).id,history:true}]);
});
