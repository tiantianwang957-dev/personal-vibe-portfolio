// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mountPhotographyPortfolio } from "./photography-portfolio";
import { getItem } from "./data/content";

describe("photography collection separated from operations", () => {
  let viewer: ReturnType<typeof mountPhotographyPortfolio>;
  let dialog: HTMLDialogElement;
  const onClose = vi.fn();
  beforeEach(() => {
    delete document.body.dataset.edition;
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    document.body.innerHTML =
      "<button data-open-photography>摄影作品集</button>";
    viewer = mountPhotographyPortfolio({ onClose });
    dialog = document.querySelector("dialog")!;
    dialog.showModal = () => {
      dialog.open = true;
    };
    dialog.close = () => {
      dialog.open = false;
      dialog.dispatchEvent(new Event("close"));
    };
    document
      .querySelector<HTMLButtonElement>("[data-open-photography]")!
      .click();
  });
  it("uses only the nickname in the life edition collection", () => {
    viewer.destroy();
    document.body.dataset.edition = "life";
    viewer = mountPhotographyPortfolio();
    const title = document.querySelector(".photography-header")!.textContent;
    expect(title).toContain("咸咸");
    expect(title).not.toContain("王湉甜");
  });
  afterEach(() => {
    viewer.destroy();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    document.body.innerHTML = "";
  });
  it("opens full originals in a separate dialog, outside the operations carousel", () => {
    expect(viewer.isOpen()).toBe(true);
    expect(dialog.querySelectorAll("img")).toHaveLength(2);
    expect(dialog.querySelector("img")?.getAttribute("data-src")).toContain(
      "photography-graduation-blue-",
    );
    expect(
      getItem("photography")!.gallery!.every(
        (media) => !/graduation|portraits|portrait-collection/.test(media.src),
      ),
    ).toBe(true);
  });
  it("keeps keyboard and category selection in sync without touching a background gallery", () => {
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    expect(dialog.querySelector('[aria-pressed="true"]')?.textContent).toBe(
      "四季人像",
    );
    expect(dialog.querySelector("img")?.getAttribute("data-src")).toContain(
      "photography-autumn-portraits-",
    );
    dialog.querySelector<HTMLButtonElement>('[data-photo-group="2"]')!.click();
    expect(dialog.querySelector("[data-photo-count]")?.textContent).toBe(
      "03 / 03",
    );
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    expect(dialog.querySelector("[data-photo-count]")?.textContent).toBe(
      "01 / 03",
    );
  });
  it("restores the page and releases images on close", () => {
    dialog.querySelector<HTMLButtonElement>("[data-photo-close]")!.click();
    expect(viewer.isOpen()).toBe(false);
    expect(document.documentElement.classList.contains("case-is-open")).toBe(
      false,
    );
    expect(dialog.querySelectorAll("img")).toHaveLength(0);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
