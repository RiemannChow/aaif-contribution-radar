import test from 'node:test';
import assert from 'node:assert/strict';
import { classify, config, snapshot } from '../scripts/radar.mjs';
import { refreshPublic, mergeSnapshot, pullChanges, recentlyUpdated } from '../site/live.js';

const synced = '2026-12-29T12:00:00Z';
const later = '2026-12-29T13:00:00Z';
const repo = 'apache/arrow';
const raw = {
  repository_url: 'https://api.github.com/repos/' + repo,
  user: { login: config.user }, number: 42, title: 'Test title',
  state: 'open', created_at: '2024-01-02T03:04:05Z', updated_at: synced, pull_request: {}
};
const old = snapshot([classify(raw)], [], synced, ['apache:commits']);
const merged = { ...raw, state: 'closed', updated_at: later, closed_at: later,
  pull_request: { merged_at: later }, title: 'Reviewed title', comments: 2 };
const ok = (value) => Response.json(value);
function api(items, overrides = {}) {
  return async (url, options) => {
    const { origin, pathname, searchParams } = new URL(url);
    assert.equal(origin, 'https://api.github.com');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.credentials, 'omit');
    assert.ok(options.signal instanceof AbortSignal);
    if (overrides[pathname]) return overrides[pathname](searchParams);
    if (pathname === '/search/issues') {
      assert.equal(searchParams.get('q'), 'author:' + config.user + ' is:public updated:>=2026-12-28T12:00:00Z');
      assert.equal(searchParams.get('sort'), 'updated');
      return ok({ items, total_count: items.length });
    }
    if (pathname === '/search/commits') return ok({ items: [] });
    if (pathname.endsWith('/events/public')) return ok([]);
    if (pathname.endsWith('/pulls/42'))
      return ok({ ...merged, merged_at: later, head: { sha: '123' } });
    throw new Error('unexpected request ' + pathname);
  };
}

test('one click shows merges and new issues before enrichment, without losing archive metadata', async () => {
  const issue = { ...raw, number: 43, pull_request: undefined, updated_at: later };
  let early;
  const next = await refreshPublic(old, {
    fetcher: api([merged, issue, { ...issue, number: 44, user: { login: 'other' } },
      { ...issue, repository_url: 'https://api.github.com/repos/apache/untracked' }]),
    onItems: (data) => { early = data; }
  });
  for (const data of [early, next]) {
    assert.equal(data.items.length, 2);
    assert.equal(data.items[0].state, 'merged');
    assert.equal(data.items[0].title, merged.title);
    assert.equal(data.items[0].comments, 2);
    assert.equal(data.items[1].kind, 'issue');
    assert.equal(data.events.filter((e) => e.kind === 'merged').length, 1);
    assert.deepEqual(data.live.warnings, []);
    assert.deepEqual(data.warnings, old.warnings);
    assert.equal(data.syncedAt, synced);
  }
  assert.equal(old.items[0].state, 'open');
  assert.equal(old.live, undefined);
  const repeated = await refreshPublic(next, { fetcher: api([raw]) });
  assert.deepEqual(repeated.items, next.items);
  assert.deepEqual(repeated.events, next.events);
});

test('visibility and scheduled rereads cannot undo live changes, even if a newer archive lags', async () => {
  const live = await refreshPublic(old, { fetcher: api([merged]) });
  for (const syncedAt of [old.syncedAt, '2026-12-29T12:02:00Z', '2099-01-01T00:00:00Z']) {
    const result = mergeSnapshot(live, { ...old, syncedAt });
    assert.equal(result.items[0].state, 'merged');
    assert.equal(result.events.filter((e) => e.kind === 'merged').length, 1);
  }
  assert.equal(mergeSnapshot(live, { ...old, syncedAt: '2026-12-01' }), live);
  const fresh = snapshot([classify({ ...merged, updated_at: '2026-12-29T14:00:00Z', comments: 3 })], [], later);
  assert.equal(mergeSnapshot(live, fresh).items[0].comments, 3);
});

test('an updated visible pull can change even if the search index is behind', async () => {
  const fetcher = api([], {
    '/repos/apache/arrow/pulls/42': () => ok({ ...raw, updated_at: later, head: { sha: '123' } }),
    '/repos/apache/arrow/pulls/42/reviews': () => ok([{ id: 1, state: 'APPROVED', user: { login: 'alice' } }]),
    '/repos/apache/arrow/commits/123/check-runs': () => ok({ check_runs: [{ conclusion: 'success' }] }),
    '/repos/apache/arrow/commits/123/check-suites': () => ok({ check_suites: [] }),
    '/repos/apache/arrow/commits/123/status': () => ok({ statuses: [] })
  });
  const result = await refreshPublic(old, { fetcher, focus: old.items[0].id });
  assert.deepEqual(result.live.warnings, []);
  assert.equal(result.items[0].detail.ci.state, 'success');
  assert.equal(result.items[0].detail.review, 'approved');
  assert.equal(result.items[0].updated, later);
  assert.equal(old.items[0].detail, undefined);
});

test('partial, offline and rate limited searches do not stamp success', async () => {
  for (const [reason, fetcher] of [
    ['incomplete', async () => ok({ incomplete_results: true, items: [] })],
    ['limited', async () => new Response(null, { status: 429 })],
    ['offline', async () => { throw new Error('offline'); }]
  ]) {
    let rendered = false;
    await assert.rejects(refreshPublic(old, { fetcher, onItems: () => { rendered = true; } }), { message: reason });
    assert.equal(rendered, false);
    assert.equal(old.live, undefined);
  }
});

test('pagination and unavailable extra services preserve successful changes', async () => {
  const fetcher = api([], {
    '/search/issues': (params) => ok({
      items: params.get('page') === '1' ? [raw] : [merged], total_count: 2
    }),
    '/search/commits': () => new Response(null, { status: 503 }),
    '/repos/apache/arrow/pulls/42': () => new Response(null, { status: 403 })
  });
  const result = await refreshPublic(old, { fetcher });
  assert.equal(result.items[0].state, 'merged');
  assert.deepEqual(result.live.warnings.sort(), ['budget', 'commits', 'pulls']);
});

test('an older PR with a new push ranks ahead of a newer creation without changing original dates', () => {
  const earlier = classify({ ...raw, updated_at: later });
  const newer = classify({ ...raw, number: 43, created_at: synced });
  const data = snapshot([earlier, newer], [], synced);
  assert.equal(data.items[0].number, 43);
  const list = [...data.items].sort(recentlyUpdated);
  assert.deepEqual(list.map((i) => i.number), [42, 43]);
  assert.equal(list[0].created, raw.created_at);
  assert.equal(list[0].updated, later);
  assert.equal(data.items[0].number, 43);
});

test('manual refresh reports new and changed pulls once and ignores clock-only and issue changes', () => {
  const added = classify({ ...raw, number: 43 });
  const issue = classify({ ...raw, number: 44, pull_request: undefined });
  const result = snapshot([classify(merged), added, issue], [], later);
  assert.deepEqual(pullChanges(old, result), { added: [added.id], updated: [old.items[0].id] });
  assert.deepEqual(pullChanges(result, { ...result, syncedAt: synced, items: [classify(merged), added] }),
    { added: [], updated: [] });
  const checked = { ...old.items[0], detail: { ci: { state: 'failure' } } };
  assert.deepEqual(pullChanges(old, { items: [checked] }), { added: [], updated: [checked.id] });
});

test('a verified public opening fills a search gap, deduplicates events and excludes forks and other users', async () => {
  const opening = {
    type: 'PullRequestEvent', public: true, actor: raw.user, repo: { name: repo },
    payload: { action: 'opened', number: 43 }, created_at: later
  };
  const requests = [];
  const fetcher = api([], {
    ['/users/' + config.user + '/events/public']: () => ok([
      opening, opening, { ...opening, public: false, payload: { action: 'opened', number: 444 } },
      { ...opening, repo: { name: config.user + '/arrow' } },
      { ...opening, payload: { action: 'opened', pull_request: { number: 45 } } }
    ]),
    '/repos/apache/arrow/pulls/43': () => {
      requests.push(43);
      return ok({ ...raw, number: 43, base: { repo: { full_name: repo } }, head: { sha: 'new' } });
    },
    '/repos/apache/arrow/pulls/45': () => {
      requests.push(45);
      return ok({ ...raw, number: 45, base: { repo: { full_name: repo } }, user: { login: 'someone' } });
    }
  });
  const next = await refreshPublic(old, { fetcher });
  assert.deepEqual(next.live.warnings, []);
  assert.deepEqual(requests, [43, 45]);
  assert.deepEqual(pullChanges(old, next), { added: ['apache/arrow#43'], updated: [] });
  assert.equal(next.events.filter((e) => e.ref === 'apache/arrow#43').length, 1);
});

test('a new Pages snapshot updates CI for PRs missed by the direct checks even without updated_at changes', () => {
  const withCI = state => ({ ...old.items[0], detail: { ci: { state } } });
  const current = { ...old, items: [withCI('pending')], live: { at: later, verified: [] } };
  const next = { ...old, items: [withCI('success')], syncedAt: '2026-12-29T12:10:00Z' };
  const combined = mergeSnapshot(current, next);
  assert.equal(combined.items[0].detail.ci.state, 'success');
  assert.deepEqual(pullChanges(current, combined), { added: [], updated: [old.items[0].id] });
  current.live.verified.push(old.items[0].id);
  assert.equal(mergeSnapshot(current, next).items[0].detail.ci.state, 'pending');
});

test('manual refresh distinguishes a pending workflow from a passing DCO', async () => {
  const suite = { id: 8, app: { slug: 'github-actions' }, latest_check_runs_count: 0, conclusion: 'action_required' };
  const fetcher = (response) => api([], {
    '/repos/apache/arrow/pulls/42': () => ok({ ...raw, updated_at: later, head: { sha: '123' } }),
    '/repos/apache/arrow/pulls/42/reviews': () => ok([]),
    '/repos/apache/arrow/commits/123/check-runs': () => ok({ check_runs: [{ name: 'DCO', conclusion: 'success' }] }),
    '/repos/apache/arrow/commits/123/check-suites': () => ok(response),
    '/repos/apache/arrow/commits/123/status': () => ok({ statuses: [] })
  });
  const focus = old.items[0].id;
  const result = await refreshPublic(old, { fetcher: fetcher({ check_suites: [suite] }), focus });
  assert.equal(result.items[0].detail.ci.state, 'approval');
  assert.deepEqual(result.live.warnings, []);
  const partial = await refreshPublic(result, { fetcher: fetcher({ total_count: 2, check_suites: [] }), focus });
  assert.deepEqual(partial.live.warnings, ['checks']);
  assert.equal(partial.items[0].detail.ci.state, 'approval');
  const ready = await refreshPublic(result, { fetcher: fetcher({ check_suites: [] }), focus });
  assert.equal(ready.items[0].detail.ci.state, 'success');
  assert.deepEqual(pullChanges(result, ready).updated, [focus]);
});

test('the visible PR keeps a slot even when other projects have multiple updates', async () => {
  const changes = [43, 44, 45].map((number) => ({ ...raw, number, updated_at: later }));
  const seen = [];
  const mock = api(changes);
  const fetcher = async (url, options) => {
    const match = new URL(url).pathname.match(/\/pulls\/(\d+)$/);
    if (!match) return mock(url, options);
    seen.push(+match[1]);
    return ok({ ...merged, number: +match[1], merged_at: later, head: { sha: '123' } });
  };
  const focus = old.items[0].id;
  const result = await refreshPublic(old, { fetcher, focus });
  assert.deepEqual(seen, [42, 43]);
  assert.equal(result.items.find(r=>r.id===focus).state,'merged');
  assert.equal(result.items.length,4);
});
