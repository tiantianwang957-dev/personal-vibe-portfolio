// @vitest-environment happy-dom
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from "vitest";
import { bindGalleryControls } from "./gallery-controls";

describe("gallery input routing", () => {
  let cleanup: () => void;
  let modalOpen = false;
  let first: HTMLElement;
  let later: HTMLElement;
  let navigate: Mock<(gallery: HTMLElement, direction: number) => void>;

  beforeEach(() => {
    vi.useFakeTimers();
    modalOpen = false;
    document.body.innerHTML = `<button id="nav">项目经历</button><section data-panel="projects" class="is-active"><div data-gallery="first" tabindex="0"><img/><span>01 / 05</span></div><div data-gallery="later" tabindex="0"><img/><span>01 / 05</span></div><input id="text"/><p id="outside">案例文字</p></section><section data-panel="operations"><div data-gallery="hidden"><img/></div></section>`;
    first = document.querySelector('[data-gallery="first"]')!;
    later = document.querySelector('[data-gallery="later"]')!;
    navigate = vi.fn((gallery: HTMLElement, direction: number) => {
      const index = (Number(gallery.dataset.index ?? 0) + direction + 5) % 5;
      gallery.dataset.index = String(index);
      gallery.querySelector("span")!.textContent = `0${index + 1} / 05`;
    });
    cleanup = bindGalleryControls({
      disabled: () => modalOpen,
      fallback: () => first,
      navigate,
      interact: vi.fn(),
    });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  const wheel = (
    target: Element,
    deltaY: number,
    deltaX = 0,
    extra: WheelEventInit = {},
  ) => {
    const event = new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaY,
      deltaX,
      ...extra,
    });
    // Happy DOM's WheelEvent omits MouseEvent modifiers; real browsers expose them.
    Object.defineProperties(event, {
      ctrlKey: { value: extra.ctrlKey ?? false },
      metaKey: { value: extra.metaKey ?? false },
    });
    target.dispatchEvent(event);
    return event;
  };
  const key = (
    target: Element,
    value: string,
    extra: KeyboardEventInit = {},
  ) => {
    const event = new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      key: value,
      ...extra,
    });
    target.dispatchEvent(event);
    return event;
  };
  it("switches images immediately after opening a case without focusing its image", () => {
    key(document.querySelector("#nav")!, "ArrowRight");
    expect(first.textContent).toBe("02 / 05");
    key(document.body, "ArrowLeft");
    expect(first.textContent).toBe("01 / 05");
  });
  it("routes a narrow-window wheel to the actual later case under the pointer", () => {
    vi.stubGlobal("innerWidth", 700);
    expect(wheel(later.querySelector("img")!, 100).defaultPrevented).toBe(true);
    expect(later.textContent).toBe("02 / 05");
    expect(first.textContent).toBe("01 / 05");
    wheel(later, -100);
    expect(later.textContent).toBe("01 / 05");
    vi.unstubAllGlobals();
  });
  it("accumulates small trackpad deltas and supports horizontal wheel gestures", () => {
    for (let i = 0; i < 4; i++) wheel(first, 2);
    expect(first.textContent).toBe("02 / 05");
    vi.advanceTimersByTime(250);
    wheel(first, 0, 30);
    expect(first.textContent).toBe("03 / 05");
  });
  it("treats one inertial wheel burst as one image and permits the next gesture", () => {
    wheel(first, 120);
    wheel(first, 55);
    wheel(first, 10);
    expect(navigate).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(250);
    wheel(first, 120);
    expect(first.textContent).toBe("03 / 05");
  });
  it("uses the pointed-to gallery for keyboard input in a scrolling layout", () => {
    later
      .querySelector("img")!
      .dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
    key(document.body, "ArrowRight");
    expect(later.textContent).toBe("02 / 05");
    expect(first.textContent).toBe("01 / 05");
  });
  it("lets the phone screenshot strip scroll without changing its gallery page", () => {
    const strip = document.createElement("div");
    strip.dataset.nativeScroll = "";
    strip.innerHTML = "<img>";
    first.append(strip);
    Object.defineProperties(strip, {
      scrollWidth: { value: 900 },
      clientWidth: { value: 300 },
    });
    expect(wheel(strip.querySelector("img")!, 0, 120).defaultPrevented).toBe(
      false,
    );
    expect(navigate).not.toHaveBeenCalled();
    expect(first.dataset.index).toBeUndefined();
  });
  it("preserves normal page scrolling, browser zoom and text cursor movement", () => {
    expect(
      wheel(document.querySelector("#outside")!, 100).defaultPrevented,
    ).toBe(false);
    expect(wheel(first, 100, 0, { ctrlKey: true }).defaultPrevented).toBe(
      false,
    );
    expect(
      key(document.querySelector("#text")!, "ArrowRight").defaultPrevented,
    ).toBe(false);
    expect(key(first, "ArrowLeft", { altKey: true }).defaultPrevented).toBe(
      false,
    );
    expect(navigate).not.toHaveBeenCalled();
  });
  it("does not operate hidden sections or the page behind an open modal", () => {
    wheel(document.querySelector('[data-gallery="hidden"] img')!, 100);
    modalOpen = true;
    wheel(first, 100);
    key(document.body, "ArrowRight");
    expect(navigate).not.toHaveBeenCalled();
  });
  it("removes listeners when disposed", () => {
    cleanup();
    wheel(first, 100);
    key(document.body, "ArrowRight");
    expect(navigate).not.toHaveBeenCalled();
  });
});
