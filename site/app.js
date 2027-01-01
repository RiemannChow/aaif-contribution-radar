import { mergeSnapshot, refreshPublic, recentlyUpdated, pullChanges } from './live.js?v=approval-1';
import { icon, logo, radar, escape as esc } from './graphics.js?v=groups-3';
import { displayTitle } from './titles.js?v=groups-2';
import { groupOf, projectCounts, projectSections, selection, totalPRs } from './projects.js?v=groups-2';
const $ = (id) => document.getElementById(id);
const origin = 'https://github.com/';
const repoURL = origin + 'RiemannChow/aaif-contribution-radar';
const link = (href, label, cls = '') =>
  `<a href="${esc(href?.startsWith(origin) ? href : origin)}" class="${cls}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const itemURL = (r) => origin + r.repo + (r.kind === 'pr' ? '/pull/' : '/issues/') + r.number;
const pagesize = 10;
const nav = { home: '贡献概览', pr: 'Pull Requests', issue: 'Issues', activity: '最近动态' };
const states = { open: '进行中', merged: '已合并', closed: '已关闭', draft: '草稿' };
const actions = {
  pr: '提交了 PR',
  issue: '创建了 Issue',
  merged: 'PR 已合并',
  closed: '关闭',
  reopened: '重新打开',
  ready_for_review: '转为待审',
  convert_to_draft: '转回草稿',
  changes: '要求修改',
  approved: '审查通过',
  review: '提交审查',
  comment: '发表评论',
  commit: '提交了代码',
  push: '推送代码',
  create: '创建引用',
  delete: '删除引用',
  star: '标星',
  fork: 'Fork 仓库',
  release: '发布版本',
  discussion: '参与讨论',
  wiki: '更新 Wiki',
  update: '更新'
};
const ciText = {
  failure: '检查失败',
  pending: '检查中',
  success: '检查通过',
  skipped: '检查跳过',
  cancelled: '检查取消',
  authorization: '部署待授权',
  approval: '工作流待批准',
  action: '检查待处理'
};
for (const [state, label] of Object.entries(ciText)) actions['ci_' + state] = label;
const reviewText = { changes: '收到修改请求', approved: '收到批准' };
const notes = {
  own: 'PR 和 Issue',
  initial: '等待首次完整同步',
  offline: '本次同步失败，显示上次快照',
  involvement: '参与记录',
  reviews: '审查',
  comments: '评论',
  events: '公开事件',
  pulls: 'PR 详情',
  stages: '草稿与待审记录',
  checks: '自动检查',
  status: '提交状态',
  commits: '提交记录',
  budget: '请求额度不足'
};
const when = (s) => new Date(+new Date(s) + 28800000).toISOString().slice(0, 16).replace('T', ' ');
const stamp = (s, full = false, label = '') =>
  `<time datetime="${esc(s)}" title="${label}${when(s)} 北京时间">${label}${full ? when(s) : when(s).slice(5).replace('-', '/')}</time>`;
const projectName = (p) => data.projects.find((x) => x.id === p)?.name || 'AAIF';
const matchGroup = (i) => !group || groupOf(data, i.project) === group;
const matchProject = (i) => matchGroup(i) && (!project || project === i.project);
const affiliation = (id) => {
  return data.groups.find((g) => g.id === groupOf(data, id))?.name || '';
};
const warningName = (key) => {
  const [source, kind] = key.split(':');
  if (!kind) return notes[key] || key;
  const name = data.groups.find((g) => g.id === source)?.name || projectName(source);
  return name + ' · ' + (notes[kind] || kind);
};
const within = (s) => !days || +new Date(s) >= Date.now() - days * 86400000;
let data,
  group = '',
  project = '',
  days = 0,
  page = 1,
  view = 'home',
  type = 'pr',
  results = [],
  busy = false,
  syncing = false,
  syncError = '';
const mine = () => data.items.filter((r) => within(r.created));
const badge = (row) =>
  chip(row.state === 'open' ? row.kind : row.state === 'draft' ? 'clock' : row.state, states[row.state]);
const empty = (msg) => `<div class="empty">${icon('search')}${msg}</div>`;
const eventTitle = (e) => e.title || e.repo;
const eventRef = (e) => (e.ref ? ' #' + e.ref.split('#').at(-1) : '');
const eventName = (e) =>
  (e.actor && e.actor !== data.user ? '@' + e.actor + ' ' : '') + (actions[e.kind] || '更新');
function eventIcon(e) {
  if (['ready_for_review', 'convert_to_draft'].includes(e.kind)) return 'pr';
  if (e.kind === 'closed') return 'check';
  return ['review', 'changes', 'discussion'].includes(e.kind) ? 'comment' : e.kind;
}

function updateRadarToggle() {
  const paused = $('hero').classList.contains('paused');
  const toggle = $('radar-toggle');
  toggle.title = paused ? '继续雷达扫描' : '暂停雷达扫描';
  toggle.setAttribute('aria-label', toggle.title);
  toggle.innerHTML = icon(paused ? 'play' : 'pause');
}

function renderGroups(counts) {
  const bar = $('groups');
  const focused = document.activeElement.dataset.scope;
  bar.innerHTML = [{ id: '', name: '全部' }, ...data.groups].map((g) => {
    const members = counts.filter((p) => !g.id || groupOf(data, p.id) === g.id);
    const n = totalPRs(members);
    const mark = !g.id ? icon('home') : g.id === 'independent' ? icon('box') : logo(g);
    return `<button data-scope="${esc(g.id)}" aria-pressed="${group === g.id}"
      title="${esc(g.name)} · ${n} 个 PR" aria-label="${esc(g.name)}，${n} 个 PR">
      ${mark}${esc(g.name)}<b>${n}</b></button>`;
  }).join('');
  if (focused != null)
    [...bar.children].find((b) => b.dataset.scope === focused)?.focus({ preventScroll: true });
}

function renderProjects(projects) {
  const all = { id: '', name: '全部项目', n: totalPRs(projects) };
  const panel = $('projects');
  const previous = panel.querySelector('[aria-pressed="true"]')?.dataset.project;
  const focused = panel.contains(document.activeElement) ? document.activeElement.dataset.project : null;
  const sections = projectSections(data, projects, group);
  const button = (p) =>
    `<button data-project="${esc(p.id)}" aria-pressed="${project === p.id}" aria-label="${esc(p.name)}，${p.n} 个 PR">
      ${p.id ? logo(p) : icon('home')}<span>${esc(p.name)}</span><b>${p.n}</b></button>`;
  panel.innerHTML = button(all) + sections.map((s) =>
    `<section aria-label="${esc(s.name)}">
      <div class="grouphead">${s.id === 'independent' ? icon('box') : logo(s)}
        ${esc(s.name)}<small>${totalPRs(s.projects)}</small></div>
      ${s.projects.map(button).join('')}</section>`
  ).join('');
  if (focused != null)
    [...panel.querySelectorAll('button')].find((b) => b.dataset.project === focused)?.focus({ preventScroll: true });
  // A bookmark or radar click can select a project far down the sidebar.
  // Scroll only that panel and keep its position during background refreshes.
  if (project && project !== previous) {
    const side = panel.parentElement;
    const selected = panel.querySelector('[aria-pressed="true"]');
    if (selected && side.clientHeight) {
      const top = selected.offsetTop - side.scrollTop;
      if (top < 0 || top + selected.offsetHeight > side.clientHeight)
        side.scrollTop = selected.offsetTop - (side.clientHeight - selected.offsetHeight) / 2;
    }
  }
  $('project').innerHTML = '<option value="">全部项目</option>' + sections.map((s) =>
    `<optgroup label="${esc(s.name)}">${s.projects.map((p) =>
      `<option value="${esc(p.id)}">${esc(p.name)} · ${p.n}</option>`).join('')}</optgroup>`
  ).join('');
  $('project').value = project;
  $('project').closest('label').classList.toggle('selected', Boolean(project));
}

function renderHero(rows, projects) {
  const prs = rows.filter((r) => r.kind === 'pr');
  const tracked = projects.filter((p) => p.id !== 'radar');
  const active = tracked.filter((p) => p.n && (!project || p.id === project));
  const label = project
    ? esc(projectName(project))
    : `覆盖 <b>${active.length}</b> / ${tracked.length} 个项目`;
  const stripes = project
    ? ''
    : `<div class="stripes" aria-hidden="true">${tracked.map((_, i) => `<i class="${i < active.length ? 'hit' : ''}"></i>`).join('')}</div>`;
  const metrics = [
    ['open', 'pr', '进行中', prs.filter((i) => i.state === 'open').length],
    ['merged', 'merged', '已合并', prs.filter((i) => i.state === 'merged').length],
    ['attention', 'focus', '需跟进', prs.filter(needsAttention).length],
    ['issue', 'issue', 'Issues', rows.length - prs.length]
  ];
  $('hero').innerHTML = `<div class="readout">
    <div class="prlabel">${icon('pr')}Pull Requests</div>
    <div class="big"><b>${prs.length}</b><div class="coverage">${stripes}${label}</div></div>
    <div class="stats">${metrics
      .map(
        ([key, symbol, name, n]) => `<button class="metric ${key}" data-metric="${key}">
      <span>${icon(symbol)}${name}</span><strong>${n}</strong></button>`
      )
      .join('')}</div>
    </div>
    <div class="radarbox">${radar(active)}
    <button id="radar-toggle" class="pause" type="button"></button></div>`;
  updateRadarToggle();
}

function renderLatest() {
  const recent = data.events.filter((e) => matchProject(e) && within(e.at)).slice(0, 6);
  $('latest').innerHTML =
    `<div class="panelhead"><h2>最近动态</h2><button data-nav="activity">查看全部 ${icon('arrow')}</button></div>
  <div class="moments">${
    recent
      .map((e) => {
        const kind = eventIcon(e);
        const ref = e.kind === 'commit' ? ' · ' + e.url.split('/').at(-1).slice(0, 7) : eventRef(e);
        const repo = e.repo.split('/').at(-1);
        const name =
          e.kind === 'closed'
            ? e.url.includes('/pull/')
              ? 'PR 已关闭'
              : 'Issue 已关闭'
            : actions[e.kind] || '更新';
        return link(
          e.url,
          `<span class="round ${esc(kind)}">${icon(kind)}</span>
      <div title="${esc(eventName(e) + ' · ' + eventTitle(e))}"><b>${esc(name)}</b>
      <small>${esc(repo + ref)}</small></div>
      <time datetime="${esc(e.at)}" title="${when(e.at)} 北京时间">${when(e.at).slice(0, 10) === when(latestCheck()).slice(0, 10) ? when(e.at).slice(-5) : when(e.at).slice(5, 10).replace('-', '/')}</time>`,
          'moment'
        );
      })
      .join('') || empty('暂无动态')
  }</div>`;
}

function render() {
  if (!data) return;
  const inRange = mine(),
    rows = inRange.filter(matchProject),
    counts = projectCounts(data, inRange),
    projects = counts.filter((p) => !group || groupOf(data, p.id) === group),
    overview = view === 'home';
  $('title').textContent = nav[view];
  $('nav')
    .querySelectorAll('button')
    .forEach((b) => {
      const selected = b.dataset.nav === view;
      b.classList.toggle('chosen', selected);
      b.setAttribute('aria-pressed', String(selected));
    });
  renderGroups(counts);
  renderProjects(projects);
  renderSync();
  $('notice').replaceChildren();
  if (project) {
    const current = data.projects.find((p) => p.id === project);
    $('notice').innerHTML =
      `<button data-reset-project title="清除项目筛选">${esc(projectName(project))} ${icon('x')}</button>` +
      (current ? link(origin + current.repo, esc(current.repo) + icon('external'), 'upstream') : '');
  }
  $('hero').hidden = !overview;
  $('latest').hidden = !overview;
  $('workspace').classList.toggle('single', !overview);
  if (overview) {
    renderHero(rows, projects);
    renderLatest();
  }
  $('section-title').textContent = overview
    ? '贡献记录'
    : { pr: 'PR 列表', issue: 'Issue 列表', activity: '公开动态' }[view];
  const prev = $('filter').value;
  const options =
    type === 'activity'
      ? Object.entries(actions).filter(([k]) => data.events.some((e) => matchProject(e) && e.kind === k))
      : Object.entries(states).filter(([k]) => type === 'pr' || ['closed', 'open'].includes(k));
  if (type === 'pr') options.push(['attention', '需跟进']);
  $('filter').innerHTML =
    `<option value="">${type === 'activity' ? '全部动态' : '全部状态'}</option>` +
    options.map(([v, t]) => `<option value="${v}" ${v === prev ? 'selected' : ''}>${t}</option>`).join('');
  $('tabs').hidden = !overview;
  if (overview) {
    const needs = rows.filter((i) => i.kind === 'pr' && needsAttention(i)).length;
    $('tabs').innerHTML = `<button data-quick="">全部 PR</button>
      <button data-quick="attention">需跟进 <em>${needs}</em></button>
      <button data-quick="merged">已合并</button>`;
    if (type === 'issue')
      $('tabs').insertAdjacentHTML('beforeend', '<button data-quick="issue">Issues</button>');
  }
  renderList();
}

function needsAttention(i) {
  const d = i.detail;
  return (
    ['draft', 'open'].includes(i.state) &&
    (d?.conflict ||
      d?.review === 'changes' ||
      ['failure', 'authorization', 'action', 'approval'].includes(d?.ci?.state))
  );
}

function chip(symbol, text) {
  return `<span class="badge ${esc(symbol)}">${icon(symbol)}${esc(text)}</span>`;
}

function rowHTML(i) {
  if (type === 'activity') {
    const symbol = eventIcon(i);
    return link(
      i.url,
      `<span class="round ${esc(symbol)}">${icon(symbol)}</span>
     <span class="text"><b>${esc(eventName(i) + ' · ' + eventTitle(i))}</b>
     <small>${esc(i.repo + eventRef(i))} <i>·</i> ${stamp(i.at)}</small></span>${icon('external')}`,
      'record'
    );
  }
  const d = i.detail;
  const ci = d?.ci?.state;
  const tag = d?.conflict ? '存在冲突' : d?.review === 'changes' ? '要求修改' : ciText[ci];
  const attention = needsAttention(i);
  const symbol =
    ['authorization', 'action', 'approval'].includes(ci) && !d?.conflict && d.review !== 'changes' ? 'clock' : 'closed';
  const state = attention ? chip(symbol, tag) : badge(i);
  const check =
    !attention && tag
      ? `<span class="good ${esc(ci)}">${icon(ci === 'success' ? 'approved' : 'clock')}${esc(tag)}</span>`
      : '';
  const showUpdate = i.kind === 'pr' && $('order').value === 'updated' &&
    Date.parse(i.updated) > Date.parse(i.created);
  const date = showUpdate ? stamp(i.updated, false, '更新 ') : stamp(i.created, false, '创建 ');
  return `<button class="record" data-id="${esc(i.id)}" title="${esc(i.title)}">
    <span class="projecticon">${logo({ id: i.project })}</span>
    <span class="text"><b>${esc(displayTitle(i))}</b>
    <small>${esc(i.repo.split('/').at(-1))} <em>#${i.number}</em><i>·</i> ${date}
    ${i.comments ? icon('comment') + Number(i.comments) : ''}</small></span>
    ${check}${state}${icon('right')}</button>`;
}

function emptyRecords(filtered) {
  if (filtered || (!group && !project) || type === 'activity' ||
      data.items.some((i) => matchProject(i) && i.kind === type))
    return empty('当前筛选下没有记录');
  const projects = data.projects.filter((p) => (!group || p.group === group) && (!project || p.id === project));
  if (!projects.length) return empty('当前筛选下没有记录');
  const name = type === 'pr' ? 'PR' : 'Issue';
  const links = projects.map((p) =>
    link(origin + p.repo + '/issues', logo(p) + esc(p.name) + icon('external'), 'issue-link')
  ).join('');
  return `<div class="tracking"><strong>暂无 ${name} 记录</strong>
    <p>已跟踪 ${projects.length} 个项目，公开贡献会在下一次同步后显示。</p>
    <h3>查看 GitHub Issues</h3><div class="issue-links">${links}</div></div>`;
}

function renderList() {
  if (!data) return;
  const q = $('search').value.trim().toLowerCase(),
    f = $('filter').value,
    feed = type === 'activity';
  const quick = type === 'issue' ? 'issue' : f;
  $('ordering').hidden = type !== 'pr';
  for (const b of $('tabs').querySelectorAll('button')) {
    b.classList.toggle('current', b.dataset.quick === quick);
    b.setAttribute('aria-pressed', String(b.dataset.quick === quick));
  }
  $('refine').hidden = view === 'home' && type === 'pr' && ['', 'attention', 'merged'].includes(f);
  results = (feed ? data.events : mine()).filter((i) => {
    if (!matchProject(i) || (feed ? !within(i.at) : i.kind !== type)) return false;
    if (f && (f === 'attention' ? !needsAttention(i) : f !== (feed ? i.kind : i.state))) return false;
    return (
      !q ||
      [
        i.title,
        feed ? '' : displayTitle(i),
        i.repo,
        projectName(i.project),
        feed ? eventRef(i) + ' ' + eventName(i) : '#' + i.number
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  });
  if (type === 'pr' && $('order').value === 'updated') results.sort(recentlyUpdated);
  const pages = Math.max(1, Math.ceil(results.length / pagesize));
  page = Math.min(pages, page);
  const params = new URLSearchParams();
  if (view !== 'home') params.set('view', view);
  if (view === 'home' && type === 'issue') params.set('tab', type);
  if (group) params.set('group', group);
  if (project) params.set('project', project);
  if (days) params.set('days', String(days));
  if (type === 'pr' && $('order').value === 'created') params.set('sort', 'created');
  if (f) params.set('status', f);
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
  $('list').innerHTML =
    results
      .slice((page - 1) * pagesize, page * pagesize)
      .map(rowHTML)
      .join('') || emptyRecords(q || f);
  $('export').disabled = !results.length;
  $('pager').innerHTML = `<span>共 ${results.length} 条</span>
    <button aria-label="上一页" data-page="-1" ${page === 1 ? 'disabled' : ''}>${icon('left')}</button>
    ${page} / ${pages}
    <button aria-label="下一页" data-page="1" ${page === pages ? 'disabled' : ''}>${icon('right')}</button>`;
}

function showDialog(html) {
  $('detail').innerHTML = html;
  $('modal').showModal();
}
function detail(i) {
  const d = i.detail,
    url = itemURL(i),
    ci = d?.ci;
  const attr = (name, value) => `<div><dt>${name}</dt><dd>${value}</dd></div>`;
  const related = data.items.filter(
    (x) => x.repo === i.repo && x.kind === 'pr' && x.related.includes(i.number)
  );
  const refs =
    i.kind === 'pr'
      ? i.related.map((n) => link(origin + i.repo + '/issues/' + n, '#' + n))
      : related.map((p) => link(itemURL(p), '#' + p.number));
  const ev = data.events.filter((e) => e.ref === i.id);
  showDialog(`<div class="sub">${esc(i.repo)} #${i.number}</div><h2 id="modalTitle">${esc(i.title)}</h2>
    ${badge(i)}<dl>${attr('项目', esc(affiliation(i.project) + ' · ' + projectName(i.project)))}
    ${attr('创建时间', stamp(i.created, true))}${attr('最近更新', stamp(i.updated, true))}
    ${i.mergedAt ? attr('合并时间', stamp(i.mergedAt, true)) : ''}
    ${refs.length ? attr(i.kind === 'pr' ? '关联 Issue' : '关联 PR', refs.join(' ')) : ''}
    ${
      d
        ? attr(
            '代码变更',
            `${d.commits} 个提交 · ${d.files} 个文件 <span class="success">+${d.additions}</span> <span class="bad">−${d.deletions}</span>`
          ) +
          attr('审查', reviewText[d.review] || '暂无明确审查结论') +
          attr(
            'CI',
            link(url + '/checks', ci ? `${ciText[ci.state]} · 共 ${ci.total} 项` : '查看 GitHub 检查')
          ) +
          (ci?.problems?.length ? attr('待处理检查', ci.problems.map(esc).join('<br>')) : '') +
          (d.conflict ? attr('合并', '存在冲突') : '')
        : ''
    }</dl>
    <h3>相关动态</h3>${ev.map((e) => link(e.url, esc(eventName(e)) + stamp(e.at, true), 'log')).join('')}
    ${link(url, '在 GitHub 查看 ' + icon('external'), 'primary')}`);
}
function latestCheck() {
  return data.live && Date.parse(data.live.at) >= Date.parse(data.syncedAt) ? data.live.at : data.syncedAt;
}
function refreshLabel() {
  const changes = data.live?.changes;
  if (!changes) return '已查询';
  const added = changes.added.length, updated = changes.updated.length;
  if (!added && !updated) return 'PR 无变化';
  return [added && `新增 ${added}`, updated && `更新 ${updated}`].filter(Boolean).join(' · ');
}
function renderSync() {
  const at = latestCheck();
  const live = at === data.live?.at;
  const stale = Date.now() - Date.parse(at) > 3 * 3600000;
  const partial = live ? data.live.warnings.length : data.warnings.length;
  const status = $('sync');
  status.classList.toggle('warning', !syncing && !!(syncError || stale || partial));
  const label = syncing ? '正在同步…' : syncError || (stale ? '更新延迟' :
    partial ? '部分数据待更新' : live ? refreshLabel() : '同步于');
  const clock = new Date(Date.parse(at) + 28800000).toISOString().slice(11, 19);
  const time = live && !stale ? `<time datetime="${esc(at)}" title="${when(at)} 北京时间">${clock}</time>` : stamp(at);
  status.innerHTML = `<i></i>${label} ${syncing || syncError ? '' : time}`;
}
function syncInfo() {
  const changes = data.live?.changes;
  const ids = changes ? [...changes.added, ...changes.updated] : [];
  const changed = data.items.filter((row) => ids.includes(row.id)).sort(recentlyUpdated);
  showDialog(`<h2 id="modalTitle">同步状态</h2><p>时间均为北京时间。</p>
    ${syncError ? `<p class="bad">${esc(syncError)}，保留已有数据。请稍后重试。</p>` : ''}
    ${data.live ? `<p>上次手动刷新 ${stamp(data.live.at, true)}</p>` : ''}
    ${changes ? `<p>与刷新前相比，所有项目共新增 ${changes.added.length} 条 PR，更新 ${changes.updated.length} 条。</p>` : ''}
    ${changed.map((row) => link(itemURL(row), esc(row.repo) + ' #' + row.number + ' · ' +
      states[row.state] + stamp(row.updated, true), 'log')).join('')}
    ${data.live?.warnings.length ? `<p class="bad">手动刷新未完成 · ${data.live.warnings.map((k) => esc(warningName(k))).join('、')}</p>` : ''}
    <p>后台快照 ${stamp(data.syncedAt, true)}</p>
    ${data.warnings.length ? `<p class="bad">快照待更新 · ${data.warnings.map((k) => esc(warningName(k))).join('、')}</p>` : ''}
    <p>手动刷新会直接查询 GitHub，更新本页的公开 PR、Issue 和近期动态。优先检查有变化或正在查看的 PR，最多两条。完整的审查、评论和 CI 由后台同步。</p>
    <p>GitHub Actions 每 30 分钟计划同步一次，排队和索引可能造成延迟。此页每 5 分钟重新读取已发布的快照。</p>
    <p>统计 @${esc(data.user)} 在 ${data.projects.length} 个项目和 AAIF 组织中的公开记录。AAIF、CNCF 和 AgentScope 按项目组织追踪。Apache 各项目、OceanBase、seekdb 和 OceanSeek 分仓库统计，seekdb 包含配套 SDK。</p>
    <p>PR 默认按 GitHub 最近更新时间排列。可在列表标题下切换到最新创建。时间范围按 PR 和 Issue 的创建时间、动态的发生时间筛选。</p>
    <p>“需跟进”包含有冲突、收到修改请求、检查失败或等待授权的开放 PR。CI 汇总仅反映已报告的检查，时间线记录观察到状态变化的时间。</p>
    ${link(repoURL + '/actions/workflows/radar.yml', '查看同步任务 ' + icon('external'), 'primary')}
    <button id="reload" class="ctrl">${icon('refresh')}立即从 GitHub 同步</button>`);
}
function download() {
  const feed = type === 'activity';
  const header = feed
    ? ['时间（北京时间）', '归属', '项目', '仓库', '动态', '标题', '链接']
    : ['创建时间（北京时间）', '归属', '项目', '仓库', '编号', '标题', '状态', 'CI', '链接'];
  const rows = results.map((i) => [
    when(feed ? i.at : i.created),
    affiliation(i.project),
    projectName(i.project),
    i.repo,
    ...(feed
      ? [eventName(i), i.title, i.url]
      : [i.number, i.title, states[i.state], ciText[i.detail?.ci?.state] || '', itemURL(i)])
  ]);
  const quote = (value) =>
    '"' +
    String(value)
      .replace(/^(\s*[=+\-@])/, "'$1")
      .replaceAll('"', '""') +
    '"';
  const csv = [header, ...rows].map((r) => r.map(quote).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  a.download = (project || group || 'contributions') +
    '-' + type + '-' + when(latestCheck()).slice(0, 10) + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function transition(next, kind, filter = '') {
  view = next;
  type = kind;
  page = 1;
  $('filter').value = '';
  $('search').value = '';
  render();
  if (filter) {
    $('filter').value = filter;
    renderList();
  }
}
document.addEventListener('click', (e) => {
  if (
    e.target === $('modal') &&
    (e.clientX < $('modal').getBoundingClientRect().left ||
      e.clientX > $('modal').getBoundingClientRect().right ||
      e.clientY < $('modal').getBoundingClientRect().top ||
      e.clientY > $('modal').getBoundingClientRect().bottom)
  )
    $('modal').close();
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'refresh') return syncNow();
  if (b.hasAttribute('data-scope')) {
    group = b.dataset.scope;
    project = '';
    $('search').value = '';
    $('filter').value = '';
    $('projects').parentElement.scrollTop = 0;
    page = 1;
    render();
    return;
  }
  if (b.hasAttribute('data-reset-project') || b.hasAttribute('data-project')) {
    project = b.dataset.project || '';
    page = 1;
    render();
    return;
  }
  if (b.id === 'reload') {
    $('modal').close();
    return syncNow();
  }
  if (!data) return;
  if (b.id === 'export') return download();
  if (b.id === 'sync') return syncInfo();
  if (b.id === 'radar-toggle') {
    $('hero').classList.toggle('paused');
    return updateRadarToggle();
  }
  const d = b.dataset;
  if (d.id) return detail(data.items.find((i) => i.id === d.id));
  if (d.page) {
    page += Number(d.page);
    renderList();
    $('records').scrollIntoView({ block: 'start' });
    return;
  }
  if ('quick' in d) {
    if (type !== 'pr' || d.quick === 'issue')
      return transition('home', d.quick === 'issue' ? 'issue' : 'pr', d.quick === 'issue' ? '' : d.quick);
    $('filter').value = d.quick;
    page = 1;
    renderList();
    return;
  }
  if (d.metric) {
    const kind = d.metric === 'issue' ? 'issue' : 'pr';
    transition('home', kind, kind === 'issue' ? '' : d.metric);
    $('records').scrollIntoView({ block: 'start' });
    return;
  }
  if (d.nav || d.group) {
    if (d.nav) {
      if (d.nav === 'home') project = '';
      transition(d.nav, d.nav === 'home' ? 'pr' : d.nav);
    } else {
      project = d.group && project !== d.group ? d.group : '';
      transition('home', 'pr');
    }
    window.scrollTo(0, 0);
  }
});
$('project').onchange = () => {
  project = $('project').value;
  page = 1;
  render();
};
$('search').oninput = $('filter').onchange = $('order').onchange = () => {
  page = 1;
  renderList();
};
$('period').onchange = () => {
  days = Number($('period').value);
  page = 1;
  render();
};
async function readSnapshot() {
  const response = await fetch('data.json', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('fetch failed');
  const next = await response.json();
  if (!Array.isArray(next.items) || !Array.isArray(next.events) || !Array.isArray(next.projects))
    throw new Error('bad data');
  if (!next.groups) {
    next.groups = [{ id: 'aaif', name: 'AAIF' }];
    next.projects.forEach((p) => (p.group = 'aaif'));
  }
  return next;
}

async function syncNow() {
  if (syncing) return;
  if (!data) await load();
  if (!data || syncing) return;
  syncing = true;
  syncError = '';
  $('refresh').disabled = true;
  renderSync();
  const before = data;
  const archive = readSnapshot().catch(() => null);
  try {
    const focus = results.slice((page - 1) * pagesize, page * pagesize)
      .find((row) => row.kind === 'pr' && ['open', 'draft'].includes(row.state))?.id;
    data = await refreshPublic(data, {
      focus,
      onItems(next) {
        data = next;
        render();
      }
    });
  } catch (error) {
    syncError = error.message === 'limited' ? 'GitHub 限流' :
      error.message === 'incomplete' ? '查询不完整' : '刷新失败';
  } finally {
    const next = await archive;
    syncing = false;
    $('refresh').disabled = false;
    if (next) data = mergeSnapshot(data, next);
    if (!syncError && data.live) data.live.changes = pullChanges(before, data);
    render();
  }
}

async function load() {
  if (busy || syncing) return;
  busy = true;
  if (!data) $('refresh').disabled = true;
  try {
    const next = await readSnapshot();
    if (syncing) return;
    if (!data) {
      data = next;
      const params = new URLSearchParams(location.search);
      ({ group, project } = selection(data, params));
      if (Object.hasOwn(nav, params.get('view'))) view = params.get('view');
      type = view === 'home' ? (params.get('tab') === 'issue' ? 'issue' : 'pr') : view;
      $('order').value = params.get('sort') === 'created' ? 'created' : 'updated';
      if ([2, 7, 30, 90].includes(+params.get('days'))) days = +params.get('days');
      $('period').value = String(days);
      render();
      if ([...$('filter').options].some((o) => o.value === params.get('status'))) {
        $('filter').value = params.get('status');
        renderList();
      }
    } else {
      if (Date.parse(next.syncedAt) > Date.parse(latestCheck())) syncError = '';
      data = mergeSnapshot(data, next);
      render();
    }
  } catch (error) {
    if (syncing) return;
    console.error(error);
    $('sync').innerHTML = '读取失败';
    $('notice').innerHTML =
      `${data ? '当前显示上次快照。' : '暂时无法载入数据。'}<button id="reload">重新加载</button>`;
    if (!data) $('list').innerHTML = empty('请检查网络后重试');
  } finally {
    busy = false;
    if (!syncing) $('refresh').disabled = false;
  }
}
document.querySelectorAll('[data-icon]').forEach((i) => (i.innerHTML = icon(i.dataset.icon)));
load();
setInterval(() => {
  if (!document.hidden) load();
}, 300000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) load();
});
