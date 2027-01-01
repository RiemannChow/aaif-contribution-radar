import { createRadar } from './records.js?v=approval-1';

const day = 86400000;
const github = 'https://api.github.com';

// Keep creation dates intact for period filters, while showing activity on old
// pulls alongside newly opened ones. Never substitute the poll time for either.
export function recentlyUpdated(a, b) {
  return Date.parse(b.updated) - Date.parse(a.updated) ||
    Date.parse(b.created) - Date.parse(a.created) || a.id.localeCompare(b.id);
}

// Compare what was visible before the click with the combined API and Pages
// result. One PR can have multiple changes but only counts once.
export function pullChanges(before, after) {
  const previous = new Map(before.items.map((row) => [row.id, row]));
  const added = [], updated = [];
  for (const row of after.items) {
    if (row.kind !== 'pr') continue;
    const prior = previous.get(row.id);
    if (!prior) {
      added.push(row.id);
      continue;
    }
    const a = prior.detail, b = row.detail;
    if (prior.updated !== row.updated || prior.state !== row.state ||
        prior.title !== row.title || prior.comments !== row.comments ||
        (a?.sha && b?.sha && a.sha !== b.sha) || !!a?.conflict !== !!b?.conflict ||
        (a?.review ?? null) !== (b?.review ?? null) || a?.ci?.state !== b?.ci?.state)
      updated.push(row.id);
  }
  return { added, updated };
}

// A later read from Pages can still contain older results from GitHub Search.
// Preserve records already observed in this tab until the archive catches up.
export function mergeSnapshot(current, next) {
  if (!current || current.user !== next.user) return next;
  if (Date.parse(next.syncedAt) < Date.parse(current.syncedAt)) return current;
  if (!current.live) return next;
  const newer = Date.parse(current.live.at) >= Date.parse(next.syncedAt);
  const newPoll = Date.parse(next.syncedAt) > Date.parse(current.syncedAt);
  const rows = new Map(next.items.map((row) => [row.id, row]));
  for (const row of current.items) {
    const other = rows.get(row.id);
    // GitHub does not always bump updated_at for CI. If a newer archive is
    // available, only override its checks for pulls we queried directly.
    const preferLive = newer && (!newPoll || current.live.verified?.includes(row.id));
    if (!other || Date.parse(row.updated) > Date.parse(other.updated) ||
        (row.updated === other.updated && (preferLive || (row.mergedAt && !other.mergedAt))))
      rows.set(row.id, row);
  }
  const merged = createRadar(next).snapshot([...rows.values()], [...current.events, ...next.events],
    next.syncedAt, next.warnings);
  return { ...merged, refreshed: next.refreshed, live: current.live };
}

export async function refreshPublic(base, { fetcher = fetch, focus, onItems } = {}) {
  const radar = createRadar(base);
  const user = encodeURIComponent(base.user);
  const signal = AbortSignal.timeout(15000);
  const get = async (path) => {
    const response = await fetcher(github + path, { cache: 'no-store', credentials: 'omit', signal });
    if (!response.ok) {
      const limited = [403, 429].includes(response.status);
      throw new Error(limited ? 'limited' : 'unavailable');
    }
    const body = await response.json();
    if (body.incomplete_results) throw new Error('incomplete');
    return body;
  };

  // Overlap the last published poll by a day so delayed indexing and edits
  // to old PRs are picked up. Search once across groups, then filter locally.
  const since = new Date(Date.parse(base.syncedAt) - day).toISOString().slice(0, 19) + 'Z';
  const query = encodeURIComponent('author:' + base.user + ' is:public updated:>=' + since);
  const rows = new Map(base.items.map((row) => [row.id, row]));
  const events = [...base.events];
  const warnings = new Set();
  const verified = [];
  const changed = new Map();
  let received = 0;
  for (let page = 1; page <= 3; page++) {
    const result = await get('/search/issues?q=' + query + '&sort=updated&order=desc&per_page=100&page=' + page);
    if (!Number.isInteger(result.total_count) || !Array.isArray(result.items))
      throw new Error('incomplete');
    for (const raw of result.items) {
      const repo = raw.repository_url?.split('/repos/')[1];
      if (!radar.publicRepo(repo) || !radar.mine(raw.user?.login)) continue;
      const id = radar.itemKey(repo, raw.number);
      const prior = rows.get(id);
      const row = radar.classify(raw, prior);
      if (!row?.own || !Number.isFinite(Date.parse(row.updated)) || !Number.isFinite(Date.parse(row.created))) continue;
      rows.set(id, row);
      if (prior?.updated !== row.updated || prior?.state !== row.state) changed.set(id, row);
    }
    received += result.items.length;
    if (received >= result.total_count) break;
    if (!result.items.length || page === 3) {
      warnings.add('own');
      break;
    }
  }

  const at = new Date().toISOString();
  const result = () => ({
    ...radar.snapshot([...rows.values()], events, base.syncedAt, base.warnings),
    refreshed: base.refreshed,
    live: { at, warnings: [...warnings], verified: [...verified] }
  });
  // Show new counts and merges without waiting for slower details.
  onItems?.(result());

  const optional = async (label, run) => {
    try {
      await run();
    } catch (error) {
      warnings.add(label);
      if (error.message === 'limited') warnings.add('budget');
    }
  };
  const enrich = async (item) => {
    const row = { ...item };
    const root = '/repos/' + row.repo;
    const pull = root + '/pulls/' + row.number;
    const pr = await get(pull);
    if (pr.number !== row.number || !radar.mine(pr.user?.login)) throw new Error('incomplete');
    if (Date.parse(pr.updated_at) < Date.parse(row.updated)) return;
    const prior = row.detail;
    radar.updatePull(row, pr);
    row.title = pr.title || row.title;
    row.comments = pr.comments ?? row.comments;
    rows.set(row.id, row);
    verified.push(row.id);
    if (prior?.sha && prior.sha !== row.detail.sha)
      events.push(radar.event('push', row.repo, row.updated, row.detail.sha, row.title,
        radar.itemUrl(row) + '/commits/' + row.detail.sha, row.id, base.user));
    if (row.state === 'merged' || row.state === 'closed') return;
    const head = root + '/commits/' + row.detail.sha;
    await Promise.all([
      optional('reviews', async () => {
        const reviews = await get(pull + '/reviews?per_page=100');
        if (reviews.length === 100) throw new Error('incomplete');
        row.detail.review = radar.reviewState(reviews);
        events.push(...reviews.map((r) => radar.interaction(row, r, 'review')));
      }),
      optional('checks', async () => {
        const [checks, status, suites] = await Promise.all([
          get(head + '/check-runs?per_page=100'), get(head + '/status?per_page=100'),
          get(head + '/check-suites?per_page=100')
        ]);
        if (checks.total_count > checks.check_runs.length || status.total_count > status.statuses.length ||
            !Array.isArray(suites.check_suites) || suites.total_count > suites.check_suites.length)
          throw new Error('incomplete');
        row.detail.ci = radar.checkState(checks.check_runs, status.statuses, suites.check_suites);
      })
    ]);
  };

  // Never fan out to every open PR on an anonymous browser connection.
  const pulls = [...changed.values()].filter((r) => r.kind === 'pr' && r.id !== focus);
  const selected = rows.get(focus);
  if (selected?.kind === 'pr') pulls.unshift(selected);
  // Public events sometimes arrive before Search indexes a new pull. An
  // "opened" event can carry only a number, so verify it against the repo.
  const readFeed = async () => {
    const feed = await get('/users/' + user + '/events/public?per_page=100');
    events.push(...feed.map(radar.fromPublicEvent));
    const missing = new Map();
    for (const event of feed) {
      if (event.type !== 'PullRequestEvent' || event.payload?.action !== 'opened' ||
          !event.public || !radar.mine(event.actor?.login)) continue;
      const repo = event.repo?.name;
      const number = event.payload.number ?? event.payload.pull_request?.number;
      if (!radar.publicRepo(repo) || !Number.isInteger(number) || number < 1) continue;
      const id = radar.itemKey(repo, number);
      if (!rows.has(id)) missing.set(id, { repo, number });
    }
    if (missing.size > 2) warnings.add('own');
    await Promise.all([...missing.values()].slice(0, 2).map(({ repo, number }) => optional('pulls', async () => {
      const root = '/repos/' + repo;
      const pr = await get(root + '/pulls/' + number);
      const target = pr.base?.repo;
      if (target?.full_name?.toLowerCase() !== repo.toLowerCase() || target.private ||
          pr.number !== number || !radar.mine(pr.user?.login)) return;
      const row = radar.classify({ ...pr, repository_url: github + root, pull_request: pr });
      if (!row?.own || !Number.isFinite(Date.parse(row.created)) || !Number.isFinite(Date.parse(row.updated)))
        throw new Error('incomplete');
      radar.updatePull(row, pr);
      rows.set(row.id, row);
    })));
  };
  await Promise.all([
    ...pulls.slice(0, 2).map((row) => optional('pulls', () => enrich(row))),
    optional('events', readFeed),
    optional('commits', async () => {
      const commits = await get('/search/commits?q=author%3A' + user + '&sort=committer-date&order=desc&per_page=100');
      events.push(...commits.items.map(radar.fromCommit));
    })
  ]);
  return result();
}
