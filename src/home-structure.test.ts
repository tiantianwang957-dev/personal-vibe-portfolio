import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderEdition } from "./site-pages";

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
    expect(script).toContain("bindCaseDialog");
    expect(
      readFileSync(
        new URL("./portfolio-interactions.ts", import.meta.url),
        "utf8",
      ),
    ).toContain("showModal()");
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

  it("autoplays visible case demos without requiring controls", () => {
    expect(script).toContain("data-video-toggle");
    expect(script).toContain("renderVideo(media.src, media.poster");
    expect(script).not.toContain("playsinline controls");
    expect(script).toContain("prefers-reduced-motion: reduce");
    expect(script).toContain("IntersectionObserver");
  });

  it("retains the personal introduction and photo area", () => {
    const life = renderEdition(home, "life");
    expect(life).toContain("王湉甜的个人主页");
    expect(life).toContain("三个小红书账号");
    expect(life).toContain('alt="王湉甜穿白色外套的两张生活照片"');
    expect(life).toContain('alt="王湉甜手持奖杯的获奖现场照片"');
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
