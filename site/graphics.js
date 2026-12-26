const paths = {
  box: 'm12 2 9 5v10l-9 5-9-5V7l9-5ZM3 7l9 5 9-5m-9 5v10',
  focus: 'M12 8v5m0 3v.1M10 4a2.3 2.3 0 0 1 4 0l8 14a2 2 0 0 1-2 3H4a2 2 0 0 1-2-3Z',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  check: 'm5 12 4 4L19 6',
  pause: 'M9 5v14M15 5v14',
  play: 'M7 4l12 8-12 8z',
  home: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  pr: 'M5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5v8m0 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M19 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5V9q0-4-4-4h-3m3-3-3 3 3 3',
  merged:
    'M5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5v8m0 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M19 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M5 8q2 9 11 9',
  issue: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M13.3 12a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  activity: 'M2 12h5l4-9 4 18 3-9h4',
  comment: 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 3v-3q-1 0-1-2V6q0-2 2-2z',
  external: 'M6 18 18 6M7 6h11v11',
  down: 'm6 9 6 6 6-6',
  right: 'm9 6 6 6-6 6',
  left: 'm15 6-6 6 6 6',
  x: 'M6 6l12 12M18 6 6 18',
  menu: 'M3 5h18M3 12h18M3 19h18',
  closed: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-12-3 6 6m0-6-6 6',
  approved: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  calendar: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  download: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  code: 'm8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
  commit: 'M2 12h5m10 0h5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  refresh: 'M20 5v5h-5m-11 9v-5h5M4 9a8.5 8.5 0 0 1 16 1M20 15a8.5 8.5 0 0 1-16-1'
};
export const icon = (name) =>
  `<svg class="icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name] || paths.activity}"/></svg>`;
export const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const vectors = new Set(['cncf', 'openenv', 'kubernetes', 'helm', 'argo', 'prometheus',
  'opentelemetry', 'cert-manager', 'etcd', 'containerd', 'backstage', 'crossplane',
  'istio', 'envoy', 'cilium', 'harbor', 'coredns', 'jaeger', 'flux', 'keda', 'vitess', 'tikv',
  'paimon', 'agentscope']);
const icons = new Set(['dolphinscheduler', 'flink', 'doris', 'pulsar', 'spark', 'hudi', 'rocketmq']);
export function logo({ id }) {
  // OceanSeek's documentation uses the same icon as the OceanBase site.
  if (id === 'oceanseek') id = 'oceanbase';
  const extension = vectors.has(id) ? 'svg' : icons.has(id) ? 'ico' : 'png';
  const path = id === 'radar' || id === 'aaif' ? 'AAIF_Symbol_Black.svg' : id + '.' + extension;
  return `<img class="logo" alt="" src="assets/${escape(path)}">`;
}

// Scale only the sweep and grid. Pin positions and labels use the projected coordinates.
export function radar(groups) {
  const start = -39;
  const dots = [
    [-108, -37],
    [88, -51],
    [109, 32],
    [-87, 52]
  ];
  const spread = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const [cx, cy, W, H, r, sy] = [355, 139, 710, 284, 240, 0.43];
  const nz = '#6596ef',
    ink = '#2872ff',
    stroke = '#6495ef';
  const defs = `<defs>
   <linearGradient id="edge" x2="1" y2=".1"><stop stop-color="#89bfff" stop-opacity=".28"/><stop offset=".22" stop-color="#b9e1ff"/><stop offset=".48" stop-color="#bad7fd" stop-opacity=".74"/><stop offset=".85" stop-color="#82b6ff" stop-opacity=".72"/><stop offset="1" stop-color="#548cff" stop-opacity=".5"/></linearGradient>
   <linearGradient id="glass" x2=".6" y2="1"><stop stop-color="white" stop-opacity=".92"/><stop offset=".5" stop-color="#ebf6ff" stop-opacity=".66"/><stop offset="1" stop-color="#d2e5ff" stop-opacity=".78"/></linearGradient>
   <linearGradient id="tail" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#66c3ff" stop-opacity="0"/><stop offset=".66" stop-color="#488aff" stop-opacity=".21"/><stop offset="1" stop-color="#377bff" stop-opacity=".63"/></linearGradient>
   <radialGradient id="ping"><stop stop-color="${ink}" stop-opacity=".95"/><stop offset="1" stop-color="${ink}" stop-opacity="0"/></radialGradient>
   <radialGradient id="glow"><stop stop-color="#4a92ff" stop-opacity=".25"/><stop offset="1" stop-color="#4a92ff" stop-opacity="0"/></radialGradient>
   <radialGradient id="jewel" cx=".35" cy=".25" r=".8"><stop stop-color="#a9e5ff"/><stop offset=".45" stop-color="#488aff"/><stop offset="1" stop-color="#1647d0"/></radialGradient>
   <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><circle r=".86" cx="1" cy="1" fill="${nz}" opacity=".32"/></pattern>
   </defs>`;
  const bg = `<g transform="skewX(-42) scale(1 .63)"><rect x="-640" y="-350" width="1280" height="700" fill="url(#grid)"/></g>
  <ellipse rx="300" ry="125" cy="38" fill="url(#glow)"/>
  ${[16, 9, 3].map((y, i) => `<g transform="translate(0 ${y})"><ellipse rx="243" ry="104" fill="url(#edge)" opacity="${0.24 + i * 0.13}" stroke="white" stroke-width="2"/><path d="M-243 0A243 104 0 0 0 243 0" fill="none" stroke="#74a7f2" opacity=".55" stroke-width=".8"/></g>`).join('')}
  <ellipse rx="244" ry="105" fill="url(#glass)" stroke="#fff" stroke-width="2.8"/>`;
  // Undo the vertical projection to find when the rotating beam crosses each pin.
  const markers = groups
    .slice(0, 4)
    .map((p, i) => {
      const [x, y] = dots[i],
        sign = x < 0 ? -1 : 1,
        dy = y < 0 ? -1 : 1;
      const angle = (Math.atan2(y / sy, x) * 180) / Math.PI;
      const phase = ((angle - start + 360) % 360) / 360 - 1;
      const pin = '#2b65ee';
      return `<g transform="translate(${x} ${y})" style="--phase:${phase.toFixed(7)}">
    <path d="M0 0 l${sign * 22} ${dy * 22}h${sign * 23}" fill="none" stroke="#5086ed" opacity=".8" stroke-width="1.1"/>
    <circle r="20" fill="url(#ping)" opacity=".65"/><circle class="radar-echo" r="10" stroke="${pin}" fill="none" opacity="0"/>
    <circle r="9" stroke="${pin}" stroke-opacity=".48" fill="${pin}" fill-opacity=".11"/>
    <circle r="4.7" stroke="white" stroke-width="1.7" fill="${pin}"/>
    </g>`;
    })
    .join('');
  const sweep = `<g transform="rotate(${start})"><g class="radar-sweep">
     <path d="M0 0L${r * 0.36} -${r * 0.933}A${r} ${r} 0 0 1 ${r} 0Z" fill="url(#tail)"/>
     <path d="M0 0H${r}" stroke="${ink}" stroke-opacity=".14" stroke-width="7"/>
     <path d="M0 0H${r}" stroke="${ink}" stroke-width="3"/>
     <circle cx="${r}" r="4" fill="white" stroke="${ink}"/>
  </g></g>`;
  const rings = `<g transform="scale(1 ${sy})">
    <g stroke="${stroke}" stroke-width="1.35" fill="none">
      ${spread(9, (i) => `<circle r="${(r * (i + 1)) / 5}" opacity="${i > 4 ? 0.18 : i === 4 ? 0.74 : 0.42}" stroke-dasharray="${i === 5 || i === 2 ? '4 5' : 'none'}"/>`)}
      ${spread(12, (i) => `<path transform="rotate(${i * 15})" d="M-400 0H400" opacity="${i % 3 ? 0.15 : 0.31}" stroke-dasharray="${i % 3 ? '2 6' : 'none'}"/>`)}
    </g>
    <g stroke="#568cf5" stroke-width="1.58">
      ${spread(180, (i) => `<path transform="rotate(${i * 2})" d="M0 -${r - 4}v${i % 5 ? 4 : 10}" opacity="${i % 5 ? 0.4 : 0.9}"/>`)}
    </g>
    ${sweep}
    <circle r="27" fill="url(#ping)" opacity=".62"/><circle r="17" fill="#d7edff" stroke="white" stroke-width="2"/><circle r="11" fill="#376bfa"/>
  </g>`;
  const center = `<circle r="15" cy="-5" fill="url(#ping)"/><circle cy="-6" r="8.5" fill="url(#jewel)" stroke="white" stroke-width="2"/>`;
  const tags = groups
    .slice(0, 4)
    .map((p, i) => {
      const [x, y] = dots[i],
        left = x < 0;
      return `<button class="map-tag ${left ? 'west' : ''}" data-group="${escape(p.id)}" style="left:${(100 * (cx + x + (left ? -39 : 39))) / W}%;top:${(100 * (cy + y + (y < 0 ? -22 : 22))) / H}%" title="查看 ${escape(p.name)} 的 PR">${logo(p)}<span>${escape(p.name)}</span><b>${escape(p.n)}</b></button>`;
    })
    .join('');
  return `<div class="scope" role="group" aria-label="PR 数量排名靠前的项目">
   <svg viewBox="0 0 ${W} ${H}" aria-hidden="true" class="art">${defs}<g transform="translate(${cx} ${cy})">${bg}${rings}${center}${markers}</g></svg>${tags}</div>`;
}
