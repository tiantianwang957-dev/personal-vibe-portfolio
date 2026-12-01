// One scoring implementation shared by browser and server-side tests.
(function (root) {
  const valid = Number.isFinite;
  const round = n => Math.round(n * 1e8) / 1e8;
  function rank(rows, value, lower = false) {
    const sorted = rows.filter(r => valid(value(r))).sort((a, b) => (lower ? 1 : -1) * (value(a) - value(b)) || String(a.id).localeCompare(String(b.id)));
    let last, place = 0;
    return sorted.map((row, i) => {
      const v = round(value(row)); if (v !== last) place = i + 1; last = v;
      return { ...row, rank: place };
    });
  }
  function score(rows, metrics, options = {}) {
    const result = rows.map(r => ({ ...r, scores: {}, included: 0, total: null }));
    for (const m of metrics.filter(m => m.enabled !== false)) {
      const sorted = result.filter(r => valid(r.values?.[m.id])).sort((a, b) => a.values[m.id] - b.values[m.id]);
      for (let i = 0; i < sorted.length;) {
        let end = i + 1;
        while (end < sorted.length && sorted[end].values[m.id] === sorted[i].values[m.id]) end++;
        // Ties get average percentile; a single observed object gets 100 in either direction.
        let s = sorted.length === 1 ? 100 : ((i + end - 1) / 2) / (sorted.length - 1) * 100;
        if (sorted.length > 1 && m.direction.includes('负向')) s = 100 - s;
        for (let j = i; j < end; j++) { sorted[j].scores[m.id] = round(s); sorted[j].included++; }
        i = end;
      }
    }
    result.forEach(r => { const values = Object.values(r.scores); r.total = values.length ? round(values.reduce((a, b) => a + b, 0) / values.length) : null; });
    // 运营总览传 recalculate=true，按当前“战区重点”实时重算；其它历史调用仍可读取导入分值。
    for(const r of result)if(!options.recalculate&&['codex-temporary-v1','codex-formal-v1'].includes(r.importedScore?.kind)){r.total=r.importedScore.value;r.included=r.importedScore.included;r.scoreTotal=r.importedScore.total;r.scoreLabel='统一综合分';}
    const national = new Map(rank(result, r => r.total).map(r => [r.id, r.rank]));
    return result.map(r => ({ ...r, nationalRank: national.get(r.id) ?? null }));
  }
  function subset(rows, filters = {}) {
    const q = String(filters.query || '').toLowerCase();
    return rows.filter(r => (!filters.region || r.region === filters.region) && (!filters.supervisor || r.supervisor === filters.supervisor) && (!q || `${r.name} ${r.region || ''} ${r.supervisor || ''}`.toLowerCase().includes(q)));
  }
  root.UsageScoring = { rank, score, subset };
})(globalThis);

// real-data-integration-v1
