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
