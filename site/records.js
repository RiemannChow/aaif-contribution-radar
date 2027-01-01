// Use the same repository boundaries, lifecycle events and status rules on
// GitHub Pages and in the scheduled collector. Only the collector reads files.
export function createRadar({ user, groups, projects }) {
  const config = { user, groups, projects };
  const lower = s => s?.toLowerCase();
  // Dedicated organizations include their SDKs and companion repositories. A
  // shared owner such as apache must never become a catch-all project.
  const orgs = new Map(), repositories = new Map();
  const batches = new Map();
  for (const p of projects) {
    const exact = p.scope === 'repo';
    const keys = exact ? [p.repo, ...(p.relatedRepos || [])] : [p.repo.split('/')[0]];
    const lookup = exact ? repositories : orgs;
    // Keep repository qualifiers separate from organization qualifiers.
    // Combining independent repos in a search does not combine their counts.
    const batch = p.group === 'independent' && !exact ? p.id : p.group;
    if (!batches.has(batch)) batches.set(batch, []);
    for (const key of keys.map(lower)) {
      if (lookup.has(key)) throw new Error('Duplicate project scope: ' + key);
      lookup.set(key, p.id);
      batches.get(batch).push((exact ? 'repo:' : 'org:') + key);
    }
  }
  orgs.set('aaif', 'radar');
  batches.get('aaif').push('org:aaif');
  // Keep each query near the size of the original AAIF and Apache searches.
  // A single large group can span several requests with the same warning label.
  const scopes = [...batches].flatMap(([id, terms]) => {
    const chunks = [];
    let query = '';
    for (const term of terms) {
      if (query && query.length + 1 + term.length > 190) {
        chunks.push({id, query});
        query = '';
      }
      query = query ? query + ' ' + term : term;
    }
    if (query) chunks.push({id, query});
    return chunks;
  });
  const mine = login => lower(login) === lower(user);
  const projectOf = repo => repositories.get(lower(repo)) ?? orgs.get(lower(repo?.split('/')[0]));
  const byDate = (a, b) => Date.parse(b.at)-Date.parse(a.at) || a.id.localeCompare(b.id);
  const itemKey = (repo, n) => lower(repo) + '#' + n;
  const publicRepo = repo => /^[\w.-]+\/[\w.-]+$/.test(repo) && !!projectOf(repo);
  const trim = s => String(s || '').replace(/\s+/g,' ').trim().slice(0, 280);
  const repoUrl = repo => 'https://github.com/' + repo;
  const itemUrl = item => repoUrl(item.repo) + (item.kind === 'pr' ? '/pull/' : '/issues/') + item.number;

  function classify(raw, previous) {
    const repo = raw.repository_url?.split('/repos/')[1];
    if (!publicRepo(repo) || raw.repository?.private || !Number.isInteger(raw.number)) return;
    const pr = raw.pull_request;
    const mergedAt = pr?.merged_at || previous?.mergedAt || null;
    const localLinks = [...(raw.body || '').matchAll(/\b(?:fix(?:es|ed)?|close[sd]?|resolve[sd]?)\s+#(\d+)/ig)];
    const item = {
      id: itemKey(repo, raw.number), repo, number:raw.number, project:projectOf(repo),
      kind:pr ? 'pr' : 'issue', title:trim(raw.title), own:mine(raw.user?.login),
      state:mergedAt ? 'merged' : raw.state === 'closed' ? 'closed' : raw.draft ? 'draft' : 'open',
      created:raw.created_at, updated:raw.updated_at, closed:raw.closed_at || null, mergedAt,
      comments:raw.comments || 0, related:[...new Set(localLinks.map(m => +m[1]))]
    };
    // A search index may lag behind a more recent pull request response.
    if (previous && Date.parse(previous.updated) > Date.parse(item.updated)) return structuredClone(previous);
    if (pr && previous?.detail) item.detail = previous.detail;
    return item;
  }

  function updatePull(item, pr) {
    if (pr.merged_at) item.mergedAt = pr.merged_at;
    item.state = item.mergedAt ? 'merged' : pr.state === 'closed' ? 'closed' : pr.draft ? 'draft' : 'open';
    item.closed = pr.closed_at || null;
    item.updated = pr.updated_at || item.updated;
    const prior = item.detail || {};
    item.detail = {
      sha:pr.head.sha, additions:pr.additions, deletions:pr.deletions, files:pr.changed_files,
      commits:pr.commits, conflict:pr.mergeable === false && pr.state === 'open',
      review:prior.review || null, ci:prior.sha === pr.head.sha ? prior.ci || null : null
    };
  }

  function checkState(runs, statuses, suites=[]) {
    const entries=runs.map(r=>({name:trim(r.name), state:r.conclusion || r.status}));
    // GitHub reports approvals on the suite before it creates any jobs.
    // A passing check from another app (e.g. DCO) can be the only visible run.
    const visible=new Set(runs.map(r=>r.check_suite?.id).filter(Boolean));
    for (const suite of suites) {
      if (suite.app?.slug==='github-actions' && suite.conclusion==='action_required' &&
          suite.latest_check_runs_count===0 && !visible.has(suite.id)) {
        entries.push({name:'GitHub Actions',state:'approval'});
        visible.add(suite.id);
      }
    }
    for (const s of statuses) {
      const requiresAccess=['failure','error'].includes(s.state) && /authorization required to deploy/i.test(s.description || '');
      entries.push({name:trim(s.context),state:requiresAccess?'authorization':s.state});
    }
    const states=entries.map(c=>c.state);
    if (!states.length) return null;
    const failures=['failure','error','timed_out','startup_failure'];
    const bad = states.filter(x => failures.includes(x)).length;
    const blocked=states.filter(x=>['authorization','action_required','approval'].includes(x)).length;
    const pending = states.filter(x => ['pending','in_progress','queued','waiting','requested','expected'].includes(x)).length;
    const good = states.filter(x => x === 'success').length;
    const state=bad?'failure':states.includes('action_required')?'action':
      states.includes('approval')?'approval':blocked?'authorization':
      pending?'pending':states.includes('cancelled')?'cancelled':good?'success':'skipped';
    const problems=entries.filter(c=>[...failures,'authorization','action_required','approval'].includes(c.state))
      .map(c=>c.name).filter(Boolean).sort().slice(0,10);
    return {state,total:states.length,bad,pending,good,blocked,problems};
  }

  function reviewState(reviews) {
    const latest = new Map();
    for (const r of [...reviews].sort((a,b) => a.id-b.id)) {
      const who = r.user?.login;
      if (!who || r.user.type === 'Bot' || mine(who)) continue;
      if (r.state === 'DISMISSED') latest.delete(who);
      if (['APPROVED','CHANGES_REQUESTED'].includes(r.state)) latest.set(who, r.state);
    }
    const decisions = [...latest.values()];
    return decisions.includes('CHANGES_REQUESTED') ? 'changes' : decisions.includes('APPROVED') ? 'approved' : null;
  }

  // Store metadata only. Never persist GitHub bodies, tokens, or raw event payloads.
  function event(kind, repo, at, key, title, url, ref, actor) {
    if (!publicRepo(repo) || !at || !Number.isFinite(Date.parse(at))) return;
    if (!url?.toLowerCase().startsWith(repoUrl(repo).toLowerCase() + '/') && url !== repoUrl(repo)) return;
    return { id:lower(repo) + ':' + kind + ':' + key, project:projectOf(repo), repo, at, kind,
      title:trim(title), url, ...(ref ? {ref} : {}), ...(actor ? {actor} : {}) };
  }

  function itemEvents(row) {
    if (!row.own) return [];
    const url = itemUrl(row);
    const e = (kind, at) => event(kind, row.repo, at, kind==='closed'?row.number+'-'+at:row.number, row.title, url, row.id);
    return [e(row.kind, row.created), row.mergedAt ? e('merged', row.mergedAt) :
      row.closed ? e('closed', row.closed) : null].filter(Boolean);
  }

  function interaction(row, obj, kind) {
    const who = obj.user?.login;
    if (!who || (!row.own && !mine(who)) || obj.user.type === 'Bot' || /\[bot\]$/.test(who)) return;
    const action = kind === 'review' && obj.state === 'APPROVED' ? 'approved' :
      kind === 'review' && obj.state === 'CHANGES_REQUESTED' ? 'changes' : kind;
    return event(action, row.repo, obj.submitted_at || obj.created_at, obj.id,
      row.title, obj.html_url, row.id, who);
  }

  function fromPublicEvent(e) {
    const repo = e.repo?.name;
    if (!publicRepo(repo) || !e.public || !mine(e.actor?.login)) return;
    const p = e.payload || {}, base = repoUrl(repo);
    const raw = p.issue || p.pull_request || p.discussion;
    const num = raw?.number || p.number;
    const ref = num ? itemKey(repo, num) : undefined;
    const create = (kind, title, url = base, key = e.id) =>
      event(kind, repo, e.created_at, key, title || repo, url, ref, user);
    const ext = p.comment || p.review;
    if (ext && raw && ['created','submitted'].includes(p.action)) {
      const kind = p.review ? 'review' : p.discussion ? 'discussion' : 'comment';
      return p.discussion ? create(kind, raw.title, ext.html_url, ext.id) :
        interaction({repo,id:ref,title:raw.title}, {...ext, user:e.actor, created_at:e.created_at}, kind);
    }
    switch (e.type) {
      case 'PushEvent': return create('push', (p.ref || '').replace(/^refs\/heads\//,''), p.head ? base + '/commit/' + p.head : base);
      case 'CreateEvent': return create('create', p.ref || repo);
      case 'DeleteEvent': return create('delete', p.ref);
      case 'WatchEvent': return create('star', repo);
      case 'ForkEvent': return create('fork', repo);
      case 'ReleaseEvent': return create('release', p.release?.name || p.release?.tag_name,p.release?.html_url);
      case 'DiscussionEvent': return create('discussion', raw?.title,raw?.html_url);
      case 'CommitCommentEvent': return create('comment',p.comment?.commit_id?.slice(0,7),p.comment?.html_url,p.comment?.id);
      case 'MemberEvent':
      case 'PublicEvent': return create('update',repo);
      case 'GollumEvent': return create('wiki',p.pages?.[0]?.title,p.pages?.[0]?.html_url);
      case 'PullRequestEvent':
      case 'IssuesEvent':
        if (p.action === 'opened' || (p.action === 'closed' && mine(raw?.user?.login))) return;
        if (num) return create(p.action === 'reopened' ? 'reopened' : 'update', raw?.title || '#' + num,
          raw?.html_url || base + (p.issue ? '/issues/' : '/pull/') + num);
    }
  }

  function fromCommit(c) {
    const repo = c.repository?.full_name;
    if (!publicRepo(repo) || c.repository.private || !mine(c.author?.login)) return;
    return event('commit',repo,c.commit.author.date,c.sha,c.commit.message.split('\n')[0],c.html_url);
  }

  function snapshot(rows, events, syncedAt, warnings=[]) {
    const valid = rows.filter(i => publicRepo(i.repo)).map(i => ({...i,project:projectOf(i.repo)}));
    const all = new Map();
    const lifecycle=valid.flatMap(itemEvents);
    // The public feed may provide a second, title-less PR update for a merge.
    const changes=new Set(lifecycle.map(e=>e.ref+'@'+Date.parse(e.at)));
    for (const e of events) {
      if (e?.kind==='ready_for_review' || e?.kind==='convert_to_draft') changes.add(e.ref+'@'+Date.parse(e.at));
    }
    for (const e of [...events, ...lifecycle]) {
      if (!e || !publicRepo(e.repo)) continue;
      if (e.kind==='update' && changes.has(e.ref+'@'+Date.parse(e.at))) continue;
      all.set(e.id,{...e,project:projectOf(e.repo)});
    }
    return {...config, syncedAt, warnings:[...new Set(warnings)].sort(),
      items:valid.filter(r=>r.own).sort((a,b)=>Date.parse(b.created)-Date.parse(a.created)||a.id.localeCompare(b.id)),
      events:[...all.values()].sort(byDate)};
  }

  return {
    scopes, mine, projectOf, byDate, itemKey, publicRepo, repoUrl, itemUrl, classify,
    updatePull, checkState, reviewState, event, itemEvents, interaction, fromPublicEvent,
    fromCommit, snapshot
  };
}
