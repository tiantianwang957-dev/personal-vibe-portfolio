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
