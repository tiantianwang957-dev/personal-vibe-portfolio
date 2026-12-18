// @vitest-environment happy-dom
import { businessChain } from "./business-chain";
import { expect, it } from "vitest";
import { renderGalleryMedia } from "./gallery-media";

it("renders the lacquer business flow as native content on both entry paths", () => {
  for (const prefix of ["", "."]) {
    const html = renderGalleryMedia(
      {
        src: "./media/aigc/core-chain.webp",
        alt: "主营业务",
        caption: "核心链路图",
      },
      prefix,
    );
    expect(html).not.toMatch(/core-chain.webp|business-chain.svg/);
    expect(html).toContain(prefix + "./media/aigc/lacquer.jpeg");
    for (const label of [
      "资源配置",
      "数字内容",
      "沉浸体验",
      "实体产品",
      "AI 数据模型",
      "市场交易平台",
      "产品链",
      "服务链",
      "线下媒体",
      "VR 体验馆",
      "上游",
      "中游",
      "下游",
      "放大阅读",
    ])
      expect(html).toContain(label);
  }
});

it("switches the narrow diagram one stage at a time and preserves the complete reading view", () => {
  const root = document.createElement("div");
  document.body.append(root);
  try {
    root.innerHTML = businessChain("");
    const tabs = root.querySelectorAll<HTMLButtonElement>(".lc-tabs button");
    const panels = [
      ...root.querySelectorAll<HTMLElement>(".lc-panels section"),
    ];
    expect(tabs).toHaveLength(3);
    expect(panels.filter((panel) => !panel.hidden)).toEqual([panels[0]]);
    for (const step of [1, 1, 2, 0]) {
      tabs[step]!.click();
      expect(panels.filter((panel) => !panel.hidden)).toEqual([panels[step]]);
      expect(tabs[step]!.getAttribute("aria-pressed")).toBe("true");
    }
    root.querySelector<HTMLButtonElement>(".lc-brief [data-expand]")!.click();
    const reader =
      document.querySelector<HTMLDialogElement>(".lc-dialog[open]")!;
    expect(reader.querySelector(".lc-brief")).toBeNull();
    expect(reader.querySelectorAll(".lc-row")).toHaveLength(3);
    expect(reader.querySelector(".lc-source")?.textContent).toContain(
      "非遗传承",
    );
    reader.querySelector<HTMLButtonElement>("[data-expand]")!.click();
    expect(reader.open).toBe(false);
  } finally {
    root.remove();
    document.querySelector(".lc-dialog")?.remove();
  }
});

it("routes each compact swipe to one stage, then to the gallery only at a boundary", () => {
  const host = document.createElement("div");
  document.body.append(host);
  host.innerHTML = businessChain("");
  const map = host.querySelector<HTMLElement>("lacquer-map")!;
  const tabs = host.querySelectorAll<HTMLButtonElement>(".lc-tabs button");
  const panel = host.querySelector(".lc-panels")!;
  const turns: number[] = [];
  host.addEventListener("chainboundary", (e) =>
    turns.push((e as CustomEvent<number>).detail),
  );
  const send = (target: Element, type: string, x: number, y = 0) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        isPrimary: true,
        pointerId: 1,
        button: 0,
        clientX: x,
        clientY: y,
      }),
    );
  const swipe = (target: Element, dx: number, dy = 0) => {
    send(target, "pointerdown", 140);
    send(target, "pointermove", 140 + dx, dy);
    send(target, "pointerup", 140 + dx, dy);
  };
  try {
    tabs[2]!.click();
    swipe(panel, 90);
    expect(tabs[1]!.getAttribute("aria-pressed")).toBe("true");
    swipe(tabs[1]!, 68);
    expect(tabs[0]!.getAttribute("aria-pressed")).toBe("true");
    expect(turns).toEqual([]);
    swipe(panel, 85);
    expect(turns).toEqual([-1]);
    swipe(panel, -85);
    swipe(tabs[1]!, -60);
    expect(tabs[2]!.getAttribute("aria-pressed")).toBe("true");
    swipe(panel, -85);
    expect(turns).toEqual([-1, 1]);
    swipe(panel, 18);
    swipe(panel, 48, 96);
    send(panel, "pointerdown", 50);
    send(panel, "pointermove", 100);
    send(panel, "pointercancel", 110);
    send(panel, "pointerup", 140);
    expect(map.style.getPropertyValue("--lc-shift")).toBe("");
    expect(tabs[2]!.getAttribute("aria-pressed")).toBe("true");
    expect(turns).toEqual([-1, 1]);
  } finally {
    host.remove();
  }
});
