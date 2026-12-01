// Overview ranking cards, integrated with nationwide scoring.
let overviewMetric='score';
function overviewRows(){return rankedFor(overviewMetric,level,{region:matrixRegion,supervisor:matrixSupervisor,query:matrixQuery})}

function overviewExtremes(rows) {
  return { top: rows.slice(0, 3), bottom: rows.slice(-3).reverse(), overlap: rows.length > 0 && rows.length < 6 };
}
function openOverviewRanking(row = null) {
  rankMetric = overviewMetric;
  rankMode = 'all';
  scopeRegion = matrixRegion;
  scopeSupervisor = matrixSupervisor;
  rankQuery = matrixQuery;
  selected = row?.id || null;
  rankRevealSelection = Boolean(row);
  $('#rankMetric').value = rankMetric;
  setView('ranking');
}
function renderOverviewRankings() {
  // 「全国」已并入战区层：全国行只作为战区的置顶对照行，不参与前三 / 后三，也不进 25 战区排名池。
  if (level === 'nationwide') level = 'region';
  const select = $('#overviewMetric');
  select.innerHTML = '<option value="score">统一综合分（等权）</option>' + metricsForLevel(level).map(m => `<option value="${esc(m.id)}">${m.index}. ${esc(m.name)}${metricBasisBadge(m)?`（${esc(metricBasisBadge(m))}）`:''}</option>`).join('');
  select.value = overviewMetric;
  select.onchange = e => { overviewMetric = e.target.value; renderOverviewRankings(); };
  $('#overviewFullRanking').onclick = () => openOverviewRanking();
  const rows = overviewRows(), name = LEVEL_NAMES[level];
  const metric = overviewMetric === 'score' ? null : byId[overviewMetric];
  const { top, bottom, overlap } = overviewExtremes(rows);
  $('#overviewScope').textContent = [name, matrixRegion || '全国', matrixSupervisor, matrixQuery ? `搜索：${matrixQuery}` : '', `${rows.length} 个可排名对象`].filter(Boolean).join(' · ');
  $('#overviewRankHint').textContent = [metric ? `${metric.name}：${(metric.temporary?.direction||metric.direction).includes('负向') ? '越低越好' : '越高越好'}` : '综合分仅按“战区重点”指标等权实时计算，单项缺数时使用其余有数重点指标', '范围名次随筛选变化；同值并列，缺数不按0处理', overlap ? '不足 6 个对象，前三与后三可能重叠；不足 3 个按实际展示' : '后三从末名向前展示'].join('；') + '。';
  if (!rows.length) {
    $('#overviewExtremes').innerHTML = `<div class="empty overview-rank-empty">${period === 'week' ? '周度数据尚未接入，暂不生成前三 / 后三' : '当前指标或筛选范围暂无可排名数据'}</div>`;
    return;
  }
  const card = (title, subtitle, list, type) => `<article class="overview-rank-card ${type}" aria-label="${title}"><header><div><span class="overview-eyebrow">${subtitle}</span><h3>${title}</h3></div><span class="overview-rank-unit">${metric ? '指标值' : DATA.dataset?.temporary?'临时综合分':'综合分'}</span></header><div>${list.map(r => `<button type="button" class="overview-rank-item" data-overview-object="${esc(r.id)}" aria-label="查看${esc(r.name)}排名详情"><span class="overview-rank-number">${String(r.rank).padStart(2, '0')}</span><span class="overview-rank-name"><b>${esc(r.name)}</b><small>${r.simulated ? '模拟数据' : r.importedScore?'真实对象 · 当前周期数据':'历史汇总'} · ${metric ? esc(metric.name) : '统一综合分（等权）'}</small></span><strong>${metric ? formatMetric(valuesFor(r)[overviewMetric],metric) : r.total.toFixed(1)}</strong><span class="overview-rank-arrow" aria-hidden="true">›</span></button>`).join('')}</div></article>`;
  $('#overviewExtremes').innerHTML = card('前三名', '领先表现 / TOP 3', top, 'overview-top') + card('后三名', '重点关注 / BOTTOM 3', bottom, 'overview-bottom');
  $$('#overviewExtremes [data-overview-object]').forEach(button => button.onclick = () => {
    const row = rows.find(r => r.id === button.dataset.overviewObject);
    if (row) openOverviewRanking(row);
  });
}
function renderOverviewFilterHelp() {
  if (level === 'nationwide') level = 'region';
  $('#matrixRegionField').hidden = level === 'region';
  $('#matrixSupervisorField').hidden = level !== 'store';
  $('#overviewFilterHint').textContent = level === 'region'
    ? '当前比较全部战区：表格首行固定展示数据层导入的「全国行」（全国汇总值 + 综合分，不占名次、不进 25 战区排名池，也不参与前三 / 后三）。总览筛选区切换为「督导」可按战区筛选；切换为「门店」可按战区和督导筛选。'
    : level === 'supervisor'
      ? '战区筛选：只看该战区下的督导。若要按某位督导查看门店，请将总览筛选区层级切换为「门店」。'
      : '战区筛选：只看该战区下的门店；督导筛选：只看该督导负责的门店。两个筛选会联动。';
  $('#matrixSearch').placeholder = `搜索${{ region: '战区', supervisor: '督导 / 战区', store: '门店 / 督导 / 战区' }[level]}`;
}

// real-data-integration-v1
