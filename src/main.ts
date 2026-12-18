import "./styles/main.css";
import { bindImageViewer } from "./image-viewer";
import "./styles/portfolio-media.css";
import "./styles/portfolio-refinements.css";
import "./styles/home-studio.css";
import "./styles/park-preview.css";
import "./styles/portfolio-motion.css";
import "./styles/portfolio-typography.css";
import "./styles/showcase.css";
import "./styles/personal-pages.css";
import "./styles/media-loading.css";
import "./styles/case-stage.css";
import "./styles/operations-evidence.css";
import "./styles/gallery-stage.css";
import "./styles/native-evidence.css";
import "./styles/mobile-operations.css";
import { renderVideo } from "./image-markup";
import {
  activateMedia,
  observeMedia,
  mediaIsVisible,
  visibleMediaReady,
  warmNextGallery,
  warmHome,
} from "./media-loading";
import { renderCaseBrief } from "./case-brief";
import { mountPhotographyPortfolio } from "./photography-portfolio";
import {
  animateArrival,
  bindNavigationIndicator,
  bindCaseDialog,
} from "./portfolio-interactions";
import { bindGalleryControls } from "./gallery-controls";
import { observeGalleryMotion, renderGalleryMedia } from "./gallery-media";
import { getItems, type PortfolioItem, type Section } from "./data/content";
import { escapeHtml, renderEmphasis, renderBullet } from "./text-emphasis";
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
const caseIndex = document.querySelector<HTMLElement>("[data-case-index]");
const navigationMotion = bindNavigationIndicator(
  document.querySelector<HTMLElement>("[data-view-navigation]")!,
);
const dialogMotion = dialog ? bindCaseDialog(dialog) : undefined;
const honorsDialog = document.querySelector<HTMLDialogElement>(
  "[data-honors-dialog]",
);
const honorsMotion = honorsDialog ? bindCaseDialog(honorsDialog) : undefined;
document.addEventListener("click", (event) => {
  const target = event.target as Element;
  if (target.closest("[data-open-honors]"))
    honorsMotion?.open(target.closest<HTMLElement>("button") ?? undefined);
  if (target === honorsDialog || target.closest("[data-close-honors]"))
    honorsMotion?.close();
});
let galleryTimer: number | undefined;
let galleryDrag:
  { gallery: HTMLElement; pointerId: number; startX: number } | undefined;
let suppressGalleryClick = false;
let lastGalleryInteraction = 0;
let videoObserver: IntersectionObserver | undefined;
const photographyPortfolio = mountPhotographyPortfolio({
  onOpen: () => {
    clearGalleryTimer();
  },
  onClose: () => {
    scheduleGalleryAutoplay();
    observeGalleryMotion();
  },
});

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

function renderGallery(item: PortfolioItem, eager: boolean): string {
  if (!item.gallery?.length) return "";
  const slides = item.gallery
    .map((image, index) => {
      const usesPortraitBackdrop =
        item.id === "weibo" &&
        /(?:campaign-poster|quiz-card|topic-page|topic-data|media-hotsearch)/.test(
          image.src,
        );
      return `
        <div class="gallery-slide${index === 0 ? " is-current" : ""}${usesPortraitBackdrop ? " has-portrait-backdrop" : ""}"${usesPortraitBackdrop ? ` style="--gallery-image: url('${escapeHtml(image.src)}')"` : ""} aria-label="${escapeHtml(image.caption)}" aria-hidden="${index !== 0}"${index !== 0 ? " inert" : ""}>
          ${renderGalleryMedia(image, "", eager && index === 0)}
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
      ${renderVideo(media.src, media.poster, `${media.title}；点击暂停或继续播放`, { attributes: 'tabindex="0" role="button" data-video-toggle' })}
      <figcaption><strong>${escapeHtml(media.title)}</strong><span>${escapeHtml(media.description)}</span></figcaption>
    </figure>`;
}

function renderCase(
  item: PortfolioItem,
  index: number,
  section: Section,
): string {
  const [title, subtitle] = item.title.split("｜");

  return `
    <article class="experience-page case-${escapeHtml(item.id)}" style="--item-accent:${item.accent}">
      <div class="experience-copy">
        <div class="case-kicker"><span>${section === "projects" ? "项目" : "运营"} ${twoDigits(index + 1)}</span></div>
        <h2>${escapeHtml(title!)}${subtitle ? `<span class="case-subtitle">${escapeHtml(subtitle)}</span>` : ""}</h2>
        <p class="slide-summary">${escapeHtml(item.summary)}</p>
        <div class="meta"><span>${escapeHtml(item.role)}</span><span>${escapeHtml(item.period)}</span></div>
        ${renderCaseBrief(item)}
        <div class="case-actions">
          <button class="case-link" type="button" data-open-case="${escapeHtml(item.id)}">查看完整案例 <span aria-hidden="true">↗</span></button>
          ${item.id === "photography" ? '<button class="photography-portfolio-link" type="button" data-open-photography>摄影作品集 <span aria-hidden="true">↗</span></button>' : ""}
          ${item.externalUrl ? `<a class="external-case-link" href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer">线上 Demo <span aria-hidden="true">↗</span></a>` : ""}
        </div>
      </div>
      ${
        item.gallery?.length
          ? renderGallery(item, index === state.indexes[section])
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
    ?.style.setProperty("--gallery-offset", `-${index * 100}%`);
  gallery
    .querySelectorAll<HTMLElement>(".gallery-slide")
    .forEach((slide, slideIndex) => {
      slide.classList.toggle("is-current", slideIndex === index);
      slide.setAttribute("aria-hidden", String(slideIndex !== index));
      slide.inert = slideIndex !== index;
      const video = slide.querySelector<HTMLVideoElement>(
        "[data-gallery-video]",
      );
      if (video) {
        if (
          slideIndex === index &&
          mediaIsVisible(slide) &&
          !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          video.muted = true;
          activateMedia(slide);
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
  observeMedia();
  warmNextGallery(gallery);
}

function scheduleGalleryAutoplay(): void {
  clearGalleryTimer();
  const item = getActiveGalleryItem();
  if (
    !item?.gallery?.length ||
    dialog?.open ||
    photographyPortfolio.isOpen() ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  const gallery = document.querySelector<HTMLElement>(
    `[data-gallery="${item.id}"]`,
  );
  if (!gallery) return;
  galleryTimer = window.setTimeout(
    () => {
      if (
        document.hidden ||
        document.querySelector("dialog[open]") ||
        !mediaIsVisible(gallery) ||
        !visibleMediaReady(
          gallery.querySelector(".gallery-slide.is-current")!,
        ) ||
        Date.now() - lastGalleryInteraction < 8000 ||
        gallery.matches(":hover") ||
        gallery.contains(document.activeElement)
      ) {
        scheduleGalleryAutoplay();
        return;
      }
      updateGallery(item, (galleryIndexes.get(item.id) ?? 0) + 1);
      scheduleGalleryAutoplay();
    },
    item.gallery[galleryIndexes.get(item.id) ?? 0]?.walkthrough ||
      gallery.querySelector(".is-current .business-chain")
      ? 36000
      : 10000,
  );
}

// Count the reading time after the current picture arrives, even on a slow link.
document.addEventListener("mediaready", (event) => {
  const item = getActiveGalleryItem();
  const target = event.target as Element;
  if (
    item &&
    target.closest(`[data-gallery="${item.id}"] .gallery-slide.is-current`)
  )
    scheduleGalleryAutoplay();
});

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
    if (caseIndex) {
      if (caseIndex.dataset.section !== section) {
        const names: Record<string, string> = {
          hisense: "海信 AI",
          aigc: "AIGC 文创",
          "usage-platform": "使用率平台",
          "pocket-park": "口袋公园",
          weibo: "微博运营",
          photography: "摄影运营",
        };
        caseIndex.innerHTML = items
          .map(
            (item, number) =>
              `<button type="button" data-jump-case="${item.id}" aria-label="切换至${escapeHtml(item.title)}"><span>${twoDigits(number + 1)}</span>${names[item.id]}</button>`,
          )
          .join("");
        caseIndex.dataset.section = section;
      }
      caseIndex
        .querySelectorAll<HTMLButtonElement>("button")
        .forEach((button, number) =>
          button.setAttribute("aria-current", String(number === index)),
        );
    }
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
    resume: document.body.dataset.edition === "life" ? "个人简介" : "简历",
  };
  if (headerStatus) headerStatus.textContent = labels[state.view];
  requestAnimationFrame(navigationMotion.sync);
}

function renderView(): void {
  document
    .querySelectorAll<HTMLVideoElement>("[data-gallery-video]")
    .forEach((video) => video.pause());
  panels.forEach((panel) => {
    panel.classList.toggle("is-active", panel.dataset.panel === state.view);
    panel.inert = panel.dataset.panel !== state.view;
    panel.setAttribute(
      "aria-hidden",
      String(panel.dataset.panel !== state.view),
    );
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
  observeMedia();
  if (state.view === "home") warmHome();
}

function selectView(view: View): void {
  const order: View[] = ["home", "projects", "operations", "resume"];
  const direction = Math.sign(order.indexOf(view) - order.indexOf(state.view));
  state.view = view;
  renderView();
  const panel = document.querySelector<HTMLElement>(`[data-panel="${view}"]`);
  if (panel) panel.scrollTop = 0;
  if (direction)
    animateArrival(document.querySelector(`[data-panel="${view}"]`), direction);
  if (window.matchMedia("(max-width: 850px)").matches) {
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
    });
  }
}

function moveCase(direction: number): void {
  if (state.view !== "projects" && state.view !== "operations") return;
  const items = getItems(state.view);
  const current = state.indexes[state.view];
  const target = Math.max(0, Math.min(items.length - 1, current + direction));
  if (target !== current) jumpToCase(items[target]!.id);
  const activePanel = document.querySelector<HTMLElement>(
    `[data-panel="${state.view}"]`,
  );
  if (activePanel) activePanel.scrollTop = 0;
}

function jumpToCase(id: string): void {
  const item = findPortfolioItemById(id);
  if (!item) return;
  const section = item.section;
  const index = getItems(section).findIndex((entry) => entry.id === id);
  const direction = Math.sign(index - state.indexes[section]) || 1;
  state.indexes[section] = index;
  if (state.view !== section) selectView(section);
  else {
    renderSection(section);
    updateChrome();
    setupActiveGallery();
  }
  const article = document.querySelector<HTMLElement>(`.case-${id}`);
  const desktop = window.matchMedia(
    "(min-width: 1100px) and (min-height: 600px)",
  ).matches;
  if (desktop) animateArrival(article, direction);
  else
    requestAnimationFrame(() => {
      const panel = article?.closest<HTMLElement>(".stage-panel");
      if (window.matchMedia("(min-width: 851px)").matches && panel)
        panel.scrollTop = 0;
      else article?.scrollIntoView({ behavior: "instant", block: "start" });
    });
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
          activateMedia(video);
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

function openCase(item: PortfolioItem, trigger?: HTMLElement): void {
  if (!dialog || !dialogContent) return;
  const detail = caseDetails[item.id];
  if (!detail) return;
  const emphasis = [
    ...item.story.flatMap((entry) => entry.emphasis ?? []),
    ...(detail.focus ?? []).map((text) => ({ text, tone: "forest" as const })),
    ...item.results.map(({ value }) => ({
      text: value,
      tone: "orange" as const,
    })),
  ];
  const renderSection = (entry: CaseSection) => `
    <article class="case-study-section" id="case-${escapeHtml(item.id)}-${escapeHtml(entry.id)}">
      <p class="case-study-label">${escapeHtml(entry.label)}</p>
      <h3>${escapeHtml(entry.title)}</h3>
      <p class="case-study-lead">${renderEmphasis(entry.lead, emphasis)}</p>
      ${entry.bullets ? `<ul>${entry.bullets.map((text) => `<li>${renderBullet(text, emphasis)}</li>`).join("")}</ul>` : ""}
      ${entry.flow ? `<div class="case-flow">${entry.flow.map((text, index) => `<span><small>${twoDigits(index + 1)}</small>${escapeHtml(text)}</span>`).join("")}</div>` : ""}
      ${entry.note ? `<aside class="case-note"><strong>表达边界</strong><p>${renderEmphasis(entry.note, emphasis)}</p></aside>` : ""}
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
      <h2 id="case-dialog-title">${escapeHtml(item.title)}</h2>
      <p>${escapeHtml(item.summary)}</p>
      <div class="case-facts"><span><small>我的角色</small>${escapeHtml(item.role)}</span><span><small>项目周期</small>${escapeHtml(item.period)}</span><span><small>当前状态</small>${escapeHtml(detail.status)}</span></div>
      <div class="case-evidence">${item.metrics.map((metric) => `<strong>${escapeHtml(metric)}</strong>`).join("")}</div>
      ${item.externalUrl ? `<a class="dialog-external-link" href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer">打开线上 Demo <span aria-hidden="true">↗</span></a>` : ""}
    </header>
    <div class="case-study-layout">
      <aside class="case-study-nav"><p>案例目录</p><nav>${navigation}</nav><div><small>案例要点</small><span>${renderEmphasis(detail.evidence, emphasis)}</span></div></aside>
      <section class="dialog-story"><div class="responsibility"><span>我负责的部分</span><p>${renderEmphasis(detail.responsibility, emphasis)}</p></div>${stories}</section>
    </div></div>`;
  clearGalleryTimer();
  dialog.setAttribute("aria-labelledby", "case-dialog-title");
  dialogMotion?.open(trigger);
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
dialogClose?.addEventListener("click", () => dialogMotion?.close());
dialog?.addEventListener("close", () => {
  videoObserver?.disconnect();
  scheduleGalleryAutoplay();
  dialog
    .querySelectorAll<HTMLVideoElement>("video")
    .forEach((video) => video.pause());
});
dialog?.addEventListener("click", (event) => {
  if (event.target === dialog) dialogMotion?.close();
});
document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const jump = target.closest<HTMLButtonElement>("[data-jump-case]");
  if (jump) {
    jumpToCase(jump.dataset.jumpCase!);
    return;
  }
  const gallery = target.closest<HTMLElement>("[data-gallery]");
  if (gallery) {
    if (suppressGalleryClick) {
      event.preventDefault();
      suppressGalleryClick = false;
      return;
    }
    const item = findPortfolioItemById(gallery.dataset.gallery);
    if (item?.gallery?.length) {
      state.indexes[item.section] = getItems(item.section).findIndex(
        (entry) => entry.id === item.id,
      );
      const dot = target.closest<HTMLButtonElement>("[data-gallery-dot]");
      if (
        target.closest(
          "[data-tour-step], [data-view-image], .business-chain button",
        )
      )
        lastGalleryInteraction = Date.now();
      if (dot) {
        lastGalleryInteraction = Date.now();
        updateGallery(item, Number(dot.dataset.galleryDot));
      }
      scheduleGalleryAutoplay();
      return;
    }
  }
  const button = target.closest<HTMLButtonElement>("[data-open-case]");
  if (!button) return;
  const item = [...getItems("projects"), ...getItems("operations")].find(
    (entry) => entry.id === button.dataset.openCase,
  );
  if (item) openCase(item, button);
});
function turnGallery(gallery: HTMLElement, direction: number) {
  const item = findPortfolioItemById(gallery.dataset.gallery);
  if (!item) return;
  updateGallery(item, (galleryIndexes.get(item.id) ?? 0) + direction);
}
document.addEventListener("chainboundary", (event) => {
  const gallery = (event.target as Element).closest<HTMLElement>(
    "[data-gallery]",
  );
  if (!gallery) return;
  turnGallery(gallery, (event as CustomEvent<number>).detail);
  lastGalleryInteraction = Date.now();
  scheduleGalleryAutoplay();
});

bindGalleryControls({
  disabled: () => Boolean(document.querySelector("dialog[open]")),
  fallback: () => {
    const item = getActiveGalleryItem();
    if (!item) return;
    const galleries = Array.from(
      document.querySelectorAll<HTMLElement>(
        `.stage-panel.is-active [data-gallery]`,
      ),
    );
    const visible = galleries
      .map((gallery) => {
        const bounds = gallery.getBoundingClientRect();
        const height = Math.max(
          0,
          Math.min(bounds.bottom, window.innerHeight) -
            Math.max(bounds.top, 80),
        );
        return { gallery, area: height * Math.max(0, bounds.width) };
      })
      .sort((a, b) => b.area - a.area);
    return visible[0]?.area
      ? visible[0].gallery
      : (document.querySelector<HTMLElement>(`[data-gallery="${item.id}"]`) ??
          undefined);
  },
  interact: (gallery) => {
    const item = findPortfolioItemById(gallery.dataset.gallery);
    if (item)
      state.indexes[item.section] = getItems(item.section).findIndex(
        (entry) => entry.id === item.id,
      );
    lastGalleryInteraction = Date.now();
    scheduleGalleryAutoplay();
  },
  navigate: turnGallery,
});
document.addEventListener("pointerdown", (event) => {
  const target = event.target as HTMLElement;
  const gallery = target.closest<HTMLElement>("[data-gallery]");
  if (!gallery || !event.isPrimary) return;
  suppressGalleryClick = false;
  const stage = target.closest(".lc-panels, .lc-tabs");
  if (stage || target.closest(".evidence-strip")) {
    // Let nested content handle its own gesture before moving the gallery.
    lastGalleryInteraction = Date.now();
    scheduleGalleryAutoplay();
  }
  if (stage) return;
  const strip = target.closest<HTMLElement>("[data-native-scroll]");
  if (strip && strip.scrollWidth > strip.clientWidth + 1) return;
  const tapTarget = target.closest(
    "[data-view-image], .lc-banner [data-expand]",
  );
  if (!tapTarget && target.closest("button, a")) return;
  galleryDrag = {
    gallery,
    pointerId: event.pointerId,
    startX: event.clientX,
  };
  // Let a button receive taps until movement becomes a gallery drag.
  if (!tapTarget) gallery.setPointerCapture(event.pointerId);
  gallery.classList.add("is-dragging");
  clearGalleryTimer();
});

document.addEventListener("pointermove", (event) => {
  if (!galleryDrag || galleryDrag.pointerId !== event.pointerId) return;
  const delta = Math.max(-56, Math.min(56, event.clientX - galleryDrag.startX));
  if (!galleryDrag.gallery.hasPointerCapture(event.pointerId)) {
    if (Math.abs(delta) < 10) return;
    galleryDrag.gallery.setPointerCapture(event.pointerId);
  }
  galleryDrag.gallery.style.setProperty("--drag-offset", `${delta}px`);
});
document.addEventListener("pointerup", (event) => {
  if (!galleryDrag || galleryDrag.pointerId !== event.pointerId) return;
  const { gallery, startX } = galleryDrag;
  const delta = event.clientX - startX;
  galleryDrag = undefined;
  gallery.classList.remove("is-dragging");
  gallery.style.removeProperty("--drag-offset");
  if (gallery.hasPointerCapture(event.pointerId))
    gallery.releasePointerCapture(event.pointerId);
  if (Math.abs(delta) < 45) {
    scheduleGalleryAutoplay();
    return;
  }
  suppressGalleryClick = true;
  lastGalleryInteraction = Date.now();
  turnGallery(gallery, delta < 0 ? 1 : -1);
  scheduleGalleryAutoplay();
});
document.addEventListener("pointercancel", (event) => {
  if (!galleryDrag || galleryDrag.pointerId !== event.pointerId) return;
  galleryDrag.gallery.classList.remove("is-dragging");
  galleryDrag.gallery.style.removeProperty("--drag-offset");
  galleryDrag = undefined;
  scheduleGalleryAutoplay();
});
bindImageViewer();
renderView();
