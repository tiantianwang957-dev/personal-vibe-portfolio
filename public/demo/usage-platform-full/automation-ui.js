let autoState=null,autoType='bulletin';
function autoError(host,error){const status=host.querySelector('[role=status]');if(status)status.textContent=error.message;else host.textContent=error.message;}
let groupPanelSequence=0;
async function renderPushGroups(message=''){
 const host=$('#routingGroups'),sequence=++groupPanelSequence;
 if(!host)return;host.textContent='正在读取群管理…';
 const response=await api('/api/workflow/automation');if(sequence!==groupPanelSequence)return;
 const editable=canDo('push.groups'),groups=response.data.groups;
 const status=g=>g.verification==='absent'?'机器人不在群':g.verification!=='verified'?'待重新核验':g.selectable?'已核验 · 可选择':'已核验 · 待授权';
 const row=g=>`<article class="managed-group" data-managed-group="${esc(g.id)}"><div><h4>${esc(g.name)}</h4><p>群号 <code>${esc(g.number)}</code></p><small>最近核验：${esc(g.verifiedAt?new Date(g.verifiedAt).toLocaleString('zh-CN',{hour12:false}):'尚未核验')}</small></div><span class="badge ${g.selectable?'good':''}">${status(g)}</span><div class="managed-group-actions">${editable?`<button type="button" class="ghost-btn" data-group-recheck>重新核验</button><button type="button" class="ghost-btn" data-group-delete>移除</button>`:''}</div></article>`;
 host.innerHTML=`<div class="scoped-config-form"><div class="panel-head"><div><h3>群管理</h3><p>填写群号，一次完成入群核验与添加；添加不发送消息。</p></div><button type="button" class="ghost-btn" data-groups-reload>刷新列表</button></div><p class="wf-info">机器人账号：<b>dw.cpsyltsxzs1</b>。请先将机器人拉入目标群。核验成功后，该群可用于手动通报或自动通报安排；整改反馈仍发给个人。</p>${!response.readiness.groupSendEnabled?'<p class="wf-info">群发送总开关当前关闭：可以添加和核验群，实际发送暂不可用。</p>':''}${editable?`<form id="addManagedGroup"><fieldset class="managed-group-form"><label for="newGroupNumber">京ME群号<input class="control" id="newGroupNumber" name="number" inputmode="numeric" pattern="[0-9]{1,40}" maxlength="40" required placeholder="从京ME群资料复制群号" autocomplete="off"></label><label class="managed-group-consent"><input type="checkbox" name="confirmMembers" required>我确认该群成员有权查看我后续选择推送的数据；添加不会发送卡片。</label><button class="primary-btn" type="submit">核验并添加群</button></fieldset></form>`:'<p class="wf-info">你可以查看已添加的群。添加、核验或移除群，需要最高管理员授予“管理推送群”权限。</p>'}<p role="status" aria-live="polite">${esc(message)}</p><div class="managed-group-list">${groups.map(row).join('')||'<div class="empty">尚未添加推送群。输入群号后，系统会自动检查机器人是否在群内。</div>'}</div></div>`;
 let busy=false;
 const finish=async text=>{invalidatePushPreview();await renderPushGroups(text);refreshManualGroups().catch(()=>{});};
 const form=host.querySelector('form');if(form)form.onsubmit=async e=>{
  e.preventDefault();if(busy||!editable||!form.reportValidity())return;
  busy=true;const fields=form.querySelector('fieldset');const number=form.elements.number.value.trim();fields.disabled=true;
  host.querySelector('[role=status]').textContent='正在检查机器人是否在群内，请稍候…';
  try{const r=await api('/api/workflow/automation/groups/register',{method:'POST',body:JSON.stringify({number,confirmMembers:form.elements.confirmMembers.checked,revision:response.revision})});await finish(`已添加「${r.group.name}」。手动推送和自动通报安排中可选择该群；没有发送消息。`);}
  catch(err){const p=host.querySelector('[role=status]');if(p)p.textContent=err.message;}
  finally{busy=false;fields.disabled=false;}
 };
 host.onclick=async e=>{
  const b=e.target.closest('button');if(!b||b.type==='submit'||busy)return;
  if(b.hasAttribute('data-groups-reload')){await renderPushGroups();return;}
  if(!editable)return;const el=b.closest('[data-managed-group]');if(!el)return;
  const g=groups.find(g=>g.id===el.dataset.managedGroup);if(!g)return;
  const remove=b.hasAttribute('data-group-delete');if(!remove&&!b.hasAttribute('data-group-recheck'))return;
  if(remove&&!confirm(`移除「${g.name}」？使用该群的自动安排会同时停用，已经发送的历史记录保留。`))return;
  const grant=!g.sendAuthorized;
  if(!remove&&grant&&!confirm(`核验成功后将「${g.name}」添加为可推送目标。请确认该群成员有权查看你后续选择的数据；本次不发送消息。`))return;
  busy=true;b.disabled=true;
  host.querySelector('[role=status]').textContent=remove?'正在移除…':'正在重新核验，没有发送消息…';
  try{
   const r=await api(`/api/workflow/automation/groups/${g.id}/${remove?'remove':'verify'}`,{method:'POST',body:JSON.stringify({revision:response.revision,...(remove?{confirm:true}:{confirmMembers:grant})})});
   const current=r.data.groups.find(x=>x.id===g.id);
   await finish(remove?'群已移除，关联自动安排已停用；历史发送记录保留。':r.verificationFailed?'查询失败，已清除可选状态并停用关联安排；请稍后重新核验。':current?.verification==='verified'?'入群核验成功，没有发送消息。':'机器人不在该群或不可见，关联安排已停用，请先拉机器人入群。');
  }catch(err){const p=host.querySelector('[role=status]');if(p)p.textContent=err.message;}
  finally{busy=false;b.disabled=false;}
 };
}

// v91：自动推送下有两个并列子 Tab——「自动推送配置」（原工作台）与「下周通晒流水」。
async function renderAutomation(){return autoSubTab==='flow'?renderAutomationFlow():autoSubTab==='reminders'?renderReminderSettings():renderAutomationRefresh();}
let automationRunState={keyword:'',cardType:'',dateFrom:'',dateTo:'',offset:0,limit:20,total:0,sequence:0,cardTypes:[]},automationRunDebounce=null;
async function loadAutomationRecords(){
 const host=$('#automaticRunRecords');if(!host||!canDo('push.records'))return;
 const sequence=++automationRunState.sequence,params=new URLSearchParams({keyword:automationRunState.keyword,cardType:automationRunState.cardType,dateFrom:automationRunState.dateFrom,dateTo:automationRunState.dateTo,offset:automationRunState.offset,limit:automationRunState.limit});
 try{const r=await api('/api/workflow/automation/runs?'+params);if(sequence!==automationRunState.sequence)return;automationRunState.total=r.total||0;automationRunState.cardTypes=r.cardTypes||automationRunState.cardTypes;const labels={sent:'已发送',skipped:'已跳过',attention:'需核查',blocked:'已阻止',preparing:'处理中',sending:'发送中/待核查',retrying:'等待重试',failed:'发送失败',uncertain:'结果待核查'},page=Math.floor(automationRunState.offset/automationRunState.limit)+1,pages=Math.max(1,Math.ceil(automationRunState.total/automationRunState.limit));host.innerHTML=`<div class="panel-head"><h3>自动推送执行记录</h3><button type="button" class="ghost-btn" data-auto-run-refresh>刷新</button></div><p>最近调度检查：${esc(r.readiness?.lastTickAt||'尚无当前绑定记录')}。${esc(r.readiness?.schedulerMessage||'')} 结果不确定时不自动重发。</p><form id="automationRunFilters" class="history-filter-bar"><label>搜索自动执行记录<input class="control" name="keyword" type="search" maxlength="120" value="${esc(automationRunState.keyword)}" placeholder="安排／ERP／卡片／批次号"></label><label>卡片类型<select class="control" name="cardType"><option value="">全部卡片类型</option>${automationRunState.cardTypes.map(t=>`<option value="${esc(t.id)}" ${t.id===automationRunState.cardType?'selected':''}>${esc(t.name)}</option>`).join('')}</select></label><label>开始日期<input class="control" name="dateFrom" type="date" value="${esc(automationRunState.dateFrom)}"></label><label>结束日期<input class="control" name="dateTo" type="date" value="${esc(automationRunState.dateTo)}"></label><button type="submit" class="primary-btn">查询</button><button type="button" class="ghost-btn" data-auto-run-reset>重置</button></form>${r.runs.length?`<p>共 ${automationRunState.total} 条历史命中 · 第 ${page}/${pages} 页。</p><div class="table-wrap"><table><thead><tr><th>安排</th><th>数据周期</th><th>执行时刻</th><th>状态</th><th>接收人 / 结果</th></tr></thead><tbody>${r.runs.map(s=>`<tr><td>${esc(s.scheduleName)}</td><td>${esc(s.periodLabel||s.periodKey||'—')}</td><td>${esc(s.slot||s.at||'—')}</td><td>${esc(labels[s.state]||s.state)} ${esc(s.skipReason||s.error||'')}</td><td>${(s.deliveries||[]).map(d=>`${esc(d.recipient)}：${esc(labels[d.state]||d.state)}`).join('<br>')||'—'}</td></tr>`).join('')}</tbody></table></div><div class="history-pager"><button type="button" class="ghost-btn" data-auto-run-prev ${automationRunState.offset?'':'disabled'}>上一页</button><span>第 ${page}/${pages} 页</span><button type="button" class="ghost-btn" data-auto-run-next ${automationRunState.offset+automationRunState.limit<automationRunState.total?'':'disabled'}>下一页</button></div>`:'<p class="empty">当前条件没有自动推送执行记录</p>'}`;const form=host.querySelector('#automationRunFilters');form.onsubmit=e=>{e.preventDefault();const data=new FormData(form);Object.assign(automationRunState,{keyword:String(data.get('keyword')||'').trim(),cardType:String(data.get('cardType')||''),dateFrom:String(data.get('dateFrom')||''),dateTo:String(data.get('dateTo')||''),offset:0});loadAutomationRecords();};form.elements.keyword.oninput=()=>{clearTimeout(automationRunDebounce);automationRunDebounce=setTimeout(()=>{automationRunState.keyword=form.elements.keyword.value.trim();automationRunState.offset=0;loadAutomationRecords();},350);};host.onclick=e=>{if(e.target.closest('[data-auto-run-refresh]'))loadAutomationRecords();if(e.target.closest('[data-auto-run-reset]')){Object.assign(automationRunState,{keyword:'',cardType:'',dateFrom:'',dateTo:'',offset:0});loadAutomationRecords();}if(e.target.closest('[data-auto-run-prev]')){automationRunState.offset=Math.max(0,automationRunState.offset-automationRunState.limit);loadAutomationRecords();}if(e.target.closest('[data-auto-run-next]')){automationRunState.offset+=automationRunState.limit;loadAutomationRecords();}};}catch(e){if(sequence!==automationRunState.sequence)return;host.innerHTML=`<h3>自动推送执行记录</h3><p class="empty">${esc(e.message)}</p>`;}
}
function renderResultNotifications(batches){
 const host=$('#resultNotificationRecords');if(!host)return;const rows=batches.flatMap(b=>(b.resultNotifications||[]).map(n=>({...n,recipient:b.payload.recipient,objectName:b.payload.objectName})));
 const labels={pending:'待发送',sending:'发送中/待核查',sent:'已发送',uncertain:'结果待核查',blocked_whitelist:'白名单阻止'};
 host.innerHTML=`<h3>审核结果通知记录</h3>${rows.length?`<div class="table-wrap"><table><thead><tr><th>对象 / 填写人</th><th>结果接收人</th><th>状态</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r.objectName)} / ${esc(r.recipient)}</td><td>${esc(r.to)}</td><td>${esc(labels[r.state]||r.state)}</td></tr>`).join('')}</tbody></table></div>`:'<p>暂无审核结果通知</p>'}`;
}
(function installAutomationPanels(){
 const groups=document.createElement('article');groups.id='routingGroups';groups.className='panel';groups.dataset.pushPanel='groups';groups.hidden=true;$('#view-push').append(groups);
 const panel=document.createElement('article');panel.id='automaticPushPanel';panel.className='panel';panel.dataset.pushPanel='automatic';panel.hidden=true;$('#view-push').append(panel);
 const runs=document.createElement('div');runs.id='automaticRunRecords';$('.history-panel').append(runs);const results=document.createElement('div');results.id='resultNotificationRecords';$('.history-panel').append(results);
})();

async function refreshManualGroups(){
 const select=$('#pushGroup');if(!select||!canDo('push.manual'))return;
 if(typeof rememberManualGroupDraft==='function')rememberManualGroupDraft();
 const type=$('#pushCardType')?.value,r=await api('/api/workflow/automation');
 select.innerHTML='<option value="">请选择核验成功的群聊</option>'+r.data.groups.filter(g=>g.selectable).map(g=>`<option value="${esc(g.id)}" data-number="${esc(g.number)}">${esc(g.name)} / ${esc(g.number)} · ${g.verification==='verified'?'已核验':'未核验'}</option>`).join('');
 if(['bulletin','ranking_bulletin'].includes(type)&&typeof syncRankingGroups==='function')syncRankingGroups();
 invalidatePushPreview();
}
(function installManualGroups(){
 const kind=$('#pushDestinationKind');if(!kind)return;
 function update(){
  const group=kind.value==='group';$('#pushGroupLabel').hidden=!group;
  $('#pushGroup').required=group;$('#pushRecipient').required=!group;$('#pushRecipient').closest('label').hidden=group;
  if(group&&$('#pushCardType').value==='feedback')$('#pushCardType').value='bulletin';
  syncPushCardMode();
  // Never retain a group destination when switching back to a feedback card.
  invalidatePushPreview();
 }
 kind.addEventListener('change',()=>{update();if(kind.value==='group')refreshManualGroups().catch(e=>{$('#pushMessage').textContent=e.message;});});
 $('#pushCardType').addEventListener('change',()=>{syncPushCardMode();update();if(kind.value==='group')refreshManualGroups().catch(e=>{$('#pushMessage').textContent=e.message;});});
 $('#reloadPushGroups').onclick=()=>refreshManualGroups().catch(e=>{$('#pushMessage').textContent=e.message;});
})();

// refresh-schedule-ui-v1
