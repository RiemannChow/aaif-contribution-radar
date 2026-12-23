import {icon,logo,radar,escape as esc} from './graphics.js';
const $=id=>document.getElementById(id);
const origin='https://github.com/';
const repoURL=origin+'RiemannChow/aaif-contribution-radar';
const link=(href,label,cls='')=> `<a href="${esc(href?.startsWith(origin)?href:origin)}" class="${cls}" target="_blank" rel="noopener noreferrer">${label}</a>`;
const itemURL=r=>origin+r.repo+(r.kind==='pr'?'/pull/':'/issues/')+r.number;
const pagesize=10;
const nav={home:'贡献概览',pr:'我的 PR',issue:'我的 Issue',activity:'动态时间线'};
const states={open:'进行中',merged:'已合并',closed:'已关闭',draft:'草稿'};
const actions={pr:'提交 PR',issue:'创建 Issue',merged:'合并 PR',closed:'关闭',reopened:'重新打开',
  changes:'要求修改',approved:'批准 PR',review:'提交审查',comment:'发表评论',commit:'提交代码',push:'推送代码',
  create:'创建引用',delete:'删除引用',star:'标星',fork:'Fork 仓库',release:'发布版本',discussion:'参与讨论',wiki:'更新 Wiki',update:'更新'};
const ciText={failure:'检查失败',pending:'检查中',success:'检查通过',skipped:'检查跳过',cancelled:'检查取消',authorization:'部署待授权',action:'检查待处理'};
for(const [state,label] of Object.entries(ciText)) actions['ci_'+state]=label;
const reviewText={changes:'收到修改请求',approved:'收到批准'};
const notes={initial:'等待首次完整同步',offline:'本次同步失败，显示上次快照',involvement:'参与记录',reviews:'审查',comments:'评论',events:'公开事件',pulls:'PR 详情',checks:'自动检查',status:'提交状态',commits:'提交记录',budget:'请求额度不足'};
const when=s=>new Date(+new Date(s)+28800000).toISOString().slice(0,16).replace('T',' ');
const stamp=(s,full=false)=>`<time datetime="${esc(s)}" title="${when(s)} 北京时间">${when(s).slice(full?0:5)}</time>`;
const button=(type,key,text,active=false)=> `<button data-${type}="${esc(key)}" aria-pressed="${active}">${text}</button>`;
const projectName=p=>data.projects.find(x=>x.id===p)?.name || 'AAIF';
const matchProject=i=>!project || project===i.project;
const within=s=>!days || +new Date(s)>=Date.now()-days*86400000;
let data,project='',days=0,page=1,view='home',type='pr',results=[],busy=false;
const mine=()=>data.items.filter(r=>within(r.created));
const groups=()=>{
  const all=[...data.projects];
  if([...data.items,...data.events].some(r=>r.project==='radar')) all.push({id:'radar',name:'AAIF'});
  return all.map(p=>({...p,n:mine().filter(r=>r.project===p.id && r.kind==='pr').length}));
};
const kindOf=row=>row.state==='merged'?'merged':row.state==='closed'?'closed':row.kind;
const badge=row=>`<span class="badge ${row.state}">${states[row.state]}</span>`;
const empty=msg=>`<div class="empty">${icon('search')}${msg}</div>`;
const eventTitle=e=>e.title||e.repo;
const eventRef=e=>e.ref?' #'+e.ref.split('#').at(-1):'';
const eventName=e=> (e.actor && e.actor!==data.user ? '@'+e.actor+' ' : '')+(actions[e.kind]||'更新');
const eventIcon=e=> ['review','changes','discussion'].includes(e.kind)?'comment':e.kind;

function updateRadarToggle(){
  const paused=$('hero').classList.contains('paused');
  const toggle=$('radar-toggle');
  toggle.title=paused?'继续雷达扫描':'暂停雷达扫描';
  toggle.setAttribute('aria-label',toggle.title);
  toggle.innerHTML=icon(paused?'play':'pause');
}

function renderHero(rows,projects){
  const prs=rows.filter(r=>r.kind==='pr');
  const count=key=>key==='issue'?rows.length-prs.length:prs.filter(r=>r.state===key).length;
  const active=projects.filter(p=>p.n && (!project||p.id===project)).sort((a,b)=>b.n-a.n);
  const scope=project?projectName(project):`覆盖 ${active.length} / ${projects.length} 个项目`;
  const metrics=['open','merged','closed',...(count('draft')?['draft']:[]),'issue'];
  $('hero').innerHTML=`<div class="readout">
      <div class="eyebrow">${icon('pr')} Pull Requests</div>
      <div class="total"><strong>${prs.length}</strong><span>${esc(scope)}</span></div>
      <div class="metrics">${metrics.map(key=>button('metric',key,
        `<span class="label"><b class="dot ${key}"></b>${states[key]||'Issues'}</span><strong>${count(key)}</strong>`)).join('')}</div>
    </div>${radar(active)}
    <button id="radar-toggle" class="radar-toggle" type="button"></button>`;
  updateRadarToggle();
}
function render(){
  if(!data) return;
  const rows=mine().filter(matchProject), projects=groups();
  $('title').textContent=nav[view];
  $('nav').innerHTML=Object.entries(nav).map(([k,t])=>button('nav',k,icon(k)+t+
    (['pr','issue'].includes(k)?`<small>${rows.filter(i=>i.kind===k).length}</small>`:''),k===view)).join('');
  $('projects').innerHTML=projects.map(p=>button('group',p.id,logo(p)+esc(p.name)+`<small>${p.n}</small>`,project===p.id)).join('');
  const stale=Date.now()-Date.parse(data.syncedAt)>3*3600000;
  const warning=stale || data.warnings.length;
  $('sync').classList.toggle('warning',!!warning);
  $('sync').innerHTML=`<b></b>${warning?(stale?'更新延迟':'部分数据待更新'):'同步于'} ${stamp(data.syncedAt)}`;
  $('notice').innerHTML=project?button('clear','',esc(projectName(project))+' '+icon('x')):'';
  $('hero').hidden=view!=='home';
  if(view==='home') renderHero(rows,projects);
  $('workspace').classList.toggle('wide',view!=='home');
  $('latest').hidden=view!=='home';
  if(view==='home'){
    const recent=data.events.filter(e=>matchProject(e)&&within(e.at)).slice(0,8);
    $('latest').innerHTML=`<div class="paneltop"><h2>最近动态</h2><button data-nav="activity">查看全部 ${icon('right')}</button></div>
      <div class="timeline">${recent.map(e=>link(e.url,`<i class="event ${e.kind}">${icon(eventIcon(e))}</i>
      <span><strong>${esc(eventName(e))}</strong>${stamp(e.at)}
      <span class="reference">${esc(e.repo+eventRef(e))}</span></span>`,'moment')).join('')||empty('暂无动态')}</div>`;
  }
  const tabs=view==='home'?['pr','issue']:[type];
  const tabNames={pr:'Pull Requests',issue:'Issues',activity:'公开动态'};
  $('tabs').innerHTML=tabs.map(k=>button('type',k,tabNames[k]+`<small>${k==='activity'?data.events.filter(e=>matchProject(e)&&within(e.at)).length:rows.filter(i=>i.kind===k).length}</small>`,type===k)).join('');
  const prev=$('filter').value;
  const options=type==='activity'?Object.entries(actions).filter(([k])=>data.events.some(e=>e.kind===k)):
    Object.entries(states).filter(([k])=>type==='pr'||['closed','open'].includes(k));
  if(type==='pr') options.push(['attention','需跟进']);
  $('filter').innerHTML=`<option value="">${type==='activity'?'全部动态':'全部状态'}</option>`+
    options.map(([v,t])=>`<option value="${v}" ${v===prev?'selected':''}>${t}</option>`).join('');
  renderList();
}

function needsAttention(i) {
  const d=i.detail;
  return ['draft','open'].includes(i.state) && (d?.conflict || d?.review==='changes'||['failure','authorization','action'].includes(d?.ci?.state));
}
function rowHTML(i){
  const feed=type==='activity';
  const meta=feed? i.repo+eventRef(i) : i.repo+' #'+i.number;
  const symbol=feed?eventIcon(i):kindOf(i);
  const d=i.detail;
  const tag=d?.conflict?'存在冲突':d?.review==='changes'?'要求修改':d?.ci?ciText[d.ci.state]:'';
  const tone=['authorization','action'].includes(d?.ci?.state)?'wait':needsAttention(i)?'bad':d?.ci?.state;
  const desc=`<span class="rowIcon ${feed?symbol:i.state}">${icon(symbol)}</span>
      <span class="copy"><strong>${esc(feed?eventName(i)+' · '+eventTitle(i):i.title)}</strong>
      <span class="meta"><span>${esc(meta)}</span><em>·</em>${stamp(feed?i.at:i.created)}
      ${!feed && i.comments?' <span class="comments">'+icon('comment')+i.comments+'</span>':''}
      ${tag?' <span class="ci '+tone+'">'+tag+'</span>':''}</span></span>`;
  if(feed) return link(i.url,desc+icon('external'),'row');
  return `<button class="row" data-id="${esc(i.id)}">${desc}${badge(i)}${icon('right')}</button>`;
}

function renderList(){
  if(!data)return;
  const q=$('search').value.trim().toLowerCase(),f=$('filter').value,feed=type==='activity';
  results=(feed?data.events:mine()).filter(i=>{
    if(!matchProject(i) || (feed?!within(i.at):i.kind!==type)) return false;
    if(f && (f==='attention'?!needsAttention(i):f!==(feed?i.kind:i.state)))return false;
    return !q || [i.title,i.repo,projectName(i.project),feed?eventRef(i)+' '+eventName(i):'#'+i.number].join(' ').toLowerCase().includes(q);
  });
  const pages=Math.max(1,Math.ceil(results.length/pagesize));
  page=Math.min(pages,page);
  const params=new URLSearchParams();
  if(view!=='home') params.set('view',view);
  if(view==='home'&&type==='issue')params.set('tab',type);
  if(project)params.set('project',project);
  if(days)params.set('days',String(days));
  if(f)params.set('status',f);
  history.replaceState(null,'',location.pathname+(params.size?'?'+params:''));
  $('list').innerHTML=results.slice((page-1)*pagesize,page*pagesize).map(rowHTML).join('')||empty('当前筛选下没有记录');
  $('export').disabled=!results.length;
  $('pager').innerHTML=`<span>共 ${results.length} 条</span>
    <button aria-label="上一页" data-page="-1" ${page===1?'disabled':''}>${icon('left')}</button>
    ${page} / ${pages}
    <button aria-label="下一页" data-page="1" ${page===pages?'disabled':''}>${icon('right')}</button>`;
}

function showDialog(html) {
  $('detail').innerHTML=html;
  $('modal').showModal();
}
function detail(i) {
  const d=i.detail, url=itemURL(i),ci=d?.ci;
  const attr=(name,value)=>`<div><dt>${name}</dt><dd>${value}</dd></div>`;
  const related=data.items.filter(x=>x.repo===i.repo&&x.kind==='pr'&&x.related.includes(i.number));
  const refs=i.kind==='pr'?i.related.map(n=>link(origin+i.repo+'/issues/'+n,'#'+n)):related.map(p=>link(itemURL(p),'#'+p.number));
  const ev=data.events.filter(e=>e.ref===i.id);
  showDialog(`<div class="sub">${esc(i.repo)} #${i.number}</div><h2 id="modalTitle">${esc(i.title)}</h2>
    ${badge(i)}<dl>${attr('创建时间',stamp(i.created,true))}${attr('最近更新',stamp(i.updated,true))}
    ${i.mergedAt?attr('合并时间',stamp(i.mergedAt,true)):''}
    ${refs.length?attr(i.kind==='pr'?'关联 Issue':'关联 PR',refs.join(' ')):''}
    ${d?attr('代码变更',`${d.commits} 个提交 · ${d.files} 个文件 <span class="success">+${d.additions}</span> <span class="bad">−${d.deletions}</span>`)
      +attr('审查',reviewText[d.review]||'暂无明确审查结论')
      +attr('CI',link(url+'/checks',ci?`${ciText[ci.state]} · 共 ${ci.total} 项`:'查看 GitHub 检查'))
      +(ci?.problems?.length?attr('待处理检查',ci.problems.map(esc).join('<br>')):'')
      +(d.conflict?attr('合并','存在冲突'):''):''}</dl>
    <h3>相关动态</h3>${ev.map(e=>link(e.url,esc(eventName(e))+stamp(e.at,true),'log')).join('')}
    ${link(url,'在 GitHub 查看 '+icon('external'),'primary')}`);
}
function syncInfo(){
  showDialog(`<h2 id="modalTitle">同步状态</h2><p>上次获取于 ${stamp(data.syncedAt,true)}（北京时间）。</p>
    ${data.warnings.length?`<p class="bad">待更新 · ${data.warnings.map(k=>esc(notes[k]||k)).join('、')}</p>`:''}
    <p>GitHub Actions 每 30 分钟计划同步一次，排队和索引可能造成延迟。此页每 5 分钟重新读取已发布的快照。</p>
    <p>统计 @${esc(data.user)} 在 AAIF 和 ${data.projects.length} 个项目组织下的公开记录。PR 和 Issue 按创建时间筛选，动态按发生时间筛选。公开事件可能不完整。</p>
    <p>“需跟进”包含有冲突、收到修改请求、检查失败或等待授权的开放 PR。CI 汇总仅反映已报告的检查，时间线记录观察到状态变化的时间。</p>
    ${link(repoURL+'/actions/workflows/radar.yml','查看同步任务 '+icon('external'),'primary')}
    <button id="reload" class="control">${icon('refresh')}重新读取快照</button>`);
}
function download(){
  const feed=type==='activity';
  const header=feed?['时间（北京时间）','项目','仓库','动态','标题','链接']:['创建时间（北京时间）','项目','仓库','编号','标题','状态','CI','链接'];
  const rows=results.map(i=>[when(feed?i.at:i.created),projectName(i.project),i.repo,...(feed?[eventName(i),i.title,i.url]:[i.number,i.title,states[i.state],ciText[i.detail?.ci?.state]||'',itemURL(i)])]);
  const quote=value=>'"'+String(value).replace(/^(\s*[=+\-@])/,"'$1").replaceAll('"','""')+'"';
  const csv=[header,...rows].map(r=>r.map(quote).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  a.download='AAIF-'+type+'-'+when(data.syncedAt).slice(0,10)+'.csv';
  a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function menu(on){
  $('side').classList.toggle('visible',on);
  $('menu').setAttribute('aria-expanded',String(on));
  $('shade').hidden=!on;
  if(on)$('side').querySelector('a').focus();
}
function transition(next,kind,filter=''){
  view=next; type=kind; page=1;
  $('filter').value=''; $('search').value='';
  render();
  if(filter){$('filter').value=filter;renderList()}
}
document.addEventListener('click',e=>{
  if(e.target===$('modal') && (e.clientX<$('modal').getBoundingClientRect().left || e.clientX>$('modal').getBoundingClientRect().right || e.clientY<$('modal').getBoundingClientRect().top || e.clientY>$('modal').getBoundingClientRect().bottom)) $('modal').close();
  const b=e.target.closest('button'); if(!b)return;
  if(b.id==='menu')return menu(true);
  if(b.id==='shade')return menu(false);
  if(b.id==='reload'){$('modal').close();return load()}
  if(!data)return;
  if(b.id==='export')return download();
  if(b.id==='sync')return syncInfo();
  if(b.id==='radar-toggle'){
    $('hero').classList.toggle('paused');
    return updateRadarToggle();
  }
  const d=b.dataset;
  if(d.id)return detail(data.items.find(i=>i.id===d.id));
  if(d.page){page+=Number(d.page);renderList();$('records').scrollIntoView({block:'start'});return}
  if(d.type){transition(view,d.type);return}
  if(d.metric){
    const kind=d.metric==='issue'?'issue':'pr';
    transition('home',kind,kind==='issue'?'':d.metric);
    $('records').scrollIntoView({block:'start'});return;
  }
  if(d.nav || d.group || 'clear' in d){
    if(d.nav){
      if(d.nav==='home')project='';
      transition(d.nav,d.nav==='home'?'pr':d.nav);
    }else{
      project=d.group && project!==d.group?d.group:'';
      transition(view,type);
    }
    menu(false);window.scrollTo(0,0);
  }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('shade').hidden) {menu(false);$('menu').focus()}});
$('search').oninput=$('filter').onchange=()=>{page=1;renderList()};
$('period').onchange=()=>{days=Number($('period').value);page=1;render()};
async function load(){
  if(busy)return;
  busy=true;
  try {
    const response=await fetch('data.json',{cache:'no-store'});
    if(!response.ok)throw new Error('fetch failed');
    const next=await response.json();
    if(!Array.isArray(next.items)||!Array.isArray(next.events))throw new Error('bad data');
    if(!data) {
      data=next;
      const params=new URLSearchParams(location.search);
      if(groups().some(p=>p.id===params.get('project')))project=params.get('project');
      if(Object.hasOwn(nav,params.get('view')))view=params.get('view');
      type=view==='home'?(params.get('tab')==='issue'?'issue':'pr'):view;
      if([2,7,30,90].includes(+params.get('days')))days=+params.get('days');
      $('period').value=String(days);
      render();
      if([...$('filter').options].some(o=>o.value===params.get('status'))){
        $('filter').value=params.get('status');renderList();
      }
    }else{
      data=next;
      render();
    }
  }catch(error){
    console.error(error);
    $('sync').innerHTML='读取失败';
    $('notice').innerHTML=`${data?'当前显示上次快照。':'暂时无法载入数据。'}<button id="reload">重新加载</button>`;
    if(!data)$('list').innerHTML=empty('请检查网络后重试');
  }finally{busy=false}
}
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
load();
setInterval(()=>{if(!document.hidden)load()},300000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)load()});
