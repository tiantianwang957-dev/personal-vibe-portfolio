// One administrative workspace: diagnosis, definitions, metric editing, data maintenance and history.
let managementState = null, managementSequence = 0, auditOffset = 0, accessOffset = 0, accessState = null, selectedMetricId = null;
const allObjects = c => ['regions', 'supervisors', 'stores'].flatMap(k => c[k] || []);
// v3.5.94（步骤15.8）：管理子 Tab **由权限分别生成**——每一项都走服务端能力矩阵，
// 不再「有 metrics.view 就一次性放出诊断/规则/维护三项」。
//   指标诊断：metrics.view（owner／管理员／战区长／产品／业务）
//   指标判断规则：仅最高权限负责人（rules.edit）
//   指标与数据维护：data.edit（owner／管理员／产品／业务；战区长没有）
//   指标修改记录 / 数据修改记录：各自的审计权限
const managementLabels = () => ({ ...(managementCapability('diagnosis')?{diagnosis: '指标诊断'}:{}), ...(managementCapability('rulesEdit')?{rules: '指标判断规则'}:{}), ...(managementCapability('maintenance')?{maintenance: '指标与数据维护'}:{}), ...(managementCapability('metricAudit') ? { metricAudit: '指标修改记录' } : {}), ...(managementCapability('dataAudit') ? { dataAudit: '数据修改记录' } : {}) });
function adminMessage(text, error = false) { const n = $('#managementMessage'); n.textContent = text; n.classList.toggle('error', error); }
async function getManagementState() {
  // 普通会话（战区长／产品／业务指标负责人）也读这条目录接口：服务端按 metrics.view 放行，
  // 不下发管理员口径的维护/审计计数。前端不再要求必须是管理员会话。
  const state = await api(catalogQuery('/api/admin/catalog'));
  managementState = state; return state;
}
async function renderManagement() {
  // 只要服务端矩阵给了指标管理里的任意一个子 Tab（含普通角色的「指标诊断」）就渲染，
  // 不再用「必须是管理员会话」把产品／业务／战区长挡在门外（步骤15.9）。
  if (!Object.keys(managementLabels()).length) return;
  const sequence = ++managementSequence, labels = managementLabels();
  ++auditSequence;
  if (!labels[managementTab]) managementTab = Object.keys(labels)[0]||'diagnosis';
  $('#managementTabs').innerHTML = Object.entries(labels).map(([key, label]) => `<button class="${managementTab === key ? 'active' : ''}" data-management-tab="${key}">${label}</button>`).join('');
  $$('[data-management-panel]').forEach(n => n.hidden = n.dataset.managementPanel !== (['metricAudit','dataAudit'].includes(managementTab)?'audit':managementTab));
  adminMessage('');
  if (managementTab === 'diagnosis') { renderDiagnosis(); return; }
  if (managementTab === 'rules') { renderScopedConfig('rules').catch(e=>adminMessage(e.message,true)); return; }
  try {
    if (['metricAudit','dataAudit'].includes(managementTab)) { const nextScope=managementTab==='metricAudit'?'metric':'data';if(auditScope!==nextScope){auditScope=nextScope;auditType=nextScope;auditOffset=0;} await renderAudit(); return; }
    if (managementTab === 'access') { await renderAccessManagement(); return; }
    const state = await getManagementState(); if (sequence !== managementSequence) return;
    if (managementTab === 'maintenance'){renderMaintenance(state);}
  } catch (e) { if (sequence === managementSequence) adminMessage(e.message, true); }
}
// 普通角色（产品／业务指标负责人）在指标管理里只能操作**本人负责的指标**：
// 诊断与维护共用一个可见集合，范围由服务端 managementMatrix.metricScope 给出（步骤15.5）。
function managementMetrics(c) { return managementVisibleMetrics(c?.metrics || []); }
function renderMaintenance(c) {
  const scoped = managementMetrics(c);
  if (!scoped.some(m => m.id === selectedMetricId)) selectedMetricId = scoped.find(m => m.enabled)?.id || scoped[0]?.id || null;
  renderDataAdmin(c); renderMetricAdmin(c); renderSelectedMetric(c); applyMaintenancePermissions();
}
function renderMetricAdmin(c) {
  const metrics = managementMetrics(c);
  $('#metricAdminList').innerHTML = metrics.length ? metrics.map(m => `<article class="maintenance-metric-item ${m.id === selectedMetricId ? 'active' : ''}"><button class="maintenance-metric-select" type="button" data-select-metric="${esc(m.id)}"><span><b>${esc(m.name)}</b><small>${esc(m.domain)} · ${esc(m.direction)} · ${m.unit === '%' ? '%' : '数值'}</small></span><span class="badge ${m.enabled ? 'direct' : 'missing'}">${m.enabled ? '启用' : '停用'}</span></button><button class="ghost-btn" type="button" data-edit-metric="${esc(m.id)}">编辑</button></article>`).join('') : '<div class="empty">当前角色名下没有可维护的指标。指标归属请在「申请角色」或「人员配置」维护。</div>';
}
function renderSelectedMetric(c) {
  const m = c.metrics.find(item => item.id === selectedMetricId);
  $('#selectedMetricTitle').textContent = m ? m.name : '尚未选择指标';
  $('#selectedMetricMeta').textContent = m ? `${m.domain} · ${m.level || '待维护'} · ${m.direction} · ${m.unit === '%' ? '百分比' : '数值'} · ${m.id}` : '请从左侧选择指标';
  $('#selectedMetricDefinition').textContent = m?.definition || '暂无指标口径。';
  $('#selectedMetricStatus').textContent = m?.enabled ? '已启用' : '已停用';
  $('#selectedMetricStatus').className = `badge ${m?.enabled ? 'direct' : 'missing'}`;
  $('#editSelectedMetric').disabled = !m;
}
function updateDataMaintenanceAvailability() {
  const m = managementMetrics(managementState).find(item => item.id === selectedMetricId);
  const enabled = Boolean(m?.enabled);
  $('#dataSaveButton').disabled = !enabled || !managementCapability('metricEdit');
  $('#dataMaintenanceStatus').textContent = enabled ? '当前指标已启用。保存后会更新对应月份的看板、综合分与排名，不会修改已发京ME卡片。' : '当前指标已停用，只能查看定义；如需补录数据，请先在“编辑指标定义”中启用该指标。';
  $('#dataMaintenanceStatus').classList.toggle('error', !enabled);
}
function selectMaintenanceMetric(id, resetForm = true) {
  if (!managementMetrics(managementState).some(m => m.id === id)) return;
  selectedMetricId = id; $('#dataMetric').value = id;
  if (resetForm) { $('#dataEditValue').value = ''; $('#dataEditReason').value = ''; $('#dataMissing').checked = false; $('#dataEditValue').disabled = false; }
  renderMetricAdmin(managementState); renderSelectedMetric(managementState); updateDataMaintenanceAvailability(); updateCurrentValue(); applyMaintenancePermissions();
}
async function openMetricEditor(id) {
  if (id && !canDo('metrics.edit')) { adminMessage('已有指标定义仅最高权限管理员可修改', true); return; }
  if (!id && !managementCapability('metricCreate')) { adminMessage('当前账号不能新增指标', true); return; }
  try {
    const state = await getManagementState(), old = state.metrics.find(m => m.id === id);
    const m = old || { id: `metric_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`, name: '', domain: '业务指标', direction: '正向', unit: '%', enabled: true, periodTypes:['month'], state: 'missing', definition: '', formula: '', evidence: '', risk: '', level: '战区/督导/门店', rectifyRoles:['product','business','region'], product: '', dataSource: '',acquisitionMode:'暂未配置',sourceTables:'',applicableRoles:['product','business','region','viewer'] };
    const form = $('#metricEditForm'); form.dataset.create = String(!old); form.dataset.revision = state.revision;
    $('#metricEditTitle').textContent = old ? `编辑指标 · ${old.name}` : '新增指标';
    const sourceEditable=pushSession?.erp==='demo.owner';
    $('#metricEditFields').innerHTML = `<div class="admin-form-grid"><label>指标ID<input class="control" name="id" required maxlength="64" value="${esc(m.id)}" ${old ? 'readonly' : ''}></label><label>指标名称<input class="control" name="name" required maxlength="60" value="${esc(m.name)}"></label><label>指标域<input class="control" name="domain" required maxlength="80" value="${esc(m.domain)}" list="knownDomains"><datalist id="knownDomains">${[...new Set(state.metrics.map(x => x.domain))].map(d => `<option value="${esc(d)}"></option>`).join('')}</datalist></label><label>展示层级<select class="control" name="level">${['战区/督导/门店', '战区/督导', '战区/门店', '督导/门店', '战区', '督导', '门店'].map(v => `<option value="${v}" ${(m.level || '战区/督导/门店') === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label><fieldset class="full period-type-checks"><legend>整改任务角色（可多选）</legend>${[['product','产品负责人'],['business','业务指标负责人'],['region','战区长']].map(([key,label])=>`<label><input type="checkbox" name="rectifyRoles" value="${key}" ${(m.rectifyRoles||(m.priority==='一般'?[]:['product','business','region'])).includes(key)?'checked':''}>${label}</label>`).join('')}<small>勾选的角色在指标需整改时生成任务；与下方全平台展示权限分别控制。</small></fieldset><label>取数方式<select class="control" name="acquisitionMode" ${sourceEditable?'':'disabled'}>${['底表直接取数','系统计算','暂未配置'].map(v=>`<option ${m.acquisitionMode===v?'selected':''}>${v}</option>`).join('')}</select>${sourceEditable?'':`<input type="hidden" name="acquisitionMode" value="${esc(m.acquisitionMode||'暂未配置')}">`}</label><label>数据来源表<input class="control" name="sourceTables" maxlength="500" value="${esc(m.sourceTables||m.dataSource||'')}" ${sourceEditable?'':'readonly'} placeholder="例如：表1、表2"></label><fieldset class="full period-type-checks"><legend>涉及角色（勾选后该角色可在全平台查看本指标）</legend>${[['product','产品'],['business','业务'],['region','战区'],['viewer','普通角色']].map(([key,label])=>`<label><input type="checkbox" name="applicableRoles" value="${key}" ${(m.applicableRoles||['product','business','region','viewer']).includes(key)?'checked':''}>${label}</label>`).join('')}<button type="button" class="ghost-btn" data-metric-role-all>全选</button></fieldset><fieldset class="full period-type-checks"><legend>适用时间口径</legend>${[['week','周度'],['month','月度'],['snapshot','最近一天']].map(([key,label])=>`<label><input type="checkbox" name="periodTypes" value="${key}" ${(m.periodTypes||[]).includes(key)?'checked':''}>${label}</label>`).join('')}</fieldset><label>方向<select class="control" name="direction"><option ${m.direction === '正向' ? 'selected' : ''}>正向</option><option ${m.direction === '负向' ? 'selected' : ''}>负向</option><option ${m.direction === '正向观察' ? 'selected' : ''}>正向观察</option></select></label><label>单位<select class="control" name="unit" ${old ? 'disabled' : ''}><option value="%" ${m.unit === '%' ? 'selected' : ''}>百分比（使用率）</option><option value="number" ${m.unit === 'number' ? 'selected' : ''}>数值</option></select>${old ? `<input type="hidden" name="unit" value="${esc(m.unit)}">` : ''}</label><input type="hidden" name="state" value="${esc(m.state||'missing')}"><label class="full">指标口径<textarea class="control" name="definition" rows="3" required maxlength="2000">${esc(m.definition)}</textarea></label><label class="full">计算公式（文字说明，不执行代码）<textarea class="control" name="formula" rows="2" maxlength="2000">${esc(m.formula)}</textarea></label><label>现有数据证据<textarea class="control" name="evidence" rows="2" maxlength="2000">${esc(m.evidence)}</textarea></label><label>缺口与风险<textarea class="control" name="risk" rows="2" maxlength="2000">${esc(m.risk)}</textarea></label><label class="checkbox-label"><input name="enabled" type="checkbox" ${m.enabled ? 'checked' : ''}>启用指标（取消勾选即停用，保留历史）</label><label class="full">修改原因<textarea class="control" name="reason" rows="2" required maxlength="300" placeholder="说明新增、改口径或停用的业务原因"></textarea></label></div>`;
    $('#metricEditFields [data-metric-role-all]').onclick=()=>$('#metricEditFields').querySelectorAll('[name=applicableRoles]').forEach(box=>box.checked=true);
    $('#metricEditMessage').textContent = ''; $('#metricEditDialog').showModal();
  } catch (e) { adminMessage(e.message, true); }
}
function maintenancePeriod(){return {periodType:$('#dataEditPeriodType').value,periodKey:$('#dataEditPeriodKey').value.trim()};}
function renderMaintenancePeriod(c){const type=c.periodType||currentPeriodType,key=c.periodKey||currentPeriodKey;$('#dataEditPeriodType').value=type;$('#dataEditPeriodKey').value=key;const items=c.periods?.[type]||[];$('#knownPeriods').innerHTML=items.map(p=>`<option value="${esc(p.periodKey)}">${esc(p.periodLabel)}</option>`).join('');$('#dataEditPeriodHint').textContent=type==='week'?'填写连续7天：YYYY-MM-DD_YYYY-MM-DD；默认按平台周规则。':type==='month'?'填写 YYYY-MM，例如 2026-09。':'填写实际全量快照的数据日期 YYYY-MM-DD。';}
function renderDataAdmin(c) {
  $('#dataObjectLevel').value ||= 'store'; fillDataObjects(c);
  // 指标下拉只列本人可维护的指标（战区长没有维护入口，不会走到这里）。
  $('#dataMetric').innerHTML = managementMetrics(c).map(m => `<option value="${esc(m.id)}">${esc(m.name)}${m.enabled ? '' : '（已停用）'} · ${m.unit === '%' ? '%' : '数值'}</option>`).join('');
  if (selectedMetricId) $('#dataMetric').value = selectedMetricId;
  selectedMetricId = $('#dataMetric').value || selectedMetricId;
  renderMaintenancePeriod(c);$('#dataRevision').value=c.revision;
  $('#dataEditValue').value = ''; $('#dataEditReason').value = ''; $('#dataMissing').checked = false; $('#dataEditValue').disabled = false;
  $('#dataEditMessage').textContent = ''; updateCurrentValue(); updateDataMaintenanceAvailability();
  // 普通会话不下发管理员口径的累计维护/审计计数（服务端已剔除），这里给中性说明而不是渲染 undefined。
  $('#dataAdminCounts').textContent = Number.isFinite(c.overrideCount)
    ? `累计维护 ${c.overrideCount} 个指标值 · 手动改数 ${c.auditCounts?.manual ?? 0} 次 · 自动导入 ${c.auditCounts?.automatic_import ?? 0} 批。各层级独立，不自动汇总；最新成功导入可覆盖人工当前值，但保留历史记录。`
    : '补录与修正只作用于本人负责的指标，逐次留痕；各层级独立，不自动汇总。';
}
function fillDataObjects(c = managementState) {
  if (!c) return;
  const key = { region: 'regions', supervisor: 'supervisors', store: 'stores' }[$('#dataObjectLevel').value];
  $('#dataObject').innerHTML = c[key].map(r => `<option value="${esc(r.id)}">${esc(r.name)}${r.region ? ' · ' + esc(r.region) : ''}</option>`).join('');
}
function updateCurrentValue() {
  if (!managementState) return;
  const r = allObjects(managementState).find(r => r.id === $('#dataObject').value), m = managementState?.metrics.find(m => m.id === $('#dataMetric').value);
  const chosen=maintenancePeriod(),same=chosen.periodType===managementState?.periodType&&chosen.periodKey===managementState?.periodKey;$('#currentDataValue').textContent=same?`当前值：${formatMetric(r?.values?.[m?.id],m)}`:'周期已切换，请先点“读取该周期当前值”，避免覆盖未知数值。';
  $('#dataEditValue').max = m?.unit === '%' ? '100' : '1000000000000';
  $('#dataValueHint').textContent = m?.unit === '%' ? '百分比填80表示80%；0.8表示0.8%。缺数请勾选“标记缺数”。' : '按实际数值填写；缺数请勾选“标记缺数”，不要用0代替。';
}
let auditType = 'metric', auditScope = 'metric', auditSequence = 0;
const auditTypeLabels = {data: '全部数据记录', all: '全部记录', manual: '手动改数', automatic_import: '自动导入', metric: '指标配置', import: '历史批量维护', other: '其他历史记录'};
async function renderAudit() {
  const scope=auditScope, permission=scope==='metric'?'metrics.audit':'data.audit';
  if(!canDo(permission)){clearRestrictedAudit();return;}
  const sequence = ++auditSequence;
  if(scope==='metric')auditType='metric';
  else if(!['data','manual','automatic_import','import','other'].includes(auditType))auditType='data';
  $('#auditTitle').textContent=scope==='metric'?'指标修改记录':'数据修改记录';
  $('#auditHint').textContent=scope==='metric'?'指标定义、口径与启停配置的变更；不包含数据改数。':'仅平台负责人及最高权限管理员可查看；人工修改与自动导入分别留痕。';
  $('#auditTypeField').hidden=scope==='metric';
  $('#auditType').innerHTML=(scope==='metric'?['metric']:['data','manual','automatic_import','import','other']).map(t=>`<option value="${t}">${auditTypeLabels[t]}</option>`).join('');
  $('#auditType').value=auditType;
  $('#auditSummary').textContent='';$('#auditPage').textContent='';
  $('#auditPrev').disabled = true; $('#auditNext').disabled = true;
  $('#auditList').innerHTML = '<div class="empty" role="status">正在读取记录…</div>';
  try {
    const data = await api(`/api/admin/audit?offset=${auditOffset}&type=${encodeURIComponent(auditType)}`);
    if (sequence !== auditSequence || scope!==auditScope || !canDo(permission)) return;
    auditOffset = data.offset;
    const counts = data.counts || {};
    $('#auditSummary').textContent = scope==='metric'?`指标配置变更 ${counts.metric ?? 0} 次。`:`手动改数 ${counts.manual ?? 0} 次 · 自动导入 ${counts.automatic_import ?? 0} 批。自动导入不计手动改数；不包含指标配置记录。`;
    $('#auditList').innerHTML = data.entries.length ? data.entries.map(a => {
      const title = auditTypeLabels[a.type] || '其他历史记录';
      const actor = a.type === 'automatic_import' ? 'Codex 自动导入服务' : a.actor;
      const header = `<header><b>${esc(title)}</b><span>${esc(actor || '历史来源未记录')} · ${esc(new Date(a.at).toLocaleString('zh-CN'))}</span></header>`;
      if (a.type === 'metric') return `<article class="audit-entry">${header}<p>${esc(a.after?.name || a.metricId)} · ${a.after?.enabled ? '启用' : '停用'}</p><p>原因：${esc(a.reason)}</p><details><summary>变更前后口径与配置</summary><pre>${esc(JSON.stringify({before: a.before, after: a.after}, null, 2))}</pre></details></article>`;
      const changes = a.changes || [];
      const batch = a.type === 'automatic_import' ? `<p>批次：${esc(a.batchId)} · 接收 ${a.appliedCount??changes.length} 项 · 数值变化 ${a.changedCount ?? changes.length} 项 · 覆盖人工当前值 ${a.replacedManualCount ?? 0} 项</p><p>导入说明：${esc(a.reason)}。历史人工记录不删除。</p>` : `<p>${changes.length} 项数值变更</p>`;
      return `<article class="audit-entry">${header}${batch}${a.snapshotBatch?`<p>下方仅显示前25项；全部逐值和对象关系变更已分片留存。</p><button type="button" data-import-audit="${esc(a.snapshotBatch)}">查看全部逐值记录</button><button type="button" data-import-objects="${esc(a.snapshotBatch)}">查看对象归属变更</button><div class="import-audit-pages"></div>`:''}<details><summary>查看明细与原因</summary><div class="table-wrap"><table><thead><tr><th>月份 / 对象</th><th>指标</th><th>原值 → 新值</th><th>原因</th></tr></thead><tbody>${changes.map(c => `<tr><td>${esc(c.month)} / ${esc(c.objectName)}</td><td>${esc(c.metricName)}</td><td>${formatMetric(c.before, c)} → ${formatMetric(c.value, c)}</td><td>${esc(c.reason)}</td></tr>`).join('')}</tbody></table></div></details></article>`;
    }).join('') : `<div class="empty">暂无${esc(auditTypeLabels[auditType])}。自动导入与人工修改分别留痕。</div>`;
    for(const button of $$('#auditList [data-import-audit],#auditList [data-import-objects]'))button.onclick=()=>loadImportAudit(button,0);
    $('#auditPage').textContent = `${data.total} 条${auditType === 'all' ? '记录' : auditTypeLabels[auditType]} · 第${Math.floor(auditOffset / 25) + 1}页`;
    $('#auditPrev').disabled = auditOffset === 0;
    $('#auditNext').disabled = auditOffset + 25 >= data.total;
  } catch (error) {
    if (sequence !== auditSequence || !canDo(permission)) return;
    $('#auditList').innerHTML = `<div class="empty" role="alert">读取记录失败：${esc(error.message)}。请重新选择分类重试。</div>`;
    $('#auditPage').textContent = '未读取到记录';
  }
}
$('#auditType').onchange = e => { if(auditScope!=='data'||!canDo('data.audit'))return; auditType = e.target.value; auditOffset = 0; renderAudit(); };
$('#managementTabs').onclick = e => { const b = e.target.closest('[data-management-tab]'); if (b) { managementTab = b.dataset.managementTab; renderManagement(); } };
$('#addMetric').onclick = () => openMetricEditor();
$('#metricAdminList').onclick = e => { const edit = e.target.closest('[data-edit-metric]'); if (edit) { openMetricEditor(edit.dataset.editMetric); return; } const pick = e.target.closest('[data-select-metric]'); if (pick) selectMaintenanceMetric(pick.dataset.selectMetric); };
$('#editSelectedMetric').onclick = () => { if (selectedMetricId) openMetricEditor(selectedMetricId); };
$('#metricEditForm').onsubmit = async e => {
  e.preventDefault(); const form = e.target, raw = Object.fromEntries(new FormData(form)); raw.enabled = form.elements.enabled.checked;raw.periodTypes=[...form.querySelectorAll('[name=periodTypes]:checked')].map(n=>n.value);raw.applicableRoles=[...form.querySelectorAll('[name=applicableRoles]:checked')].map(n=>n.value);raw.rectifyRoles=[...form.querySelectorAll('[name=rectifyRoles]:checked')].map(n=>n.value);
  if (!raw.enabled && !confirm('停用后，此指标将从当前看板、评分和新卡片中移除；历史数据与已发卡片保持不变。确定停用？')) return;
  const button = e.submitter; button.disabled = true;
  try {
    await api('/api/admin/metrics', { method: 'PUT', body: JSON.stringify({ revision: Number(form.dataset.revision), create: form.dataset.create === 'true', metric: raw, reason: raw.reason }) });
    selectedMetricId = raw.id; $('#metricEditDialog').close(); await loadCatalog(); await renderManagement(); adminMessage(form.dataset.create === 'true' && pushSession.role !== 'admin' ? '业务指标已新增并留痕。请到“人员配置”把该指标分配给产品指标负责人或业务指标负责人；分配后即可在本人指标范围中维护数据。' : '指标已保存，本页面已加载新配置；其他已打开的页面需刷新。口径文字不自动重算数值，已发卡片保持原快照。');
  } catch (error) { $('#metricEditMessage').textContent = error.message; } finally { button.disabled = false; }
};
$$('[data-close-metric-dialog]').forEach(b => b.onclick = () => $('#metricEditDialog').close());
$('#dataObjectLevel').onchange = () => { fillDataObjects(); updateCurrentValue(); };
$('#dataObject').onchange=updateCurrentValue;$('#dataMetric').onchange=e=>selectMaintenanceMetric(e.target.value);$('#dataEditPeriodType').onchange=()=>{const type=$('#dataEditPeriodType').value,first=managementState?.periods?.[type]?.[0];$('#dataEditPeriodKey').value=first?.periodKey||'';renderMaintenancePeriod({...managementState,periodType:type,periodKey:$('#dataEditPeriodKey').value});updateCurrentValue();};$('#dataEditPeriodKey').oninput=updateCurrentValue;
$('#readCurrentMonth').onclick = async () => {
  try {
    const chosen=maintenancePeriod(),c=await api(catalogQuery('/api/admin/catalog',chosen.periodType,chosen.periodKey));
    if (pushSession.role !== 'admin') return; managementState = c; $('#dataRevision').value = c.revision; updateCurrentValue();
  } catch (error) { $('#dataEditMessage').textContent = error.message; }
};
$('#dataMissing').onchange = e => { $('#dataEditValue').disabled = e.target.checked; $('#dataEditValue').required = !e.target.checked; };
$('#dataEditForm').onsubmit = async e => {
  e.preventDefault(); const button = e.submitter; button.disabled = true;
  try {
    const scopedMetric=managementMetrics(managementState).find(m => m.id === selectedMetricId);
    if(!scopedMetric)throw Error('该指标不在本人负责范围内，不能补录或修正');
    if (!scopedMetric.enabled) throw Error('当前指标已停用，请先启用后再补录数据');
const chosen=maintenancePeriod();if(chosen.periodType!==managementState.periodType||chosen.periodKey!==managementState.periodKey)throw Error('请先读取该周期当前值，再提交修改');if(!scopedMetric.periodTypes?.includes(chosen.periodType))throw Error('该指标不支持当前时间口径');
    const value = $('#dataEditValue').value, missing = $('#dataMissing').checked;
    if (!confirm('保存后将更新该月看板和全国排名，并留存修改记录；不会修改已发卡片。确认保存？')) return;
    await api('/api/admin/values', { method: 'PUT', body: JSON.stringify({ revision: Number($('#dataRevision').value), periodType:chosen.periodType,periodKey:chosen.periodKey, level: $('#dataObjectLevel').value, objectId: $('#dataObject').value, metricId: $('#dataMetric').value, value, missing, reason: $('#dataEditReason').value }) });
    await loadCatalog(chosen);await renderManagement();$('#dataEditMessage').textContent='已保存并留痕，当前周期的数据与排名已更新；已发卡片保持原快照，各层级不自动汇总。';
  } catch (error) { $('#dataEditMessage').textContent = error.message; } finally { button.disabled = false; }
};
$('#auditPrev').onclick = () => { auditOffset = Math.max(0, auditOffset - 25); renderAudit(); }; $('#auditNext').onclick = () => { auditOffset += 25; renderAudit(); };

const accessLevelNames = { admin: '普通管理员', permission_admin: '权限管理员', owner: '最高权限负责人' };
function accessLevelOptions(selected = 'admin') {
  const allowed = selected === 'owner' ? ['owner'] : ['admin'];
  return allowed.map(levelName => `<option value="${levelName}" ${levelName === selected ? 'selected' : ''}>${accessLevelNames[levelName]}</option>`).join('');
}
function resetAccessForm() {
  $('#accessFormTitle').textContent = '新增管理员'; $('#accessErp').readOnly = false; $('#accessErp').value = '';
  $('#accessLevel').innerHTML = accessLevelOptions(); $('#accessActive').value = 'true'; $('#accessReason').value = ''; $('#accessMessage').textContent = '';
  $('#accessRevision').value = accessState?.revision ?? '';
  renderPermissionChecks([]);
}
function renderAccessMembers(state) {
  const canPrivileged = state.capabilities.canManagePrivilegedAdmins;
  $('#accessSummary').textContent = `${state.members.filter(m => m.active).length} 个启用账号 · 按人勾选操作权限；指标定义、判断规则与管理权限仅最高权限管理员可改。`;
  $('#accessMemberList').innerHTML = `<div class="table-wrap"><table><thead><tr><th>ERP账号</th><th>级别</th><th>状态</th><th>最近维护</th><th>操作</th></tr></thead><tbody>${state.members.map(member => {
    const editable = canPrivileged || member.level === 'admin';
    return `<tr><td><b>${esc(member.erp)}</b>${member.erp === state.passwordStewardErp ? '<small class="cell-ranks">高权限密码维护人</small>' : ''}</td><td>${esc(member.levelName || accessLevelNames[member.level])}</td><td>${member.active ? '<span class="badge direct">启用</span>' : '<span class="badge missing">停用</span>'}</td><td>${esc(member.updatedBy || member.createdBy || '')}<small class="cell-ranks">${esc(new Date(member.updatedAt || member.createdAt).toLocaleString('zh-CN'))}</small></td><td>${editable ? `<button class="ghost-btn" data-edit-access="${esc(member.erp)}">编辑</button>` : '<small>仅负责人可调整</small>'}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function renderAccessAudit(state) {
  const actionNames = { member_added: '新增管理员', member_updated: '调整管理员', standard_password_changed: '修改普通管理员密码', privileged_password_changed: '修改高权限密码' };
  $('#accessAuditList').innerHTML = state.audit.length ? state.audit.map(entry => `<article class="audit-entry"><header><b>${esc(actionNames[entry.action] || entry.action)}</b><span>${esc(entry.actor)} · ${esc(new Date(entry.at).toLocaleString('zh-CN'))}</span></header><p>对象：${esc(entry.target)} · 原因：${esc(entry.reason)}</p>${entry.type === 'member' ? `<small>${entry.before ? `${esc(accessLevelNames[entry.before.level])} / ${entry.before.active ? '启用' : '停用'} → ` : ''}${esc(accessLevelNames[entry.after.level])} / ${entry.after.active ? '启用' : '停用'}</small>` : '<small>密码内容不记录，只保留变更事实。</small>'}</article>`).join('') : '<div class="empty">尚无权限变更记录。</div>';
  $('#accessAuditPage').textContent = `${state.auditTotal} 条记录 · 第${Math.floor(accessOffset / 25) + 1}页`;
  $('#accessAuditPrev').disabled = accessOffset === 0; $('#accessAuditNext').disabled = accessOffset + 25 >= state.auditTotal;
}
async function renderAccessManagement() { if (typeof renderRefreshAccess === 'function') return renderRefreshAccess(); }

$('#newAdminMember').onclick = resetAccessForm;
$('#accessMemberList').onclick = event => {
  const button = event.target.closest('[data-edit-access]'); if (!button || !accessState) return;
  const member = accessState.members.find(item => item.erp === button.dataset.editAccess); if (!member) return;
  $('#accessFormTitle').textContent = `编辑管理员 · ${member.erp}`; $('#accessErp').value = member.erp; $('#accessErp').readOnly = true;
  $('#accessLevel').innerHTML = accessLevelOptions(member.level); $('#accessActive').value = String(member.active); $('#accessReason').value = ''; $('#accessMessage').textContent = '';
  $('#accessRevision').value = accessState.revision;
  renderPermissionChecks(member.permissions || [], member.erp === 'demo.owner');
};
$('#accessMemberForm').onsubmit = async event => {
  event.preventDefault(); const button = event.submitter; button.disabled = true; $('#accessMessage').textContent = '';
  try {
    accessState = await api('/api/admin/access/member', { method: 'PUT', body: JSON.stringify({ revision: Number($('#accessRevision').value), erp: $('#accessErp').value, level: $('#accessLevel').value, active: $('#accessActive').value === 'true', reason: $('#accessReason').value, permissions: $$('#accessPermissionChecks input:checked').map(n=>n.value) }) });
    renderAccessMembers(accessState); renderAccessAudit(accessState); resetAccessForm(); $('#accessMessage').textContent = '权限变更已保存并留痕。';
  } catch (error) { $('#accessMessage').textContent = error.message; }
  finally { button.disabled = false; }
};
$('#accessAuditPrev').onclick = () => { accessOffset = Math.max(0, accessOffset - 25); renderAccessManagement(); };
$('#accessAuditNext').onclick = () => { accessOffset += 25; renderAccessManagement(); };

// real-data-integration-v1

async function loadImportAudit(button,offset){
 if(!canDo('data.audit')||auditScope!=='data')return;const sequence=auditSequence;
 const target=button.parentElement.querySelector('.import-audit-pages'),batch=button.dataset.importAudit||button.dataset.importObjects,objects=!!button.dataset.importObjects;
 const requestId=String(Date.now())+Math.random();target.dataset.requestId=requestId;button.disabled=true;target.textContent='正在读取完整记录…';
 try{
  const page=await api(`/api/admin/import-audit?batchId=${encodeURIComponent(batch)}&offset=${offset}&objects=${objects}`);
  if(target.dataset.requestId!==requestId||sequence!==auditSequence||!canDo('data.audit')||auditScope!=='data')return;
  const rows=page.changes.map(c=>objects?`<tr><td>${esc(c.objectId)}</td><td>${esc(c.level)}</td><td>${esc(JSON.stringify(c.before))}</td><td>${esc(JSON.stringify(c.after))}</td></tr>`:`<tr><td>${esc(c.month)} / ${esc(c.objectName)}</td><td>${esc(c.metricName)}</td><td>${formatMetric(c.before,c)}</td><td>${formatMetric(c.value,c)}</td></tr>`).join('');
  target.innerHTML=`<p>共 ${page.total} 项 · 本页 ${page.offset+1}–${page.offset+page.changes.length}</p><div class="table-wrap"><table><thead><tr><th>对象</th><th>${objects?'层级':'指标'}</th><th>原值</th><th>新值</th></tr></thead><tbody>${rows}</tbody></table></div><div class="pager"><button type="button" data-prev ${page.offset===0?'disabled':''}>上一页</button><button type="button" data-next ${page.offset+100>=page.total?'disabled':''}>下一页</button></div>`;
  target.querySelector('[data-prev]').onclick=()=>loadImportAudit(button,page.offset-100);target.querySelector('[data-next]').onclick=()=>loadImportAudit(button,page.offset+100);
 }catch(error){if(target.dataset.requestId===requestId)target.textContent='读取失败：'+error.message;}finally{button.disabled=false;}
}

function clearRestrictedAudit(){
 if(pushSession.role==='admin'&&(auditScope==='data'?canDo('data.audit'):canDo('metrics.audit')))return;
 ++auditSequence;
 for(const id of ['auditList','auditSummary','auditPage']){const node=document.getElementById(id);if(node)node.textContent='';}
 if(!canDo('data.audit'))document.querySelector('[data-management-tab="dataAudit"]')?.remove();
 if(!canDo('metrics.audit'))document.querySelector('[data-management-tab="metricAudit"]')?.remove();
 const panel=document.querySelector('[data-management-panel="audit"]');if(panel)panel.hidden=true;
}
// compact-audit-v1

// 周周期规则已迁入「我的管理权限 → 专属设置」（renderOwnerCalendar），
// 指标与数据维护面板不再渲染该卡片，也不再监听旧日历就绪事件。
// period-management-ui-v1
