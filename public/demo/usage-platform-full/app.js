const DATA={metrics:[],regions:[],supervisors:[],stores:[],missing:[],questions:[],revision:0};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)], esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const byId=Object.fromEntries(DATA.metrics.map(m=>[m.id,m])); let view='overview',period='month',level='region',rankMetric='score',rankMode='all',rankQuery='',scopeRegion='',scopeSupervisor='',selected=null,domain='全部',matrixRegion='',matrixSupervisor='',matrixQuery='',matrixPage=1,rankRevealSelection=false,showAllMissingMetrics=false; const collapsedGroups=new Set(); const MATRIX_PAGE_SIZES=[50,100,200]; let matrixPageSize=MATRIX_PAGE_SIZES[0]; let matrixPeriodToken='';
const stateText={direct:'可直接计算',temporary:'临时/替代口径',history:'历史汇总',missing:'待补数/待确认'};
function badge(state,text){return `<span class="badge ${state}">${esc(text||stateText[state])}</span>`} function pct(v){return typeof v==='number'?(v*100).toFixed(1)+'%':'待补数'}
// 「全国」是数据层可选导入的一行汇总（level=nationwide）。它不是一个排名对象：
// 单列成层时只展示这一行；在战区层表格里置顶展示，但不占名次、不进 25 战区排名池。
function rowsFor(l=level){return l==='nationwide'?(DATA.nationwide||[]):l==='region'?DATA.regions:l==='supervisor'?DATA.supervisors:DATA.stores} function valuesFor(row){return row.values||{}}
const LEVEL_NAMES={region:'战区',supervisor:'督导',store:'门店',nationwide:'全国'};
function isRecentDayMetric(metric){return ['appointment','followup','coupon','standardStock'].includes(metric?.id)||metric?.valueBasis==='latest_snapshot'||((metric?.periodTypes||[]).includes('snapshot')&&!(metric?.periodTypes||[]).some(x=>x==='week'||x==='month'));}
function metricBasisBadge(metric){return metric?.valueBasisLabel||(isRecentDayMetric(metric)?'截止T-1状态数据':'');}
function cleanMetricName(name){return String(name||'').replace(/（[^）]*）/g,'').replace(/\([^)]*\)/g,'').trim();}
function metricSupportsLevel(metric,targetLevel=level){const name={region:'战区',supervisor:'督导',store:'门店',nationwide:'战区'}[targetLevel];return !metric?.level||String(metric.level).split('/').includes(name);}
function metricsForLevel(targetLevel=level){return DATA.metrics.filter(metric=>metric.enabled!==false&&metricSupportsLevel(metric,targetLevel));}
function syncMetricSelectors(){const metrics=metricsForLevel(level);if(rankMetric!=='score'&&!metrics.some(m=>m.id===rankMetric))rankMetric='score';if(overviewMetric!=='score'&&!metrics.some(m=>m.id===overviewMetric))overviewMetric='score';const base='<option value="score">统一综合分</option>',options=base+metrics.map(m=>`<option value="${esc(m.id)}">${esc(cleanMetricName(m.name))}</option>`).join('');$('#rankMetric').innerHTML=options;$('#rankMetric').value=rankMetric;$('#overviewMetric').innerHTML=options;$('#overviewMetric').value=overviewMetric;}
function rankRows(l = level) { return rankedFor(rankMetric, l, { region: scopeRegion, supervisor: scopeSupervisor, query: rankQuery }); }
// 手册 §2.5 / 评审 CR-101：全量指标明细第一列每个对象（含置顶全国行）名下显示「有数据 X 项」。
// X = 当前周期、当前层级下，该对象**实际有有效值且可计算**的指标数：
//   ① 只在「当前层级适用」的指标里统计——metric.level 不含本层级的指标不适用（metricsForLevel 已过滤）；
//      时间口径不适用的指标由服务端按 currentPeriodType 下发目录时就不在 DATA.metrics 里，因此天然不计；
//   ② 暂不可计算的指标不计：computable=false / temporarilyUnavailable / sourceStatus=missing ——
//      它们不参与排名、综合分与前三后三（见指标诊断口径），算进来会让「有数据」虚高；
//   ③ 没有有效值的（缺数／待补数）不计；**0 是有效值，计入**。
// 与排名列表里「纳入 x/y 项」（`included`，来自导入快照的可能含不可计算项）口径不同：这里按当前层级实时直算。
function isUncomputableMetric(metric) {
  if (!metric) return true;
  if (metric.computable === false || metric.temporarilyUnavailable === true) return true;
  return (metric.sourceStatus || 'normal') === 'missing';
}
function dataMetricCount(row, targetLevel = level) {
  const values = valuesFor(row) || {};
  return metricsForLevel(targetLevel).filter(metric => !isUncomputableMetric(metric) && Number.isFinite(values[metric.id])).length;
}
function currentRows(){return rankRows(level)}
function setView(v) {if(view==='push'&&v!=='push'&&typeof automationCanLeave==='function'&&!automationCanLeave())return;
  if (v === 'dictionary') { v = 'diagnosis'; managementTab = 'diagnosis'; }
  // 旧的 4 个人员配置直达链接继续可用：映射到「人员配置」tab 并选中对应子页。
  const legacyPeople = { peopleProduct: 'product', peopleRequester: 'requester', peopleRegion: 'person', peopleAudit: 'audit' };
  if (legacyPeople[v]) { if (typeof setPeopleSubTab === 'function') setPeopleSubTab(legacyPeople[v]); v = 'people'; }
  if (!['overview', 'ranking', 'diagnosis', 'push', 'workflow', 'access', 'issues', 'people', 'usage'].includes(v)) v = 'overview';
    if (typeof canOpenView === 'function' && !canOpenView(v)) v = 'overview';
    view = v;
  $$('.nav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  $$('.view').forEach(x => x.classList.toggle('active', x.id === 'view-' + v));
  const names = { overview: '运营总览', ranking: '详细信息', diagnosis: '指标管理', push: '京ME推送管理', workflow: '数据与行动', access: '管理权限', issues: '问题反馈', people: '人员配置', usage:'使用监控' };
  $('#pageSubtitle').textContent = `${names[v]} · ${DATA.periodLabel || '数据加载中'}`;
  // 「全国」只在运营总览这一层存在：切到其它页面一律退回战区层，避免把全国汇总行当成可排名、可下钻的对象。
  if (v !== 'overview' && level === 'nationwide') { level = 'region'; const select = $('#globalLevel'); if (select) select.value = level; }
  if (v === 'overview') renderOverview();
  if (v === 'ranking') renderRanking();
  if (v === 'diagnosis') renderManagement();
  if (v === 'push') renderPush();
    if (v === 'workflow') renderWorkflow();
    if (v === 'access') renderAccessManagement().catch(e => alert(e.message));
    if (v === 'issues' && typeof renderIssueCenter === 'function') renderIssueCenter(); if (v === 'people' && typeof renderPeopleTab === 'function') renderPeopleTab();
    if(v==='usage'&&typeof renderUsageMonitor==='function')renderUsageMonitor();
  if(typeof usageTrack==='function')usageTrack('page_view',names[v],v);
  if(typeof syncViewUrl==='function')syncViewUrl();
}
function summaryRows(){return rowsFor($('#globalLevel').value).filter(r=>(!scopeRegion||r.region===scopeRegion)&&(!scopeSupervisor||r.supervisor===scopeSupervisor)&&(!rankQuery||`${r.name} ${r.region||''} ${r.supervisor||''}`.toLowerCase().includes(rankQuery.toLowerCase())))}
function matrixRows() {
  // 「全国」层只有一行汇总，且不给名次：名次列显示「不占名次」，也不进任何排名池。
  if (level === 'nationwide') return (nationalRows('nationwide') || []).map(row => ({ ...row, rank: null }));
  const source = UsageScoring.subset(nationalRows(), { region: matrixRegion, supervisor: matrixSupervisor, query: matrixQuery });
  const valid = UsageScoring.rank(source, r => r.total);
  return [...valid, ...source.filter(r => r.total == null).map(r => ({ ...r, rank: null }))];
}
function matrixOptions(){const raw=rowsFor(level),regions=[...new Set(raw.map(r=>r.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));if(matrixRegion&&!regions.includes(matrixRegion))matrixRegion='';$('#matrixRegion').innerHTML='<option value="">全部战区</option>'+regions.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');$('#matrixRegion').value=matrixRegion;$('#matrixRegion').disabled=level==='region'||level==='nationwide';const supervisors=[...new Set(raw.filter(r=>!matrixRegion||r.region===matrixRegion).map(r=>r.supervisor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));if(matrixSupervisor&&!supervisors.includes(matrixSupervisor))matrixSupervisor='';$('#matrixSupervisor').innerHTML='<option value="">全部督导</option>'+supervisors.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');$('#matrixSupervisor').value=matrixSupervisor;$('#matrixSupervisor').disabled=level!=='store';$('#matrixSearch').value=matrixQuery}
function matrixRankClass(rank, bottomCutoff) {
  if (!Number.isFinite(rank) || rank < 1) return 'rank-neutral';
  // 颜色按“名次”而不是数组位置判断：并列第 1／2／3 的对象必须全部着绿；
  // 后三的边界取排序结果倒数第三行的实际名次，因此边界并列也会全部着红。
  const topN=typeof DATA==='undefined'?3:Number(DATA.overviewSettings?.topN||3);
  if (rank <= topN) return 'rank-top-three';
  if (Number.isFinite(bottomCutoff) && rank >= bottomCutoff) return 'rank-bottom-three';
  return 'rank-neutral';
}
function openObject(row) {
  if (!row || row.level === 'nationwide') return; // 全国行是汇总行，没有对象明细可下钻
  selected = row.id; rankMetric = 'score'; rankMode = 'all'; level = row.level;
  scopeRegion = matrixRegion; scopeSupervisor = matrixSupervisor; rankQuery = matrixQuery;
  $('#globalLevel').value = level; $('#rankMetric').value = 'score'; setView('ranking');
}
// 全国行在战区表格里的表现：**固定置顶一行**（2026-09-30 起平台不再有独立的「全国」层级）。
// 名次列固定写「不占名次」，全国名次列写「不进排名池」——它不是排名对象，也永远不进 25 战区排名池。
function nationwideMatrixRowHtml(row, visibleGroups, currentLevel) {
  const cells = visibleGroups.flatMap(g => g.metrics).map(m => `<td class="rank-neutral" title="${esc(m.name)}"><span class="matrix-cell-value">${formatMetric(valuesFor(row)[m.id], m)}</span></td>`).join('');
  const label = '数据层导入的「全国行」 · 置顶对照 · 不参与战区排名';
  return `<tr class="matrix-nationwide"><td class="sticky-name"><b>${esc(row.name || '全国')}</b><small>${esc(label)}${Number.isFinite(row.storeCount) ? ` · 覆盖 ${row.storeCount} 家门店` : ''}</small></td><td class="sticky-rank rank-neutral">—</td><td class="sticky-score rank-neutral">${row.total?.toFixed(1) ?? '—'}</td>${cells}</tr>`;
}
// 手册 §2.5：督导／门店层的页长选择器（默认 50，可选 50／100／200）。战区层不分页，因此不渲染它。
function matrixPageSizeSelectHtml() {
  return `<label class="pager-size">每页<select id="matrixPageSize" aria-label="每页条数">${MATRIX_PAGE_SIZES.map(n => `<option value="${n}"${n === matrixPageSize ? ' selected' : ''}>${n} 条</option>`).join('')}</select></label>`;
}
function renderMatrix() {
  // 旧的 nationwide 深链已不再有独立层级：统一按战区层渲染，全国行固定置顶。
  if (level === 'nationwide') level = 'region';
  matrixOptions();syncMetricSelectors(); renderOverviewFilterHelp(); renderOverviewRankings();
  const allLevelMetrics=metricsForLevel(level),scopeRows=matrixRows(),missingMetricIds=new Set(allLevelMetrics.filter(m=>!scopeRows.some(r=>Number.isFinite(valuesFor(r)[m.id]))).map(m=>m.id));
  const levelMetrics=showAllMissingMetrics?allLevelMetrics:allLevelMetrics.filter(m=>!missingMetricIds.has(m.id)),groups = [...new Set(levelMetrics.map(m => m.domain))];
  const missingToggle=$('#toggleMissingMetrics');if(missingToggle){missingToggle.hidden=missingMetricIds.size===0;missingToggle.textContent=showAllMissingMetrics?'隐藏待补数指标':`显示待补数指标${missingMetricIds.size?`（${missingMetricIds.size}）`:''}`;}
  $('#groupToggles').innerHTML = groups.map(g => `<button class="group-toggle ${collapsedGroups.has(g) ? 'collapsed' : ''}" data-matrix-group="${esc(g)}">${collapsedGroups.has(g) ? '展开' : '收起'} ${esc(g)}</button>`).join('');
  // 步骤17.1（层级差异化分页）＋手册 §2.5（全量指标明细专项）：战区层一次展示全国全部战区（含置顶全国行），
  // 不分页；督导层与门店层默认每页 50 条、可选 50／100／200 条 + 上一页 / 下一页，筛选后重新计算总数与页数。
  // 页长切换只重渲染本地已加载数据（见下方 #matrixPageSize 绑定），不重新请求整份目录数据。
  // 步骤17.2：层级 / 战区 / 督导 / 搜索 / 缺数开关的切换已在各自事件里重置页码；周期切换的选择器
  // 由 role-ui.js 绑定（本文件拿不到），这里用目录的周期标识变化兜底，保证任何切周期路径都回到第 1 页。
  const rows = matrixRows(), periodToken = `${DATA.periodType || ''}|${DATA.periodKey || ''}|${DATA.periodLabel || ''}`;
  // 只在「周期确实变化」时重置：首次渲染（matrixPeriodToken 还是空）不重置，
  // 否则会把调用方刚设置好的页码冲掉；同一周期重复渲染（翻页）也不能重置。
  if (matrixPeriodToken && periodToken !== matrixPeriodToken) matrixPage = 1;
  matrixPeriodToken = periodToken;
  // 页长只认手册 §2.5 的三档；被外部写成其他值（含旧口径 12）时回落默认 50，避免出现「每页 12」的旧行为。
  if (!MATRIX_PAGE_SIZES.includes(matrixPageSize)) matrixPageSize = MATRIX_PAGE_SIZES[0];
  const paged = level === 'supervisor' || level === 'store';
  const pages = paged ? Math.max(1, Math.ceil(rows.length / matrixPageSize)) : 1;
  matrixPage = paged ? Math.min(Math.max(1, matrixPage), pages) : 1;
  const shown = paged ? rows.slice((matrixPage - 1) * matrixPageSize, matrixPage * matrixPageSize) : rows;
  const visibleGroups = groups.map(g => ({ name: g, metrics: levelMetrics.filter(m => m.domain === g && !collapsedGroups.has(g)) })).filter(g => g.metrics.length);
  $('#matrixDataBadge').textContent = '';
  const matrixPeriodLabel = $('#matrixPeriodLabel');
  if (matrixPeriodLabel) matrixPeriodLabel.textContent = `数据所属周期：${DATA.periodLabel || '正在读取'}`;
  // 全国行取「按 25 战区排名池复算过综合分」的那一行（全国行没有自己的排名池，也不进战区排名池）。
  const nationwideRow = (DATA.nationwide || [])[0] ? ((nationalRows('nationwide') || [])[0] || null) : null;
  $('#matrixNotice').innerHTML = '<span><strong>全国统一算分：</strong>仅使用已标记“战区重点”且当前有数的指标等权计算；某项缺数时用其余有数重点指标继续计算，不按0分。</span><span><strong>时间说明：</strong>时间范围分周度和月度；标有“截止T-1状态数据”的指标使用周期截止日前最新一次全量数据，具体日期可在指标详情查看。</span><span>指标和全国排名按全国同层级位置着色：前三名绿色、后三名红色；不足6个对象重叠时绿色优先，缺数保持中性。</span>' + (nationwideRow ? '<span><strong>全国行：</strong>数值取自数据层导入的「全国行」，不由各战区数值二次合成。</span>' : '');
  if (DATA.hasData===false) { $('#matrixContent').innerHTML = `<div class="empty">${esc(DATA.dataNotice||'当前周期暂无真实数据')}<br>不会复制其他周期数据，也不会参与评分或推送。</div>`; return; }
  if (!rows.length) { $('#matrixContent').innerHTML = level === 'nationwide' ? '<div class="empty">当前周期没有导入「全国行」，所以没有全国汇总值可看；平台不会用各战区数值合成全国值。切回「战区」层看各战区情况。</div>' : '<div class="empty">当前筛选范围暂无对象</div>'; return; }
  const ranking = new Map(levelMetrics.map(m => {
    const ranked = rankedFor(m.id, level, { region: matrixRegion, supervisor: matrixSupervisor, query: matrixQuery });
    const bottomCutoff = ranked[Math.max(0, ranked.length - Number(DATA.overviewSettings?.bottomN||3))]?.rank;
    return [m.id, new Map(ranked.map(row => [row.id, { ...row, rankClass: matrixRankClass(row.rank, bottomCutoff) }]))];
  }));
  const groupHead = visibleGroups.map(g => `<th class="group-head" colspan="${g.metrics.length}">${esc(g.name)} · ${g.metrics.length}项</th>`).join('');
  const emphasis=new Set(DATA.overviewSettings?.emphasisMetricIds||['appointment','scanQueue','abnormal','conversion','taskComplete']);
  const matrixHost=$('#matrixContent');if(matrixHost){matrixHost.style.setProperty('--matrix-top-color',DATA.overviewSettings?.topColor||'#dcfce7');matrixHost.style.setProperty('--matrix-bottom-color',DATA.overviewSettings?.bottomColor||'#fde2e2');matrixHost.style.setProperty('--matrix-emphasis-color',DATA.overviewSettings?.emphasisColor||'#ffe6bf');matrixHost.style.setProperty('--matrix-header-color',DATA.overviewSettings?.headerColor||'#dceaf7');matrixHost.style.setProperty('--matrix-font-size',`${DATA.overviewSettings?.fontSize||14}px`);}
  const metricHead = visibleGroups.flatMap(g => g.metrics).map(m => `<th title="${esc(m.definition)}"><button class="metric-heading" data-open-metric="${esc(m.id)}">${esc(cleanMetricName(m.name))}${emphasis.has(m.id)?'<small class="metric-focus-tag">战区重点</small>':''}${metricBasisBadge(m)?`<small class="metric-basis-tag">${esc(metricBasisBadge(m))}</small>`:''}</button></th>`).join('');
  const nationalComposite = nationalRows(level);
  const body = (nationwideRow ? nationwideMatrixRowHtml(nationwideRow, visibleGroups, level) : '') + shown.map(r => `<tr><td class="sticky-name"><button class="object-link" data-object="${esc(r.id)}">${esc(r.name)}${r.simulated ? '<small>含演示值</small>' : ''}</button></td><td class="sticky-rank ${compositeRankTone(r, nationalComposite, true)}">${r.nationalRank ?? '—'}</td><td class="sticky-score ${compositeRankTone(r, rows)}">${r.total?.toFixed(1) ?? '—'}</td>${visibleGroups.flatMap(g => g.metrics).map(m => {
    const v = r.values[m.id], ranked = ranking.get(m.id).get(r.id);
    const rankText=DATA.overviewSettings?.showNationalRank!==false?`<small class="cell-ranks">${ranked ? `全国 ${ranked.nationalMetricRank}` : '未参与排名'}</small>`:'';
    return `<td class="${ranked?.rankClass || 'rank-neutral'}" title="${esc(m.name)}"><span class="matrix-cell-value">${formatMetric(v, m)}</span>${rankText}</td>`;
  }).join('')}</tr>`).join('');
  $('#matrixContent').innerHTML = `<div class="matrix-shell"><table class="matrix"><thead><tr><th class="sticky-name" rowspan="2">${LEVEL_NAMES[level] || '对象'}</th><th class="sticky-rank" rowspan="2">全国排名</th><th class="sticky-score" rowspan="2">综合分</th>${groupHead}</tr><tr>${metricHead}</tr></thead><tbody>${body}</tbody></table></div><div class="matrix-foot"><span>${paged ? `显示 ${shown.length}/${rows.length} 个对象 · 第 ${matrixPage}/${pages} 页` : `已展示全部 ${rows.length} 个对象（战区层不分页）`}</span><div class="pager">${paged ? `${matrixPageSizeSelectHtml()}<button id="prevPage" ${matrixPage === 1 ? 'disabled' : ''}>上一页</button><button id="nextPage" ${matrixPage === pages ? 'disabled' : ''}>下一页</button>` : ''}</div></div>`;
  $$('[data-matrix-group]').forEach(b => b.onclick = () => { const g = b.dataset.matrixGroup; collapsedGroups.has(g) ? collapsedGroups.delete(g) : collapsedGroups.add(g); renderMatrix(); });
  $$('#matrixContent [data-object]').forEach(b => b.onclick = () => { const row = rows.find(r => r.id === b.dataset.object); if (row) openObject(row); });
  $$('[data-open-metric]').forEach(b => b.onclick = () => { overviewMetric = b.dataset.openMetric; openOverviewRanking(); });
  const prevPage = $('#prevPage'), nextPage = $('#nextPage');
  if (prevPage) prevPage.onclick = () => { matrixPage--; renderMatrix(); };
  if (nextPage) nextPage.onclick = () => { matrixPage++; renderMatrix(); };
  // 手册 §2.5：切换页长只重渲染当前已加载的数据并回到第 1 页，不重新请求整份目录数据（不调 ensureCatalogLevel／fetch）。
  const pageSizeSelect = $('#matrixPageSize');
  if (pageSizeSelect) pageSizeSelect.onchange = e => { matrixPageSize = Number(e.target.value); matrixPage = 1; renderMatrix(); };
  syncMatrixHeadOffset();
}
// 步骤17.3：双层 thead 的第二层 top 必须等于第一层实际渲染高度，否则两层会重叠。
// matrix-shell 保持 overflow:visible（步骤17.4：不给它加内部纵向滚动），因此 sticky 相对浏览器页面滚动容器生效。
// jsdom 不做布局（高度恒为 0），此时保留 CSS 的兜底值，绝不写回 0。
function syncMatrixHeadOffset() {
  if (typeof window === 'undefined') return;
  const host = $('#matrixContent'), headRow = host && host.querySelector('.matrix thead tr');
  if (!host || !headRow) return;
  const height = (headRow.getBoundingClientRect && headRow.getBoundingClientRect().height) || headRow.offsetHeight || 0;
  if (height > 0) host.style.setProperty('--matrix-head-top2', `${Math.round(height)}px`);
  if (!window.__matrixHeadOffsetBound) {
    window.__matrixHeadOffsetBound = true;
    window.addEventListener('resize', syncMatrixHeadOffset);
  }
}
function renderOverview(){renderMatrix()}
function renderCrumbs(){const parts=[`<button class="crumb" data-clear="all">全部范围</button>`];if(scopeRegion)parts.push(`<button class="crumb" data-clear="region">战区：${esc(scopeRegion)} ×</button>`);if(scopeSupervisor)parts.push(`<button class="crumb" data-clear="supervisor">督导：${esc(scopeSupervisor)} ×</button>`);$('#crumbs').innerHTML=parts.join('');$$('.crumb').forEach(b=>b.onclick=()=>{rankQuery='';if(b.dataset.clear==='all'){scopeRegion='';scopeSupervisor='';}else if(b.dataset.clear==='region'){scopeRegion='';scopeSupervisor='';}else scopeSupervisor='';selected=null;renderRanking()})}
function syncRankScopeFilters(){
  const regionField=$('#rankRegionField'),supervisorField=$('#rankSupervisorField'),regionInput=$('#rankRegionFilter'),supervisorInput=$('#rankSupervisorFilter');
  if(!regionField||!supervisorField||!regionInput||!supervisorInput)return;
  regionField.hidden=level==='region';supervisorField.hidden=level!=='store';
  const source=rowsFor(level),regions=[...new Set(source.map(row=>row.region).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
  if(scopeRegion&&!regions.includes(scopeRegion)){scopeRegion='';scopeSupervisor='';}
  $('#rankRegionOptions').innerHTML=regions.map(name=>`<option value="${esc(name)}"></option>`).join('');
  const supervisors=[...new Set(source.filter(row=>!scopeRegion||row.region===scopeRegion).map(row=>row.supervisor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh'));
  if(scopeSupervisor&&!supervisors.includes(scopeSupervisor))scopeSupervisor='';
  $('#rankSupervisorOptions').innerHTML=supervisors.map(name=>`<option value="${esc(name)}"></option>`).join('');
  if(document.activeElement!==regionInput)regionInput.value=scopeRegion;
  if(document.activeElement!==supervisorInput)supervisorInput.value=scopeSupervisor;
}
function rowValue(r){return rankMetric==='score'?r.total:valuesFor(r)[rankMetric]}
function displayValue(r) { return rankMetric === 'score' ? (r.total?.toFixed(1) ?? '待补数') : formatMetric(r.values[rankMetric], byId[rankMetric]); }
function rankRow(r, max) {
  const val = rowValue(r), width = val == null ? 0 : (rankMetric === 'score' ? val : Math.max(3, val / max * 100));
  return `<div class="rank-row ${selected === r.id ? 'selected' : ''}" data-id="${esc(r.id)}"><div class="rank-no ${r.rank <= 3 ? 'top' : ''}">${r.rank}</div><div class="rank-name"><b>${esc(r.name)}</b><small>全国 ${r.nationalMetricRank}${r.simulated ? ' · 含演示值' : ''}</small></div><div class="rank-track"><i style="width:${Math.min(100, width)}%"></i></div><div class="rank-value">${displayValue(r)}</div><div class="rank-actions">${r.level === 'store' ? '' : `<button class="drill" data-drill="${esc(r.id)}">下钻 ›</button>`}</div></div>`;
}
function organizationFields(row) {
  // Supplied organization metadata wins; never count demonstration rows as real stores.
  const org = row.organization || {};
  const fallback = value => row.simulated ? '待维护' : value || '待维护';
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value.toLocaleString('zh-CN') + ' 家' : '待维护';
  const fields = [['所属战区', org.regionName || fallback(row.level === 'region' ? row.name : row.region)]];
  if (row.level !== 'region') fields.push(['所属督导', org.supervisorName || fallback(row.level === 'supervisor' ? row.name : row.supervisor)]);
  if (row.level === 'store') fields.push(['所属门店', org.storeName || fallback(row.name)]);
  fields.push(['战区门店数', count(org.regionStoreCount)]);
  if (row.level !== 'region') fields.push(['督导门店数', count(org.supervisorStoreCount)]);
  return fields;
}
function compositeRankTone(row, rows, national = false) {
  if (!Number.isFinite(row.total)) return 'rank-neutral';
  const valid = rows.filter(x => Number.isFinite(x.total));
  const ranks = valid.map(x => national ? x.nationalRank : x.rank).filter(Number.isFinite).sort((a,b)=>a-b);
  const bottomCutoff = ranks[Math.max(0, ranks.length - 3)];
  return matrixRankClass(national ? row.nationalRank : row.rank, bottomCutoff);
}
function closeRankDetail() {
  // Inline details have no modal to dismiss. Retain selection across navigation.
}
// 行的 sources 是稀疏的：只有与批次默认不同的项才在行内，其余从顶层 sourceDefaults 还原。
// 显式项原样返回（人工改数等本来就不带 cutoff），默认项还原成与旧版完全相同的字段。
function sourceOf(row, metricId) {
  const own = row?.sources?.[metricId];
  if (own) return own;
  const defaults = DATA.sourceDefaults;
  if (!defaults || !Number.isFinite(row?.values?.[metricId])) return null;
  return {kind: defaults.kind, at: defaults.at, temporary: defaults.temporary, cutoff: defaults.cutoffs?.[metricId]};
}
function renderDetail(r) {
  if (!r) { $('#rankDetailTitle').textContent = '对象详细信息'; $('#rankDetail').innerHTML = '<div class="empty">当前范围暂无对象，请调整筛选条件。</div>'; return; }
  const filters = { region: scopeRegion, supervisor: scopeSupervisor, query: rankQuery };
  const composites = rankedFor('score', level, filters), composite = composites.find(x => x.id === r.id);
  const scope = [scopeRegion || '全国', scopeSupervisor, rankQuery ? `搜索：${rankQuery}` : ''].filter(Boolean).join(' / ');
  $('#rankDetailTitle').textContent = `${r.name} · 详细信息`;
  $('#rankDetail').innerHTML = `<div class="detail-hero"><small>${{region:'战区',supervisor:'督导',store:'门店'}[r.level]} · ${r.simulated?'演示对象':'数据对象'} · 范围：${esc(scope)}</small><h3>${esc(r.name)}</h3><span class="detail-score-label">统一综合分</span><div class="score">${r.total?.toFixed(1)??'—'}</div><div class="detail-rank-pair"><div><span>范围</span><strong>${composite?.rank??'—'}</strong></div><div><span>全国</span><strong>${r.nationalRank??'—'}</strong></div></div><section class="detail-belong"><h4>基础信息</h4><div class="organization-fields">${organizationFields(r).map(([key,value])=>`<div><small>${esc(key)}</small><b>${esc(value)}</b></div>`).join('')}</div><p class="organization-note">组织归属与门店数以维护数据为准；未提供不推算、不以演示数替代。</p></section>${typeof canDo==='function'&&canDo('push.manual')?'<button class="push-object-btn admin-only" id="pushCurrentObject" type="button">推送该对象</button>':''}</div>${rankMetric!=='score'?`<div class="detail-focus"><small>当前所选指标：${esc(byId[rankMetric].name)}</small><b>${displayValue(r)}</b><span>范围 ${r.rank} / 全国 ${r.nationalMetricRank}</span></div>`:''}<div class="detail-metrics">${metricsForLevel(level).map(m=>{
    const v=r.values[m.id],ranked=rankedFor(m.id,level,filters).find(x=>x.id===r.id),source=sourceOf(r,m.id);
    return `<div class="detail-metric"><div><button class="metric-link" data-detail-metric="${esc(m.id)}">${esc(m.name)}${metricBasisBadge(m)?`<b class="metric-basis-tag">${esc(metricBasisBadge(m))}</b>`:''}</button><small>${source?({manual:'人工维护值',automatic_import:'自动导入值',import:'历史批量维护值'}[source.kind]||'历史维护值'):Number.isFinite(v)?(r.simulated?'演示值':'历史汇总'):'待补数'}${source?.cutoff?' · '+esc(source.cutoff):''}</small></div><span>${formatMetric(v,m)}<small>${ranked?`全国排名 ${ranked.nationalMetricRank}`:'未参与排名'}</small></span></div>`;
  }).join('')}</div>`;
  $$('[data-detail-metric]').forEach(b=>b.onclick=()=>{rankMetric=b.dataset.detailMetric;$('#rankMetric').value=rankMetric;renderRanking();});
}
function renderRanking() {
  // 「全国」不是排名对象：详细信息页只排名战区／督导／门店，从全国层进来先退回战区层。
  if (level === 'nationwide') level = 'region';
  $('#globalLevel').value=level;$$('#levelTabs button').forEach(b=>b.classList.toggle('active',b.dataset.level===level));syncMetricSelectors();
  syncRankScopeFilters();renderCrumbs();const rows=currentRows(),metricName=rankMetric==='score'?'统一综合分':byId[rankMetric].name;
  $('#rankTitle').textContent=`${LEVEL_NAMES[level]}${metricName}排名`;
  $('#rankCount').textContent=`共 ${rows.length} 个可排名对象`;$('#rankDataBadge').textContent=`${DATA.periodLabel} · ${DATA.dataset?.temporary?'Codex临时分 · 非正式评分':'全国同层级统一评分'}`;
  $('#rankNotice').innerHTML='<span><strong>筛选说明：</strong>督导默认展示全国全部督导，可筛选某个战区并在该战区内重新排名；门店默认展示全国全部门店，可按战区、督导筛选并在当前范围内重新排名。</span><span><strong>时间说明：</strong>标有“截止T-1状态数据”的指标取周期截止日前最新一次全量数据，具体日期在指标详情查看。</span>';
  if(!rows.length){$('#rankContent').innerHTML=rankQuery?'<div class="empty">没有找到与“'+esc(rankQuery)+'”匹配的对象，请调整关键词或清空搜索</div>':'<div class="empty">当前指标或范围暂无可排名数据</div>';selected=null;renderDetail(null);if(typeof syncViewUrl==='function')syncViewUrl();return;}
  if(!rows.some(r=>r.id===selected))selected=rows[0].id;
  const max=Math.max(...rows.map(rowValue).filter(Number.isFinite),1);
  $('#rankContent').innerHTML=`<div class="rank-list">${rows.map(r=>rankRow(r,max)).join('')}</div>`;
  renderDetail(rows.find(r=>r.id===selected));
  const choose=async(el,e)=>{
    const r=rows.find(x=>x.id===el.dataset.id);if(!r)return;
    selected=r.id;
    if(e.target.closest('[data-drill]')){rankQuery='';if(r.level==='region'){scopeRegion=r.name;scopeSupervisor='';level='supervisor';}else{scopeRegion=r.region;scopeSupervisor=r.name;level='store';}selected=null;$('#rankContent').innerHTML='<div class="empty">正在加载下一级数据…</div>';try{await ensureCatalogLevel(level);renderRanking();}catch(error){$('#rankContent').innerHTML=`<div class="empty">${esc(error.message)}</div>`;}}
    else{renderDetail(r);$$('.rank-row').forEach(x=>{const active=x.dataset.id===r.id;x.classList.toggle('selected',active);x.setAttribute('aria-selected',String(active));});}
  };
  $$('#rankContent [data-id]').forEach(el=>{el.tabIndex=0;el.setAttribute('role','option');el.setAttribute('aria-selected',String(el.dataset.id===selected));el.onclick=e=>choose(el,e);el.onkeydown=e=>{if(e.target===el&&['Enter',' '].includes(e.key)){e.preventDefault();choose(el,e);}};});
  $('#rankContent .rank-list').setAttribute('role','listbox');$('#rankContent .rank-list').setAttribute('aria-label','排名对象');
  if(rankRevealSelection){rankRevealSelection=false;queueMicrotask(()=>{const target=$$('#rankContent [data-id]').find(el=>el.dataset.id===selected);if(target){target.scrollIntoView({block:'center',behavior:'smooth'});target.focus({preventScroll:true});}});}
  if(typeof syncViewUrl==='function')syncViewUrl();
}

function aggregateMetric(id){const rows=summaryRows(),vals=rows.map(r=>valuesFor(r)[id]).filter(v=>typeof v==='number');return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:null}
function advice(m){if(m.state==='missing')return '先按缺失字段补齐明细底表，口径确认后再进入正式评分。';if(m.id==='oneClick')return '与扫码排队联动追踪：扫码排队提升，一键迎客下降。';if(m.state==='history')return '当前可展示历史汇总，下一步补分子分母以支持复算。';return '按战区→督导→门店下钻，优先处理后20%的对象。'}
function renderDiagnosis() {
  // 步骤15.5／15.9：战区长看**全量**指标；产品／业务指标负责人只看**本人负责**指标。
  // 可见范围由服务端 managementMatrix 给出（managementVisibleMetrics），这里只消费；
  // 越权数据仍由写接口逐次 403，前端过滤只是呈现层。
  const scoped = typeof managementVisibleMetrics === 'function' ? managementVisibleMetrics(DATA.metrics) : DATA.metrics;
  const domains = ['全部', ...new Set(scoped.map(m => m.domain))];
  $('#domainTabs').innerHTML = domains.map(d => `<button class="${domain === d ? 'active' : ''}" data-domain="${esc(d)}">${esc(d)}</button>`).join('');
  const rows = scoped.filter(m => domain === '全部' || m.domain === domain);
  const ownScope = typeof managementMetricScope === 'function' ? Boolean(managementMetricScope()) : false;
  $('#diagnosisScope').textContent = ownScope
    ? `${DATA.periodLabel} · 仅展示你负责的 ${scoped.length} 项指标 · 点击卡片查看详情`
    : `${DATA.periodLabel} · 仅展示指标定义、能否计算与数据源状态 · 点击卡片查看详情`;
  $('#metricGrid').innerHTML = rows.map(m => {
    // 置灰只弱化视觉，**不取消点击**——指标详情仍要能打开，避免把「看不清」变成「用不了」。
    // v3.5.71（执行手册 §2.4）：能否计算／数据源状态／有效覆盖取自**服务端统一判定**
    // （src/metric-availability.js 的 decorateMetricDiagnostics，随目录响应下发），
    // 前端只做中文呈现；灰态只由结构化状态决定，不靠文案里有没有「缺数」来推断。
    // 服务端字段缺失时按同一口径兜底，保证老缓存页面也不会显示错误的「可以计算」。
    const computable = m.computable === true;
    const sourceStatus = m.sourceStatus || (m.temporarilyUnavailable === true ? 'missing' : 'normal');
    const sourceReason = m.sourceReason || m.computeReason || '数据源缺失或异常';
    const unavailable = m.computable === false || m.temporarilyUnavailable === true || sourceStatus === 'missing';
    const statusClass = sourceStatus === 'normal' ? 'ok' : sourceStatus === 'error' ? 'error' : sourceStatus === 'pending' ? 'pending' : 'missing';
    return `<article class="metric-card metric-diagnosis-card${unavailable?' metric-card-unavailable':''} metric-detail-trigger" role="button" tabindex="0" data-metric-detail="${esc(m.id)}" aria-haspopup="dialog" aria-controls="metricDetailDialog" aria-label="查看指标详情：${esc(m.name)}"><header><h3>${m.index}. ${esc(m.name)}</h3><span class="metric-status-pill ${unavailable?'missing':'ok'}">${unavailable?'暂不可计算':'可以计算'}</span></header><div class="metric-tag-row"><span class="metric-tag domain">${esc(m.domain)}</span><span class="metric-tag priority">${esc((m.rectifyRoles||[]).length?`整改：${(m.rectifyRoles||[]).map(x=>({product:'产品',business:'业务',region:'战区'})[x]||x).join('／')}`:'仅展示')}</span><span class="metric-tag direction">${esc(m.direction)}</span></div><div class="metric-formula-box"><small>指标口径</small><b>${esc(m.definition||'待维护')}</b></div><div class="metric-card-bottom"><span class="metric-level-tag">展示层级 · ${esc(m.level||'待维护')}</span><span class="metric-source-status ${statusClass}">${sourceStatus==='normal'?'数据源正常':esc(sourceReason)}</span></div><span class="metric-detail-link">查看详情 →</span></article>`;
  }).join('');
  $$('[data-domain]').forEach(b => b.onclick = () => { domain = b.dataset.domain; renderDiagnosis(); });
}
let activeMetricDetailId = null;
function metricDetailFields(m) {
  return [['指标域', m.domain], ['指标名称', m.name], ['适用时间口径', (m.periodTypes||[]).map(x=>({week:'周度',month:'月度',snapshot:'最近一天'})[x]).join(' / ')||'不进入周期展示'], ['展示层级', m.level], ['整改任务角色', (m.rectifyRoles||[]).map(x=>({product:'产品负责人',business:'业务指标负责人',region:'战区长'})[x]||x).join('、')||'不生成整改任务'], ['方向', m.direction], ['主产品', m.product], ['单位', m.unit === '%' ? '百分比（%）' : '数值'], ['取数方式', m.acquisitionMode||'暂未配置'], ['启用状态', m.enabled === false ? '已停用' : '已启用'], ['指标ID', m.id]];
}
function renderMetricDetail(m) {
  $('#metricDetailTitle').textContent = `指标详情 · ${m.name}`;
  const section = (title, text) => `<section class="metric-detail-section"><h3>${esc(title)}</h3><p>${esc(text || '待维护')}</p></section>`;
  const definition=String(m.definition||m.formula||'').trim();
  const formula=String(m.formula||'').trim();
  const formulaSection=section('计算公式（文字说明）',formula||'待维护');
  $('#metricDetailBody').innerHTML = `${m.temporary?section('本批指标口径说明（不改变正式定义）',m.temporary.definition+'；截至'+m.temporary.cutoff+'；本批排名方向：'+m.temporary.direction):''}<dl class="metric-detail-grid">${metricDetailFields(m).map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value || '待维护')}</dd></div>`).join('')}</dl>${section('指标口径', definition)}${formulaSection}${section('数据来源表', m.sourceTables||m.dataSource||'暂未配置')}${section('现有数据证据', m.evidence)}${section('缺口与风险', m.risk)}<p class="metric-detail-note">展示层级与优先级为说明配置，本次不改变原评分范围及权重。修改口径或公式文字不会自动重算原始数值；实际数值请到“指标与数据维护”补录或修正。</p>`;
}
// 指标详情是「指标诊断」的一部分：凡是有诊断能力的会话（含战区长、产品／业务指标负责人）都能打开。
function canOpenMetricDetail() {
  if (pushSession.role === 'admin') return true;
  return typeof managementCapability === 'function' && managementCapability('diagnosis');
}
function openMetricDetail(id) {
  if (!canOpenMetricDetail() || !byId[id]) return;
  activeMetricDetailId = id; renderMetricDetail(byId[id]);
  const dialog = $('#metricDetailDialog');
  if (!dialog.open) dialog.showModal();
}
function refreshMetricDetail() {
  if (!$('#metricDetailDialog').open) return;
  if (!canOpenMetricDetail() || !byId[activeMetricDetailId]) { $('#metricDetailDialog').close(); return; }
  renderMetricDetail(byId[activeMetricDetailId]);
}
function initializeMetricDetails() {
$('#metricGrid').onclick = e => { const card = e.target.closest('[data-metric-detail]'); if (card) openMetricDetail(card.dataset.metricDetail); };
$('#metricGrid').onkeydown = e => { const card = e.target.closest('[data-metric-detail]'); if (card && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openMetricDetail(card.dataset.metricDetail); } };
$('#metricDetailClose').onclick = () => $('#metricDetailDialog').close();
$('#metricDetailDialog').addEventListener('click', e => { if (e.target === $('#metricDetailDialog')) $('#metricDetailDialog').close(); });
$('#metricDetailDialog').addEventListener('close', () => { activeMetricDetailId = null; });
$('#metricDetailMaintain').onclick = async () => {
  const id = activeMetricDetailId;
  $('#metricDetailDialog').close();
  // 只有真的能补录时才跳转到维护子 Tab（战区长看到的是诊断，不落到维护页）。
  if (typeof managementCapability === 'function' && !managementCapability('maintenance')) return;
  if (pushSession.role !== 'admin' && typeof managementCapability !== 'function') return;
  selectedMetricId = id; managementTab = 'maintenance'; await renderManagement();
};
}
$$('.nav button').forEach(b=>b.onclick=()=>{if(view!==b.dataset.view)setView(b.dataset.view)});
initializeMetricDetails();
$('#globalLevel').onchange=async e=>{level=e.target.value;rankQuery='';scopeRegion='';scopeSupervisor='';matrixRegion='';matrixSupervisor='';matrixPage=1;selected=null;$('#matrixContent').innerHTML='<div class="empty">正在加载对应层级数据…</div>';try{await ensureCatalogLevel(level);setView(view);}catch(error){$('#matrixContent').innerHTML=`<div class="empty">${esc(error.message)}</div>`;}};
$('#toggleMissingMetrics').onclick=()=>{showAllMissingMetrics=!showAllMissingMetrics;matrixPage=1;renderMatrix();};
$('#matrixRegion').onchange=e=>{matrixRegion=e.target.value;matrixSupervisor='';matrixPage=1;renderMatrix()};
$('#matrixSupervisor').onchange=e=>{matrixSupervisor=e.target.value;matrixPage=1;renderMatrix()};
function applyRankScopeInput(kind,value){
  const source=rowsFor(level),choices=kind==='region'?[...new Set(source.map(row=>row.region).filter(Boolean))]:[...new Set(source.filter(row=>!scopeRegion||row.region===scopeRegion).map(row=>row.supervisor).filter(Boolean))];
  const clean=String(value||'').trim(),match=choices.find(choice=>choice.toLocaleLowerCase('zh-CN')===clean.toLocaleLowerCase('zh-CN'));
  if(clean&&!match)return false;
  if(kind==='region'){scopeRegion=match||'';scopeSupervisor='';}else scopeSupervisor=match||'';
  rankQuery='';selected=null;renderRanking();return true;
}
$('#rankRegionFilter').onchange=e=>{if(!applyRankScopeInput('region',e.target.value)){e.target.setCustomValidity('请选择列表中的战区，或清空显示全部战区');e.target.reportValidity();}else e.target.setCustomValidity('');};
$('#rankRegionFilter').oninput=e=>{if(!e.target.value.trim()||applyRankScopeInput('region',e.target.value))e.target.setCustomValidity('');};
$('#rankRegionFilter').onkeydown=e=>{if(e.key==='Escape'){e.target.value='';e.target.setCustomValidity('');applyRankScopeInput('region','');}};
$('#rankSupervisorFilter').onchange=e=>{if(!applyRankScopeInput('supervisor',e.target.value)){e.target.setCustomValidity('请选择列表中的督导，或清空显示全部督导');e.target.reportValidity();}else e.target.setCustomValidity('');};
$('#rankSupervisorFilter').oninput=e=>{if(!e.target.value.trim()||applyRankScopeInput('supervisor',e.target.value))e.target.setCustomValidity('');};
$('#rankSupervisorFilter').onkeydown=e=>{if(e.key==='Escape'){e.target.value='';e.target.setCustomValidity('');applyRankScopeInput('supervisor','');}};
$('#matrixSearch').oninput=e=>{matrixQuery=e.target.value.trim();matrixPage=1;renderMatrix()};
$('#rankMetric').onchange=e=>{rankMetric=e.target.value;selected=null;renderRanking()};
$$('#levelTabs button').forEach(b=>b.onclick=async()=>{level=b.dataset.level;rankQuery='';scopeRegion='';scopeSupervisor='';selected=null;$('#rankContent').innerHTML='<div class="empty">正在加载对应层级数据…</div>';try{await ensureCatalogLevel(level);renderRanking();}catch(error){$('#rankContent').innerHTML=`<div class="empty">${esc(error.message)}</div>`;}});



const PUSH_STATUS={sending:'发送中',pending:'待反馈',confirmed:'已确认',objected:'有异议',rectified:'已整改',failed:'发送失败'};
let pushSession={role:'viewer',recipient:''};
let PUSH_DATA=DATA,pushCatalogSequence=0;
const pushCatalogCache=new Map();
function pushPeriodOptions(type){return Array.isArray(DATA.periods?.[type])?DATA.periods[type]:[]}
function pushCatalogRows(lvl=$('#pushLevel').value){const key={region:'regions',supervisor:'supervisors',store:'stores'}[lvl];return Array.isArray(PUSH_DATA?.[key])?PUSH_DATA[key]:[]}
function pushMetricsForLevel(targetLevel=$('#pushLevel').value){return (PUSH_DATA?.metrics||[]).filter(metric=>metric.enabled!==false&&metricSupportsLevel(metric,targetLevel))}
function pushMetricById(id){return (PUSH_DATA?.metrics||[]).find(m=>m.id===id)}
function syncPushPeriodSelectors(preferredType,preferredKey){
  const typeEl=$('#pushPeriodType'),keyEl=$('#pushPeriodKey');if(!typeEl||!keyEl)return;
  const available=['month','week'].filter(type=>pushPeriodOptions(type).length),type=available.includes(preferredType)?preferredType:available.includes(typeEl.value)?typeEl.value:available[0]||'month';
  typeEl.innerHTML=available.map(value=>`<option value="${value}">${value==='week'?'周度':'月度'}</option>`).join('')||'<option value="">暂无可用数据</option>';typeEl.value=type;
  const options=pushPeriodOptions(type),key=options.some(x=>x.periodKey===preferredKey)?preferredKey:options.some(x=>x.periodKey===keyEl.value)?keyEl.value:options[0]?.periodKey||'';
  keyEl.innerHTML=options.map(x=>`<option value="${esc(x.periodKey)}">${esc(x.periodLabel||x.periodKey)}</option>`).join('')||'<option value="">暂无可用数据</option>';keyEl.value=key;
}
async function loadPushCatalog({type=$('#pushPeriodType').value,key=$('#pushPeriodKey').value,level=$('#pushLevel').value}={}){
  if(!type)throw Error('当前没有可推送的真实数据周期');const cacheKey=`${type}|${key}|${level}`,sequence=++pushCatalogSequence;
  $('#pushMessage').textContent='正在读取所选周期数据…';let data=pushCatalogCache.get(cacheKey);
  if(!data&&DATA.periodType===type&&DATA.periodKey===key&&DATA.loadedLevels?.includes(level))data=DATA;
  if(!data){const query=new URLSearchParams({periodType:type,periodKey:key,levels:level});data=await api('/api/catalog?'+query);if(data.hasData===false)throw Error('所选周期暂无真实数据，不能推送');pushCatalogCache.set(cacheKey,data);}
  if(sequence!==pushCatalogSequence)return false;PUSH_DATA=data;syncPushPeriodSelectors(data.periodType,data.periodKey);$('#pushDatasetBadge').textContent=`${data.periodType==='week'?'周度':'月度'} · ${data.periodLabel}`;populatePushObjects();document.dispatchEvent(new Event('push-config-changed'));$('#pushMessage').textContent='已切换到 '+data.periodLabel;return true;
}
function futureDeadline(){const d=new Date(Date.now()+24*60*60*1000);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16)}
function pushRows(){const lvl=$('#pushLevel').value,map={region:'regions',supervisor:'supervisors',store:'stores'};return typeof regionPeople!=='undefined'&&regionPeople&&Array.isArray(regionPeople[map[lvl]])?regionPeople[map[lvl]]:[]}
function catalogRows(lvl=$('#pushLevel').value){if(typeof pushCatalogRows==='function')return pushCatalogRows(lvl);const rows=typeof rowsFor==='function'?rowsFor(lvl):null;return Array.isArray(rows)?rows:[]}
function pushObjectDefinitions(lvl=$('#pushLevel').value){const data=new Map(catalogRows(lvl).map(r=>[r.id,r]));return pushRows().map(p=>{const row=data.get(p.id);return row?{...p,...row,values:row.values||{},sources:row.sources||{}}:{...p,values:p.values||{},sources:{}}})}
// 对象下拉只认人员配置的最新真实对象目录；不得回退到当前周期的 DATA，避免旧周期或模拟对象重新出现。
function pushObjectOptions(lvl=$('#pushLevel').value){return pushObjectDefinitions(lvl)}
function pushPeoplePending(){return typeof regionPeopleLoading!=='undefined'&&regionPeopleLoading}
function populatePushObjects(selectedId=''){
  // 首屏时 loadCatalog 会先于 push-config-changed 调用本函数。此时主动起一次人员配置读取，
  // 否则会先闪一句「当前层级没有可推送对象，请先配置责任人」——那是误导，对象其实是有的。
  // 执行手册 2026-10-09 §F：这次预取必须**只发生在推送页**。本函数由任意一次目录加载触发
  // （loadCatalog → populatePushObjects），而 /api/workflow/config/people?kind=person 实测 371KB／3.3s；
  // 无脑预取会让「运营总览／全量与审批／使用监控」每次首屏都白等一次无关读取
  // （全量与审批实测由 2.3s 变成 4.2s）。推送页自己有 renderPush() 触发同一份读取，能力不损失。
  if(view==='push'&&typeof refreshRegionPeople==='function'&&typeof regionPeople!=='undefined'&&!regionPeople&&!pushPeoplePending()&&typeof canDo==='function'&&canDo('push.manual'))refreshRegionPeople();
  const rows=pushObjectOptions();$('#pushObject').innerHTML=rows.length?rows.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+(r.region?' · '+esc(r.region):'')+'</option>').join(''):'<option value="">'+(pushPeoplePending()?'正在读取人员配置的对象目录…':'当前层级没有可推送对象')+'</option>';if(selectedId&&rows.some(r=>r.id===selectedId))$('#pushObject').value=selectedId;renderPushMetricChecks()}
function selectedPushObject(){const rows=pushObjectOptions(),value=$('#pushObject').value;return rows.find(r=>r.id===value)||rows[0]||null}
function selectedPushDataRow(){const row=selectedPushObject();if(!row)return null;return catalogRows($('#pushLevel').value).find(r=>r.id===row.id)||null}
function selectedPushRow(){return selectedPushObject()}
function availablePushMetrics(lvl=$('#pushLevel').value,row=selectedPushObject()){const vals=row?valuesFor(row):{},metrics=typeof pushMetricsForLevel==='function'?pushMetricsForLevel(lvl):metricsForLevel(lvl);return metrics.filter(m=>Number.isFinite(vals[m.id]))}
// 指标列表重绘后必须重算按钮可用性：否则人员目录到达、指标从“无数据”变为“有数据”时，
// 预览/推送按钮会一直停留在禁用态，直到用户再碰一次表单。
function renderPushMetricChecks(){renderPushMetricChecklist();if(typeof syncPushButtons==='function')syncPushButtons()}
function renderPushMetricChecklist() {
  const host=$('#pushMetrics'); if (!host) return;
  const lvl=$('#pushLevel').value, row=selectedPushObject(), vals=row?valuesFor(row):{}, all=typeof pushMetricsForLevel==='function'?pushMetricsForLevel(lvl):metricsForLevel(lvl), checks=all.filter(m=>Number.isFinite(vals[m.id]));
  host.dataset.objectId=row?row.id:''; host.dataset.available=String(checks.length);
  if(!row){host.innerHTML='<p class="metric-check-empty">'+(pushPeoplePending()?'正在读取人员配置的对象目录…':'当前层级还没有可推送对象，请先在「数据与行动 › 规则与人员配置」中配置对应责任人。')+'</p>';return}
  // 临时停用指标（如采购入库标准率）在所有周期都显示「待补数」：仍保留在指标列表里可见，
  // 但不可勾选、不参与推送与计算；恢复服务端可用性配置后自动恢复可选，无需改前端。
  const pending=all.filter(m=>m.temporarilyUnavailable===true&&!Number.isFinite(vals[m.id]));
  if(!checks.length&&!pending.length){host.innerHTML='<p class="metric-check-empty">'+esc(row.name)+' 在当前周期没有可用指标数据，已隐藏全部指标；请先补数或更换对象，避免推送空卡片。</p>';return}
  const hiddenCount=all.length-checks.length-pending.length;
  host.innerHTML=checks.map(m=>'<label class="metric-check"><input type="checkbox" value="'+esc(m.id)+'" checked><span>'+esc(m.name)+(metricBasisBadge(m)?'<b class="metric-basis-tag">'+esc(metricBasisBadge(m))+'</b>':'')+'<small>'+formatMetric(vals[m.id], m)+'</small></span></label>').join('')
   +pending.map(m=>'<label class="metric-check metric-check-pending"><input type="checkbox" value="'+esc(m.id)+'" disabled><span>'+esc(m.name)+'<b class="metric-basis-tag">待补数</b><small>待补数 · 暂不可推送</small></span></label>').join('')
   +(hiddenCount>0?'<p class="metric-check-hint">另有 '+hiddenCount+' 项指标在该对象本周期没有数据，已隐藏且不可选。</p>':'')
   +(pending.length?'<p class="metric-check-hint">「待补数」指标全周期暂不可用：仍保留在 17 项目录与指标列表里，但不参与排名、综合分、前三后三与整改判断；恢复配置后自动可选。</p>':'');
}
function pushPayload() {
  const pushData=typeof PUSH_DATA!=='undefined'?PUSH_DATA:DATA,metricFor=id=>typeof pushMetricById==='function'?pushMetricById(id):byId[id];
  const type=$('#pushCardType').value,ranking=['ranking_bulletin','product_feedback','business_feedback'].includes(type),feedback=type==='feedback',person=$('#pushDestinationKind').value==='person';
  const row=ranking?null:selectedPushObject();if(!ranking&&!row)throw Error('请选择具体战区、督导或门店');const dataRow=ranking?null:selectedPushDataRow();
  const checked=type==='bulletin'?$$('#pushMetrics input:checked:not(:disabled)').map(x=>x.value):[],recipients=person?parseRecipientErps($('#pushRecipient').value):[];
  if(type==='bulletin'&&!checked.length)throw Error('请至少选择一个有数据的指标再推送');if(type==='bulletin'){const dataVals=valuesFor(dataRow||{}),missing=checked.filter(id=>!Number.isFinite(dataVals[id]));if(missing.length)throw Error('指标“'+missing.map(id=>metricFor(id)?.name||id).join('、')+'”在该对象本周期没有数据，不能推送空卡片')}  // 步骤 14.1（需求 8）：只有数据通报卡与排名通报卡支持群聊。其它卡型**根本不构造**群聊字段——
  // 群聊区只是被隐藏，如果照旧把 #pushGroup 的残留值带上，服务端会按能力矩阵直接拒收这次推送
  // （用户要的正是「不能只靠 CSS 隐藏后把残留值提交上去」）。这里同时清掉离线选择的残留值。
  const groupCapable=type==='bulletin'||type==='ranking_bulletin';
  const result={destinationKind:groupCapable?$('#pushDestinationKind').value:'person',groupConfigId:'',
   ...(groupCapable?{groupIds:typeof rankingGroupIds==='function'?rankingGroupIds():[]}:{}),groupNumber:'',cardType:type,recipient:recipients[0]||'',recipients,objectLevel:$('#pushLevel').value,objectId:row?.id||'',objectName:row?.name||'指标排名通报',period:pushData.periodLabel,periodType:pushData.periodType,periodKey:pushData.periodKey,catalogRevision:pushData.revision,notes:$('#pushNotes').value.trim(),metricSelection:'explicit',metrics:checked.map(id=>{const metric=metricFor(id);return {id,name:metric.name,value:formatMetric(valuesFor(dataRow||row||{})[id],metric)}})};
  if(feedback&&$('#pushDeadline').value)result.deadline=new Date($('#pushDeadline').value+':00+08:00').toISOString();
  // 指标整改卡（产品版／业务版）的接收人来自「负责人多选」，不是手填 ERP：逐人一张卡，各自只含本人关联指标。
  const withOwners=typeof addIndicatorOwners==='function'?addIndicatorOwners(result):result;
  const withRanking=typeof addRankingPayload==='function'?addRankingPayload(withOwners):withOwners;
  return typeof addRegionPayload==='function'?addRegionPayload(withRanking):withRanking;
}
async function openPushFor(row){if(!canDo('push.manual'))return;$('#pushLevel').value=row.level;setView('push');try{await ensureCatalogLevel(row.level)}catch(error){if($('#pushMessage'))$('#pushMessage').textContent=error.message}populatePushObjects(row.id)}
// 「预览卡片」只有一个渲染入口：workflow-ui.js 的 wfPreview() → nativeCardPreview(真实 cardData)。
// app.js 不再注册 #previewPush / #pushForm 的旧处理器（原来会渲染一张手写的模拟卡，与京ME实际卡片不一致）。
const pendingApiReads = new Map();
const completedApiReads = new Map();
let apiReadEpoch = 0;
function apiReadTtl(path) {
  if(path.startsWith('/api/catalog?'))return 120000;
  if(path.startsWith('/api/admin/catalog'))return 60000;
  if(path.startsWith('/api/workflow/config/people'))return 60000;
  if(path.startsWith('/api/workflow/batches?'))return 30000;
  if(path.startsWith('/api/workflow/workbench?'))return 30000;
  if(path.startsWith('/api/usage/summary?'))return 30000;
  if(path.startsWith('/api/rectify/'))return 30000;
  if(path.startsWith('/api/workflow/tracking/'))return 15000;
  if(path==='/api/workflow/automation')return 15000;
  if(path.startsWith('/api/workflow/automation/latest-data?'))return 30000;
  if(path.startsWith('/api/batches?'))return 30000;
  return 0;
}
function clearApiReads() { apiReadEpoch++; pendingApiReads.clear(); completedApiReads.clear(); }
function api(path, options = {}) {
  const method=(options.method || 'GET').toUpperCase();
  if(method!=='GET') {
    // 埋点只记录访问／点击，不会改变业务目录。若每次埋点都清空业务缓存，
    // 用户切换 Tab 时就会反复等待同一批数据重新从共享数据层读取。
    if(path==='/api/usage/events')return fetchApi(path,options);
    clearApiReads();
    return fetchApi(path,options).finally(clearApiReads);
  }
  if(options.signal || options.headers || Object.keys(options).some(k=>k!=='method'))return fetchApi(path,options);
  const ttl=apiReadTtl(path),cached=completedApiReads.get(path);
  if(ttl&&cached?.epoch===apiReadEpoch&&cached.expiresAt>Date.now())return Promise.resolve(structuredClone(cached.data));
  const key=apiReadEpoch+':'+path;
  if(!pendingApiReads.has(key)){
    const epoch=apiReadEpoch,pending=fetchApi(path,options).then(data=>{
      if(ttl&&epoch===apiReadEpoch)completedApiReads.set(path,{epoch,expiresAt:Date.now()+ttl,data:structuredClone(data)});
      return data;
    });
    pendingApiReads.set(key,pending);
    pending.finally(()=>{if(pendingApiReads.get(key)===pending)pendingApiReads.delete(key);}).catch(()=>{});
  }
  return pendingApiReads.get(key).then(data=>structuredClone(data));
}
async function fetchApi(path, options = {}) {
  // 服务端和数据客户端已经做了请求合并／退避；浏览器再三连重试只会把一次故障放大成三次。
  const method=(options.method||'GET').toUpperCase(),retries=method==='GET'?2:1;
  let lastError;
  for(let attempt=0;attempt<retries;attempt++){
    try{
      const response = await fetch(path, { ...options, headers: { 'content-type': 'application/json', 'x-requested-with': 'usage-dashboard', ...(options.headers || {}) } });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401 || (response.status === 403 && /解锁|管理权限/.test(data.error || ''))) lockLocalRole();
        const error=Object.assign(new Error(data.error || `请求失败（HTTP ${response.status}）`), { status: response.status }, data);
        if(method==='GET'&&(response.status===429||[502,503].includes(response.status)||/RATE_LIMITED/i.test(error.message)))throw error;
        throw Object.assign(error,{noRetry:true});
      }
      return data;
    }catch(error){
      lastError=error;
      if(error.noRetry||attempt===retries-1||options.signal){
        if(method==='GET'&&path.startsWith('/api/workflow/tracking/')&&/Failed to fetch|NetworkError|Load failed/i.test(String(error?.message||''))){
          throw Object.assign(new Error('环比数据网络连接暂时中断，请重试当前板块'),{cause:error});
        }
        throw error;
      }
      await new Promise(resolve=>setTimeout(resolve,120*(2**attempt)+Math.floor(Math.random()*60)));
    }
  }
  throw lastError;
}
function renderPushSummary(batches=[]){const counts={pending:0,completed:0,review:0,disputed:0};for(const b of batches){if(b.payload.workflowSchema===3){const p=b.businessProgress;if(!p||b.deliveryStatus!=='sent')continue;if(p.waitingRecipient)counts.pending++;if(p.completed)counts.completed++;if(p.review)counts.review++;if(p.disputed)counts.disputed++;}else{if(b.status==='pending')counts.pending++;if(['confirmed','rectified'].includes(b.status))counts.completed++;if(b.status==='objected')counts.disputed++;}}$('#pushSummary').innerHTML=[[batches.length,'最近推送数'],[counts.pending,'待接收人处理'],[counts.review,'待业务审阅'],[counts.disputed,'异议处理中'],[counts.completed,'处理已结束']].map(([n,t])=>`<div class="quality"><strong>${n}</strong><span>${t}</span></div>`).join('')}
let pushHistoryState={keyword:'',cardType:'',dateFrom:'',dateTo:'',offset:0,limit:20,total:0,sequence:0,cardTypes:[],loading:false},pushHistoryDebounce=null;
function renderPushHistory(batches=[]){renderPushSummary(batches);const page=Math.floor(pushHistoryState.offset/pushHistoryState.limit)+1,pages=Math.max(1,Math.ceil(pushHistoryState.total/pushHistoryState.limit));if(!batches.length){$('#pushHistory').innerHTML='<div class="empty">当前条件没有推送记录</div>';return}$('#pushHistory').innerHTML=`<p>共 ${pushHistoryState.total} 条历史命中 · 第 ${page}/${pages} 页。搜索由服务端对全部历史记录执行。</p>`+`<div class="table-wrap"><table class="history-table"><thead><tr><th>时间</th><th>对象</th><th>接收人</th><th>发送状态</th><th>处理进度</th><th>回执 / 操作</th></tr></thead><tbody>${batches.map(b=>{const f=b.payload.feedback||{},modern=b.payload.workflowSchema===3;return `<tr><td>${esc(new Date(b.createdAt).toLocaleString('zh-CN',{hour12:false}))}</td><td><b>${esc(b.payload.objectName||b.payload.systemName)}</b><br><small>${esc(b.payload.period)}</small></td><td>${esc(b.payload.recipient)}</td><td>${esc(modern?({sent:'已发送',sending:'发送中',uncertain:'发送结果待核对',failed:'发送失败'})[b.deliveryStatus]||'待核对':b.status==='failed'?'发送失败':b.status==='sending'?'发送中':'已发送')}</td><td>${esc(modern?b.businessProgress?.summary||'处理记录待核对':PUSH_STATUS[b.status]||b.status)}</td><td>${['bulletin','ranking_bulletin'].includes(b.payload.cardType)?'无需回执':modern&&canDo('workflow.view')?`<button type="button" class="ghost-btn" data-history-workflow="${esc(b.id)}">查看详情</button>`:esc(f.label||b.error||b.confirmedBy||'—')}</td></tr>`}).join('')}</tbody></table></div><div class="history-pager"><button type="button" class="ghost-btn" data-history-prev ${pushHistoryState.offset?'':'disabled'}>上一页</button><span>第 ${page}/${pages} 页</span><button type="button" class="ghost-btn" data-history-next ${pushHistoryState.offset+pushHistoryState.limit<pushHistoryState.total?'':'disabled'}>下一页</button></div>`}
async function loadPushHistory(){if(!canDo('push.records'))return;const sequence=++pushHistoryState.sequence,params=new URLSearchParams({limit:pushHistoryState.limit,offset:pushHistoryState.offset,keyword:pushHistoryState.keyword.trim(),cardType:pushHistoryState.cardType,dateFrom:pushHistoryState.dateFrom,dateTo:pushHistoryState.dateTo});pushHistoryState.loading=true;try{const data=await api('/api/batches?'+params);if(sequence!==pushHistoryState.sequence)return;pushHistoryState.offset=Number(data.offset)||0;pushHistoryState.total=data.total||0;pushHistoryState.cardTypes=data.cardTypes||pushHistoryState.cardTypes;const select=$('#pushHistoryCardType');if(select&&select.options.length===1){select.insertAdjacentHTML('beforeend',pushHistoryState.cardTypes.map(t=>`<option value="${esc(t.id)}">${esc(t.name)}</option>`).join(''));select.value=pushHistoryState.cardType;}renderPushHistory(data.batches);renderResultNotifications(data.batches)}catch(error){if(sequence!==pushHistoryState.sequence)return;$('#pushHistory').innerHTML=`<div class="empty">${esc(error.message)}</div>`}finally{if(sequence===pushHistoryState.sequence)pushHistoryState.loading=false;}}
function changePushHistoryPage(direction){if(pushHistoryState.loading)return;const next=Math.max(0,pushHistoryState.offset+direction*pushHistoryState.limit);if(next===pushHistoryState.offset||direction>0&&next>=pushHistoryState.total)return;pushHistoryState.offset=next;loadPushHistory();}
function renderPush() {
  if (!canDo('push.manual')&&!canDo('push.view')) return;
  if (typeof refreshRegionPeople === 'function' && typeof regionPeople !== 'undefined' && !regionPeople) refreshRegionPeople();
  syncPushPeriodSelectors(PUSH_DATA?.periodType,PUSH_DATA?.periodKey);
  if (!$('#pushObject').options.length) loadPushCatalog().catch(error=>$('#pushMessage').textContent=error.message);
  renderPushTabs();
}
$('#pushPeriodType').onchange=async e=>{syncPushPeriodSelectors(e.target.value,'');try{await loadPushCatalog({type:e.target.value,key:''})}catch(error){$('#pushMessage').textContent=error.message}};$('#pushPeriodKey').onchange=()=>loadPushCatalog().catch(error=>$('#pushMessage').textContent=error.message);$('#pushLevel').onchange=async()=>{const host=$('#pushMetrics');if(host)host.innerHTML='<p class="metric-check-empty">正在读取该层级的指标数据…</p>';try{await loadPushCatalog()}catch(error){$('#pushMessage').textContent=error.message}};$('#pushObject').onchange=renderPushMetricChecks;$('#refreshHistory').onclick=()=>loadPushHistory();const historyForm=$('#pushHistoryFilters');if(historyForm)historyForm.onsubmit=e=>{e.preventDefault();pushHistoryState.keyword=$('#pushHistoryKeyword').value.trim();pushHistoryState.cardType=$('#pushHistoryCardType').value;pushHistoryState.dateFrom=$('#pushHistoryDateFrom').value;pushHistoryState.dateTo=$('#pushHistoryDateTo').value;pushHistoryState.offset=0;loadPushHistory();};if($('#pushHistoryReset'))$('#pushHistoryReset').onclick=()=>{$('#pushHistoryKeyword').value='';$('#pushHistoryCardType').value='';$('#pushHistoryDateFrom').value='';$('#pushHistoryDateTo').value='';Object.assign(pushHistoryState,{keyword:'',cardType:'',dateFrom:'',dateTo:'',offset:0});loadPushHistory();};if($('#pushHistoryKeyword'))$('#pushHistoryKeyword').oninput=()=>{clearTimeout(pushHistoryDebounce);pushHistoryDebounce=setTimeout(()=>{pushHistoryState.keyword=$('#pushHistoryKeyword').value.trim();pushHistoryState.offset=0;loadPushHistory();},350);};document.addEventListener('click',e=>{if(e.target.closest('#pushHistory [data-history-prev]'))changePushHistoryPage(-1);else if(e.target.closest('#pushHistory [data-history-next]'))changePushHistoryPage(1);});
if($('#pushRulesHelp'))$('#pushRulesHelp').onclick=()=>$('#pushRulesDialog').showModal();
if($('#closePushRules'))$('#closePushRules').onclick=()=>$('#pushRulesDialog').close();
if($('#pushRulesDialog'))$('#pushRulesDialog').addEventListener('click',event=>{if(event.target===$('#pushRulesDialog'))$('#pushRulesDialog').close();});
$('#rankDetail').addEventListener('click',e=>{if(!e.target.closest('#pushCurrentObject'))return;const row=currentRows().find(r=>r.id===selected);if(row){closeRankDetail();openPushFor(row)}});
$('#pushDeadline').value='';

/* role-score-helpers */
function formatMetric(value, metric) {
  if (!Number.isFinite(value)) return '待补数';
  return metric?.unit === 'number' ? value.toLocaleString('zh-CN', { maximumFractionDigits: 4 }) : (value * 100).toFixed(1) + '%';
}
// 全国行的综合分：全国行没有自己的排名池（它不是一个排名对象，不进 25 战区排名池），
// 也不带官方综合分（数据层导入的全国行 importedScore 为 null），所以按**当前 25 个战区的排名池**
// 复算百分位：每个指标用全国值在战区分布里的百分位，再等权平均。缺数指标不计入分母，缺数不按 0。
// 战区行的综合分与名次完全不受影响（全国行不加入 pools）。
function nationwideScoredRows(){
  const configured=Array.isArray(DATA.overviewSettings?.emphasisMetricIds),selected=new Set(DATA.overviewSettings?.emphasisMetricIds||[]);
  const metrics = metricsForLevel('region').filter(metric=>!configured||selected.has(metric.id));
  const pool = UsageScoring.score(rowsFor('region'), metrics,{recalculate:true});
  const row = (DATA.nationwide || [])[0];
  if (!row) return [];
  const scores = {}; let included = 0;
  for (const metric of metrics) {
    const value = Number(valuesFor(row)[metric.id]);
    if (!Number.isFinite(value)) continue;
    const peers = pool.map(item => Number(valuesFor(item)[metric.id])).filter(Number.isFinite);
    if (!peers.length) continue;
    const below = peers.filter(v => v < value).length, equal = peers.filter(v => v === value).length;
    // 全国值与战区分布并列时取并列的平均百分位；严格落在分布之外时按边界处理（垫底 0、最高 100），不越界放大。
    let percentile = !equal ? (below === 0 ? 0 : 100) : peers.length === 1 ? 100 : ((below + (equal - 1) / 2) / (peers.length - 1)) * 100;
    if (String(metric.direction || '').includes('负向')) percentile = 100 - percentile;
    scores[metric.id] = Math.round(percentile * 1e8) / 1e8; included += 1;
  }
  const list = Object.values(scores);
  const total = list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length * 1e8) / 1e8 : null;
  return [{ ...row, scores, included, total, scoreTotal: metrics.length, rank: null, nationalRank: null }];
}
function nationalRows(l = level) {
  const key = `${DATA.revision}:${DATA.periodType}:${DATA.periodKey}:${l}`;
  const configured=Array.isArray(DATA.overviewSettings?.emphasisMetricIds),selected=new Set(DATA.overviewSettings?.emphasisMetricIds||[]);
  if (!nationalCache.has(key)) nationalCache.set(key, l === 'nationwide' ? nationwideScoredRows() : UsageScoring.score(rowsFor(l), metricsForLevel(l).filter(metric=>!configured||selected.has(metric.id)),{recalculate:true}));
  return nationalCache.get(key);
}
function rankedFor(metric, l = level, filters = {}) {
  const source = nationalRows(l), lower = metric !== 'score' && (byId[metric]?.temporary?.direction||byId[metric]?.direction||'').includes('负向');
  const value = r => metric === 'score' ? r.total : r.values[metric];
  const national = new Map(UsageScoring.rank(source, value, lower).map(r => [r.id, r.rank]));
  return UsageScoring.rank(UsageScoring.subset(source, filters), value, lower).map(r => ({ ...r, nationalMetricRank: national.get(r.id) }));
}

// real-data-integration-v1
