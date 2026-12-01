import "./styles/main.css";
import "./styles/portfolio-media.css";
import "./styles/portfolio-refinements.css";
import { observeGalleryMotion, renderGalleryMedia } from "./gallery-media";
import { getItems, type PortfolioItem, type Section } from "./data/content";
import {
  caseDetails,
  type CaseMedia,
  type CaseSection,
} from "./data/case-details";

type View = "home" | Section | "resume";

const state: { view: View; indexes: Record<Section, number> } = {
  view: "home",
  indexes: { projects: 0, operations: 0 },
};

const panels = Array.from(
  document.querySelectorAll<HTMLElement>("[data-panel]"),
);
const viewButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-view]"),
);
const projectViewport = document.querySelector<HTMLElement>(
  '[data-slide="projects"]',
);
const operationViewport = document.querySelector<HTMLElement>(
  '[data-slide="operations"]',
);
const controls = document.querySelector<HTMLElement>("[data-case-controls]");
const previous = document.querySelector<HTMLButtonElement>("[data-previous]");
const next = document.querySelector<HTMLButtonElement>("[data-next]");
const pageCount = document.querySelector<HTMLElement>("[data-page-count]");
const headerStatus = document.querySelector<HTMLElement>(
  "[data-header-status]",
);
const dialog = document.querySelector<HTMLDialogElement>("[data-case-dialog]");
const dialogContent = document.querySelector<HTMLElement>(
  "[data-dialog-content]",
);
const dialogClose = document.querySelector<HTMLButtonElement>(
  "[data-dialog-close]",
);
const galleryIndexes = new Map<string, number>();
let galleryTimer: number | undefined;
let galleryDrag:
  { gallery: HTMLElement; pointerId: number; startX: number } | undefined;
let suppressGalleryClick = false;
let galleryWheelLocked = false;
let galleryWheelTimer: number | undefined;
let videoObserver: IntersectionObserver | undefined;

function escapeHtml(value: string): string {
  return value.replace(/[&<>'"]/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    };
    return entities[character] ?? character;
  });
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

function renderStoryBody(entry: PortfolioItem["story"][number]): string {
  let body = escapeHtml(entry.overview ?? entry.body);
  entry.emphasis?.forEach(({ text, tone }) => {
    const safeText = escapeHtml(text);
    body = body.replaceAll(
      safeText,
      `<mark class="story-keyword is-${tone}">${safeText}</mark>`,
    );
  });
  return body;
}

function renderGallery(item: PortfolioItem): string {
  if (!item.gallery?.length) return "";
  const slides = item.gallery
    .map((image, index) => {
      const usesPortraitBackdrop =
        item.id === "weibo" &&
        /(?:campaign-poster|quiz-card|topic-page|topic-data|media-hotsearch)/.test(
          image.src,
        );
      return `
        <div class="gallery-slide${index === 0 ? " is-current" : ""}${usesPortraitBackdrop ? " has-portrait-backdrop" : ""}"${usesPortraitBackdrop ? ` style="--gallery-image: url('${escapeHtml(image.src)}')"` : ""} aria-label="${escapeHtml(image.caption)}" aria-hidden="${index !== 0}">
          ${renderGalleryMedia(image, "", index === 0)}
        </div>`;
    })
    .join("");
  const dots = item.gallery
    .map(
      (image, index) =>
        `<button class="gallery-dot${index === 0 ? " is-active" : ""}" type="button" data-gallery-dot="${index}" aria-current="${index === 0}" aria-label="查看第 ${index + 1} 张：${escapeHtml(image.caption)}"></button>`,
    )
    .join("");
  return `
    <div class="case-gallery" data-gallery="${escapeHtml(item.id)}" tabindex="0" aria-roledescription="轮播图" aria-label="${escapeHtml(item.title)}项目图片；使用鼠标滚轮、左右拖动或键盘方向键切换">
      <div class="gallery-viewport"><div class="gallery-track">${slides}</div></div>
      <div class="gallery-footer"><div class="gallery-dots">${dots}</div><strong class="gallery-caption" data-gallery-caption>${escapeHtml(item.gallery[0]!.caption)}</strong><span class="gallery-count" data-gallery-count>01 / ${twoDigits(item.gallery.length)}</span></div>
    </div>`;
}

function renderCaseMedia(media: string | CaseMedia): string {
  if (typeof media === "string") {
    return `<div class="case-media-placeholder"><span>素材位置</span><p>${escapeHtml(media)}</p></div>`;
  }
  if (media.type === "composition") {
    return `<figure class="case-composition">${renderGalleryMedia(media.gallery)}<figcaption><strong>${escapeHtml(media.title)}</strong><span>${escapeHtml(media.description)}</span></figcaption></figure>`;
  }
  if (media.type === "image") {
    return `
      <figure class="case-image">
        ${renderGalleryMedia({ src: media.src, alt: media.alt, caption: media.title, secondarySrc: media.secondarySrc })}
        <figcaption><strong>${escapeHtml(media.title)}</strong><span>${escapeHtml(media.description)}</span></figcaption>
      </figure>`;
  }
  return `
    <figure class="case-video">
      <video muted loop playsinline preload="metadata" poster="${escapeHtml(media.poster)}" tabindex="0" role="button" data-video-toggle aria-label="${escapeHtml(media.title)}；点击暂停或继续播放">
        <source src="${escapeHtml(media.src)}" type="video/mp4" />
      </video>
      <figcaption><strong>${escapeHtml(media.title)}</strong><span>${escapeHtml(media.description)}</span></figcaption>
    </figure>`;
}

function renderCase(
  item: PortfolioItem,
  index: number,
  section: Section,
): string {
  const usesExpandedStory = [
    "hisense",
    "aigc",
    "pocket-park",
    "photography",
    "weibo",
    "usage-platform",
  ].includes(item.id);
  const metrics = item.results
    .map(
      ({ value, label }) =>
        `<li><strong>${escapeHtml(value)}</strong><span>${escapeHtml(label)}</span></li>`,
    )
    .join("");
  const [title, subtitle] = item.title.split("｜");
  const highlights = item.story
    .slice(0, usesExpandedStory ? 4 : 3)
    .map(
      (entry) => `
        <li class="${/核心动作|真正做的事情/.test(entry.title) ? "is-core-action" : ""}">
          <strong>${escapeHtml(entry.title)}</strong>
          <span>${renderStoryBody(entry)}</span>
        </li>`,
    )
    .join("");

  return `
    <article class="experience-page case-${escapeHtml(item.id)}" style="--item-accent:${item.accent}">
      <div class="experience-copy">
        <div class="case-kicker"><span>CASE ${twoDigits(index + 1)}</span><p class="eyebrow">${escapeHtml(item.eyebrow)}</p></div>
        <h2>${escapeHtml(title!)}${subtitle ? `<span class="case-subtitle">${escapeHtml(subtitle)}</span>` : ""}</h2>
        <p class="slide-summary">${escapeHtml(item.summary)}</p>
        <div class="meta"><span>${escapeHtml(item.role)}</span><span>${escapeHtml(item.period)}</span></div>
        <ul class="metric-list result-metrics" aria-label="关键结果">${metrics}</ul>
        <ol class="slide-highlights${usesExpandedStory ? " is-expanded" : ""}">${highlights}</ol>
        <div class="case-actions">
          <button class="case-link" type="button" data-open-case="${escapeHtml(item.id)}">查看完整案例 <span aria-hidden="true">↗</span></button>
          ${item.externalUrl ? `<a class="external-case-link" href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer">线上 Demo <span aria-hidden="true">↗</span></a>` : ""}
        </div>
      </div>
      ${
        item.gallery?.length
          ? renderGallery(item)
          : `<div class="experience-visual" role="img" aria-label="${escapeHtml(item.visualLabel)}">
        <span class="visual-index">${twoDigits(index + 1)}</span>
        <div class="visual-orbit orbit-a"></div><div class="visual-orbit orbit-b"></div>
        <div class="visual-ticket"><span>${section === "projects" ? "PROJECT EVIDENCE" : "OPERATION EVIDENCE"}</span><p>${escapeHtml(item.visualLabel)}</p><small>素材到位后替换为真实截图</small></div>
      </div>`
      }
    </article>`;
}

function clearGalleryTimer(): void {
  if (galleryTimer !== undefined) window.clearTimeout(galleryTimer);
  galleryTimer = undefined;
}

function getActiveGalleryItem(): PortfolioItem | undefined {
  if (state.view !== "projects" && state.view !== "operations") return;
  return getItems(state.view)[state.indexes[state.view]];
}

function findPortfolioItemById(
  id: string | undefined,
): PortfolioItem | undefined {
  if (!id) return;
  return [...getItems("projects"), ...getItems("operations")].find(
    (entry) => entry.id === id,
  );
}

function updateGallery(item: PortfolioItem, nextIndex: number): void {
  if (!item.gallery?.length) return;
  const index = (nextIndex + item.gallery.length) % item.gallery.length;
  galleryIndexes.set(item.id, index);
  const gallery = document.querySelector<HTMLElement>(
    `[data-gallery="${item.id}"]`,
  );
  if (!gallery) return;
  gallery
    .querySelector<HTMLElement>(".gallery-track")
    ?.style.setProperty("transform", `translateX(-${index * 100}%)`);
  gallery
    .querySelectorAll<HTMLElement>(".gallery-slide")
    .forEach((slide, slideIndex) => {
      slide.classList.toggle("is-current", slideIndex === index);
      slide.setAttribute("aria-hidden", String(slideIndex !== index));
      const video = slide.querySelector<HTMLVideoElement>(
        "[data-gallery-video]",
      );
      if (video) {
        if (
          slideIndex === index &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          video.muted = true;
          void video.play().catch(() => undefined);
        } else video.pause();
      }
    });
  gallery
    .querySelectorAll<HTMLElement>(".gallery-dot")
    .forEach((dot, dotIndex) => {
      dot.classList.toggle("is-active", dotIndex === index);
      dot.setAttribute("aria-current", String(dotIndex === index));
    });
  const count = gallery.querySelector<HTMLElement>("[data-gallery-count]");
  if (count)
    count.textContent = `${twoDigits(index + 1)} / ${twoDigits(item.gallery.length)}`;
  const caption = gallery.querySelector<HTMLElement>("[data-gallery-caption]");
  if (caption) caption.textContent = item.gallery[index]!.caption;
}

function handleGalleryWheel(event: WheelEvent, item: PortfolioItem): void {
  event.preventDefault();
  event.stopPropagation();
  if (galleryWheelTimer !== undefined) window.clearTimeout(galleryWheelTimer);
  galleryWheelTimer = window.setTimeout(() => {
    galleryWheelLocked = false;
    galleryWheelTimer = undefined;
    scheduleGalleryAutoplay();
  }, 900);
  if (galleryWheelLocked) return;
  const delta =
    Math.abs(event.deltaY) >= Math.abs(event.deltaX)
      ? event.deltaY
      : event.deltaX;
  if (Math.abs(delta) < 2 || !item.gallery?.length) return;
  galleryWheelLocked = true;
  updateGallery(
    item,
    (galleryIndexes.get(item.id) ?? 0) + (delta > 0 ? 1 : -1),
  );
  clearGalleryTimer();
}

function scheduleGalleryAutoplay(): void {
  clearGalleryTimer();
  const item = getActiveGalleryItem();
  if (
    !item?.gallery?.length ||
    dialog?.open ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const gallery = document.querySelector<HTMLElement>(
    `[data-gallery="${item.id}"]`,
  );
  if (!gallery) return;
  galleryTimer = window.setTimeout(
    () => {
      updateGallery(item, (galleryIndexes.get(item.id) ?? 0) + 1);
      scheduleGalleryAutoplay();
    },
    item.gallery[galleryIndexes.get(item.id) ?? 0]?.videoSrc ? 10000 : 5000,
  );
}

function setupActiveGallery(): void {
  clearGalleryTimer();
  const item = getActiveGalleryItem();
  if (!item?.gallery?.length) return;
  updateGallery(item, galleryIndexes.get(item.id) ?? 0);
  scheduleGalleryAutoplay();
}

function renderSection(section: Section): void {
  const viewport = section === "projects" ? projectViewport : operationViewport;
  if (!viewport) return;
  const current = state.indexes[section];
  viewport.innerHTML = getItems(section)
    .map(
      (item, index) =>
        `<div class="case-frame${index === current ? " is-current" : ""}">${renderCase(item, index, section)}</div>`,
    )
    .join("");
  if (state.view === section) setupActiveGallery();
  observeGalleryMotion();
}

function updateChrome(): void {
  const isSection = state.view === "projects" || state.view === "operations";
  controls?.toggleAttribute("hidden", !isSection);

  if (isSection) {
    const section = state.view as Section;
    const items = getItems(section);
    const index = state.indexes[section];
    if (pageCount) {
      pageCount.textContent = `${twoDigits(index + 1)} / ${twoDigits(items.length)}`;
    }
    previous?.toggleAttribute("disabled", index === 0);
    next?.toggleAttribute("disabled", index === items.length - 1);
  }

  const labels: Record<View, string> = {
    home: "首页 · 01",
    projects: "项目经历",
    operations: "运营经历",
    resume: "简历 · 01",
  };
  if (headerStatus) headerStatus.textContent = labels[state.view];
}

function renderView(): void {
  document
    .querySelectorAll<HTMLVideoElement>("[data-gallery-video]")
    .forEach((video) => video.pause());
  panels.forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.panel === state.view);
  });
  viewButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.view === state.view);
    if (button.closest("[data-view-navigation]")) {
      if (button.dataset.view === state.view)
        button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  });
  if (state.view === "projects" || state.view === "operations") {
    renderSection(state.view);
  }
  updateChrome();
  setupActiveGallery();
}

function selectView(view: View): void {
  state.view = view;
  renderView();
  if (window.matchMedia("(max-width: 850px)").matches) {
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(`[data-panel="${view}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
}

function moveCase(direction: number): void {
  if (state.view !== "projects" && state.view !== "operations") return;
  const items = getItems(state.view);
  const current = state.indexes[state.view];
  state.indexes[state.view] = Math.max(
    0,
    Math.min(items.length - 1, current + direction),
  );
  renderSection(state.view);
  updateChrome();
  setupActiveGallery();
  const activePanel = document.querySelector<HTMLElement>(
    `[data-panel="${state.view}"]`,
  );
  if (activePanel) activePanel.scrollTop = 0;
}

function setupCaseVideos(): void {
  videoObserver?.disconnect();
  if (!dialog) return;
  const videos = Array.from(dialog.querySelectorAll<HTMLVideoElement>("video"));
  videos.forEach((video) => {
    const togglePlayback = () => {
      if (video.paused) void video.play().catch(() => undefined);
      else video.pause();
    };
    video.addEventListener("click", togglePlayback);
    video.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      togglePlayback();
    });
  });
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  videoObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target as HTMLVideoElement;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.55) {
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      });
    },
    { root: dialog, threshold: [0, 0.55] },
  );
  videos.forEach((video) => videoObserver?.observe(video));
}

function openCase(item: PortfolioItem): void {
  if (!dialog || !dialogContent) return;
  const detail = caseDetails[item.id];
  if (!detail) return;
  const renderSection = (entry: CaseSection) => `
    <article class="case-study-section" id="case-${escapeHtml(item.id)}-${escapeHtml(entry.id)}">
      <p class="case-study-label">${escapeHtml(entry.label)}</p>
      <h3>${escapeHtml(entry.title)}</h3>
      <p class="case-study-lead">${escapeHtml(entry.lead)}</p>
      ${entry.bullets ? `<ul>${entry.bullets.map((text) => `<li>${escapeHtml(text)}</li>`).join("")}</ul>` : ""}
      ${entry.flow ? `<div class="case-flow">${entry.flow.map((text, index) => `<span><small>${twoDigits(index + 1)}</small>${escapeHtml(text)}</span>`).join("")}</div>` : ""}
      ${entry.note ? `<aside class="case-note"><strong>表达边界</strong><p>${escapeHtml(entry.note)}</p></aside>` : ""}
      ${entry.media ? renderCaseMedia(entry.media) : ""}
    </article>`;
  const navigation = detail.sections
    .map(
      (entry) =>
        `<a href="#case-${escapeHtml(item.id)}-${escapeHtml(entry.id)}">${escapeHtml(entry.label)}</a>`,
    )
    .join("");
  const stories = detail.sections.map(renderSection).join("");
  dialogContent.innerHTML = `
    <div class="case-study case-study-${escapeHtml(item.id)}" style="--item-accent:${item.accent}">
    <header class="dialog-header">
      <p class="eyebrow">${escapeHtml(item.eyebrow)}</p>
      <h2 id="case-dialog-title">${escapeHtml(item.title)}</h2>
      <p>${escapeHtml(item.summary)}</p>
      <div class="case-facts"><span><small>我的角色</small>${escapeHtml(item.role)}</span><span><small>项目周期</small>${escapeHtml(item.period)}</span><span><small>当前状态</small>${escapeHtml(detail.status)}</span></div>
      <div class="case-evidence">${item.metrics.map((metric) => `<strong>${escapeHtml(metric)}</strong>`).join("")}</div>
      ${item.externalUrl ? `<a class="dialog-external-link" href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer">打开线上 Demo <span aria-hidden="true">↗</span></a>` : ""}
    </header>
    <div class="case-study-layout">
      <aside class="case-study-nav"><p>案例目录</p><nav>${navigation}</nav><div><small>案例要点</small><span>${escapeHtml(detail.evidence)}</span></div></aside>
      <section class="dialog-story"><div class="responsibility"><span>MY ROLE</span><p>${escapeHtml(detail.responsibility)}</p></div>${stories}</section>
    </div></div>`;
  clearGalleryTimer();
  dialog.setAttribute("aria-labelledby", "case-dialog-title");
  dialog.showModal();
  observeGalleryMotion();
  requestAnimationFrame(setupCaseVideos);
}

viewButtons.forEach((button) => {
  button.addEventListener("click", () =>
    selectView(button.dataset.view as View),
  );
});
previous?.addEventListener("click", () => moveCase(-1));
next?.addEventListener("click", () => moveCase(1));
dialogClose?.addEventListener("click", () => dialog?.close());
dialog?.addEventListener("close", () => {
  videoObserver?.disconnect();
  scheduleGalleryAutoplay();
  dialog
    .querySelectorAll<HTMLVideoElement>("video")
    .forEach((video) => video.pause());
});
dialog?.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});
document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const gallery = target.closest<HTMLElement>("[data-gallery]");
  if (gallery) {
    if (suppressGalleryClick) {
      suppressGalleryClick = false;
      return;
    }
    const item = findPortfolioItemById(gallery.dataset.gallery);
    if (item?.gallery?.length) {
      const dot = target.closest<HTMLButtonElement>("[data-gallery-dot]");
      if (dot) updateGallery(item, Number(dot.dataset.galleryDot));
      scheduleGalleryAutoplay();
      return;
    }
  }
  const button = target.closest<HTMLButtonElement>("[data-open-case]");
  if (!button) return;
  const item = [...getItems("projects"), ...getItems("operations")].find(
    (entry) => entry.id === button.dataset.openCase,
  );
  if (item) openCase(item);
});
window.addEventListener(
  "wheel",
  (event) => {
    if (dialog?.open || window.matchMedia("(max-width: 850px)").matches) return;
    const item = getActiveGalleryItem();
    if (!item?.gallery?.length) return;
    if (!(event.target as HTMLElement).closest(`[data-gallery="${item.id}"]`))
      return;
    handleGalleryWheel(event, item);
  },
  { passive: false, capture: true },
);
document.addEventListener("pointerdown", (event) => {
  const gallery = (event.target as HTMLElement).closest<HTMLElement>(
    "[data-gallery]",
  );
  if (!gallery || (event.target as HTMLElement).closest("[data-gallery-dot]"))
    return;
  galleryDrag = {
    gallery,
    pointerId: event.pointerId,
    startX: event.clientX,
  };
  gallery.setPointerCapture(event.pointerId);
  gallery.classList.add("is-dragging");
  clearGalleryTimer();
});
document.addEventListener("pointerup", (event) => {
  if (!galleryDrag || galleryDrag.pointerId !== event.pointerId) return;
  const { gallery, startX } = galleryDrag;
  const delta = event.clientX - startX;
  galleryDrag = undefined;
  gallery.classList.remove("is-dragging");
  if (gallery.hasPointerCapture(event.pointerId))
    gallery.releasePointerCapture(event.pointerId);
  if (Math.abs(delta) < 45) {
    scheduleGalleryAutoplay();
    return;
  }
  suppressGalleryClick = true;
  const item = findPortfolioItemById(gallery.dataset.gallery);
  if (!item) return;
  updateGallery(
    item,
    (galleryIndexes.get(item.id) ?? 0) + (delta < 0 ? 1 : -1),
  );
  scheduleGalleryAutoplay();
});
document.addEventListener("pointercancel", (event) => {
  if (!galleryDrag || galleryDrag.pointerId !== event.pointerId) return;
  galleryDrag.gallery.classList.remove("is-dragging");
  galleryDrag = undefined;
  scheduleGalleryAutoplay();
});
document.addEventListener("keydown", (event) => {
  if (dialog?.open) return;
  const item = getActiveGalleryItem();
  const focusedGallery = (
    document.activeElement as HTMLElement | null
  )?.closest<HTMLElement>("[data-gallery]");
  if (
    item?.gallery?.length &&
    focusedGallery?.dataset.gallery === item.id &&
    (event.key === "ArrowLeft" || event.key === "ArrowRight")
  ) {
    event.preventDefault();
    event.stopPropagation();
    updateGallery(
      item,
      (galleryIndexes.get(item.id) ?? 0) +
        (event.key === "ArrowRight" ? 1 : -1),
    );
    clearGalleryTimer();
    scheduleGalleryAutoplay();
    return;
  }
  if (event.key === "ArrowLeft") moveCase(-1);
  if (event.key === "ArrowRight") moveCase(1);
});

document.addEventListener("pointerover", (event) => {
  (event.target as HTMLElement)
    .closest<HTMLElement>("[data-gallery]")
    ?.focus({ preventScroll: true });
});

renderSection("projects");
renderSection("operations");
renderView();
