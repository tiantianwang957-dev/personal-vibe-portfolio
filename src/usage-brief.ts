import type { PortfolioItem } from "./data/content";
import { usageBrief } from "./data/showcase";
import { escapeHtml } from "./text-emphasis";

export function renderUsageBrief(item: PortfolioItem): string {
  return `<div class="usage-brief">
    <div class="usage-results" aria-label="关键结果">${item.results
      .slice(0, 2)
      .map(({ value, label }) => {
        const [before, after] = value.split(" → ");
        return `<div><span>${escapeHtml(label)}</span><p><span>${escapeHtml(before!)}</span><i aria-hidden="true">→</i><strong>${escapeHtml(after!)}</strong></p></div>`;
      })
      .join("")}</div>
    <p class="usage-question"><span>我解决的问题</span><strong>${usageBrief.problem}</strong></p>
    <div class="usage-scope" aria-label="产品范围">${usageBrief.scope.map(({ value, label }) => `<div><b>${value}</b><span>${label}</span></div>`).join("")}</div>
    <div class="usage-action-heading"><strong>我做的四件事</strong><span>从规则到落地</span></div>
    <ol class="usage-actions">${usageBrief.actions.map((action, index) => `<li><span>0${index + 1}</span><div><strong>${action.title}</strong><p>${action.detail}</p></div></li>`).join("")}</ol>
    <p class="usage-deliverable"><strong>完整交互 Demo</strong><span>可切换角色 · 可下钻 · 可追踪整改</span></p>
  </div>`;
}
