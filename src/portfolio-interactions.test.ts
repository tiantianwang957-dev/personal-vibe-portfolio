// @vitest-environment happy-dom
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { bindCaseDialog } from "./portfolio-interactions";

describe("case dialog interaction lifecycle", () => {
  let dialog: HTMLDialogElement;
  let controller: ReturnType<typeof bindCaseDialog>;
  let reduced = false;
  let completions: Array<() => void>;
  let animate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.useFakeTimers();
    reduced = false;
    completions = [];
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: reduced })),
    );
    document.body.innerHTML = `<dialog><div class="dialog-reading-progress"><span></span></div><div class="dialog-shell"><aside class="case-study-nav"><nav><a href="#first">背景</a><a href="#second">核心动作</a></nav></aside><article id="first" class="case-study-section"></article><article id="second" class="case-study-section"></article></div></dialog>`;
    dialog = document.querySelector("dialog")!;
    dialog.showModal = vi.fn(() => {
      dialog.open = true;
    });
    dialog.close = vi.fn(() => {
      dialog.open = false;
      dialog.dispatchEvent(new Event("close"));
    });
    animate = vi.fn(() => ({
      cancel: vi.fn(),
      finished: new Promise<void>((resolve) => completions.push(resolve)),
    }));
    Object.defineProperty(dialog, "animate", {
      configurable: true,
      value: animate,
    });
    controller = bindCaseDialog(dialog);
  });
  afterEach(() => {
    controller.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it("keeps the dialog open until its exit completes and releases the page afterward", async () => {
    controller.open();
    expect(document.documentElement.classList.contains("case-is-open")).toBe(
      true,
    );
    controller.close();
    expect(dialog.open).toBe(true);
    completions.at(-1)!();
    await Promise.resolve();
    expect(dialog.open).toBe(false);
    expect(document.documentElement.classList.contains("case-is-open")).toBe(
      false,
    );
  });

  it("does not let an old exit animation close a reopened case", async () => {
    controller.open();
    controller.close();
    const finishOldExit = completions.at(-1)!;
    controller.open();
    finishOldExit();
    await Promise.resolve();
    expect(dialog.open).toBe(true);
    expect(dialog.close).not.toHaveBeenCalled();
  });

  it("opens and closes immediately when reduced motion is requested", () => {
    reduced = true;
    controller.open();
    controller.close();
    expect(animate).not.toHaveBeenCalled();
    expect(dialog.open).toBe(false);
  });

  it("uses the same safe close behavior for Escape", () => {
    reduced = true;
    controller.open();
    const event = new Event("cancel", { cancelable: true });
    dialog.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(dialog.open).toBe(false);
  });

  it("scrolls the case reader without changing the page URL", () => {
    reduced = true;
    controller.open();
    const shell = dialog.querySelector<HTMLElement>(".dialog-shell")!;
    shell.scrollTo = vi.fn();
    const locationBefore = location.href;
    dialog.querySelector<HTMLAnchorElement>('a[href="#second"]')!.click();
    expect(shell.scrollTo).toHaveBeenCalledOnce();
    expect(location.href).toBe(locationBefore);
  });

  it("updates progress and highlights the section at the reading position", () => {
    const shell = dialog.querySelector<HTMLElement>(".dialog-shell")!;
    Object.defineProperties(shell, {
      scrollHeight: { value: 1000 },
      clientHeight: { value: 400 },
    });
    vi.spyOn(shell, "getBoundingClientRect").mockReturnValue({
      top: 0,
    } as DOMRect);
    vi.spyOn(
      dialog.querySelector("#first")!,
      "getBoundingClientRect",
    ).mockReturnValue({ top: -300 } as DOMRect);
    vi.spyOn(
      dialog.querySelector("#second")!,
      "getBoundingClientRect",
    ).mockReturnValue({ top: 40 } as DOMRect);
    controller.open();
    shell.scrollTop = 300;
    shell.dispatchEvent(new Event("scroll"));
    vi.runOnlyPendingTimers();
    expect(
      dialog
        .querySelector(".dialog-reading-progress span")
        ?.getAttribute("style"),
    ).toContain("scaleX(0.5)");
    expect(
      dialog.querySelector('a[href="#second"]')?.getAttribute("aria-current"),
    ).toBe("location");
    expect(
      dialog.querySelector('a[href="#first"]')?.hasAttribute("aria-current"),
    ).toBe(false);
  });
});
