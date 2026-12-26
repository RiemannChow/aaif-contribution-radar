import test from 'node:test';
import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import { config, projectOf, classify, scopes, fromCommit, fromPublicEvent, snapshot } from '../scripts/radar.mjs';
import { collect, search } from '../scripts/sync.mjs';
import { groupOf, projectCounts, projectSections, selection, totalPRs } from '../site/projects.js';
import { logo } from '../site/graphics.js';

const user = {login:config.user};
const at = '2026-11-16T06:45:39Z';
const issue = repo => ({
  number:7, user, created_at:at, updated_at:at, state:'open', title:'local test',
  repository_url:'https://api.github.com/repos/'+repo
});
const pr = repo => ({...issue(repo), pull_request:{merged_at:at}, closed_at:at, state:'closed'});

test('all project and group identifiers, names and local icons resolve',async()=>{
  const ids = config.projects.map(p=>p.id);
  assert.equal(new Set(ids).size,config.projects.length);
  for (const p of [...config.groups.filter(g=>g.id!=='independent'), ...config.projects]) {
    const filename = logo(p).match(/src="assets\/([^"]+)"/)[1];
    await access(new URL('../site/assets/'+filename,import.meta.url));
  }
});

test('exact repositories sharing the Apache owner stay separate',()=>{
  const apache=config.projects.filter(p=>p.group==='apache');
  assert.equal(apache.length,19);
  for(const p of apache) assert.equal(projectOf(p.repo.toUpperCase()),p.id);
  assert.equal(projectOf('apache/pulsar'),'pulsar');
  assert.equal(projectOf('apache/pulsar-client-go'),undefined);
  assert.equal(projectOf('apache/kafka-extra'),undefined);
  assert.equal(projectOf('RiemannChow/kafka'),undefined);
  assert.equal(projectOf('agentscope-ai/agentscope-java'),'agentscope');
  assert.equal(projectOf('argoproj/argo-workflows'),'argo');
  assert.equal(projectOf('open-telemetry/opentelemetry-go'),'opentelemetry');
  assert.equal(projectOf('kubernetes/website'),'kubernetes');
  const repos = scopes.filter(s=>s.id==='apache').flatMap(s=>s.query.split(' '));
  assert.deepEqual(repos.sort(),apache.map(p=>'repo:'+p.repo).sort());
});

test('search batches cover every configured organization or repository exactly once',()=>{
  const terms = config.projects.flatMap(p=>p.scope==='repo'
    ? [p.repo,...(p.relatedRepos||[])].map(r=>'repo:'+r.toLowerCase())
    : ['org:'+p.repo.split('/')[0].toLowerCase()]);
  terms.push('org:aaif');
  assert.deepEqual(scopes.flatMap(s=>s.query.split(' ')).sort(),terms.sort());
  for(const {query} of scopes) {
    assert.ok(query.length>0 && query.length<=190);
    assert.ok(!query.includes('repo:') || !query.includes('org:'));
  }
  assert.equal(projectOf('fluxcd/source-controller'),'flux');
  assert.equal(projectOf('envoyproxy/gateway'),'envoy');
});

test('project and group filters keep zeroes, distinguish independent projects and count only PRs',()=>{
  const rows=[pr('apache/doris'),pr('agentscope-ai/agentscope-java'),pr('argoproj/argo-cd'),
    pr('argoproj/argo-workflows'),issue('apache/kafka'),pr('aaif/site')].map(r=>classify(r));
  const data=snapshot(rows,[],at);
  const counts=projectCounts(data);
  assert.equal(counts.length,config.projects.length+1);
  assert.equal(totalPRs(counts),5);
  assert.equal(groupOf(data,'radar'),'aaif');
  assert.equal(counts.find(p=>p.id==='argo').n,2);
  assert.equal(counts.find(p=>p.id==='kafka').n,0);
  const sections=projectSections(data,counts,'apache');
  assert.deepEqual(sections.map(s=>[s.id,s.projects.length,totalPRs(s.projects)]),
    [['apache',19,1]]);
  assert.deepEqual(projectSections(data,counts,'independent')[0].projects.map(p=>[p.id,p.n]),
    [['agentscope',1],['oceanbase',0],['seekdb',0],['oceanseek',0]]);
  const cncf=projectSections(data,projectCounts(data,[]),'cncf');
  assert.equal(cncf[0].projects.length,20);
  assert.equal(totalPRs(cncf[0].projects),0);
  assert.equal(projectSections(data,counts).flatMap(s=>s.projects).length,counts.length);
});

test('OceanBase, seekdb with its SDKs, and OceanSeek have distinct counts and bookmarks',()=>{
  const projects=['seekdb','pyseekdb','seekdb-go','seekdb-js','seekdb-bindings'];
  for (const repo of projects) {
    assert.equal(projectOf('oceanbase/'+repo),'seekdb');
  }
  assert.equal(projectOf('oceanbase/docker-images'),undefined);
  const repos=[...projects,'oceanbase','oceanseek'];
  const data=snapshot(repos.map(p=>classify(pr('oceanbase/'+p))),[],at);
  const counts=projectCounts(data);
  assert.equal(totalPRs(counts),7);
  for (const [id,name,n] of [['seekdb','seekdb',5],['oceanbase','OceanBase',1],['oceanseek','OceanSeek',1]]) {
    const project=counts.find(p=>p.id===id);
    assert.equal(project.name,name);
    assert.equal(project.n,n);
    assert.equal(project.repo,'oceanbase/'+id);
    const params=new URLSearchParams({group:'independent',project:id});
    assert.deepEqual(selection(data,params),{group:'independent',project:id});
  }
});

test('old bookmarks remain usable, mismatched group and project filters cannot hide all data',()=>{
  const data=snapshot([],[],at);
  const from=query=>selection(data,new URLSearchParams(query));
  assert.deepEqual(from('project=goose'),{group:'',project:'goose'});
  assert.deepEqual(from('group=cncf&project=helm'),{group:'cncf',project:'helm'});
  assert.deepEqual(from('group=aaif&project=helm'),{group:'aaif',project:''});
  assert.deepEqual(from('group=apache&project=agentscope'),{group:'independent',project:'agentscope'});
  assert.deepEqual(from('group=independent&project=seekdb'),{group:'independent',project:'seekdb'});
  assert.deepEqual(from('group=oops&project=oops'),{group:'',project:''});
});

test('GitHub search keeps its exact scope across time slices and pages',async()=>{
  const filter = scopes.find(s=>s.id==='apache').query;
  const makePage = async path=>{
    const params=new URL(path,'https://api.github.com').searchParams;
    assert.ok(params.get('q').includes(filter));
    if(!params.get('q').includes('author-date:'))return {total_count:1001,items:[]};
    return {total_count:101,items:[+params.get('page')]};
  };
  assert.deepEqual(await search('commits','author:'+user.login,makePage,filter),[1,2,1,2]);
});

test('archive, pushes, and commit history apply the same project rules as PRs',()=>{
  const push = repo=>fromPublicEvent({actor:user,repo:{name:repo},type:'PushEvent',id:'p',public:true,created_at:at});
  const commit = repo=>fromCommit({repository:{full_name:repo},author:user,sha:'abcd',
    html_url:'https://github.com/'+repo+'/commit/abcd',commit:{author:{date:at},message:'change'}});
  assert.equal(commit('apache/kafka').project,'kafka');
  assert.equal(push('agentscope-ai/agentscope-java').project,'agentscope');
  assert.equal(push('apache/pulsar').project,'pulsar');
  assert.equal(commit('apache/spark').project,'spark');
  assert.equal(push('oceanbase/seekdb-go').project,'seekdb');
  assert.equal(commit('oceanbase/oceanseek').project,'oceanseek');
  assert.equal(push('oceanbase/oceanbase').project,'oceanbase');
  assert.equal(commit('apache/kafka-extra'),undefined);
  const data=snapshot([{...classify(issue('apache/flink')),project:'old'}],
    [{...push('apache/kafka'),project:'old'}],at);
  assert.equal(data.items[0].project,'flink');
  assert.equal(data.events.find(e=>e.kind==='push').project,'kafka');
});

test('a failed query in one scope preserves its archive and allows other groups to sync',async()=>{
  const initial=snapshot([classify(issue('apache/doris')),classify(issue('a2aproject/a2a-js'))],[],at);
  const requests=[];
  const mock=async path=>{
    if(path.includes('/events/public'))return [];
    assert.match(path,/^\/search\//);
    const q=new URL(path,'https://api.github.com').searchParams.get('q');
    requests.push(q);
    if(q.includes('repo:apache/kafka') && q.startsWith('author:') && q.includes('is:public'))
      throw new Error('temporary failure');
    const items=path.startsWith('/search/commits')?[]:
      q.includes('org:argoproj')?[issue('argoproj/argo-rollouts')]:
      q.includes('org:agentscope-ai')?[issue('agentscope-ai/agentscope-java')]:
      q.includes('repo:apache/pulsar')?[issue('apache/pulsar')]:[];
    return {items,total_count:items.length};
  };
  const data=await collect(initial,mock);
  assert.deepEqual(data.warnings,['apache:own']);
  assert.equal(requests.length,4*scopes.length);
  for (const {query} of scopes) assert.equal(requests.filter(q=>q.includes(query)).length,4);
  assert.deepEqual(data.items.map(i=>i.project).sort(),['a2a','agentscope','argo','doris','pulsar']);
  assert.equal(data.events.length,5);
});
