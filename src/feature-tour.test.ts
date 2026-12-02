// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindFeatureTour, renderFeatureTour } from "./feature-tour";
import { usageTour } from "./data/showcase";

describe("visible feature walkthrough lifecycle", () => {
  let root: HTMLElement;
  let controller: ReturnType<typeof bindFeatureTour>;
  let intersect: (entries: unknown[]) => void;
  let reduced: {
    matches: boolean;
    addEventListener: ReturnType<typeof vi.fn>;
    removeEventListener: ReturnType<typeof vi.fn>;
  };
  beforeEach(() => {
    vi.useFakeTimers();
    reduced = {
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("matchMedia", () => reduced);
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof intersect) {
          intersect = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    document.body.innerHTML = renderFeatureTour(usageTour);
    root = document.querySelector("[data-feature-tour]")!;
    for (const image of root.querySelectorAll("img")) {
      Object.defineProperty(image, "complete", {
        configurable: true,
        value: true,
      });
      Object.defineProperty(image, "naturalWidth", {
        configurable: true,
        value: 960,
      });
    }
    controller = bindFeatureTour(root);
  });
  afterEach(() => {
    controller.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });
  const reveal = () =>
    intersect([{ isIntersecting: true, intersectionRatio: 1 }]);

  it("advances a visible walkthrough but never runs offscreen", () => {
    vi.advanceTimersByTime(12000);
    expect(root.dataset.tourIndex).toBe("0");
    reveal();
    vi.advanceTimersByTime(5500);
    expect(root.dataset.tourIndex).toBe("1");
    intersect([{ isIntersecting: false, intersectionRatio: 0 }]);
    vi.advanceTimersByTime(30000);
    expect(root.dataset.tourIndex).toBe("1");
  });
  it("keeps manual selection, visible explanation and selected button together", () => {
    reveal();
    root.querySelector<HTMLButtonElement>('[data-tour-step="3"]')!.click();
    expect(root.dataset.tourIndex).toBe("3");
    expect(root.querySelector('[aria-pressed="true"]')?.textContent).toContain(
      "整改审核",
    );
    expect(
      root.querySelector("[data-tour-note]:not([hidden])")?.textContent,
    ).toContain("提交方案");
    vi.advanceTimersByTime(15000);
    expect(root.dataset.tourIndex).toBe("3");
  });
  it("does not advance while a viewer is hovering or focusing the steps", () => {
    reveal();
    root.dispatchEvent(new Event("pointerenter"));
    vi.advanceTimersByTime(20000);
    expect(root.dataset.tourIndex).toBe("0");
    root.dispatchEvent(new Event("pointerleave"));
    root.dispatchEvent(new FocusEvent("focusin"));
    vi.advanceTimersByTime(20000);
    expect(root.dataset.tourIndex).toBe("0");
    root.dispatchEvent(
      new FocusEvent("focusout", { relatedTarget: document.body }),
    );
    vi.advanceTimersByTime(5500);
    expect(root.dataset.tourIndex).toBe("1");
  });
  it("stops background tours when another modal opens", () => {
    reveal();
    document.body.insertAdjacentHTML("beforeend", "<dialog open></dialog>");
    controller.sync();
    vi.advanceTimersByTime(20000);
    expect(root.dataset.tourIndex).toBe("0");
    document.querySelector("dialog")!.remove();
    controller.sync();
    vi.advanceTimersByTime(5500);
    expect(root.dataset.tourIndex).toBe("1");
  });
  it("keeps manual steps usable with reduced motion and stops destroyed timers", () => {
    reduced.matches = true;
    reveal();
    vi.advanceTimersByTime(20000);
    expect(root.dataset.tourIndex).toBe("0");
    controller.select(2, true);
    expect(root.dataset.tourIndex).toBe("2");
    reduced.matches = false;
    controller.sync();
    controller.destroy();
    vi.advanceTimersByTime(30000);
    expect(root.dataset.tourIndex).toBe("2");
  });
  it("does not autoplay a hidden slide in the current viewport", () => {
    root.setAttribute("aria-hidden", "true");
    reveal();
    vi.advanceTimersByTime(20000);
    expect(root.dataset.tourIndex).toBe("0");
  });
  it("waits for a slow image instead of rotating away before it can be seen", () => {
    const image = root.querySelector("img")!;
    Object.defineProperty(image, "complete", {
      configurable: true,
      value: false,
    });
    reveal();
    vi.advanceTimersByTime(22000);
    expect(root.dataset.tourIndex).toBe("0");
    Object.defineProperty(image, "complete", {
      configurable: true,
      value: true,
    });
    vi.advanceTimersByTime(5500);
    expect(root.dataset.tourIndex).toBe("1");
  });
});
