// Declarative UI gating complements, and never replaces, server authorization.
function canDo(permission) {
  if (pushSession.role !== 'admin') {
    if(permission==='push.manual')return Array.isArray(pushSession.menu?.manualPushTypes)&&pushSession.menu.manualPushTypes.length>0;
    if(permission==='push.people')return pushSession.roles?.product===true||pushSession.roles?.business===true||pushSession.isPlatformOwnerErp===true;
    return pushSession.capabilities?.permissions?.includes(permission)===true;
  }
  const owner=pushSession.erp==='demo.owner'&&pushSession.adminLevel==='owner';
  if (['metrics.edit','rules.edit','access.manage','settings.updateWindow','settings.testRecipients','settings.calendar'].includes(permission)) return owner;
  if(permission==='data.audit')return owner||(pushSession.adminLevel==='permission_admin'&&pushSession.capabilities?.canViewDataAudit===true);
  if(permission==='access.view')return owner||pushSession.capabilities?.canOpenAccess===true;
  return owner || pushSession.capabilities?.permissions?.includes(permission)===true;
}
// v3.5.94（执行手册步骤15.5）：指标管理的能力矩阵**由服务端返回**（/api/session 的 managementMatrix），
// 前端只消费、不自己推导——只隐藏 DOM 不构成权限边界，真正的边界仍在写接口上逐次校验。
//   admin 会话：沿用原有授权权限名（metrics.view / data.edit / rules.edit / metrics.audit / data.audit）；
//   普通会话（战区长 / 产品指标负责人 / 业务指标负责人）：一律读服务端矩阵。
function managementCapability(flag) {
  if (pushSession.role === 'admin') {
    if (flag === 'diagnosis') return canDo('metrics.view');
    if (flag === 'maintenance') return canDo('metrics.view') && canDo('data.edit');
    if (flag === 'metricEdit') return canDo('data.edit');
    if (flag === 'rulesEdit') return canDo('rules.edit');
    if (flag === 'metricAudit') return canDo('metrics.audit');
    if (flag === 'dataAudit') return canDo('data.audit');
    return false;
  }
  const matrix = pushSession.managementMatrix;
  if (!matrix) return false;
  if (flag === 'maintenance') return matrix.maintenance === true && matrix.canEditData === true;
  return matrix[flag] === true;
}
// 普通会话在指标管理里能看到的指标集合：null＝全量（owner／战区长）；Set＝仅本人负责指标（产品／业务）。
function managementMetricScope() {
  const matrix = pushSession.managementMatrix;
  if (pushSession.role === 'admin' || !matrix || matrix.diagnosis !== true) return null;
  const scope = matrix.metricScope;
  if (matrix.diagnosisScope === 'own' && scope && scope.type === 'own' && Array.isArray(scope.value)) return new Set(scope.value.map(String));
  return null;
}
function managementVisibleMetrics(list) {
  let rows=list||[];
  if(pushSession.role==='admin')return rows;
  const roles=pushSession.roles||{},keys=[];
  if(roles.product)keys.push('product');if(roles.business)keys.push('business');if(roles.region)keys.push('region');if(!keys.length)keys.push('viewer');
  return rows.filter(metric=>!Array.isArray(metric.applicableRoles)||metric.applicableRoles.some(role=>keys.includes(role)));
}
function canOpenView(name) {
  if(name==='issues')return pushSession.erp==='demo.owner'&&pushSession.adminLevel==='owner';
  if(name==='usage')return pushSession.role==='admin'&&pushSession.adminLevel==='owner';
  // 数据与行动从管理员专属导航移出：所有身份（含未配置角色的普通用户）登录后始终可见。
  if(name==='workflow')return true;
  if(name==='push'&&pushSession.role!=='admin')return pushSession.menu?.push===true;
  // 「指标管理」tab：只要能看到「指标诊断」就显示——战区长与产品／业务指标负责人都不再被误挡。
  if(name==='diagnosis')return managementCapability('diagnosis');
  // 「人员配置」是一个顶级 tab：任一子页可见即可见。普通用户（无角色、非授权管理员）看不到整个 tab。
  if(name==='people')return ['peopleProduct','peopleRequester','peopleRegion','peopleAudit'].some(k=>typeof pushSession.menu?.[k]==='boolean'&&pushSession.menu[k])||canDo('push.people');
  if(['peopleProduct','peopleRequester','peopleRegion','peopleAudit'].includes(name)&&typeof pushSession.menu?.[name]==='boolean')return pushSession.menu[name];
  const map={push:'push.view',access:'access.view',metricAudit:'metrics.audit',regionResponsible:'push.people'};if(name in map)return canDo(map[name]);return ['overview','ranking'].includes(name);
}
function applyViewerMenu(menu) {
  const map = { people: 'people', issues: 'issues', usage:'usage' };
  document.querySelectorAll('.nav [data-view]').forEach(n => { const key = map[n.dataset.view]; if (key && typeof menu[key] === 'boolean') n.hidden = !menu[key]; });
}
function applyAccessUi() {
  if(typeof clearRestrictedAudit==='function')clearRestrictedAudit();
  if(!canDo('push.schedule')&&typeof clearAutomationEditor==='function')clearAutomationEditor();
  document.body.dataset.superAdmin=canDo('access.manage')?'true':'false';
  document.body.dataset.accessOpen=canDo('access.view')?'true':'false';
  document.querySelectorAll('.nav [data-view]').forEach(n=>n.hidden=!canOpenView(n.dataset.view));
  $('#topPush').hidden=!canDo('push.manual');
  // 「指标详情」里的「去维护数据」入口只在真的有补录能力时出现（战区长能看到诊断，但不能补录）。
  $('#metricDetailMaintain').hidden=!managementCapability('maintenance');
  $('#adminPasswordChange').hidden=true; // Password maintenance now lives in 管理权限.
  $('#accessPasswordButton').hidden=!canDo('access.manage');
  if (typeof syncPushButtons==='function') syncPushButtons();
}
function applyMaintenancePermissions() {
  // 产品负责人可新增业务指标；已有指标定义仍只允许最高权限负责人编辑。
  $('#addMetric').hidden=!managementCapability('metricCreate');
  $('#addMetric').textContent=canDo('metrics.edit')?'＋ 新增指标':'＋ 新增业务指标';
  $('#editSelectedMetric').hidden=!canDo('metrics.edit');
  document.querySelectorAll('[data-edit-metric]').forEach(n=>n.hidden=!canDo('metrics.edit'));
  // 补录/修正数据：管理员按 data.edit；产品／业务指标负责人按服务端矩阵的 canEditData。
  const editable=managementCapability('metricEdit');
  $('#dataEditForm').querySelectorAll('input,select,textarea,button').forEach(n=>{if(!editable)n.disabled=true;else n.disabled=false;});
  if(!editable)$('#dataMaintenanceStatus').textContent='当前仅可查看指标与数据。补录或修正仅对本人负责的指标开放（战区长只可查看指标诊断）。';
}
let pushSubTab='manual';
function selectPushTab(key){if(pushSubTab===key)return;if(pushSubTab==='automatic'&&key!=='automatic'&&typeof automationCanLeave==='function'&&!automationCanLeave())return;pushSubTab=key;renderPushTabs();}
function renderPushTabs(){
  const tabs={...(canDo('push.manual')?{manual:'手动推送'}:{}),...(canDo('push.schedule')?{automatic:'自动推送'}:{}),...(canDo('push.records')?{records:'推送与回执记录'}:{}),...(pushSession.role==='admin'?{groups:'群管理'}:{})};
  if(!tabs[pushSubTab])pushSubTab=Object.keys(tabs)[0];
  $('#pushSubTabs').innerHTML=Object.entries(tabs).map(([key,label])=>`<button type="button" data-push-tab="${key}" class="${key===pushSubTab?'active':''}">${label}</button>`).join('');
  document.querySelectorAll('[data-push-panel]').forEach(n=>n.hidden=n.dataset.pushPanel!==pushSubTab);
  $('#pushSummary').hidden=pushSubTab!=='records';
  if(pushSubTab==='records')loadPushHistory();
  if(pushSubTab==='automatic')renderAutomation().catch(e=>{$('#automaticPushPanel').textContent=e.message;});
  if(pushSubTab==='groups')renderPushGroups().catch(e=>{$('#routingGroups').textContent=e.message;});
  if(pushSubTab==='manual'&&$('#pushDestinationKind')?.value==='group')refreshManualGroups().catch(e=>{$('#pushMessage').textContent=e.message;});
}
// 「人员配置」顶级 tab 的 4 个子页与子 tab 栏。子 tab 可见性由服务端 menu 决定：
// 产品角色→业务指标负责人；业务角色→产品负责人 + 战区责任人；授权管理员→3 个配置页（记录只读）；owner→全部。
const PEOPLE_TABS=[['product','产品指标负责人'],['requester','业务指标负责人'],['person','战区负责人'],['audit','人员修改记录']];
let peopleSubTab='product';
function setPeopleSubTab(key){if(PEOPLE_TABS.some(([k])=>k===key))peopleSubTab=key;}
function peopleVisibleTabs(){
  const menu=pushSession.menu||{};
  const byRole={product:!!menu.peopleProduct,requester:!!menu.peopleRequester,person:!!menu.peopleRegion,audit:!!menu.peopleAudit};
  return PEOPLE_TABS.map(([key])=>key).filter(key=>byRole[key]||canDo('push.people'));
}
function renderPeopleTab(key){
  const allowed=peopleVisibleTabs(),bar=$('#peopleSubTabs');
  if(!allowed.length){if(bar)bar.innerHTML='';return;}
  if(key&&allowed.includes(key))peopleSubTab=key;else if(!allowed.includes(peopleSubTab))peopleSubTab=allowed[0];
  if(bar)bar.innerHTML=PEOPLE_TABS.filter(([k])=>allowed.includes(k)).map(([k,label])=>`<button type="button" data-people-tab="${k}" class="${k===peopleSubTab?'active':''}">${label}</button>`).join('');
  for(const [k] of PEOPLE_TABS){const el=$('#scoped-people-'+k);if(el)el.hidden=k!==peopleSubTab;}
  if(peopleSubTab==='audit')renderPeopleAudit();else renderPeopleConfig(peopleSubTab);
}
function renderPermissionChecks(selected,owner=false){
  const options=accessState?.permissionOptions||{};
  $('#accessPermissionChecks').innerHTML=Object.entries(options).map(([key,label])=>`<label class="checkbox-label"><input type="checkbox" value="${esc(key)}" ${selected.includes(key)||owner?'checked':''} ${owner?'disabled':''}>${esc(label)}</label>`).join('')+'<p class="full">勾选操作时会同时授予对应页面查看权限。指标定义、判断规则、管理员名单和密码维护始终只允许最高权限管理员操作。</p>';
}
const scopedConfigRequests={rules:0,people:0};
async function renderScopedConfig(section){
  if(section==='people')return renderPeopleConfig();
  const host=$('#scoped-'+section),sequence=++scopedConfigRequests[section];
  host.textContent='正在读取配置…';
  const response=await api('/api/workflow/config/'+section);
  if(sequence!==scopedConfigRequests[section])return;
  const editable=canDo(section==='rules'?'rules.edit':'push.people'),d=response.data;
  let fields;
  // 未配置目标值时，卡片只展示数据；若仅启用排名条件，则按管理员明确保存的排名规则执行。
  if(section==='rules')fields=`<p class="wf-info"><b>保存与历史：</b>修改后只用于新卡片，历史卡片保留发送时快照。<br><b>整改判断：</b>排名与目标值可单独启用，也可选择“同时满足”或“任一满足”。现有目标值规则自动迁移为“全国后三且未达目标值”。本设置只控制整改任务，不改变运营总览前三／后三颜色。</p><div class="table-wrap"><table class="wf-rule-table"><thead><tr><th>指标 / 产品域</th><th>排名条件</th><th>目标条件</th><th>组合关系</th><th>方向</th></tr></thead><tbody>${response.catalog.map(m=>{
    const saved=d.rules.find(r=>r.metricId===m.id),rule=saved?.mode==='flexible'?saved:saved?.mode==='target'?{...saved,rankEnabled:true,targetEnabled:true,bottomN:3,targetValue:saved.threshold,relation:'and'}:{mode:'flexible',direction:m.direction==='负向'?'lower':'higher',rankEnabled:false,targetEnabled:false,bottomN:3,targetValue:'',relation:'and'};
    return `<tr data-scoped-rule="${esc(m.id)}"><td><b>${esc(m.name)}</b><small>${esc(m.system)}${m.enabled===false?' · 已停用':''}</small></td><td><label><input type="checkbox" data-key="rankEnabled" ${rule.rankEnabled?'checked':''}> 后 <input class="control compact-number" data-key="bottomN" type="number" min="1" max="100" step="1" value="${esc(rule.bottomN||3)}"> 名</label></td><td><label><input type="checkbox" data-key="targetEnabled" ${rule.targetEnabled?'checked':''}> 目标值 <input class="control compact-number" data-key="targetValue" type="number" min="0" step="any" value="${esc(rule.targetValue??'')}"></label></td><td><select class="control" data-key="relation"><option value="and" ${rule.relation!=='or'?'selected':''}>同时满足（AND）</option><option value="or" ${rule.relation==='or'?'selected':''}>任一满足（OR）</option></select></td><td><select class="control" data-key="direction"><option value="higher" ${rule.direction==='higher'?'selected':''}>越高越好</option><option value="lower" ${rule.direction==='lower'?'selected':''}>越低越好</option></select></td></tr>`;
  }).join('')}</tbody></table></div>`;
  else {
    const systems=[...new Set([...response.catalog.map(m=>m.system),...d.products.map(p=>p.system)])];
    fields=`<h3>接收人与业务负责人</h3><p>业务负责人仅可审阅分配给自己的计划；此处配置关系，不会自动授予后台操作权限。</p><div data-scoped-reviewers>${d.reviewers.map(wfReviewerRow).join('')}</div><button class="ghost-btn" type="button" data-add-scoped-person>＋ 添加对应关系</button><h3>所属系统（产品域）与产品负责人</h3><p>产品负责人处理对应产品域的数据异议。</p>${systems.map(system=>`<label class="wf-product" data-scoped-system="${esc(system)}"><b>${esc(system)}</b><input class="control" value="${esc(d.products.find(p=>p.system===system)?.owner||'')}" placeholder="产品负责人ERP"></label>`).join('')}<p class="wf-info">配置责任关系不会自动授予后台菜单权限。</p>`;
  }
  host.innerHTML=`<form class="scoped-config-form">${section==='rules'?'':`<p class="wf-info">${editable?'修改后保存即用于新卡片。':'当前只读，修改须由最高权限管理员授权。'} 已发送卡片保留发送时的规则与负责人，不反向改写历史回执。</p>`}<fieldset ${editable?'':'disabled'} style="border:0;padding:0;margin:0">${fields}<div class="wf-config-footer"><button class="primary-btn" type="submit" ${editable?'':'hidden'}>保存${section==='rules'?'指标判断规则':'人员配置'}</button><span role="status"></span></div></fieldset><button class="ghost-btn" data-reload-scoped type="button">重新读取最新配置</button></form>`;
  host.querySelector('[data-reload-scoped]').onclick=()=>renderScopedConfig(section).catch(e=>alert(e.message));
  host.onclick=e=>{
    if(!editable)return;
    if(e.target.closest('[data-add-scoped-person]'))host.querySelector('[data-scoped-reviewers]').insertAdjacentHTML('beforeend',wfReviewerRow());
    if(e.target.closest('[data-remove-person]'))e.target.closest('.wf-person-row').remove();
  };
  const form=host.querySelector('form');
  form.onsubmit=async e=>{
    e.preventDefault();if(!editable)return;
    const button=e.submitter,status=host.querySelector('[role=status]');button.disabled=true;
    try{
      let data;
      if(section==='rules') data={rules:[...host.querySelectorAll('[data-scoped-rule]')].map(tr=>{const get=k=>tr.querySelector(`[data-key="${k}"]`);return {metricId:tr.dataset.scopedRule,mode:'flexible',rankEnabled:get('rankEnabled').checked,targetEnabled:get('targetEnabled').checked,bottomN:Number(get('bottomN').value||3),targetValue:get('targetValue').value===''?null:Number(get('targetValue').value),relation:get('relation').value,direction:get('direction').value};}).filter(r=>r.rankEnabled||r.targetEnabled)};
      else data={reviewers:[...host.querySelectorAll('.wf-person-row')].map(row=>({recipient:row.querySelector('[name=recipient]').value.trim(),reviewer:row.querySelector('[name=reviewer]').value.trim()})),products:[...host.querySelectorAll('[data-scoped-system]')].map(row=>({system:row.dataset.scopedSystem,owner:row.querySelector('input').value.trim()})).filter(p=>p.owner)};
      const result=await api('/api/workflow/config/'+section,{method:'PUT',body:JSON.stringify({revision:response.revision,data})});
      response.revision=result.revision;response.data=result.data;invalidatePushPreview();status.textContent='保存成功，新卡片按最新配置生成。';
    }catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  };
}
(function installPermissionPanels(){
  const style=document.createElement('style');
  style.textContent='[hidden]{display:none!important}body:not([data-access-open="true"]) [data-view="access"]{display:none!important}.scoped-config-form{padding:20px}.scoped-config-form h3{margin:20px 0 12px}.permission-checks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.permission-checks label{font-weight:400}.permission-checks .full{grid-column:1/-1}.permission-checks p{font-size:12px;color:#68788c;line-height:1.7}@media(max-width:1024px){.permission-checks{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:700px){.permission-checks{grid-template-columns:1fr}}';
  document.head.append(style);
  const content=$('.content'),panel=$('[data-management-panel="access"]');
  const accessView=document.createElement('section');accessView.className='view';accessView.id='view-access';
  accessView.innerHTML='<div class="section-head"><div><h2>管理权限</h2><p>按人授权、申请审核。指标口径与专属设置仅平台负责人可改。</p></div><button type="button" class="ghost-btn" id="accessPasswordButton">管理密码</button></div>';
  panel.removeAttribute('data-management-panel');panel.hidden=false;accessView.append(panel);content.append(accessView);
  const accessNav=document.createElement('button');accessNav.dataset.view='access';accessNav.hidden=true;accessNav.innerHTML='⚿ <span>管理权限</span>';accessNav.onclick=()=>setView('access');$('.nav').append(accessNav);
  $('#accessPasswordButton').onclick=()=>$('#adminPasswordChange').click();
  const checks=document.createElement('div');checks.id='accessPermissionChecks';checks.className='permission-checks full';
  $('#accessReason').closest('label').before(checks);
  const rulesPanel=document.createElement('div');rulesPanel.dataset.managementPanel='rules';rulesPanel.hidden=true;rulesPanel.innerHTML='<article class="panel" id="scoped-rules"></article>';$('#managementTabs').parentElement.append(rulesPanel);
  const push=$('#view-push'),tabs=document.createElement('div');tabs.className='seg management-tabs';tabs.id='pushSubTabs';push.querySelector('.section-head').after(tabs);
  push.querySelector('.push-grid').dataset.pushPanel='manual';push.querySelector('.history-panel').dataset.pushPanel='records';
  // 「人员配置」是一个顶级 tab：4 个子页共用这套面板，子 tab 栏按角色只显示可见的那几个。
  const peopleView=document.createElement('section');peopleView.className='view';peopleView.id='view-people';
  peopleView.innerHTML='<div class="section-head"><div><h2>人员配置</h2><p>对象找填写人 · 指标找审核人 · 结果只发关联负责人；改动留痕可追溯。</p></div></div><div class="seg management-tabs" id="peopleSubTabs"></div><article class="panel" id="scoped-people-product" hidden></article><article class="panel" id="scoped-people-requester" hidden></article><article class="panel" id="scoped-people-person" hidden></article><article class="panel" id="scoped-people-audit" hidden></article>';
  content.append(peopleView);
  tabs.onclick=e=>{const button=e.target.closest('[data-push-tab]');if(button)selectPushTab(button.dataset.pushTab);};
  $('#peopleSubTabs').onclick=e=>{const button=e.target.closest('[data-people-tab]');if(button)renderPeopleTab(button.dataset.peopleTab);};
  // Disable the legacy combined editor; its endpoint is owner-only for old clients.
  $('#wfSettingsButton').hidden=true;$('#wfConfigForm').onsubmit=e=>e.preventDefault();
  $('#wfConfig').querySelector('.wf-dialog-bar b').textContent='配置已拆分至指标管理与京ME推送管理';
})();

/* Split responsibilities: object-level fillers and metric requesters are independently maintained. */
async function renderPeopleConfig(kind='product'){
 const host=$('#scoped-people-'+kind),sequence=++scopedConfigRequests.people;host.textContent='正在读取人员配置…';
 const response=await api('/api/workflow/config/people?kind='+encodeURIComponent(kind));if(sequence!==scopedConfigRequests.people)return;
 const roleEditable=pushSession.role==='admin'||(pushSession.roles?.product===true&&['product','requester'].includes(kind))||(pushSession.roles?.business===true&&['product','person'].includes(kind));
 const editable=canDo('push.people')&&roleEditable;let data=structuredClone(response.data),editing=null,busy=false;
 const wasModern=Array.isArray(data.requesters);data.requesters||=[];
 data.reviewers=(data.reviewers||[]).map(r=>r.routingVersion===5||Array.isArray(r.regionIds)?{...r,routingVersion:6,objectLevel:'region',objectIds:[...(r.regionIds||[])]}:r);
 const products=new Map();for(const p of data.products){if(!products.has(p.owner))products.set(p.owner,{owner:p.owner,reviewer:p.reviewer||'',metricIds:[]});products.get(p.owner).metricIds.push(...(p.metricIds||response.catalog.filter(m=>m.system===p.system).map(m=>m.id)));}data.products=[...products.values()].map(p=>({...p,metricIds:[...new Set(p.metricIds)]}));
 const levels={region:{label:'战区',rows:response.regions||[]},supervisor:{label:'督导',rows:response.supervisors||[]},store:{label:'门店',rows:response.stores||[]}};
 const metricName=id=>response.catalog.find(m=>m.id===id)?.name||id,objectName=(level,id)=>levels[level]?.rows.find(r=>r.id===id)?.name||id;
 const tags=(ids,name)=>`<div class="people-tags">${ids.slice(0,3).map(id=>`<span>${esc(name(id))}</span>`).join('')}${ids.length>3?`<details><summary>另 ${ids.length-3} 项</summary>${ids.slice(3).map(id=>`<span>${esc(name(id))}</span>`).join('')}</details>`:''}</div>`;
 const actions=(kind,i)=>editable?`<footer><button type="button" class="ghost-btn" data-${kind}-edit="${i}">编辑</button><button type="button" class="ghost-btn people-danger" data-${kind}-delete="${i}">删除</button></footer>`:'';
 const section=(kind,title,note,rows,body)=>`<div class="people-toolbar"><div><h4>${title}</h4><p>${note}</p></div>${editable?`<button class="ghost-btn" type="button" data-${kind}-new>＋ 添加${kind==='person'?'填写人':kind==='requester'?'业务指标负责人':'产品负责人'}</button>`:''}</div><div class="people-grid">${rows.map((r,i)=>`<article class="people-card" data-people-kind="${kind}">${body(r)}${actions(kind,i)}</article>`).join('')||'<div class="people-empty">暂无配置</div>'}</div>`;
 function draw(message=''){
  host.innerHTML=`<div class="people-workbench"><header class="people-heading"><div><small>PEOPLE & RESPONSIBILITY</small><h3>人员与指标责任</h3><p>对象找填写人 · 指标找审核人 · 结果只发关联负责人</p></div><button type="button" class="ghost-btn" data-people-help>规则说明 ⓘ</button></header>${!wasModern?'<p class="people-warning">旧配置尚未拆分：请为填写人补充责任对象，并配置业务指标负责人的关联指标。保存新版后，缺少关系的新推送会被阻止；已发卡片和既有安排不自动改写。</p>':''}
  ${kind==='person'?section('person','整改填写人 · 对象责任','先选战区 / 督导 / 门店维度，再关联对应对象；同一对象可配多人。',data.reviewers,r=>`<header><span class="people-avatar">填</span><div><h4>${esc(r.recipient)}</h4><small>${esc(levels[r.objectLevel]?.label||'待选择维度')} · ${(r.objectIds||[]).length} 个对象</small></div></header>${tags(r.objectIds||[],id=>objectName(r.objectLevel,id))}`):''}
  ${kind==='requester'?section('requester','业务指标负责人 · 关联指标','同一指标可关联多位业务指标负责人；提交后收到审核卡，C3 / C2通过后收关联指标结果。',data.requesters,r=>`<header><span class="people-avatar">审</span><div><h4>${esc(r.requester)}</h4><small>${r.metricIds.length} 个关联指标</small></div></header>${tags(r.metricIds,metricName)}<dl><div><dt>C3</dt><dd>${esc(r.businessOwner||'未配置 · 不通知')}</dd></div><div><dt>C2</dt><dd>${esc(r.businessLead||'未配置 · 不通知')}</dd></div></dl>`):''}
  ${kind==='product'?section('product','产品指标负责人 · 关联指标','同一指标可关联多位产品指标负责人；独立产品卡保持原流程；产品审核人可选。',data.products,p=>`<header><span class="people-avatar">产</span><div><h4>${esc(p.owner)}</h4><small>产品审核人 ${esc(p.reviewer||'未配置（无需审核）')}</small></div></header>${tags(p.metricIds,metricName)}`):''}
  <p class="people-status" role="status" data-people-status>${esc(message)}</p>
  <dialog class="refresh-dialog" id="peopleHelp"><header><h3>人员与通知关系</h3><button type="button" class="ghost-btn" data-close-people-help>关闭</button></header><p>① 选择战区、督导或门店对象，自动匹配全部对应填写人。② 可继续手动追加或移除推送 ERP。③ 填写人提交原因、整改方式和完成日期后，只通知该指标的业务指标负责人审核。④ 审核通过后，C3 / C2只收到其关联指标的结果。</p><p>产品卡流程不变。人员配置不授予后台权限，业务指标负责人须另获整改审核权限。历史卡片沿用发送时的关系；配置修改只影响之后的新卡片。</p></dialog>
  <dialog id="peopleEditor" class="people-editor"><form id="peopleEditForm"><header><h3 data-editor-title></h3><button type="button" class="ghost-btn" data-editor-cancel>关闭</button></header><div data-editor-fields></div><p role="status" data-editor-status></p><footer><button type="button" class="ghost-btn" data-editor-cancel>取消</button><button type="submit" class="primary-btn">保存并收起</button></footer></form></dialog></div>`;
  host.querySelector('#peopleEditForm').onsubmit=saveEdit;host.querySelector('#peopleEditor').addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 }
 const keyFor=k=>({person:'reviewers',requester:'requesters',product:'products'})[k];
 const input=(name,label,value='',required=false)=>`<label>${label}<input class="control" name="${name}" maxlength="64" value="${esc(value)}" ${required?'required':''} pattern="[A-Za-z0-9._-]{2,64}"></label>`;
 function choices(name,title,rows,selected){return `<label>搜索${title}<input class="control" type="search" data-choice-search placeholder="输入名称筛选"></label><fieldset class="permission-checks"><legend>${title} · 可多选</legend>${rows.map(r=>`<label data-choice-label><input type="checkbox" name="${name}" value="${esc(r.id)}" ${selected.includes(r.id)?'checked':''}>${esc(r.name)}</label>`).join('')||'暂无可选项，请先维护主数据'}</fieldset>`;}
 function personFields(r,level=r.objectLevel||'region'){return `<label>责任维度 *<select class="control" name="objectLevel"><option value="region" ${level==='region'?'selected':''}>战区</option><option value="supervisor" ${level==='supervisor'?'selected':''}>督导</option><option value="store" ${level==='store'?'selected':''}>门店</option></select></label>${input('recipient','整改填写人 ERP *',r.recipient,true)}<div data-object-choices>${choices('objectIds','对应'+levels[level].label,levels[level].rows,r.objectLevel===level?r.objectIds||[]:[])}</div><p class="people-hint">同一填写人可负责多个对象；若跨维度负责，请分别新增配置。</p>`;}
 function bindSearch(dialog){dialog.querySelectorAll('[data-choice-search]').forEach(search=>search.oninput=e=>{const q=e.target.value.trim().toLowerCase(),box=e.target.nextElementSibling;box?.querySelectorAll('[data-choice-label]').forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(q));});}
 function open(kind,index){editing={kind,index};const r=data[keyFor(kind)][index]||{},dialog=host.querySelector('#peopleEditor');host.querySelector('[data-editor-title]').textContent=(index<0?'添加':'编辑')+({person:'整改填写人',requester:'业务指标负责人',product:'产品负责人'})[kind];host.querySelector('[data-editor-status]').textContent='';
  const fields=kind==='person'?personFields(r):kind==='requester'?input('requester','业务指标负责人 ERP *（负责审核）',r.requester,true)+choices('metricIds','关联指标',response.catalog,r.metricIds||[])+`<div class="admin-form-grid">${input('businessOwner','业务负责人 C3 ERP（选填）',r.businessOwner)}${input('businessLead','业务负责人 C2 ERP（选填）',r.businessLead)}${input('reviewer','业务整改审核人 ERP（选填 · 不填免审）',r.reviewer)}</div><p class="people-hint">C3 / C2不填不通知；只接收这组指标的审核通过结果。业务整改审核人用于审核本人填写的指标整改方案，不填即提交后直接登记；审核人须另获平台审核权限。同一指标可关联多位业务指标负责人。</p>`:input('owner','产品指标负责人 ERP *',r.owner,true)+input('reviewer','产品整改审核人 ERP（选填）',r.reviewer)+choices('metricIds','关联指标',response.catalog,r.metricIds||[]);
  const fieldsHost=host.querySelector('[data-editor-fields]');fieldsHost.innerHTML=fields;if(kind==='person'){const levelSelect=fieldsHost.querySelector('[name=objectLevel]');levelSelect.onchange=()=>{const selectedLevel=levelSelect.value,level=levels[selectedLevel]||levels.region;fieldsHost.querySelector('[data-object-choices]').innerHTML=choices('objectIds','对应'+level.label,level.rows,[]);bindSearch(dialog);};}bindSearch(dialog);dialog.showModal();
 }
 async function persist(next,message,change={}){const saved=await api('/api/workflow/config/people',{method:'PUT',body:JSON.stringify({revision:response.revision,data:next,change})});response.revision=saved.revision;data=saved.data;invalidatePushPreview();if(typeof refreshRegionPeople==='function')refreshRegionPeople(true);document.dispatchEvent(new Event('people-config-updated'));draw(message);}
 async function saveEdit(e){e.preventDefault();if(!editable||busy)return;const form=e.target,f=new FormData(form),next=structuredClone(data),{kind,index}=editing;
  const row=kind==='person'?{routingVersion:6,objectLevel:f.get('objectLevel'),objectIds:f.getAll('objectIds'),recipient:f.get('recipient').trim()}:kind==='requester'?{requester:f.get('requester').trim(),metricIds:f.getAll('metricIds'),businessOwner:f.get('businessOwner').trim(),businessLead:f.get('businessLead').trim(),reviewer:f.get('reviewer').trim()}:{owner:f.get('owner').trim(),reviewer:f.get('reviewer').trim(),metricIds:f.getAll('metricIds')};
  const erp=row.recipient||row.requester||row.owner;
  // 保存前校验角色互斥：同一 ERP 不允许同时出现在 products.owner 与 requesters.requester。
  const parts={product:{other:data.requesters,own:data.products},requester:{other:data.products,own:data.requesters},person:{other:[],own:data.reviewers}};
  const conflict=(data.requesters||[]).some(r=>String(r.requester||'').trim().toLowerCase()===String(erp||'').toLowerCase())&&kind==='product'||(data.products||[]).some(p=>String(p.owner||'').trim().toLowerCase()===String(erp||'').toLowerCase())&&kind==='requester';
  if(conflict){form.querySelector('[data-editor-status]').textContent='角色互斥：同一 ERP 不允许同时拥有产品角色与业务角色，请先在另一配置移除该负责人';return;}
  if(kind==='requester'){const selfConflict=(data.products||[]).some(p=>String(p.owner||'').trim().toLowerCase()===String(erp||'').toLowerCase());if(selfConflict){form.querySelector('[data-editor-status]').textContent='角色互斥：该 ERP 同时出现在产品指标负责人配置中，不能作为业务指标负责人';return;}}
  if(kind==='product'){const selfConflict=(data.requesters||[]).some(r=>String(r.requester||'').trim().toLowerCase()===String(erp||'').toLowerCase());if(selfConflict){form.querySelector('[data-editor-status]').textContent='角色互斥：该 ERP 同时出现在业务指标负责人配置中，不能作为产品指标负责人';return;}}
  if(kind==='person'&&!row.objectIds.length||kind==='requester'&&!row.metricIds.length){form.querySelector('[data-editor-status]').textContent=kind==='person'?'请选择至少一个对应对象':'请选择至少一个指标';return;}
  const rows=next[keyFor(kind)];if(index<0)rows.push(row);else rows[index]=row;busy=true;const controls=[...form.querySelectorAll('button,input,select')].map(n=>[n,n.disabled]);controls.forEach(([n])=>n.disabled=true);
  try{await persist(next,'已保存并收起；新卡使用最新关系，未发送消息。',{kind,action:index<0?'create':'update',target:row.recipient||row.requester||row.owner||''});}catch(err){form.querySelector('[data-editor-status]').textContent=err.message;}finally{busy=false;controls.forEach(([n,d])=>n.disabled=d);}
 }
 host.onclick=async e=>{if(e.target.closest('[data-people-help]'))return host.querySelector('#peopleHelp').showModal();if(e.target.closest('[data-close-people-help]'))return host.querySelector('#peopleHelp').close();if(!editable||busy)return;const b=e.target.closest('button');if(!b)return;
  for(const kind of ['person','requester','product']){if(b.hasAttribute(`data-${kind}-new`))return open(kind,-1);if(b.hasAttribute(`data-${kind}-edit`))return open(kind,Number(b.getAttribute(`data-${kind}-edit`)));if(b.hasAttribute(`data-${kind}-delete`)){const index=Number(b.getAttribute(`data-${kind}-delete`)),oldRow=data[keyFor(kind)][index];if(!confirm('删除此配置？历史卡片不变，缺少对应关系的新推送将被阻止。'))return;const next=structuredClone(data);next[keyFor(kind)].splice(index,1);busy=true;try{await persist(next,'配置已删除，历史卡片未修改。',{kind,action:'delete',target:oldRow?.recipient||oldRow?.requester||oldRow?.owner||''});}catch(err){host.querySelector('[data-people-status]').textContent=err.message;}finally{busy=false;}return;}}
  if(b.hasAttribute('data-editor-cancel'))host.querySelector('#peopleEditor').close();
};draw();
}

async function renderPeopleAudit(){
 const host=$('#scoped-people-audit');host.textContent='正在读取修改记录…';
 const result=await api('/api/workflow/config/audit'),rows=result.data?.audit||[];
 host.innerHTML=rows.length?`<div class="table-wrap"><table><thead><tr><th>时间</th><th>操作人 ERP</th><th>配置类型</th><th>动作</th><th>对象</th><th>说明</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(String(r.at||'').replace('T',' ').slice(0,19))}</td><td>${esc(r.actor)}</td><td>${esc(r.kind)}</td><td>${esc(r.action)}</td><td>${esc(r.target||'-')}</td><td>${esc(r.reason||'-')}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">暂无人员配置修改记录</div>';
}

// refresh-access-ui-v1
