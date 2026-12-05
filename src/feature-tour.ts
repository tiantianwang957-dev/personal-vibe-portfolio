import type { FeatureTour } from "./data/showcase";
import { escapeHtml as esc } from "./text-emphasis";
import { renderImage, renderVideo } from "./image-markup";
import { activateMedia, visibleMediaReady } from "./media-loading";

export function renderFeatureTour(
  tour: FeatureTour,
  prefix = "",
  eager = false,
): string {
  return `<section class="feature-tour${tour.layout === "wide-flow" ? " feature-tour-wide" : ""}" data-feature-tour data-tour-index="0" aria-label="${esc(tour.title)}">
    <h3>${esc(tour.title)}</h3>
    <div class="feature-steps" aria-label="功能步骤">${tour.steps.map((step, i) => `<button type="button" data-tour-step="${i}" aria-pressed="${i === 0}"><span>0${i + 1}</span><strong>${esc(step.title)}</strong></button>`).join("")}</div>
    <div class="feature-screen">${tour.steps
      .map(
        (step, i) =>
          `<div class="feature-frame${i === 0 ? " is-current" : ""}${step.companionSrc ? " feature-pair" : ""}" data-tour-frame aria-hidden="${i !== 0}">${
            step.videoSrc
              ? renderVideo(step.videoSrc, step.src, `${step.title}操作演示`, {
                  prefix,
                  attributes: "data-tour-video",
                })
              : renderImage(step.src, `${step.title}：${step.detail}`, {
                  prefix,
                  deferred: true,
                })
          }${step.companionSrc ? renderImage(step.companionSrc, `${step.title}相关素材`, { prefix, deferred: true }) : ""}</div>`,
      )
      .join("")}</div>
    <div class="feature-notes">${tour.steps.map((step, i) => `<p data-tour-note${i ? " hidden" : ""}><strong>${esc(step.title)}</strong><span>${esc(step.detail)}</span></p>`).join("")}</div>
  </section>`;
}

/** One clock per visible tour. Manual selection gives the reader time to inspect. */
export function bindFeatureTour(root: HTMLElement) {
  const frames = [...root.querySelectorAll<HTMLElement>("[data-tour-frame]")];
  const buttons = [
    ...root.querySelectorAll<HTMLButtonElement>("[data-tour-step]"),
  ];
  const notes = [...root.querySelectorAll<HTMLElement>("[data-tour-note]")];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let index = Number(root.dataset.tourIndex ?? 0);
  let visible = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let manualUntil = 0;
  let destroyed = false;
  let hovering = false;
  let focused = false;
  const active = () =>
    !destroyed &&
    visible &&
    !document.hidden &&
    !reduced.matches &&
    !root.closest('[aria-hidden="true"], [inert]') &&
    (!document.querySelector("dialog[open]") || !!root.closest("dialog[open]"));
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const sync = () => {
    stop();
    if (visible && !root.closest('[aria-hidden="true"], [inert]'))
      activateMedia(frames[index]!);
    frames.forEach((frame, i) => {
      const video = frame.querySelector<HTMLVideoElement>("video");
      if (!video) return;
      if (active() && i === index) {
        video.muted = true;
        void video.play().catch(() => undefined);
      } else video.pause();
    });
    if (!active() || hovering || focused) return;
    const delay = Math.max(
      frames[index]?.querySelector("video") ? 8500 : 5500,
      manualUntil - Date.now(),
    );
    timer = setTimeout(() => {
      if (!visibleMediaReady(frames[index]!)) sync();
      else select((index + 1) % frames.length);
    }, delay);
  };
  const select = (next: number, manual = false) => {
    index = (next + frames.length) % frames.length;
    root.dataset.tourIndex = String(index);
    if (manual) manualUntil = Date.now() + 16000;
    frames.forEach((frame, i) => {
      frame.classList.toggle("is-current", i === index);
      frame.setAttribute("aria-hidden", String(i !== index));
    });
    buttons.forEach((button, i) =>
      button.setAttribute("aria-pressed", String(i === index)),
    );
    notes.forEach((note, i) => {
      note.hidden = i !== index;
    });
    sync();
  };
  const onClick = (event: Event) => {
    const button = (event.target as Element).closest<HTMLElement>(
      "[data-tour-step]",
    );
    if (!button) return;
    select(Number(button.dataset.tourStep), true);
  };
  const observer = new IntersectionObserver(
    (entries) => {
      visible = entries.some(
        (entry) => entry.isIntersecting && entry.intersectionRatio >= 0.45,
      );
      sync();
    },
    { threshold: [0, 0.45] },
  );
  observer.observe(root);
  root.addEventListener("click", onClick);
  const onEnter = () => {
    hovering = true;
    sync();
  };
  const onLeave = () => {
    hovering = false;
    sync();
  };
  const onFocus = () => {
    focused = true;
    sync();
  };
  const onBlur = (event: FocusEvent) => {
    focused =
      event.relatedTarget instanceof Node && root.contains(event.relatedTarget);
    sync();
  };
  root.addEventListener("pointerenter", onEnter);
  root.addEventListener("pointerleave", onLeave);
  root.addEventListener("focusin", onFocus);
  root.addEventListener("focusout", onBlur);
  document.addEventListener("visibilitychange", sync);
  root.addEventListener("mediaready", sync);
  reduced.addEventListener("change", sync);
  return {
    sync,
    select,
    destroy: () => {
      destroyed = true;
      stop();
      observer.disconnect();
      root.removeEventListener("click", onClick);
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("focusin", onFocus);
      root.removeEventListener("focusout", onBlur);
      document.removeEventListener("visibilitychange", sync);
      root.removeEventListener("mediaready", sync);
      reduced.removeEventListener("change", sync);
      frames.forEach((frame) =>
        frame.querySelector<HTMLVideoElement>("video")?.pause(),
      );
    },
  };
}

let disposeTours: (() => void) | undefined;
export function observeFeatureTours(): void {
  disposeTours?.();
  const tours = [
    ...document.querySelectorAll<HTMLElement>("[data-feature-tour]"),
  ].map(bindFeatureTour);
  const observer = new MutationObserver(() =>
    tours.forEach((tour) => tour.sync()),
  );
  observer.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["aria-hidden", "open", "inert"],
  });
  disposeTours = () => {
    observer.disconnect();
    tours.forEach((tour) => tour.destroy());
  };
}
