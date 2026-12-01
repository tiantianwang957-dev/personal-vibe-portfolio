// Role gate, period-aware catalog loader and URL-persistent navigation. ERP authentication remains on the server.
const initialViewParams = new URLSearchParams(location.search);
// 默认周期（2026-09-30）：普通入口／重新登录／不带周期的 URL 一律「周度 + 最新已有周」。
// 这里不硬编码任何周或月标识：具体取哪一期由服务端按可用周期返回（periods 按时间倒序，第一项即最新）。
// 只有「合法深链」明确带周期时才沿用：合法深链＝卡片／审核深链（view=workflow&workflow=<id>），
// 这类链接必须跳到记录所属的那一期，不能被默认值改写。
// 普通首页 URL、重新登录、无周期 URL 一律强制「周度 + 最新已有周」，periodKey 交给服务端按已生效周期解析。
const periodDeepLink=initialViewParams.get('view')==='workflow'&&/^[a-f0-9-]{36}$/.test(initialViewParams.get('workflow')||'');
let currentPeriodType = periodDeepLink&&['week','month'].includes(initialViewParams.get('periodType')) ? initialViewParams.get('periodType') : 'week';
const initialPeriodKey=periodDeepLink?(initialViewParams.get('periodKey')||''):'';
let currentPeriodKey = currentPeriodType==='month'&&/^20\d{2}-(0[1-9]|1[0-2])$/.test(initialPeriodKey)?initialPeriodKey:currentPeriodType==='week'&&/^20\d{2}-\d{2}-\d{2}_20\d{2}-\d{2}-\d{2}$/.test(initialPeriodKey)?initialPeriodKey:'';
let currentMonth = currentPeriodKey, nationalCache = new Map(), managementTab = 'diagnosis';
let catalogRequest = 0;
const adminLevelLabels = { admin: '普通管理员', permission_admin: '权限管理员', owner: '最高权限负责人' };
const periodTypeLabels = {week:'周度',month:'月度'};
// 登录后在所有业务页面平铺当前登录人的 ERP。水印只取 viewer 会话 ERP，
// 因此进入管理员模式或切换业务角色时不会变化，也不会被写入京ME卡片 payload。
function applyErpWatermark(erp) {
  const value=String(erp||'').trim();
  let layer=document.getElementById('erpWatermarkLayer');
  if(!value){layer?.remove();return;}
  if(!layer){layer=document.createElement('div');layer.id='erpWatermarkLayer';layer.className='erp-watermark-layer';layer.setAttribute('aria-hidden','true');document.body.append(layer);}
  if(layer.dataset.erp===value)return;
  layer.dataset.erp=value;
  const safe=value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="190" viewBox="0 0 300 190"><text x="34" y="112" fill="#365b7d" font-family="Arial,Microsoft YaHei,sans-serif" font-size="17" font-weight="600" transform="rotate(-24 150 95)">${safe}</text></svg>`;
  layer.style.backgroundImage=`url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
function restoreViewState(){
  // 执行手册 2026-10-09 §F 修复：白名单必须与 app.js 的 setView() 接受的视图集合一致。
  // v114 新增「使用监控」时漏加了 usage —— 深链 / 刷新 ?view=usage 会被静默打回运营总览，
  // 使用监控首屏永远出不来（线上实测 URL 被改写成 view=overview，且不请求 /api/usage/summary）。
  // test/view-deeplink-parity.test.js 锁住两个白名单的一致性。
  const requestedView=initialViewParams.get('view');if(['overview','ranking','diagnosis','push','workflow','access','issues','people','peopleProduct','peopleRequester','peopleRegion','peopleAudit','usage'].includes(requestedView))view=requestedView;
  // 「全国」不再是独立层级：旧深链 level=nationwide 归一成战区层（全国行是战区层表格的置顶对照行）。
  const requestedLevel=initialViewParams.get('level');if(['region','supervisor','store'].includes(requestedLevel))level=requestedLevel;else if(requestedLevel==='nationwide')level='region';
  scopeRegion=initialViewParams.get('region')||'';scopeSupervisor=initialViewParams.get('supervisor')||'';rankQuery=initialViewParams.get('q')||'';
  matrixRegion=scopeRegion;matrixSupervisor=scopeSupervisor;matrixQuery=rankQuery;selected=initialViewParams.get('object')||null;rankMetric=initialViewParams.get('metric')||'score';
}
restoreViewState();
function syncViewUrl(){
  // periodKey 为空时不写进 URL：空值不构成「合法深链」，下次进入继续按「最新周度」默认（不留 'periodKey=' 这种脏参数）。
  const p=new URLSearchParams(location.search);p.set('view',view);p.set('periodType',currentPeriodType);currentPeriodKey?p.set('periodKey',currentPeriodKey):p.delete('periodKey');p.set('level',level);
  const region=view==='overview'?matrixRegion:scopeRegion,supervisor=view==='overview'?matrixSupervisor:scopeSupervisor,query=view==='overview'?matrixQuery:rankQuery;
  for(const [key,value] of [['region',region],['supervisor',supervisor],['q',query],['metric',rankMetric==='score'?'':rankMetric],['object',selected||'']])value?p.set(key,value):p.delete(key);
  // 「数据与行动」子页（整改追踪 / 全量与审批）也要进 URL：深链与刷新后保持同一个子页。
  if(view==='workflow'&&typeof rectifySubTab==='string')p.set('wfSubTab',rectifySubTab);else p.delete('wfSubTab');
  history.replaceState(null,'',location.pathname+'?'+p.toString());
}
function catalogQuery(path,type=currentPeriodType,key=currentPeriodKey,levels=''){const p=new URLSearchParams({periodType:type});if(key)p.set('periodKey',key);if(levels)p.set('levels',levels);return `${path}?${p}`;}
function lockLocalRole() {
  const wasAdmin = pushSession.role === 'admin';
  // 会话失效时把服务端下发的指标管理矩阵一并清掉：否则角色判定会继续按上一会话的旧矩阵渲染。
  pushSession = { ...pushSession, role: 'viewer', adminLevel: null, capabilities: {}, managementMatrix: null, roles: null };
  document.body.dataset.role = 'viewer';
  applyErpWatermark('');
  // v3.5.97（§2.4）：会话失效即回到默认展开，绝不把上一位用户的侧栏偏好留给下一位。
  if(typeof applySidebarCollapsed==='function')applySidebarCollapsed(false);
  $$('.admin-only').forEach(n => n.classList.add('hidden'));
  if(wasAdmin){applySession(pushSession);setView('overview');$('#rolePill').textContent='管理会话已失效，请重新解锁；当前页面无需刷新';for(const dialog of $$('dialog[open]'))dialog.close();}
}
function periodOptions(type){return Array.isArray(DATA.periods?.[type])?DATA.periods[type]:[];}
function renderPeriodSelectors(){
  const typeOptions=Object.entries(periodTypeLabels).map(([key,label])=>`<option value="${key}" ${key===currentPeriodType?'selected':''}>${label}</option>`).join('');
  for(const id of ['periodType','detailPeriodType'])if($('#'+id))$('#'+id).innerHTML=typeOptions;
  const items=periodOptions(currentPeriodType),current={periodKey:currentPeriodKey,periodLabel:DATA.periodLabel||currentPeriodKey};
  const choices=[...items];if(currentPeriodKey&&!choices.some(x=>x.periodKey===currentPeriodKey))choices.unshift(current);
  const options=choices.map(x=>`<option value="${esc(x.periodKey)}">${esc(x.periodLabel||x.periodKey)}${x.periodKey===currentPeriodKey&&!DATA.hasData?'（暂无数据）':''}</option>`).join('');
  for(const id of ['dataMonth','detailPeriodKey'])if($('#'+id)){const el=$('#'+id);el.innerHTML=options||`<option value="${esc(currentPeriodKey)}">${esc(DATA.periodLabel||'当前周期')}（暂无数据）</option>`;el.value=currentPeriodKey;}
}
async function loadCatalog(target = {periodType:currentPeriodType,periodKey:currentPeriodKey}) {
  const descriptor=typeof target==='string'?{periodType:'month',periodKey:target}:target||{};
  const type=descriptor.periodType||currentPeriodType,key=descriptor.periodKey||'';
  const sequence = ++catalogRequest;
  // 全国行只有 1 行，随首屏一起取回：运营总览在战区层要置顶展示它，不必再多一次往返。
  const initialLevels=[...new Set(['region','nationwide',level])].join(',');
  const [data,overviewSettings] = await Promise.all([api(catalogQuery('/api/catalog',type,key,initialLevels)),api('/api/workflow/ui-settings/overview').catch(()=>({data:null}))]);
  if (sequence !== catalogRequest) return;
  currentPeriodType=data.periodType;currentPeriodKey=data.periodKey;currentMonth=currentPeriodKey;period=currentPeriodType;Object.assign(DATA, data);DATA.overviewSettings=overviewSettings?.data||DATA.overviewSettings||null;DATA.loadedLevels=[...new Set([...(DATA.loadedLevels||[]),...initialLevels.split(',')])];nationalCache.clear();
  for (const key of Object.keys(byId)) delete byId[key];for (const metric of DATA.metrics) byId[metric.id] = metric;
  if (rankMetric !== 'score' && !byId[rankMetric]) rankMetric = 'score';if (overviewMetric !== 'score' && !byId[overviewMetric]) overviewMetric = 'score';if (domain !== '全部' && !DATA.metrics.some(m => m.domain === domain)) domain = '全部';
  syncMetricSelectors();renderPeriodSelectors();
  $('.side-note').innerHTML=`当前口径：${esc(periodTypeLabels[currentPeriodType])}<br>${esc(DATA.periodLabel)}<br>评分：战区重点指标等权 · 缺数用其余有数项`;
  const banner=$('.simulation-banner'),hasData=DATA.hasData!==false;
  banner.querySelector('strong').textContent=!hasData?'当前周期暂无真实数据':DATA.dataset?.temporary?'真实范围 · 临时口径':'当前周期数据';
  banner.querySelector('span:not(.role-pill)').textContent=!hasData?(DATA.dataNotice||'当前周期不展示、不评分，也不能推送。'):DATA.dataset?.temporary?DATA.dataNotice:'时间范围分周度和月度；部分指标展示周期截止日前的截止T-1状态数据。';
  if($('#pushDatasetBadge'))$('#pushDatasetBadge').textContent=!hasData?'当前周期无数据 · 禁止推送':`${periodTypeLabels[currentPeriodType]} · ${DATA.periodLabel}`;
  matrixPage=1;populatePushObjects();document.dispatchEvent(new Event('push-config-changed'));setView(view);refreshMetricDetail();syncViewUrl();
}
const catalogLevelLoads=new Map();
async function ensureCatalogLevel(targetLevel){
  const key={region:'regions',supervisor:'supervisors',store:'stores',nationwide:'nationwide'}[targetLevel];
  if(!key||DATA.loadedLevels?.includes(targetLevel))return true;
  const stamp=`${currentPeriodType}|${currentPeriodKey}|${targetLevel}`;
  if(!catalogLevelLoads.has(stamp))catalogLevelLoads.set(stamp,api(catalogQuery('/api/catalog',currentPeriodType,currentPeriodKey,targetLevel)).then(data=>{
    if(data.periodType!==currentPeriodType||data.periodKey!==currentPeriodKey)return false;
    DATA[key]=data[key]||[];DATA.loadedLevels=[...new Set([...(DATA.loadedLevels||[]),targetLevel])];
    return true;
  }).finally(()=>catalogLevelLoads.delete(stamp)));
  return catalogLevelLoads.get(stamp);
}
function applySession(data) {
  if(typeof resetRegionPeople==='function')resetRegionPeople(); // 换会话必须丢弃上一会话的对象目录
  pushSession=data;const admin=data.role==='admin';document.body.dataset.role=data.role;
  applyErpWatermark(data.erp);
  // 登录态已建立：解除隐私遮蔽（body 默认 data-locked="true"，见 index.html）。
  document.body.dataset.locked='false';$$('.admin-only').forEach(n=>n.classList.toggle('hidden',!admin));
  $('#rolePill').textContent=admin?`${adminLevelLabels[data.adminLevel]||'管理员'} · ${data.erp}`:`只读版 · ${data.erp}`;$('#adminUnlock').hidden=admin;$('#openAccessApplication').hidden=admin;$('#adminLogout').hidden=!admin;
  $('#adminPasswordChange').hidden=!admin||!(data.capabilities?.canChangeStandardPassword||data.capabilities?.canChangePrivilegedPassword);$('#pushRecipient').value=admin?data.recipient||'':'';applyAccessUi();applyViewerMenu(data.menu||{});if(typeof applySidebarCollapsed==='function')applySidebarCollapsed(typeof readSidebarCollapsed==='function'?readSidebarCollapsed(data.erp):false);if(typeof syncIssueCenterAccess==='function')syncIssueCenterAccess(data);
  // v3.5.83：会话（含菜单权限）就绪后必须重跑一次卡片类型渲染——否则页面初始化时用的是
  // app.js 的占位会话，下拉会被按「无权限」处理；拿到真实权限后再应用能力矩阵。
  if(typeof syncPushCardMode==='function')syncPushCardMode({epoch:apiReadEpoch});
  if(typeof setPushCardTypeStatus==='function')setPushCardTypeStatus({});
}
let sessionLoadSequence=0;
async function loadSession() {
  // 会话初始化只能被“更新的一次会话初始化”作废，不能跟全局 API 缓存版本绑定。
  // 页面启动期间埋点等 POST 会调用 clearApiReads()；旧实现因此在拿到 viewer 后静默 return，
  // 留下 data-locked=true，同时登录弹窗又已关闭，最终形成整页白屏。
  const sequence=++sessionLoadSequence,requestedView=view;try{const viewer=await api('/api/viewer/session');if(sequence!==sessionLoadSequence)return;if(!viewer.loggedIn){document.body.dataset.locked='true';if(!$('#viewerLoginDialog').open)$('#viewerLoginDialog').showModal();$('#rolePill').textContent='请输入 ERP 进入系统';return;}
    const sessionPromise=api('/api/session'),catalogPromise=loadCatalog().then(value=>({value}),error=>({error}));
    const data=await sessionPromise;if(sequence!==sessionLoadSequence)return;applySession(data);
    const safeView=canOpenView(requestedView)?requestedView:'overview';view=safeView;
    $$('.nav button').forEach(b=>b.classList.toggle('active',b.dataset.view===safeView));
    $$('.view').forEach(node=>node.classList.toggle('active',node.id==='view-'+safeView));
    $('#pageSubtitle').textContent=`${({overview:'运营总览',ranking:'详细信息',diagnosis:'指标管理',push:'京ME推送管理',workflow:'数据与行动',access:'管理权限',issues:'问题反馈',people:'人员配置',usage:'使用监控'})[safeView]||'平台'} · 正在读取数据…`;
    if(safeView==='push')$('#pushMessage').textContent='登录成功，正在读取最新周期数据…';
    let catalogResult=await catalogPromise;
    // 首屏目录与会话并行读取以缩短等待；共享数据层瞬时限流时，在权限已经确认后再补一次读取，
    // 避免页面永久停在空周期／0 项指标。GET 自身已有短重试，这里是会话就绪后的最后一次恢复。
    if(catalogResult.error){await new Promise(resolve=>setTimeout(resolve,240));catalogResult=await loadCatalog().then(value=>({value}),error=>({error}));}
    if(catalogResult.error)throw catalogResult.error;if(sequence!==sessionLoadSequence)return;const admin=data.role==='admin';
    // 会话与目录是并行读的：目录常常**先**回来，而 loadCatalog() 结束时就会 setView 一次——那一刻
    // pushSession 还没拿到菜单与权限，按权限渲染的页面（人员配置 / 管理权限 / 使用监控）会被
    // canOpenView 与 peopleVisibleTabs 当成「无权访问」直接 return，会话就绪后再没有人重渲染，
    // 页面就永久停在「正在读取数据…」（上面刚用 loading 文案覆盖了 loadCatalog 写好的正确副标题）。
    // 共享数据层变慢时 /api/session 反而比 /api/catalog 慢，这个竞态从偶发变成必然。
    // 2026-10-09 线上实测：/api/session 5.4s、/api/catalog 0.9s，人员配置页子 tab 栏为空、
    // 四个面板全 hidden、连一个 config/people 请求都没发出去。
    // 会话与目录都就绪后，用同一个 safeView 再渲染一次；renderX 都是纯渲染，重复调用幂等。
    setView(safeView);
    if(admin&&initialViewParams.has('workflow')){const id=initialViewParams.get('workflow');if(/^[a-f0-9-]{36}$/.test(id)){setView('workflow');wfOpen(id);}}else if(!admin&&initialViewParams.get('mode')==='admin')$('#adminLoginDialog').showModal();
  }catch(e){if(sequence!==sessionLoadSequence)return;if(/输入ERP/.test(e.message)){document.body.dataset.locked='true';if(!$('#viewerLoginDialog').open)$('#viewerLoginDialog').showModal();$('#viewerLoginMessage').textContent=e.message;return;}document.body.dataset.locked='false';$('#rolePill').textContent='数据读取失败';const active=document.querySelector('.view.active');if(active){const target=active.querySelector('.empty,#pushMessage,#matrixContent,#rankContent')||active;target.innerHTML=`<div class="empty">${esc(e.message)}<br>页面已保留，请稍后点击当前 Tab 重试。</div>`;}}
}
$('#viewerLoginForm').onsubmit=async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;$('#viewerLoginMessage').textContent='正在进入系统…';try{const result=await api('/api/viewer/login',{method:'POST',body:JSON.stringify({erp:$('#viewerErp').value})});
  // 显式输入 ERP 代表进入普通业务身份。清掉浏览器里可能残留的管理员会话，避免用户
  // 本次没有管理员登录却仍看到「使用监控」等 owner 菜单；三位免密管理员等 autoAdmin
  // 账号仍按既有规则直接进入管理员页面。
  if(!result.autoAdmin)try{await api('/api/admin/logout',{method:'POST',body:'{}'});}catch{}
  sessionStorage.removeItem('viewerSsoRetry');sessionStorage.removeItem('viewerPendingErp');
  location.reload();}catch(error){
    const missingErp=/公司登录状态未返回 ERP/.test(error.message);
    if(missingErp&&sessionStorage.getItem('viewerSsoRetry')!=='1'){
      sessionStorage.setItem('viewerSsoRetry','1');
      sessionStorage.setItem('viewerPendingErp',$('#viewerErp').value.trim());
      const back=new URL(location.href);back.searchParams.set('ssoRetry','1');
      location.assign('/api/viewer/sso-login?returnUrl='+encodeURIComponent(back.toString()));
      return;
    }
    $('#viewerLoginMessage').textContent=missingErp?'公司登录状态仍未返回 ERP，请关闭当前页后从公司门户重新打开系统':error.message;button.disabled=false;
  }};
if(new URLSearchParams(location.search).get('ssoRetry')==='1'){
  const pending=sessionStorage.getItem('viewerPendingErp')||'';
  if(pending){$('#viewerErp').value=pending;setTimeout(()=>$('#viewerLoginForm').requestSubmit(),80);}
}
$('#viewerLoginDialog').oncancel=e=>e.preventDefault();
// 「切换 ERP」已移除（登录只能使用本人 ERP，服务端强制）；右上角保留「退出登录」用于主动结束会话。
// 空闲窗口：普通 ERP 3 小时、平台负责人自己的 ERP 6 小时（见 src/viewer-session.js）。
$('#viewerLogout').onclick=async()=>{
  if(!confirm('退出后需要重新输入 ERP 才能进入，确认退出？'))return;
  const button=$('#viewerLogout');button.disabled=true;
  try{await api('/api/admin/logout',{method:'POST',body:'{}'});}catch(error){/* 非管理员会话时忽略 */}
  try{await api('/api/viewer/logout',{method:'POST',body:'{}'});}catch(error){}
  document.body.dataset.locked='true';
  location.href='/';
};
let lastViewerActivityTouch=0;
async function renewViewerAfterActivity(event){
  if(!event.isTrusted||!pushSession?.erp||Date.now()-lastViewerActivityTouch<5*60*1000)return;
  lastViewerActivityTouch=Date.now();
  try{await api('/api/viewer/session');}catch(error){if(/ERP|登录|身份/.test(error.message))location.reload();}
}
for(const eventName of ['click','keydown','change'])document.addEventListener(eventName,renewViewerAfterActivity,{passive:true});
async function changeVisiblePeriod(type,key=''){try{await loadCatalog({periodType:type,periodKey:key});}catch(error){alert(error.message);renderPeriodSelectors();}}
// 切换口径时不自己猜周期键：传空键让服务端按「最新已有周期」解析（周度＝最新已导入的周、月度＝最新已生效月份），
// 避免前端拿着本地周期列表的第一项去覆盖服务端口径（列表是纯时间序，未必等于最新有数据的周期）。
for(const id of ['periodType','detailPeriodType'])$('#'+id).onchange=e=>changeVisiblePeriod(e.target.value,'');
for(const id of ['dataMonth','detailPeriodKey'])$('#'+id).onchange=e=>changeVisiblePeriod(currentPeriodType,e.target.value);
let revealedPasswordTimer=0;
function clearRevealedAdminPassword(){clearTimeout(revealedPasswordTimer);$('#revealedAdminPassword').textContent='';}
$('#adminUnlock').onclick=()=>{$('#adminLoginMessage').textContent='';$('#adminLoginForm').reset();clearRevealedAdminPassword();$('#adminPasswordRevealRow').hidden=!pushSession.adminEligible;$('#adminLoginDialog').showModal();};
$('#revealAdminPassword').onclick=async()=>{const button=$('#revealAdminPassword');button.disabled=true;clearRevealedAdminPassword();try{const result=await api('/api/admin/password/reveal',{method:'POST',body:'{}'});$('#revealedAdminPassword').textContent=`普通管理员共用密码：${result.password}（60 秒后隐藏）`;revealedPasswordTimer=setTimeout(clearRevealedAdminPassword,60000);}catch(error){$('#adminLoginMessage').textContent=error.message;}finally{button.disabled=false;}};
$('#adminLoginForm').onsubmit=async e=>{e.preventDefault();const button=e.submitter;button.disabled=true;$('#adminLoginMessage').textContent='正在验证管理权限…';try{const session=await api('/api/admin/login',{method:'POST',body:JSON.stringify({password:$('#adminPassword').value})});$('#adminPassword').value='';applySession({...pushSession,...session});$('#adminLoginDialog').close();const params=new URLSearchParams(location.search);params.set('view',view);params.set('v',document.querySelector('meta[name="app-version"]')?.content||String(Date.now()));params.set('adminRefresh',String(Date.now()));location.replace(`${location.pathname}?${params}`);}catch(error){$('#adminLoginMessage').textContent=error.message;}finally{button.disabled=false;}};
$('#adminLogout').onclick=async()=>{try{await api('/api/admin/logout',{method:'POST',body:'{}'});location.href='/';}catch(e){alert(e.message);}};
$('#adminPasswordChange').onclick=()=>{const options=[];if(pushSession.capabilities?.canChangeStandardPassword)options.push('<option value="standard">普通管理员共用密码</option>');if(pushSession.capabilities?.canChangePrivilegedPassword)options.push('<option value="privileged">高权限共用密码</option>');$('#passwordLevel').innerHTML=options.join('');$('#passwordLevelField').hidden=options.length<2;$('#passwordChangeForm').reset();$('#passwordChangeMessage').textContent='';$('#passwordChangeDialog').showModal();};
$('#passwordChangeForm').onsubmit=async e=>{e.preventDefault();const f=e.target,button=e.submitter,fields=Object.fromEntries(new FormData(f));if(fields.newPassword!==fields.confirmPassword){$('#passwordChangeMessage').textContent='两次新密码不一致';return;}button.disabled=true;try{const result=await api('/api/admin/password',{method:'POST',body:JSON.stringify({level:fields.level||$('#passwordLevel').value,oldPassword:fields.oldPassword,newPassword:fields.newPassword,reason:fields.reason})});f.reset();$('#passwordChangeDialog').close();alert(result.message);}catch(error){$('#passwordChangeMessage').textContent=error.message;}finally{button.disabled=false;}};
$$('[data-close-role-dialog]').forEach(b=>b.onclick=()=>{const d=b.closest('dialog');d.querySelector('form')?.reset();d.close();});
Promise.resolve().then(loadSession);
// period-ui-v1
