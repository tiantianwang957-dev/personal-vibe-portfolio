import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const home = readFileSync(
  resolve(import.meta.dirname, "../index.html"),
  "utf8",
);
const script = readFileSync(resolve(import.meta.dirname, "./main.ts"), "utf8");
const styles = readFileSync(
  resolve(import.meta.dirname, "./styles/main.css"),
  "utf8",
);

describe("presentation website structure", () => {
  it("provides the four confirmed primary views", () => {
    for (const view of ["home", "projects", "operations", "resume"]) {
      expect(home).toContain(`data-panel="${view}"`);
      expect(home).toContain(`data-view="${view}"`);
    }
  });

  it("keeps independent project and operation case surfaces", () => {
    expect(home).toContain('data-slide="projects"');
    expect(home).toContain('data-slide="operations"');
    expect(home).toContain("data-previous");
    expect(home).toContain("data-next");
    expect(home).toContain("data-page-count");
  });

  it("opens full cases in an in-page dialog", () => {
    expect(home).toContain("data-case-dialog");
    expect(home).toContain("data-dialog-content");
    expect(script).toContain("showModal()");
    expect(script).toContain("[data-open-case]");
    expect(script).toContain("case-study-nav");
    expect(script).toContain("caseDetails");
  });

  it("keeps gallery images non-clickable and supports touch swiping", () => {
    expect(home).not.toContain("data-media-dialog");
    expect(script).not.toContain("data-gallery-previous");
    expect(script).not.toContain("data-gallery-next");
    expect(script).toContain("setPointerCapture");
    expect(script).toContain("is-dragging");
    expect(script).toContain("data-gallery-dot");
    expect(script).toContain("data-gallery-caption");
    expect(script).not.toContain("滚轮 / 拖动 / ← →");
    expect(script).not.toContain("<span>${escapeHtml(image.caption)}</span>");
    expect(script).toContain("5000");
    expect(script).toContain("prefers-reduced-motion: reduce");
  });

  it("switches the gallery with the mouse wheel and arrow keys", () => {
    expect(script).toContain("handleGalleryWheel");
    expect(script).toContain('window.addEventListener(\n  "wheel"');
    expect(script).toContain("galleryWheelLocked");
    expect(script).toContain('closest(`[data-gallery="${item.id}"]`)');
    expect(script).toContain("findPortfolioItemById");
    expect(script).toContain('document.addEventListener("pointerover"');
    expect(script).toContain('event.key === "ArrowRight"');
    expect(script).toContain('draggable="false"');
    expect(script).toContain("capture: true");
    expect(script).not.toContain("data-gallery-open");
    expect(script).not.toContain("放大查看：");
    expect(script).toContain("scheduleGalleryAutoplay();");
    expect(script).toContain("focusedGallery?.dataset.gallery === item.id");
    expect(script).toContain('if (event.key === "ArrowLeft") moveCase(-1)');
    expect(script).toContain('if (event.key === "ArrowRight") moveCase(1)');
  });

  it("autoplays visible case demos without requiring controls", () => {
    expect(script).toContain("data-video-toggle aria-label=");
    expect(script).toContain('preload="metadata"');
    expect(script).not.toContain("playsinline controls");
    expect(script).toContain("prefers-reduced-motion: reduce");
    expect(script).toContain("IntersectionObserver");
  });

  it("retains the personal introduction and photo area", () => {
    expect(home).toContain("把复杂问题");
    expect(home).toContain('class="portrait-placeholder"');
  });

  it("does not use separate case pages as primary navigation", () => {
    expect(home).not.toMatch(/href="\.\/cases\//);
  });

  it("keeps case content reachable on short desktop screens", () => {
    expect(styles).toContain("@media (max-height: 760px)");
    expect(styles).toContain("overflow-y: auto");
  });

  it("keeps the presentation layout for narrow desktop windows", () => {
    expect(styles).toContain(
      "@media (min-width: 601px) and (max-width: 850px)",
    );
    expect(styles).toContain("@media (max-width: 600px)");
  });
});
