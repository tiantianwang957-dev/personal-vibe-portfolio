import type { PortfolioItem } from "./data/content";
import { escapeHtml } from "./text-emphasis";

export function renderCaseBrief(item: PortfolioItem): string {
  const brief = item.brief;
  const results = item.results.slice(0, brief.resultCount);
  const ownership = brief.ownership;
  return `<div class="case-brief">
    ${ownership ? `<p class="brief-ownership"><strong>${escapeHtml(ownership.value)}</strong><span>${escapeHtml(ownership.label)}</span><b>${escapeHtml(ownership.method)}</b></p>` : ""}
    <ul class="brief-results${results.length === 2 ? " has-two-results" : ""}" aria-label="关键结果">${results
      .map(({ value, label }) => {
        const [before, after] = value.split(" → ");
        const display = after
          ? `<span>${escapeHtml(before!)}</span><i aria-hidden="true">→</i><strong>${escapeHtml(after)}</strong>`
          : `<strong>${escapeHtml(value)}</strong>`;
        return `<li><span>${escapeHtml(label)}</span><p>${display}</p></li>`;
      })
      .join("")}</ul>
    <p class="brief-question"><span>${item.section === "operations" ? "我推进的目标" : "我解决的问题"}</span><strong>${escapeHtml(brief.problem)}</strong></p>
    ${brief.scope ? `<div class="brief-scope" aria-label="产品范围">${brief.scope.map(({ value, label }) => `<div><b>${escapeHtml(value)}</b><span>${escapeHtml(label)}</span></div>`).join("")}</div>` : ""}
    <div class="brief-action-heading"><strong>我的核心动作</strong><span>${escapeHtml(brief.process)}</span></div>
    <ol class="brief-actions">${brief.actions.map((action, index) => `<li><span aria-hidden="true">0${index + 1}</span><div><strong>${escapeHtml(action.title)}</strong><p>${escapeHtml(action.detail)}</p></div></li>`).join("")}</ol>
    <p class="brief-deliverable"><strong>${escapeHtml(brief.deliverable.title)}</strong><span>${escapeHtml(brief.deliverable.detail)}</span></p>
  </div>`;
}
