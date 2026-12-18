// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { renderEdition } from "./site-pages";
import { renderImage, renderVideo } from "./image-markup";
import { activateMedia, visibleMediaReady, canWarm } from "./media-loading";
import manifest from "./data/image-manifest.json";

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("responsive media on slow mobile connections", () => {
  it("ships real size variants and keeps the two mobile homepage pictures below 100 KB", () => {
    for (const image of Object.values(manifest)) {
      expect(image.width).toBeGreaterThan(0);
      expect(image.height).toBeGreaterThan(0);
      for (const variant of image.variants)
        expect(existsSync(resolve("public", variant.src))).toBe(true);
    }
    const award = manifest["./media/profile/award-moment.jpg"].variants[0]!;
    const life = manifest["./media/profile/life-moments.jpg"].variants[0]!;
    expect(award.bytes + life.bytes).toBeLessThan(100_000);
    for (const edition of ["career", "life"] as const) {
      const html = renderEdition(readFileSync("index.html", "utf8"), edition);
      const doc = new DOMParser().parseFromString(html, "text/html");
      const images =
        doc.querySelectorAll<HTMLImageElement>(".studio-board img");
      expect(images).toHaveLength(2);
      expect(images[0]!.src).toContain(
        edition === "career" ? "award-moment" : "life-moments",
      );
      expect(images[1]!.src).toContain(
        edition === "career" ? "life-moments" : "award-moment",
      );
      for (const image of images) {
        expect(image.getAttribute("srcset")).toContain("480w");
        expect(image.getAttribute("src")).not.toBeNull();
        expect(image.getAttribute("width")).not.toBeNull();
      }
    }
  });

  it("does not request hidden slides until the viewer selects them", () => {
    document.body.innerHTML = `<div id="gallery"><section>${renderImage("./media/hisense/five-modules.webp", "总览", { deferred: true })}</section><section aria-hidden="true" inert>${renderImage("./media/aigc/core-chain.webp", "链路", { deferred: true })}</section></div>`;
    const root = document.querySelector("#gallery")!;
    const images = root.querySelectorAll("img");
    expect(images[0]!.getAttribute("src")).toBeNull();
    activateMedia(root);
    expect(images[0]!.src).toContain("responsive/");
    expect(images[1]!.getAttribute("src")).toBeNull();
    images[1]!.parentElement!.removeAttribute("aria-hidden");
    images[1]!.parentElement!.removeAttribute("inert");
    activateMedia(root);
    expect(images[1]!.src).toContain("aigc-core-chain");
  });

  it("sizes contained portraits to their painted width before requesting a variant", () => {
    document.body.innerHTML = renderImage(
      "./media/photography/works-original.jpg",
      "笔记",
      { deferred: true },
    );
    const image = document.querySelector("img")!;
    image.setAttribute("width", "1080");
    image.setAttribute("height", "2160");
    image.style.objectFit = "contain";
    vi.spyOn(image, "getBoundingClientRect").mockReturnValue({
      width: 600,
      height: 360,
    } as DOMRect);
    activateMedia(image);
    expect(image.sizes).toBe("180px");
    expect(image.srcset).not.toBe("");
  });

  it("keeps a standalone poster when mobile video cannot autoplay", () => {
    document.body.innerHTML = renderVideo(
      "./media/hisense/prediagnosis.mp4",
      "./media/hisense/five-modules.webp",
      "智能预诊",
    );
    const wrapper = document.querySelector(".video-preview")!;
    activateMedia(wrapper);
    expect(wrapper.querySelector("img")!.getAttribute("src")).toContain(
      "responsive",
    );
    expect(wrapper.classList.contains("is-playing")).toBe(false);
    const video = wrapper.querySelector("video")!;
    // Even a poster that never completes must not block the video request.
    expect(video.getAttribute("src")).toBeTruthy();
    video.dispatchEvent(new Event("playing"));
    expect(wrapper.classList.contains("is-playing")).toBe(true);
    video.dispatchEvent(new Event("error"));
    expect(wrapper.classList.contains("is-playing")).toBe(false);
    expect(visibleMediaReady(wrapper)).toBe(false);
  });

  it("does not download 3x previews for high-density phone screens", () => {
    vi.stubGlobal("devicePixelRatio", 3);
    document.body.innerHTML = renderImage(
      "./media/photography/second-note.png",
      "数据",
      { deferred: true },
    );
    const image = document.querySelector("img")!;
    vi.spyOn(image, "getBoundingClientRect").mockReturnValue({
      width: 300,
      height: 200,
    } as DOMRect);
    activateMedia(image);
    expect(image.sizes).toBe("200px");
    vi.unstubAllGlobals();
  });

  it("uses the smaller video on phones while hidden steps stay unloaded", () => {
    vi.stubGlobal("innerWidth", 390);
    document.body.innerHTML = `<section>${renderVideo("./media/usage-platform/tour-overview.mp4", "./media/usage-platform/overview.png", "异常发现")}</section><section aria-hidden="true">${renderVideo("./media/usage-platform/tour-push.mp4", "./media/usage-platform/overview.png", "责任触达")}</section>`;
    activateMedia(document.body);
    const videos = document.querySelectorAll("video");
    expect(videos[0]!.src).toContain("800.mp4");
    expect(videos[1]!.getAttribute("src")).toBeNull();
    vi.unstubAllGlobals();
  });

  it("offers a retry for failed images and removes it after recovery", () => {
    document.body.innerHTML = `<figure>${renderImage("./media/hisense/five-modules.webp", "功能总览", { deferred: true })}</figure>`;
    const root = document.querySelector("figure")!;
    activateMedia(root);
    const image = root.querySelector("img")!;
    image.dispatchEvent(new Event("error"));
    expect(root.querySelector("button")?.textContent).toBe(
      "图片未加载，点此重试",
    );
    root.querySelector("button")!.click();
    expect(image.dataset.mediaState).toBe("loading");
    image.dispatchEvent(new Event("load"));
    expect(root.querySelector("button")).toBeNull();
    expect(image.dataset.mediaState).toBe("ready");
  });
});
describe("portfolio delivery without visual changes", () => {
  it.each(["career", "life"] as const)(
    "embeds exact mobile image files for %s and retains larger options",
    (edition) => {
      const html = renderEdition(
        readFileSync("index.html", "utf8"),
        edition,
        (path) =>
          "data:image/webp;base64," +
          readFileSync(resolve("public", path)).toString("base64"),
      );
      const doc = new DOMParser().parseFromString(html, "text/html");
      const photos =
        doc.querySelectorAll<HTMLImageElement>(".studio-board img");
      expect(photos.length).toBe(2);
      photos.forEach((img, i) => {
        const base = Object.values(manifest).find((item) =>
          item.variants.some((v) => v.src === img.getAttribute("src")),
        )!;
        const width = i === 0 ? 720 : 480;
        const file = base.variants.find((v) => v.width === width)!;
        const srcset = img.getAttribute("srcset")!;
        expect(
          srcset.startsWith(
            "data:image/webp;base64," +
              readFileSync(resolve("public", file.src)).toString("base64") +
              " " +
              width +
              "w",
          ),
        ).toBe(true);
        for (const larger of base.variants.filter((v) => v.width > width))
          expect(srcset).toContain(larger.src);
      });
    },
  );
  it("does not speculate on metered or very slow connections", () => {
    const old = Object.getOwnPropertyDescriptor(navigator, "connection");
    try {
      for (const connection of [
        { saveData: true },
        { effectiveType: "slow-2g" },
        { downlink: 0.5 },
      ]) {
        Object.defineProperty(navigator, "connection", {
          value: connection,
          configurable: true,
        });
        expect(canWarm()).toBe(false);
      }
    } finally {
      if (old) Object.defineProperty(navigator, "connection", old);
      else Reflect.deleteProperty(navigator, "connection");
    }
  });
  it("keeps the cover until a video frame is ready", () => {
    document.body.innerHTML = renderVideo("demo.mp4", "poster.jpg", "预览");
    const video = document.querySelector("video")!;
    let painted: () => void = () => {};
    Object.defineProperty(video, "requestVideoFrameCallback", {
      value: (callback: () => void) => {
        painted = callback;
      },
    });
    Object.defineProperty(video, "paused", { value: false });
    activateMedia(video);
    video.dispatchEvent(new Event("playing"));
    expect(video.parentElement!.classList.contains("is-playing")).toBe(false);
    painted();
    expect(video.parentElement!.classList.contains("is-playing")).toBe(true);
  });
  it("only waits for the visible screenshot of a mobile evidence strip", () => {
    document.body.innerHTML = "<div data-native-scroll><img><img></div>";
    const strip = document.querySelector<HTMLElement>("[data-native-scroll]")!;
    Object.defineProperties(strip, {
      clientWidth: { value: 280 },
      scrollWidth: { value: 572 },
    });
    const [first, second] = [...strip.querySelectorAll("img")];
    Object.defineProperties(first!, {
      complete: { value: true },
      naturalWidth: { value: 720 },
    });
    vi.spyOn(strip, "getBoundingClientRect").mockReturnValue({
      left: 30,
      right: 310,
    } as DOMRect);
    vi.spyOn(first!, "getBoundingClientRect").mockReturnValue({
      left: 30,
      right: 310,
    } as DOMRect);
    const next = vi
      .spyOn(second!, "getBoundingClientRect")
      .mockReturnValue({ left: 322, right: 602 } as DOMRect);
    expect(visibleMediaReady(strip)).toBe(true);
    next.mockReturnValue({ left: 100, right: 380 } as DOMRect);
    expect(visibleMediaReady(strip)).toBe(false);
  });
});
