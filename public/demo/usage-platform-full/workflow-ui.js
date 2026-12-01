/* Integrated workflow UI; loaded after the original dashboard. */
const WF_LABELS={notified:'仅通报，无需回执',pending:'待确认',fill:'待填写',review:'待审核',returned:'审核退回',approved:'审核通过',submitted:'已提交，无需审核',confirmed:'数据已确认',disputed:'异议处理中',resolved:'待认可处理结果'};
let wfState={actor:'',admin:false,batches:[],total:0,offset:0,tab:'all',levels:[],roles:[],cardTypes:[],metricIds:[],states:[],cardTypeOptions:[],reviewRejectReasons:[],query:'',dateType:'push',dateFrom:'',dateTo:'',selected:new Set()},wfConfig=null,wfRequestId=null,wfListSequence=0;
function wfStateBadge(state){return `<span class="wf-badge wf-${esc(state)}">${esc(WF_LABELS[state]||state)}</span>`}
// 执行手册 §9.2.5（步骤 13.6）：时间一律由服务端下发（工作流 DTO 的 displayTime / time.*），
// 前端只负责按 **Asia/Shanghai** 展示；缺失时明确显示「时间待回补」，**绝不用当前时间伪造**。
const WF_TIME_LABELS={push:'推送时间',fill:'填写时间',review:'审核时间'};
const wfTimeLabel=type=>WF_TIME_LABELS[type]||WF_TIME_LABELS.push;
// 只有「服务端确实给了时间」才格式化；空值／非法值一律「时间待回补」。
function wfTimeValue(iso){
  const raw=String(iso||'');
  const at=raw?new Date(raw):null;
  if(!raw||!at||Number.isNaN(at.getTime()))return '时间待回补';
  return at.toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'});
}
const wfRecordTimeLabel=row=>wfTimeLabel(row&&row.displayTimeType);
const wfRecordTimeValue=row=>wfTimeValue(row&&row.displayTime);
const wfItemTimeLabel=m=>wfTimeLabel(m&&m.time&&m.time.displayTimeType);
const wfItemTimeValue=m=>wfTimeValue(m&&m.time&&m.time.displayTime);
function wfRecordPrimaryState(items=[]){
  const states=new Set(items.filter(item=>!item.hidden).map(item=>item.state));
  // 记录行展示整张任务的进度：只要一个应填写指标仍未提交，就不能把任务标成待审核。
  if(states.has('fill')||states.has('pending'))return 'fill';
  return ['returned','review','disputed','resolved','approved','submitted','confirmed','notified'].find(state=>states.has(state))||'pending';
}
function wfStageTime(iso,empty){const value=wfTimeValue(iso);return value==='时间待回补'?empty:value;}
function wfRecordRightHtml(b,flag='',caret=''){
  const state=wfRecordPrimaryState(b.data.items||[]);
  return `<span class="wf-record-side"><span class="wf-record-status">${wfStateBadge(state)}</span><span class="wf-record-stage-times"><span><b>发送</b>${esc(wfStageTime(b.firstDeliveredAt,'时间待回补'))}</span><span><b>提交</b>${esc(wfStageTime(b.latestSubmittedAt,'未提交'))}</span><span><b>审核</b>${esc(wfStageTime(b.latestReviewedAt,'未审核'))}</span></span>${flag}${caret}</span>`;
}
function wfRecipientHtml(data={}){
  const destination=data.destination||{};
  const isGroup=destination.kind==='group'||String(data.recipient||'').startsWith('group:');
  const label=isGroup?'群聊':'个人';
  const value=isGroup?(destination.name||destination.number||String(data.recipient||'').replace(/^group:/,'')):(data.recipient||'—');
  return `<span class="wf-recipient"><span class="wf-recipient-label">接收人 ${esc(value)}</span><i class="wf-recipient-kind ${isGroup?'is-group':'is-person'}">${label}</i></span>`;
}
function wfNotice(message,error=false){const n=$('#wfMessage');n.textContent=message;n.classList.toggle('error',error)}
// 执行手册 §9.2.1：产品／业务指标负责人与战区负责人**同样**要能看「全量与审批」里本人范围内的记录。
// 此前这里只放行管理员会话，非管理员角色进来 list 永远不渲染 —— 表现就是「页面空白」。
// 前端只决定「要不要渲染」，数据范围一律由服务端按 scope 过滤（/api/workflow/workbench）。
// canViewAll 由服务端在响应里给出（管理员为 true），用于「拿到的是不是一次有权限的响应」。
function wfCanOpenWorkbench(){return pushSession.role==='admin'||pushSession.menu?.workflow===true||(typeof canDo==='function'&&canDo('workflow.view'))||wfState.canViewAll===true;}
// 隐藏／恢复是**治理动作**：服务端只允许最高权限负责人执行（workflow-service 的 seeAll 判定）。
// **以服务端下发的 canGovern 为准**（workbench 响应里带）：
//   false = 服务端明确不给治理权限（如普通管理员），一律不渲染入口，避免渲染出必然 403 的按钮；
//   字段缺失（更早的响应或测试桩）时不收紧，否则老页面会变成「什么都点不了」。
// 反过来只依赖 `pushSession.adminLevel` 会在「会话还没应用完就先渲染」时随机漏渲染（本文件的历史 flake）。
function wfCanGovern(){return wfState.canGovern!==false;}
async function renderWorkflow(force=false){
  if(!wfCanOpenWorkbench())return;
  // 子页隔离：只有「全量与审批」子页是自己渲染记录列表与审批详情，切到「整改追踪」时不请求、不渲染。
  if(typeof rectifySubTab==='string'&&rectifySubTab!=='workbench')return;
  const params=new URLSearchParams({offset:wfState.offset,tab:wfState.tab,q:wfState.query,dateType:wfState.dateType,dateFrom:wfState.dateFrom,dateTo:wfState.dateTo});
  for(const [name,values] of Object.entries({level:wfState.levels,role:wfState.roles,cardType:wfState.cardTypes,metricId:wfState.metricIds,state:wfState.states}))for(const value of values||[])params.append(name,value);
  const cacheKey=params.toString();
  if(!force&&wfState.cacheKey===cacheKey&&Date.now()-(wfState.loadedAt||0)<30000&&Array.isArray(wfState.batches)){renderWorkflowList();return;}
  const sequence=++wfListSequence;
  $('#wfList').innerHTML='<div class="empty">正在读取处理记录…</div>';
  try{
    const r=await api(`/api/workflow/workbench?${params}`);if(sequence!==wfListSequence||!wfCanOpenWorkbench())return;Object.assign(wfState,r,{cacheKey,loadedAt:Date.now()});
    if(wfState.tab==='review')for(const batch of r.batches||[])wfCollapsed.add(batch.id);
    $('#wfSettingsButton').classList.add('hidden');$('#wfIdentity').textContent=r.scopeNotice?`${r.actor} · ${r.scopeNotice}`:`${r.actor} · 按职责查看`;
    renderWorkflowList();
  }catch(e){if(sequence!==wfListSequence)return;$('#wfList').innerHTML=`<div class="empty">${esc(e.message)}</div>`}
}
// 《最终交互与使用监控收口任务》§1.1（执行手册 §1.1）：
//   · 「审核列表」在**列表行内**直接展开每个指标项；首次审核既可在京ME卡片完成，也保留 PC 端审核；
//   · 「已隐藏记录」同样行内按指标项展示隐藏原因与「恢复展示」；
//   · 其它正常子 Tab **不铺开完整详情**，只给紧凑记录行 + 「查看详情」（弹窗展示完整内容）。
// 展开所需字段全部来自分页接口这一次响应（workbench 的 batches 本身就是 visibleWorkflow 的结果），
// 因此列表不对每条记录请求 /api/workflow/batches/:id —— 没有 N+1 详情请求。
// 详情接口保留给深链与「查看详情」弹窗使用。
const wfCollapsed=new Set();
// 一个整改任务始终只有一张外层记录卡；审核列表可在同一任务卡内展开多个指标，
// 其它子 Tab 通过一次「查看详情」集中展示该任务的全部指标。
const WF_INLINE_TABS=new Set(['review']);
const WF_DEFAULT_REJECT_REASONS=[['reason_unclear','原因不具体'],['plan_unclear','整改措施不明确'],['owner_missing','缺少责任人'],['deadline_missing','缺少完成时间'],['data_definition','数据口径有误'],['other','其他']];
function wfRejectFields(title='驳回原因'){
  const rows=Array.isArray(wfState.reviewRejectReasons)&&wfState.reviewRejectReasons.length?wfState.reviewRejectReasons.map(item=>[item.value,item.label]):WF_DEFAULT_REJECT_REASONS;
  return `<div class="wf-reject-fields"><label>${esc(title)}<select class="control" name="rejectReason"><option value="">请选择驳回原因</option>${rows.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label><label>补充说明<textarea class="control" name="rejectOther" rows="2" maxlength="1000" placeholder="选“其他”时必填；固定原因可不填"></textarea></label></div>`;
}
// 「审核列表」同时展示待审核、审核通过、审核退回；首次审核既可在京ME审核卡完成，也可在 PC 端完成。
// 指标值、排名、达标结论、环比与统计口径统一收进单项「查看详情」，避免审批列表被经营数据撑得过长。
// v3.5.81 §四：待我审阅记录卡**压缩并美化**——每个指标一块，固定三层结构：
//   顶部 指标名 + 状态标签；中部 原因说明（浅灰蓝）／整改计划（浅青）两列 + 预计完成时间、提交人紧凑元信息
//   + 已有审阅意见（浅紫；无意见中性灰）；底部 查看详情 + 审核通过／退回修改。
// 内容仍**全部直接展示**（不改成摘要、抽屉或详情弹窗），也不把指标值／排名／达标结论铺回列表。
function wfReviewItemHtml(batchId,m,actor){
  const isReviewer=m.reviewer===actor||(m.reviewers||[]).includes(actor);
  const isOriginalReviewer=m.review?.by===actor;
  let form='';
  if(isReviewer&&m.state==='review')form=`<form class="wf-action-form wf-review-form" data-batch="${esc(batchId)}" data-item="${esc(m.id)}" data-version="${m.version}">${wfRejectFields()}<div class="wf-actions"><button type="submit" class="primary-btn wf-btn-approve" name="action" value="approve">审核通过</button><button type="submit" class="ghost-btn wf-btn-return" name="action" value="return">驳回</button><span role="status"></span></div></form>`;
  if(isReviewer&&isOriginalReviewer&&m.state==='approved')form=`<form class="wf-action-form wf-rereject-form" data-batch="${esc(batchId)}" data-item="${esc(m.id)}" data-version="${m.version}">${wfRejectFields('重新驳回原因')}<div class="wf-actions"><button type="submit" class="ghost-btn wf-btn-return" name="action" value="return">重新驳回</button><span role="status"></span></div></form>`;
  if(canDo('workflow.resolve')&&m.product===actor&&m.state==='disputed')form=`<form class="wf-action-form" data-batch="${esc(batchId)}" data-item="${esc(m.id)}" data-version="${m.version}"><label>核查结论<select class="control" name="resolution"><option value="unchanged">数据无误</option><option value="corrected">数据有误，需要更正</option></select></label><label>更正值（${m.unit==='number'?'数值':'%'}）<input class="control" type="number" name="value" min="0" max="${m.unit==='number'?1e12:100}" step="any" placeholder="仅数据有误时填写"></label><label>核查说明<textarea class="control" name="comment" rows="3" maxlength="1000" required></textarea></label><div class="wf-actions"><button type="submit" class="primary-btn" name="action" value="resolve">提交核查结论</button><span role="status"></span></div></form>`;
  const plan=m.plan||{};
  const reviewComment=m.review?.comment||'';
  const submitted=`${esc(plan.submittedBy||'—')}${plan.submittedAt?` · ${esc(new Date(plan.submittedAt).toLocaleString('zh-CN',{hour12:false}))}`:''}`;
  return `<article class="wf-item wf-review-summary" data-state="${esc(m.state)}">`
    +`<header class="wf-review-head"><div class="wf-review-title"><small>${esc(m.system)}</small><h3>${esc(m.name)}</h3></div>${wfStateBadge(m.state)}</header>`
    +`<div class="wf-review-grid"><section class="wf-review-cell wf-review-reason"><span class="wf-review-label">原因说明</span><p class="wf-review-text">${esc(plan.reason||'—')}</p></section><section class="wf-review-cell wf-review-plan"><span class="wf-review-label">整改计划</span><p class="wf-review-text">${esc(plan.plan||'—')}</p></section></div>`
    +`<dl class="wf-review-meta"><div><dt>预计完成时间</dt><dd>${esc(plan.expectedAt||'未填写')}</dd></div><div><dt>提交人</dt><dd>${submitted}</dd></div><div><dt>${esc(wfItemTimeLabel(m))}</dt><dd class="wf-item-time">${esc(wfItemTimeValue(m))}</dd></div></dl>`
    +`<section class="wf-review-comment${reviewComment?'':' wf-review-comment-empty'}"><span class="wf-review-label">审阅意见</span><p class="wf-review-text">${reviewComment?esc(reviewComment):'暂无审阅意见'}</p></section>`
    +`<div class="wf-review-actions"><button type="button" class="ghost-btn wf-btn-detail" data-wf-item-detail data-batch="${esc(batchId)}" data-item="${esc(m.id)}">查看详情</button>${form}</div>`
    +`${form?'':`<p class="wf-readonly">${m.state==='review'?'待审核：审核人可在京ME审核卡或 PC 端完成审核。':m.state==='returned'?'审核退回：等待填写人在原卡修改后重新提交。':'当前账号只能查看本项方案。'}</p>`}`
    +`</article>`;
}
function wfRecordCardHtml(b){
  const collapsed=wfCollapsed.has(b.id),items=b.data.items||[];
  const inline=WF_INLINE_TABS.has(wfState.tab),hiddenTab=wfState.tab==='hidden';
  const flag=b.data.delivery==='uncertain'?'<i class="wf-record-flag">推送结果待核对</i>':'';
  // 审核列表头直接汇总三种审核状态，具体指标各自带状态标签。
  const visibleItems=items.filter(item=>!item.hidden),required=visibleItems.filter(item=>!['notified','confirmed'].includes(item.state));
  const submitted=required.filter(item=>!['fill','pending'].includes(item.state));
  const reviewed=required.filter(item=>['approved','returned'].includes(item.state));
  const waitingReview=required.filter(item=>item.state==='review');
  const approved=required.filter(item=>item.state==='approved');
  const reviewStats=visibleItems.length
    ?`<small class="wf-record-stats">共 ${visibleItems.length} 项指标 · 应填写 ${required.length} 项 · 已提交 ${submitted.length} 项 · 待审核 ${waitingReview.length} 项 · 已通过 ${approved.length} 项 · 已审核 ${reviewed.length} 项</small>`
    :`<small>${esc(b.summary)}</small>`;
  const main=`<span class="wf-record-icon">↗</span><span class="wf-record-main"><strong>${esc(b.data.objectName)}</strong><span class="wf-record-period">${esc(b.data.period)}</span>${wfRecipientHtml(b.data)}${reviewStats}</span>`;
  // 「隐藏此整改任务」在**每条正常记录的列表行**上直接可见（手册 §1.1.4），
  // 不在详情弹窗里重复提供；已隐藏记录改用逐项「恢复展示」。
  // 每条记录一个复选框（步骤16 第4条）。**翻页或改筛选会清空选择并提示**，
  // 因此这里勾选的一定是当前页可见的记录，不会出现「隐藏了看不见的记录」。
  // 复选框与隐藏／恢复入口只给有治理权限的账号渲染（服务端另有一道 403，不是只靠前端隐藏）。
  const govern=wfCanGovern();
  const canResend=govern&&['feedback','product_feedback','business_feedback'].includes(b.data.cardType);
  const check=hiddenTab||!govern?'':`<label class="wf-record-check" title="选择这条记录"><input type="checkbox" data-wf-batch-check="${esc(b.id)}"${wfState.selected?.has(b.id)?' checked':''} aria-label="选择 ${esc(b.data.objectName)}"></label>`;
  const actions=hiddenTab
    ?`<div class="wf-record-rowactions"><button type="button" class="ghost-btn" data-wf-detail="${esc(b.id)}">查看详情</button>${govern?`<button type="button" class="primary-btn" data-wf-restore-record="${esc(b.id)}">恢复展示</button>`:''}</div>`
    :`<div class="wf-record-rowactions">${inline?'':`<button type="button" class="ghost-btn" data-wf-detail="${esc(b.id)}">查看详情</button>`}${canResend?`<button type="button" class="ghost-btn" data-wf-resend-record="${esc(b.id)}">重新推送</button>`:''}${govern?`<button type="button" class="ghost-btn" data-wf-hide-record="${esc(b.id)}">隐藏此整改任务</button>`:''}</div>`;
  if(!inline)return `<article class="wf-record-card wf-record-compact" data-wf-record="${esc(b.id)}"><div class="wf-record-head wf-record-head-static">${check}${main}${wfRecordRightHtml(b,flag)}</div>${actions}</article>`;
  const bodyItems=items.length?items.map(m=>hiddenTab?wfItemHtml(b.id,m,wfState.actor,'hidden'):wfReviewItemHtml(b.id,m,wfState.actor)).join(''):'<p class="wf-readonly">仅通报，无需回执。</p>';
  return `<article class="wf-record-card" data-wf-record="${esc(b.id)}"><div class="wf-record-headrow">${check}<button type="button" class="wf-record-head" data-wf-toggle="${esc(b.id)}" aria-expanded="${collapsed?'false':'true'}">${main}${wfRecordRightHtml(b,flag,`<b class="wf-record-caret">${collapsed?'展开':'收起'}</b>`)}</button></div>${actions}<div class="wf-record-body"${collapsed?' hidden':''}>${bodyItems}</div></article>`;
}
// 局部刷新：只改本地状态后重渲染列表与顶部计数，**不发任何请求、不跳详情页**（手册 §2.1）。
function wfRerenderLocally(){
  const scroll=window.scrollY;renderWorkflowList();window.scrollTo(0,scroll);
}
function wfCountsShift(from,to){
  const counts=wfState.counts||(wfState.counts={});
  if(from)counts[from]=Math.max(0,(counts[from]||0)-1);
  if(to)counts[to]=(counts[to]||0)+1;
  const range=wfState.rangeCounts||(wfState.rangeCounts={});
  if(from)range[from]=Math.max(0,(range[from]||0)-1);
  if(to)range[to]=(range[to]||0)+1;
  const statKey=state=>['pending','fill'].includes(state)?'pending_submission':state;
  for(const [state,delta] of [[from,-1],[to,1]]){
    if(!state)continue;
    const stat=(wfState.stats||[]).find(item=>item.key===statKey(state));
    if(stat)stat.value=Math.max(0,(Number(stat.value)||0)+delta);
  }
}
function wfBatchOf(id){return (wfState.batches||[]).find(item=>item.id===id)||null;}
function wfItemOf(id,itemId){return wfBatchOf(id)?.data?.items?.find(item=>item.id===itemId)||null;}
// 隐藏／恢复：服务端返回的是变更摘要（不是文档），因此用已知的隐藏内容就地改写，
// 使该条立即显示「已隐藏 + 隐藏人 + 隐藏时间 + 恢复展示」，无需整页重取。
// 支持一次提交多个指标项：**只改所选条目**，同记录的其它项与同任务键的历史记录都不受影响。
// skipRerender=true 用于批量隐藏：一次提交会改多条记录，逐条重渲染会把列表重画 N 次
// （还会把用户的滚动位置反复重置），因此由调用方在循环结束后自己收尾一次。
function wfApplyVisibility(batchId,itemIds,hidden,skipRerender=false){
  for(const itemId of(Array.isArray(itemIds)?itemIds:[itemIds])){
    const item=wfItemOf(batchId,itemId);if(!item)continue;
    const previous=item.state;
    if(hidden)item.hidden=hidden;else delete item.hidden;
    if(hidden)wfCountsShift(previous,null);else wfCountsShift(null,previous);
  }
  // 普通列表只包含当前可见指标。所选指标全部隐藏后立即移除整条任务，
  // 不等待下一次接口刷新；恢复页同理，全部恢复后立即离开“已隐藏记录”。
  const batch=wfBatchOf(batchId),items=batch?.data?.items||[];
  const shouldRemove=batch&&(wfState.tab==='hidden'?items.every(item=>!item.hidden):items.every(item=>Boolean(item.hidden)));
  if(shouldRemove){
    // 保留内存中的任务对象，便于同一批操作继续写审计／核对状态；渲染层立即排除。
    // 下一次服务端翻页会用权威结果替换这份本地状态。
    batch._locallyRemoved=true;
    wfState.total=Math.max(0,(wfState.total||0)-1);
    wfState.selected?.delete(batchId);
  }
  if(!skipRerender)wfRerenderLocally();
}
// 审核／退回：直接用服务端返回的最新文档替换这一条，计数按状态迁移增量更新。
function wfApplyActionDocument(batchId,itemId,result){
  const batch=wfBatchOf(batchId);
  if(!batch||!result?.data)return false;
  const previous=batch.data.items.find(item=>item.id===itemId)?.state;
  batch.data=result.data;
  const next=result.data.items?.find(item=>item.id===itemId)?.state;
  if(previous&&next&&previous!==next)wfCountsShift(previous,next);
  wfRerenderLocally();
  return true;
}
// 批量选择条（步骤16 第3—4条）：筛选区下方右侧。全选当前页／取消全选／已选 N 条／隐藏所选。
// 只用**当前页可见**的记录参与全选与计数；`wfState.selected` 里存的都是当前页记录 id，
// 因为切 Tab、翻页、改筛选都会走 wfClearSelection()。
function wfPageBatchIds(){return (wfState.batches||[]).filter(b=>!b._locallyRemoved).map(b=>b.id).filter(id=>Boolean(id));}
function wfSelectionBarHtml(){
  if(wfState.tab==='hidden')return '';
  if(!wfCanGovern())return '';
  const selected=wfState.selected||(wfState.selected=new Set());
  const page=wfPageBatchIds();
  return `<span class="wf-sel-pill">已选 <b data-wf-selcount>${selected.size}</b> 条</span>`+
    `<button type="button" class="ghost-btn" data-wf-sel-all${page.length?'':' disabled'}>全选当前页</button>`+
    `<button type="button" class="ghost-btn" data-wf-sel-none${selected.size?'':' disabled'}>取消全选</button>`+
    `<button type="button" class="ghost-btn" data-wf-sel-export${selected.size?'':' disabled'}>导出所选 Excel</button>`+
    `<button type="button" class="ghost-btn" data-wf-sel-resend${selected.size?'':' disabled'}>重新推送所选</button>`+
    `<button type="button" class="primary-btn" data-wf-sel-hide${selected.size?'':' disabled'}>隐藏所选</button>`;
}
// 用 innerHTML 就地更新（不再用 outerHTML 替换节点）：outerHTML 会把当前节点从文档里摘掉，
// 替换出来的新节点只存在于返回的片段里，之前拿到的引用与后续 querySelector 全部失效
// ——这正是「选择条点了没反应」的现场。改为直接设置容器内容，每次重新查询按钮。
function wfRenderSelectionBar(){
  if(wfState.tab==='hidden'||!wfCanGovern()){document.getElementById('wfBatchSelBar')?.remove();return;}
  const host=document.getElementById('wfList');
  if(!host)return;
  let bar=document.getElementById('wfBatchSelBar');
  if(!bar||!bar.isConnected){
    bar=document.createElement('div');bar.id='wfBatchSelBar';bar.className='wf-batch-selbar';
    // 挂在记录列表容器之前，位置即「筛选区下方右侧」（CSS 用 margin-left:auto 靠右）。
    host.before(bar);
  }
  // 记录当前渲染的页 id，供调试与测试判断「选择集对应的是哪一页」。
  bar.dataset.wfPage=wfPageBatchIds().join(',');
  bar.innerHTML=wfSelectionBarHtml();
}
function wfUpdateSelBar(){
  const bar=document.getElementById('wfBatchSelBar');
  const countEl=bar?.querySelector('[data-wf-selcount]');
  if(countEl)countEl.textContent=String(wfState.selected?.size||0);
  const page=wfPageBatchIds();
  const desired=wfState.selected?.size||0;
  for(const [selector,disabled] of [['[data-wf-sel-all]',page.length===0],['[data-wf-sel-none]',desired===0],['[data-wf-sel-export]',desired===0],['[data-wf-sel-resend]',desired===0],['[data-wf-sel-hide]',desired===0]]){
    const button=bar?.querySelector(selector);
    if(button)button.disabled=disabled;
  }
  // 同步已渲染记录行上的勾选状态
  for(const box of document.querySelectorAll('[data-wf-batch-check]'))box.checked=Boolean(wfState.selected?.has(box.dataset.wfBatchCheck));
}
const WF_EXPORT_HEADERS=['卡片类型','任务状态','责任角色','数据周期','对象层级','对象名称','接收人 ERP','提交人 ERP','审核人 ERP','指标名称','指标值','全国排名','原因说明','整改方式','预计完成日期','推送时间','填写时间','审核结果','审核意见','审核时间','任务编号','推送批次号','卡片消息 ID','隐藏原因','隐藏人','隐藏时间'];
const WF_ROLE_LABELS={product_owner:'产品负责人',business_owner:'业务指标负责人',region_owner:'战区长',product:'产品负责人',business:'业务指标负责人',region:'战区长'};
function wfExportText(value){return value===null||value===undefined?'':String(value);}
function wfCardTypeLabel(type){return wfState.cardTypeOptions?.find(item=>item.value===type)?.label||({bulletin:'数据通报卡',ranking_bulletin:'排名通报卡',feedback:'私聊整改反馈卡',product_feedback:'产品指标整改卡',business_feedback:'业务指标整改卡'}[type]||type||'');}
function wfExportRows(){
  const chosen=new Set(wfState.selected||[]),rows=[];
  for(const batch of (wfState.batches||[]).filter(item=>chosen.has(item.id))){
    const data=batch.data||{},items=(data.items||[]).length?data.items:[{}];
    for(const item of items){
      const plan=item.plan||{},review=item.review||{},hidden=item.hidden||{},assessment=item.assessment||{};
      rows.push([
        wfCardTypeLabel(data.cardType),WF_LABELS[item.state]||item.state||WF_LABELS[wfRecordPrimaryState(data.items||[])]||'',
        (data.recipientRoles||[]).map(role=>WF_ROLE_LABELS[role]||role).filter(Boolean).join('、')||WF_ROLE_LABELS[data.roleSnapshot||data.responsibilityType||data.role]||data.roleSnapshot||data.responsibilityType||data.role||'',
        data.period||data.periodKey||'',data.objectLevel||data.level||'',data.objectName||'',data.recipient||'',plan.submittedBy||'',item.reviewer||(item.reviewers||[]).join('、'),
        item.name||'',item.value??'',assessment.rank?`${assessment.rank}/${assessment.total||''}`:'',plan.reason||'',plan.plan||'',plan.expectedAt||'',
        wfStageTime(batch.firstDeliveredAt||data.sentAt||data.createdAt,''),wfStageTime(item.time?.submittedAt||plan.submittedAt||batch.latestSubmittedAt,''),
        review.action==='approve'?'审核通过':review.action==='return'?'审核退回':WF_LABELS[item.state]||'',review.comment||'',wfStageTime(item.time?.reviewedAt||review.at||batch.latestReviewedAt,''),
        data.workflowId||data.taskId||data.id||'',item.sourceBatchId||batch.id||'',data.cardMsgId||data.cardMessageId||'',hidden.reason||'',hidden.by||'',wfStageTime(hidden.at,'')
      ].map(wfExportText));
    }
  }
  return rows;
}
function wfExportSelectedExcel(){
  const rows=wfExportRows();if(!rows.length){wfNotice('请先勾选要导出的任务',true);return;}
  const cell=value=>`<td style="mso-number-format:'\\@'">${esc(value)}</td>`;
  const html=`<html><head><meta charset="utf-8"></head><body><table border="1"><thead><tr>${WF_EXPORT_HEADERS.map(value=>`<th>${esc(value)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell).join('')}</tr>`).join('')}</tbody></table></body></html>`;
  const blob=new Blob(['\ufeff',html],{type:'application/vnd.ms-excel;charset=utf-8'}),url=URL.createObjectURL(blob),anchor=document.createElement('a');
  anchor.href=url;anchor.download=`汽车系统使用率_全量与审批_${new Date().toISOString().slice(0,10)}.xls`;document.body.appendChild(anchor);anchor.click();anchor.remove();URL.revokeObjectURL(url);
  wfNotice(`已导出所选 ${wfState.selected.size} 条任务，共 ${rows.length} 行指标数据。`);
}
// 清空选择。message 用于「翻页／改筛选」这类必须让用户知道「选择已失效」的场景
// （步骤16 第4条：避免隐藏不可见记录）。
function wfClearSelection(message){
  const had=Boolean(wfState.selected&&wfState.selected.size);
  if(had)wfState.selected.clear();
  if(had)wfUpdateSelBar();
  if(message)wfNotice(message);
  return had;
}
function wfSelectedCount(){return wfState.selected?wfState.selected.size:0;}
function wfToggleBatchSelection(id,checked){
  if(!wfState.selected)wfState.selected=new Set();
  if(checked)wfState.selected.add(id);else wfState.selected.delete(id);
  wfUpdateSelBar();
}
function wfSelectAllOnPage(){wfState.selected=new Set(wfPageBatchIds());wfUpdateSelBar();}
function wfDeselectAll(){wfState.selected=new Set();wfUpdateSelBar();}
async function wfResendBatches(batches){
  const logical=(batches||[]).filter(batch=>['feedback','product_feedback','business_feedback'].includes(batch?.data?.cardType));
  if(!logical.length){wfNotice('所选记录中没有可重新推送的整改反馈卡',true);return;}
  const batchIds=[...new Set(logical.flatMap(batch=>Array.isArray(batch.batchIds)&&batch.batchIds.length?batch.batchIds:[batch.id]))];
  if(!confirm(`确认重新推送 ${logical.length} 条整改任务？\n只会提醒仍待填写或已退回的指标，不新增整改任务和待提交数。`))return;
  wfNotice('正在重新推送，请稍候…');
  try{
    const result=await api('/api/workflow/batches/batch-resend',{method:'POST',body:JSON.stringify({batchIds,operationId:crypto.randomUUID()})});
    const failed=result.results?.filter(row=>!row.ok)||[];
    wfNotice(failed.length?`已重新推送 ${result.sent} 条，${failed.length} 条未发送：${failed.map(row=>row.error).join('；')}`:`已重新推送 ${result.sent} 条；原整改任务和待提交数均未增加。`,Boolean(failed.length));
    wfDeselectAll();
  }catch(error){wfNotice(error.message,true);}
}
// 执行手册 §9.2.6（步骤 13.6）：**只给「全量与审批」的记录列表**加固定表头。
// 表头是列表容器内的一个普通兄弟行，sticky 相对页面滚动容器生效；
// ① 不给列表容器加 height/overflow（否则会多出第二层纵向滚动条）；
// ② 顶栏 .topbar 本身也是 sticky:top:0，因此表头的 top 必须等于实测顶栏高度
//    （沿用全量指标明细的既有做法：JS 写回 CSS 变量，而不是写死 76px）。
function syncWfListHeadOffset(){
  const topbar=document.querySelector('.topbar');
  const height=topbar?Math.round(topbar.getBoundingClientRect().height):0;
  const root=document.documentElement;
  if(height>0&&root.style.getPropertyValue('--wf-list-head-top')!==`${height}px`)root.style.setProperty('--wf-list-head-top',`${height}px`);
}
if(typeof window!=='undefined'&&typeof window.addEventListener==='function')window.addEventListener('resize',()=>{try{syncWfListHeadOffset()}catch{}});
function renderWorkflowList(){
  renderActionFilters();
  wfRenderSelectionBar();
  const all=wfState.batches;
  // 六张状态卡与下方记录来自同一次 workbench 响应。点击卡片按对应状态筛选；
  // 隐藏／恢复后会强制重取这份权威响应，因此卡片、列表与使用监控不会各算一套。
  const stats=Array.isArray(wfState.stats)?wfState.stats:[];
  $('#wfSummary').innerHTML=stats.map(item=>`<button type="button" class="wf-stat wf-stat-button is-strip" data-wf-stat="${esc(item.key)}"><span>${esc(item.label)}</span><strong>${Number(item.value)||0}</strong><small>涉及 ${Number(item.recipientCount)||0} 人 · ${Number(item.metricCount)||0} 项指标 · 逾期 ${Number(item.overdueTaskCount)||0} 条</small><small>最近更新 ${item.latestAt?esc(new Date(item.latestAt).toLocaleString('zh-CN')):'—'}</small></button>`).join('');
  $('#wfSummary').className='wf-summary is-strip';
  $('#wfSummary').hidden=!stats.length;
  const shown=all.filter(batch=>!batch._locallyRemoved);
  // 固定表头（§9.2.6）：只在有记录时出现；纯展示行，不承载任何操作，避免与批量选择条重复。
  const listHead=shown.length?'<div class="wf-list-head" id="wfListHead" role="presentation"><span class="wf-list-head-main">对象 · 周期 · 接收人</span><span class="wf-list-head-time" data-wf-head-time>发送 / 提交 / 审核时间</span><span class="wf-list-head-state">任务状态</span><span class="wf-list-head-actions">操作</span></div>':'';
  $('#wfList').innerHTML=listHead+(shown.length?`<div class="wf-records">${shown.map(b=>wfRecordCardHtml(b)).join('')}</div>`:'<div class="empty">当前没有相关记录。新推送的分项卡片将在这里进入处理流程。<br>历史确认记录仍保留在「京ME推送管理」。</div>');
  syncWfListHeadOffset();
  $('#wfPage').textContent=`共 ${wfState.total} 条 · 第 ${Math.floor(wfState.offset/50)+1} 页`;
  $('#wfPrev').disabled=wfState.offset===0;$('#wfNext').disabled=wfState.offset+50>=wfState.total;
}
async function wfOpen(id){
  try{
    const merged=wfBatchOf(id),r=Array.isArray(merged?.batchIds)&&merged.batchIds.length>1?{data:merged.data,actor:wfState.actor}:await api(`/api/workflow/batches/${encodeURIComponent(id)}`),d=r.data;
    $('#wfDetailBody').innerHTML=`<div class="wf-detail-title"><span class="wf-kicker">数据与行动 / 本期处理</span><h2>${esc(d.objectName)}</h2><p>${esc(d.period)} · 接收人 ${esc(d.recipient)}</p></div><div class="wf-info">${['product_feedback','business_feedback'].includes(d.cardType)&&d.reviewRequired===false?'未配置审核人，逐项提交后记为“已提交，无需审核”；提交不代表实际整改完成。':'逐项提交即进入审核管理员审阅，不设本人二次确认。计划通过不代表实际整改完成。'}</div>${d.items.map(m=>wfItemHtml(id,m,r.actor,'detail')).join('')}`;
    $('#wfDetail').showModal();
  }catch(e){wfNotice(e.message,true)}
}
function wfOpenItemDetail(batchId,itemId){
  const batch=wfBatchOf(batchId),item=batch?.data?.items?.find(row=>String(row.id)===String(itemId));
  if(!batch||!item){wfNotice('未找到这条指标详情，请刷新后重试',true);return;}
  const d=batch.data;
  $('#wfDetailBody').innerHTML=`<div class="wf-detail-title"><span class="wf-kicker">数据与行动 / 指标详情</span><h2>${esc(item.name)}</h2><p>${esc(d.objectName)} · ${esc(d.period)} · 接收人 ${esc(d.recipient)}</p></div>${wfItemHtml(batchId,item,wfState.actor,'detail')}`;
  $('#wfDetail').showModal();
}
function wfStatDialog(){
  let dialog=$('#wfStatDialog');if(dialog)return dialog;
  dialog=document.createElement('dialog');dialog.id='wfStatDialog';dialog.className='modal wf-stat-dialog';
  dialog.innerHTML='<div class="modal-card"><div class="modal-head"><h2 id="wfStatTitle">指标明细</h2><button type="button" class="icon-btn" data-wf-stat-close>×</button></div><div id="wfStatBody"><div class="empty">正在读取…</div></div></div>';
  document.body.append(dialog);dialog.querySelector('[data-wf-stat-close]').onclick=()=>dialog.close();dialog.onclick=e=>{if(e.target===dialog)dialog.close();};return dialog;
}
async function wfOpenStat(state){
  const dialog=wfStatDialog(),body=dialog.querySelector('#wfStatBody'),title={pending_submission:'待提交',review:'待审核',returned:'已退回',disputed:'异议处理中',approved:'审核通过',submitted:'已提交，无需审核'}[state]||'指标明细';
  dialog.querySelector('#wfStatTitle').textContent=title;body.innerHTML='<div class="empty">正在读取具体指标…</div>';dialog.showModal();
  try{
    // 统计卡详情必须复用主列表当前的完整筛选条件。未选择角色时不发送 role 参数，
    // 表示全部角色；不能把响应里的兼容字段 role 再拼回去造成隐式单角色过滤。
    const params=new URLSearchParams({offset:'0',tab:wfState.tab,q:wfState.query,dateType:wfState.dateType,dateFrom:wfState.dateFrom,dateTo:wfState.dateTo,state});
    for(const [name,values] of Object.entries({level:wfState.levels,role:wfState.roles,cardType:wfState.cardTypes,metricId:wfState.metricIds}))for(const value of values||[])params.append(name,value);
    const data=await api('/api/workflow/workbench?'+params),rows=data.batches;
    body.innerHTML=rows.length?rows.map(batch=>{const d=batch.data,items=d.items||[],personal=d.destinationKind!=='group'&&d.recipient;return `<article class="wf-stat-item wf-task-summary-card"><header><div><b>${esc(d.objectName||d.recipient||'整改任务')}</b><small>${esc(d.cardTypeLabel||d.cardType||'整改卡')} · ${esc(d.periodType==='month'?'月度':'周度')} · ${esc(d.period||d.periodLabel||d.periodKey||'—')}</small></div>${wfStateBadge(items.some(x=>['pending','fill'].includes(x.state))?'fill':items[0]?.state)}</header><p class="wf-task-meta"><b>${personal?'个人':'群聊'}：</b>${esc(d.recipient||d.groupName||d.groupId||'—')} · 发送 ${esc(batch.pushAt||batch.createdAt?new Date(batch.pushAt||batch.createdAt).toLocaleString('zh-CN',{hour12:false}):'—')} · ${items.length} 项指标</p><div class="wf-task-metrics">${items.map(item=>`<span>${esc(item.name)} ${wfStateBadge(item.state)}</span>`).join('')}</div></article>`;}).join(''):'<div class="empty">当前筛选下没有对应任务。</div>';
  }catch(error){body.innerHTML=`<div class="empty">${esc(error.message)}</div>`;}
}
function wfEffectHtml(effect,unit){if(!effect)return '';const tone={improved:'effect-good',worse:'effect-bad',same:'effect-flat',changed:'effect-info',pending:'effect-pending'}[effect.status]||'effect-pending';const value=v=>Number.isFinite(v)?(unit==='number'?v.toLocaleString('zh-CN',{maximumFractionDigits:4}):(v*100).toFixed(1)+'%'):'—';return `<div class="wf-effect ${tone}"><div><small>整改前</small><b>${value(effect.before)}</b></div><span>→</span><div><small>${effect.comparisonPeriod?.periodLabel||'下一可比周期'}</small><b>${value(effect.after)}</b></div><strong>${esc(effect.label)}</strong></div>`;}
// mode：'review'＝审核列表行内（支持首次审核；原审核人可重新驳回）、'hidden'＝已隐藏记录行内（可恢复展示）、
// 'detail'＝「查看详情」弹窗（**只读**：不含隐藏、审核通过、退回按钮，避免同一动作两个入口）。
function wfItemHtml(id,m,actor,mode='detail'){
  if(m.state==='notified')return bulletinPreviewHtml({objectName:m.name,period:'仅通报，无需回执',items:[m]});
  // 审核人「配置即授权」（与 v3.5.56 服务端 reviewAuthority() 同一口径）：
  // 被配置为该方案审核人（reviewer 或 reviewers 之一）即可审阅，不再额外要求后台菜单权限。
  const isReviewer=m.reviewer===actor||(m.reviewers||[]).includes(actor);
  let form='';
  if(mode==='review'&&isReviewer&&m.review?.by===actor&&m.state==='approved')form=`<form class="wf-action-form" data-batch="${esc(id)}" data-item="${esc(m.id)}" data-version="${m.version}">${wfRejectFields('重新驳回原因')}<div class="wf-actions"><button type="submit" class="ghost-btn wf-btn-return" name="action" value="return">重新驳回</button><span role="status"></span></div></form>`;
  if(mode==='review'&&canDo('workflow.resolve')&&m.product===actor&&m.state==='disputed')form=`<form class="wf-action-form" data-batch="${esc(id)}" data-item="${esc(m.id)}" data-version="${m.version}"><label>核查结论<select class="control" name="resolution"><option value="unchanged">数据无误</option><option value="corrected">数据有误，需要更正</option></select></label><label>更正值（${m.unit==='number'?'数值':'%'}）<input class="control" type="number" name="value" min="0" max="${m.unit==='number'?1e12:100}" step="any" placeholder="仅数据有误时填写"></label><label>核查说明<textarea class="control" name="comment" rows="3" maxlength="1000" required></textarea></label><div class="wf-actions"><button type="submit" class="primary-btn" name="action" value="resolve">提交核查结论</button><span role="status"></span></div></form>`;
  // 隐藏信息（原因／说明／操作人／时间）在任何模式下都完整可读；
  // 「恢复展示」只在**已隐藏记录**行内出现——这是唯一的恢复入口，详情弹窗不重复提供动作。
  const visibility=m.hidden?`<div class="wf-callout"><b>已隐藏</b><p>${esc(m.hidden.reason)}${m.hidden.note?'：'+esc(m.hidden.note):''} · 隐藏人 ${esc(m.hidden.by)}${m.hidden.at?' · '+esc(new Date(m.hidden.at).toLocaleString('zh-CN',{hour12:false})):''}</p>${mode==='hidden'?`<button class="ghost-btn" type="button" data-wf-restore data-batch="${esc(id)}" data-item="${esc(m.id)}">恢复展示</button>`:''}</div>`:'';
  const history=Array.isArray(m.history)?m.history:[];
  const assessment=m.assessment||{kind:'missing',label:'暂无判断结果'};
  return `<article class="wf-item"><header><div><small>${esc(m.system)}</small><h3>${esc(m.name)}</h3></div>${Array.isArray(m.failedRegions)&&m.state==='confirmed'?'<span class="wf-badge">'+(assessment.kind==='pass'?'无需整改':'仅通报')+'</span>':wfStateBadge(m.state)}</header>${Array.isArray(m.failedRegions)?wfProductTable(m):`<div class="wf-metric-value">${Number.isFinite(Number(m.value))?Number(m.value).toFixed(2):'—'}<small>${m.unit==='number'?'':'%'}</small><span>${assessment.kind==='fail'?'未达标':assessment.kind==='pass'?'已达标':'暂无判断'}</span></div>`}<p class="wf-rule">${esc(assessment.label)}${assessment.rank?` · 第 ${assessment.rank}/${assessment.total} 名`:''}</p>${wfEffectHtml(m.effect,m.unit)}<details class="wf-definition"><summary>统计口径与责任人</summary><p>${esc(m.definition)}</p><p>审核管理员：${esc(m.reviewer||(Array.isArray(m.failedRegions)?'未配置（无需审核）':'未配置'))} · 产品负责人：${esc(m.product||'不参与本整改环节')}</p></details>${m.plan?`<div class="wf-plan"><div><span>未达标原因</span><p>${esc(m.plan.reason)}</p></div><div><span>整改计划</span><p>${esc(m.plan.plan)}</p></div><div><span>预计完成</span><p>${esc(m.plan.expectedAt)}</p></div><small>提交人 ${esc(m.plan.submittedBy)} · ${esc(new Date(m.plan.submittedAt).toLocaleString('zh-CN'))}</small></div>`:''}${m.dispute?`<div class="wf-callout"><b>数据异议</b><p>${esc(m.dispute.reason)}</p>${m.dispute.comment?`<p>核查说明：${esc(m.dispute.comment)}</p><p>更正前 ${m.dispute.previousValue}${m.unit==='number'?'':'%'} → 当前 ${m.dispute.newValue}${m.unit==='number'?'':'%'}</p>`:''}</div>`:''}${m.review?`<div class="wf-callout"><b>审核结果</b><p>${m.review.action==='approve'?'审核通过':'审核驳回'}${m.review.comment?`：${esc(m.review.comment)}`:''}${m.review.by?` · 审核人 ${esc(m.review.by)}`:''}${m.review.at?` · ${esc(new Date(m.review.at).toLocaleString('zh-CN',{hour12:false}))}`:''}</p></div>`:''}${form}${!form?`<p class="wf-readonly">${mode==='detail'?'详情为只读内容；「隐藏此整改任务」在列表行操作；首次审核请在京ME审核卡完成。':'按当前职责只读。接收人的填写、修改和确认请在原京ME卡片操作。'}</p>`:''}${visibility}<details class="wf-timeline"><summary>查看 ${history.length} 条流转记录</summary>${history.map(h=>`<div><b>${esc(({submit:'确认并提交',approve:'计划通过',return:'退回修改',dispute:'提交异议',resolve:'核查处理',accept_resolution:'认可核查结果'})[h.action]||h.action)}</b><small>${esc(h.actor)} · ${esc(new Date(h.at).toLocaleString('zh-CN'))}</small><p>${esc(WF_LABELS[h.before?.state])} → ${esc(WF_LABELS[h.after?.state])}</p>${h.after?.plan?`<p>原因：${esc(h.after.plan.reason)}<br>计划：${esc(h.after.plan.plan)}<br>预计完成：${esc(h.after.plan.expectedAt)}</p>`:''}${h.after?.review?.comment?`<p>意见：${esc(h.after.review.comment)}</p>`:''}${h.after?.dispute?.comment?`<p>核查：${esc(h.after.dispute.comment)} · ${h.after.dispute.previousValue}${m.unit==='number'?'':'%'} → ${h.after.dispute.newValue}${m.unit==='number'?'':'%'}</p>`:''}</div>`).join('')||'<p>尚未操作</p>'}</details></article>`;
}
async function wfSettings(){ setView('push'); selectPushTab('people'); }
function wfReviewerRow(r={}){return `<div class="wf-person-row"><input class="control" name="recipient" value="${esc(r.recipient||'')}" placeholder="接收人ERP" required><span>→</span><input class="control" name="reviewer" value="${esc(r.reviewer||'')}" placeholder="审核管理员ERP" required><button type="button" class="ghost-btn" data-remove-person>删除</button></div>`}
function bulletinPreviewHtml(d){return compactBulletin(d);}
// 预览一律走 wfPreview()（真实 cardData + nativeCardPreview），不再保留第二套摘要卡 HTML。
let pushPreviewRevision=0,pushPreviewBusy=false,pushSendBusy=false;
// 指标整改卡必须先在「负责人多选」里选人：没有负责人就没有接收人，不能预览或推送。
// 这个判定 syncPushButtons() 和 invalidatePushPreview() 都要用，抽成一处——v92 的 hotfix：
// 原来只在 syncPushButtons() 里声明成局部变量，invalidatePushPreview() 直接引用了它，
// 于是每次「清除预览」（表单改动、切卡片类型、勾选负责人、保存人员配置）都抛 ReferenceError：
// 预览区不刷新、提示文案不更新，负责人勾选的后续同步也被中断。
function pushOwnersReady(){return typeof indicatorOwnerReady==='function'?indicatorOwnerReady($('#pushCardType').value):true;}
function syncPushButtons(){
  const owners=pushOwnersReady();
  const valid=typeof canDo==='function'&&canDo('push.manual')&&PUSH_DATA?.hasData!==false&&owners&&($('#pushCardType').value!=='bulletin'||$$('#pushMetrics input:checked:not(:disabled)').length>0);
  for(const b of [$('#previewPush'),$('#pushForm button[type=submit]')])if(b)b.disabled=!valid||pushPreviewBusy||pushSendBusy;
  return valid;
}
function invalidatePushPreview(){
  pushPreviewRevision++;wfRequestId=null;pushPreviewBusy=false;
  const preview=$('#cardPreview');if(!preview)return;
  const owners=pushOwnersReady();
  const valid=syncPushButtons();
  const message=valid?'配置已变化，请重新预览卡片':PUSH_DATA?.hasData===false?'当前周期暂无真实数据，不能预览或推送':owners?'请选择至少一个有数据的指标':'请先在上方「负责人多选」里选择至少一位负责人';
  preview.innerHTML=`<div class="empty">${esc(message)}</div>`;$('#pushMessage').textContent=message;
}
async function wfPreview(){
  if(!syncPushButtons())throw Error(PUSH_DATA?.hasData===false?'当前周期暂无真实数据，不能推送':'请选择至少一个有数据的指标');
  const payload=pushPayload(),fingerprint=JSON.stringify(payload),revision=++pushPreviewRevision,responsibility=payload.recipientMode==='responsibility';
  pushPreviewBusy=true;syncPushButtons();$('#cardPreview').innerHTML='<div class="empty">正在按后台实际卡片生成预览…</div>';
  try{
    const targets=typeof rankingPushTargets==='function'?rankingPushTargets(payload):null;
    if(targets){
      if(!targets.length)throw Error('请至少填写一位接收人 ERP 或勾选一个群聊');
      // 各接收目标的卡片内容相互独立，并行生成，避免多群聊／多 ERP 时按人数线性等待。
      const responses=await Promise.all(targets.map(async target=>({label:target.label,response:await api('/api/workflow/preview',{method:'POST',body:JSON.stringify(target.body)})})));
      if(revision!==pushPreviewRevision||fingerprint!==JSON.stringify(pushPayload()))throw Object.assign(Error('配置已变化，请重新预览'),{stale:true});
      $('#cardPreview').innerHTML=responses.map(x=>`<section class="recipient-card-preview"><h4>${esc(x.label)}</h4>${nativeCardPreview(x.response.card,x.response.cards)}</section>`).join('');return payload;
    }
    if(responsibility){const r=await api('/api/workflow/region-preview',{method:'POST',body:JSON.stringify(payload)});if(revision!==pushPreviewRevision||fingerprint!==JSON.stringify(pushPayload()))throw Object.assign(Error('配置已变化，请重新预览'),{stale:true});$('#cardPreview').innerHTML=regionPreviewHtml(r);return payload;}
    const recipients=payload.destinationKind==='person'?payload.recipients:[payload.recipient];if(payload.destinationKind==='person'&&!recipients.length)throw Error(payload.ownerErps?'请至少选择一位负责人':'请至少填写一位推送人 ERP');
    const previewResults=await Promise.all(recipients.map(async recipient=>{try{return {ok:true,recipient,response:await api('/api/workflow/preview',{method:'POST',body:JSON.stringify({...payload,recipient,ownerErps:payload.ownerErps?[recipient]:undefined,recipients:undefined})})};}catch(error){return {ok:false,recipient,error};}}));
    const responses=previewResults.filter(x=>x.ok).map(x=>({...x.response,recipient:x.recipient})),skipped=previewResults.filter(x=>!x.ok).map(x=>({recipient:x.recipient,reason:x.error.message}));
    if(!payload.ownerErps&&skipped.length)throw Error(skipped[0].reason);
    if(!responses.length&&skipped.length)throw Error(skipped.map(x=>`${x.recipient}：${x.reason}`).join('；'));
    if(revision!==pushPreviewRevision||fingerprint!==JSON.stringify(pushPayload()))throw Object.assign(Error('配置已变化，请重新预览'),{stale:true});
    $('#cardPreview').innerHTML=responses.map(r=>`<section class="recipient-card-preview"><h4>${payload.destinationKind==='person'?'推送给 '+esc(r.recipient||payload.recipient):'群聊卡片'}</h4>${nativeCardPreview(r.card,r.cards)}</section>`).join('')+(skipped.length?`<section class="wf-info">已跳过：${skipped.map(x=>`${esc(x.recipient)}（${esc(x.reason)}）`).join('；')}</section>`:'');return payload;
  }catch(e){if(revision!==pushPreviewRevision)e.stale=true;if(!e.stale)$('#cardPreview').innerHTML=`<div class="empty">${esc(e.message)}</div>`;throw e;}
  finally{if(revision===pushPreviewRevision){pushPreviewBusy=false;syncPushButtons();}}
}
$('#previewPush').onclick=async()=>{try{$('#pushMessage').textContent='正在按后台规则生成预览…';await wfPreview();$('#pushMessage').textContent='预览已更新，内容与输入组件均来自实际发送的卡片结构'}catch(e){if(!e.stale)$('#pushMessage').textContent=e.message}};
$('#pushForm').onsubmit=async e=>{
 e.preventDefault();if(pushSendBusy||pushPreviewBusy)return;pushSendBusy=true;syncPushButtons();let locked=[];
 try{
  const payload=await wfPreview(),responsibility=payload.recipientMode==='responsibility';
  locked=[$('#dataMonth'),...$$('#pushForm input,#pushForm select,#pushForm textarea')].filter(Boolean).map(n=>[n,n.disabled]);locked.forEach(([n])=>n.disabled=true);
  const targets=typeof rankingPushTargets==='function'?rankingPushTargets(payload):null;
  if(targets){
   if(!targets.length)throw Error('请至少填写一位接收人 ERP 或勾选一个群聊');
   const sent=await Promise.allSettled(targets.map(target=>api('/api/workflow/send',{method:'POST',body:JSON.stringify({...target.body,requestId:crypto.randomUUID(),confirmGroup:target.kind==='group'})})));
   const failed=sent.map((result,index)=>({result,target:targets[index]})).filter(x=>x.result.status==='rejected');if(failed.length)throw Error(`未发送成功：${failed.map(x=>`${x.target.label}（${x.result.reason?.message||'请求失败'}）`).join('；')}`);
  } else if(responsibility){wfRequestId||=crypto.randomUUID();const sent=await api('/api/workflow/region-send',{method:'POST',body:JSON.stringify({...payload,requestId:wfRequestId,confirmRecipients:true})});if(sent.complete===false){await loadPushHistory();if(sent.retrySafe)wfRequestId=null;throw Object.assign(Error(sent.message+(sent.retrySafe?'；请重试本次推送。':'；请勿新建请求重复推送。')),{retrySafe:sent.retrySafe===true});}}
  else {const recipients=payload.destinationKind==='person'?payload.recipients:[payload.recipient],results=await Promise.allSettled(recipients.map(recipient=>api('/api/workflow/send',{method:'POST',body:JSON.stringify({...payload,recipient,ownerErps:payload.ownerErps?[recipient]:undefined,recipients:undefined,requestId:crypto.randomUUID(),confirmGroup:payload.destinationKind==='group'})}))),sent=[],skipped=[];results.forEach((result,index)=>{const recipient=recipients[index];if(result.status==='fulfilled')sent.push(recipient);else skipped.push(`${recipient}（${result.reason?.message||'请求失败'}）`);});if(!sent.length&&skipped.length)throw Error(`未发送成功：${skipped.join('；')}`);if(skipped.length)$('#pushMessage').textContent=`已发送 ${sent.length} 位；已跳过 ${skipped.length} 位：${skipped.join('；')}`;}
  if(!$('#pushMessage').textContent.startsWith('已发送 '))$('#pushMessage').textContent=['bulletin','ranking_bulletin'].includes(payload.cardType)?'通报卡已发送，无需填写回执。':'整改反馈卡已发送，可在「数据与行动」查看处理进度';wfRequestId=null;await loadPushHistory();
 }catch(error){if(error?.retrySafe===true||/RATE_LIMITED|发送前状态保存失败|京ME尚未调用/i.test(String(error?.message||'')))wfRequestId=null;if(!error.stale)$('#pushMessage').textContent=error.message;}
 finally{locked.forEach(([n,disabled])=>n.disabled=disabled);pushSendBusy=false;syncPushButtons();}
};
for(const event of ['input','change'])$('#pushForm').addEventListener(event,invalidatePushPreview);
document.addEventListener('push-config-changed',invalidatePushPreview);
syncPushButtons();
$('#pushCardType').onchange=()=>{syncPushCardMode();invalidatePushPreview();};

// 切子 Tab 时**清空选择并提示**（步骤16 第4条）：不同子 Tab 的记录集合不同，
// 留着旧选择会让「隐藏所选」作用在看不见的记录上。只有真的选过东西才提示。
$('#wfTabs').onclick=e=>{
  const b=e.target.closest('[data-wf-tab]');if(!b)return;
  const dropped=wfClearSelection('');
  wfState.tab=b.dataset.wfTab;wfState.offset=0;$$('#wfTabs button').forEach(x=>x.classList.toggle('active',x===b));
  if(dropped)wfNotice('已切换子页，之前的批量选择已清空。');
  renderWorkflow();
};
$('#wfSummary').onclick=e=>{const button=e.target.closest('[data-wf-stat]');if(button)wfOpenStat(button.dataset.wfStat);};
// 标题区点击 = 收起／展开这一条（默认展开）；只替换该条记录的 DOM，不发请求、不打开独立详情弹窗。
// 列表行点击分派：查看详情（弹窗）／隐藏此整改任务（勾选指标弹窗）／收起展开（仅行内展开的子 Tab）。
// 三者都在**记录行上**，不在详情弹窗里，避免同一动作出现两个入口（手册 §1.1.4／§1.1.8）。
$('#wfList').onclick=e=>{
  const itemDetail=e.target.closest('[data-wf-item-detail]');
  if(itemDetail){wfOpenItemDetail(itemDetail.dataset.batch,itemDetail.dataset.item);return;}
  const detail=e.target.closest('[data-wf-detail]');
 if(detail){wfOpen(detail.dataset.wfDetail);return;}
 const resend=e.target.closest('[data-wf-resend-record]');
 if(resend){const batch=wfBatchOf(resend.dataset.wfResendRecord);if(batch)wfResendBatches([batch]);return;}
 const hideRecord=e.target.closest('[data-wf-hide-record]');
 if(hideRecord){wfOpenHideDialog(hideRecord.dataset.wfHideRecord);return;}
 const restoreRecord=e.target.closest('[data-wf-restore-record]');
 if(restoreRecord){wfOpenRestoreDialog(restoreRecord.dataset.wfRestoreRecord);return;}
 const b=e.target.closest('[data-wf-toggle]');if(!b)return;const id=b.dataset.wfToggle;if(wfCollapsed.has(id))wfCollapsed.delete(id);else wfCollapsed.add(id);const card=b.closest('.wf-record-card'),batch=wfBatchOf(id);if(card&&batch)card.outerHTML=wfRecordCardHtml(batch);};
// 记录行复选框：用 `change` 事件委托到 #wfList（复选框在重渲染后会被替换，逐节点绑 onclick 会丢）。
// 勾选框不触发展开／收起，也不会打开任何弹窗。
$('#wfList').addEventListener('change',e=>{
  const box=e.target.closest('[data-wf-batch-check]');if(!box)return;
  wfToggleBatchSelection(box.dataset.wfBatchCheck,box.checked);
});
// 批量选择条：同样委托到 document，#wfBatchSelBar 里的按钮每次 innerHTML 都会重建。
document.addEventListener('click',e=>{
  const all=e.target.closest('[data-wf-sel-all]');
  if(all){wfSelectAllOnPage();return;}
  const none=e.target.closest('[data-wf-sel-none]');
  if(none){wfDeselectAll();return;}
  const exportButton=e.target.closest('[data-wf-sel-export]');
  if(exportButton){wfExportSelectedExcel();return;}
  const resend=e.target.closest('[data-wf-sel-resend]');
  if(resend){wfResendBatches([...(wfState.selected||[])].map(wfBatchOf).filter(Boolean));return;}
  const hide=e.target.closest('[data-wf-sel-hide]');
  if(hide){wfOpenBatchHideDialog();return;}
});
// 翻页／重新筛选同样清空选择并提示：换了一页之后原来勾的记录已经不在屏幕上。
$('#wfRefresh').onclick=()=>{wfClearSelection('已刷新记录，批量选择已清空。');renderWorkflow(true)};
$('#wfPrev').onclick=()=>{wfClearSelection('已翻页，批量选择已清空。');wfState.offset=Math.max(0,wfState.offset-50);renderWorkflow()};
$('#wfNext').onclick=()=>{wfClearSelection('已翻页，批量选择已清空。');wfState.offset+=50;renderWorkflow()};$('#wfSettingsButton').onclick=wfSettings;
$$('[data-close-dialog]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
// 审核／退回（手册 §2.1：退回必须填写审阅意见）。用服务端返回的最新文档就地更新这一条并只刷新当前记录，
// 不整页重取、不跳详情页。挂在 document 上委托，使列表内的表单与兼容的详情弹窗共用同一段处理。
document.addEventListener('submit',async e=>{const f=e.target.closest('.wf-action-form');if(!f)return;e.preventDefault();const buttons=f.querySelectorAll('button'),status=f.querySelector('[role=status]'),data=Object.fromEntries(new FormData(f));const action=e.submitter?.value;if(action==='return'&&!String(data.rejectReason||'').trim()){status.textContent='驳回必须先选择原因';return;}if(action==='return'&&data.rejectReason==='other'&&!String(data.rejectOther||'').trim()){status.textContent='选择“其他”时必须填写补充说明';return;}buttons.forEach(b=>b.disabled=true);status.textContent='正在保存…';try{const result=await api(`/api/workflow/batches/${f.dataset.batch}/action`,{method:'POST',body:JSON.stringify({...data,itemId:f.dataset.item,version:Number(f.dataset.version),action})});if(!wfApplyActionDocument(f.dataset.batch,f.dataset.item,result))renderWorkflowList();wfNotice(action==='approve'?'已审核通过':'已退回修改');}catch(error){status.textContent=error.message;buttons.forEach(b=>b.disabled=false)}});
document.addEventListener('submit',async e=>{const f=e.target.closest('.wf-stat-review');if(!f)return;e.preventDefault();const action=e.submitter?.value,status=f.querySelector('[role=status]'),comment=String(new FormData(f).get('comment')||'').trim();if(action==='return'&&!comment){status.textContent='退回必须填写审阅意见';return;}const buttons=f.querySelectorAll('button');buttons.forEach(button=>button.disabled=true);status.textContent='正在保存…';try{const result=await api(`/api/workflow/batches/${f.dataset.batch}/action`,{method:'POST',body:JSON.stringify({itemId:f.dataset.item,version:Number(f.dataset.version),action,comment})});status.textContent=action==='approve'?'已审核通过':'已退回';if(!wfApplyActionDocument(f.dataset.batch,f.dataset.item,result))renderWorkflowList();await wfOpenStat('review');}catch(error){status.textContent=error.message;buttons.forEach(button=>button.disabled=false);}});
$('#wfConfigBody').onclick=e=>{if(e.target.closest('#wfAddReviewer'))$('#wfReviewers').insertAdjacentHTML('beforeend',wfReviewerRow());if(e.target.closest('[data-remove-person]'))e.target.closest('.wf-person-row').remove()};
$('#wfConfigForm').onsubmit=async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const rules=$$('[data-rule]').map(tr=>({metricId:tr.dataset.rule,...Object.fromEntries([...tr.querySelectorAll('[data-key]')].map(n=>[n.dataset.key,n.value]))})).filter(x=>x.mode);const reviewers=$$('#wfReviewers .wf-person-row').map(row=>({recipient:row.querySelector('[name=recipient]').value.trim(),reviewer:row.querySelector('[name=reviewer]').value.trim()}));const products=$$('.wf-product').map(row=>({system:row.dataset.system,owner:row.querySelector('input').value.trim()})).filter(x=>x.owner);const result=await api('/api/workflow/config',{method:'PUT',body:JSON.stringify({revision:wfConfig.revision,data:{rules,reviewers,products}})});wfConfig={...wfConfig,...result};invalidatePushPreview();$('#wfConfigMessage').textContent='保存成功。新规则和负责人将用于之后的新卡片。';}catch(error){$('#wfConfigMessage').textContent=error.message}finally{b.disabled=false}};
$('#pushHistory').addEventListener('click',e=>{const b=e.target.closest('[data-history-workflow]');if(b){setView('workflow');wfOpen(b.dataset.historyWorkflow)}});
const requestedWorkflow=new URLSearchParams(location.search).get('workflow');
// Deep links are opened by role-ui after the server has confirmed admin access.

// refresh-preview-one-source-v1

// 改筛选后统一走这里：先清空批量选择（并提示），再重新拉列表。
// 步骤16 第4条要求「翻页或修改筛选时明确清空选择并提示」，避免隐藏到看不见的记录。
function wfAfterFilterChange(){
  const dropped=wfClearSelection('');
  if(dropped)wfNotice('筛选条件已变化，之前的批量选择已清空。');
  renderWorkflow();
}
function renderActionFilters(){
 let host=document.getElementById('actionFilters');if(!host){host=document.createElement('div');host.id='actionFilters';host.className='action-filter-panel';document.getElementById('wfList').before(host);}
 const configured=Array.isArray(wfState.cardTypeOptions)&&wfState.cardTypeOptions.length?wfState.cardTypeOptions:[{value:'all',label:'全部卡片类型'},{value:'bulletin',label:'数据通报卡'},{value:'ranking_bulletin',label:'排名通报卡'},{value:'feedback',label:'私聊整改反馈卡'},{value:'product_feedback',label:'产品指标整改卡'},{value:'business_feedback',label:'业务指标整改卡'}];
 const groups={
  roles:{title:'角色',items:[['product_owner','产品负责人'],['region_owner','战区长'],['business_owner','业务指标负责人']]},
  cardTypes:{title:'卡片类型',items:configured.filter(item=>item.value!=='all').map(item=>[item.value,item.label])},
  metricIds:{title:'指标',items:(DATA.metrics||[]).map(item=>[item.id,item.name])},
  states:{title:'任务状态',items:[['pending_submission','待提交'],['review','待审核'],['returned','已退回'],['approved','审核通过'],['submitted','已提交，无需审核'],['disputed','异议处理中'],['resolved','待认可']]},
  levels:{title:'对象层级',items:[['region','战区'],['supervisor','督导'],['store','门店'],['unknown','未标注']]},
 };
 const picker=(name,group)=>{const selected=new Set(wfState[name]||[]),label=selected.size?`已选 ${selected.size} 项`:'全部';return `<label class="wf-multi-field"><span>${esc(group.title)}</span><details class="wf-multi-filter" data-wf-filter="${name}"><summary class="control"><span>${esc(label)}</span></summary><div class="wf-multi-options">${group.items.map(([value,title])=>`<label><input type="checkbox" name="${name}" value="${esc(value)}" ${selected.has(value)?'checked':''}>${esc(title)}</label>`).join('')||'<small>暂无可选项</small>'}</div></details></label>`;};
 host.innerHTML='<form id="actionSearch" class="action-filter-grid"><label>日期类型<select class="control" name="dateType"><option value="push">推送日期</option><option value="fill">填写日期</option><option value="expected">预计完成日期</option></select></label><label>开始日期<input class="control" name="dateFrom" type="date" value="'+esc(wfState.dateFrom)+'"></label><label>结束日期<input class="control" name="dateTo" type="date" value="'+esc(wfState.dateTo)+'"></label>'+Object.entries(groups).map(([name,group])=>picker(name,group)).join('')+'<label class="action-query">对象 / 人员 / 指标<input class="control" name="query" maxlength="100" value="'+esc(wfState.query)+'" placeholder="输入关键词"></label><div class="action-filter-actions"><button type="submit" class="primary-btn">筛选</button><button type="button" class="ghost-btn" data-action-clear>清除</button></div></form>';
 host.querySelector('[name=dateType]').value=wfState.dateType;host.querySelector('form').onsubmit=e=>{e.preventDefault();const form=new FormData(e.target),data={query:String(form.get('query')||''),dateType:String(form.get('dateType')||'push'),dateFrom:String(form.get('dateFrom')||''),dateTo:String(form.get('dateTo')||'')};for(const name of Object.keys(groups))data[name]=form.getAll(name).map(String);Object.assign(wfState,data,{offset:0});wfAfterFilterChange();};
 host.querySelectorAll('.wf-multi-filter').forEach(details=>details.addEventListener('toggle',()=>{if(!details.open)return;host.querySelectorAll('.wf-multi-filter[open]').forEach(other=>{if(other!==details)other.open=false;});}));
 host.onclick=e=>{const b=e.target.closest('button');if(b?.hasAttribute('data-action-clear')){Object.assign(wfState,{query:'',dateType:'push',dateFrom:'',dateTo:'',roles:[],cardTypes:[],metricIds:[],states:[],levels:[],offset:0});wfAfterFilterChange();}};
}

// refresh-action-search-v1


// 隐藏原因使用**正式弹窗**（固定原因单选 + 「其他」必填说明），不用 prompt()/alert()（手册 §2.1／§3 步骤 2）。
const WF_HIDE_REASONS=['测试数据','重复记录','误推送','数据已作废','其他'];
const WF_RESTORE_REASONS=['误隐藏','数据已确认有效','测试结束需恢复','其他'];
let wfHideTarget=null,wfBatchHideTarget=null;
function wfHideDialog(){
 let dialog=document.getElementById('wfHideDialog');if(dialog)return dialog;
 dialog=document.createElement('dialog');dialog.id='wfHideDialog';dialog.className='modal wf-hide-dialog';
 dialog.innerHTML=wfHideDialogHtml();
 document.body.append(dialog);
 // 关闭统一走 wfCloseHideDialog：只是关窗，不发任何请求。
 // 用委托（而不是给每个按钮挂 onclick）绑定「×」与「取消」，
 // 这样即使弹窗被重渲染／被别的分支重建，按钮也一定有反应。
 dialog.onclick=event=>{if(event.target===dialog)wfCloseHideDialog();};
 return dialog;
}
// 「×」与「取消」都带 data-wf-hide-close，因此**只关弹窗、不发任何请求**（步骤16 第2条）。
// 委托挂在 document 上：弹窗节点被替换也照样生效，不会再出现「按钮点了没反应」。
// 另外把 Esc / 浏览器原生关闭也一并收敛到同一个收尾函数，避免残留 wfHideTarget 在下一次提交时串台。
function wfCloseHideDialog(){
 const dialog=document.getElementById('wfHideDialog');
 if(dialog){
  // ⚠️ close() 会抛 InvalidStateError（弹窗并未处于 open 状态时），
  // 必须吞掉它并把收尾放在 try 之外——否则一次抛错就会跳过下面的状态清理，
  // 留下 wfHideTarget／wfBatchHideTarget 未清 + 按钮全禁用，表现就是「弹窗整个没反应」。
  try{
   if(typeof dialog.close==='function'&&dialog.hasAttribute('open'))dialog.close();
   else dialog.removeAttribute('open');
  }catch{ dialog.removeAttribute('open'); }
 }
 const batch=document.getElementById('wfBatchHideDialog');
 if(batch){
  try{
   if(typeof batch.close==='function'&&batch.hasAttribute('open'))batch.close();
   else batch.removeAttribute('open');
  }catch{ batch.removeAttribute('open'); }
 }
 wfHideTarget=null;
 wfBatchHideTarget=null;
}
// 打开弹窗：**先清掉遗留的 open 属性**再判断用哪种方式打开。
// 关键事实（已在本机 Chromium 144 实测复现）：一个非模态打开（带 open 属性）的 <dialog>
// 再去调 showModal() 会抛 InvalidStateError，而 showModal() 抛错时 dialog.open 已经是 true。
// 之后 close() 又因为内部状态没建立而抛 InvalidStateError —— 两个「没反应」叠在一起。
function wfShowHideDialog(dialog){
 if(!dialog)return;
 const native=typeof dialog.showModal==='function';
 if(native&&!dialog.hasAttribute('open')){
  try{dialog.showModal();return;}catch{/* 落到非模态兜底 */}
 }
 if(dialog.hasAttribute('open')||native)return;
 dialog.setAttribute('open','');
 dialog.classList.add('wf-dialog-fallback');
}
document.addEventListener('click',event=>{
 if(event.target.closest('[data-wf-hide-close]'))wfCloseHideDialog();
});
function wfHideDialogHtml(){
 return `<form class="modal-card" id="wfHideForm" novalidate><div class="modal-head"><h2 id="wfHideTitle">隐藏这条整改任务</h2><button type="button" class="icon-btn" data-wf-hide-close aria-label="关闭">×</button></div><p class="wf-hide-lead">一条记录可能包含多个指标。请勾选要隐藏的指标项（可多选），隐藏只作用于所选条目：不影响同记录的其它指标，也不影响同任务键的历史记录。隐藏只改变业务可见性与统计口径，不物理删除原记录、评论、审核轨迹、推送记录或卡片ID；管理员可随时「恢复展示」。</p><fieldset class="wf-hide-items" data-wf-hide-items></fieldset><fieldset class="wf-hide-reasons">${WF_HIDE_REASONS.map((reason,index)=>`<label><input type="radio" name="reason" value="${esc(reason)}"${index===0?' checked':''}>${esc(reason)}</label>`).join('')}</fieldset><label class="wf-hide-note">补充说明（选择「其他」时必填）<textarea class="control" name="note" rows="3" maxlength="300" placeholder="请说明隐藏原因"></textarea></label><p class="form-message" role="status" data-wf-hide-status></p><div class="wf-actions"><button type="submit" class="primary-btn" data-wf-hide-submit>确认隐藏</button><button type="button" class="ghost-btn" data-wf-hide-close>取消</button></div></form>`;
}
// 列出该记录**当前可见**的指标项（已隐藏项不重复出现），默认全选，管理员可取消勾选再确认。
// 每次打开都重建表单内容并**把所有按钮恢复为可用**——这是「点了没反应」的另一半修复：
// 旧实现在提交时禁用全部按钮，只有 catch 分支恢复，一旦请求悬挂或用户在请求中关窗，
// 下次打开就是三个禁用按钮，看起来就是弹窗整个失灵。
function wfOpenHideDialog(batchId){
 const batch=wfBatchOf(batchId),dialog=wfHideDialog();wfBatchHideTarget=null;wfHideTarget={batchId};
 if(Array.isArray(batch?.batchIds)&&batch.batchIds.length>1){wfOpenMergedHideDialog(batch);return;}
 dialog.querySelector('.modal-card').outerHTML=wfHideDialogHtml();
 const items=((batch?.data?.items)||[]).filter(m=>!m.hidden);
 dialog.querySelector('[data-wf-hide-items]').innerHTML=items.length?items.map(m=>`<label class="wf-hide-pick"><input type="checkbox" name="itemIds" value="${esc(m.id)}" checked><span><b>${esc(m.name)}</b><small>${esc(m.system||'')} · ${esc(WF_LABELS[m.state]||m.state)}</small></span></label>`).join(''):'<p class="wf-readonly">当前记录没有可隐藏的指标项。</p>';
 dialog.querySelector('#wfHideTitle').textContent=`隐藏整改任务：${batch?.data?.objectName||'本条记录'}（可选 ${items.length} 项）`;
 wfShowHideDialog(dialog);
}
function wfPhysicalRows(batch){
 if(!Array.isArray(batch?.batchIds)||batch.batchIds.length<2)return batch?[{batch,items:((batch.data?.items)||[]).filter(m=>!m.hidden)}]:[];
 return batch.batchIds.map(batchId=>{const items=((batch.data?.items)||[]).filter(item=>item.sourceBatchId===batchId&&!item.hidden);return {batch:{...batch,id:batchId,batchIds:[batchId],data:{...batch.data,items}},items};}).filter(row=>row.items.length);
}
function wfOpenMergedHideDialog(batch){
 const usable=wfPhysicalRows(batch);if(!usable.length){wfNotice('这条任务当前没有可隐藏的指标项。',true);return;}
 const dialog=wfBatchHideDialog();wfHideTarget=null;
 wfBatchHideTarget={records:usable.map(row=>row.batch.id),operationId:crypto.randomUUID(),refreshAfter:true};
 dialog.innerHTML=wfBatchHideDialogHtml(usable,0).replace('批量隐藏所选记录','隐藏这条整改任务');
 wfSyncBatchGroupCounts(dialog.querySelector('#wfBatchHideForm'));wfShowHideDialog(dialog);
}
// （wfShowHideDialog 的实现在下方，与 wfCloseHideDialog 放在一起，两级共用同一份开关窗逻辑。）
// 批量隐藏弹窗（步骤16 第5条）：按记录分组列出「该记录的全部可见指标」，默认全部勾选，可取消部分指标。
function wfBatchHideDialog(){
 let dialog=document.getElementById('wfBatchHideDialog');if(dialog)return dialog;
 dialog=document.createElement('dialog');dialog.id='wfBatchHideDialog';dialog.className='modal wf-hide-dialog wf-batch-hide-dialog';
 document.body.append(dialog);
 dialog.onclick=event=>{if(event.target===dialog)wfCloseHideDialog();};
 return dialog;
}
function wfBatchGroupHtml(batch){
 const items=((batch?.data?.items)||[]).filter(m=>!m.hidden);
 const id=esc(batch.id);
 return `<fieldset class="wf-hide-group" data-wf-hide-group="${id}"><legend>${esc(batch.data.objectName)} <small>${esc(batch.data.period)} · 接收人 ${esc(batch.data.recipient)}</small></legend><div class="wf-hide-group-actions"><button type="button" class="ghost-btn" data-wf-hide-group-all="${id}">全选本记录</button><button type="button" class="ghost-btn" data-wf-hide-group-none="${id}">取消本记录</button><span data-wf-hide-group-count="${id}"></span></div><div class="wf-hide-items">${items.map(m=>`<label class="wf-hide-pick"><input type="checkbox" name="batchItemIds" value="${esc(m.id)}" data-wf-hide-batch-item data-batch="${id}" checked><span><b>${esc(m.name)}</b><small>${esc(m.system||'')} · ${esc(WF_LABELS[m.state]||m.state)}</small></span></label>`).join('')||'<p class="wf-readonly">该记录当前没有可隐藏的指标项。</p>'}</div></fieldset>`;
}
function wfSyncBatchGroupCounts(form){
 for(const group of form.querySelectorAll('[data-wf-hide-group]')){
  const boxes=[...group.querySelectorAll('input[name="batchItemIds"]')];
  const count=boxes.filter(box=>box.checked).length;
  const label=group.querySelector('[data-wf-hide-group-count]');
  if(label)label.textContent=`已选 ${count}/${boxes.length} 项`;
  group.classList.toggle('wf-hide-group-empty',count===0);
 }
}
function wfOpenBatchHideDialog(){
 const selected=[...(wfState.selected||new Set())].map(id=>wfBatchOf(id)).filter(Boolean);
 if(!selected.length){wfNotice('请先勾选要隐藏的记录',true);return;}
 const usable=selected.flatMap(wfPhysicalRows).filter(row=>row.items.length);
 if(!usable.length){wfNotice('所选记录当前都没有可隐藏的指标项。',true);return;}
 const skipped=selected.length-usable.length;
 const dialog=wfBatchHideDialog();wfHideTarget=null;
 wfBatchHideTarget={records:usable.map(row=>row.batch.id),operationId:crypto.randomUUID(),refreshAfter:selected.some(batch=>Array.isArray(batch.batchIds)&&batch.batchIds.length>1)};
 dialog.innerHTML=wfBatchHideDialogHtml(usable,skipped);
 wfSyncBatchGroupCounts(dialog.querySelector('#wfBatchHideForm'));
 wfShowHideDialog(dialog);
}
function wfBatchHideDialogHtml(rows,skipped){
 return `<form class="modal-card" id="wfBatchHideForm" novalidate><div class="modal-head"><h2 id="wfBatchHideTitle">批量隐藏所选记录</h2><button type="button" class="icon-btn" data-wf-hide-close aria-label="关闭">×</button></div><p class="wf-hide-lead">已选 <b>${rows.length}</b> 条记录，共 <b>${rows.reduce((sum,row)=>sum+row.items.length,0)}</b> 个可见指标项，默认全部勾选；可取消部分指标。<b>整批一起提交</b>：其中任一条记录或指标项无效时，整批都不会生效，不会出现「一半成功」。隐藏不物理删除推送记录、评论、审核轨迹或卡片ID，管理员可随时「恢复展示」。${skipped?`<br>已跳过 ${skipped} 条当前没有可隐藏指标项的记录。`:''}</p><div class="wf-hide-groups">${rows.map(row=>wfBatchGroupHtml(row.batch)).join('')}</div><fieldset class="wf-hide-reasons">${WF_HIDE_REASONS.map((reason,index)=>`<label><input type="radio" name="reason" value="${esc(reason)}"${index===0?' checked':''}>${esc(reason)}</label>`).join('')}</fieldset><label class="wf-hide-note">补充说明（选择「其他」时必填）<textarea class="control" name="note" rows="3" maxlength="300" placeholder="请说明隐藏原因"></textarea></label><p class="form-message" role="status" data-wf-hide-status></p><div class="wf-actions"><button type="submit" class="primary-btn" data-wf-hide-submit>确认隐藏所选</button><button type="button" class="ghost-btn" data-wf-hide-close>取消</button></div></form>`;
}
// 批量弹窗里的分组按钮 + 全选/取消全选复选框维护。
document.addEventListener('click',event=>{
 const dialog=document.getElementById('wfBatchHideDialog');
 if(!dialog||!dialog.open)return;
 const form=dialog.querySelector('#wfBatchHideForm');if(!form)return;
 const all=event.target.closest('[data-wf-hide-group-all]');
 if(all){for(const box of form.querySelectorAll(`input[name="batchItemIds"][data-batch="${all.dataset.wfHideGroupAll}"]`))box.checked=true;wfSyncBatchGroupCounts(form);return;}
 const none=event.target.closest('[data-wf-hide-group-none]');
 if(none){for(const box of form.querySelectorAll(`input[name="batchItemIds"][data-batch="${none.dataset.wfHideGroupNone}"]`))box.checked=false;wfSyncBatchGroupCounts(form);return;}
});
document.addEventListener('change',event=>{
 const dialog=document.getElementById('wfBatchHideDialog');
 if(!dialog||!dialog.open)return;
 const form=dialog.querySelector('#wfBatchHideForm');if(!form)return;
 if(event.target.closest('#wfBatchHideForm'))wfSyncBatchGroupCounts(form);
});
// 读取当前弹窗里按记录分组的勾选结果：{records:[{batchId,itemIds}], reason, note}
function wfBatchHidePayload(form){
 const grouped=new Map();
 for(const box of form.querySelectorAll('input[name="batchItemIds"]')){
  if(!box.checked)continue;
  const batchId=box.dataset.batch;
  if(!grouped.has(batchId))grouped.set(batchId,[]);
  grouped.get(batchId).push(box.value);
 }
 return {records:[...grouped].map(([batchId,itemIds])=>({batchId,itemIds})),reason:String(new FormData(form).get('reason')||''),note:String(new FormData(form).get('note')||'').trim()};
}
function wfHideValidationError(reason,note){
 if(!WF_HIDE_REASONS.includes(reason))return '请选择隐藏原因';
 if(reason==='其他'&&!note)return '选择「其他」时必须填写补充说明';
 return '';
}
document.addEventListener('submit',async e=>{
 const form=e.target.closest('#wfHideForm');if(!form||!wfHideTarget)return;e.preventDefault();
 const status=form.querySelector('[data-wf-hide-status]'),data=new FormData(form),reason=String(data.get('reason')||''),note=String(data.get('note')||'').trim();
 const itemIds=[...form.querySelectorAll('input[name="itemIds"]:checked')].map(node=>node.value);
 if(!itemIds.length){status.textContent='请至少选择一个要隐藏的指标项';return;}
 const invalid=wfHideValidationError(reason,note);
 if(invalid){status.textContent=invalid;return;}
 const buttons=form.querySelectorAll('button');buttons.forEach(button=>button.disabled=true);status.textContent='正在隐藏…';
 const target=wfHideTarget;
 try{
  await api(`/api/workflow/batches/${encodeURIComponent(target.batchId)}/hide`,{method:'POST',body:JSON.stringify({itemIds,reason,note})});
  wfCloseHideDialog();
  wfApplyVisibility(target.batchId,itemIds,{reason,note,by:wfState.actor,at:new Date().toISOString()});
  wfNotice(`已隐藏所选 ${itemIds.length} 个指标项：整改任务、提交与审核统计、整改追踪及使用监控同步排除。`);
 }catch(error){status.textContent=error.message;buttons.forEach(button=>button.disabled=false);}
});
// 批量隐藏提交：**每次提交只发一次请求**；失败后按钮恢复可点击并给出可读错误。
document.addEventListener('submit',async e=>{
 const form=e.target.closest('#wfBatchHideForm');if(!form||!wfBatchHideTarget)return;e.preventDefault();
 const status=form.querySelector('[data-wf-hide-status]');
 const payload=wfBatchHidePayload(form);
 if(!payload.records.length){status.textContent='请至少勾选一个要隐藏的指标项';return;}
 const invalid=wfHideValidationError(payload.reason,payload.note);
 if(invalid){status.textContent=invalid;return;}
 const buttons=form.querySelectorAll('button');buttons.forEach(button=>button.disabled=true);status.textContent=`正在隐藏 ${payload.records.length} 条记录…`;
 const target={...wfBatchHideTarget};
 try{
  const result=await api('/api/workflow/batches/batch-hide',{method:'POST',body:JSON.stringify({...payload,operationId:target.operationId})});
  wfCloseHideDialog();
  const applied=new Map((result.records||payload.records).map(row=>[row.batchId,row.itemIds]));
  for(const row of payload.records)wfApplyVisibility(row.batchId,applied.get(row.batchId)||row.itemIds,{reason:payload.reason,note:payload.note,by:wfState.actor,at:new Date().toISOString()},true);
  wfState.selected=new Set();
  if(target.refreshAfter)await renderWorkflow(true);else wfRerenderLocally();
  wfUpdateSelBar();
  wfNotice(`已隐藏 ${result.changedRecords??payload.records.length} 条记录的 ${result.changedItems??'所选'} 个指标项：整改任务、提交与审核统计、整改追踪及使用监控同步排除。`);
 }catch(error){status.textContent=error.message;buttons.forEach(button=>button.disabled=false);}
});
// 已隐藏记录采用与可见记录一致的紧凑列表；恢复在列表按钮打开弹窗，必须选择恢复原因。
// 原因、补充说明、操作人和时间由服务端写入审计事件，恢复后任务重新进入整改追踪与统计。
let wfRestoreTarget=null;
function wfRestoreDialog(){
 let dialog=document.getElementById('wfRestoreDialog');
 if(!dialog){dialog=document.createElement('dialog');dialog.id='wfRestoreDialog';dialog.className='modal wf-hide-dialog';document.body.append(dialog);dialog.onclick=e=>{if(e.target===dialog)wfCloseRestoreDialog();};}
 return dialog;
}
function wfCloseRestoreDialog(){const dialog=document.getElementById('wfRestoreDialog');if(dialog){try{if(dialog.open)dialog.close();else dialog.removeAttribute('open');}catch{dialog.removeAttribute('open');}}wfRestoreTarget=null;}
function wfOpenRestoreDialog(batchId){
 const batch=wfBatchOf(batchId),items=((batch?.data?.items)||[]).filter(item=>item.hidden);if(!batch||!items.length){wfNotice('这条记录当前没有可恢复的指标项',true);return;}
 const dialog=wfRestoreDialog();wfRestoreTarget={batchId};
 dialog.innerHTML=`<form class="modal-card" id="wfRestoreForm" novalidate><div class="modal-head"><h2>恢复展示：${esc(batch.data.objectName)}</h2><button type="button" class="icon-btn" data-wf-restore-close aria-label="关闭">×</button></div><p class="wf-hide-lead">请选择要恢复的指标项和恢复原因。恢复后，这些任务会重新进入整改追踪、提交与审核统计。</p><fieldset class="wf-hide-items">${items.map(item=>`<label class="wf-hide-pick"><input type="checkbox" name="itemIds" value="${esc(item.id)}" checked><span><b>${esc(item.name)}</b><small>原隐藏原因：${esc(item.hidden.reason||'—')}</small></span></label>`).join('')}</fieldset><fieldset class="wf-hide-reasons">${WF_RESTORE_REASONS.map((reason,index)=>`<label><input type="radio" name="reason" value="${esc(reason)}"${index===0?' checked':''}>${esc(reason)}</label>`).join('')}</fieldset><label class="wf-hide-note">补充说明（选择「其他」时必填）<textarea class="control" name="note" rows="3" maxlength="300" placeholder="请说明恢复原因"></textarea></label><p class="form-message" role="status" data-wf-restore-status></p><div class="wf-actions"><button type="submit" class="primary-btn">确认恢复</button><button type="button" class="ghost-btn" data-wf-restore-close>取消</button></div></form>`;
 if(typeof dialog.showModal==='function'){try{dialog.showModal();return;}catch{}}dialog.setAttribute('open','');
}
document.addEventListener('click',e=>{if(e.target.closest('[data-wf-restore-close]'))wfCloseRestoreDialog();});
document.addEventListener('submit',async e=>{
 const form=e.target.closest('#wfRestoreForm');if(!form||!wfRestoreTarget)return;e.preventDefault();
 const data=new FormData(form),itemIds=[...form.querySelectorAll('input[name="itemIds"]:checked')].map(node=>node.value),reason=String(data.get('reason')||''),note=String(data.get('note')||'').trim(),status=form.querySelector('[data-wf-restore-status]');
 if(!itemIds.length){status.textContent='请至少选择一个要恢复的指标项';return;}if(!WF_RESTORE_REASONS.includes(reason)){status.textContent='请选择恢复原因';return;}if(reason==='其他'&&!note){status.textContent='选择「其他」时必须填写补充说明';return;}
 const buttons=form.querySelectorAll('button');buttons.forEach(button=>button.disabled=true);status.textContent='正在恢复…';const {batchId}=wfRestoreTarget;
 try{await api(`/api/workflow/batches/${encodeURIComponent(batchId)}/restore`,{method:'POST',body:JSON.stringify({itemIds,reason,note})});wfCloseRestoreDialog();wfApplyVisibility(batchId,itemIds,null);wfNotice(`已恢复 ${itemIds.length} 个指标项，重新纳入整改追踪与统计。`);}catch(error){status.textContent=error.message;buttons.forEach(button=>button.disabled=false);}
});

