/* Server-derived product ranking snapshot; no browser-side sorting or permission decisions. */
function wfProductTable(m){
 const rows=[...(m.top||[]).map(r=>({...r,band:'🟢 前三'})),...(m.bottom||[]).map(r=>({...r,band:'🔴 后三'}))];
 return `<div class="native-table-wrap"><table class="native-rank-table"><thead><tr><th>分组</th><th>战区</th><th>数据</th><th>全国排名</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.band}</td><td>${esc(r.name)}</td><td>${Number.isFinite(r.value)?esc(r.value.toFixed(2)+(m.unit==='number'?'':m.unit||'%')):'缺数'}</td><td>${esc(r.rank)}/${esc(r.total)}</td></tr>`).join('')||'<tr><td colspan="4">暂无有效排名数据</td></tr>'}</tbody></table></div><p class="wf-rule">${m.total} 个战区有数 · ${m.missing} 个缺数${m.failedRegions?.length?' · 待分析：'+m.failedRegions.map(r=>esc(r.name)).join('、'):''}</p>`;
}
