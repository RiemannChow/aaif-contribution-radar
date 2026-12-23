const paths = {
  pause:'M9 5v14M15 5v14', play:'M7 4l12 8-12 8z',
  home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  pr:'M5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5v8m0 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M19 16a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5V9q0-4-4-4h-3m3-3-3 3 3 3',
  merged:'M5 8a2.5 2.5 0 1 0 0-5 2.5 2.5 0 1 0 0 5v8m0 0a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M19 15a2.5 2.5 0 1 0 0 5 2.5 2.5 0 1 0 0-5M5 8q2 9 11 9',
  issue:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M13.3 12a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  activity:'M2 12h5l4-9 4 18 3-9h4',
  comment:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 3v-3q-1 0-1-2V6q0-2 2-2z',
  external:'M6 18 18 6M7 6h11v11', down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',
  x:'M6 6l12 12M18 6 6 18', menu:'M3 5h18M3 12h18M3 19h18',
  closed:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0m-12-3 6 6m0-6-6 6',
  approved:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
  download:'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
  commit:'M2 12h5m10 0h5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0',
  refresh:'M20 5v5h-5m-11 9v-5h5M4 9a8.5 8.5 0 0 1 16 1M20 15a8.5 8.5 0 0 1-16-1'
};
export const icon = name => `<svg class="icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]||paths.activity}"/></svg>`;
export const escape = s => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const logo = p => `<img class="logo" alt="" src="assets/${escape(p.id)}.${['openenv','radar'].includes(p.id)?'svg':'png'}">`;

// A polar grid with labels for the four largest groups in the selected period.
export function radar(projects) {
  const labels = [[-89,-43,-1],[76,-67,1],[121,44,1],[-57,68,-1]];
  const start = -34;
  const ticks = Array.from({length:144},(_,i)=>`<path transform="rotate(${i*2.5})" d="M0 -153v${i%6?3:9}"/>`);
  const rings = [36,72,108,144,182,222,268,318].map(r=>`<circle r="${r}" />`);
  const axes = Array.from({length:6},(_,i)=>`<path transform="rotate(${i*30})" d="M0 -350V350"/>`);
  return `<svg class="radar" viewBox="0 0 540 232" role="img" aria-label="PR 数量排名靠前的项目">
    <defs>
      <linearGradient id="wedge" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#29aaff" stop-opacity="0"/><stop offset=".72" stop-color="#43caff" stop-opacity=".19"/>
        <stop offset="1" stop-color="#63edff" stop-opacity=".52"/>
      </linearGradient>
      <radialGradient id="beacon"><stop stop-color="#56f6fc" stop-opacity=".76"/><stop offset="1" stop-color="#47c9ff" stop-opacity="0"/></radialGradient>
    </defs>
    <g transform="translate(270 117)">
      <g fill="none" stroke="#82b6ff" stroke-opacity=".25">${rings.join('')}
      <g stroke-dasharray="3 4">${axes.join('')}</g>
      <g stroke-opacity=".7">${ticks.join('')}</g></g>
      <g transform="rotate(${start})">
        <g class="radar-sweep">
          <path d="M0 0L91 -157.62A182 182 0 0 1 182 0Z" fill="url(#wedge)"/>
          <path d="M0 0H182" stroke="#68edff" stroke-opacity=".18" stroke-width="5"/>
          <path d="M0 0H182" stroke="#9cfaff" stroke-width="1.5"/>
        </g>
      </g>
      <circle r="21" fill="url(#beacon)"/><circle r="4" fill="#fff"/>
      ${projects.slice(0,4).map((p,i)=>{
        const [x,y,sign]=labels[i];
        // Negative delays keep the beam and echoes in phase even on the first turn.
        const angle = Math.atan2(y,x)*180/Math.PI;
        const phase = ((angle-start+360)%360)/360 - 1;
        return `<g transform="translate(${x} ${y})" style="--phase:${phase.toFixed(6)}">
          <circle class="radar-echo" r="9" fill="none" stroke="#8bffed" opacity="0"/>
          <circle class="radar-flash" r="25" fill="url(#beacon)" opacity="0"/>
          <circle r="18" fill="url(#beacon)"/><circle r="8" stroke="#63ffe2" stroke-opacity=".55" fill="none"/>
          <circle r="4" fill="#82ffea" stroke="white"/>
          <text x="${sign*16}" y="5" fill="white" text-anchor="${sign<0?'end':'start'}" font-size="14" font-weight="550">${escape(p.name)}<tspan fill="#8effe6" font-weight="700">  ${p.n}</tspan></text>
        </g>`;
      }).join('')}
    </g>
  </svg>`;
}
