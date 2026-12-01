// 使用监控 —— 行动口径前端增量（v3.5.100）
// 本文件必须在 /usage-monitor.js 之后加载：它用同名全局函数覆盖渲染实现，
// 从而在「不新建一级页面、不改现有区块顺序」的前提下完成手册第 4 节的页面最小改动。
//
// 覆盖清单：
//   usageCardsHtml       → 七张行动卡（应行动 / 查看详情 / 提交 / 待审核 / 已审核 / 未提交 / 逾期）
//   usageDonutsHtml      → 三个环形图（查看详情率 / 反馈提交率 / 审核完成率）
//   usageCardTypesHtml   → 卡片类型对比（整行可点击下钻；不适用字段显示 —，不填无意义的 0）
//   usagePeopleHtml      → 人员明细（保留三个切列；ERP 可点击下钻；按最近有效动作时间倒序）
//   usageDrawerHtml      → 统一右侧抽屉（page / action / bucket / cardtype / erp）
//
// 口径（不可回退）：
//   · 历史业务数据来自「数据与行动」的全部历史记录；隐藏任务实时排除、恢复后实时加入；群聊完全不计入。
//   · 总成功送达人数按 ERP 去重；每种卡片类型内单独按 ERP 去重。
//   · 角色只归一个主角色：战区负责人 > 产品指标负责人 > 业务指标负责人 > 其他审核人 > 普通查看人。
//   · 历史无埋点数据必须显示「暂无历史点击数据」，不能伪造成 0。
//   · 提醒只发个人京ME，禁止群发；预览与实际发送共用同一张卡片构造器；24 小时幂等。

const usageActionResultBuckets = [
  { key: 'delivered', name: '送达人数', note: '筛选范围内成功送达的个人 ERP 去重数' },
  { key: 'detailView', name: '查看详情人数', note: '对应本人查看过的任务产生可归属 detail_view 的 ERP 去重数' },
  { key: 'shouldSubmit', name: '应填写人数', note: '收到整改任务且至少有一项需要填写的 ERP 去重数' },
  { key: 'submitted', name: '提交人数', note: '完成至少一条应提交整改的 ERP 去重数' },
  { key: 'notSubmitted', name: '未提交人数', note: '应提交但当前没有完成整改任务的 ERP 去重数' },
  { key: 'pendingReview', name: '待审核人数', note: '已提交且当前尚无通过或驳回审核结论的责任人 ERP 去重数' },
  { key: 'reviewed', name: '已审核人数', note: '审核任务已有通过或驳回结论的审核人 ERP 去重数' },
  { key: 'overdue', name: '逾期人数', note: '当前存在至少一条逾期未提交或逾期未审核任务的 ERP 去重数' },
];

// 提醒只在这三类名单上开放（手册 6.2）
const usageActionReminderTypes = {
  notSubmitted: { type: 'submit', label: '整理催提交', title: '整改催提交提醒' },
  pendingReview: { type: 'review', label: '整理催审核', title: '整改催审核提醒' },
  overdue: { type: 'overdue', label: '逾期提醒', title: '逾期任务提醒' },
};

// 卡片类型 → 适用字段。不同卡片只展示适用字段，禁止用统一列硬填无意义的 0。
const usageActionCardTypeFields = {
  bulletin: { detail: true, submit: false, review: false },
  ranking_bulletin: { detail: true, submit: false, review: false },
  feedback: { detail: true, submit: true, review: true },
  product_feedback: { detail: true, submit: true, review: true },
  business_feedback: { detail: true, submit: true, review: true },
  review: { detail: true, submit: false, review: true },
  reminder: { detail: false, submit: false, review: false },
};
const usageActionCardTypeNames={bulletin:'数据通报卡',ranking_bulletin:'排名通报卡',feedback:'私聊整改反馈卡',product_feedback:'产品指标整改卡',business_feedback:'业务指标整改卡',review:'整改审核卡',reminder:'整改提醒卡'};
const usagePersonCardTypeFilter=new Map();
function usageActionCardTypeName(id){return usageActionCardTypeNames[id]||id||'未知卡片';}

// 抽屉缓存与提醒勾选态（只在当前浏览器会话内有效，不发往服务端）
const usageActionDrawerCache = new Map();
const usageActionReminderState = { checked: new Set(), preview: null, result: null, loading: false, error: '' };
let usageActionDrawerState = { kind: '', name: '' };

function usageActionActiveTab() {
  return usageState.data?.tabs?.find((tab) => tab.id === usageState.tab) || null;
}

function usageActionCards(tab) {
  const cards = tab?.actionCards || {};
  return { cards, rates: cards.rates || tab?.rates || {}, scopes: cards.scopes || tab?.scopes || {} };
}

function usageActionNumber(value, unavailable) {
  if (unavailable) return '暂无历史点击数据';
  return usageNumber(value);
}

function usageActionErpSet(tab, bucket) {
  const list = tab?.actionCards?.erps?.[bucket];
  return Array.isArray(list) ? list.filter(Boolean) : [];
}

// 每个 ERP 的最近有效动作 / 点击时间（用于人员默认倒序）
function usageActionActivityByErp(tab) {
  const map = new Map();
  for (const row of [...(tab?.personActions || []), ...(tab?.personPages || [])]) {
    if (!row || !row.erp) continue;
    const prev = map.get(row.erp) || '';
    const at = String(row.lastAt || '');
    if (at > prev) map.set(row.erp, at);
  }
  return map;
}

function usageActionSortByActivity(list, activity) {
  return [...list].sort((a, b) => {
    const atA = String(activity.get(a) || '');
    const atB = String(activity.get(b) || '');
    if (atA === atB) return String(a).localeCompare(String(b));
    if (!atA) return 1;
    if (!atB) return -1;
    return atA < atB ? 1 : -1;
  });
}

// ---------------------------------------------------------------------------
// 七张行动卡（手册 3.5 / 4.4）
// ---------------------------------------------------------------------------
function usageCardsHtml(tab) {
  if (!tab) return '';
  const { cards } = usageActionCards(tab);
  const attributable = cards.detailAttributable !== false;
  const cells = usageActionResultBuckets.map((spec) => {
    const unavailable = spec.key === 'detailView' && !attributable;
    const value = usageActionNumber(cards[spec.key], unavailable);
    return `<button type="button" class="usage-action-cell${unavailable ? ' muted' : ''}" data-usage-drill="bucket" data-usage-drill-name="${esc(spec.key)}" title="${esc(spec.note)}"><span class="usage-card-name">${esc(spec.name)}</span><strong class="usage-card-value">${esc(value)}</strong><small class="usage-card-note">${esc(spec.note)}</small></button>`;
  }).join('');
  return `<article class="panel usage-panel usage-action-panel"><div class="panel-head"><div><h3>行动卡</h3><span>指标按 ERP 去重；点击任一指标打开完整弹窗查看名单</span></div></div><div class="usage-action-grid">${cells}</div></article>`;
}

// ---------------------------------------------------------------------------
// 三个环形图（手册 3.6 / 4.6）
// ---------------------------------------------------------------------------
function usageDonutsHtml(tab) {
  if (!tab) return '';
  const { cards, rates, scopes } = usageActionCards(tab);
  const items = [
    { id: 'detail', name: '查看详情率', value: rates.detailViewRate, numerator: cards.detailView, denominator: scopes.view, formula: '查看详情人数 ÷ 应查看人数' },
    { id: 'submit', name: '反馈提交率', value: rates.submitRate, numerator: cards.submitted, denominator: scopes.submit, formula: '提交人数 ÷ 应提交人数' },
    { id: 'review', name: '审核完成率', value: rates.reviewDoneRate, numerator: cards.reviewed, denominator: scopes.review, formula: '已审核人数 ÷ 应审核人数' },
  ];
  return `<article class="panel usage-panel"><div class="panel-head"><h3>行动完成率</h3><span>分母为 0 时显示 -；审核通过率只在卡片类型详情中展示</span></div><div class="usage-donuts">${items.map(usageDonut).join('')}</div></article>`;
}

// ---------------------------------------------------------------------------
// 卡片类型对比（手册 4.7：保留表位与样式，整行可下钻）
// ---------------------------------------------------------------------------
function usageActionCardTypeFieldsOf(row) {
  const preset = usageActionCardTypeFields[row.cardType];
  if (preset) return { detail: preset.detail !== false, submit: Boolean(preset.submit), review: Boolean(preset.review) };
  return { detail: true, submit: Number(row.submitDue || 0) > 0, review: Number(row.reviewDue || 0) > 0 };
}

function usageActionCell(value, applicable) {
  if (!applicable) return '<td class="usage-na">—</td>';
  return `<td>${usageNumber(value)}</td>`;
}

function usageCardTypesHtml(tab) {
  if (!tab) return '';
  const rows = tab.cardTypeDetails || [];
  const unattributed = rows.some((row) => row.detail === null);
  const body = rows.length
    ? rows.map((row) => {
      const fields = usageActionCardTypeFieldsOf(row);
      const head = `<td><b>${esc(usageActionCardTypeName(row.cardType))}</b><small class="usage-type-category">${esc(row.category || '')}</small></td>`;
      return `<tr class="usage-click-row" tabindex="0" data-usage-drill="cardtype" data-usage-drill-name="${esc(row.cardType)}">${head}<td>${usageNumber(row.delivered)}</td>${usageActionCell(row.detail, fields.detail)}${usageActionCell(row.notViewed, fields.detail)}${usageActionCell(row.submitDue, fields.submit)}${usageActionCell(row.submitDueTasks, fields.submit)}${usageActionCell(row.submitted, fields.submit)}${usageActionCell(row.notSubmitted, fields.submit)}${usageActionCell(row.submitOverdue, fields.submit)}${usageActionCell(row.reviewDue, fields.review)}${usageActionCell(row.reviewed, fields.review)}${usageActionCell(row.pendingReview, fields.review)}${usageActionCell(row.approved, fields.review)}${usageActionCell(row.rejected, fields.review)}${usageActionCell(row.reviewOverdue, fields.review)}<td>${fields.review ? usagePercent(row.approvalRate) : '—'}</td></tr>`;
    }).join('')
    : '<tr><td colspan="16" class="empty">暂无卡片类型数据</td></tr>';
  return `<article class="panel usage-panel"><div class="panel-head"><h3>卡片类型</h3><span>点击任一行，在完整弹窗中查看逐人明细；空值表示该类型不适用</span></div><div class="table-wrap usage-cardtype-table"><table class="history-table" data-usage-card-types="1"><thead><tr><th>类型</th><th>送达人数</th><th>查看详情</th><th>未查看</th><th>应提交人数</th><th>应提交次数</th><th>已提交</th><th>未提交</th><th>提交逾期</th><th>应审核</th><th>已审核</th><th>待审核</th><th>审核通过</th><th>审核驳回</th><th>审核逾期</th><th>通过率</th></tr></thead><tbody>${body}</tbody></table></div>${unattributed ? '<p class="refresh-note">部分历史卡片没有埋点，查看详情按「暂无历史点击数据」展示，未用 0 代替。</p>' : ''}</article>`;
}

// ---------------------------------------------------------------------------
// 人员明细（手册 4.8：保留三个切列；ERP 可点击；默认按最近有效动作倒序）
// ---------------------------------------------------------------------------
function usageActionRoleName(row) {
  if (row.primaryRole) return usageActionRoleLabels[row.primaryRole] || row.primaryRole;
  const ids = (row.roles || []).filter(Boolean);
  return ids.map((id) => usageActionRoleLabels[id] || id).join('、') || '—';
}

const usageActionRoleLabels = {
  region: '战区负责人',
  business: '业务指标负责人',
  product: '产品指标负责人',
  reviewer: '其他审核人',
  viewer: '普通查看人',
};

function usageActionErpCell(erp) {
  return `<td><button type="button" class="usage-erp-link" data-usage-drill="erp" data-usage-drill-name="${esc(erp)}">${esc(erp)}</button></td>`;
}

function usagePeopleHtml(tab) {
  if (!tab) return '';
  const activity = usageActionActivityByErp(tab);
  const rows = [...(tab.people || [])].sort((a, b) => {
    const atA = String(activity.get(a.erp) || a.lastAt || '');
    const atB = String(activity.get(b.erp) || b.lastAt || '');
    if (atA === atB) return String(a.erp).localeCompare(String(b.erp));
    if (!atA) return 1;
    if (!atB) return -1;
    return atA < atB ? 1 : -1;
  });
  const showRole = tab.id === 'overview';
  const roleCell = (row) => showRole ? `<td>${esc(usageActionRoleName(row))}</td>` : '';
  const conversion = rows.length
    ? rows.map((row) => `<tr>${usageActionErpCell(row.erp)}${roleCell(row)}<td>${usageNumber(row.delivered)}</td><td>${Number(row.submitDue||0)>0?usageNumber(row.submitDue):'<span class="usage-na">无需提交</span>'}</td><td>${Number(row.submitDue||0)>0?usageNumber(row.submit):'<span class="usage-na">无需提交</span>'}</td><td>${Number(row.reviewDue||0)>0?usageNumber(row.reviewed):'<span class="usage-na">无需审核</span>'}</td></tr>`).join('')
    : `<tr><td colspan="${showRole?6:5}" class="empty">暂无数据</td></tr>`;
  const pagePeople = usageGroupByErp(tab.personPages);
  const actionPeople = usageGroupByErp(tab.personActions);
  const pageRows = pagePeople.length
    ? pagePeople.map((row) => `<tr>${usageActionErpCell(row.erp)}<td>${esc(usageActionRoleName({ erp: row.erp }))}</td><td>${usageNumber(row.count)}</td><td>${usageNumber(row.kinds)}</td><td>${usageWhen(row.lastAt)}</td></tr>`).join('')
    : '<tr><td colspan="5" class="empty">暂无数据</td></tr>';
  const actionRows = actionPeople.length
    ? actionPeople.map((row) => `<tr>${usageActionErpCell(row.erp)}<td>${esc(usageActionRoleName({ erp: row.erp }))}</td><td>${usageNumber(row.count)}</td><td>${usageNumber(row.kinds)}</td><td>${usageWhen(row.lastAt)}</td></tr>`).join('')
    : '<tr><td colspan="5" class="empty">暂无数据</td></tr>';
  const tabs = `<div class="seg usage-people-tabs"><button type="button" data-usage-people="conversion" class="${usagePeopleTab === 'conversion' ? 'active' : ''}">转化明细</button><button type="button" data-usage-people="pages" class="${usagePeopleTab === 'pages' ? 'active' : ''}">页面访问</button><button type="button" data-usage-people="actions" class="${usagePeopleTab === 'actions' ? 'active' : ''}">功能点击</button></div>`;
  let table;
  if (usagePeopleTab === 'pages') {
    const dist = usageGroupByName(tab.personPages);
    table = `<h4 class="usage-sub-title">页面访问人数分布</h4>${usageBarsHtml(dist, { kind: 'page' })}<h4 class="usage-sub-title">按天访问走势</h4>${usagePageViewTrendHtml()}<h4 class="usage-sub-title">逐人访问明细（点击 ERP 打开抽屉）</h4><div class="table-wrap"><table class="history-table" data-usage-people-table="pages"><thead><tr><th>ERP</th><th>角色</th><th>访问次数</th><th>页面数</th><th>最近访问</th></tr></thead><tbody>${pageRows}</tbody></table></div>`;
  } else if (usagePeopleTab === 'actions') {
    const all = usageGroupByName(tab.personActions);
    const shown = all.slice(0, 10);
    const rest = all.slice(10);
    table = `<h4 class="usage-sub-title">功能点击分布</h4>${usageBarsHtml(shown, { kind: 'action' })}${rest.length ? `<div class="usage-bars" data-usage-more hidden>${rest.map((row) => `<button type="button" class="usage-bar-row" data-usage-drill="action" data-usage-drill-name="${esc(row.name)}"><span class="usage-bar-name">${esc(row.name)}</span><span class="usage-bar-track"><i class="usage-bar-fill" style="width:${(row.count / Math.max(1, all[0].count) * 100).toFixed(1)}%"></i></span><span class="usage-bar-value">${usageNumber(row.count)} 次 · ${usageNumber(row.erps)} 人</span></button>`).join('')}</div><button type="button" class="ghost-btn" data-usage-expand>展开其余 ${rest.length} 项</button>` : ''}<h4 class="usage-sub-title">逐人点击明细（点击 ERP 打开抽屉）</h4><div class="table-wrap"><table class="history-table" data-usage-people-table="actions"><thead><tr><th>ERP</th><th>角色</th><th>点击次数</th><th>功能数</th><th>最近点击</th></tr></thead><tbody>${actionRows}</tbody></table></div>`;
  } else {
    table = `<div class="table-wrap"><table class="history-table" data-usage-people-table="conversion"><thead><tr><th>ERP</th>${showRole?'<th>主角色</th>':''}<th>送达次数</th><th>应提交整改数</th><th>提交整改数</th><th>已审核数</th></tr></thead><tbody>${conversion}</tbody></table></div>`;
  }
  return `<article class="panel usage-panel"><div class="panel-head"><div><h3>人员明细</h3><span>默认按最近有效动作 / 点击时间倒序；点击 ERP 可下钻</span></div>${tabs}</div>${table}</article>`;
}

// ---------------------------------------------------------------------------
// 右侧抽屉（复用现有结构与样式；按 kind 分发）
// ---------------------------------------------------------------------------
function usageActionRoleOf(tab, erp) {
  const roleOf = usageRoleNames(tab);
  if (roleOf.get(erp)) return roleOf.get(erp);
  const row = (tab?.people || []).find((item) => item.erp === erp);
  return row ? usageActionRoleName(row) : '—';
}

function usageActionBucketRows(tab, bucket) {
  const activity = usageActionActivityByErp(tab);
  const erps = usageActionSortByActivity(usageActionErpSet(tab, bucket), activity);
  return erps.map((erp) => ({ erp, role: usageActionRoleOf(tab, erp), lastAt: activity.get(erp) || '' }));
}

function usageActionReminderPanel(bucket) {
  const spec = usageActionReminderTypes[bucket];
  if (!spec) return '';
  const state = usageActionReminderState;
  if (state.result) {
    const rows = state.result.results || [];
    return `<section class="usage-reminder"><h4>发送结果 · ${esc(spec.title)}</h4><div class="table-wrap"><table class="history-table"><thead><tr><th>ERP</th><th>结果</th><th>说明</th></tr></thead><tbody>${rows.map((row) => `<tr><td>${esc(row.erp)}</td><td>${esc(usageActionSendStatusLabel[row.status] || row.status)}</td><td>${esc(row.reason || '')}</td></tr>`).join('')}</tbody></table></div><button type="button" class="ghost-btn" data-usage-reminder-reset>返回名单</button></section>`;
  }
  if (state.preview) {
    const preview = state.preview;
    return `<section class="usage-reminder"><h4>提醒预览 · ${esc(spec.title)}</h4><ul class="usage-reminder-summary"><li>提醒类型：${esc(spec.label)}</li><li>将发送：${usageNumber((preview.candidates || []).length)} 人</li><li>被排除：${usageNumber((preview.excluded || []).length)} 人</li></ul>${(preview.excluded || []).length ? `<div class="table-wrap"><table class="history-table"><thead><tr><th>ERP</th><th>排除原因</th></tr></thead><tbody>${preview.excluded.map((row) => `<tr><td>${esc(row.erp)}</td><td>${esc(row.reason)}</td></tr>`).join('')}</tbody></table></div>` : ''}<p class="refresh-note">卡片与原任务稳定键一起发送；同一任务 + ERP + 提醒类型 24 小时内最多成功发送一次；不会发群聊。</p><div class="usage-reminder-actions"><button type="button" class="primary-btn" data-usage-reminder-send${state.loading ? ' disabled' : ''}>确认发送</button><button type="button" class="ghost-btn" data-usage-reminder-cancel>取消</button></div></section>`;
  }
  return `<section class="usage-reminder"><h4>批量提醒</h4><p class="refresh-note">默认勾选全部符合提醒条件的人，可自行取消；发送前会实时复核状态。</p><div class="usage-reminder-actions"><button type="button" class="primary-btn" data-usage-reminder-preview${state.loading ? ' disabled' : ''}>批量提醒</button></div></section>`;
}

const usageActionSendStatusLabel = {
  sent: '已发送',
  failed: '发送失败',
  uncertain: '结果不确定',
  skipped: '已跳过',
};

function usageActionBucketDrawer(tab, bucket) {
  const spec = usageActionResultBuckets.find((item) => item.key === bucket);
  const rows = usageActionBucketRows(tab, bucket);
  const reminder = usageActionReminderTypes[bucket];
  const activity = usageActionActivityByErp(tab);
  const allChecked = rows.every((row) => usageActionReminderState.checked.has(row.erp));
  const cached=usageActionDrawerCache.get(usageActionCacheKey('bucket',bucket));
  const people=cached?.people||[];
  const body=people.length?usageActionPeopleCards(tab,people,{selectable:Boolean(reminder)}):`<div class="empty">${esc(cached?.pending?'正在读取完整送达明细…':cached?.error?`读取失败：${cached.error}`:'该指标在当前筛选范围内没有人员')}</div>`;
  return `<div class="usage-drawer-mask" data-usage-drawer-close></div><aside class="usage-drawer-panel" role="dialog" aria-modal="true" aria-label="${esc(spec?.name || bucket)}"><header><h3>${esc(spec?.name || bucket)}</h3><button type="button" class="ghost-btn" data-usage-drawer-close>关闭</button></header><p class="usage-drawer-summary">共 ${usageNumber(rows.length)} 人 · ${esc(spec?.note || '')}</p><div class="usage-drawer-body">${reminder ? usageActionReminderPanel(bucket) : ''}${body}</div></aside>`;
}

function usageActionPeopleCards(tab,people,{selectable=false}={}){
  return `<div class="usage-person-cards">${people.map(person=>{const tasks=Array.isArray(person.tasks)?person.tasks:[];const fallback=person.rows||[];const normalized=tasks.length?tasks:[...fallback.reduce((map,row)=>{const key=row.taskKey||`${row.cardType}|${row.deliveredAt||''}`;if(!map.has(key))map.set(key,{taskKey:key,cardType:row.cardType,periodType:row.periodType,periodKey:row.periodKey,periodLabel:row.periodLabel,objectName:row.objectName,deliveredAt:row.deliveredAt,state:row.state,metrics:[]});map.get(key).metrics.push({id:row.metricId,name:row.metricName||row.metricId||'—',state:row.state});return map;},new Map()).values()];const latest=normalized.map(row=>row.deliveredAt).filter(Boolean).sort().at(-1)||person.lastAt||'';return `<article class="usage-person-card"><header>${selectable?`<input type="checkbox" data-usage-reminder-erp="${esc(person.erp)}"${usageActionReminderState.checked.has(person.erp)?' checked':''} aria-label="选择 ${esc(person.erp)}">`:''}<div><b>${esc(person.erp)}</b><span>${esc(usageActionRoleOf(tab,person.erp))}</span></div><dl><div><dt>送达任务数</dt><dd>${usageNumber(normalized.length)}</dd></div><div><dt>最近送达</dt><dd>${usageWhen(latest)}</dd></div></dl></header><div class="usage-person-tasks">${normalized.map(task=>`<section class="usage-person-task"><div class="usage-person-task-head"><b>${esc(usageActionCardTypeName(task.cardType))}</b><span>${esc(`${task.periodType==='month'?'月度':task.periodType==='week'?'周度':''}${task.periodLabel||task.periodKey?` · ${task.periodLabel||task.periodKey}`:''}`||'数据所属周期 —')}</span><small>${usageWhen(task.deliveredAt)}</small><em>${esc(task.state||'已送达')}</em></div><div class="usage-person-metrics"><div class="usage-person-metric usage-person-metric-head"><span>指标</span><span>状态</span></div>${(task.metrics||[]).map(metric=>`<div class="usage-person-metric"><b>${esc(metric.name||metric.id||'—')}</b><em>${esc(metric.state||task.state||'—')}</em></div>`).join('')||'<div class="empty">本卡没有指标明细</div>'}</div></section>`).join('')||'<div class="empty">暂无可关联任务</div>'}</div></article>`;}).join('')}</div>`;
}

function usageActionCardTypeDrawer(tab, cardType) {
  const row = (tab?.cardTypeDetails || []).find((item) => item.cardType === cardType);
  const cached = usageActionDrawerCache.get(usageActionCacheKey('cardtype', cardType));
  const fields = usageActionCardTypeFieldsOf(row || { cardType });
  const metrics = row ? [
    fields.detail ? `送达 ${usageNumber(row.delivered)} 人` : null,
    fields.detail ? `查看详情 ${usageActionNumber(row.detail, row.detail === null)} 人` : null,
    fields.detail ? `未查看 ${usageActionNumber(row.notViewed, row.notViewed === null)} 人` : null,
    fields.submit ? `应提交 ${usageNumber(row.submitDue)} 人 / ${usageNumber(row.submitDueTasks)} 次` : null,
    fields.submit ? `已提交 ${usageNumber(row.submitted)} 人` : null,
    fields.submit ? `未提交 ${usageNumber(row.notSubmitted)} 人` : null,
    fields.submit ? `提交逾期 ${usageNumber(row.submitOverdue)} 人` : null,
    fields.review ? `应审核 ${usageNumber(row.reviewDue)} 人` : null,
    fields.review ? `已审核 ${usageNumber(row.reviewed)} 人` : null,
    fields.review ? `待审核 ${usageNumber(row.pendingReview)} 人` : null,
    fields.review ? `审核通过 ${usageNumber(row.approved)} 人` : null,
    fields.review ? `审核驳回 ${usageNumber(row.rejected)} 人` : null,
    fields.review ? `审核逾期 ${usageNumber(row.reviewOverdue)} 人` : null,
    fields.review ? `审核通过率 ${usagePercent(row.approvalRate)}（分母为已审核任务）` : null,
  ].filter(Boolean) : [];
  const people = cached?.people || [];
  const body = people.length
    ? usageActionPeopleCards(tab,people)
    : `<div class="empty">${esc(cached?.pending ? '正在读取该类型的逐人状态…' : cached?.error ? `读取失败：${cached.error}` : '该类型在当前筛选范围内没有逐人明细')}</div>`;
  return `<div class="usage-drawer-mask" data-usage-drawer-close></div><aside class="usage-drawer-panel" role="dialog" aria-modal="true" aria-label="${esc(usageActionCardTypeName(cardType))}"><header><h3>卡片类型 · ${esc(usageActionCardTypeName(cardType))}</h3><button type="button" class="ghost-btn" data-usage-drawer-close>关闭</button></header><p class="usage-drawer-summary">${metrics.length ? esc(metrics.join(' · ')) : '该类型暂无可用口径'}</p><div class="usage-drawer-body">${body}</div></aside>`;
}

function usageActionPersonDrawer(tab, erp) {
  const cached = usageActionDrawerCache.get(usageActionCacheKey('erp', erp));
  const buckets = usageActionResultBuckets.filter((spec) => usageActionErpSet(tab, spec.key).includes(erp));
  const activity = usageActionActivityByErp(tab);
  const allRows = cached?.rows || [];
  const selectedType=usagePersonCardTypeFilter.get(erp)||'';
  const rows=selectedType?allRows.filter(row=>row.cardType===selectedType):allRows;
  const typeOptions=[...new Set(allRows.map(row=>row.cardType).filter(Boolean))];
  const taskSummary={delivered:new Set(rows.map(row=>row.taskKey).filter(Boolean)).size,submitDue:new Set(rows.filter(row=>row.requiresSubmit).map(row=>row.taskKey).filter(Boolean)).size,submitted:new Set(rows.filter(row=>row.requiresSubmit&&row.submittedAt).map(row=>row.taskKey).filter(Boolean)).size,pendingReview:new Set(rows.filter(row=>row.requiresReview&&row.submittedAt&&!row.reviewedAt).map(row=>row.taskKey).filter(Boolean)).size};
  const bucketList = rows.length
    ? `<ul class="usage-reminder-summary"><li>送达任务数 ${taskSummary.delivered}</li><li>应填写任务数 ${taskSummary.submitDue}</li><li>已提交任务数 ${taskSummary.submitted}</li><li>待审核任务数 ${taskSummary.pendingReview}</li></ul>`
    : '<p class="refresh-note">该 ERP 在当前筛选范围内没有命中行动指标。</p>';
  const taskGroups=new Map();for(const row of rows){const key=row.taskKey||`${row.cardType}|${row.deliveredAt||''}`;if(!taskGroups.has(key))taskGroups.set(key,[]);const list=taskGroups.get(key);if(!list.some(item=>(item.itemKey||item.metricId||item.metricName)===(row.itemKey||row.metricId||row.metricName)))list.push(row);}
  const tasksByType=new Map();for(const items of taskGroups.values()){const type=items[0]?.cardType||'';if(!tasksByType.has(type))tasksByType.set(type,[]);tasksByType.get(type).push(items);}
  const detailBody = rows.length
    ? [...tasksByType.entries()].map(([type,tasks])=>`<section class="usage-person-type"><header><b>${esc(usageActionCardTypeName(type))}</b><span>共推送 ${tasks.length} 次</span></header>${tasks.map(items=>{const first=items[0],required=items.filter(item=>item.requiresSubmit),submitted=required.filter(item=>item.submittedAt),reviewed=required.filter(item=>item.reviewedAt);return `<article class="usage-task-card"><div class="usage-person-task-head"><span>${esc(first.periodLabel||first.periodKey||'数据周期待补')}</span><small>推送 ${usageWhen(first.deliveredAt)}</small><em>${esc(first.state||'已送达')}</em></div><details class="usage-person-metrics"><summary>${items.length} 项指标 · 点击展开</summary><div class="table-wrap"><table class="history-table"><thead><tr><th>指标</th><th>是否应提交</th><th>提交时间</th><th>审核状态／时间</th><th>当前状态</th></tr></thead><tbody>${items.map(row=>`<tr><td>${esc(row.metricName||row.metricId||'—')}</td><td>${row.requiresSubmit?'需要提交':'无需提交'}</td><td>${row.requiresSubmit?(row.submittedAt?usageWhen(row.submittedAt):'未提交'):'无需提交'}</td><td>${row.requiresReview?(row.reviewedAt?`${esc(row.reviewOutcome==='approved'?'通过':row.reviewOutcome==='rejected'?'驳回':'已审核')} · ${usageWhen(row.reviewedAt)}`:'待审核'):'无需审核'}</td><td>${esc(row.state||'')}</td></tr>`).join('')}</tbody></table></div></details><p class="usage-task-summary">${required.length?`应填写 ${required.length} 项 · 已提交 ${submitted.length} 项 · 已审核 ${reviewed.length} 项`:'本任务无需填写整改'}</p></article>`;}).join('')}</section>`).join('')
    : `<div class="empty">${esc(cached?.pending ? '正在读取该 ERP 的卡片明细…' : cached?.error ? `读取失败：${cached.error}` : '该 ERP 在当前筛选范围内没有卡片明细')}</div>`;
  const filter=`<label class="usage-person-card-filter">卡片类型<select class="control" data-usage-person-cardtype="${esc(erp)}"><option value="">全部卡片类型</option>${typeOptions.map(type=>`<option value="${esc(type)}" ${type===selectedType?'selected':''}>${esc(usageActionCardTypeName(type))}</option>`).join('')}</select></label>`;
  return `<div class="usage-drawer-mask" data-usage-drawer-close></div><aside class="usage-drawer-panel" role="dialog" aria-modal="true" aria-label="${esc(erp)}"><header><h3>人员 · ${esc(erp)}</h3><button type="button" class="ghost-btn" data-usage-drawer-close>关闭</button></header><p class="usage-drawer-summary">主角色：${esc(usageActionRoleOf(tab, erp))} · 最近有效动作：${usageWhen(activity.get(erp) || '')}</p><div class="usage-drawer-body">${bucketList}${filter}${detailBody}</div></aside>`;
}

function usageDrawerHtml(tab, kind, name) {
  usageActionDrawerState = { kind, name };
  if (kind === 'bucket') return usageActionBucketDrawer(tab, name);
  if (kind === 'cardtype') return usageActionCardTypeDrawer(tab, name);
  if (kind === 'erp') return usageActionPersonDrawer(tab, name);
  if (kind === 'page' || kind === 'action') return usageActionPageActionDrawer(tab, kind, name);
  return usageActionPageActionDrawer(tab, 'page', name);
}

function usageActionPageActionDrawer(tab, kind, name) {
  const source = (kind === 'action' ? tab?.personActions : tab?.personPages) || [];
  const roleOf = usageRoleNames(tab);
  const rows = source.filter((row) => row.name === name)
    .map((row) => ({ erp: row.erp, role: roleOf.get(row.erp) || usageActionRoleOf(tab, row.erp), count: row.count, lastAt: row.lastAt }))
    .sort((a, b) => (String(b.lastAt || '') > String(a.lastAt || '') ? 1 : -1));
  const total = rows.reduce((sum, row) => sum + Number(row.count || 0), 0);
  const title = `${kind === 'action' ? '功能点击' : '页面访问'} · ${name}`;
  const body = rows.length
    ? `<div class="table-wrap"><table class="history-table"><thead><tr><th>ERP</th><th>角色</th><th>次数</th><th>最近时间</th><th></th></tr></thead><tbody>${rows.map((row) => `<tr><td><b>${esc(row.erp)}</b></td><td>${esc(row.role)}</td><td>${usageNumber(row.count)}</td><td>${usageWhen(row.lastAt)}</td><td><button type="button" class="usage-erp-link" data-usage-drill="erp" data-usage-drill-name="${esc(row.erp)}">查看</button></td></tr>`).join('')}</tbody></table></div>`
    : '<div class="empty">暂无明细</div>';
  return `<div class="usage-drawer-mask" data-usage-drawer-close></div><aside class="usage-drawer-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button type="button" class="ghost-btn" data-usage-drawer-close>关闭</button></header><p class="usage-drawer-summary">共 ${usageNumber(total)} 次 · ${usageNumber(rows.length)} 人（按 ERP 去重，点击 ERP 可继续下钻）</p><div class="usage-drawer-body">${body}</div></aside>`;
}

// ---------------------------------------------------------------------------
// 服务端细节接口（渐进增强；接口不可用时保留本地可渲部分）
// ---------------------------------------------------------------------------
function usageActionApi(path, options) {
  return api(path, options);
}

function usageActionQuery() {
  const from = usageState.from || $('#usageFrom')?.value || '';
  const to = usageState.to || $('#usageTo')?.value || '';
  const periodType=usageState.periodType||$('#usagePeriodType')?.value||'',periodKey=usageState.periodKey||$('#usagePeriodKey')?.value||'';
  return `from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&range=${encodeURIComponent(usageState.range||'')}&periodType=${encodeURIComponent(periodType)}&periodKey=${encodeURIComponent(periodKey)}&scope=${encodeURIComponent(usageState.tab || 'overview')}`;
}

function usageActionCacheKey(kind, name) {
  return `${kind}:${name}:${usageActionQuery()}`;
}

async function usageActionHydrate(tab, kind, name) {
  const key = usageActionCacheKey(kind, name);
  if (kind !== 'cardtype' && kind !== 'erp' && kind !== 'bucket') return;
  if (usageActionDrawerCache.has(key) && !usageActionDrawerCache.get(key)?.stale) return;
  usageActionDrawerCache.set(key, { pending: true });
  try {
    const payload = kind === 'erp'
      ? await usageActionApi(`/api/usage/people/${encodeURIComponent(name)}?${usageActionQuery()}`)
      : kind==='bucket'?await usageActionApi(`/api/usage/buckets/${encodeURIComponent(name)}/people?${usageActionQuery()}`)
      : await usageActionApi(`/api/usage/card-types/${encodeURIComponent(name)}/people?${usageActionQuery()}`);
    usageActionDrawerCache.set(key, kind === 'erp' ? { rows: payload.rows || [] } : { people: payload.people || [] });
  } catch (error) {
    const message=error?.message||'明细读取失败，请重试';
    usageActionDrawerCache.set(key, kind === 'erp' ? { rows: [], error: message } : { people: [], error: message });
  }
  if (usageActionDrawerState.kind === kind && usageActionDrawerState.name === name) {
    const host = $('#usageDrawer');
    if (host && !host.hidden) host.innerHTML = usageDrawerHtml(usageActionActiveTab(), kind, name);
  }
}

function usageActionRerenderDrawer() {
  const host = $('#usageDrawer');
  if (!host || host.hidden) return;
  host.innerHTML = usageDrawerHtml(usageActionActiveTab(), usageActionDrawerState.kind, usageActionDrawerState.name);
}

// ---------------------------------------------------------------------------
// 批量提醒（默认勾选 / 允许取消 / 先预览 / 发送前实时复核 / 24h 幂等）
// ---------------------------------------------------------------------------
function usageActionSelectedErps(bucket) {
  const tab = usageActionActiveTab();
  const rows = usageActionBucketRows(tab, bucket);
  return rows.map((row) => row.erp).filter((erp) => usageActionReminderState.checked.has(erp));
}

function usageActionReminderPayload(bucket) {
  const spec = usageActionReminderTypes[bucket];
  return {
    type: spec.type,
    from: usageState.from,
    to: usageState.to,
    scope: usageState.tab || 'overview',
    erps: usageActionSelectedErps(bucket),
  };
}

async function usageActionPreviewReminder(bucket) {
  const payload = usageActionReminderPayload(bucket);
  usageActionReminderState.loading = true;
  usageActionReminderState.error = '';
  usageActionRerenderDrawer();
  try {
    usageActionReminderState.preview = await usageActionApi('/api/usage/reminders/preview', { method: 'POST', body: JSON.stringify(payload) });
  } catch (error) {
    usageActionReminderState.error = error.message || '预览失败';
    usageActionReminderState.preview = null;
  } finally {
    usageActionReminderState.loading = false;
    usageActionRerenderDrawer();
  }
}

async function usageActionSendReminder(bucket) {
  const payload = usageActionReminderPayload(bucket);
  usageActionReminderState.loading = true;
  usageActionRerenderDrawer();
  try {
    usageActionReminderState.result = await usageActionApi('/api/usage/reminders/send', { method: 'POST', body: JSON.stringify({ ...payload, confirm: true }) });
    usageActionReminderState.preview = null;
  } catch (error) {
    usageActionReminderState.error = error.message || '发送失败';
  } finally {
    usageActionReminderState.loading = false;
    usageActionRerenderDrawer();
  }
}

function usageActionResetReminder() {
  usageActionReminderState.preview = null;
  usageActionReminderState.result = null;
  usageActionReminderState.error = '';
}

// 抽屉里的提醒交互（事件委托，挂在 document 上，避免每次重渲染都要重新绑定）
document.addEventListener('click', (event) => {
  const preview = event.target.closest('[data-usage-reminder-preview]');
  if (preview) { usageActionPreviewReminder(usageActionDrawerState.name).catch(() => undefined); return; }
  const send = event.target.closest('[data-usage-reminder-send]');
  if (send) { usageActionSendReminder(usageActionDrawerState.name).catch(() => undefined); return; }
  const cancel = event.target.closest('[data-usage-reminder-cancel]');
  if (cancel) { usageActionResetReminder(); usageActionRerenderDrawer(); return; }
  const reset = event.target.closest('[data-usage-reminder-reset]');
  if (reset) { usageActionResetReminder(); usageActionRerenderDrawer(); return; }
});
document.addEventListener('change', (event) => {
  const cardType=event.target.closest('[data-usage-person-cardtype]');
  if(cardType){usagePersonCardTypeFilter.set(cardType.dataset.usagePersonCardtype,cardType.value);usageActionRerenderDrawer();return;}
  const all = event.target.closest('[data-usage-reminder-all]');
  if (all) {
    const tab = usageActionActiveTab();
    const rows = usageActionBucketRows(tab, usageActionDrawerState.name);
    usageActionReminderState.checked = all.checked ? new Set(rows.map((row) => row.erp)) : new Set();
    usageActionRerenderDrawer();
    return;
  }
  const one = event.target.closest('[data-usage-reminder-erp]');
  if (one) {
    const erp = one.dataset.usageReminderErp;
    if (one.checked) usageActionReminderState.checked.add(erp);
    else usageActionReminderState.checked.delete(erp);
  }
});

// 打开抽屉时按默认规则预勾选：未提交 / 待审核 / 逾期名单里符合条件的人默认全选
const usageActionOriginalOpenDrawer = usageOpenDrawer;
usageOpenDrawer = function usageOpenDrawer(kind, name) {
  if (kind === 'bucket' && usageActionReminderTypes[name]) {
    const tab = usageActionActiveTab();
    usageActionReminderState.checked = new Set(usageActionBucketRows(tab, name).map((row) => row.erp));
    usageActionResetReminder();
  }
  usageActionOriginalOpenDrawer(kind, name);
  usageActionHydrate(usageActionActiveTab(), kind, name).catch(() => undefined);
};

// 行内下钻也用回车/空格触发（键盘可达）
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  const row = event.target.closest('tr[data-usage-drill]');
  if (!row) return;
  event.preventDefault();
  usageOpenDrawer(row.dataset.usageDrill, row.dataset.usageDrillName || '');
});

// 兜底事件委托：旧页面初始化过早时 #usageMonitorBody 还不存在，原监听不会绑定，表现为“查看详情没反应”。
document.addEventListener('click',(event)=>{
  const drill=event.target.closest('#view-usage [data-usage-drill], #usageDrawer [data-usage-drill]');
  if(!drill)return;
  const host=document.getElementById('usageDrawer');
  // 弹窗内的“查看详情”也必须继续下钻到人员全部整改任务。
  event.preventDefault();
  event.stopPropagation();
  usageOpenDrawer(drill.dataset.usageDrill||'page',drill.dataset.usageDrillName||'');
});

