// 使用监控（v3.5.71）：总览 + 战区负责人 + 业务指标负责人 + 产品负责人四个子 Tab。
// 每个子 Tab 顶部 5 张正方形数据卡，下方趋势折线图、三个转化率环形图、五类卡片对比与人员明细。
// 关键约束：一次 summary 请求；切换子 Tab 只重渲染已加载数据，不再请求；京ME真实已读无接口时灰显「暂无数据」，不伪造。
let usageMonitorLoaded=false;
const usageDate=value=>new Date(value).toISOString().slice(0,10);
function usageRange(days=7){const end=new Date(),start=new Date(end.getTime()-(days-1)*864e5);return {from:usageDate(start),to:usageDate(end)};}
const usageRecent=new Map();
let usagePending=[],usageTimer=0;
// 已加载的汇总只保留一份：切 Tab 复用，改日期或点刷新才重新读取。
// trendDays：使用趋势的窗口（7 / 30），只影响本地重绘，不触发任何后端请求。
const usageState={from:'',to:'',range:'',tab:'overview',data:null,loading:false,trendDays:7,requestSeq:0,pendingReload:false};
let usagePeopleTab='conversion';
const USAGE_TAB_IDS=['overview','region','product','business','reviewer','viewer'];
const USAGE_CARD_KEYS=['delivered','read','detail','submit','approve'];
function usageNumber(value){return value==null?'—':String(value);}
function usagePercent(value){return value==null?'—':(value*100).toFixed(1)+'%';}
// 卡片类型只从 DOM 上显式声明的 data-card-type 读取；读不到就留空，不凭当前配置猜测历史归属。
function usageCardTypeOf(element){return element?.closest?.('[data-card-type]')?.getAttribute('data-card-type')||'';}
function usageIsViewing(){return typeof view==='string'&&view==='usage';}
function usagePush(flushNow){
  clearTimeout(usageTimer);usageTimer=0;
  if(!usagePending.length)return;
  const events=usagePending.splice(0,50);
  api('/api/usage/events',{method:'POST',body:JSON.stringify({events})}).catch(()=>undefined);
}
function usageTrack(type,label='',target='',cardType=''){
  const key=[type,label,target].join('|'),now=Date.now();if(now-(usageRecent.get(key)||0)<1500)return;usageRecent.set(key,now);
  usagePending.push({type,view:typeof view==='string'?view:'',label,target,cardType:cardType||''});
  clearTimeout(usageTimer);usageTimer=setTimeout(usagePush,5000);
}
function usageActiveTab(){return usageState.data?.tabs?.find(tab=>tab.id===usageState.tab)||null;}

function usageTabsHtml(){
  const tabs=usageState.data?.tabs||[];
  if(!tabs.length)return '';
  return tabs.map(tab=>`<button type="button" role="tab" class="usage-tab${tab.id===usageState.tab?' active':''}" data-usage-tab="${esc(tab.id)}" aria-selected="${tab.id===usageState.tab?'true':'false'}">${esc(tab.name)}<small>${usageNumber(tab.population)} 人</small></button>`).join('');
}
// 5 张正方形数据卡：成功送达、京ME真实已读、查看详情、提交反馈、审核通过。
// §9.2.7：正式记录没读全（服务端 factsComplete=false）时，成功送达／提交反馈／审核通过一律给 null，
// 卡片显示「—」并置灰说明原因——绝不把「本次没读到」渲染成「确实是 0」。查看详情来自埋点，不受影响。
const usageFactsIncomplete=()=>usageState.data?.factsComplete===false;
const usageFactNote=fallback=>usageFactsIncomplete()?'正式记录读取不完整，请点「刷新」重试':fallback;
function usageCardsHtml(tab){
  if(!tab)return '';
  const cards=tab.cards||{};
  const uncertain=usageFactsIncomplete();
  const specs=[
    {key:'delivered',name:'成功送达人数',value:usageNumber(cards.delivered?.value),note:usageFactNote('京ME返回明确成功的个人接收'),muted:uncertain},
    {key:'read',name:'京ME真实已读人数',value:'暂无数据',note:usageState.data?.readReceiptNote||'',muted:!usageState.data?.readReceiptSupported},
    {key:'detail',name:'查看详情人数',value:usageNumber(cards.detail?.value),rate:usagePercent(cards.detail?.rate),note:'查看详情动作按 ERP 去重'},
    {key:'submit',name:'提交反馈人数',value:usageNumber(cards.submit?.value),rate:usagePercent(cards.submit?.rate),note:usageFactNote('有效整改提交'),muted:uncertain},
    {key:'approve',name:'审核通过人数',value:usageNumber(cards.approve?.value),rate:usagePercent(cards.approve?.rate),note:usageFactNote('最终审核通过'),muted:uncertain},
  ];
  return specs.map(spec=>`<article class="usage-card${spec.muted?' muted':''}" data-usage-card="${spec.key}"><span class="usage-card-name">${esc(spec.name)}</span><strong class="usage-card-value">${esc(spec.value)}</strong>${spec.rate?`<span class="usage-card-rate">${esc(spec.rate)}</span>`:''}<small class="usage-card-note" title="${esc(spec.note)}">${esc(spec.note)}</small></article>`).join('');
}
// 使用趋势（3.5.81 §四／§六）：三条**人数**折线同时展示 —— 进入平台人数 / 页面访问人数 / 功能点击人数。
// 默认最近 7 天，可切 30 天；两个窗口的数据都由同一次 summary 提供，切换只重绘不重新请求。
// 角色子 Tab 用各自角色范围的数据；总览按 ERP 去重（同一 ERP 多角色只算一次）。
const USAGE_TREND_SERIES=[
  {key:'entries',name:'进入平台人数'},
  {key:'pageViews',name:'页面访问人数'},
  {key:'clicks',name:'功能点击人数'},
];
function usageTrendChart(rows){
  const series=USAGE_TREND_SERIES;
  if(!rows.length||!rows.some(row=>series.some(item=>Number(row[item.key]||0)>0)))return '<div class="empty">当前时间范围暂无人数趋势数据</div>';
  const width=760,height=300,padLeft=46,padRight=14,padTop=18,padBottom=40;
  const max=Math.max(1,...rows.flatMap(row=>series.map(item=>Number(row[item.key]||0))));
  const stepX=rows.length>1?(width-padLeft-padRight)/(rows.length-1):0;
  const pointY=value=>height-padBottom-(Number(value||0)/max)*(height-padTop-padBottom);
  const grid=[0,0.5,1].map(fraction=>`<line x1="${padLeft}" y1="${pointY(max*fraction).toFixed(1)}" x2="${width-padRight}" y2="${pointY(max*fraction).toFixed(1)}" class="usage-chart-grid"/><text x="${padLeft-6}" y="${(pointY(max*fraction)+4).toFixed(1)}" class="usage-axis" text-anchor="end">${Math.round(max*fraction)}</text>`).join('');
  const paths=series.map((item,index)=>`<polyline class="usage-line usage-line-${index}" points="${rows.map((row,position)=>`${(padLeft+position*stepX).toFixed(1)},${pointY(row[item.key]).toFixed(1)}`).join(' ')}"/>${rows.map((row,position)=>`<circle class="usage-point usage-point-${index}" cx="${(padLeft+position*stepX).toFixed(1)}" cy="${pointY(row[item.key]).toFixed(1)}" r="3.5" tabindex="0"><title>${esc(row.day)} · ${esc(item.name)}：${usageNumber(row[item.key])} 人</title></circle>`).join('')}`).join('');
  // 7 天全部显示刻度；30 天按合理间隔取样，完整日期在 tooltip 里。
  const labelStep=rows.length>7?Math.ceil(rows.length/6):1;
  const labels=rows.map((row,position)=>position%labelStep&&position!==rows.length-1?null:`<text x="${(padLeft+position*stepX).toFixed(1)}" y="${height-12}" class="usage-axis" text-anchor="middle">${esc(String(row.day||'').slice(5))}</text>`).filter(Boolean).join('');
  return `<svg class="usage-chart usage-chart-trend" viewBox="0 0 ${width} ${height}" role="img" aria-label="进入平台人数、页面访问人数与功能点击人数趋势折线图">${grid}${paths}${labels}</svg>`;
}
function usageTrendPanelHtml(tab){
  const all=tab?.trendPeople||[];
  const days=usageState.trendDays===30?30:7;
  const rows=all.slice(-days);
  const legend=USAGE_TREND_SERIES.map((item,index)=>`<span class="usage-legend"><i class="usage-swatch usage-swatch-${index}"></i>${esc(item.name)}</span>`).join('');
  const switcher=`<div class="seg usage-trend-range" data-usage-trend-range>${[7,30].map(value=>`<button type="button" data-usage-range="${value}" class="${days===value?'active':''}" aria-pressed="${days===value?'true':'false'}">${value} 天</button>`).join('')}</div>`;
  return `<article class="panel usage-panel usage-trend-panel"><div class="panel-head usage-trend-head"><div><h3>使用趋势</h3><span>人数按 ERP 去重；默认最近 7 天，可切 30 天</span></div><div class="usage-trend-tools">${legend}${switcher}</div></div>${usageTrendChart(rows)}</article>`;
}
// 三个转化率环形图。分母为 0 时显示「—」，不用 0% 误导。
function usageDonut(item){
  const value=item.value,radius=52,circumference=2*Math.PI*radius,ratio=value==null?0:Math.max(0,Math.min(1,value));
  return `<article class="usage-donut" data-usage-donut="${esc(item.id)}"><svg viewBox="0 0 140 140" role="img" aria-label="${esc(item.name)}"><circle cx="70" cy="70" r="${radius}" class="usage-donut-track"/><circle cx="70" cy="70" r="${radius}" class="usage-donut-value" stroke-dasharray="${(circumference*ratio).toFixed(1)} ${circumference.toFixed(1)}" transform="rotate(-90 70 70)"/><text x="70" y="76" class="usage-donut-text" text-anchor="middle">${esc(usagePercent(value))}</text></svg><span class="usage-donut-name">${esc(item.name)}</span><small>${usageNumber(item.numerator)} / ${usageNumber(item.denominator)}</small><small>${esc(item.formula||'')}</small></article>`;
}
function usageDonutsHtml(tab){
  if(!tab)return '';
  return `<article class="panel usage-panel"><div class="panel-head"><h3>转化率</h3><span>${esc(usageState.data?.denominatorNote||'')}</span></div><div class="usage-donuts">${(tab.conversions||[]).map(usageDonut).join('')}</div></article>`;
}
// 五类京ME卡片对比。查看详情只在埋点带卡片类型时可归因，否则显示「—」并说明，不编造。
function usageCardTypesHtml(tab){
  if(!tab)return '';
  const rows=tab.cardTypes||[];
  const unattributed=rows.some(row=>!row.detailAttributable);
  return `<article class="panel usage-panel"><div class="panel-head"><h3>卡片类型对比</h3><span>按五类京ME卡片分别统计，人数按 ERP 去重</span></div><div class="table-wrap"><table class="history-table"><thead><tr><th>卡片类型</th><th>成功送达</th><th>真实已读</th><th>查看详情</th><th>提交反馈</th><th>审核通过</th><th>查看详情率</th><th>反馈提交率</th><th>审核通过率</th></tr></thead><tbody>${rows.map(row=>`<tr><td><b>${esc(row.name)}</b></td><td>${usageNumber(row.cards?.delivered?.value)}</td><td>暂无数据</td><td>${usageNumber(row.cards?.detail?.value)}</td><td>${usageNumber(row.cards?.submit?.value)}</td><td>${usageNumber(row.cards?.approve?.value)}</td><td>${usagePercent(row.cards?.detail?.rate)}</td><td>${usagePercent(row.cards?.submit?.rate)}</td><td>${usagePercent(row.cards?.approve?.rate)}</td></tr>`).join('')}</tbody></table></div>${unattributed?'<p class="refresh-note">历史埋点未记录卡片类型，「查看详情」无法按卡片归因；本版起埋点携带卡片类型后自动统计。</p>':''}</article>`;
}
// Part B：四个全局事件卡（口径为「事件次数／时间」，不按人数）。
function usageGlobalCardsHtml(){
  const cards=usageState.data?.globalCards||{};
  const specs=[
    {name:'进入平台人数',value:usageNumber(cards.entries),note:'发生任一有效事件的 ERP 去重人数'},
    {name:'页面访问人数',value:usageNumber(cards.pageViews),note:'产生页面访问的 ERP 去重人数'},
    {name:'功能点击人数',value:usageNumber(cards.clicks),note:'产生有效功能点击的 ERP 去重人数'},
  ];
  // ⚠️ 直接输出三张卡，**不再套一层 `<div class="usage-global-cards">`**：
  // 容器 `#usageGlobalCards` 在 index.html 里本来就带 `usage-global-cards` 类（它就是那个三列网格），
  // 再套一层同名 div 会让它变成网格里的「一个格子」，三张卡虽然仍等宽同一行、却只占 1/3 页宽。
  // 2026-10-10 线上走查实测发现并修复（1440 宽度下三卡各 115px、只占 373px 一列）。
  return specs.map(spec=>`<article class="usage-card"><span class="usage-card-name">${esc(spec.name)}</span><strong class="usage-card-value">${esc(spec.value)}</strong><small class="usage-card-note">${esc(spec.note)}</small></article>`).join('');
}
// 北京时间格式化：ISO 时间戳转 Asia/Shanghai（UTC+8 近似）`YYYY-MM-DD HH:mm:ss`。
// 北京时间格式化：ISO 时间戳（绝对 UTC 毫秒）统一偏移 +8 小时，再按 UTC 部分读取即为 Asia/Shanghai 墙钟。
// 不依赖运行环境时区，任何机器上输出一致。
function usageBeijingTime(iso){
  if(!iso)return null;
  const beijing=new Date(new Date(iso).getTime()+8*3600000);
  const pad=n=>String(n).padStart(2,'0');
  return `${beijing.getUTCFullYear()}-${pad(beijing.getUTCMonth()+1)}-${pad(beijing.getUTCDate())} ${pad(beijing.getUTCHours())}:${pad(beijing.getUTCMinutes())}:${pad(beijing.getUTCSeconds())}`;
}
// 三个行为看板：页面访问分布 / 高频操作（3.5.81 §七 起分别放进人员明细的两个子 Tab）。
// 页面访问趋势（次数 + 去重人数）保留为紧凑表格，同样落在「页面访问」子 Tab 内。
function usagePageViewTrendHtml(){
  const rows=usageState.data?.pageViewTrend||[];
  if(!rows.length)return '<div class="empty">当前时间范围暂无页面访问趋势</div>';
  return `<div class="table-wrap"><table class="history-table"><thead><tr><th>日期</th><th>访问次数</th><th>去重人数</th></tr></thead><tbody>${rows.map(row=>`<tr><td><b>${esc(row.day)}</b></td><td>${usageNumber(row.visits)}</td><td>${usageNumber(row.erps)}</td></tr>`).join('')}</tbody></table></div>`;
}
// 横向条形排行榜（3.5.81 §七.7）：中文名称、次数、去重人数明确分列，不出现英文内部键。
// 整行是一个按钮，可键盘聚焦，点击后在右侧抽屉展示该页面／功能的**一人一行**人员明细。
function usageBarsHtml(rows,{kind,unit='次'}={}){
  if(!rows.length)return '<div class="empty">当前时间范围暂无数据</div>';
  const max=Math.max(1,...rows.map(row=>Number(row.count)||0));
  return `<div class="usage-bars">${rows.map(row=>`<button type="button" class="usage-bar-row" data-usage-drill="${esc(kind)}" data-usage-drill-name="${esc(row.name)}" aria-label="${esc(row.name)}：${usageNumber(row.count)} ${unit}，${usageNumber(row.erps)} 人，查看人员明细"><span class="usage-bar-name">${esc(row.name)}</span><span class="usage-bar-track"><i class="usage-bar-fill" style="width:${(Math.max(0,Number(row.count)||0)/max*100).toFixed(1)}%"></i></span><span class="usage-bar-value">${usageNumber(row.count)} ${unit} · ${usageNumber(row.erps)} 人</span></button>`).join('')}</div>`;
}
// 「一人一行」聚合：同一 ERP 访问多个页面／点击多个功能时**不得重复出现多行**（§七.2）。
function usageGroupByErp(rows){
  const map=new Map();
  for(const row of rows||[]){
    const item=map.get(row.erp)||{erp:row.erp,count:0,lastAt:'',names:new Set()};
    item.count+=Number(row.count)||0;item.names.add(row.name);
    if(String(row.lastAt||'')>item.lastAt)item.lastAt=String(row.lastAt||'');
    map.set(row.erp,item);
  }
  return [...map.values()].map(item=>({erp:item.erp,count:item.count,kinds:item.names.size,lastAt:item.lastAt})).sort((a,b)=>String(b.lastAt).localeCompare(String(a.lastAt))||b.count-a.count||a.erp.localeCompare(b.erp));
}
// 按页面／功能聚合（图表与抽屉共用）：次数 + 去重人数 + 每人明细。
function usageGroupByName(rows){
  const map=new Map();
  for(const row of rows||[]){
    const item=map.get(row.name)||{name:row.name,count:0,erps:new Set(),people:new Map()};
    item.count+=Number(row.count)||0;item.erps.add(row.erp);
    const person=item.people.get(row.erp)||{erp:row.erp,count:0,lastAt:''};
    person.count+=Number(row.count)||0;
    if(String(row.lastAt||'')>person.lastAt)person.lastAt=String(row.lastAt||'');
    item.people.set(row.erp,person);
    map.set(row.name,item);
  }
  return [...map.values()].map(item=>({name:item.name,count:item.count,erps:item.erps.size,people:[...item.people.values()].sort((a,b)=>String(b.lastAt).localeCompare(String(a.lastAt))||b.count-a.count||a.erp.localeCompare(b.erp))})).sort((a,b)=>Math.max(...b.people.map(row=>Date.parse(row.lastAt)||0))-Math.max(...a.people.map(row=>Date.parse(row.lastAt)||0))||b.count-a.count||a.name.localeCompare(b.name));
}
// ERP → 角色中文名。角色只在人员配置里派生（与后端同一口径），取不到显示「—」。
function usageRoleNames(tab){
  const names={region:'战区负责人',business:'业务指标负责人',product:'产品指标负责人'};
  const map=new Map();
  for(const row of tab?.people||[])map.set(row.erp,(row.roles||[]).map(id=>names[id]||id).join('、')||'—');
  return map;
}
function usageWhen(value){return value?esc(usageBeijingTime(value)||String(value)):'—';}
// 右侧抽屉：标题、汇总、一人一行的人员表。**只消费已加载的 summary**，打开不发任何请求。
let usageDrawerPrevFocus=null;
function usageDrawerRows(tab,kind,name){
  const source=(kind==='action'?tab?.personActions:tab?.personPages)||[];
  const roleOf=usageRoleNames(tab);
  return (source||[]).filter(row=>row.name===name).map(row=>({erp:row.erp,role:roleOf.get(row.erp)||'—',count:row.count,lastAt:row.lastAt}))
    .sort((a,b)=>String(b.lastAt).localeCompare(String(a.lastAt))||b.count-a.count||a.erp.localeCompare(b.erp));
}
function usageDrawerHtml(tab,kind,name){
  const source=(kind==='action'?tab?.personActions:tab?.personPages)||[];
  const rows=usageDrawerRows(tab,kind,name);
  const total=rows.reduce((sum,row)=>sum+Number(row.count||0),0);
  const title=`${kind==='action'?'功能点击':'页面访问'} · ${name}`;
  const body=rows.length?`<div class="table-wrap"><table class="history-table"><thead><tr><th>ERP</th><th>角色</th><th>次数</th><th>最近发生时间</th></tr></thead><tbody>${rows.map(row=>`<tr><td><b>${esc(row.erp)}</b></td><td>${esc(row.role)}</td><td>${usageNumber(row.count)}</td><td>${usageWhen(row.lastAt)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="empty">当前时间范围暂无人员明细</div>';
  return `<div class="usage-drawer-mask" data-usage-drawer-close></div><aside class="usage-drawer-panel" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button type="button" class="ghost-btn" data-usage-drawer-close>关闭</button></header><p class="usage-drawer-summary">共 ${usageNumber(total)} 次 · ${usageNumber(rows.length)} 人（一人一行，同一 ERP 不重复）· 数据来自已加载的 summary，打开不新增请求</p><div class="usage-drawer-body">${body}</div></aside>`;
}
function usageOpenDrawer(kind,name){
  const host=$('#usageDrawer');if(!host)return;
  usageDrawerPrevFocus=document.activeElement;
  host.innerHTML=usageDrawerHtml(usageActiveTab(),kind,name);
  host.hidden=false;
  document.body.classList.add('usage-drawer-open');
  host.querySelector('[data-usage-drawer-close]:not(.usage-drawer-mask)')?.focus?.();
}
function usageCloseDrawer(){
  const host=$('#usageDrawer');if(!host||host.hidden)return;
  host.hidden=true;host.innerHTML='';
  document.body.classList.remove('usage-drawer-open');
  usageDrawerPrevFocus?.focus?.();usageDrawerPrevFocus=null;
}
// 人员明细：三个子 Tab（转化明细／页面访问／功能点击），人员明细跟随当前角色子 Tab（§七.1）。
function usagePeopleHtml(tab){
  if(!tab)return '';
  const roleOf=usageRoleNames(tab);
  const rows=tab.people||[];
  const conversion=rows.length?rows.map(row=>`<tr><td><b>${esc(row.erp)}</b></td><td>${esc((row.roles||[]).map(id=>({region:'战区负责人',business:'业务指标负责人',product:'产品指标负责人'})[id]||id).join('、')||'—')}</td><td>${usageNumber(row.delivered)}</td><td>暂无数据</td><td>${usageNumber(row.detail)}</td><td>${usageNumber(row.submit)}</td><td>${usageNumber(row.approve)}</td></tr>`).join(''):'<tr><td colspan="7" class="empty">当前时间范围暂无人员明细</td></tr>';
  // 一人一行：页面访问 / 功能点击的主表都按 ERP 聚合，访问多个页面不会重复出现多行。
  const pagePeople=usageGroupByErp(tab.personPages);
  const actionPeople=usageGroupByErp(tab.personActions);
  const pageRows=pagePeople.length?pagePeople.map(row=>`<tr><td><b>${esc(row.erp)}</b></td><td>${esc(roleOf.get(row.erp)||'—')}</td><td>${usageNumber(row.count)}</td><td>${usageNumber(row.kinds)}</td><td>${usageWhen(row.lastAt)}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">当前时间范围暂无页面访问</td></tr>';
  const actionRows=actionPeople.length?actionPeople.map(row=>`<tr><td><b>${esc(row.erp)}</b></td><td>${esc(roleOf.get(row.erp)||'—')}</td><td>${usageNumber(row.count)}</td><td>${usageNumber(row.kinds)}</td><td>${usageWhen(row.lastAt)}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">当前时间范围暂无功能点击</td></tr>';
  const tabs=`<div class="seg usage-people-tabs"><button type="button" data-usage-people="conversion" class="${usagePeopleTab==='conversion'?'active':''}">转化明细</button><button type="button" data-usage-people="pages" class="${usagePeopleTab==='pages'?'active':''}">页面访问</button><button type="button" data-usage-people="actions" class="${usagePeopleTab==='actions'?'active':''}">功能点击</button></div>`;
  let table;
  if(usagePeopleTab==='pages'){
    const dist=usageGroupByName(tab.personPages);
    table=`<h4 class="usage-sub-title">页面访问分布</h4>${usageBarsHtml(dist,{kind:'page'})}<h4 class="usage-sub-title">页面访问趋势</h4>${usagePageViewTrendHtml()}<h4 class="usage-sub-title">页面访问人员明细（一个 ERP 一行）</h4><div class="table-wrap"><table class="history-table" data-usage-people-table="pages"><thead><tr><th>ERP</th><th>角色</th><th>总访问次数</th><th>访问页面数</th><th>最近访问时间</th></tr></thead><tbody>${pageRows}</tbody></table></div>`;
  }else if(usagePeopleTab==='actions'){
    const all=usageGroupByName(tab.personActions);
    const shown=all.slice(0,10),rest=all.slice(10);
    table=`<h4 class="usage-sub-title">高频操作</h4>${usageBarsHtml(shown,{kind:'action'})}${rest.length?`<div class="usage-bars" data-usage-more hidden>${rest.map(row=>`<button type="button" class="usage-bar-row" data-usage-drill="action" data-usage-drill-name="${esc(row.name)}"><span class="usage-bar-name">${esc(row.name)}</span><span class="usage-bar-track"><i class="usage-bar-fill" style="width:${(row.count/Math.max(1,all[0].count)*100).toFixed(1)}%"></i></span><span class="usage-bar-value">${usageNumber(row.count)} 次 · ${usageNumber(row.erps)} 人</span></button>`).join('')}</div><button type="button" class="ghost-btn" data-usage-expand>展开全部（${rest.length} 项）</button>`:''}<h4 class="usage-sub-title">功能点击人员明细（一个 ERP 一行）</h4><div class="table-wrap"><table class="history-table" data-usage-people-table="actions"><thead><tr><th>ERP</th><th>角色</th><th>总点击次数</th><th>操作种类数</th><th>最近点击时间</th></tr></thead><tbody>${actionRows}</tbody></table></div>`;
  }else{
    table=`<div class="table-wrap"><table class="history-table" data-usage-people-table="conversion"><thead><tr><th>ERP</th><th>角色</th><th>成功送达</th><th>真实已读</th><th>查看详情</th><th>提交反馈</th><th>审核通过</th></tr></thead><tbody>${conversion}</tbody></table></div>`;
  }
  // §9.7-2：转化明细的四列是**任务数**（按任务 + ERP + 行为去重），不是布尔 0/1——
  // 同一 ERP 提交 3 个任务显示 3，同一任务反复修改／覆盖提交仍显示 1。
  return `<article class="panel usage-panel"><div class="panel-head"><div><h3>人员明细</h3><span>跟随当前角色子 Tab；转化明细为**任务数**（同一任务重复操作只计 1），页面访问与功能点击一个 ERP 一行，点击排行榜可查看人员明细</span></div>${tabs}</div>${table}</article>`;
}
function initTopActionsExpand(){
  const button=$('#usageMonitorBody [data-usage-expand]');
  if(!button)return;
  button.onclick=()=>{const row=$('#usageMonitorBody [data-usage-more]');if(row)row.hidden=!row.hidden;button.textContent=row?.hidden?`展开全部（${button.dataset.count||''}）`:'收起';};
  button.dataset.count=button.textContent.replace(/[^\d]/g,'');
}
function renderUsageMonitorFromState(){
  const host=$('#usageMonitorBody');if(!host)return;
  $('#usageTabs').innerHTML=usageTabsHtml();
  $('#usageMonitorCards').innerHTML=usageCardsHtml(usageActiveTab());
  const tab=usageActiveTab();
  // 口径说明在页面上必须写全：排除谁、分母是什么、真实已读不可用、
  // 「仅统计埋点启用后的数据」+ 最早可用日期、以及本次统计范围。
  const since=usageState.data?.telemetrySince;
  const sinceText=since?.note?`${since.note}${since.earliest?`（最早可用日期 ${since.earliest}）`:''}`:'';
  // factsNote（§9.2.7）：正式记录没读全时必须出现在页面上，不能让用户把「—」当成业务上的 0。
  $('#usageMonitorNote').textContent=[usageState.data?.factsNote,usageState.data?.exclusionNote,usageState.data?.readReceiptNote,sinceText,usageState.data?.allHistory?'统计范围 至今':`统计范围 ${usageState.data?.from||''} 至 ${usageState.data?.to||''}`].filter(Boolean).join(' ');
  const globalHost=$('#usageGlobalCards');
  if(globalHost)globalHost.innerHTML=usageGlobalCardsHtml();
  host.innerHTML=[
    usageTrendPanelHtml(tab),
    usageDonutsHtml(tab),
    usageCardTypesHtml(tab),
    usagePeopleHtml(tab),
  ].join('');
  initTopActionsExpand();
  $('#usageMonitorBody').querySelectorAll('[data-usage-people]').forEach(button=>button.onclick=()=>{usagePeopleTab=button.dataset.usagePeople;renderUsageMonitorFromState();});
}
async function loadUsageMonitor({force=false}={}){
  const host=$('#usageMonitorBody');if(!host)return;
  const from=$('#usageFrom').value,to=$('#usageTo').value,periodType=$('#usagePeriodType')?.value||'',periodKey=$('#usagePeriodKey')?.value||'';
  if(!from||!to)return;
  const requestSeq=++usageState.requestSeq;
  // 同条件的重复点击直接复用已加载数据；只有改日期或点「刷新」才重新读取。
  const range=usageState.range||'';
  if(!force&&usageState.data&&usageState.from===from&&usageState.to===to&&usageState.range===range&&usageState.periodType===periodType&&usageState.periodKey===periodKey){renderUsageMonitorFromState();return;}
  if(usageState.loading){usageState.pendingReload=true;return;}
  usageState.loading=true;
  if(!usageState.data)host.innerHTML='<div class="empty">正在读取使用数据…</div>';
  try{
    const query=new URLSearchParams({from,to});if(range)query.set('range',range);if(periodType)query.set('periodType',periodType);if(periodKey)query.set('periodKey',periodKey);
    const data=await api(`/api/usage/summary?${query}`);
    if(requestSeq!==usageState.requestSeq)return;
    usageState.from=data.from||from;usageState.to=data.to||to;usageState.periodType=periodType;usageState.periodKey=periodKey;usageState.data=data;
    if(range==='all'){if($('#usageFrom'))$('#usageFrom').value=data.from||from;if($('#usageTo'))$('#usageTo').value=data.to||to;}
    if(!USAGE_TAB_IDS.includes(usageState.tab))usageState.tab='overview';
    renderUsageMonitorFromState();usageMonitorLoaded=true;
  }catch(error){
    host.innerHTML=`<div class="empty">${esc(error.message)}</div>`;
  }finally{usageState.loading=false;if(usageState.pendingReload){usageState.pendingReload=false;loadUsageMonitor({force:true});}}
}
// app.js 在切到使用监控视图时调用这个入口（保持原函数名）。已加载同范围数据时只重渲染，不重复请求。
function renderUsageMonitor(){return loadUsageMonitor({});}
function initUsageMonitor(){
  const range=usageRange(7);$('#usageFrom').value=range.from;$('#usageTo').value=range.to;
  const syncUsagePeriods=()=>{const type=$('#usagePeriodType')?.value||'',key=$('#usagePeriodKey');if(!key)return;const options=type&&typeof pushPeriodOptions==='function'?pushPeriodOptions(type):[];key.disabled=!type;key.innerHTML=!type?'<option value="">全部周期</option>':options.map(row=>`<option value="${esc(row.periodKey)}">${esc(row.periodLabel||row.periodKey)}</option>`).join('')||'<option value="">暂无可用周期</option>';};
  syncUsagePeriods();
  $('#usageMonitorRefresh').onclick=()=>loadUsageMonitor({force:true});
  $('#usageQuickRange').onchange=event=>{const value=String(event.target.value);usageState.range=value==='all'?'all':'';const inputs=[$('#usageFrom'),$('#usageTo')];for(const input of inputs)if(input)input.disabled=value==='all';if(value!=='all'){const range=usageRange(Number(value));$('#usageFrom').value=range.from;$('#usageTo').value=range.to;}loadUsageMonitor({force:true});};
  $('#usagePeriodType').onchange=()=>{syncUsagePeriods();loadUsageMonitor({force:true});};
  $('#usagePeriodKey').onchange=()=>loadUsageMonitor({force:true});
  for(const input of [$('#usageFrom'),$('#usageTo')])if(input)input.onchange=()=>{usageState.range='';const quick=$('#usageQuickRange');if(quick&&quick.value==='all')quick.value='7';loadUsageMonitor({force:true});};
  // 切子 Tab 只重渲染，不发请求。
  $('#usageTabs').addEventListener('click',event=>{const button=event.target.closest('[data-usage-tab]');if(!button)return;usageState.tab=button.dataset.usageTab;usageCloseDrawer();renderUsageMonitorFromState();});
  // 7 天／30 天切换、人员明细子 Tab、图表钻取：全部只重绘已加载的 summary，零新增请求（§九.1）。
  $('#usageMonitorBody').addEventListener('click',event=>{
    const range=event.target.closest('[data-usage-range]');
    if(range){usageState.trendDays=Number(range.dataset.usageRange)===30?30:7;renderUsageMonitorFromState();return;}
const drill=event.target.closest('[data-usage-drill]');
      if(drill){usageOpenDrawer(drill.dataset.usageDrill||'page',drill.dataset.usageDrillName||'');return;}
  });
  // 抽屉：关闭按钮、遮罩点击、Esc 都能关闭；打开与关闭都不发请求。
  document.addEventListener('click',event=>{if(event.target.closest('[data-usage-drawer-close]'))usageCloseDrawer();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')usageCloseDrawer();});
  // detail_view 只认京ME卡片跳转落地参数；平台内普通“查看详情”不再冒充卡片点击。
  document.addEventListener('click',event=>{const button=event.target.closest('button,a');if(!button||button.closest('#view-usage'))return;const label=(button.innerText||button.getAttribute('aria-label')||button.id||'').trim().slice(0,100);if(label)usageTrack('click',label,button.id||button.dataset.view||'',usageCardTypeOf(button));},{capture:true});
  const landing=new URLSearchParams(location.search);if(landing.get('jmeDetail')==='1')usageTrack('detail_view','京ME卡片查看详情',landing.get('workflow')||landing.get('taskKey')||'',landing.get('cardType')||'');
}
document.addEventListener('DOMContentLoaded',initUsageMonitor);
