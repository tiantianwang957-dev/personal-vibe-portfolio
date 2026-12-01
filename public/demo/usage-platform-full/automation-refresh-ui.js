/* Each card owns its draft. Saving only updates that schedule, never enables it. */
let automationRefreshSequence=0,autoEditor=null,autoOwnerRefresh=null,autoActiveOwnerSelect=null;
// v91：自动推送下分两个并列子 Tab ——「自动推送配置」与「下周通晒流水」（流水原在整改追踪页，现迁移到这里）。
let autoSubTab='config',linkageSubTab='reminder',autoFlow={data:null,offset:0,limit:10,sequence:0,filters:{state:'',metricId:'',periodKey:'',mode:'',scheduleId:''}};
const RECTIFY_FOLLOWUP_CARD='rectify_followup';
// v3.5.97（执行手册 §2.1／步骤3）：每日使用与整改通晒。只在管理员会话里出现（服务端按会话过滤卡型），
// 预览、手动推送与自动安排都调用服务端同一个公共生成器，前端不拼卡片内容。
const DAILY_BROADCAST_CARD='daily_usage_rectify_broadcast';
const DAILY_ROLE_OPTIONS=[['region','战区长'],['product','产品负责人'],['business','业务指标负责人']];
function autoDailyRoleLabels(ids){const list=Array.isArray(ids)?ids:[];return list.map(id=>(DAILY_ROLE_OPTIONS.find(row=>row[0]===id)||[id,id])[1]).join('、')||'未选择角色';}
const autoLevels={region:['战区','regions'],supervisor:['督导','supervisors'],store:['门店','stores']};
function autoSubTabHtml(active){
 return `<div class="seg auto-subtabs" id="autoSubTabs"><button type="button" data-auto-subtab="config" class="${active==='config'?'active':''}">自动推送配置</button><button type="button" data-auto-subtab="reminders" class="${active==='reminders'?'active':''}">整改联动规则</button><button type="button" data-auto-subtab="flow" class="${active==='flow'?'active':''}">推送流水</button></div>`;
}
async function renderReminderSettings(){
 const host=$('#automaticPushPanel');
 host.innerHTML=`${autoSubTabHtml('reminders')}<div class="scoped-config-form"><div class="empty">正在读取统一规则…</div></div>`;
 try{
  const [state,people,automation]=await Promise.all([api('/api/workflow/ui-settings/reminders'),api('/api/workflow/config/people?kind=person'),api('/api/workflow/automation')]);
  const rolePeople={region:[...new Set((people.data.reviewers||[]).flatMap(x=>[x.recipient,...(x.recipients||[])]).filter(Boolean))],product:[...new Set((people.data.products||[]).map(x=>x.owner).filter(Boolean))],business:[...new Set((people.data.requesters||[]).map(x=>x.requester).filter(Boolean))]};
  const excluded=state.data.followupExcludedByRole||{region:[],product:[],business:[]};
  const daily=(automation.data?.schedules||[]).find(item=>item.cardType===DAILY_BROADCAST_CARD);
  const tabs=`<div class="linkage-subtabs">${[['reminder','未填写提醒'],['followup','整改追踪'],['daily','每日使用与整改通晒']].map(([id,label])=>`<button type="button" data-linkage-tab="${id}" class="${linkageSubTab===id?'active':''}">${label}</button>`).join('')}</div>`;
  const reminder=`<article class="linkage-card"><header><div><span class="linkage-kicker">提醒原接收人</span><h3>未填写提醒</h3></div><span class="badge">不新增任务</span></header><p class="refresh-note">从京ME明确成功送达开始计时，只提醒仍未提交的必填指标；重复间隔为 0 时仅提醒一次。</p><form id="rectifyReminderSettings"><label>提醒文案<textarea class="control" name="message" rows="4" maxlength="300" required>${esc(state.data.message)}</textarea></label><div class="admin-form-grid"><label>首次提醒（送达后小时）<input class="control" name="firstAfterHours" type="number" min="1" max="720" value="${state.data.firstAfterHours}" required></label><label>重复提醒间隔（小时）<input class="control" name="repeatHours" type="number" min="0" max="720" value="${state.data.repeatHours}" required></label><label>最多提醒次数<input class="control" name="maxReminders" type="number" min="1" max="30" value="${state.data.maxReminders||1}" required></label></div><div class="auto-actions"><button class="primary-btn" type="submit">保存提醒设置</button><button class="ghost-btn" type="button" data-reminder-preview>预览京ME卡片</button></div><p role="status"></p></form><div data-reminder-preview-host></div></article>`;
  const selectors=DAILY_ROLE_OPTIONS.map(([id,label])=>`<section class="role-close-card"><header><b>${label}</b><span>${(excluded[id]||[]).length} 人已关闭</span></header><input class="control" data-role-search="${id}" placeholder="搜索 ERP"><div class="role-close-list" data-role-list="${id}">${rolePeople[id].map(erp=>`<label><input type="checkbox" name="exclude-${id}" value="${esc(erp)}" ${(excluded[id]||[]).includes(erp)?'checked':''}><span>${esc(erp)}</span></label>`).join('')||'<small>当前角色暂无已配置人员</small>'}</div><button type="button" class="text-btn" data-clear-role="${id}">清空本角色关闭项</button></section>`).join('');
  const followup=`<article class="linkage-card"><header><div><span class="linkage-kicker">真实数据到齐后触发</span><h3>整改追踪</h3></div><label class="switch-line"><input form="followupSettings" type="checkbox" name="followupEnabled" ${state.data.followupEnabled!==false?'checked':''}>启用</label></header><p class="refresh-note">审核通过或免审、且未到预计完成日期的方案进入追踪；默认覆盖全部已配置人员，下面只选择需要关闭的少数人。</p><form id="followupSettings"><fieldset class="auto-options"><legend>接收角色</legend><div class="permission-checks">${DAILY_ROLE_OPTIONS.map(([id,label])=>`<label><input type="checkbox" name="followupRoles" value="${id}" ${(state.data.followupRoles||[]).includes(id)?'checked':''}>${label}</label>`).join('')}</div></fieldset><h4>按角色关闭少数人员</h4><div class="role-close-grid">${selectors}</div><div class="auto-actions"><button class="primary-btn" type="submit">保存整改追踪设置</button></div><p role="status"></p></form></article>`;
  const dailyView=`<article class="linkage-card"><header><div><span class="linkage-kicker">复用使用监控实时数据</span><h3>每日使用与整改通晒</h3></div><span class="badge ${daily?.enabled?'good':''}">${daily?.enabled?'已启用':'未启用'}</span></header><p class="refresh-note">只汇总现有使用监控和整改任务，不新建整改任务；卡片模块仅展示，不设置跳转。</p>${daily?`<div class="daily-config-summary"><div><small>频次</small><b>${daily.frequency==='workdays'?'工作日':daily.frequency==='weekly'?'每周':'每天'} ${esc(daily.time)}</b></div><div><small>角色</small><b>${esc(autoDailyRoleLabels(daily.roles))}</b></div><div><small>接收目标</small><b>${(daily.recipients||[]).length} 人 · ${(daily.groupIds||[]).length+(daily.groupNumbers||[]).length} 群</b></div><div><small>展示模块</small><b>${(daily.modules||[]).length||6} 项</b></div></div>`:'<div class="empty compact">尚未配置每日通晒。</div>'}<div class="auto-actions"><button type="button" class="primary-btn" data-config-daily>${daily?'编辑配置':'立即配置'}</button></div></article>`;
  host.innerHTML=`${autoSubTabHtml('reminders')}<div class="scoped-config-form"><article class="linkage-intro"><div><span class="linkage-kicker">全平台统一一套规则</span><h3>整改联动规则</h3><p>反馈卡负责新方案填写；追踪卡负责未到期方案的数据变化；提醒与通晒都沿用原任务，不重复计数。</p></div></article>${tabs}<div class="linkage-body">${linkageSubTab==='reminder'?reminder:linkageSubTab==='followup'?followup:dailyView}</div></div>`;
  const form=host.querySelector('#rectifyReminderSettings');
  if(form)form.onsubmit=async e=>{e.preventDefault();const f=new FormData(form),button=e.submitter;button.disabled=true;try{const result=await api('/api/workflow/ui-settings/reminders',{method:'PUT',body:JSON.stringify({revision:state.revision,data:{message:f.get('message'),firstAfterHours:Number(f.get('firstAfterHours')),repeatHours:Number(f.get('repeatHours')),maxReminders:Number(f.get('maxReminders'))}})});state.revision=result.revision;form.querySelector('[role=status]').textContent='已保存，后续提醒按新设置执行。';}catch(error){form.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}};
  const follow=host.querySelector('#followupSettings');
  if(follow)follow.onsubmit=async e=>{e.preventDefault();const f=new FormData(follow),button=e.submitter;button.disabled=true;const byRole=Object.fromEntries(DAILY_ROLE_OPTIONS.map(([id])=>[id,f.getAll(`exclude-${id}`)]));try{const result=await api('/api/workflow/ui-settings/reminders',{method:'PUT',body:JSON.stringify({revision:state.revision,data:{followupEnabled:f.has('followupEnabled'),followupRoles:f.getAll('followupRoles'),followupExcludedByRole:byRole}})});state.revision=result.revision;follow.querySelector('[role=status]').textContent='已保存，后续数据到齐后按新范围追踪。';}catch(error){follow.querySelector('[role=status]').textContent=error.message;}finally{button.disabled=false;}};
  host.querySelectorAll('[data-role-search]').forEach(input=>input.oninput=()=>{const q=input.value.trim().toLowerCase();host.querySelectorAll(`[data-role-list="${input.dataset.roleSearch}"] label`).forEach(label=>label.hidden=q&&!label.textContent.toLowerCase().includes(q));});
  host.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.autoSubtab){autoSubTab=b.dataset.autoSubtab;if(autoSubTab==='config')renderAutomationRefresh();else if(autoSubTab==='flow')renderAutomationFlow();else renderReminderSettings();return;}if(b.hasAttribute('data-open-auto-config')){autoSubTab='config';renderAutomationRefresh();return;}if(b.hasAttribute('data-reminder-preview')){b.disabled=true;const previewHost=host.querySelector('[data-reminder-preview-host]');previewHost.textContent='正在生成卡片预览…';try{const result=await api('/api/workflow/ui-settings/reminders/preview');previewHost.innerHTML=`<p class="refresh-note">${esc(result.note)}</p>${automaticPreviewHtml({card:result.card})}`;}catch(error){previewHost.textContent=error.message;}finally{b.disabled=false;}}};
  host.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.linkageTab){linkageSubTab=b.dataset.linkageTab;renderReminderSettings();}else if(b.dataset.clearRole){host.querySelectorAll(`input[name="exclude-${b.dataset.clearRole}"]`).forEach(x=>x.checked=false);}else if(b.hasAttribute('data-config-daily')){autoState=automation;autoState.groups=automation.data?.groups||[];autoState.recipients=[];openDailyBroadcastEditor(daily);}});
 }catch(error){host.querySelector('.scoped-config-form').innerHTML=`<div class="empty">${esc(error.message)}</div>`;}
}
function autoWeekdayLabel(value){return ['周日','周一','周二','周三','周四','周五','周六'][Number(value)]||'—'}
function autoModeLabel(mode){return mode==='real'?'真实发送':mode==='mock'?'测试生成':mode==='blocked'?'已阻止（未发送）':String(mode||'—')}
function autoFlowStateLabel(state){return ({sent:'已发送',attention:'需核查',skipped:'已跳过',blocked:'已阻止',deduped:'幂等跳过',uncertain:'结果不确定'})[state]||state||'—'}
function autoCardStateLabel(state){return ({sent:'已发送',deduped:'幂等跳过',skipped:'已跳过',uncertain:'结果不确定（不自动重发）'})[state]||state||'—'}
// 指标级任务的可选指标：只列当前启用、能取到口径的指标（执行时无下一期数据／无方案会跳过并写明原因）。
function autoRectifyMetrics(){const metrics=autoCatalog('week')?.metrics||autoCatalog('month')?.metrics||[];return metrics.filter(m=>m&&m.enabled!==false);}
function autoMetricName(id){const found=autoRectifyMetrics().find(m=>String(m.id)===String(id));return found?.name||String(id);}
function autoDisposeOwnerSelect(){autoActiveOwnerSelect?.dispose?.();autoActiveOwnerSelect=null;}
function clearAutomationEditor(){autoDisposeOwnerSelect();autoEditor=null;autoState=null;++automationRefreshSequence;const host=document.getElementById('automaticPushPanel');if(host)host.innerHTML='';const dialog=document.getElementById('autoPreviewDialog');if(dialog){dialog.close();dialog.querySelector('[data-auto-dialog-body]').replaceChildren();}}
function autoCatalog(type='month'){return autoState?.latestByPeriod?.[type]?.catalog||null;}
function autoLatestRows(level){return autoState?.people?.[autoLevels[level]?.[1]]||[];}
function automationCanLeave(){if(!autoEditor)return true;if(autoEditor.busy)return false;if(autoEditor.dirty&&!confirm('放弃这张卡片尚未保存的修改？'))return false;autoEditor=null;return true;}
window.addEventListener('beforeunload',e=>{if(autoEditor?.dirty||autoEditor?.busy){e.preventDefault();e.returnValue='';}});
async function renderAutomationRefresh(message=''){
 if(!automationCanLeave())return;
 autoDisposeOwnerSelect();
 const host=$('#automaticPushPanel'),seq=++automationRefreshSequence;
 host.innerHTML='<div class="empty" role="status">正在读取自动推送安排…</div>';
 try{
  // 先显示安排和调度状态，不再让两份完整周期数据阻塞整个页面。
  const state=await api('/api/workflow/automation');
  if(seq!==automationRefreshSequence||!canDo('push.schedule'))return;
  autoState={...state,people:{reviewers:[],products:[],requesters:[],regions:[],supervisors:[],stores:[]},peopleReady:false,latestReady:false,latest:null,latestByPeriod:{month:null,week:null}};
  drawAutomationRefresh(message||'安排已显示，人员配置和周／月数据正在后台补齐…');
  // kind=person 必须带：编辑对象时需要 regions/supervisors/stores。
  // v3.5.83：个人接收人候选池（战区负责人 ∪ 产品负责人 ∪ 业务指标负责人 ∪ 普通管理员 ∪ 最高权限负责人）
  // 与人员配置、周／月数据一起并行读取——编辑数据通报／排名通报时不再需要额外请求。
  // 编辑弹窗已打开时，只更新内存数据，不重绘页面；否则会把挂到 body 的负责人弹窗与表单拆散，
  // 表现为“选择人员弹窗留在下面、页面卡住”。关闭编辑器后再由用户刷新或下一次进入统一重绘。
  const update=()=>{if(seq===automationRefreshSequence&&canDo('push.schedule')&&!autoEditor)drawAutomationRefresh(message||'');};
  // 四类数据独立到达、独立渲染；慢接口或单个失败不能让整个自动推送 Tab 一直转圈。
  const peopleTask=api('/api/workflow/config/people?kind=person').then(people=>{if(seq!==automationRefreshSequence)return;autoState.people={...people.data,regions:people.regions||[],supervisors:people.supervisors||[],stores:people.stores||[]};autoState.peopleReady=true;update();});
  const recipientTask=api('/api/workflow/automation/recipient-candidates').then(value=>{if(seq!==automationRefreshSequence)return;autoState.recipients=value;update();}).catch(()=>{});
  const latestTask=(type)=>api(`/api/workflow/automation/latest-data?periodType=${type}`).then(value=>{if(seq!==automationRefreshSequence)return;autoState.latestByPeriod[type]=value;if(type==='month')autoState.latest=value;autoState.latestReady=Boolean(autoState.latestByPeriod.month||autoState.latestByPeriod.week);update();});
  await Promise.allSettled([peopleTask,recipientTask,latestTask('month'),latestTask('week')]);
 }catch(err){if(seq===automationRefreshSequence)host.textContent=err.message;}
}
function autoNameList(names,empty){
 const values=[...new Set(names.filter(Boolean))];if(!values.length)return `<span class="auto-muted">${esc(empty)}</span>`;
 const first=values.slice(0,2).map(esc).join('、');
 return values.length>2?`<details class="auto-name-list"><summary>${first}<span class="auto-more"> 等 ${values.length} 项 · 展开</span></summary><div>${values.map(esc).join('、')}</div></details>`:first;
}
function automationMetricSummary(s){
 if(!autoState?.latestReady)return '<span class="auto-muted">指标摘要后台读取中…</span>';
 const catalog=autoCatalog(s.periodType||'month');
 if(s.cardType==='product_feedback'){const ids=new Set((autoState.people.products||[]).filter(p=>s.recipients.includes(p.owner)).flatMap(p=>p.metricIds||[]));return autoNameList([...ids].map(id=>catalog?.metrics?.find(m=>m.id===id)?.name||id),'关联指标待配置');}
 if(s.cardType==='business_feedback'){const ids=new Set((autoState.people.requesters||[]).filter(r=>s.recipients.includes(r.requester)).flatMap(r=>r.metricIds||[]));return autoNameList([...ids].map(id=>catalog?.metrics?.find(m=>m.id===id)?.name||id),'关联指标待配置');}
 const metrics=(catalog?.metrics||[]).filter(m=>m.enabled!==false&&(!m.level||m.level.includes(autoLevels[s.objectLevel]?.[0])));
 if(s.cardType==='bulletin'&&s.metricIds.length)return autoNameList(s.metricIds.map(id=>catalog?.metrics?.find(m=>m.id===id)?.name||`${id}（待核对）`),'未选择');
 const note=s.cardType==='feedback'?'全国同层级前三表扬 / 后三整改':s.cardType==='ranking_bulletin'?'每项指标的前三 / 后三':'自动选取适用指标';
 return `<span class="auto-selection-note">${note}</span>${metrics.length?autoNameList(metrics.map(m=>m.name),''): '<span class="auto-muted">该口径暂无成功数据，发送将被阻止</span>'}`;
}
// v90 + v3.5.53（步骤 11）：指标整改卡（产品版／业务版）的接收人＝负责人多选，与手动推送共用
// public/owner-multiselect.js 的同一种下拉框（可搜索、多选、默认收起；每一项显示 ERP、关联指标数、
// 审核人或免审；已选负责人用轻量标签展示）。产品卡取人员配置 products[].owner，业务卡取
// requesters[].requester；只列该口径下至少关联一个适用指标的负责人。
function autoIndicatorOwners(type, periodType) {
 if (!['product_feedback', 'business_feedback'].includes(type)) return null;
 return typeof indicatorOwnerRowsFor === 'function' ? indicatorOwnerRowsFor(type, periodType) : [];
}
function autoIndicatorOwnerChecks(type, periodType, selected) {
 const rows = autoIndicatorOwners(type, periodType);
 if (rows === null) return '';
 // 选项文案沿用 card-modes-ui.js 的 indicatorOwnerLabel，保证手动与自动两个入口口径完全一致。
 return OwnerMultiSelect.markup({ id: 'autoIndicatorOwners', rows, labelOf: typeof indicatorOwnerLabel === 'function' ? indicatorOwnerLabel : undefined, selected: selected instanceof Set ? selected : new Set(selected || []), placeholder: '请选择负责人', note: '默认收起，点击展开；搜索只在已经读到的名单里过滤，不会重新请求后端。' });
}
const autoIndicatorOwnerHidden = set => [...set].map(erp => `<input type="checkbox" name="recipients" value="${esc(erp)}" checked hidden>`).join('');

/* ── v3.5.83（手册 §六）：数据通报卡／排名通报卡的个人接收人 ─────────────────────────────
   候选池来自一次 `recipient-candidates` 请求（五类来源按 ERP 去重，不含督导与门店人员）；
   复用 3.5.81 的负责人弹窗组件（可搜索、多选、取消／确认、标签可删、零额外请求）；
   另外提供手动输入任意合法 ERP（不以「是否在人员配置里」为条件）。 */
// 与后端 src/push-automation.js 的 ERP_PATTERN／分隔符规则**完全一致**（前后端同一套格式校验与去重）。
const AUTO_ERP_PATTERN=/^[A-Za-z0-9._-]{2,64}$/;
const AUTO_MAX_RECIPIENTS=20;
function autoParseRecipientErps(text){
 const parts=String(text??'').split(/[\s,，;；]+/);
 const values=[],invalid=[];
 for(const item of parts){
  const value=String(item??'').trim().toLowerCase();
  if(!value)continue;
  if(!AUTO_ERP_PATTERN.test(value)){if(!invalid.includes(value))invalid.push(value);continue;}
  if(!values.includes(value))values.push(value);
 }
 return {values,invalid,overflow:values.length>AUTO_MAX_RECIPIENTS};
}
function autoCandidateRows(){return (autoState?.recipients?.candidates||[]).map(row=>({erp:String(row.erp||'').toLowerCase(),roles:(row.roles||[]).slice()}));}
function autoCandidateLabel(entry){return `${esc(entry.erp)} · ${esc((entry.roles||[]).join('／')||'—')}`;}
// 目录外的历史／手输 ERP 以「手动添加」标签回显，不静默丢失。
function autoPersonalRecipientRows(selected){
 const rows=autoCandidateRows(),known=new Set(rows.map(row=>row.erp));
 const extra=[...new Set((selected||[]).map(erp=>String(erp||'').toLowerCase()).filter(Boolean))].filter(erp=>!known.has(erp)).map(erp=>({erp,roles:['手动添加']}));
 return [...extra,...rows];
}
function autoPersonalRecipientsFieldset(s){
 const selected=new Set((s.recipients||[]).map(erp=>String(erp||'').toLowerCase()));
 const rows=autoPersonalRecipientRows(s.recipients);
 return `<fieldset class="auto-options"><legend>个人接收人</legend><div data-auto-recipients>${OwnerMultiSelect.markup({id:'autoPersonalRecipients',rows,selected,labelOf:autoCandidateLabel,placeholder:'请选择负责人，或直接在下方追加 ERP',note:'可选：战区负责人／产品负责人／业务指标负责人／普通管理员／最高权限负责人（不含督导与门店人员）。搜索只在已读到的名单里过滤，不会重新请求后端。'})}</div><label class="auto-manual-erp"><span>追加接收人 ERP</span><input class="control" data-auto-manual-erp placeholder="支持逗号、空格、分号或换行分隔" autocomplete="off"></label><small>追加的 ERP 不必出现在人员配置里，保存后按填写值正式推送；已配置人员与追加 ERP 会合并去重后一起保存。</small><div data-auto-recipient-values hidden></div></fieldset>`;
}
function autoMountPersonalRecipients(form,s,onChange){
 const host=form.querySelector('[data-auto-recipients]'),manual=form.querySelector('[data-auto-manual-erp]'),values=form.querySelector('[data-auto-recipient-values]');
 const set=new Set((s.recipients||[]).map(erp=>String(erp||'').toLowerCase()));
 const syncValues=()=>{if(values)values.innerHTML=[...set].map(erp=>`<input type="checkbox" name="recipients" value="${esc(erp)}" checked hidden>`).join('');};
 const view=host?OwnerMultiSelect.mount(host.querySelector('[data-owner-select]'),{selected:set,onChange:()=>{syncValues();onChange();}}):null;
 syncValues();
 return {
  view,
  // 保存前把「勾选 + 手输」合并成一个 recipients 数组；非法项逐个指名回报，不静默丢弃。
  merged(){
   const parsed=autoParseRecipientErps(manual?.value||'');
   if(parsed.invalid.length)return {error:`接收人 ERP 无效：${parsed.invalid.join('、')}（只允许字母、数字、点、下划线与短横线，长度 2–64）`};
   const merged=[...new Set([...set,...parsed.values])];
   if(merged.length>AUTO_MAX_RECIPIENTS)return {error:`单条安排最多 ${AUTO_MAX_RECIPIENTS} 位接收人，当前 ${merged.length} 位`};
   return {values:merged};
  },
 };
}
// v3.5.83：把这三个入口暴露出来，便于自动化测试直接挂载同一份实现（与 owner-multiselect.js 同一约定）。
globalThis.AutoRecipients={pattern:AUTO_ERP_PATTERN,max:AUTO_MAX_RECIPIENTS,parse:autoParseRecipientErps,candidates:autoCandidateRows,label:autoCandidateLabel,rows:autoPersonalRecipientRows,fieldset:autoPersonalRecipientsFieldset,mount:autoMountPersonalRecipients};
function autoIndicatorOwnerFieldset(type, periodType, selected) {
 const set = selected instanceof Set ? selected : new Set(selected || []);
 return `<div data-auto-owner-host>${autoIndicatorOwnerChecks(type, periodType, set)}</div><div data-auto-owner-values>${autoIndicatorOwnerHidden(set)}</div>`;
}
// 自动推送侧的负责人下拉框：只有切换数据口径或点「刷新」才重算名单（失效的勾选剔除，其余保留）；
// 勾选结果写回表单里 name=recipients 的隐藏项，保存接口与后端校验完全不变。
function autoIndicatorOwnerMount(form, type, periodType, selected, onChange = () => {}) {
 const host = form.querySelector('[data-auto-owner-host]');
 if (!host) return null;
 const set = selected instanceof Set ? selected : new Set(selected || []);
 const currentPeriod = () => form.elements.periodType?.value || periodType;
 const syncValues = () => { const box = form.querySelector('[data-auto-owner-values]'); if (box) box.innerHTML = autoIndicatorOwnerHidden(set); };
 const draw = () => { host.innerHTML = autoIndicatorOwnerChecks(type, currentPeriod(), set); bind(); syncValues(); };
 const bind = () => OwnerMultiSelect.mount(host.querySelector('[data-owner-select]'), { selected: set, onChange: () => { syncValues(); onChange(); }, onRefresh: () => reload(true) });
 // 请求合并 + 顺序保护：并发刷新共用同一次读取，旧响应不会覆盖新的名单与已选。
 const reload = async (fromServer = false) => {
  if (fromServer) {
   if (!autoOwnerRefresh) autoOwnerRefresh = api('/api/workflow/config/people?kind=person');
   const pending = autoOwnerRefresh;
   try { const people = await pending; if (canDo('push.schedule') && autoState) autoState.people = { ...autoState.people, ...people.data }; }
   catch (error) { /* 读取失败保留现有名单，不移除已选负责人 */ }
   finally { if (autoOwnerRefresh === pending) autoOwnerRefresh = null; }
  }
  const rows = autoIndicatorOwners(type, currentPeriod()) || [];
  for (const erp of [...set]) if (!rows.some(entry => entry.erp === erp)) set.delete(erp);
  draw();
 };
 bind(); syncValues();
 return { set, reload, draw, syncValues };
}
// 指标级「整改跟进自动通晒」卡片：只有任务名称、指标、星期／时刻、运行模式与启用状态；
// 不显示接收人、群聊、对象与审核人输入，也没有方案级「下周通晒」开关。
function autoRectifyTile(s){
 const editable=canDo('push.schedule');
 const metricIds=Array.isArray(s.metricIds)?s.metricIds:[];
 const metrics=s.metricSelection==='all'?'全部有效整改方案':metricIds.length?autoNameList(metricIds.map(autoMetricName),'未选择'):'<span class="auto-muted">未选择指标</span>';
 const mode=s.sendMode==='mock'?'<span class="badge">测试生成</span>':'<span class="badge good">真实发送</span>';
 return `<article class="refresh-tile auto-tile auto-compact" data-schedule-id="${esc(s.id)}"><header><h4>${esc(s.name)}</h4><span class="badge ${s.enabled?'good':''}">${s.enabled?'已启用':'已停用'}</span></header><p class="auto-schedule-line"><b>${s.frequency==='daily'?'每天':esc(autoWeekdayLabel(s.weekday))} ${esc(s.time)}</b><span>北京时间 · ${s.frequency==='daily'?'每日':'每周'}检查 · 目标周期取最新已生效数据</span>${mode}</p><dl class="auto-summary"><div><dt>通晒指标</dt><dd>${metrics}${s.metricSelection==='all'?'':`（共 ${metricIds.length} 项）`}</dd></div><div><dt>卡片类型</dt><dd>A 战区整改跟进卡 · B 负责人整改跟进卡 · C 管理员指标整改跟进卡</dd></div><div><dt>接收人</dt><dd>按人员配置／权限配置实时解析，不接受手填；名单里没有负责人时对应卡片跳过并写明原因</dd></div></dl><footer><small>到期按任务执行；单个接收人失败或结果不确定都不影响其他人，也不会自动重发</small><div class="auto-actions"><button type="button" class="ghost-btn" data-auto-preview>预览</button>${editable?`<button type="button" class="ghost-btn" data-auto-edit ${autoState?.latestReady?'':'disabled'}>编辑</button><button type="button" class="ghost-btn" data-auto-enable>${s.enabled?'停用':'启用'}</button><button type="button" class="ghost-btn" data-auto-remove>删除</button>`:''}</div></footer></article>`;
}
// 「每日使用与整改通晒」卡片：每天定时、按角色分页、接收人可个人可群聊；
// 卡片内容由服务端在预览／发送时**实时**生成，这里只列配置与状态。
function autoDailyTile(s){
 const editable=canDo('push.schedule');
 const roles=autoDailyRoleLabels(s.roles);
 const targets=[...(s.recipients||[]).map(erp=>esc(erp)),...s.groupIds.map(id=>{const g=autoState.data.groups.find(x=>x.id===id);return g?`${g.name}（${g.number}）`:`${id}（群聊待核对）`;})];
 const mode=s.sendMode==='mock'?'<span class="badge">测试生成</span>':'<span class="badge good">真实发送</span>';
 return `<article class="refresh-tile auto-tile auto-compact" data-schedule-id="${esc(s.id)}"><header><h4>${esc(s.name)}</h4><span class="badge ${s.enabled?'good':''}">${s.enabled?'已启用':'已停用'}</span></header><p class="auto-schedule-line"><b>每天 ${esc(s.time)}</b><span>北京时间 · 按角色分页 · 执行时重新读取实时使用监控与整改数据</span>${mode}</p><dl class="auto-summary"><div><dt>角色分页</dt><dd>${esc(roles)}（共 ${(s.roles||[]).length} 页）</dd></div><div><dt>接收人</dt><dd>${autoNameList(targets,'未配置 · 不可发送')}</dd></div><div><dt>可见范围</dt><dd>仅最高权限负责人与管理员可用；产品／业务负责人、战区长与普通用户看不到此卡型</dd></div></dl><footer><small>手动推送与自动安排共用同一张实时卡片；同一发送日只发一次</small><div class="auto-actions"><button type="button" class="ghost-btn" data-auto-preview>预览</button>${editable?`<button type="button" class="ghost-btn" data-auto-daily-send>手动推送…</button><button type="button" class="ghost-btn" data-auto-edit>编辑</button><button type="button" class="ghost-btn" data-auto-enable>${s.enabled?'停用':'启用'}</button><button type="button" class="ghost-btn" data-auto-remove>删除</button>`:''}</div></footer></article>`;
}
function automationTile(s){
 if(s.cardType===RECTIFY_FOLLOWUP_CARD)return autoRectifyTile(s);
 if(s.cardType===DAILY_BROADCAST_CARD)return autoDailyTile(s);
 const object=autoLatestRows(s.objectLevel,s.periodType||'month').find(x=>x.id===s.objectId),label=s.cardType==='product_feedback'?'产品负责指标 · 全国战区':s.cardType==='business_feedback'?'业务负责指标 · 全国战区':s.cardType==='ranking_bulletin'?'全国同层级排名':object?.name||`${s.objectId||'未选择对象'}（待核对）`;
 const groups=s.groupIds.map(id=>{const g=autoState.data.groups.find(x=>x.id===id);return g?`${g.name}（${g.number}）${g.selectable?'':' · 待核验'}`:`${id}（群聊待核对）`;});
 const people=[...automaticPeopleFor(s),...(s.groupIds.length?['所选群聊内成员']:[])];
 const reviewers=s.cardType==='product_feedback'?s.recipients.map(erp=>autoState.people.products?.find(x=>x.owner===erp)?.reviewer||'产品审核人待配置'):s.cardType==='business_feedback'?s.recipients.map(erp=>autoState.people.requesters?.find(x=>x.requester===erp)?.reviewer||'免审（未配置业务审核人）'):s.cardType==='feedback'?(Array.isArray(autoState.people.requesters)?autoState.people.requesters.map(r=>r.requester+'（按关联指标）'):s.recipients.map(erp=>autoState.people.reviewers?.find(x=>x.recipient===erp)?.requester||'审核人待配置')):[];
 const weekday=s.frequency==='daily'?'每天':s.frequency==='monthly'?`每月${s.monthday||1}日`:['周日','周一','周二','周三','周四','周五','周六'][s.weekday];
 return `<article class="refresh-tile auto-tile auto-compact" data-schedule-id="${esc(s.id)}"><header>${canDo('push.schedule')?`<label class="auto-select"><input type="checkbox" data-auto-select value="${esc(s.id)}"><span>选择</span></label>`:''}<h4>${esc(s.name)}</h4><span class="badge ${s.enabled?'good':''}">${s.enabled?'已启用':'已停用'}</span></header><p class="auto-schedule-line"><b>${esc(weekday)} ${esc(s.time)}</b><span>北京时间 · ${esc(({week:'周度',month:'月度'})[s.periodType||'month'])} · ${esc(autoLevels[s.objectLevel]?.[0])} / ${esc(label)}</span></p><dl class="auto-summary"><div><dt>群聊</dt><dd>${autoNameList(groups,s.cardType==='feedback'?'不发群 · 整改仅私聊':'不发群')}</dd></div><div><dt>推送指标</dt><dd>${automationMetricSummary(s)}</dd></div><div><dt>接收人</dt><dd>${autoNameList(people,'未配置 · 不可发送')}</dd></div>${reviewers.length?`<div><dt>审核通知</dt><dd>${autoNameList(reviewers,'待配置')}</dd></div>`:''}</dl><footer><small>${s.dataPolicy==='latest'?'最新生效数据':'旧安排 · 请编辑核对'}</small><div class="auto-actions"><button type="button" class="ghost-btn" data-auto-preview>预览</button>${canDo('push.schedule')?`<button type="button" class="ghost-btn" data-auto-edit ${autoState?.latestReady&&autoState?.peopleReady?'':'disabled'}>编辑</button><button type="button" class="ghost-btn" data-auto-enable>${s.enabled?'停用':'启用'}</button><button type="button" class="ghost-btn" data-auto-remove>删除</button>`:''}</div></footer></article>`;
}
function drawAutomationRefresh(message=''){
 autoDisposeOwnerSelect();
 const r=autoState,host=$('#automaticPushPanel'),editable=canDo('push.schedule'),ready=r.peopleReady&&r.latestReady;
 // 审核结果是事件通知，不是可配置的定时安排。保留后端发送能力，但不再占用一个自动推送卡型 Tab。
 const visibleCardTypes=(r.cardTypes||[]).filter(type=>!['approved_result',RECTIFY_FOLLOWUP_CARD,DAILY_BROADCAST_CARD].includes(type.id));
 if(!visibleCardTypes.some(type=>type.id===autoType))autoType=visibleCardTypes[0]?.id||'bulletin';
 const items=r.data.schedules.filter(s=>s.cardType===autoType);
 const rectify=autoType===RECTIFY_FOLLOWUP_CARD;
 const headNote=rectify?'按指标配置星期与时刻；到期复用现有 A／B／C 三类整改跟进卡，接收人由人员配置与权限配置实时解析。':'卡片内单独保存，发送时读取最新已生效真实数据。';
 const dailyNote=autoType===DAILY_BROADCAST_CARD?'<article class="panel auto-linkage-note"><h4>与整改填写卡的联动</h4><p class="refresh-note">本卡保留独立的每日推送时间和接收人；发送时按“整改联动规则”实时汇总待填写、已提交、待审核和已完成数据，不新增整改任务，也不改变原整改卡状态。</p></article>':'';
 host.innerHTML=`<div class="scoped-config-form auto-workbench">${autoSubTabHtml('config')}<div class="refresh-toolbar"><div><h3>自动推送安排</h3><p class="refresh-note">${headNote}</p></div></div><div class="seg" id="autoCardTypes" role="tablist" aria-label="自动推送卡片类型">${visibleCardTypes.map(t=>`<button type="button" role="tab" aria-selected="${autoType===t.id}" data-auto-type="${t.id}" class="${autoType===t.id?'active':''}">${esc(t.name)}</button>`).join('')}</div>${dailyNote}${editable?`<div class="auto-batch-actions" aria-label="当前卡片类型批量操作"><button type="button" class="ghost-btn" data-auto-select-all ${items.length?'':'disabled'}>全选当前类型</button><button type="button" class="ghost-btn" data-auto-batch-edit ${items.length?'':'disabled'}>批量调整时间与周期</button><button type="button" class="ghost-btn" data-auto-batch="on" ${items.length?'':'disabled'}>全部启用${items.length?`（${items.length}）`:''}</button><button type="button" class="ghost-btn" data-auto-batch="off" ${items.length?'':'disabled'}>全部停用</button><button type="button" class="primary-btn" data-auto-add ${ready?'':'disabled'}>＋ 新增安排</button></div>`:''}<div class="auto-data-note">${Object.entries({week:'周度',month:'月度'}).map(([type,label])=>{const latest=r.latestByPeriod[type];return `<span>${label}：${latest?(latest.available?`<b>${esc(latest.catalog.periodLabel)}</b>`:esc(latest.reason||'暂无成功数据')):'后台读取中…'}</span>`;}).join('')}</div><div class="refresh-grid auto-card-grid">${items.map(automationTile).join('')||`<div class="empty" data-auto-empty>${rectify?'还没有「整改跟进自动通晒」任务，点击上方新增：按指标多选 + 星期 + 时刻配置。':'还没有此类安排，点击上方新增。'}</div>`}</div><p class="auto-list-status" role="status" aria-live="polite">${esc(message)}</p><details class="auto-service-note"><summary>调度运行说明</summary><p>${esc(r.readiness.schedulerMessage||'')} 最近心跳：${esc(r.readiness.lastTickAt||'暂无')}。</p><p>保存不发送，编辑保存仅停用这一张安排。启用须单独确认；停机超过5分钟不补发。旧安排须编辑保存为最新数据模式。${rectify?'指标级通晒的发送记录在「下周通晒流水」子 Tab 逐条可查。':''}</p><button type="button" class="ghost-btn" data-auto-reload>刷新安排</button></details></div>`;
 host.onclick=async e=>{
  const b=e.target.closest('button');if(!b||b.closest('[data-auto-inline]')||autoEditor?.busy)return;
  if(b.hasAttribute('data-auto-subtab')){if(!automationCanLeave())return;autoSubTab=b.dataset.autoSubtab;if(autoSubTab==='flow')return renderAutomationFlow();if(autoSubTab==='reminders')return renderReminderSettings();return renderAutomationRefresh();}
  if(b.hasAttribute('data-auto-type')){if(!automationCanLeave())return;autoType=b.dataset.autoType;drawAutomationRefresh();return;}
  if(b.hasAttribute('data-auto-reload'))return renderAutomationRefresh();
  if(b.hasAttribute('data-auto-people'))return selectPushTab('people');
  if(b.hasAttribute('data-auto-add')&&editable&&ready)return openAutomationEditor();
  if(b.hasAttribute('data-auto-select-all')&&editable){const boxes=[...host.querySelectorAll('[data-auto-select]')];const all=boxes.length&&boxes.every(x=>x.checked);boxes.forEach(x=>x.checked=!all);b.textContent=all?'全选当前类型':'取消全选';return;}
  if(b.hasAttribute('data-auto-batch-edit')&&editable){const ids=[...host.querySelectorAll('[data-auto-select]:checked')].map(x=>x.value);if(!ids.length){autoError(host,new Error('请先勾选需要统一调整的自动推送安排'));return;}return openAutoBatchEditor(ids);}
  // 步骤 14.6（需求 16）：当前卡片类型的「全部启用／全部停用」。只改启用状态，不触发发送；
  // 影响范围只限当前卡片类型，点之前先把「影响 N 条 + 包含正在运行的安排」讲清楚。
  if(b.hasAttribute('data-auto-batch')&&editable){
   if(!items.length)return;
   const enabled=b.dataset.autoBatch==='on';
   b.disabled=true;
   const status=host.querySelector('.auto-list-status');if(status)status.textContent=`正在${enabled?'启用':'停用'}当前类型的 ${items.length} 条安排…`;
   try{const result=await api('/api/workflow/automation/schedules/batch-toggle',{method:'POST',body:JSON.stringify({revision:r.data.revision,cardType:autoType,enabled})});return await renderAutomationRefresh(result.note||`已${enabled?'启用':'停用'}当前类型的自动推送安排。`);}
   catch(err){autoError(host,err);b.disabled=false;return;}
  }
  const s=r.data.schedules.find(s=>s.id===b.closest('[data-schedule-id]')?.dataset.scheduleId);if(!s)return;
  // 每日通晒的手动推送：一次性推送，不修改已保存的安排。
  if(b.hasAttribute('data-auto-daily-send')&&editable)return openDailyBroadcastEditor(s,{manual:true});
  if(b.hasAttribute('data-auto-edit')&&editable){if(!ready)return;return openAutomationEditor(s);}
  if(b.hasAttribute('data-auto-preview')){
   b.disabled=true;const previewSequence=automationRefreshSequence;
   try{const p=await api(`/api/workflow/automation/schedules/${s.id}/preview`,{method:'POST',body:'{}'});if(previewSequence!==automationRefreshSequence||!canDo('push.schedule'))return;const dialog=autoDialog('autoPreviewDialog','已保存安排预览');dialog.querySelector('[data-auto-dialog-body]').innerHTML=autoPreviewBody(p);dialog.showModal();}catch(err){autoError(host,err);}finally{b.disabled=false;}return;
  }
  if(!editable)return;
  if(autoEditor){host.querySelector('[data-edit-status]').textContent='请先保存或取消当前卡片的编辑，再操作其他安排。';return;}
  try{
   if(b.hasAttribute('data-auto-remove')){if(!confirm(`删除「${s.name}」？仅移除此安排，历史发送记录保留。`))return;b.disabled=true;await api(`/api/workflow/automation/schedules/${s.id}`,{method:'DELETE',body:JSON.stringify({revision:r.revision,confirm:true})});await renderAutomationRefresh('已删除此安排，其他安排未变。');}
   if(b.hasAttribute('data-auto-enable')){if(!confirm(s.enabled?`停用「${s.name}」？其他安排不变。`:`启用「${s.name}」后，到点会向卡片列出的接收人和群聊发送消息。确认启用？`))return;b.disabled=true;await api(`/api/workflow/automation/schedules/${s.id}/enable`,{method:'POST',body:JSON.stringify({revision:r.revision,enabled:!s.enabled,confirm:true})});await renderAutomationRefresh(s.enabled?'此安排已停用。':'此安排已启用，将在下一符合条件的时刻发送。');}
  }catch(err){autoError(host,err);}finally{b.disabled=false;}
 };
}
// 预览内容：指标级通晒返回的是 A／B／C 卡片本体（不发送、不写流水、不占幂等键）；
// 其他卡型沿用原来的目的地预览。
function autoPreviewBody(p){
 // 每日通晒：预览消费的是服务端返回的同一份京ME cardData（不另写预览 HTML）。
 if(p?.card&&Array.isArray(p?.rolePages)){
  const pages=p.rolePages.map(x=>`${x.roleName}（${x.peopleCount} 人）`).join('、');
  return `<p class="refresh-note">${esc(p.summary||'本次只预览，没有发送消息。')}</p><p class="refresh-note">角色分页：${esc(pages||'—')} · 共 ${p.rolePages.length} 页 · 消息体 ${esc(String(p.byteLength||'—'))} 字节${p.mode?` · 运行模式：${esc(autoModeLabel(p.mode))}`:''}。预览不发送、不写流水、不占用幂等键。</p>${automaticPreviewHtml({card:p.card})}`;
 }
 if(Array.isArray(p?.cards)){
  const cards=p.cards.length?p.cards.map(c=>`<article class="panel"><h4>${esc(c.label)} · ${esc(c.recipient)} · ${esc(c.targetPeriodKey||'')}</h4><p class="refresh-note">指标：${esc((c.metricIds||[]).map(autoMetricName).join('、')||'—')}${c.planType?` · 方案版本 ${esc(c.planType==='product'?'产品':'业务')}`:''}</p><details class="auto-card-json"><summary>查看卡片内容（京ME cardData，便于核对字段）</summary><pre>${esc(JSON.stringify(c.card,null,1))}</pre></details></article>`).join(''):'<div class="empty">当前没有可通晒的方案：缺下一期数据，或该指标还没有审核通过的整改方案。</div>';
  const skipped=(p.skipped||[]).length?`<details class="auto-service-note"><summary>跳过的方案（${p.skipped.length}）</summary><ul>${p.skipped.map(x=>`<li>${esc(x.metricName)}${x.objectId?`（${esc(x.objectName)}）`:''}：${esc(x.reason)}</li>`).join('')}</ul></details>`:'';
  return `<p class="refresh-note">${esc(p.summary||'本次只预览，没有发送消息。')}</p><p class="refresh-note">运行模式：${esc(autoModeLabel(p.mode))}${p.modeReason?`（${esc(p.modeReason)}）`:''}。预览不发送、不写流水、不占用幂等键。</p>${cards}${skipped}`;
 }
 return `<p class="refresh-note">本次只预览，没有发送消息。</p>${(p.destinations||[]).map(d=>`<article class="panel"><h4>${esc(d.objectName)} · ${esc(d.period)}</h4>${automaticPreviewHtml(d)}</article>`).join('')}`;
}
function autoDialog(id,title){
 let dialog=document.getElementById(id);
 if(!dialog){dialog=document.createElement('dialog');dialog.id=id;dialog.className='refresh-dialog auto-dialog';dialog.innerHTML='<header><h3></h3><button type="button" class="ghost-btn" data-auto-close aria-label="关闭弹窗">✕</button></header><div data-auto-dialog-body></div>';document.body.append(dialog);dialog.querySelector('[data-auto-close]').onclick=()=>dialog.close();}
 dialog.querySelector('h3').textContent=title;return dialog;
}
// 指标级「整改跟进自动通晒」的编辑卡片：只有任务名称、指标多选、星期、时刻、运行模式与启用状态；
// 保存不发送；勾选「保存后启用」会在保存成功后走一次显式的启用确认（与卡片上的启用按钮同一接口）。
function openRectifyFollowupEditor(saved){
 const r=autoState,host=$('#automaticPushPanel');
 const s=saved||{id:crypto.randomUUID(),cardType:RECTIFY_FOLLOWUP_CARD,name:'整改跟进自动通晒',frequency:'weekly',weekday:3,time:'10:00',metricIds:[],metricSelection:'all',sendMode:'real'};
 const editor={id:s.id,busy:false,dirty:false};autoEditor=editor;
 let card=[...host.querySelectorAll('[data-schedule-id]')].find(n=>n.dataset.scheduleId===s.id);
 if(!card){card=document.createElement('article');card.dataset.scheduleId=s.id;host.querySelector('[data-auto-empty]')?.remove();host.querySelector('.auto-card-grid')?.prepend(card);}
 card.className='refresh-tile auto-inline-card';card.setAttribute('data-auto-inline','');
 const scheduled=new Set((s.metricIds||[]).map(String));
 const metricChecks=autoRectifyMetrics().map(metric=>`<label><input name="metricIds" type="checkbox" value="${esc(metric.id)}" ${scheduled.has(String(metric.id))?'checked':''}>${esc(metric.name)}${metric.direction?` · ${esc(metric.direction)}`:''}</label>`).join('')||'<em>暂无可选指标：请先在指标管理里启用指标并导入数据。</em>';
 card.innerHTML=`<header><h4>${saved?'编辑：'+esc(s.name):'新增「整改跟进自动通晒」'}</h4><span class="badge">${saved?'编辑中':'未保存'}</span></header><form id="autoRectifyForm"><div class="admin-form-grid"><label>任务名称<input class="control" name="name" value="${esc(s.name)}" maxlength="80" required></label><label>发送频次<select class="control" name="frequency"><option value="daily" ${s.frequency==='daily'?'selected':''}>每天</option><option value="weekly" ${s.frequency!=='daily'?'selected':''}>每周</option></select></label><label data-followup-weekday>星期<select class="control" name="weekday">${['周日','周一','周二','周三','周四','周五','周六'].map((day,index)=>`<option value="${index}" ${Number(s.weekday)===index?'selected':''}>${day}</option>`).join('')}</select></label><label>发送时刻（北京时间）<input class="control" name="time" type="time" value="${esc(s.time)}" required></label><label>运行模式<select class="control" name="sendMode"><option value="real" ${s.sendMode!=='mock'?'selected':''}>真实发送（受环境安全阀约束）</option><option value="mock" ${s.sendMode==='mock'?'selected':''}>测试生成（只生成卡片与流水，不发送）</option></select></label></div><fieldset class="auto-options"><legend>追踪范围</legend><label class="checkbox-label"><input type="checkbox" name="allMetrics" ${s.metricSelection==='all'?'checked':''}>全表统一：自动追踪全部有效整改方案</label><div data-followup-explicit-metrics><div class="permission-checks" data-auto-rectify-metrics>${metricChecks}</div><small>按这些指标收集「已审核通过 + 下一期数据已产生」的方案，复用现有 A／B／C 三类整改跟进卡；接收人由当前人员配置实时解析。</small></div></fieldset><label class="checkbox-label"><input type="checkbox" name="enableAfterSave" ${saved&&s.enabled?'checked':''}> 保存后启用（需二次确认；不勾选则保存后保持停用）</label><p class="refresh-note">保存不发送消息；启用后到点执行。同一任务／指标／目标周期／卡类型／接收人只发送一次，结果不确定时不会自动重发。</p><p data-edit-status role="status" aria-live="polite"></p><footer><small>到期真实发送既有 A／B／C 卡</small><div class="auto-actions"><button type="button" class="ghost-btn" data-cancel-edit>取消</button><button type="submit" class="primary-btn">保存任务</button></div></footer></form>`;
 const form=card.querySelector('form'),status=card.querySelector('[data-edit-status]');
 const syncFollowup=()=>{form.querySelector('[data-followup-weekday]').hidden=form.elements.frequency.value!=='weekly';form.querySelector('[data-followup-explicit-metrics]').hidden=form.elements.allMetrics.checked;};syncFollowup();
 form.oninput=()=>{editor.dirty=true;};form.onchange=()=>{editor.dirty=true;syncFollowup();};
 form.querySelector('[data-cancel-edit]').onclick=()=>{if(automationCanLeave()){drawAutomationRefresh();$('#automaticPushPanel [data-auto-add]')?.focus();}};
 const pending=value=>{editor.busy=value;form.querySelectorAll('button,input,select').forEach(node=>{if(value){node.dataset.wasDisabled=String(node.disabled);node.disabled=true;}else node.disabled=node.dataset.wasDisabled==='true';});};
 form.onsubmit=async event=>{
  event.preventDefault();if(editor.busy||!form.reportValidity())return;
  const data=new FormData(form),metricIds=data.getAll('metricIds');
  if(!data.has('allMetrics')&&!metricIds.length){status.textContent='请选择全表统一或至少一个指标。';return;}
  const wantEnable=data.get('enableAfterSave')==='on';
  if(wantEnable&&s.enabled&&!confirm('保持启用「'+s.name+'」？到期会按配置发送 A／B／C 整改跟进卡。'))return;
  if(wantEnable&&!s.enabled&&!confirm('保存后启用「'+s.name+'」：到期会按配置真实发送 A／B／C 整改跟进卡，并受环境安全阀约束。确认启用？'))return;
  const item={id:s.id,cardType:RECTIFY_FOLLOWUP_CARD,name:data.get('name'),metricIds,metricSelection:data.has('allMetrics')?'all':'explicit',frequency:data.get('frequency'),weekday:Number(data.get('weekday')),time:data.get('time'),sendMode:data.get('sendMode')||'real'};
  pending(true);status.textContent='正在保存这个任务…';
  try{
   await api(`/api/workflow/automation/schedules/${s.id}`,{method:'PUT',body:JSON.stringify({revision:r.revision,item})});
   let note='已保存，任务保持停用；没有发送消息。';
   if(!s.enabled&&wantEnable){
    const current=await api('/api/workflow/automation');
    await api(`/api/workflow/automation/schedules/${s.id}/enable`,{method:'POST',body:JSON.stringify({revision:current.revision,enabled:true,confirm:true})});
    note='已保存并启用：到期按配置执行。';
   }
   autoEditor=null;await renderAutomationRefresh(note);
   [...$('#automaticPushPanel').querySelectorAll('[data-schedule-id]')].find(node=>node.dataset.scheduleId===s.id)?.querySelector('[data-auto-edit]')?.focus();
  }catch(err){status.textContent=err.message+(err.message.includes('更新')?'。当前输入已保留，请先记录修改，再取消并刷新后重试。':'');}
  finally{pending(false);}
 };
 card.scrollIntoView({block:'nearest'});form.elements.name.focus({preventScroll:true});
}
// 「每日使用与整改通晒」的编辑／手动推送弹窗（手册 §2.1 步骤3）。
// 三条动作都打服务端接口，前端只做表单与状态：
//   保存安排 → PUT  /api/workflow/automation/schedules/<id>
//   立即推送 → POST /api/daily-broadcast/preview（先看真实卡片）→ 二次确认 → POST /api/daily-broadcast/send
// 预览渲染的就是京ME会收到的那一份 cardData（同一个公共生成器），不另写预览 HTML。
function openDailyBroadcastEditor(saved,{manual=false}={}){
 if(!canDo('push.schedule'))return;
 const r=autoState;
 const s=saved||{id:crypto.randomUUID(),cardType:DAILY_BROADCAST_CARD,name:'每日使用与整改通晒',roles:['region','product','business'],modules:['usage_summary','pending_submit','pending_review','weekly_delivery_fill','card_types','people'],frequency:'daily',weekdays:[1,2,3,4,5],time:'21:00',recipients:['demo.owner'],groupIds:[],groupNumbers:[],sendMode:'real'};
 const dialog=autoDialog('autoDailyDialog',manual?'手动推送「每日使用与整改通晒」':(saved?`编辑：${s.name}`:'新增「每日使用与整改通晒」'));
 const host=dialog.querySelector('[data-auto-dialog-body]');
 const roleSet=new Set((s.roles||[]).map(String));
 const groupRows=(r.data?.groups||[]).filter(g=>g.selectable||(s.groupIds||[]).includes(g.id));
 const selectedRecipients=new Set((s.recipients||[]).map(value=>String(value).toLowerCase()));
 const moduleOptions=[['usage_summary','使用情况汇总'],['pending_submit','待填写情况'],['pending_review','待审核情况'],['weekly_delivery_fill','每周推送与填写情况'],['card_types','卡片类型情况'],['people','人员情况']],moduleSet=new Set(s.modules||moduleOptions.map(x=>x[0])),weekSet=new Set((s.weekdays||[s.weekday]).map(Number));
 host.innerHTML=`<form id="autoDailyForm">${manual?'<p class="refresh-note">本次为一次性手动推送：实时读取使用监控与整改数据，不修改已保存安排。</p>':`<div class="admin-form-grid"><label>任务名称<input class="control" name="name" value="${esc(s.name)}" maxlength="80" required></label><label>发送频次<select class="control" name="frequency"><option value="daily" ${s.frequency==='daily'?'selected':''}>每天</option><option value="workdays" ${s.frequency==='workdays'?'selected':''}>工作日</option><option value="weekly" ${s.frequency==='weekly'?'selected':''}>每周指定日期</option></select></label><label>发送时刻（北京时间）<input class="control" name="time" type="time" value="${esc(s.time)}" required></label><label>运行模式<select class="control" name="sendMode"><option value="real" ${s.sendMode!=='mock'?'selected':''}>真实发送</option><option value="mock" ${s.sendMode==='mock'?'selected':''}>测试生成</option></select></label></div><fieldset class="auto-options" data-weekday-options><legend>每周发送日（可多选）</legend><div class="permission-checks">${['周日','周一','周二','周三','周四','周五','周六'].map((label,index)=>`<label><input name="weekdays" type="checkbox" value="${index}" ${weekSet.has(index)?'checked':''}>${label}</label>`).join('')}</div></fieldset>`}<fieldset class="auto-options"><legend>统计角色</legend><div class="permission-checks">${DAILY_ROLE_OPTIONS.map(([id,label])=>`<label><input name="roles" type="checkbox" value="${id}" ${roleSet.has(id)?'checked':''}>${label}</label>`).join('')}</div></fieldset><fieldset class="auto-options"><legend>卡片展示模块（可多选）</legend><div class="permission-checks">${moduleOptions.map(([id,label])=>`<label><input name="modules" type="checkbox" value="${id}" ${moduleSet.has(id)?'checked':''}>${label}</label>`).join('')}</div><small>数据直接复用使用监控；模块只展示，不跳转平台详情。</small></fieldset><fieldset class="auto-options"><legend>个人接收人</legend><div data-daily-recipients>${OwnerMultiSelect.markup({id:'autoDailyRecipients',rows:autoPersonalRecipientRows(s.recipients),selected:selectedRecipients,labelOf:autoCandidateLabel,placeholder:'请选择负责人',note:'支持搜索与多选。'})}</div><label class="auto-manual-erp"><span>补充 ERP</span><input class="control" data-daily-manual-erp placeholder="逗号、空格、分号或换行分隔" autocomplete="off"></label></fieldset><fieldset class="auto-options"><legend>群接收人</legend><div class="permission-checks">${groupRows.map(g=>`<label><input name="groupIds" type="checkbox" value="${esc(g.id)}" ${(s.groupIds||[]).includes(g.id)?'checked':''} ${g.selectable?'':'disabled'}>${esc(g.name)} / ${esc(g.number)}${g.selectable?'':'（待重新核验）'}</label>`).join('')||'<span>暂无已保存群</span>'}</div><label>补充群号（每行一个）<textarea class="control" name="groupNumbers" rows="2" placeholder="支持直接填写群号">${esc((s.groupNumbers||[]).join('\n'))}</textarea></label></fieldset><p data-daily-status role="status" aria-live="polite"></p><div data-daily-preview></div>${manual?'':`<label class="checkbox-label"><input type="checkbox" name="enableAfterSave" ${saved&&s.enabled?'checked':''}> 保存后启用</label>`}<footer><div class="auto-actions"><button type="button" class="ghost-btn" data-daily-close>取消</button>${manual?'<button type="button" class="primary-btn" data-daily-push>预览并推送</button>':`<button type="button" class="ghost-btn" data-daily-push>预览</button><button type="submit" class="primary-btn">保存安排</button>`}</div></footer></form>`;
 const form=host.querySelector('#autoDailyForm'),status=host.querySelector('[data-daily-status]'),previewHost=host.querySelector('[data-daily-preview]');
 OwnerMultiSelect.mount(host.querySelector('[data-owner-select]'),{selected:selectedRecipients});
 let busyFlag=false;
 const busy=value=>{busyFlag=value;form.querySelectorAll('button,input,select').forEach(node=>{if(value){node.dataset.wasDisabled=String(node.disabled);node.disabled=true;}else node.disabled=node.dataset.wasDisabled==='true';});};
 // 表单 → 请求体：勾选 ∪ 手输（非法项逐个指名拦截），与推送接口同一套格式规则再校验一次。
 const collect=()=>{
  const roles=[...host.querySelectorAll('input[name=roles]:checked')].map(node=>node.value);
  const parsed=autoParseRecipientErps(host.querySelector('[data-daily-manual-erp]')?.value||'');
  if(parsed.invalid.length)return {error:`接收人 ERP 无效：${parsed.invalid.join('、')}（只允许字母、数字、点、下划线与短横线，长度 2–64）`};
  const recipients=[...new Set([...selectedRecipients,...parsed.values])];
  if(recipients.length>AUTO_MAX_RECIPIENTS)return {error:`最多 ${AUTO_MAX_RECIPIENTS} 位接收人，当前 ${recipients.length} 位`};
  const groupIds=[...host.querySelectorAll('input[name=groupIds]:checked')].map(node=>node.value),groupNumbers=[...new Set(String(form.elements.groupNumbers?.value||'').split(/[\s,，;；]+/).filter(Boolean))];
  const modules=[...host.querySelectorAll('input[name=modules]:checked')].map(node=>node.value),weekdays=[...host.querySelectorAll('input[name=weekdays]:checked')].map(node=>Number(node.value));
  return {roles,modules,recipients,groupIds,groupNumbers,weekdays};
 };
 const validate=picked=>!picked.roles.length?'请至少选择一类角色。':!picked.modules.length?'请至少选择一个展示模块。':(!picked.recipients.length&&!picked.groupIds.length&&!picked.groupNumbers.length?'请至少选择一位接收人或一个群聊。':(form.elements.frequency?.value==='weekly'&&!picked.weekdays.length?'请至少选择一个每周发送日。':''));
 const syncFrequency=()=>{const box=host.querySelector('[data-weekday-options]');if(box)box.hidden=form.elements.frequency.value!=='weekly';};if(form.elements.frequency){form.elements.frequency.onchange=syncFrequency;syncFrequency();}
 form.querySelector('[data-daily-close]').onclick=()=>dialog.close();
 form.querySelector('[data-daily-push]').onclick=async()=>{
  if(busyFlag)return;
  const picked=collect();if(picked.error){status.textContent=picked.error;return;}
  const problem=validate(picked);if(problem){status.textContent=problem;return;}
  busy(true);status.textContent='正在实时读取使用监控与整改数据…';
  try{
   const preview=await api('/api/daily-broadcast/preview',{method:'POST',body:JSON.stringify({roles:picked.roles,modules:picked.modules})});
   previewHost.innerHTML=automaticPreviewHtml({card:preview.card});
   if(!manual){status.textContent=`已按实时数据生成 ${preview.rolePages.length} 页卡片（${preview.byteLength} 字节）。当前仅预览，没有发送任何消息。`;return;}
   const label=`${picked.recipients.length} 位个人接收人${picked.groupIds.length?` + ${picked.groupIds.length} 个群聊`:''}`;
   status.textContent=`已按实时数据生成 ${preview.rolePages.length} 页卡片（${preview.byteLength} 字节）。确认后才发送。`;
   if(!confirm(`确认推送给${label}？推送后无法撤回。`)){status.textContent+=' 已取消，没有发送任何消息。';return;}
   status.textContent='正在发送…';
   const result=await api('/api/daily-broadcast/send',{method:'POST',body:JSON.stringify(picked)});
   const failures=result.results.filter(row=>row.state!=='sent');
   status.textContent=`已发送 ${result.sent} 个目标${failures.length?`，${failures.length} 个未成功：${failures.map(row=>`${row.target}（${row.state}）`).join('；')}`:''}。`;
  }catch(error){status.textContent=error.message;}
  finally{busy(false);}
 };
 if(!manual)form.onsubmit=async event=>{
  event.preventDefault();if(busyFlag||!form.reportValidity())return;
  const picked=collect();if(picked.error){status.textContent=picked.error;return;}
  const problem=validate(picked);if(problem){status.textContent=problem;return;}
  const wantEnable=form.elements.enableAfterSave?.checked===true;
  if(wantEnable&&!confirm('保存后启用：每天到点会按实时数据真实发送，并受环境安全阀约束。确认启用？'))return;
  const item={id:s.id,cardType:DAILY_BROADCAST_CARD,name:form.elements.name.value,roles:picked.roles,modules:picked.modules,frequency:form.elements.frequency.value,weekdays:picked.weekdays,time:form.elements.time.value,recipients:picked.recipients,groupIds:picked.groupIds,groupNumbers:picked.groupNumbers,sendMode:form.elements.sendMode?.value||'real'};
  busy(true);status.textContent='正在保存…';
  try{
   await api(`/api/workflow/automation/schedules/${s.id}`,{method:'PUT',body:JSON.stringify({revision:r.revision,item})});
   let note='已保存，安排保持停用；没有发送任何消息。';
   if(wantEnable){const current=await api('/api/workflow/automation');await api(`/api/workflow/automation/schedules/${s.id}/enable`,{method:'POST',body:JSON.stringify({revision:current.revision,enabled:true,confirm:true})});note='已保存并启用：到点按实时数据生成卡片并发送。';}
   dialog.close();autoSubTab='reminders';linkageSubTab='daily';await renderReminderSettings(note);
  }catch(error){status.textContent=error.message;}
  finally{busy(false);}
 };
 dialog.showModal();
}
function openAutoBatchEditor(ids){
 const dialog=autoDialog('autoBatchEditDialog','批量调整推送时间与数据周期');
 const body=dialog.querySelector('[data-auto-dialog-body]');
 body.innerHTML=`<form id="autoBatchEditForm"><p class="refresh-note">已选择 ${ids.length} 条安排。只修改这些安排，不会立即发送消息。</p><div class="admin-form-grid"><label>数据周期规则<select class="control" name="periodType"><option value="week">每次推送最新周度数据</option><option value="month">每次推送最新月度数据</option></select></label><label>发送频次<select class="control" name="frequency"><option value="weekly">每周</option><option value="monthly">每月</option><option value="daily">每天</option></select></label><label data-batch-weekday>星期<select class="control" name="weekday">${['周日','周一','周二','周三','周四','周五','周六'].map((d,i)=>`<option value="${i}">${d}</option>`).join('')}</select></label><label data-batch-monthday hidden>每月日期<select class="control" name="monthday">${Array.from({length:28},(_,i)=>`<option value="${i+1}">${i+1}日</option>`).join('')}</select></label><label>北京时间<input class="control" name="time" type="time" value="09:00" required></label></div><p role="status" aria-live="polite"></p><div class="auto-actions"><button type="button" class="ghost-btn" data-auto-close-batch>取消</button><button type="submit" class="primary-btn">保存所选 ${ids.length} 条</button></div></form>`;
 const form=body.querySelector('form'),status=form.querySelector('[role=status]');
 const sync=()=>{form.querySelector('[data-batch-weekday]').hidden=form.elements.frequency.value!=='weekly';form.querySelector('[data-batch-monthday]').hidden=form.elements.frequency.value!=='monthly';};
 form.elements.frequency.onchange=sync;sync();
 form.querySelector('[data-auto-close-batch]').onclick=()=>dialog.close();
 form.onsubmit=async event=>{event.preventDefault();if(!form.reportValidity())return;const data=new FormData(form);const buttons=form.querySelectorAll('button');buttons.forEach(x=>x.disabled=true);status.textContent='正在统一保存…';try{const result=await api('/api/workflow/automation/schedules/batch-update',{method:'POST',body:JSON.stringify({revision:autoState.data.revision,ids,periodType:data.get('periodType'),frequency:data.get('frequency'),weekday:Number(data.get('weekday')),monthday:Number(data.get('monthday')),time:data.get('time')})});dialog.close();await renderAutomationRefresh(result.note);}catch(error){status.textContent=error.message;buttons.forEach(x=>x.disabled=false);}};
 dialog.showModal();
}
function openAutomationEditor(saved){
 if(!canDo('push.schedule')||!automationCanLeave())return;
 drawAutomationRefresh();
 if((saved?.cardType||autoType)===RECTIFY_FOLLOWUP_CARD)return openRectifyFollowupEditor(saved);
 if((saved?.cardType||autoType)===DAILY_BROADCAST_CARD)return openDailyBroadcastEditor(saved);
 const r=autoState,s=saved||{id:crypto.randomUUID(),cardType:autoType,name:'',frequency:'weekly',weekday:1,time:'09:00',periodType:'month',dataPeriodPolicy:'latest_month',samePeriodPolicy:'once_per_period',objectLevel:'region',objectId:'',recipients:[],groupIds:[],metricIds:[]},feedback=s.cardType==='feedback',ranking=s.cardType==='ranking_bulletin',product=['product_feedback','business_feedback'].includes(s.cardType);
 const editor={id:s.id,busy:false,dirty:false};autoEditor=editor;
 let card=[...$('#automaticPushPanel').querySelectorAll('[data-schedule-id]')].find(n=>n.dataset.scheduleId===s.id);
 if(!card){card=document.createElement('article');card.dataset.scheduleId=s.id;$('#automaticPushPanel [data-auto-empty]')?.remove();$('#automaticPushPanel .auto-card-grid').prepend(card);}
 card.className='refresh-tile auto-inline-card';card.setAttribute('data-auto-inline','');
 const people=[...new Set([...(product?[]:(r.people.reviewers||[]).map(p=>p.recipient)),...(r.people.products||[]).map(p=>p.owner),...s.recipients])];
 const groups=r.data.groups.filter(g=>g.selectable||s.groupIds.includes(g.id));
 const check=(key,value,label,checked,disabled=false)=>`<label><input name="${key}" type="checkbox" value="${esc(value)}" ${checked?'checked':''} ${disabled?'disabled':''}>${esc(label)}</label>`;
 // v3.5.83：接收人区按卡型分三套 —— 指标整改卡＝负责人多选；数据通报／排名通报＝可搜索多选＋手输 ERP；私聊整改＝原扁平勾选。
 const recipientFieldset=product
  ?`<fieldset class="auto-options"><legend>负责人多选</legend><div class="permission-checks" data-auto-recipients>${autoIndicatorOwnerFieldset(s.cardType,s.periodType||'month',s.recipients)}</div><small>每位负责人分别生成一张卡，卡内只包含其本人关联的指标，不合并成一张；这里没有对象责任人自动匹配，也没有手动追加推送人 ERP。</small></fieldset>`
  :feedback
   ?`<fieldset class="auto-options"><legend>个人接收人</legend><div class="permission-checks" data-auto-recipients>${people.map(p=>check('recipients',p,p,s.recipients.includes(p))).join('')||'请先在人员配置中添加接收人。'}</div></fieldset>`
   :autoPersonalRecipientsFieldset(s);
  card.innerHTML=`<header><h4>${saved?'编辑：'+esc(s.name):'新增推送安排'}</h4><span class="badge">${saved?'编辑中':'未保存'}</span></header><form id="autoEditForm"><div class="admin-form-grid"><label>安排名称<input class="control" name="name" value="${esc(s.name)}" maxlength="80" required></label><label>数据时间口径<select class="control" name="periodType"><option value="week" ${(s.periodType||'month')==='week'?'selected':''}>每次取最新周度数据</option><option value="month" ${(s.periodType||'month')==='month'?'selected':''}>每次取最新月度数据</option></select></label><label>同周期推送规则<select class="control" name="samePeriodPolicy"><option value="once_per_period" ${(s.samePeriodPolicy||'every_run')==='once_per_period'?'selected':''}>同一数据周期仅推送一次（推荐）</option><option value="every_run" ${(s.samePeriodPolicy||'every_run')==='every_run'?'selected':''}>每次任务都推送</option></select></label><label>对象层级<select name="objectLevel" class="control">${Object.entries(autoLevels).filter(([v])=>!product||v==='region').map(([v,[l]])=>`<option value="${v}" ${v===s.objectLevel?'selected':''}>${l}</option>`).join('')}</select></label>${!ranking&&!product?'<label>'+  (feedback?'整改对象':'数据对象') +'<select name="objectId" class="control" required></select></label>':''}<label>发送频次<select name="frequency" class="control"><option value="daily" ${s.frequency==='daily'?'selected':''}>每天</option><option value="weekly" ${s.frequency==='weekly'?'selected':''}>每周</option><option value="monthly" ${s.frequency==='monthly'?'selected':''}>每月</option></select></label><label data-weekday>星期<select class="control" name="weekday">${['周日','周一','周二','周三','周四','周五','周六'].map((d,i)=>`<option value="${i}" ${s.weekday===i?'selected':''}>${d}</option>`).join('')}</select></label><label data-monthday>每月日期<select class="control" name="monthday">${Array.from({length:28},(_,i)=>`<option value="${i+1}" ${Number(s.monthday||1)===i+1?'selected':''}>${i+1}日</option>`).join('')}</select></label><label>北京时间<input class="control" name="time" type="time" value="${esc(s.time)}" required></label></div>${recipientFieldset}${!feedback&&!product?`<fieldset class="auto-options"><legend>推送群聊</legend><div class="permission-checks">${groups.map(g=>check('groupIds',g.id,g.name+' / '+g.number+(g.selectable?'':'（待重新核验）'),s.groupIds.includes(g.id),!g.selectable)).join('')||'暂无可选群，请先到群管理核验添加。'}</div></fieldset>`:''}${s.cardType==='bulletin'?'<fieldset class="auto-options"><legend>推送指标（留空自动选取适用指标）</legend><div class="permission-checks" data-auto-metrics></div></fieldset>':`<p class="refresh-note">${product?'按每位产品负责人关联指标汇总全国战区排名，卡内切换；仅后三未达目标的指标需整改。':ranking?'适用指标合并单表，每页6行；支持个人及群聊，前三表扬、后三提醒。':'逐指标按全国同层级排名：全国前三表扬，全国后三填写整改，其它名次不进入卡片。'}</p>`}<p class="refresh-note">保存后仅此安排停用，其他安排不变；确认接收范围后再启用。保存不会发送消息。</p><p data-edit-status role="status" aria-live="polite"></p><footer><small>最新已生效真实数据</small><div class="auto-actions"><button type="button" class="ghost-btn" data-cancel-edit>取消</button><button type="submit" class="primary-btn">保存安排</button></div></footer></form>`;
 const form=card.querySelector('form'),status=card.querySelector('[data-edit-status]');
 // 指标整改卡：负责人下拉框在表单渲染完后挂载；默认收起，只有点「刷新」才重新读取人员配置。
 const ownerSelect=product?autoIndicatorOwnerMount(form,s.cardType,s.periodType||'month',s.recipients,()=>{editor.dirty=true;}):null;
 autoActiveOwnerSelect=ownerSelect;
 // v3.5.83：数据通报／排名通报的个人接收人（可搜索多选 + 手输 ERP）；勾选与输入只更新表单，不请求后端。
 const personalSelect=(!product&&!feedback&&s.cardType!=='bulletin')?autoMountPersonalRecipients(form,s,()=>{editor.dirty=true;}):null;
 const data_recipients=target=>[...target.querySelectorAll('input[name=recipients]:checked')].map(node=>node.value);
 const applyRegion=setupAutoRegion(form,s,product,ranking,()=>{editor.dirty=true;});
 const applyRanking=typeof setupAutoRankingScope==='function'?setupAutoRankingScope(form,s,()=>{editor.dirty=true;}):(item=>item);
 const metricsChanged=()=>{const box=form.querySelector('[data-auto-metrics]');if(box){const selected=box.children.length?[...box.querySelectorAll(':checked')].map(x=>x.value):s.metricIds;box.innerHTML=(autoCatalog(form.elements.periodType.value)?.metrics||[]).filter(m=>m.enabled!==false&&(!m.level||m.level.includes(autoLevels[form.elements.objectLevel.value][0]))).map(m=>check('metricIds',m.id,m.name,selected.includes(m.id))).join('');}};
 const updateObjects=(id='')=>{if(form.elements.objectId){const rows=autoLatestRows(form.elements.objectLevel.value,form.elements.periodType.value);form.elements.objectId.innerHTML='<option value="">请选择最新数据中的对象</option>'+rows.map(o=>`<option value="${esc(o.id)}" ${o.id===id?'selected':''}>${esc(o.name)}</option>`).join('');if(id&&!rows.some(x=>x.id===id))status.textContent='原对象已不在最新数据中，请重新选择；不会自动替换为其他对象。';}metricsChanged();};
  updateObjects(s.objectId);form.dispatchEvent(new Event('change'));form.querySelector('[data-weekday]').hidden=s.frequency!=='weekly';form.querySelector('[data-monthday]').hidden=s.frequency!=='monthly';
 form.oninput=()=>{editor.dirty=true;};form.onchange=e=>{editor.dirty=true;if(['objectLevel','periodType'].includes(e.target.name))updateObjects(e.target.name==='periodType'?'':form.elements.objectId?.value);if(e.target.name==='frequency'){form.querySelector('[data-weekday]').hidden=e.target.value!=='weekly';form.querySelector('[data-monthday]').hidden=e.target.value!=='monthly';}
  // 指标整改卡：数据口径一变，可选的负责人与「关联指标数」都要按新口径重算，已失效的勾选会被剔除。
  if(product&&e.target.name==='periodType')ownerSelect?.reload();
 };
 form.querySelector('[data-cancel-edit]').onclick=()=>{if(automationCanLeave()){autoDisposeOwnerSelect();drawAutomationRefresh();$('#automaticPushPanel [data-auto-add]')?.focus();}};
 const pending=value=>{editor.busy=value;form.querySelectorAll('button,input,select').forEach(b=>{if(value){b.dataset.wasDisabled=String(b.disabled);b.disabled=true;}else b.disabled=b.dataset.wasDisabled==='true';});};
 form.onsubmit=async e=>{
  e.preventDefault();if(editor.busy||!form.reportValidity())return;
  // Never silently remove an unavailable group from an existing arrangement.
  if(groups.some(g=>!g.selectable&&s.groupIds.includes(g.id))){status.textContent='原群聊需要重新核验，请先到群管理处理后再编辑；没有更改接收范围。';return;}
  if(product&&!data_recipients(form).length){status.textContent='请至少选择一位负责人：每位负责人分别收到一张只含本人关联指标的卡。';return;}
  // v3.5.83：数据通报／排名通报的接收人＝「可搜索勾选 ∪ 手输 ERP」，合并去重后一次提交；
  // 非法 ERP 在这里逐项指名拦截（服务端同一套规则再校验一次），不静默丢弃任何输入。
  let mergedRecipients=null;
  if(personalSelect){const merged=personalSelect.merged();if(merged.error){status.textContent=merged.error;return;}mergedRecipients=merged.values;}
  const data=new FormData(form),item={id:s.id,cardType:s.cardType,name:data.get('name'),objectLevel:data.get('objectLevel'),objectId:data.get('objectId')||'',frequency:data.get('frequency'),time:data.get('time'),weekday:Number(data.get('weekday')),monthday:Number(data.get('monthday')),dataPolicy:'latest',dataPeriodPolicy:data.get('periodType')==='week'?'latest_week':'latest_month',periodType:data.get('periodType'),samePeriodPolicy:data.get('samePeriodPolicy'),recipients:mergedRecipients||data.getAll('recipients'),groupIds:data.getAll('groupIds'),metricIds:data.getAll('metricIds'),metricSelection:data.getAll('metricIds').length?'explicit':'auto'};
  applyRanking(applyRegion(item));
  pending(true);status.textContent='正在保存这张卡片…';
  try{
   try{await api(`/api/workflow/automation/schedules/${s.id}`,{method:'PUT',body:JSON.stringify({revision:r.revision,item})});}
   catch(error){
    // 后台心跳或另一位管理员刚更新 revision 时，自动读取最新 revision 并仅重试本安排一次。
    // 用户输入和当前页面都保留，不再要求离开页面或跳回运营总览。
    if(!/更新|revision|版本/.test(error.message||''))throw error;
    const latest=await api('/api/workflow/automation');r.revision=latest.revision;
    await api(`/api/workflow/automation/schedules/${s.id}`,{method:'PUT',body:JSON.stringify({revision:r.revision,item})});
   }
   editor.dirty=false;autoEditor=null;await renderAutomationRefresh('已保存并收起，此安排保持停用；其他安排未变，没有发送消息。');[...$('#automaticPushPanel').querySelectorAll('[data-schedule-id]')].find(n=>n.dataset.scheduleId===s.id)?.querySelector('[data-auto-edit]')?.focus();
  }
  catch(err){status.textContent=err.message+'。当前输入仍保留，请修改后重试。';}
  finally{pending(false);}
 };
 card.scrollIntoView({block:'nearest'});form.elements.name.focus({preventScroll:true});
}

/* ---------------- 下周通晒流水（自动推送下的独立子 Tab，v91 从整改追踪迁入） ---------------- */
// 三层结果：任务运行 → 卡片分组（A／B／C）→ 单个接收人；每条投递单独显示测试生成／真实发送与 cardMsgId。
async function renderAutomationFlow(message=''){
 const host=$('#automaticPushPanel');if(!host)return;
 if(!canDo('push.records')){
  host.innerHTML=`${autoSubTabHtml('flow')}<div class="scoped-config-form"><p class="wf-info">查看通晒流水需要「查看推送与回执记录」权限，请联系管理员开通。</p></div>`;
  return;
 }
 const sequence=++autoFlow.sequence;
 host.onclick=autoFlowClick;
 host.innerHTML=`${autoSubTabHtml('flow')}<div class="scoped-config-form"><div class="refresh-toolbar"><div><h3>下周通晒流水</h3><p class="refresh-note">按「任务 → 卡片分组（A／B／C）→ 接收人」三层记录指标、源周期、目标周期、卡片类型、接收人、时间、状态、cardMsgId、失败原因与测试／真实模式。倒序排列，保留最近 120 次任务运行。</p></div><button type="button" class="ghost-btn" data-auto-flow-reload>刷新流水</button></div><div id="autoFlowFilters"></div><div id="autoFlowBody"><div class="empty" role="status">正在读取通晒流水…</div></div></div>`;
 try{
  const query=new URLSearchParams({offset:String(autoFlow.offset),limit:String(autoFlow.limit)});
  for(const key of ['state','metricId','periodKey','mode','scheduleId'])if(autoFlow.filters[key])query.set(key,autoFlow.filters[key]);
  const data=await api('/api/workflow/automation/rectify-followup/runs?'+query.toString());
  if(sequence!==autoFlow.sequence)return;
  autoFlow.data=data;drawAutoFlowFilters(data);drawAutoFlowBody(data,message);
 }catch(error){
  const body=host.querySelector('#autoFlowBody');
  if(body&&sequence===autoFlow.sequence)body.innerHTML=`<div class="empty">${esc(error.message)}</div>`;
 }
}
async function autoFlowClick(event){
 const button=event.target.closest('button');if(!button)return;
 if(button.hasAttribute('data-auto-subtab')){if(!automationCanLeave())return;autoSubTab=button.dataset.autoSubtab;if(autoSubTab==='flow')return renderAutomationFlow();if(autoSubTab==='reminders')return renderReminderSettings();return renderAutomationRefresh();}
 if(button.hasAttribute('data-auto-flow-reload'))return renderAutomationFlow();
 if(button.hasAttribute('data-auto-flow-prev')){if(autoFlow.offset<=0)return;autoFlow.offset=Math.max(0,autoFlow.offset-autoFlow.limit);return renderAutomationFlow();}
 if(button.hasAttribute('data-auto-flow-next')){if(!autoFlow.data?.hasMore)return;autoFlow.offset+=autoFlow.limit;return renderAutomationFlow();}
 if(button.hasAttribute('data-auto-copy')){
  try{await navigator.clipboard.writeText(button.dataset.autoCopy||'');button.textContent='已复制';}
  catch{button.textContent='复制失败，请手动选中';}
  return;
 }
 // 立即执行一次：仅最高权限管理员，且永远是「测试生成」——不能绕过计划时间真实群发。
 if(button.hasAttribute('data-auto-flow-tick')){
  if(!confirm('立即执行一次只做测试生成：会生成 A／B／C 卡片并写流水，但不会发送真实京ME消息，也不会占用生产幂等键。继续？'))return;
  button.disabled=true;
  try{
   const result=await api('/api/workflow/automation/rectify-followup/tick',{method:'POST',body:'{}'});
   await renderAutomationFlow(result.note||`已测试生成 ${(result.runs||[]).length} 次任务运行（未发送真实消息）。`);
  }catch(error){autoError($('#automaticPushPanel'),error);}
  finally{button.disabled=false;}
 }
}
function drawAutoFlowFilters(data){
 const host=$('#autoFlowFilters');if(!host)return;
 const facets=data?.facets||{states:[],metrics:[],periods:[],modes:[]};
 const options=(list,current,allLabel)=>{const items=(list||[]).map(item=>typeof item==='string'?{id:item,name:item}:item);return [`<option value="">${esc(allLabel)}</option>`,...items.map(item=>`<option value="${esc(item.id)}" ${String(current)===String(item.id)?'selected':''}>${esc(item.name)}</option>`)].join('');};
 const scheduleFilter=Array.isArray(facets.schedules)&&facets.schedules.length>1?`<label>任务<select class="control" data-auto-flow-filter="scheduleId">${options(facets.schedules,autoFlow.filters.scheduleId,'全部任务')}</select></label>`:'';
 host.innerHTML=`<div class="auto-flow-filters"><label>状态<select class="control" data-auto-flow-filter="state">${options(facets.states.map(String),autoFlow.filters.state,'全部状态')}</select></label><label>指标<select class="control" data-auto-flow-filter="metricId">${options(facets.metrics,autoFlow.filters.metricId,'全部指标')}</select></label><label>目标周期<select class="control" data-auto-flow-filter="periodKey">${options(facets.periods,autoFlow.filters.periodKey,'全部周期')}</select></label><label>运行模式<select class="control" data-auto-flow-filter="mode"><option value="">全部模式</option><option value="real" ${autoFlow.filters.mode==='real'?'selected':''}>真实发送</option><option value="mock" ${autoFlow.filters.mode==='mock'?'selected':''}>测试生成</option></select></label>${scheduleFilter}${data?.canRunNow?'<button type="button" class="ghost-btn" data-auto-flow-tick>立即执行一次（测试生成）</button>':''}<span class="auto-muted">环境安全阀：${data?.valveOpen?'已开启（生产已启用任务到期真实发送）':'未开启（sendMode=real 的任务到点记 blocked，不会发送）'}</span></div>${data?.mockHint?`<p class="refresh-note">${esc(data.mockHint)}</p>`:''}`;
 host.onchange=event=>{const select=event.target.closest('[data-auto-flow-filter]');if(!select)return;autoFlow.filters[select.dataset.autoFlowFilter]=select.value;autoFlow.offset=0;renderAutomationFlow();};
}
function drawAutoFlowBody(data,message){
 const host=$('#autoFlowBody');if(!host)return;
 const runs=Array.isArray(data?.runs)?data.runs:[];
 const status=`<p class="auto-list-status" role="status" aria-live="polite">${esc(message||'')}</p>`;
 if(!runs.length){
  host.innerHTML=`<div class="empty">当前筛选下还没有通晒流水。任务到点执行（或最高管理员点「立即执行一次」测试生成）后会在这里逐条出现。</div>${status}`;
  return;
 }
 const runHtml=run=>{
  const cards=(run.cardGroups||[]).flatMap(group=>(group.cards||[]).map(card=>({...card,kindLabel:group.label||card.kindLabel})));
  const rows=cards.length?`<div class="table-wrap"><table><thead><tr><th>卡片类型</th><th>接收人</th><th>指标</th><th>目标周期</th><th>状态</th><th>cardMsgId</th><th>失败 / 跳过原因</th></tr></thead><tbody>${cards.map(card=>`<tr><td>${esc(card.kindLabel||card.kind)}</td><td>${esc(card.recipient)}</td><td>${esc((card.metricIds||[]).map(autoMetricName).join('、')||'—')}</td><td>${esc(card.targetPeriodKey||'')}</td><td>${esc(autoCardStateLabel(card.state))}${card.mock?' · 测试生成':''}</td><td>${card.cardMsgId?`<code>${esc(card.cardMsgId)}</code> <button type="button" class="ghost-btn" data-auto-copy="${esc(card.cardMsgId)}">复制</button>`:'—'}</td><td>${esc(card.error||card.reason||'')}</td></tr>`).join('')}</tbody></table></div>`:'<p class="refresh-note">本次运行没有生成卡片。</p>';
  const skipped=(run.skipped||[]).length?`<details class="auto-service-note"><summary>本轮跳过的方案（${run.skipped.length}）</summary><ul>${run.skipped.map(item=>`<li>${esc(item.metricName)}${item.objectId?`（${esc(item.objectName)}）`:''}：${esc(item.reason)}</li>`).join('')}</ul></details>`:'';
  return `<article class="refresh-tile auto-run"><header><h4>${esc(run.scheduleName||run.scheduleId||'通晒任务')}</h4><span class="badge ${run.state==='sent'?'good':''}">${esc(autoFlowStateLabel(run.state))}</span><span class="badge">${esc(autoModeLabel(run.mode))}</span></header><p class="auto-schedule-line"><b>${esc(new Date(run.at).toLocaleString('zh-CN',{hour12:false}))}</b><span>目标周期 ${esc((run.targetPeriodKeys||[]).join('、')||'—')} · 配置指标 ${(run.metricIds||[]).length} 项 · 发送模式 ${run.sendMode==='mock'?'测试生成':'真实发送'}</span></p>${run.reason?`<p class="wf-info">${esc(run.reason)}</p>`:''}${rows}${skipped}</article>`;
 };
 const limit=data.limit||autoFlow.limit,total=data.total||0;
 host.innerHTML=`${runs.map(runHtml).join('')}<div class="wf-pagination"><button type="button" class="ghost-btn" data-auto-flow-prev ${data.offset>0?'':'disabled'}>上一页</button><span>第 ${Math.floor((data.offset||0)/limit)+1} / ${Math.max(1,Math.ceil(total/limit))} 页 · 共 ${total} 次任务运行 · 本页 ${data.deliveryCount||0} 条投递</span><button type="button" class="ghost-btn" data-auto-flow-next ${data.hasMore?'':'disabled'}>下一页</button></div>${status}`;
}







