import "./styles/main.css";
import { bindImageViewer } from "./image-viewer";
import "./styles/portfolio-media.css";
import "./styles/portfolio-refinements.css";
import "./styles/park-preview.css";
import "./styles/portfolio-motion.css";
import "./styles/portfolio-typography.css";
import "./styles/showcase.css";
import "./styles/media-loading.css";
import "./styles/operations-evidence.css";
import "./styles/native-evidence.css";
import "./styles/mobile-operations.css";
import { mountPhotographyPortfolio } from "./photography-portfolio";
import { getItem } from "./data/content";
import { observeGalleryMotion, renderGalleryMedia } from "./gallery-media";
import { renderEmphasis } from "./text-emphasis";

bindImageViewer();
const root = document.querySelector<HTMLElement>("[data-case-id]");
const item = root?.dataset.caseId ? getItem(root.dataset.caseId) : undefined;

if (!root || !item) {
  document.body.innerHTML = `<main class="not-found"><h1>案例暂未找到</h1><a href="../index.html">返回作品集首页</a></main>`;
} else {
  const lifeEdition =
    location.pathname.startsWith("/life/") ||
    new URLSearchParams(location.search).get("edition") === "life";
  const ownerName = lifeEdition ? "咸咸" : "王湉甜";
  document.title = `${item.title}｜${ownerName}作品集`;
  root.style.setProperty("--item-accent", item.accent);
  const visualMarkup = item.gallery?.length
    ? `<div class="case-visual-gallery">
        ${item.gallery
          .map(
            (media) => `
              <figure>
                ${renderGalleryMedia(media, ".")}
                <figcaption>${media.caption}</figcaption>
              </figure>`,
          )
          .join("")}
      </div>`
    : `<div><span>MEDIA PLACEHOLDER</span><strong>${item.visualLabel}</strong><p>后续可直接替换为照片、截图、GIF 或视频，不改变页面结构。</p></div>`;
  root.innerHTML = `
    <header class="case-hero">
      <a class="back-link" href="../index.html">← 返回作品集</a>
      <h1>${item.title}</h1>
      ${item.id === "photography" ? '<button class="photography-portfolio-link" type="button" data-open-photography>摄影作品集 ↗</button>' : ""}
      <p class="case-lead">${item.summary}</p>
      <div class="meta"><span>${item.role}</span><span>${item.period}</span></div>
      <ul class="metric-list result-metrics" aria-label="关键结果">${item.results.map(({ value, label }) => `<li><strong>${value}</strong><span>${label}</span></li>`).join("")}</ul>
    </header>
    <section class="case-visual" aria-label="${item.title}案例素材">
      ${visualMarkup}
    </section>
    <section class="story-grid">
      ${item.story.map((entry, index) => `<article><span>0${index + 1}</span><h2>${entry.title}</h2><p>${renderEmphasis(entry.body, entry.emphasis)}</p></article>`).join("")}
    </section>
    <aside class="next-step"><p>${item.gallery?.length ? "以上素材来自项目成果与路演材料。" : "这份案例仍在持续补充真实素材。"}</p><a href="../index.html#work">查看其他项目 →</a></aside>`;
  observeGalleryMotion();
  if (item.id === "photography")
    mountPhotographyPortfolio({ prefix: ".", ownerName });
}
