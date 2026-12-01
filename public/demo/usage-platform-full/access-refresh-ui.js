/* Owner-only settings and revision-checked application workflow. */
let accessRefreshTab='members',accessRefreshSequence=0,accessRefreshOffset=0;
async function renderRefreshAccess(){
 if(!canDo('access.view'))return;
 const seq=++accessRefreshSequence,viewNode=$('#view-access');
 let host=$('#accessRefresh');
 if(!host){host=document.createElement('div');host.id='accessRefresh';viewNode.append(host);}
 // Keep legacy nodes mounted for backwards-compatible listeners, but never display their editor.
 for(const child of viewNode.children)if(child!==host&&!child.classList.contains('section-head'))child.hidden=true;
 host.innerHTML='<div class="empty" role="status">正在读取权限配置…</div>';
 try{
  const state=await api(`/api/admin/access?offset=${accessRefreshOffset}`);
  if(seq!==accessRefreshSequence||!canDo('access.view'))return;
  accessState=state;const owner=state.capabilities.canManageAdmins;
  const tabs=owner?{members:'管理员',requests:'新增申请',roles:'角色申请审核',audit:'权限变更记录',settings:'专属设置',overview:'运营总览设置'}:{requests:'新增管理员申请'};
  if(!tabs[accessRefreshTab])accessRefreshTab=Object.keys(tabs)[0];
  const requests=state.requests||[];
  host.innerHTML=`<div class="refresh-toolbar"><div class="seg" role="tablist">${Object.entries(tabs).map(([k,v])=>`<button type="button" data-access-tab="${k}" class="${accessRefreshTab===k?'active':''}" role="tab" aria-selected="${accessRefreshTab===k}">${v}${k==='requests'&&requests.some(q=>q.status==='pending')?` · ${requests.filter(q=>q.status==='pending').length}`:''}</button>`).join('')}</div>${accessRefreshTab==='members'?'<button type="button" class="primary-btn" data-access-new>＋ 新增管理员</button>':!owner?'<button type="button" class="primary-btn" data-access-request>＋ 申请新增</button>':''}</div><p class="refresh-note">${owner?'只有你能授予最高权限、审批普通管理员、修改指标口径和判断规则。':'你可申请新增普通管理员；平台负责人审核通过前，账号不能获得管理权限。'}</p><p role="status" id="accessRefreshMessage"></p><div id="accessRefreshBody"></div><dialog id="accessRefreshDialog" class="refresh-dialog"><form id="accessRefreshForm"><header><h3 id="accessRefreshTitle"></h3><button type="button" class="ghost-btn" data-close-access aria-label="关闭">✕</button></header><div id="accessRefreshFields"></div><p role="status" data-form-status></p><footer><button type="button" class="ghost-btn" data-close-access>取消</button><button type="submit" class="primary-btn">保存</button></footer></form></dialog>`;
  const body=$('#accessRefreshBody');
  if(accessRefreshTab==='members')body.innerHTML=`<div class="refresh-grid">${state.members.map(m=>`<article class="refresh-tile"><header><div><h3>${esc(m.erp)}</h3><small>${esc(m.levelName)}</small></div><span class="badge ${m.active?'direct':'missing'}">${m.active?'已启用':'已停用'}</span></header><p>${m.level==='owner'?'唯一平台负责人':`${m.permissions.length} 项业务权限 · ${m.level==='permission_admin'?'可申请新增普通管理员':'不可添加管理员'}`}</p><footer><small>维护人 ${esc(m.updatedBy||m.createdBy||'—')}</small>${m.level!=='owner'?`<button type="button" class="ghost-btn" data-access-edit="${esc(m.erp)}">编辑</button><button type="button" class="ghost-btn people-danger" data-access-delete="${esc(m.erp)}">删除</button>`:'<span class="people-muted">不可停用或降级</span>'}</footer></article>`).join('')}</div>`;
  if(accessRefreshTab==='members')body.insertAdjacentHTML('afterbegin','<article class="refresh-tile" data-owner-metric-permission><header><h3>指标口径修改 / 指标新增与停用</h3><span class="badge direct">平台负责人专属</span></header><p>仅 demo.owner 可操作。普通管理员及授权管理员不可勾选此项；管理密码不会扩大权限。</p></article>');
  if(accessRefreshTab==='requests')body.innerHTML=requests.length?`<div class="refresh-grid">${requests.map(q=>`<article class="refresh-tile"><header><div><h3>${esc(q.erp)}</h3><small>申请人 ${esc(q.requestedBy)}</small></div><span class="badge">${{pending:'待你审核',approved:'已通过',rejected:'已拒绝'}[q.status]||esc(q.status)}</span></header><p>${esc(q.reason)}</p><div class="people-tags">${q.permissions.map(p=>`<span>${esc(state.permissionOptions[p]||p)}</span>`).join('')}</div><small>${esc(new Date(q.requestedAt).toLocaleString('zh-CN'))}</small>${q.reviewReason?`<p>审核：${esc(q.reviewReason)}</p>`:''}${owner&&q.status==='pending'?`<footer><button type="button" class="ghost-btn" data-review-id="${esc(q.id)}" data-review-action="reject">拒绝</button><button type="button" class="primary-btn" data-review-id="${esc(q.id)}" data-review-action="approve">审核通过</button></footer>`:''}</article>`).join('')}</div>`:'<div class="empty">暂无新增申请。</div>';
  if(accessRefreshTab==='roles')await renderRoleReview(body,seq);
  if(accessRefreshTab==='audit'){
   const labels={member_added:'新增管理员',member_updated:'调整管理员',member_deleted:'删除管理员',member_requested:'提交新增申请',member_approved:'审批通过',member_rejected:'审批拒绝',standard_password_changed:'修改普通密码',privileged_password_changed:'修改高权限密码'};
   body.innerHTML=state.audit.map(a=>`<article class="audit-entry"><header><b>${esc(labels[a.action]||a.action)}</b><span>${esc(a.actor)} · ${esc(new Date(a.at).toLocaleString('zh-CN'))}</span></header><p>${esc(a.target)} · ${esc(a.reason)}</p>${a.type==='password'?'<small>仅记录变更事实，不记录密码内容。</small>':`<details><summary>查看变更前后</summary><pre>${esc(JSON.stringify({before:a.before,after:a.after},null,2))}</pre></details>`}</article>`).join('')||'<div class="empty">暂无权限变更记录。</div>';
   body.insertAdjacentHTML('beforeend',`<div class="wf-pagination"><button type="button" class="ghost-btn" data-access-page="-1" ${accessRefreshOffset===0?'disabled':''}>上一页</button><span>${state.auditTotal} 条记录</span><button type="button" class="ghost-btn" data-access-page="1" ${accessRefreshOffset+25>=state.auditTotal?'disabled':''}>下一页</button></div>`);
  }
  if(accessRefreshTab==='settings')await renderOwnerWindow(body,seq);
  if(accessRefreshTab==='overview')await renderOwnerOverviewSettings(body,seq);
  host.onclick=e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.dataset.accessTab){accessRefreshTab=b.dataset.accessTab;accessRefreshOffset=0;renderRefreshAccess();}
   if(b.hasAttribute('data-access-new')||b.hasAttribute('data-access-request')||b.dataset.accessEdit)openRefreshMember(state.members.find(m=>m.erp===b.dataset.accessEdit),!owner);
   if(b.dataset.accessDelete)openRefreshDelete(state.members.find(m=>m.erp===b.dataset.accessDelete));
   if(b.hasAttribute('data-close-access'))$('#accessRefreshDialog').close();
   if(b.dataset.reviewId)openRefreshReview(requests.find(q=>q.id===b.dataset.reviewId),b.dataset.reviewAction);
   if(b.dataset.roleDecision)decideRoleApplication(b.dataset.roleId,b.dataset.roleDecision,b);
   // 独立停用/恢复 revokeRoleGrant 已移除（手册 6.5）：负责人关系删除在人员配置完成。
   if(b.dataset.accessPage){accessRefreshOffset=Math.max(0,accessRefreshOffset+25*Number(b.dataset.accessPage));renderRefreshAccess();}
  };
 }catch(e){if(seq===accessRefreshSequence)host.textContent='读取失败：'+e.message;}
}
async function renderOwnerOverviewSettings(host,sequence){
 const [state,catalog]=await Promise.all([api('/api/workflow/ui-settings/overview'),api(catalogQuery('/api/catalog'))]);
 if(sequence!==accessRefreshSequence||!canDo('access.manage'))return;
 const selected=new Set(state.data.emphasisMetricIds||[]);
 host.innerHTML=`<article class="panel refresh-settings"><h3>运营总览表格样式与计分</h3><p>设置全国排名前几、后几的底色，以及表头“战区重点”指标。综合分和全国排名只使用勾选的战区重点指标等权计算；某项缺数时使用其余有数重点指标继续等权计算。</p><form id="ownerOverviewForm"><div class="admin-form-grid"><label>前几名<input class="control" name="topN" type="number" min="1" max="25" required value="${state.data.topN}"></label><label>前几名背景<input class="control" name="topColor" type="color" value="${esc(state.data.topColor)}"></label><label>后几名<input class="control" name="bottomN" type="number" min="1" max="25" required value="${state.data.bottomN}"></label><label>后几名背景<input class="control" name="bottomColor" type="color" value="${esc(state.data.bottomColor)}"></label><input type="hidden" name="emphasisColor" value="${esc(state.data.headerColor||'#dceaf7')}"><label>表头背景<input class="control" name="headerColor" type="color" value="${esc(state.data.headerColor||'#dceaf7')}"></label><label>全表字号<input class="control" name="fontSize" type="number" min="12" max="20" value="${state.data.fontSize||14}"></label><label class="checkbox-label"><input type="checkbox" name="showNationalRank" ${state.data.showNationalRank!==false?'checked':''}>显示指标单元格全国排名</label><fieldset class="permission-checks full"><legend>战区重点指标（同时决定综合分与排名）</legend>${(catalog.metrics||[]).map(m=>`<label><input type="checkbox" name="emphasisMetricIds" value="${esc(m.id)}" ${selected.has(m.id)?'checked':''}>${esc(m.name)}</label>`).join('')}</fieldset></div><button class="primary-btn" type="submit">保存运营总览设置</button><p role="status"></p></form></article>`;
 const form=host.querySelector('form');form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form),button=e.submitter;button.disabled=true;try{const result=await api('/api/workflow/ui-settings/overview',{method:'PUT',body:JSON.stringify({revision:state.revision,data:{topN:Number(f.get('topN')),bottomN:Number(f.get('bottomN')),topColor:f.get('topColor'),bottomColor:f.get('bottomColor'),emphasisColor:f.get('emphasisColor'),headerColor:f.get('headerColor'),fontSize:Number(f.get('fontSize')),showNationalRank:f.has('showNationalRank'),emphasisMetricIds:f.getAll('emphasisMetricIds')}})});state.revision=result.revision;form.querySelector('[role=status]').textContent='已保存。刷新运营总览后按新样式展示。';}catch(error){form.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}};
}
function openRefreshMember(member,requestOnly){
 const dialog=$('#accessRefreshDialog'),form=$('#accessRefreshForm'),options=accessState.permissionOptions;
 $('#accessRefreshTitle').textContent=requestOnly?'申请新增普通管理员':member?'编辑管理员':'新增管理员';
 $('#accessRefreshFields').innerHTML=`<div class="admin-form-grid"><label>ERP账号<input class="control" name="erp" required pattern="[A-Za-z0-9._-]{2,64}" maxlength="64" value="${esc(member?.erp||'')}" ${member?'readonly':''}></label><label>管理员级别<select class="control" name="level">${(requestOnly?['admin']:['admin','permission_admin']).map(level=>`<option value="${level}" ${member?.level===level?'selected':''}>${level==='admin'?'普通管理员':'最高权限管理员'}</option>`).join('')}</select></label>${member?`<label>账号状态<select name="active" class="control"><option value="true" ${member.active?'selected':''}>启用</option><option value="false" ${!member.active?'selected':''}>停用</option></select></label>`:''}<fieldset class="permission-checks full"><legend>业务权限 · 逐项授权</legend><p class="full">🔒 指标口径修改 / 指标新增与停用：平台负责人专属，不可转授。</p>${Object.entries(options).map(([p,label])=>`<label><input type="checkbox" name="permissions" value="${esc(p)}" ${(member?.permissions||[]).includes(p)?'checked':''}>${esc(label)}</label>`).join('')}</fieldset><label class="full">${requestOnly?'申请原因':'变更原因'}<textarea name="reason" class="control" required minlength="2" maxlength="300" rows="2"></textarea></label></div><p class="refresh-note">指标定义、口径、判断规则及专属设置始终只允许平台负责人修改。${requestOnly?'提交申请不立即授予权限。':''}</p>`;
 form.querySelector('[data-form-status]').textContent='';form.querySelector('[type=submit]').textContent=requestOnly?'提交申请':'保存';
 bindRefreshSubmit(requestOnly?'/api/admin/access/requests':'/api/admin/access/member',requestOnly?'POST':'PUT',f=>({erp:f.get('erp'),level:f.get('level'),active:f.get('active')!=='false',permissions:f.getAll('permissions'),reason:f.get('reason')}));dialog.showModal();
}
// 删除管理员：必须填写删除原因；删除只移除管理权限，历史整改、审核、推送、评论与权限记录全部保留。
function openRefreshDelete(member){
 if(!member)return;
 const dialog=$('#accessRefreshDialog');
 $('#accessRefreshTitle').textContent=`删除管理员 · ${member.erp}`;
 $('#accessRefreshFields').innerHTML=`<p>删除后该账号立即失去管理权限（其管理员会话在下一次请求时失效）。历史整改、审核、推送、评论记录与权限变更记录全部保留，本次删除也会写入权限变更记录。</p><label>删除原因<textarea class="control" name="reason" required minlength="2" maxlength="300" rows="3" placeholder="必填：说明删除原因"></textarea></label>`;
 const form=$('#accessRefreshForm');form.querySelector('[data-form-status]').textContent='';form.querySelector('[type=submit]').textContent='确认删除';
 bindRefreshSubmit('/api/admin/access/member/delete','POST',f=>({erp:member.erp,reason:f.get('reason')}));
 dialog.showModal();
}
function openRefreshReview(q,action){
 $('#accessRefreshTitle').textContent=`${action==='approve'?'审核通过':'拒绝申请'} · ${q.erp}`;
 $('#accessRefreshFields').innerHTML=`<p>申请人：${esc(q.requestedBy)} · 申请原因：${esc(q.reason)}</p>${action==='approve'?`<fieldset class="permission-checks"><legend>审核后实际授予的菜单权限</legend>${Object.entries(accessState.permissionOptions).map(([p,label])=>`<label><input type="checkbox" name="permissions" value="${esc(p)}" ${q.permissions.includes(p)?'checked':''}>${esc(label)}</label>`).join('')}</fieldset>`:''}<label>审核说明${action==='reject'?'（选填）':''}<textarea class="control" name="reason" ${action==='approve'?'required minlength="2"':''} maxlength="300" rows="3"></textarea></label>`;
 $('#accessRefreshForm [data-form-status]').textContent='';$('#accessRefreshForm [type=submit]').textContent=action==='approve'?'确认通过并生效':'确认拒绝';
 bindRefreshSubmit('/api/admin/access/review','POST',f=>({id:q.id,action,reason:f.get('reason'),permissions:f.getAll('permissions')}));$('#accessRefreshDialog').showModal();
}
function bindRefreshSubmit(url,method,build){
 const form=$('#accessRefreshForm');let busy=false;
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const values=build(new FormData(form)),controls=[...form.querySelectorAll('button')];controls.forEach(b=>b.disabled=true);
 try{await api(url,{method,body:JSON.stringify({...values,revision:accessState.revision})});$('#accessRefreshDialog').close();await renderRefreshAccess();}
 catch(err){form.querySelector('[data-form-status]').textContent=err.message;}
 finally{busy=false;controls.forEach(b=>b.disabled=false);}};
 $('#accessRefreshDialog').oncancel=e=>{if(busy)e.preventDefault();};
}
async function renderOwnerWindow(host,sequence){
 if(!canDo('access.manage'))return;
 const state=await api('/api/workflow/update-window');if(sequence!==accessRefreshSequence||!canDo('access.manage'))return;
 host.innerHTML=`<article class="panel refresh-settings"><h3>周数据更新时间</h3><p>整改截止留空时，按下一自然周的此节点计算（北京时间）。这不是自动推送时间，已发卡片不受修改影响。</p><form id="ownerUpdateWindow"><div class="admin-form-grid"><label>更新日<select class="control" name="weekday">${['周日','周一','周二','周三','周四','周五','周六'].map((d,i)=>`<option value="${i}" ${state.data.weekday===i?'selected':''}>${d}</option>`).join('')}</select></label><label>北京时间<input class="control" name="time" type="time" required value="${esc(state.data.time||'')}"></label></div><p>当前默认截止：${state.nextDeadline?esc(new Date(state.nextDeadline).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})):'尚未设置'}</p><button type="submit" class="primary-btn">保存更新节点</button><p role="status"></p></form></article><article class="panel refresh-settings" id="ownerCalendar"></article><article class="panel refresh-settings" id="ownerRecipients"></article>`;
 await renderOwnerCalendar($('#ownerCalendar'));
 await renderOwnerRecipients($('#ownerRecipients'));
 $('#ownerUpdateWindow').onsubmit=async e=>{e.preventDefault();const form=e.target,button=e.submitter,data=new FormData(form);button.disabled=true;try{await api('/api/workflow/update-window',{method:'PUT',body:JSON.stringify({revision:state.revision,data:{weekday:Number(data.get('weekday')),time:data.get('time')}})});invalidatePushPreview();await renderRefreshAccess();}catch(err){form.querySelector('[role=status]').textContent=err.message;}finally{button.disabled=false;}};
}

// 周周期规则：从「指标与数据维护」迁入 owner 专属设置。只有 demo.owner + owner 可见可改。
// 业务语义：默认周一至周日；修改后只影响新选择和新导入，不重写历史周期、已发卡片和已产生的数据。
async function renderOwnerCalendar(host){
 if(!canDo('settings.calendar')||!host.isConnected)return;
 let state;
 try{state=await api('/api/admin/calendar');}catch(err){host.innerHTML=`<h3>周周期规则</h3><p role="status">读取失败：${esc(err.message)}</p>`;return;}
 const days=[['1','周一'],['2','周二'],['3','周三'],['4','周四'],['5','周五'],['6','周六'],['0','周日']];
 host.innerHTML=`<h3>周周期规则</h3><p>决定周数据的起止边界。默认周一至周日；修改后只影响新选择和新导入，不重写历史周期。</p><form id="ownerCalendarForm"><label>每周起始日<select class="control" name="weekStartsOn">${days.map(([v,label])=>`<option value="${v}" ${String(state.data.weekStartsOn)===v?'selected':''}>${label}</option>`).join('')}</select></label><p class="refresh-note">与上方「周数据更新时间」业务含义不同：本卡决定周边界，那张卡决定整改截止节点。</p><button type="submit" class="primary-btn">保存周周期规则</button><p role="status"></p></form>`;
 const form=host.querySelector('form');let busy=false;
 form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const button=e.submitter,data=new FormData(form),weekStartsOn=Number(data.get('weekStartsOn'));button.disabled=true;
  try{if(!Number.isInteger(weekStartsOn)||weekStartsOn<0||weekStartsOn>6)throw Error('每周起始日无效，须为0—6的数字');const result=await api('/api/admin/calendar',{method:'PUT',body:JSON.stringify({revision:state.revision,data:{weekStartsOn}})});state.revision=result.revision;form.querySelector('[role=status]').textContent='周周期规则已保存；历史周数据与已发卡片不变。';invalidatePushPreview();await loadCatalog({periodType:currentPeriodType,periodKey:currentPeriodKey});}
  catch(err){form.querySelector('[role=status]').textContent=err.message;}finally{busy=false;button.disabled=false;}};
}

async function renderOwnerRecipients(host){
 const state=await api('/api/workflow/test-recipients');if(!canDo('settings.testRecipients')||!host.isConnected)return;
 host.innerHTML=`<h3>测试发送白名单</h3><p>仅你能维护，只用于模拟数据、测试样卡和测试模式验收；正式生效数据按推送配置发送，不受此名单限制。群聊仍在群管理单独核验。加入名单不会授予后台权限，也不会立即发消息。</p><form id="ownerRecipientsForm"><label>允许接收测试消息的 ERP（每行一位）<textarea class="control" name="recipients" rows="4" maxlength="13000">${esc(state.data.recipients.join('\n'))}</textarea></label><label>变更原因<textarea class="control" name="reason" required minlength="2" maxlength="300" rows="2"></textarea></label><label><input type="checkbox" name="confirm" required> 我确认调整测试消息接收名单；删除人员只会阻止其后续测试消息，不影响正式数据推送</label><button type="submit" class="primary-btn">保存名单</button><button type="button" class="ghost-btn" data-reload-recipients>重新读取</button><p role="status"></p></form><details><summary>名单变更记录 · ${(state.data.audit||[]).length} 条</summary>${(state.data.audit||[]).map(a=>`<article class="audit-entry"><b>${esc(a.actor)}</b> · ${esc(new Date(a.at).toLocaleString('zh-CN'))}<p>${esc(a.reason)}</p><p>之前：${esc(a.before.join('、')||'无')}<br>之后：${esc(a.after.join('、')||'无')}</p></article>`).join('')||'<p>尚无平台变更；当前继承原部署名单。</p>'}</details>`;
 const form=host.querySelector('form');host.querySelector('[data-reload-recipients]').onclick=()=>renderOwnerRecipients(host).catch(e=>form.querySelector('[role=status]').textContent=e.message);
 let busy=false;form.onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;const f=new FormData(form),buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
 try{await api('/api/workflow/test-recipients',{method:'PUT',body:JSON.stringify({revision:state.revision,recipients:f.get('recipients').split(/[\s,，;；]+/).filter(Boolean),reason:f.get('reason'),confirm:f.get('confirm')==='on'})});invalidatePushPreview();await renderOwnerRecipients(host);host.querySelector('[role=status]').textContent='名单已保存并留痕；未发送任何消息。';}
 catch(err){form.querySelector('[role=status]').textContent=err.message;}finally{busy=false;buttons.forEach(b=>b.disabled=false);}};
}

// 角色申请子页（仅最高权限负责人）：待审批 + 已批准 + 已驳回历史。
// 通过后原子写入人员配置，由人员配置实时派生角色菜单；不再提供独立停用/恢复来控制菜单。
const ROLE_REJECT_CODES=['enough_owners','scope_mismatch','wrong_role','incomplete','not_open','other'];
const ROLE_REJECT_LABELS={enough_owners:'指标已有足够负责人',scope_mismatch:'申请范围不匹配',wrong_role:'角色选择错误',incomplete:'信息填写不完整',not_open:'暂不开放权限',other:'其他'};
function roleStatusLabel(q){if(q.status==='pending')return '待你审批';if(q.status==='approving')return '处理中';if(q.status==='rejected')return '已驳回';return '已批准';}
function roleMetricsHtml(q){
 if(Array.isArray(q.regionSnapshot)&&q.regionSnapshot.length)return `<p>负责战区（${q.regionSnapshot.length} 个）：${q.regionSnapshot.map(r=>`<span class="people-tags"><span>${esc(r.name)}</span></span>`).join('')}</p>`;
 if(Array.isArray(q.metricSnapshot)&&q.metricSnapshot.length)return `<p>负责指标：${q.metricSnapshot.map(m=>(`<span class="people-tags"><span>${esc(m.name)}</span></span>`)).join('')}</p>`;
 if(Array.isArray(q.regionIds)&&q.regionIds.length)return `<p>负责战区（${q.regionIds.length} 个）：${esc(q.regionIds.map(id=>`<span>${id}</span>`).join(''))}</p>`;
 if(Array.isArray(q.metricIds)&&q.metricIds.length)return `<p>负责指标（${q.metricIds.length} 项）：${esc(q.metricIds.map(id=>`<span>${id}</span>`).join(''))}</p>`;
 return q.legacy?'<p class="role-history-legacy">历史申请未包含指标或战区，不可重放</p>':'';
}
async function renderRoleReview(body,seq){
 const state=await api('/api/role-applications');
 if(seq!==accessRefreshSequence||!canDo('access.manage'))return;
 const tile=(q,extra='')=>`<article class="refresh-tile"><header><div><h3>${esc(q.erp)}</h3><small>${esc(q.roleLabel)}</small></div><span class="badge">${esc(roleStatusLabel(q))}</span></header><p>${esc(q.reason||'未填写原因')}</p><small>${esc(new Date(q.at).toLocaleString('zh-CN'))}${q.decidedBy?` · 处理人 ${esc(q.decidedBy)}`:''}</small>${roleMetricsHtml(q)}${q.decidedReason?`<p>审核：${esc(q.decidedReason)}</p>`:''}${q.appliedConfigRevision!=null?`<small>人员配置修订 ${esc(q.appliedConfigRevision)}</small>`:''}${extra}</article>`;
 const pending=state.pending||[],approved=state.approved||[],history=state.history||[];
 body.innerHTML=`<p class="refresh-note">申请人选择角色 + 负责指标；通过后<b>原子写入人员配置</b>，角色菜单由人员配置实时派生，不再提供独立停用/恢复。删除负责人指标请在「人员配置」完成。</p>`
  +(pending.length?`<h4>待审批</h4><div class="refresh-grid">${pending.map(q=>tile(q,`<footer><button type="button" class="ghost-btn" data-role-id="${esc(q.id)}" data-role-decision="reject">驳回</button><button type="button" class="primary-btn" data-role-id="${esc(q.id)}" data-role-decision="approve">通过</button></footer>`)).join('')}</div>`:'<div class="empty">暂无待审批的角色申请。</div>')
  +`<h4>已批准</h4>`+(approved.length?`<div class="refresh-grid">${approved.map(q=>tile(q)).join('')}</div>`:'<div class="empty">暂无已批准的角色申请。</div>')
  +(history.length?`<h4>已驳回历史</h4><div class="refresh-grid">${history.map(q=>tile(q)).join('')}</div>`:'');
 $('#roleReviewDialog')?.close();
}
function openRoleRejectDialog(q){
 const dialog=$('#roleReviewDialog');if(!dialog)return;
 $('#roleReviewTitle').textContent=`驳回申请 · ${esc(q.erp)} · ${esc(q.roleLabel)}`;
 const rejectScope=q.role==='region'?`申请战区 ${(q.regionIds||[]).length} 个`:`申请指标 ${(q.metricIds||[]).length} 项`;
 $('#roleReviewFields').innerHTML=`<p>${esc(q.roleLabel)} · ${rejectScope}</p><label>驳回原因<select class="control" name="roleReasonCode" id="roleReasonCode">${ROLE_REJECT_CODES.map(code=>`<option value="${code}" ${code==='other'?'selected':''}>${esc(ROLE_REJECT_LABELS[code])}</option>`).join('')}</select></label><label id="roleReasonNoteWrap">补充说明（选择「其他」时必填）<textarea class="control" name="roleReasonNote" id="roleReasonNote" rows="3"></textarea></label>`;
 const code=$('#roleReasonCode'),note=$('#roleReasonNote');
 const toggle=()=>{const other=code.value==='other';$('#roleReasonNoteWrap').hidden=!other;note.required=other;};
 code.onchange=toggle;toggle();
 $('#roleReviewDialog').showModal();
}
async function submitRoleReview(){
 const dialog=$('#roleReviewDialog'),q=dialog._reviewTarget;
 const code=$('#roleReasonCode').value,note=$('#roleReasonNote').value.trim();
 if(code==='other'&&note.length<2){$('#roleReviewStatus').textContent='选择「其他」时必须填写补充说明';return;}
 $('#accessRefreshMessage').textContent='正在驳回…';
 try{await api('/api/role-applications/review',{method:'POST',body:JSON.stringify({id:q.id,action:'reject',reasonCode:code,reasonNote:note})});dialog.close();await renderRefreshAccess();$('#accessRefreshMessage').textContent='已驳回。';}
 catch(error){$('#accessRefreshMessage').textContent=error.message;}
}
async function decideRoleApplication(id,action,button){
 const q=(await (async()=>{const st=await api('/api/role-applications');return [...(st.pending||[]),...(st.approved||[]),...(st.history||[])].find(r=>r.id===id);})());
 if(!q)return;
 if(action==='reject'){ensureRoleReviewDialog();const dialog=$('#roleReviewDialog');dialog._reviewTarget=q;$('#roleReviewStatus').textContent='';openRoleRejectDialog(q);return;}
 // 通过前二次展示实际要新增到人员配置的责任对象（战区长的对象是战区，不是指标）
 const existingOwned=new Set(await roleReviewOwnedIds(q));
 const isRegion=q.role==='region';
 const snapshot=isRegion?(q.regionSnapshot||[]):(q.metricSnapshot||[]);
 const toAdd=(isRegion?(q.regionIds||[]):(q.metricIds||[])).filter(id=>!existingOwned.has(String(id))).map(id=>snapshot.find(s=>s.id===id)?.name||id);
 // 战区长的对象是战区（个），产品／业务的对象是指标（项）；两条文案各自完整，便于按角色断言。
 const summary=isRegion?`实际新增战区（${toAdd.length}）个`:`实际新增指标（${toAdd.length}）项`;
 if(!confirm((q.legacy?'历史申请未包含指标或战区，不可重放\n':'')+`通过后该用户进入「${q.roleLabel}」配置，${summary}：\n${toAdd.join('、')||'（无新增，可能均已归属）'}\n确认通过？`))return;
 // 审批是网络写操作：无论成功、已处理还是冲突，按钮都必须恢复可点击（步骤14.7）。
 if(button)button.disabled=true;
 $('#accessRefreshMessage').textContent='正在审批…';
 try{
  // 审批接口返回明确的三态：成功 / 已处理（幂等）/ 冲突原因（异常时抛错）。
  const result=await api('/api/role-applications/review',{method:'POST',body:JSON.stringify({id,action:'approve'})});
  await renderRefreshAccess();
  $('#accessRefreshMessage').textContent=result&&result.alreadyProcessed
    ?'该申请已经处理过了，未重复写入人员配置与审计。'
    :'已通过，负责人配置已写入；该用户刷新后即可看到对应角色菜单。';
 }catch(error){
  // 服务端返回的冲突/异常说明原样呈现（例如「申请单里的战区已从数据目录删除…」及其处理路径）。
  $('#accessRefreshMessage').textContent=`审批未完成：${error.message}`;
  if(button&&button.isConnected)button.disabled=false;
 }
}
function ensureRoleReviewDialog(){
 const host=$('#view-access');
 if(host.querySelector('#roleReviewDialog'))return;
 const dialog=document.createElement('dialog');dialog.className='wf-dialog refresh-dialog';dialog.id='roleReviewDialog';
 dialog.innerHTML='<form id="roleReviewForm"><header><h3 id="roleReviewTitle"></h3><button type="button" class="ghost-btn" data-close-role-review aria-label="关闭">✕</button></header><div id="roleReviewFields"></div><p role="status" id="roleReviewStatus"></p><footer><button type="button" class="ghost-btn" data-close-role-review>取消</button><button type="submit" class="primary-btn">确认驳回</button></footer></form>';
 host.append(dialog);
 dialog.querySelector('[data-close-role-review]').onclick=()=>dialog.close();
 dialog.querySelector('#roleReviewForm').onsubmit=async e=>{e.preventDefault();await submitRoleReview();};
}
// 审批前展示「实际会新增什么」：产品看 products、业务看 requesters、战区长看 reviewers 里该 ERP 的战区对象。
async function roleReviewOwnedIds(q){
 try{
  const cfg=await api('/api/workflow/config/people');
  const erp=String(q.erp||'').toLowerCase();
  if(q.role==='region'){
   const ids=new Set();
   for(const row of (cfg.data?.reviewers||[])){
    if(String(row?.recipient||'').toLowerCase()!==erp)continue;
    if(Array.isArray(row.regionIds))for(const id of row.regionIds)ids.add(String(id));
    if(Array.isArray(row.objectIds)&&(row.objectLevel==='region'||row.routingVersion>=6))for(const id of row.objectIds)ids.add(String(id));
   }
   return [...ids];
  }
  const rows=q.role==='product'?(cfg.data?.products||[]):(cfg.data?.requesters||[]);
  return rows.filter(r=>String(r?.owner||r?.requester||'').toLowerCase()===erp).flatMap(r=>Array.isArray(r.metricIds)?r.metricIds.map(id=>String(id)):[]);
 }catch(e){return [];}
}

// refresh-owner-recipients-ui-v1

