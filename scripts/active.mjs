import { checkState, publicRepo } from './radar.mjs';

// Only refresh unchanged open PRs here. The REST collector handles changes in
// state, history, head or timestamp, as well as incomplete GraphQL responses.
const selection = `
  updatedAt state isDraft headRefOid mergeable
  commits(last:1) {
    nodes {
      commit {
        oid
        status { contexts { context state description } }
        checkSuites(first:12) {
          pageInfo { hasNextPage }
          nodes {
            app { slug }
            conclusion
            checkRuns(first:60,filterBy:{checkType:LATEST}) {
              pageInfo { hasNextPage }
              nodes { name conclusion status }
            }
          }
        }
      }
    }
  }`;

export function activeQuery(rows) {
  const fields=rows.map(({repo,number},index)=>{
    if (!publicRepo(repo) || !Number.isSafeInteger(number) || number<=0)
      throw new Error('unexpected pull request');
    const [owner,name]=repo.split('/');
    return `r${index}:repository(owner:"${owner}",name:"${name}") {
      isPrivate nameWithOwner pr:pullRequest(number:${number}) { ...active }
    }`;
  });
  return `query { ${fields.join('\n')} } fragment active on PullRequest { ${selection} }`;
}

const complete=page=>page?.pageInfo?.hasNextPage===false && Array.isArray(page.nodes);

export function activeResult(row,repo) {
  const pr=repo?.pr;
  const head=pr?.commits?.nodes?.[0]?.commit;
  if (repo?.isPrivate!==false || repo.nameWithOwner?.toLowerCase()!==row.repo.toLowerCase() ||
      pr?.state!=='OPEN' || pr.isDraft!==(row.state==='draft') || pr.updatedAt!==row.updated ||
      !row.detail?.sha || pr.headRefOid!==row.detail.sha || head?.oid!==pr.headRefOid ||
      !complete(head.checkSuites) || !['CONFLICTING','MERGEABLE'].includes(pr.mergeable)) return;
  const runs=[], suites=[], statuses=[];
  for(const [id,suite] of head.checkSuites.nodes.entries()) {
    if (!complete(suite?.checkRuns) ||
        (suite.conclusion==='ACTION_REQUIRED' && !suite.app?.slug)) return;
    suites.push({id:id+1,app:suite.app,conclusion:suite.conclusion?.toLowerCase(),
      latest_check_runs_count:suite.checkRuns.nodes.length});
    for(const run of suite.checkRuns.nodes) {
      if (!run?.status || !run.name) return;
      runs.push({name:run.name,conclusion:run.conclusion?.toLowerCase(),
        status:run.status.toLowerCase(),check_suite:{id:id+1}});
    }
  }
  if(head.status!==null) {
    if(!Array.isArray(head.status?.contexts)) return;
    for(const status of head.status.contexts) {
      if(!status?.context || !status.state) return;
      statuses.push({context:status.context,state:status.state.toLowerCase(),description:status.description});
    }
  }
  const ci=checkState(runs,statuses,suites);
  // Some integrations can read a PR but can't see all its checks. Verify a
  // previously populated result before clearing it from the dashboard.
  if (row.detail.ci && !ci) return;
  return {ci,conflict:pr.mergeable==='CONFLICTING'};
}

// GraphQL and REST have separate limits. Keep the queries small and sequential.
// Missing results stay in the normal, resumable REST queue.
export async function batchActive(rows, fetcher=fetch, token=process.env.GITHUB_TOKEN) {
  const results=new Map();
  if (!token) return results;
  for (let start=0;start<rows.length;start+=10) {
    const batch=rows.slice(start,start+10);
    try {
      const response=await fetcher('https://api.github.com/graphql',{
        method:'POST',signal:AbortSignal.timeout(20000),
        headers:{'Content-Type':'application/json','User-Agent':'aaif-contribution-radar',
          Authorization:'Bearer '+token},
        body:JSON.stringify({query:activeQuery(batch)})
      });
      if (!response.ok) break;
      const {data,errors}=await response.json();
      if (!data || errors?.length) break;
      for (const [index,row] of batch.entries()) {
        const result=activeResult(row,data['r'+index]);
        if (result) results.set(row.id,result);
      }
    } catch {
      break;
    }
  }
  return results;
}
