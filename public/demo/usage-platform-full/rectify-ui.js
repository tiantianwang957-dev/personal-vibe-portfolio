/* 数据与行动 · 整改追踪（v89 可视化看板）
   一次只取「一个指标 + 一个对象」或「一个对象 + 全部指标」，不再把「对象 × 指标」整张矩阵发给浏览器。
   可见范围、可评论范围、可治理范围一律由服务端按职责推导：前端隐藏字段与下拉选项只是体验，
   不是安全边界，服务端会对每次请求再校验一次。
   口径提醒：平台按对象（战区／督导／门店）存数据。数据层可选导入一行「全国行」（level=nationwide），
   v90 起平台不再有独立的「全国」层级，而是把这一行作为**战区层对象下拉的第一项「全国」**：
   选它就展示数据层导入的真实全国值 + 同口径期数趋势（与战区共用同一张单对象卡，只是不占名次）；
   数据层没有这一行时**不合成**全国值，只呈现「该指标在范围内各对象上的分布 + 同一口径的期数趋势」。
   缺数一律保持缺数，不按 0 计算。
   v89 改版（2026-09-29）：
     1) 平台**完全去掉整改方案登记表单**：原因／整改方式由负责人在京ME整改卡里填写，提交后回写平台；
     2) 方案展示区改成「每个指标一张卡、卡内列该指标下全部方案（原因／整改方式／填写人／状态）」，
        默认展示全部指标，点指标 chip 才收窄；
     3) 每条方案的评论默认收起，点「评论」才展开该方案的评论线与输入框；
     4) 顶部指标状态条压成一行、卡片变小，6 期趋势图重绘（area + 网格 + 缺数断线）。 */
const RECTIFY_LABELS={improved:'改善',worse:'下降',same:'持平',changed:'变化',missing:'缺数',unknown:'暂不可判断'};
const RECTIFY_TONE={improved:'rectify-good',worse:'rectify-bad',same:'rectify-flat',changed:'rectify-info',missing:'rectify-missing',unknown:'rectify-missing'};
const PLAN_LABELS={business:'业务整改方案',product:'产品整改方案',history:'历史方案'};
const PLAN_STATE_LABELS={draft:'草稿',review:'待审核',returned:'已退回',approved:'已审核通过'};
const BROADCAST_LABELS={disabled:'未开启',waiting_data:'等待下一期数据',ready:'可通晒',sending:'发送中',sent:'已通晒',uncertain:'发送结果不确定（不自动重试）',blocked:'已阻止'};
const NOTIFY_STATE_LABELS={mock:'模拟记录（不触达）',sent:'已通知',partial:'部分通知',skipped:'名单外跳过',failed:'发送失败（不重试）','no-recipient':'无相关责任人',error:'编排异常'};
const RECTIFY_LEVEL_OPTIONS=[['region','战区'],['supervisor','督导'],['store','门店']];
// 步骤 14.7（需求 18，2026-10-08 用户确认）：**指标视图没有「对象层级」**——对象范围只有「全国」和「战区」，
// 统一落在战区层（该层对象下拉的第一项就是「全国」），由对象下拉完成选择。
// 服务端也显式拒绝指标视图的督导／门店请求，所以这里归一不是「唯一防线」，改 URL 也无法越权。
function rectifyRequestLevel(){return rectifyState.view==='metric'?'region':rectifyState.level;}
// 全国并入战区维度（2026-09-30）：页面不再有独立的「全国」层级，而是把数据层可选导入的全国行
// 当成战区层对象下拉的第一项（objectId='nationwide'，服务端返回 kind='nationwide'）。
// 选「全国」和选具体战区共用同一张单对象环比卡，只是全国不占名次、不进 25 战区排名池。
const RECTIFY_NATIONWIDE_ID='nationwide';
const RECTIFY_PERIOD_TYPES=[['month','月度'],['week','周度']];
// v91：整改追踪只有顶部这一组「指标视图／战区视图」，它统一控制环比看板、筛选条件、整改方案与评论。
// 全链路统一用 metric|region 两个取值（旧版「object」只在读 URL 参数时归一化一次，不再出现在状态里）。
const RECTIFY_VIEWS=['metric','region'];
function rectifyNormalizeView(value){const raw=String(value||'');const normalized=raw==='object'?'region':raw;return RECTIFY_VIEWS.includes(normalized)?normalized:'metric';}
let rectifyState={view:'metric',level:'region',objectId:'',metricId:'',periodType:'',periodKey:'',options:null,optionsStamp:'',payload:null,canComment:false,canGovern:false,role:'none',distributionObjectId:''};
let rectifySubTab='tracking',rectifySection='board',rectifySequence=0,rectifyOptionsSequence=0;

(function installRectifyStyle(){
  const style=document.createElement('style');
  style.textContent=`.rectify-filters{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-top:12px}.rectify-filters label{display:flex;flex-direction:column;gap:6px;font-size:13px}.rectify-filter-actions{display:flex;gap:8px;align-items:flex-end}.rectify-hero{border:1px solid #dce6f2;border-radius:14px;padding:16px 18px;background:linear-gradient(145deg,#fbfdff,#f5f9fe);box-shadow:0 8px 24px rgba(26,75,125,.06)}.rectify-hero-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}.rectify-hero h3{margin:4px 0 2px}.rectify-hero small{color:#68788c}.rectify-kicker{font-size:12px;color:#68788c;letter-spacing:.02em}.rectify-status{font-weight:700;font-size:13px;padding:5px 11px;border-radius:999px;background:#eef1f5;white-space:nowrap}.rectify-kpi-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:14px}.rectify-kpi{border:1px solid #dfe8f3;border-radius:12px;padding:12px 14px;background:#fff;min-height:72px;display:flex;flex-direction:column;justify-content:center;box-shadow:0 3px 12px rgba(25,71,118,.05)}.rectify-kpi small{display:block;color:#68788c;font-size:12px;margin-bottom:5px}.rectify-kpi b{font-size:20px;line-height:1.25;color:#203b5c}.rectify-caveat{margin:12px 0;padding:10px 12px;border-radius:10px;background:#fff7e6;border:1px solid #f0d9a8;color:#7a5b12;font-size:13px;line-height:1.6}
.rectify-trend{margin:8px 0;border:1px solid #e8ecf2;border-radius:12px;padding:9px 12px 4px;background:linear-gradient(180deg,#fbfdff,#fff)}.rectify-trend figcaption{font-size:12px;color:#33465c;margin-bottom:1px;font-weight:600}.rectify-trend .rectify-trend-note{font-size:10px;color:#98a2b0;margin:0 0 3px}.rectify-trend svg{width:100%;max-height:165px;display:block}.rectify-trend-line{fill:none;stroke:#1a5fb4;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}.rectify-trend-area{fill:url(#rectifyTrendFill);stroke:none}.rectify-trend-grid{stroke:#e8eef6;stroke-width:1}.rectify-trend-dot{fill:#fff;stroke:#1a5fb4;stroke-width:2.2}.rectify-trend-dot.is-last{fill:#1a5fb4}.rectify-trend-value{font-size:11px;font-weight:700;fill:#12426f}.rectify-trend-gap{fill:#fff;stroke:#c3ccd8;stroke-width:1.4;stroke-dasharray:2 2}.rectify-trend text{font-size:11px;fill:#7b8798}.rectify-trend-axis{fill:#9aa4b2}.rectify-trend-empty{padding:8px;border:1px dashed #d8dee7;border-radius:10px;color:#68788c;font-size:12px}
.rectify-board-section{display:flex;flex-direction:column;gap:12px}
.rectify-plan-board{margin-top:6px}.rectify-plan-board-head h4{margin:0 0 4px;font-size:16px}.rectify-chip-row{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0 12px}.rectify-chip{border:1px solid #d8dee7;border-radius:999px;background:#fff;padding:5px 12px;font:inherit;font-size:13px;cursor:pointer}.rectify-chip:hover{border-color:#1a5fb4;color:#1a5fb4}.rectify-chip.is-active{background:#1a5fb4;border-color:#1a5fb4;color:#fff}
.rectify-plan-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;width:100%}.rectify-plan-card{border:1px solid #e3e8ef;border-radius:12px;padding:12px;background:#fff;width:100%;box-sizing:border-box}.rectify-plan-card>header{display:flex;justify-content:space-between;align-items:flex-start;gap:10px;border-bottom:1px solid #eef1f6;padding-bottom:8px;margin-bottom:8px}.rectify-plan-card h4{margin:0;font-size:15px}.rectify-plan-card header small{color:#68788c;font-size:12px}
.rectify-plan-item{border:1px solid #eef1f6;border-left:3px solid #4774bd;border-radius:10px;padding:10px 12px;margin-bottom:10px;background:#fcfdff}.rectify-plan-item.rectify-plan-product{border-left-color:#12a08a}.rectify-plan-item:last-child{margin-bottom:0}.rectify-plan-item>header{display:flex;gap:8px;align-items:center;margin-bottom:6px}.rectify-tag{font-size:12px;padding:2px 8px;border-radius:999px;background:#eef1f5;color:#3a4a5c}.rectify-tag.is-approved{background:#e6f6ee;color:#12734f}.rectify-tag.is-returned{background:#fdecec;color:#b93b34}.rectify-plan-body{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:13px;margin:0}.rectify-plan-body dt{color:#68788c}.rectify-plan-body dd{margin:0}.rectify-plan-review{margin:6px 0 0;font-size:13px;color:#3a4a5c}.rectify-plan-form{margin-top:8px;display:flex;flex-direction:column;gap:8px}
.rectify-plan-actions{display:flex;gap:8px;align-items:center;margin-top:8px}.rectify-comments-host{border-top:1px dashed #e3e8ef;margin-top:8px;padding-top:8px}.rectify-comments{border:0;padding:0;margin:0}.rectify-comments h5{margin:0 0 6px;font-size:13px;color:#3a4a5c}.rectify-comments h4{margin:0 0 6px;font-size:14px}.rectify-comment{padding:6px 0;font-size:13px;border-bottom:1px solid #f1f4f8}.rectify-comment:last-child{border-bottom:0}.rectify-comment b{font-size:13px}.rectify-comment small{display:block;color:#68788c}.rectify-comment p{margin:4px 0 0}.rectify-comment.is-hidden{opacity:.62}.rectify-comment-empty{color:#68788c;font-size:13px;margin:4px 0}.rectify-comment-form{display:flex;flex-direction:column;gap:8px;margin-top:8px}.rectify-comment-form-box{border-top:1px dashed #e3e8ef;padding-top:8px;margin-top:4px}.rectify-more-comments{margin-top:6px}.rectify-more-comments summary{cursor:pointer;font-size:12px;color:#486cb0}
.rectify-metric-strip{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(132px,max-content);gap:8px;margin-top:10px;overflow-x:auto;padding-bottom:4px}.rectify-metric-card{text-align:left;border:1px solid #e3e8ef;border-radius:9px;padding:7px 9px;background:#fff;cursor:pointer;font:inherit;display:flex;flex-direction:column;gap:1px;min-width:0}.rectify-metric-card.is-active{border-color:#1a5fb4;box-shadow:0 0 0 2px #d6e4f7}.rectify-metric-card strong{font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rectify-metric-card b{font-size:15px}.rectify-metric-card small{color:#68788c;font-size:11px;white-space:nowrap}.rectify-distribution{margin-top:8px;border:1px solid #e8ecf2;border-radius:12px;padding:12px;background:#fff}.rectify-distribution-head{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}.rectify-distribution h4{margin:0}.rectify-distribution label{display:flex;flex-direction:column;gap:4px;font-size:12px;color:#68788c;min-width:min(360px,100%)}.rectify-distribution-card{margin-top:10px}.rectify-good b,.rectify-good{color:#12805c}.rectify-bad b,.rectify-bad{color:#c0392b}.rectify-flat b,.rectify-flat{color:#3a4a5c}.rectify-info b,.rectify-info{color:#1a5fb4}.rectify-missing b,.rectify-missing{color:#8a94a3}@media(max-width:900px){.rectify-filters{grid-template-columns:repeat(2,minmax(0,1fr))}.rectify-kpi-row,.rectify-plan-grid{grid-template-columns:1fr}.rectify-hero-head,.rectify-distribution-head{flex-direction:column;align-items:stretch}}`;
  document.head.append(style);
})();

/* ---------------- 展示工具 ---------------- */
function rectifyIsNumber(value){return value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))}
function rectifyValue(value,unit){if(!rectifyIsNumber(value))return '缺数';const number=Number(value);return unit==='number'?number.toLocaleString('zh-CN',{maximumFractionDigits:4}):(number*100).toFixed(1)+'%'}
// 百分比指标的环比差值是「百分点」，例如 54.3% → 64.6% 显示 +10.3pp；
// 只有本期／上期原值继续使用 %。数值型指标仍按原数值单位展示差值。
function rectifyDeltaText(delta,unit){
  if(!rectifyIsNumber(delta))return '—';
  const number=Number(delta),sign=number>0?'+':'';
  return unit==='number'
    ?sign+number.toLocaleString('zh-CN',{maximumFractionDigits:4})
    :sign+(number*100).toFixed(1)+'pp';
}
function rectifyStatusLabel(cell){return RECTIFY_LABELS[cell?.status]||RECTIFY_LABELS.unknown}
function rectifyRankText(cell){
  if(!cell)return '暂无排名数据';
  if(!rectifyIsNumber(cell.currentRank))return rectifyIsNumber(cell.current)?'全国汇总值（不参与战区排名）':'本期缺数，暂无排名';
  const total=rectifyIsNumber(cell.rankTotal)?`/${cell.rankTotal}`:'';
  const move=cell.rankStatus==='up'?`较上期 ↑${cell.rankDelta}`:cell.rankStatus==='down'?`较上期 ↓${Math.abs(cell.rankDelta)}`:cell.rankStatus==='same'?'较上期持平':'上期无可比名次';
  return `第 ${cell.currentRank}${total} 名 · ${move}`;
}
function rectifyPlanTypeLabel(value){return PLAN_LABELS[value]||'业务整改方案'}
// v89 重绘：面积 + 网格 + 首末值标注；折线只连「连续有数」的期数，缺数处断线，绝不用 0 填补。
function rectifyTrendSvg(points,unit,label){
  const list=Array.isArray(points)?points:[];
  const values=list.map(point=>rectifyIsNumber(point.value)?Number(point.value):null);
  if(!values.some(value=>value!==null))return `<div class="rectify-trend-empty">${esc(label||'趋势')}：最近 ${list.length||6} 期都没有数据，无法绘制（缺数不补 0）。</div>`;
  const width=680,height=200,pad={left:64,right:38,top:18,bottom:30};
  const innerW=width-pad.left-pad.right,innerH=height-pad.top-pad.bottom;
  const valid=values.filter(value=>value!==null);
  let min=Math.min(...valid),max=Math.max(...valid);
  if(min===max){const span=Math.max(Math.abs(min)*0.06,0.01);min-=span;max+=span;}
  else{const span=(max-min)*0.14;min-=span;max+=span;}
  const step=list.length>1?innerW/(list.length-1):0;
  const X=index=>pad.left+step*index;
  const Y=value=>pad.top+innerH*(1-(value-min)/(max-min));
  const grid=[0,1/3,2/3,1].map(ratio=>{
    const y=pad.top+innerH*ratio,value=max-(max-min)*ratio;
    return `<line class="rectify-trend-grid" x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width-pad.right}" y2="${y.toFixed(1)}"></line><text class="rectify-trend-axis" x="6" y="${(y+4).toFixed(1)}">${esc(rectifyValue(value,unit))}</text>`;
  }).join('');
  const runs=[];let run=[];
  values.forEach((value,index)=>{if(value===null){if(run.length)runs.push(run);run=[];}else run.push([X(index),Y(value)]);});
  if(run.length)runs.push(run);
  const area=runs.filter(item=>item.length>1).map(item=>{
    const base=pad.top+innerH,line=item.map(([x,y])=>`${x.toFixed(1)},${y.toFixed(1)}`).join('L');
    return `<path class="rectify-trend-area" d="M${item[0][0].toFixed(1)},${base.toFixed(1)}L${line}L${item[item.length-1][0].toFixed(1)},${base.toFixed(1)}Z"></path>`;
  }).join('');
  const paths=runs.filter(item=>item.length>1).map(item=>`<path class="rectify-trend-line" d="M${item.map(([x,y])=>`${x.toFixed(1)},${y.toFixed(1)}`).join('L')}"></path>`).join('');
  const lastIndex=values.reduce((found,value,index)=>value===null?found:index,0);
  const dots=values.map((value,index)=>value===null
    ?`<circle class="rectify-trend-gap" cx="${X(index).toFixed(1)}" cy="${(pad.top+innerH).toFixed(1)}" r="3"><title>${esc(list[index].periodLabel||list[index].periodKey||'')} 缺数（不补 0，线在此断开）</title></circle>`
    :`<circle class="rectify-trend-dot${index===lastIndex?' is-last':''}" cx="${X(index).toFixed(1)}" cy="${Y(value).toFixed(1)}" r="4"><title>${esc(list[index].periodLabel||list[index].periodKey||'')} ${esc(rectifyValue(value,unit))}</title></circle>`).join('');
  const labels=list.map((point,index)=>`<text class="${values[index]===null?'rectify-trend-axis':''}" x="${X(index).toFixed(1)}" y="${height-9}" text-anchor="middle">${esc(String(point.periodLabel||point.periodKey||'').slice(-8))}</text>`).join('');
  return `<figure class="rectify-trend"><figcaption>${esc(label||'同口径最近 6 期')}</figcaption><p class="rectify-trend-note">缺数断线、不补 0；纵轴按当前数据范围自适应。</p><svg viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(label||'趋势')}"><defs><linearGradient id="rectifyTrendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1a5fb4" stop-opacity="0.20"></stop><stop offset="100%" stop-color="#1a5fb4" stop-opacity="0.02"></stop></linearGradient></defs>${grid}${area}${paths}${dots}${labels}</svg></figure>`;
}
function rectifyKpiRow(items){return `<div class="rectify-kpi-row">${items.map(item=>`<div class="rectify-kpi"><small>${item.label}</small><b class="${item.tone||''}">${item.value}</b></div>`).join('')}</div>`}
// 数据日期／口径来源：如实说明是周期汇总还是「截止T-1状态数据」，日期不一致时明确提示不可直接横比。
function rectifyDataSourceText(source){
  if(!source)return '数据日期以周期为准';
  const parts=[];
  if(source.dataDate)parts.push(`数据日期 ${source.dataDate}`);
  if(source.valueBasisLabel)parts.push(source.valueBasisLabel);
  else parts.push('周期汇总口径');
  if(source.mixedDate&&source.earliestDate)parts.push(`范围内日期不一致（最早 ${source.earliestDate}），请谨慎横比`);
  return parts.join(' · ');
}

/* ---------------- 整改方案卡（按指标分组；评论默认收起） ---------------- */
// 评论行只展示 ERP、角色、内容、时间（v91：删掉普通业务卡上的「治理原因」表单与按钮，
// 历史隐藏状态与治理审计保留在服务端，页面不再调用治理接口）。
function rectifyCommentItem(comment){
  return `<div class="rectify-comment${comment.status==='hidden'?' is-hidden':''}"><b>${esc(comment.erp)}</b><small>${esc(comment.role||'')} · ${esc(new Date(comment.at).toLocaleString('zh-CN'))}${comment.status==='hidden'?' · 已隐藏（历史治理记录保留）':''}</small><p>${esc(comment.content)}</p></div>`;
}
// 一条评论线 = 一个「对象 + 指标」单元格（历史评论都在业务线程上，不迁不拆）；
// 业务卡与产品卡共用同一条线，用户在哪个版本的方案下评论另存为 comment.planType，只影响展示与通知对象。
function rectifyCommentThreadHtml(comments,base){
  const list=Array.isArray(comments?.comments)?comments.comments:[];
  const recent=list.slice(-3),older=list.slice(0,-3);
  const items=list.length?[...recent.slice().reverse().map(rectifyCommentItem),older.length?`<details class="rectify-more-comments"><summary>查看全部评论（共 ${list.length} 条，更早 ${older.length} 条）</summary>${older.slice().reverse().map(rectifyCommentItem).join('')}</details>`:''].join(''):'<p class="rectify-comment-empty">暂无评论。评论只能追加；历史评论不会消失。</p>';
  return `<div class="rectify-comments"><h5>整改评论（${list.length}）</h5><p class="refresh-note">该对象与指标下的同一条评论线，默认显示最近 ${Math.min(3,list.length)} 条，更早的收在「查看全部评论」。</p>${items}${rectifyCommentFormHtml(comments,base)}</div>`;
}
function rectifyCommentFormHtml(comments,base){
  const form=Boolean(comments?.canComment)
    ?`<form class="rectify-comment-form" data-rectify-comment data-rectify-card-plan-type="${esc(base.planType)}"${rectifyCellAttrs(base)}><textarea class="control" name="content" rows="2" maxlength="1000" required minlength="2" placeholder="补充原因、进展或异议（2–1000字）"></textarea><div class="rectify-filter-actions"><button class="primary-btn" type="submit">发表评论</button><span role="status"></span></div><small class="refresh-note">提交后立即通知相关业务指标负责人、产品负责人与战区负责人；同一 ERP 只通知一次，不通知评论人本人。</small></form>`
    :'<p class="refresh-note">当前账号在该范围内可查看评论、不可追加。</p>';
  return `<div class="rectify-comment-form-box">在「${esc(rectifyPlanTypeLabel(base.planType))}」下评论${form}</div>`;
}
// 表单与评论入口只带「单元格」信息：对象层级／对象／指标／方案类型／源周期。
// v90 独立方案模块会把多个不同周期的方案渲染在同一页里，所以周期必须跟着单元格走，
// 不能再去读页面当前 payload 的周期（否则历史方案会被当成当前周期提交）。
function rectifyCellAttrs(cell){
  const period=cell?.sourcePeriodType?` data-cell-period-type="${esc(cell.sourcePeriodType)}" data-cell-period-key="${esc(cell.sourcePeriodKey||'')}"`:'';
  return ` data-cell-level="${esc(cell.objectLevel)}" data-cell-object="${esc(cell.objectId||'')}" data-cell-metric="${esc(cell.metricId)}" data-cell-plan-type="${esc(cell.planType||'business')}"${period}`;
}
function rectifyPlanItemHtml(item,canGovern){
  const attrs=rectifyCellAttrs(item);
  // v91：方案卡不再有「下周通晒」开关、变更原因与保存按钮——按指标配置的自动通晒在
  // 「京ME推送管理 → 自动推送 → 整改跟进自动通晒」里，历史 broadcast 字段只作追溯、不参与新调度。
  const cells=`<dl class="rectify-plan-body"><dt>未达标原因</dt><dd>${esc(item.reason||'—')}</dd><dt>整改方式</dt><dd>${esc(item.plan||'—')}</dd><dt>预计完成</dt><dd>${esc(item.expectedAt||'—')}</dd></dl>`;
  const roleLabel=item.sourceRoleLabel||'';
  return `<article class="rectify-plan-item${item.planType==='product'?' rectify-plan-product':''}" data-plan-cell${attrs}><header><span class="rectify-tag">${esc(rectifyPlanTypeLabel(item.planType))}</span>${roleLabel?`<span class="rectify-tag">${esc(roleLabel)}</span>`:''}<span class="rectify-tag${item.state==='approved'?' is-approved':item.state==='returned'?' is-returned':''}">${esc(PLAN_STATE_LABELS[item.state]||item.state)}</span><span class="rectify-tag">${esc(item.sourcePeriodKey||'')}</span></header><p class="refresh-note">${esc(item.objectLabel||'')} · ${esc(item.metricName||'')}${roleLabel?` · 来源角色 ${esc(roleLabel)}`:''} · 填写人 ${esc(item.submittedBy||item.owner||'—')} · 审核人 ${esc(item.reviewer||'未配置（无需审核）')}${item.submittedAt?` · 提交 ${esc(new Date(item.submittedAt).toLocaleString('zh-CN'))}`:''}</p>${cells}${rectifyRecentCommentsHtml(item,canGovern)}<div class="rectify-plan-actions"><button type="button" class="ghost-btn" data-rectify-comments="${esc(item.metricId)}" data-rectify-comment-count${attrs} aria-expanded="false">评论（${item.commentCount||0}）</button></div><div class="rectify-comments-host" data-comments-host${attrs} hidden></div></article>`;
}
// 每张方案卡默认直接展示最近 3 条可见评论（随方案 DTO 一起返回，首屏不再为评论额外打接口）；
// 点「评论」按钮才展开完整评论线与输入框；超过 3 条时另给「查看全部评论」入口（同一个展开动作）。
function rectifyRecentCommentsHtml(item){
  const recent=Array.isArray(item.recentComments)?item.recentComments:[];
  const total=Number(item.commentCount||0);
  const body=recent.length
    ?recent.map(rectifyCommentItem).join('')
    :'<p class="rectify-comment-empty">暂无评论。点「评论」即可补充原因、进展或异议。</p>';
  const more=total>recent.length?`<p class="rectify-more-comments"><span class="ghost-btn" role="button" tabindex="0" data-rectify-comments-view-all>查看全部评论（共 ${total} 条）</span></p>`:'';
  return `<div class="rectify-plan-recent" data-recent-comments><h5>最近评论（共 ${total} 条）</h5>${body}${more}</div>`;
}
// 方案区（v90）：独立模块，自己维护筛选、分页与请求序列，不受上方环比筛选影响。
function rectifyPlanBoardHtml(data){
  const groups=Array.isArray(data?.planBoard)?data.planBoard:[];
  const canGovern=Boolean(data?.canGovern);
  const viewLabel=data?.viewLabel||(rectifyState.view==='region'?'战区视图':'指标视图');
  const emptyHint=data?.emptyHint||(rectifyState.view==='region'
    ?'当前筛选下没有战区负责人填写的对象级整改方案。'
    :'当前筛选下没有业务指标负责人／产品负责人填写的指标级整改方案。');
  if(!groups.length){
    return `<section class="rectify-plan-board"><h4>整改方案与评论 · ${esc(viewLabel)}</h4><p class="refresh-note">${esc(emptyHint)}${data?.allTime?'（全部时间）':'（已按时间筛选）'}原因与整改方式由负责人在京ME整改卡里填写，提交后自动回写平台；平台不再提供登记表单。</p></section>`;
  }
  const cards=groups.map(group=>{
    const objects=[...new Set(group.plans.map(plan=>plan.objectLabel).filter(Boolean))];
    return `<article class="rectify-plan-card"><header><div><h4>${esc(group.metricName)}</h4><small>${group.plans.length} 份方案 · 覆盖 ${objects.length||1} 个对象${group.unit==='number'?'':' · 百分比指标'}</small></div><span class="rectify-tag">${esc(group.direction||'')}</span></header>${group.plans.map(plan=>rectifyPlanItemHtml(plan,canGovern)).join('')}</article>`;
  }).join('');
  const scope=`${esc(data.planBoardScope||'当前账号可见范围')} · 共 ${data.total||0} 份方案${data.allTime?' · 全部时间':' · 已按时间筛选'}`;
  return `<section class="rectify-plan-board"><div class="rectify-plan-board-head"><h4>整改方案与评论（${esc(viewLabel)} · ${groups.length} 个指标）</h4><p class="refresh-note">范围：${scope}。${esc(viewLabel)}只显示对应的方案，视图由顶部「指标视图／战区视图」统一控制。每份方案的原因、整改方式、填写人与来源角色都在这里，卡内默认显示最近评论，点「评论」才展开完整评论线与输入框。方案登记入口已从平台移除，改由负责人填写京ME整改卡后自动回写。</p></div><div class="rectify-plan-grid">${cards}</div></section>`;
}

/* ---------------- 看板渲染 ---------------- */
// 全国与具体战区共用同一张单对象卡：唯一区别是第 4 个 KPI —— 全国不占名次，改看覆盖门店数。
function rectifyObjectKpis(payload,metric,cell){
  const isNationwide=(payload.object||{}).kind===RECTIFY_NATIONWIDE_ID;
  const previousLabel=payload.previousPeriod?.periodLabel||payload.previousPeriod?.periodKey||'上一期';
  const tone=RECTIFY_TONE[cell.status]||'rectify-missing';
  const last=isNationwide
    ?{label:'覆盖门店',value:rectifyIsNumber(payload.object?.storeCount)?`${payload.object.storeCount} 家`:'未标注'}
    :{label:'名次变化',value:esc(rectifyRankText(cell))};
  return rectifyKpiRow([
    {label:'本期值',value:esc(rectifyValue(cell.current,metric.unit)),tone},
    {label:`上期值（${esc(previousLabel)}）`,value:esc(rectifyValue(cell.previous,metric.unit))},
    // 百分比指标只展示绝对变化，避免小基数把相对变化放大成 1904.2% 等难以理解的数字。
    {label:'环比变化',value:esc(rectifyDeltaText(cell.delta,metric.unit))},
    last,
  ]);
}
function rectifyNationalPlanSummaryHtml(summary){
  if(!summary)return '';
  if(!summary.count)return '<section class="rectify-board-section"><h4>全国整改方案汇总</h4><p class="refresh-note">当前没有符合口径的已提交待审核、审核通过或免审方案。</p></section>';
  const list=rows=>(rows||[]).map(item=>`<li>${esc(item.text)}${item.count>1?` <small>（${item.count} 份）</small>`:''}</li>`).join('')||'<li>暂无可归纳内容</li>';
  const expected=summary.expectedFrom?(summary.expectedFrom===summary.expectedTo?summary.expectedFrom:`${summary.expectedFrom} 至 ${summary.expectedTo}`):'未填写';
  return `<section class="rectify-board-section rectify-national-plan-summary"><div class="panel-head"><div><h4>全国整改方案汇总</h4><small>共 ${summary.count} 份有效方案；已排除未提交、审核驳回和已隐藏记录</small></div></div><div class="rectify-plan-grid"><article class="rectify-plan-card"><h5>主要未达标原因</h5><ol>${list(summary.reasons)}</ol></article><article class="rectify-plan-card"><h5>主要整改动作</h5><ol>${list(summary.actions)}</ol></article><article class="rectify-plan-card"><h5>预计完成时间</h5><p>${esc(expected)}</p></article></div></section>`;
}
function rectifyMetricObjectHtml(payload,comments){
  const metric=payload.metric||{},cell=payload.cell||{},object=payload.object||{};
  const tone=RECTIFY_TONE[cell.status]||'rectify-missing';
  const isNationwide=object.kind===RECTIFY_NATIONWIDE_ID;
  const sourceNote=isNationwide
    ?`${esc(rectifyDataSourceText(payload.dataSource))} · 取自数据层导入的「全国行」，不是把各战区数值二次合成`
    :`${esc(rectifyDataSourceText(payload.dataSource))} · ${payload.hasPlan?'已登记整改方案':'未登记整改方案'}`;
  const caveat=isNationwide
    ?`<p class="rectify-caveat">全国不占名次、不进 25 战区排名池，也不参与前三 / 后三；${rectifyIsNumber(cell.current)?'全国汇总值就是数据层导入的全国行原值':'这一期「全国行」没有该指标的数值，缺数保持缺数，不按 0 计算，也不用各战区数值替代'}。</p>`
    :'';
  return `<section class="rectify-board-section"><div class="rectify-hero"><div class="rectify-hero-head"><div><span class="rectify-kicker">${esc(payload.levelLabel||'')} · ${esc(payload.periodLabel||'')} · 同口径环比</span><h3>${esc(object.name||'')} · ${esc(metric.name||'')}</h3><small>${esc(metric.direction||'')}${metric.unit==='number'?'':' · 百分比'} · ${sourceNote}</small></div><span class="rectify-status ${tone}">${esc(rectifyStatusLabel(cell))}</span></div>${rectifyObjectKpis(payload,metric,cell)}</div>${caveat}${rectifyTrendSvg(payload.trend,metric.unit,`${metric.name||'该指标'} · 最近 6 期（只与同口径上一期比较）`)}</section>${rectifyNationalPlanSummaryHtml(payload.planSummary)}`;
}
// 聚合层：还没选具体对象时，不编造汇总值，只给「该指标在范围内各对象上的分布 + 同口径期数趋势」。
// 「全国」现在有自己的单对象卡（上面那条分支），这里不再额外拼一张全国卡。
function rectifyMetricAggregateHtml(payload){
  const metric=payload.metric||{},summary=payload.summary||{},cells=payload.cells||[];
  const trends=(payload.trend||[]).map(point=>({periodLabel:point.periodLabel||point.periodKey,value:point.withData}));
  if(!cells.some(entry=>entry.id===rectifyState.distributionObjectId))rectifyState.distributionObjectId=cells[0]?.id||'';
  const selected=cells.find(entry=>entry.id===rectifyState.distributionObjectId)||cells[0]||null;
  const selectedTone=RECTIFY_TONE[selected?.status]||'rectify-missing';
  const distributionOptions=cells.map(entry=>`<option value="${esc(entry.id)}" ${entry.id===selected?.id?'selected':''}>${esc(entry.name)}${entry.region&&entry.region!==entry.name?` · ${esc(entry.region)}`:''}</option>`).join('');
  const selectedCard=selected?`<div class="rectify-distribution-card rectify-hero"><div class="rectify-hero-head"><div><span class="rectify-kicker">所选对象 · 同层级对比</span><h3>${esc(selected.name)}</h3>${selected.region&&selected.region!==selected.name?`<small>${esc(selected.region)}</small>`:''}</div><span class="rectify-status ${selectedTone}">${esc(rectifyStatusLabel(selected))}</span></div>${rectifyKpiRow([{label:'本期值',value:esc(rectifyValue(selected.current,metric.unit)),tone:selectedTone},{label:'上期值',value:esc(rectifyValue(selected.previous,metric.unit))},{label:'环比变化',value:esc(rectifyDeltaText(selected.delta,metric.unit)),tone:selectedTone},{label:'同层级名次',value:esc(rectifyRankText(selected))}])}<div class="rectify-plan-actions"><button type="button" class="ghost-btn" data-rectify-pick-object="${esc(selected.id)}">查看该对象完整环比</button></div></div>`:'<div class="empty">当前范围内没有可展示的对象。</div>';
  const caveat='下面给出的是该指标在你有权查看的对象上的分布与同一口径的期数趋势：平台按对象存数据，不会把各对象数值平均或二次合成一个「全国值」。要看全国汇总值，请把「具体对象」切到「全国」；要看单个对象的完整环比，点右侧「查看该对象完整环比」。';
  return `<section class="rectify-board-section"><div class="rectify-hero"><div class="rectify-hero-head"><div><span class="rectify-kicker">${esc(payload.levelLabel||'')} · ${esc(payload.periodLabel||'')} · 同口径环比</span><h3>${esc(metric.name||'')}</h3><small>${esc(metric.direction||'')}${metric.unit==='number'?'':' · 百分比'} · 范围内 ${payload.objectTotal||0} 个对象 · ${esc(rectifyDataSourceText(payload.dataSource))} · ${payload.hasPlan?'已有对象登记整改方案':'暂无整改方案'}</small></div></div>${rectifyKpiRow([{label:'范围内有数对象',value:`${payload.withData||0}/${payload.objectTotal||0}`},{label:'改善对象',value:String(summary.improved||0),tone:'rectify-good'},{label:'下降对象',value:String(summary.worse||0),tone:'rectify-bad'},{label:'持平 / 缺数',value:`${summary.same||0} / ${summary.missing||0}`,tone:'rectify-missing'}])}</div><p class="rectify-caveat">${caveat}</p>${rectifyTrendSvg(trends,'number',`${metric.name||'该指标'} · 有数对象趋势`)}<div class="rectify-distribution"><div class="rectify-distribution-head"><h4>对象对比（${cells.length}）</h4><label>选择一个对象查看<select class="control" data-rectify-distribution-object>${distributionOptions}</select></label></div>${selectedCard}</div><p class="refresh-note">缺数保持缺数，不按 0 计算；周度不与月度混用。</p></section>${rectifyNationalPlanSummaryHtml(payload.planSummary)}`;
}
function rectifyObjectViewHtml(payload){
  const metrics=payload.metrics||[],summary=payload.summary||{},object=payload.object||{};
  const selected=metrics.find(metric=>metric.id===rectifyState.metricId)||metrics.find(metric=>metric.hasPlan)||metrics[0]||null;
  // 指标状态条压成一行：一行只能看「指标 + 本期值 + 判定 + 是否已登记方案」，不再堆多行小字。
  const strip=metrics.map(metric=>{
    const tone=RECTIFY_TONE[metric.status]||'rectify-missing';
    return `<button type="button" class="rectify-metric-card${selected&&metric.id===selected.id?' is-active':''}" data-rectify-pick-metric="${esc(metric.id)}" aria-pressed="${selected&&metric.id===selected.id?'true':'false'}" title="${esc(metric.name)} · 上期 ${esc(rectifyValue(metric.previous,metric.unit))} · 环比 ${esc(rectifyDeltaText(metric.delta,metric.unit))} · ${esc(rectifyStatusLabel(metric))} · ${esc(rectifyRankText(metric))}${metric.hasPlan?' · 已登记整改方案':''}"><strong>${metric.hasPlan?'★ ':''}${esc(metric.name)}</strong><b class="${tone}">${esc(rectifyValue(metric.current,metric.unit))}</b><small>${esc(rectifyStatusLabel(metric))}</small></button>`;
  }).join('');
  const detail=selected?`<div class="rectify-board-section"><div class="rectify-hero"><div class="rectify-hero-head"><div><span class="rectify-kicker">${esc(payload.levelLabel||'')} · ${esc(payload.periodLabel||'')} · 同口径环比</span><h3>${esc(object.name||'')} · ${esc(selected.name)}</h3><small>${esc(selected.direction||'')}${selected.unit==='number'?'':' · 百分比'} · ${esc(rectifyStatusLabel(selected))} · ${esc(rectifyDataSourceText({dataDate:selected.dataDate,valueBasisLabel:selected.valueBasisLabel}))} · ${selected.hasPlan?'已登记整改方案':'未登记整改方案'}</small></div><span class="rectify-status ${RECTIFY_TONE[selected.status]||'rectify-missing'}">${esc(rectifyStatusLabel(selected))}</span></div>${rectifyKpiRow([{label:'本期值',value:esc(rectifyValue(selected.current,selected.unit)),tone:RECTIFY_TONE[selected.status]||''},{label:`前一有数周期（${esc(selected.comparisonPeriod?.periodLabel||'暂无可比历史数据')}）`,value:esc(rectifyValue(selected.previous,selected.unit))},{label:'环比变化',value:esc(rectifyDeltaText(selected.delta,selected.unit))},{label:'名次变化',value:esc(rectifyRankText(selected))}])}</div></div>`:'<div class="empty">该对象在当前范围内没有可展示的指标。</div>';
  return `<section class="rectify-board-section"><div class="rectify-hero"><div class="rectify-hero-head"><div><span class="rectify-kicker">${esc(payload.levelLabel||'')} · ${esc(payload.periodLabel||'')} · 同口径环比</span><h3>${esc(object.name||'')}</h3><small>共 ${metrics.length} 个指标 · 已登记方案的指标 ${payload.planMetricCount||0} 个</small></div></div>${rectifyKpiRow([{label:'改善指标',value:String(summary.improved||0),tone:'rectify-good'},{label:'下降指标',value:String(summary.worse||0),tone:'rectify-bad'},{label:'持平',value:String(summary.same||0)},{label:'缺数',value:String(summary.missing||0),tone:'rectify-missing'}])}<div class="rectify-metric-strip">${strip}</div><p class="refresh-note">一行看完全部指标的当前状态（★ 表示已登记整改方案）；点任一指标卡在下方看它的环比，点具体指标名可切换。</p></div>${detail}</section>`;
}

/* ---------------- 摘要与提示 ---------------- */
// 顶部状态条压成一行：改善／下降／持平／缺数／已登记方案。
function renderRectifySummary(payload){
  const host=$('#rectifySummary');if(!host||!payload)return;
  const summary=payload.summary||{};
  const stats=rectifyNormalizeView(payload.view)==='region'
    ?[['改善指标',summary.improved||0],['下降指标',summary.worse||0],['持平',summary.same||0],['缺数',summary.missing||0],['已登记方案指标',payload.planMetricCount||0]]
    :payload.object
      ?[['本期值',rectifyValue(payload.cell?.current,payload.metric?.unit)],['环比',rectifyDeltaText(payload.cell?.delta,payload.metric?.unit)],['名次',rectifyRankText(payload.cell)],['判定',rectifyStatusLabel(payload.cell)],['已登记方案',payload.hasPlan?'有':'无']]
      :[['范围内有数对象',`${payload.withData||0}/${payload.objectTotal||0}`],['改善对象',summary.improved||0],['下降对象',summary.worse||0],['缺数对象',summary.missing||0],['该指标有方案',payload.hasPlan?'有':'无']];
  host.className='wf-summary is-strip';
  host.innerHTML=stats.map(([title,value])=>{const tone=title==='判定'&&String(value)==='改善'?' is-good':title==='环比'||title==='本期值'?' is-info':title==='已登记方案'&&String(value)==='无'?' is-muted':'';return `<div class="rectify-summary-card${tone}" title="同口径最近一个有数周期比较"><span>${esc(String(title))}</span><strong>${esc(String(value))}</strong></div>`;}).join('');
}
function renderRectifyNotice(payload){
  const scopes=$('#rectifyScope');
  if(scopes)scopes.textContent=`${payload.levelLabel||''}${payload.object?` · ${payload.object.name}`:''} · ${payload.periodLabel||payload.periodKey||''} · ${rectifyState.role==='none'?'当前账号暂无可查看的整改范围':'按账号职责过滤'}`;
  const notice=$('#rectifyNotice');if(!notice)return;
  const lines=[];
  lines.push('环比向前寻找最近一个有数据的同口径周期；节假日缺数周期自动跳过，缺数不按 0 计算，周度不与月度混用。');
  // 页面只展示短口径。冗长的门店数、快照日期与缺数说明属于数据元信息，
  // 不再重复挤占整改看板；底层字段和计算口径保持不变。
  if(payload.scopeNotice)lines.push(payload.scopeNotice);
  if(payload.planScopeNotice)lines.push(payload.planScopeNotice);
  if(payload.previousHasData===false)lines.push(`紧邻上一期 ${payload.previousPeriod?.periodKey||''} 暂无数据，本页只显示当前值，不做环比。`);
  notice.textContent=lines.join(' ');
}

/* ---------------- 数据请求 ---------------- */
function rectifyPeriodTypes(){const types=Object.keys(DATA?.periods||{}).filter(type=>RECTIFY_PERIOD_TYPES.some(([key])=>key===type));return types.length?types:['month']}
function rectifyStoredPeriod(type){const list=DATA?.periods?.[type];return Array.isArray(list)&&list.length?String(list[0].periodKey||''):''}
async function rectifyLoadOptions(force){
  const stamp=[rectifyRequestLevel(),rectifyState.periodType,rectifyState.periodKey].join('|');
  if(!force&&rectifyState.options&&rectifyState.optionsStamp===stamp)return rectifyState.options;
  const sequence=++rectifyOptionsSequence;
  const options=await api(`/api/workflow/tracking/options?${new URLSearchParams({view:rectifyState.view,level:rectifyRequestLevel(),periodType:rectifyState.periodType,periodKey:rectifyState.periodKey})}`);
  if(sequence!==rectifyOptionsSequence)return null;
  rectifyState.options=options;rectifyState.optionsStamp=stamp;
  return options;
}
// 「全国」是战区层对象下拉的第一项，服务端明确带 kind='nationwide'，前端不靠名称判断。
function rectifyNationwideObject(object){return Boolean(object)&&(object.kind===RECTIFY_NATIONWIDE_ID||object.id===RECTIFY_NATIONWIDE_ID)}
// 战区对象目录：指标视图给「全国 + 各战区」，战区视图（按对象下钻）不给全国行——它不是可下钻的排名对象。
function rectifyObjectOptions(options){
  const objects=(options&&options.objects)||[];
  return rectifyState.view==='region'?objects.filter(object=>!rectifyNationwideObject(object)):objects;
}
function rectifyAdoptOptions(options){
  const metrics=options.metrics||[],objects=rectifyObjectOptions(options);
  if(!metrics.some(metric=>metric.id===rectifyState.metricId))rectifyState.metricId=metrics.length?metrics[0].id:'';
  if(!objects.some(object=>object.id===rectifyState.objectId))rectifyState.objectId=objects.length?objects[0].id:'';
}
// 需求 20：骨架屏。只占位不写数据，避免首屏出现「暂无数据」这种会被误读成结论的文案。
function rectifySkeletonHtml(){
  return '<div class="rectify-skeleton" aria-busy="true" aria-live="polite"><div class="rectify-skeleton-strip"></div><div class="rectify-skeleton-grid"><span></span><span></span><span></span><span></span></div><p class="refresh-note">正在读取环比数据…</p></div>';
}
// 需求 20：相同条件的并发请求合并成一次网络往返（同一 key 在飞行中时复用同一个 Promise）。
// 用户快速连点指标／战区时不再重复打同一条件；promise 结束即从表里摘掉，不做长期缓存，
// 保证「换回来能拿到最新数据」——缓存只由 rectifyLoadOptions 的 optionsStamp 负责。
const rectifyInflight=new Map();
const rectifyViewCache=new Map(),RECTIFY_VIEW_CACHE_MS=60000;
const rectifyClone=value=>typeof structuredClone==='function'?structuredClone(value):JSON.parse(JSON.stringify(value));
function rectifyRequestOnce(path,{force=false}={}){
  const cached=rectifyViewCache.get(path);
  if(!force&&cached&&cached.expiresAt>Date.now())return Promise.resolve(rectifyClone(cached.value));
  const existing=rectifyInflight.get(path);
  if(!force&&existing)return existing;
  const promise=(async()=>{try{const value=await api(path);rectifyViewCache.set(path,{value,expiresAt:Date.now()+RECTIFY_VIEW_CACHE_MS});while(rectifyViewCache.size>24)rectifyViewCache.delete(rectifyViewCache.keys().next().value);return rectifyClone(value);}finally{rectifyInflight.delete(path);}})();
  rectifyInflight.set(path,promise);
  return promise;
}
function rectifyViewPath(metricId=rectifyState.metricId){
  const params=new URLSearchParams({view:rectifyState.view,periodType:rectifyState.periodType,periodKey:rectifyState.periodKey,level:rectifyRequestLevel()});
  if(rectifyState.view==='region'){params.set('objectId',rectifyState.objectId);return `/api/workflow/tracking/object?${params}`;}
  params.set('metricId',metricId);params.set('objectId',rectifyState.objectId||'');
  return `/api/workflow/tracking/metric?${params}`;
}
async function rectifyFetchView(force=false){return rectifyRequestOnce(rectifyViewPath(),{force});}
// 评论按需加载：只有点了某份方案的「评论」按钮才请求那一条评论线，不在首屏把 N 条线全拉下来。
async function rectifyLoadPlanComments(host,cell){
  host.innerHTML='<p class="refresh-note">正在读取评论…</p>';
  try{
    const data=await api('/api/workflow/comments?'+new URLSearchParams(cell).toString());
    host.dataset.loaded='1';
    host.innerHTML=rectifyCommentThreadHtml(data,cell);
  }catch(error){
    host.innerHTML=`<p class="refresh-note">${esc(error.message)}</p>`;
  }
}

/* ---------------- 主渲染 ---------------- */
async function renderRectify(){
  const force=arguments[0]===true;
  if(rectifySubTab!=='tracking'||rectifySection!=='board')return;
  const board=$('#rectifyBoard');
  const sequence=++rectifySequence;
  if(!rectifyState.periodType)rectifyState.periodType=(typeof currentPeriodType==='string'&&currentPeriodType)||rectifyPeriodTypes()[0];
  if(!rectifyState.periodKey)rectifyState.periodKey=(typeof currentPeriodKey==='string'&&currentPeriodKey)||rectifyStoredPeriod(rectifyState.periodType);
  if(rectifyState.view==='region'&&rectifyState.objectId===RECTIFY_NATIONWIDE_ID)rectifyState.objectId='';
  // 需求 20（首屏 3 秒内出现骨架和筛选）：筛选控件只依赖本地 DATA（周期口径／周期列表／视图按钮），
  // 不依赖任何接口，所以先渲染一次；主体区给骨架，用户立刻看到界面结构而不是一行「正在读取」。
  syncRectifyControls();
  if(board)board.innerHTML=rectifySkeletonHtml();
  try{
    const options=await rectifyLoadOptions(false);
    if(sequence!==rectifySequence||!options)return;
    rectifyAdoptOptions(options);
    syncRectifyControls();
    if(rectifyState.view==='region'&&!rectifyState.objectId){
      board.innerHTML='<div class="empty">当前层级下没有你有权查看的对象，请切换层级或联系管理员。</div>';
      $('#rectifySummary').innerHTML='';return;
    }
    if(!rectifyState.metricId&&rectifyState.view==='metric'){
      board.innerHTML='<div class="empty">当前账号暂无可查看的指标范围。</div>';
      $('#rectifySummary').innerHTML='';return;
    }
    const payload=await rectifyFetchView(force);
    if(sequence!==rectifySequence)return;
    payload.scopeRole=payload.scopeRole||options.scopeRole;
    rectifyState.payload=payload;rectifyState.canComment=Boolean(payload.canComment);rectifyState.canGovern=Boolean(payload.canGovern);rectifyState.role=payload.scopeRole||'none';
    if(!payload.metrics?.length&&options.metrics?.length)payload.metrics=options.metrics;
    syncRectifyControls();
    renderRectifySummary(payload);renderRectifyNotice(payload);
    if(payload.hasData===false){board.innerHTML=`<div class="empty">${esc(payload.dataNotice||'该周期暂无真实数据')}</div>`;}
    else if(rectifyState.view==='region')board.innerHTML=rectifyObjectViewHtml(payload);
    else board.innerHTML=payload.object?rectifyMetricObjectHtml(payload):rectifyMetricAggregateHtml(payload);
  }catch(error){
    if(sequence!==rectifySequence)return;
    // 需求 20：单个请求失败只影响这一块，并给一个**只重试这块**的按钮（方案模块有自己的重试按钮，
    // 不会被这里的失败连累，也不会因为点了重试把整页重载）。
    if(board)board.innerHTML=`<div class="empty">${esc(error.message)}<br><button type="button" class="ghost-btn" data-rectify-retry>重试读取环比数据</button></div>`;
    const summary=$('#rectifySummary');if(summary)summary.innerHTML='';
  }
}
function syncRectifyControls(){
  const options=rectifyState.options||{},metrics=(rectifyState.payload?.metrics?.length?rectifyState.payload.metrics:(options.metrics||[]));
  const typeNode=$('#rectifyPeriodType');
  if(typeNode){typeNode.innerHTML=rectifyPeriodTypes().map(type=>`<option value="${esc(type)}">${esc((RECTIFY_PERIOD_TYPES.find(([key])=>key===type)||[type,type])[1])}</option>`).join('');typeNode.value=rectifyState.periodType;}
  const keyNode=$('#rectifyPeriodKey');
  if(keyNode){
    const choices=[...(DATA?.periods?.[rectifyState.periodType]||[])];
    if(rectifyState.periodKey&&!choices.some(item=>String(item.periodKey)===rectifyState.periodKey))choices.unshift({periodKey:rectifyState.periodKey,periodLabel:rectifyState.periodKey});
    const label=(DATA?.periods?.[rectifyState.periodType]||[]).find(item=>String(item.periodKey)===rectifyState.periodKey)?.periodLabel||options.periodLabel||rectifyState.periodKey;
    keyNode.innerHTML=choices.map(item=>`<option value="${esc(item.periodKey)}">${esc(item.periodLabel||item.periodKey)}</option>`).join('')||`<option value="${esc(rectifyState.periodKey)}">${esc(label)}</option>`;
    keyNode.value=rectifyState.periodKey;
  }
  // 指标视图里层级控件是隐藏的：把状态本身也归一成战区层，避免「状态还是督导、请求却是战区」这种
  // 表里不一（深链同步、重置、方案筛选都会读这个状态）。
  if(rectifyState.view==='metric')rectifyState.level='region';
  const levelNode=$('#rectifyLevel');
  if(levelNode){levelNode.innerHTML=RECTIFY_LEVEL_OPTIONS.map(([key,label])=>`<option value="${esc(key)}">${esc(label)}</option>`).join('');levelNode.value=rectifyState.level;}
  const metricNode=$('#rectifyMetric');
  if(metricNode){metricNode.innerHTML=metrics.map(metric=>`<option value="${esc(metric.id)}">${esc(metric.name)}</option>`).join('')||'<option value="">暂无可查看指标</option>';metricNode.value=rectifyState.metricId;}
  const objectNode=$('#rectifyObject');
  if(objectNode){
    const objects=rectifyObjectOptions(options);
    objectNode.innerHTML=objects.map(object=>`<option value="${esc(object.id)}">${esc(object.region&&object.region!==object.name?`${object.name}（${object.region}）`:object.name)}${object.kind===RECTIFY_NATIONWIDE_ID?'（数据层导入的全国行 · 不占名次）':''}</option>`).join('')||'<option value="">暂无可查看对象</option>';
    objectNode.value=rectifyState.objectId;
  }
  const metricField=$('#rectifyMetricField');if(metricField)metricField.hidden=rectifyState.view==='region';
  // 指标视图不展示「对象层级」控件：对象范围只有「全国」和「战区」，靠对象下拉选择。
  const levelField=$('#rectifyLevelField');if(levelField)levelField.hidden=rectifyState.view==='metric';
  rectifySyncViewButtons();
}

/* ---------------- 评论通知记录（审计入口，已迁到京ME推送管理） ---------------- */
async function renderRectifyNotifyLog(){
  const host=$('#rectifyNotifyLog');if(!host)return;
  host.hidden=false;host.innerHTML='<div class="empty">正在读取评论通知记录…</div>';
  try{
    const state=await api('/api/workflow/comments/notifications?offset=0');
    const rows=state.notifications||[];
    host.innerHTML=`<div class="panel-head"><div><h3>评论通知记录</h3><small>${state.mock?'当前为 mock：只记录应该通知谁，不发送真实京ME消息。':'已开启真实发送（仍受测试发送白名单限制）。'}</small></div><span class="rectify-tag">最近 ${rows.length} / 共 ${state.total||0} 次</span></div>`+(rows.length?`<div class="table-wrap"><table class="rectify-table"><thead><tr><th>时间</th><th>对象 · 指标</th><th>方案卡</th><th>评论人</th><th>通知对象</th><th>结果</th></tr></thead><tbody>${rows.map(item=>`<tr><td>${esc(new Date(item.at).toLocaleString('zh-CN'))}</td><td>${esc(item.objectName||'')} · ${esc(item.metricName||'')}</td><td>${esc(rectifyPlanTypeLabel(item.planType))}</td><td>${esc(item.actor||'')}</td><td>${(item.recipients||[]).map(recipient=>`${esc(recipient.erp)}<br><small>${esc(NOTIFY_STATE_LABELS[recipient.state]||recipient.state||'')}${recipient.error?'：'+esc(recipient.error):''}</small>`).join('')||'—'}</td><td>${esc(NOTIFY_STATE_LABELS[item.state]||item.state||'')}${item.error?`<br><small>${esc(item.error)}</small>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">还没有评论通知记录。</div>');
  }catch(error){host.innerHTML=`<div class="empty">${esc(error.message)}</div>`;}
}

/* ---------------- 整改方案与评论（独立模块，v90） ---------------- */
// 与上方「环比对比」完全解耦：自己一套筛选、分页、请求序列与错误状态。
// 默认「全部时间 + 账号权限范围内的全部历史方案」，每张方案卡默认直接显示最近评论。
// v91：方案区不再有自己的视图开关，视图一律读顶部那一组按钮（rectifyState.view）。
let rectifyPlanState={range:'all',periodKey:'',metricId:'',regionId:'',offset:0,limit:10,sequence:0,data:null,canComment:false,canGovern:false};
function rectifyPlanHost(){return $('#rectifyPlanBoard')}
function rectifyPlanQuery(){
  const params=new URLSearchParams({view:rectifyState.view,limit:String(rectifyPlanState.limit),offset:String(rectifyPlanState.offset)});
  if(rectifyPlanState.range==='week'||rectifyPlanState.range==='month')params.set('periodType',rectifyPlanState.range);
  if(rectifyPlanState.range!=='all'&&rectifyPlanState.periodKey)params.set('periodKey',rectifyPlanState.periodKey);
  if(rectifyPlanState.metricId)params.set('metricId',rectifyPlanState.metricId);
  if(rectifyState.view==='region'&&rectifyPlanState.regionId)params.set('regionId',rectifyPlanState.regionId);
  return params;
}
async function rectifyLoadPlanBoard(){
  const host=rectifyPlanHost();if(!host)return;
  const sequence=++rectifyPlanState.sequence;
  host.innerHTML='<div class="empty">正在读取整改方案…</div>';
  try{
    const data=await api('/api/workflow/plans/board?'+rectifyPlanQuery().toString());
    if(sequence!==rectifyPlanState.sequence)return;
    rectifyPlanState.data=data;rectifyPlanState.canComment=Boolean(data.canComment);rectifyPlanState.canGovern=Boolean(data.canGovern);
    rectifySyncPlanControls(data);
    host.innerHTML=rectifyPlanBoardHtml(data);
  }catch(error){
    if(sequence!==rectifyPlanState.sequence)return;
    host.innerHTML=`<div class="empty">${esc(error.message)}</div>`;
  }
}
// 方案模块自己的筛选控件：时间范围／具体周期／指标／战区；不改动上方环比筛选。
function rectifySyncPlanControls(data){
  const rangeNode=$('#rectifyPlanRange');if(rangeNode)rangeNode.value=rectifyPlanState.range;
  const periodField=$('#rectifyPlanPeriodField'),periodNode=$('#rectifyPlanPeriod');
  if(periodField)periodField.hidden=rectifyPlanState.range==='all';
  if(periodNode){
    const list=rectifyPlanState.range==='week'?(data?.facets?.periods?.week||[]):rectifyPlanState.range==='month'?(data?.facets?.periods?.month||[]):[];
    periodNode.innerHTML=[`<option value="">全部${rectifyPlanState.range==='week'?'周度':'月度'}周期</option>`,...list.map(key=>`<option value="${esc(key)}">${esc(key)}</option>`)].join('');
    periodNode.value=rectifyPlanState.periodKey;
  }
  const metricNode=$('#rectifyPlanMetric');
  if(metricNode){
    const list=data?.facets?.metrics||[];
    metricNode.innerHTML=[`<option value="">全部指标</option>`,...list.map(item=>`<option value="${esc(item.id)}">${esc(item.name)}</option>`)].join('');
    metricNode.value=rectifyPlanState.metricId;
  }
  const regionField=$('#rectifyPlanRegionField'),regionNode=$('#rectifyPlanRegion');
  if(regionField)regionField.hidden=rectifyState.view!=='region';
  if(regionNode){
    const list=data?.facets?.regions||[];
    regionNode.innerHTML=[`<option value="">全部战区</option>`,...list.map(item=>`<option value="${esc(item.id)}">${esc(item.name)}</option>`)].join('');
    regionNode.value=rectifyPlanState.regionId;
  }
  const scope=$('#rectifyPlanScope');if(scope)scope.textContent=`${data?.viewLabel||(rectifyState.view==='region'?'战区视图':'指标视图')} · ${data?.planBoardScope||'按当前账号职责展示'}`;
  const notice=$('#rectifyPlanNotice');
  if(notice)notice.textContent=`${data?.viewLabel||(rectifyState.view==='region'?'战区视图':'指标视图')}：${data?.allTime===false?'按时间筛选后的方案':'账号权限范围内的全部历史方案'}。${rectifyState.view==='region'?'只显示战区负责人填写的对象级方案。':'只显示业务指标负责人／产品负责人填写的指标级方案。'}每张方案卡默认显示最近评论；点「评论」才展开评论线与输入框。`;
  const pager=$('#rectifyPlanPager');
  if(pager){
    const limit=data?.limit||rectifyPlanState.limit,total=data?.total||0;
    pager.hidden=!(total>limit);
    $('#rectifyPlanPage').textContent=`第 ${Math.floor((data?.offset||0)/limit)+1} / ${Math.max(1,Math.ceil(total/limit))} 页 · 共 ${total} 份方案`;
    $('#rectifyPlanPrev').disabled=!(data?.offset>0);
    $('#rectifyPlanNext').disabled=!(data?.hasMore);
  }
}
// 评论成功后只刷新「当前这张方案卡」的最近评论与条数：不重载上方环比，也不重载整页方案。
async function rectifyRefreshPlanCard(form,base){
  const card=form.closest('[data-plan-cell]');if(!card)return;
  const cell={objectLevel:base.objectLevel,objectId:base.objectId,metricId:base.metricId,planType:form.dataset.rectifyCardPlanType||'business',sourcePeriodType:base.sourcePeriodType,sourcePeriodKey:base.sourcePeriodKey};
  try{
    const data=await api('/api/workflow/comments?'+new URLSearchParams(cell).toString());
    const visible=(data.comments||[]).filter(comment=>(comment.status||'visible')==='visible');
    const slot=card.querySelector('[data-recent-comments]');
    if(slot)slot.outerHTML=rectifyRecentCommentsHtml({recentComments:visible.slice(-3).reverse(),commentCount:visible.length},Boolean(data.canGovern));
    const button=card.querySelector('[data-rectify-comment-count]');
    if(button)button.textContent=`评论（${visible.length}）`;
  }catch(error){/* 局部刷新失败不影响已经提交成功的评论 */}
}

/* ---------------- 子页切换（两张导航卡，按子页隔离内容与请求） ---------------- */
function setRectifySection(key){
  if(!['board','plans'].includes(key))key='board';rectifySection=key;
  const sectionRoot=document.getElementById('rectifySectionTabs');
  if(sectionRoot){
    sectionRoot.querySelectorAll('[data-rectify-section]').forEach(button=>button.classList.toggle('active',button.dataset.rectifySection===key));
    document.querySelectorAll('[data-rectify-section-panel]').forEach(node=>node.hidden=node.dataset.rectifySectionPanel!==key);
  }
  const params=new URLSearchParams(location.search);params.set('rectifySection',key);history.replaceState(null,'',location.pathname+'?'+params.toString());
  if(key==='plans')rectifyLoadPlanBoard();else renderRectify();
}
function setRectifySubTab(key){
  if(key==='plans'){key='tracking';rectifySection='plans';}
  if(!['tracking','workbench'].includes(key))key='tracking';
  rectifySubTab=key;
  $$('#wfSubTabs [data-wf-subtab]').forEach(button=>{
    const active=button.dataset.wfSubtab===key;
    button.classList.toggle('active',active);
    button.setAttribute('aria-selected',String(active));
    button.tabIndex=active?0:-1;
  });
  $$('[data-wf-panel]').forEach(node=>{
    const own=node.dataset.wfPanel===key;
    node.hidden=!own;
    if(own)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden','true');
  });
  const params=new URLSearchParams(location.search);
  params.set('view','workflow');params.set('wfSubTab',key);
  history.replaceState(null,'',location.pathname+'?'+params.toString());
  if(key==='tracking')setRectifySection(rectifySection);
  else if(typeof renderWorkflow==='function')renderWorkflow();
}
function rectifyInitSubTab(){
  // 视图从 URL 恢复（旧参数 ?rectifyView=object 归一化成 region），再决定进入哪个子页。
  rectifyInitView();
  const params=new URLSearchParams(location.search),requested=params.get('wfSubTab');
  rectifySection=requested==='plans'?'plans':params.get('rectifySection')==='plans'?'plans':'board';
  setRectifySubTab(['tracking','plans','workbench'].includes(requested)?requested:'tracking');
}
/* ---------------- 交互绑定 ---------------- */
$('#wfSubTabs').onclick=event=>{const button=event.target.closest('[data-wf-subtab]');if(button)setRectifySubTab(button.dataset.wfSubtab)};
const rectifySectionTabs=document.getElementById('rectifySectionTabs');
if(rectifySectionTabs)rectifySectionTabs.onclick=event=>{const button=event.target.closest('[data-rectify-section]');if(button)setRectifySection(button.dataset.rectifySection)};
$('#wfSubTabs').onkeydown=event=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
  const buttons=$$('#wfSubTabs [data-wf-subtab]');if(!buttons.length)return;
  const current=buttons.findIndex(button=>button.dataset.wfSubtab===rectifySubTab);
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(current+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
  event.preventDefault();setRectifySubTab(buttons[next].dataset.wfSubtab);buttons[next].focus();
};
// 顶部「指标视图／战区视图」是整改追踪唯一的一组视图切换，同时控制环比看板、筛选条件、方案与评论：
// ① 同步按钮 active；② 同步环比筛选字段（战区视图选具体对象、指标视图给全国＋各战区）；
// ③ 同步方案筛选字段（战区下拉只在战区视图出现）；④ 清理不适用筛选值；⑤ 环比与方案各发一次独立请求。
function rectifySyncViewUrl(){
  const params=new URLSearchParams(location.search);
  params.set('rectifyView',rectifyState.view);
  history.replaceState(null,'',location.pathname+'?'+params.toString());
}
// 顶部按钮的 active 只由视图状态决定：切视图时立刻亮起，不等环比／方案任一请求回来，
// 也不因为某一块请求失败或返回空就让高亮停在旧视图（改了视图但按钮没动的错觉）。
function rectifySyncViewButtons(){
  $$('#rectifyView button').forEach(button=>button.classList.toggle('active',rectifyNormalizeView(button.dataset.rectifyView)===rectifyState.view));
}
function rectifyApplyView(next){
  const view=rectifyNormalizeView(next);
  rectifyState.view=view;rectifyState.payload=null;rectifyState.options=null;
  rectifySyncViewButtons();
  // 不适用筛选值清理：指标视图没有「战区」筛选，也没有「对象层级」（对象范围只有全国＋战区）；
  // 战区视图不把「全国」当可下钻对象。
  if(view==='metric'){rectifyPlanState.regionId='';rectifyState.level='region';}
  if(view==='region'&&rectifyState.objectId===RECTIFY_NATIONWIDE_ID)rectifyState.objectId='';
  rectifySyncViewUrl();
  // 两块请求各自独立：环比失败不影响方案区，方案失败也不影响环比（各有自己的 sequence）。
  if(rectifySubTab==='plans')rectifyLoadPlanBoard();else renderRectify();
}
function rectifyInitView(){
  const raw=new URLSearchParams(location.search).get('rectifyView')||'';
  const requested=rectifyNormalizeView(raw);
  rectifyState.view=requested;
  rectifySyncViewButtons();
  if(rectifyState.view==='region'&&rectifyState.objectId===RECTIFY_NATIONWIDE_ID)rectifyState.objectId='';
  // 旧深链（value=object）或非法值：把地址栏参数改写成归一化后的值，刷新／转发时不再带着过期口径。
  if(raw&&raw!==requested)rectifySyncViewUrl();
}
$('#rectifyView').onclick=event=>{
  const button=event.target.closest('[data-rectify-view]');if(!button)return;
  rectifyApplyView(button.dataset.rectifyView);
};
$('#rectifyFilterForm').onsubmit=event=>{
  event.preventDefault();
  const data=new FormData(event.target);
  // 指标视图下层级控件是隐藏的，表单里可能残留旧值——这里按视图再归一一次，避免把督导／门店带进请求。
  const level=rectifyState.view==='metric'?'region':String(data.get('level')||rectifyState.level);
  if(level!==rectifyState.level){rectifyState.options=null;rectifyState.objectId='';}

  Object.assign(rectifyState,{periodType:String(data.get('periodType')||rectifyState.periodType),periodKey:String(data.get('periodKey')||rectifyState.periodKey),metricId:String(data.get('metricId')||rectifyState.metricId),level,objectId:String(data.get('objectId')||rectifyState.objectId)});
  renderRectify();
};
document.querySelector('[data-rectify-clear]').onclick=()=>{
  // 重置只清当前视图的筛选条件，不强制切回指标视图（视图由顶部那一组按钮决定）。
  Object.assign(rectifyState,{level:'region',objectId:'',metricId:'',options:null,payload:null});
  renderRectify();
};
$('#rectifyPeriodType').onchange=event=>{rectifyState.periodType=event.target.value;rectifyState.periodKey=rectifyStoredPeriod(rectifyState.periodType);rectifyState.options=null;rectifyState.payload=null;renderRectify();};
$('#rectifyPeriodKey').onchange=event=>{rectifyState.periodKey=event.target.value;rectifyState.options=null;rectifyState.payload=null;renderRectify();};
$('#rectifyLevel').onchange=event=>{rectifyState.level=rectifyState.view==='metric'?'region':event.target.value;rectifyState.objectId='';rectifyState.options=null;rectifyState.payload=null;renderRectify();};
$('#rectifyMetric').onchange=event=>{rectifyState.metricId=event.target.value;rectifyState.payload=null;renderRectify();};
$('#rectifyObject').onchange=event=>{rectifyState.objectId=event.target.value;rectifyState.payload=null;renderRectify();};
function rectifyBoardClick(event){
  // 需求 20：环比模块失败后的「重试」只重跑这一块（方案模块与评论各自独立，不受影响）。
  if(event.target.closest('[data-rectify-retry]')){renderRectify(true);return;}
  const objectButton=event.target.closest('[data-rectify-pick-object]');
  if(objectButton){rectifyState.view='metric';rectifyState.objectId=objectButton.dataset.rectifyPickObject;rectifyState.payload=null;renderRectify();return;}
  // 评论默认收起：点「评论」或「查看全部评论」展开并（首次）加载，再点收起。
  const commentButton=event.target.closest('[data-rectify-comments]');
  const viewAllButton=event.target.closest('[data-rectify-comments-view-all]');
  if(commentButton||viewAllButton){
    const card=event.target.closest('.rectify-plan-item');
    const host=card?.querySelector('[data-comments-host]');
    if(!host)return;
    // 「评论」按钮与「查看全部评论」共用同一个展开／收起动作；单元格信息统一从「评论」按钮上取。
    const owner=commentButton||card?.querySelector('[data-rectify-comments]');
    const cell=commentButton||viewAllButton;
    if(!host.hidden){
      host.hidden=true;
      (commentButton||owner)?.setAttribute?.('aria-expanded','false');
      return;
    }
    host.hidden=false;
    (commentButton||owner)?.setAttribute?.('aria-expanded','true');
    if(host.dataset.loaded==='1')return;
    const meta=card?.querySelector('[data-rectify-comments]')||cell;
    rectifyLoadPlanComments(host,{objectLevel:meta?.dataset?.cellLevel,objectId:meta?.dataset?.cellObject,metricId:meta?.dataset?.cellMetric,planType:meta?.dataset?.cellPlanType||'business',sourcePeriodType:meta?.dataset?.cellPeriodType||rectifyState.payload?.periodType||rectifyState.periodType,sourcePeriodKey:meta?.dataset?.cellPeriodKey||rectifyState.payload?.periodKey||rectifyState.periodKey});
    return;
  }
  const metricButton=event.target.closest('[data-rectify-pick-metric]');
  if(metricButton){rectifyState.metricId=metricButton.dataset.rectifyPickMetric;rectifyState.payload=null;renderRectify();}
}
function rectifyBoardChange(event){
  const select=event.target.closest('[data-rectify-distribution-object]');
  if(!select||!rectifyState.payload)return;
  rectifyState.distributionObjectId=select.value;
  const host=$('#rectifyBoard');if(host)host.innerHTML=boardHtmlFor(rectifyState.payload);
}
function boardHtmlFor(payload){
  if(rectifyState.view==='region')return rectifyObjectViewHtml(payload);
  return payload.object?rectifyMetricObjectHtml(payload):rectifyMetricAggregateHtml(payload);
}
async function rectifyBoardSubmit(event){
  const form=event.target.closest('form');if(!form)return;
  const status=form.querySelector('[role=status]');
  const payload=rectifyState.payload||null;
  event.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  // 单元格一律取表单自带的对象／指标／方案类型：方案区可能把多个单元格渲染在同一页里。
  // 单元格一律取表单自带的层级／对象／指标／周期：方案模块与环比看板会把多个不同周期的单元格渲染在同一页里。
  const base={objectLevel:form.dataset.cellLevel||payload?.level,objectId:form.dataset.cellObject||payload?.object?.id||'',metricId:form.dataset.cellMetric||rectifyState.metricId,sourcePeriodType:form.dataset.cellPeriodType||payload?.periodType||rectifyState.periodType,sourcePeriodKey:form.dataset.cellPeriodKey||payload?.periodKey||rectifyState.periodKey};
  const buttons=[...form.querySelectorAll('button')];buttons.forEach(button=>{button.disabled=true});
  if(status)status.textContent='正在保存…';
  try{
    let notice='';
    // 审核入口只保留在「全量与审批」；整改追踪只负责方案展示与评论。
    if(form.hasAttribute('data-rectify-comment')){
      const result=await api('/api/workflow/comments',{method:'POST',body:JSON.stringify({...base,planType:'business',cardPlanType:form.dataset.rectifyCardPlanType||'business',content:data.content})});
      const send=result?.notify;
      const list=(send?.recipients||[]).map(recipient=>recipient.erp).filter(Boolean);
      notice=send?(send.mock?`评论已提交；已记录通知对象 ${list.length?list.join('、'):'（无相关责任人）'}（mock，未发真实京ME消息）`:`评论已提交；已通知 ${list.join('、')||'（无相关责任人）'}`):'评论已提交。';
    }
    else return;
    if(status)status.textContent=notice;
    // 评论只刷新所在评论线与这张方案卡的最近评论，不整页重绘；审核结论只刷新方案模块。
    const inPlanHost=Boolean(form.closest('#rectifyPlanBoard'));
    if(form.hasAttribute('data-rectify-comment')){
      const host=form.closest('[data-comments-host]');
      if(host){host.dataset.loaded='';await rectifyLoadPlanComments(host,{objectLevel:base.objectLevel,objectId:base.objectId,metricId:base.metricId,planType:form.dataset.rectifyCardPlanType||'business',sourcePeriodType:base.sourcePeriodType,sourcePeriodKey:base.sourcePeriodKey});}
      if(inPlanHost)await rectifyRefreshPlanCard(form,base);
    }else if(inPlanHost){
      await rectifyLoadPlanBoard();
    }else{
      await renderRectify();
    }
  }catch(error){
    if(status)status.textContent=error.message;
    buttons.forEach(button=>{button.disabled=false});
  }
}
// 环比看板与方案模块共用同一套交互（下钻／评论展开、保存表单）；两处内容互不影响。
for(const host of [$('#rectifyBoard'),$('#rectifyPlanBoard')]){
  if(!host)continue;
  host.addEventListener('click',rectifyBoardClick);
  host.addEventListener('change',rectifyBoardChange);
  host.addEventListener('submit',rectifyBoardSubmit);
}
// ---- 方案模块自己的筛选与分页（不触发上方环比请求，也不改变对象与周期）----
// v91：这里不再有第二组「指标视图／战区视图」按钮，视图只认顶部那一组。
$('#rectifyPlanFilterForm').onsubmit=event=>{
  event.preventDefault();
  const data=new FormData(event.target);
  rectifyPlanState.range=String(data.get('range')||'all');
  rectifyPlanState.periodKey=String(data.get('periodKey')||'');
  rectifyPlanState.metricId=String(data.get('metricId')||'');
  rectifyPlanState.regionId=String(data.get('regionId')||'');
  rectifyPlanState.offset=0;
  rectifyLoadPlanBoard();
};
(function bindPlanClear(){
  const button=document.querySelector('[data-rectify-plan-clear]');if(!button)return;
  button.onclick=()=>{
    // 重置只清方案模块自己的筛选条件，保持当前视图（视图由顶部那一组按钮决定）。
    Object.assign(rectifyPlanState,{range:'all',periodKey:'',metricId:'',regionId:'',offset:0});
    rectifyLoadPlanBoard();
  };
})();
$('#rectifyPlanRefresh').onclick=()=>rectifyLoadPlanBoard();
$('#rectifyPlanPrev').onclick=()=>{if(rectifyPlanState.offset<=0)return;rectifyPlanState.offset=Math.max(0,rectifyPlanState.offset-rectifyPlanState.limit);rectifyLoadPlanBoard();};
$('#rectifyPlanNext').onclick=()=>{if(!rectifyPlanState.data?.hasMore)return;rectifyPlanState.offset+=rectifyPlanState.limit;rectifyLoadPlanBoard();};
// 评论通知记录已从整改追踪迁到「京ME推送管理 → 推送与回执记录」（审计入口），能力保留、不删除历史。
$('#rectifyNotifyRefresh').onclick=()=>renderRectifyNotifyLog();

(function patchSetViewForRectify(){
  const original=window.setView;
  if(typeof original!=='function')return;
  window.setView=function(value){original(value);if(value==='workflow')rectifyInitSubTab();};
})();
if(window.setView&&new URLSearchParams(location.search).get('view')==='workflow')rectifyInitSubTab();

// rectify-ui-v3
