import { describe, expect, it } from "vitest";
import { getItem, getItems, portfolioItems } from "./content";
import { caseDetails } from "./case-details";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { renderGalleryMedia } from "../gallery-media";

describe("portfolio content", () => {
  it("keeps emphasis aligned with every visible case overview", () => {
    for (const item of portfolioItems) {
      for (const entry of item.story.slice(0, 4)) {
        if (entry.outcome) continue;
        const text = entry.overview ?? entry.body;
        expect(
          entry.emphasis?.some((phrase) => text.includes(phrase.text)),
          `${item.id}: ${entry.title}`,
        ).toBe(true);
      }
    }
  });

  it("only highlights phrases present in the full case material", () => {
    for (const [id, detail] of Object.entries(caseDetails)) {
      const source = [
        detail.responsibility,
        detail.evidence,
        ...detail.sections.map((entry) => JSON.stringify(entry)),
      ].join("\n");
      for (const phrase of detail.focus ?? []) {
        expect(source.includes(phrase), `${id}: ${phrase}`).toBe(true);
      }
    }
  });

  it("keeps four projects in the confirmed order", () => {
    expect(getItems("projects").map((item) => item.id)).toEqual([
      "hisense",
      "aigc",
      "usage-platform",
      "pocket-park",
    ]);
  });

  it("keeps two operations entries while the home-growth case is paused", () => {
    expect(getItems("operations")).toHaveLength(2);
    expect(getItem("jd-home")).toBeUndefined();
    expect(caseDetails["jd-home"]).toBeUndefined();
  });

  it("gives every entry a detail page and story", () => {
    for (const item of portfolioItems) {
      const detail = caseDetails[item.id];
      expect(item.href).toMatch(/^\.\/cases\/.+\.html$/);
      expect(item.story.length).toBeGreaterThanOrEqual(4);
      expect(detail).toBeDefined();
      expect(detail?.sections.length).toBeGreaterThanOrEqual(6);
    }
  });

  it("gives each full case a role and evidence boundary", () => {
    for (const item of portfolioItems) {
      const detail = caseDetails[item.id];
      expect(detail).toBeDefined();
      expect(detail?.responsibility.length).toBeGreaterThan(20);
      expect(detail?.evidence.length).toBeGreaterThan(10);
    }
  });

  it("finds the sanitized usage platform entry", () => {
    expect(getItem("usage-platform")?.visualLabel).toContain("数据已脱敏");
    expect(getItem("usage-platform")?.gallery).toHaveLength(5);
    expect(getItem("usage-platform")?.externalUrl).toBe(
      "./demo/usage-platform-full/index.html",
    );
  });

  it("shows verified evidence for the Weibo operations case", () => {
    const weibo = getItem("weibo");
    expect(weibo?.gallery).toHaveLength(5);
    expect(weibo?.metrics).toEqual([
      "话题阅读 2000万+",
      "热搜第 3 位",
      "28 位头部博主",
    ]);
    expect(weibo?.story.map((item) => item.title)).toContain("我的核心动作");
  });

  it("provides the confirmed Hisense gallery and external demo", () => {
    const hisense = getItem("hisense");
    expect(hisense?.gallery).toHaveLength(5);
    expect(
      hisense?.gallery?.[0]?.walkthrough?.steps.every((step) => step.videoSrc),
    ).toBe(true);
    expect(hisense?.gallery?.[1]?.caption).toBe("五项核心功能总览");
    expect(hisense?.externalUrl).toBe(
      "https://dcniaqwtmoca.feishu.link/app/app_17c1qn917be",
    );
    expect(hisense?.story.slice(0, 4).map((entry) => entry.title)).toEqual([
      "业务问题",
      "核心判断",
      "我的核心动作",
      "作品价值",
    ]);
    expect(hisense?.story[2]?.body).toContain("状态流转");
    expect(hisense?.story[2]?.body).toContain("Demo 流程");
    expect(
      hisense?.story.flatMap((entry) => entry.emphasis ?? []).length,
    ).toBeGreaterThanOrEqual(10);
  });

  it("adds three Hisense demo videos to the full case", () => {
    const videos = caseDetails.hisense?.sections
      .map((entry) => entry.media)
      .filter((media) => typeof media === "object");
    expect(videos).toHaveLength(3);
  });

  it("presents the AIGC project as a complete design-to-delivery case", () => {
    const aigc = getItem("aigc");
    expect(aigc?.title).toContain("AI 全维创意平台");
    expect(aigc?.gallery).toHaveLength(5);
    expect(aigc?.gallery?.[0]?.caption).toBe("核心链路图");
    expect(aigc?.gallery?.slice(1).map((item) => item.src)).toEqual([
      "./media/aigc/latest-brief-poster.jpg",
      "./media/aigc/design-experience.jpg",
      "./media/aigc/ip-products.jpg",
      "./media/aigc/audience-channels.jpg",
    ]);
    expect(aigc?.gallery?.[1]?.walkthrough?.steps).toHaveLength(4);
    expect(aigc?.gallery?.slice(2).some((item) => item.videoSrc)).toBe(false);
    expect(aigc?.metrics).toEqual([
      "MVP 原型",
      "AR 展示验证",
      "10+ 款实体产品",
    ]);
    expect(aigc?.story.map((entry) => entry.title)).toEqual([
      "用户问题",
      "产品判断",
      "我搭的产品链路",
      "我的核心动作",
    ]);
    const videos = caseDetails.aigc?.sections
      .map((entry) => entry.media)
      .filter((media) => typeof media === "object");
    expect(videos).toHaveLength(2);
  });

  it("builds the Pocket Park case from research evidence and original visuals", () => {
    const pocketPark = getItem("pocket-park");
    expect(pocketPark?.metrics).toEqual([
      "1500+ 份问卷",
      "3D 建模方案",
      "3 个社区试点",
    ]);
    expect(pocketPark?.gallery).toHaveLength(5);
    expect(pocketPark?.gallery?.map((item) => item.caption)).toEqual([
      "APP 导航与公园信息",
      "活动预约与运动指导",
      "居民反馈与个人中心",
      "公园整体改造 3D 建模",
      "主题活动区域 3D 建模",
    ]);
    expect(pocketPark?.story.map((entry) => entry.title)).toEqual([
      "公共服务问题",
      "研究与产品判断",
      "我的核心动作",
      "作品价值",
    ]);
    expect(caseDetails["pocket-park"]?.sections).toHaveLength(7);
    expect(caseDetails["pocket-park"]?.evidence).toContain("3D 改造模型");
    expect(
      caseDetails["pocket-park"]?.sections.filter(
        (entry) => typeof entry.media === "object",
      ),
    ).toHaveLength(4);
    for (const page of pocketPark!.gallery!.slice(0, 3)) {
      expect(page.videoSrc).toMatch(/walkthrough\.mp4$/);
      expect(page.tour?.steps).toHaveLength(3);
    }
  });

  it("resolves every displayed gallery image and motion asset", () => {
    for (const item of portfolioItems) {
      for (const media of item.gallery ?? []) {
        const html = renderGalleryMedia(media);
        for (const match of html.matchAll(
          /(?:src|poster)="(\.\/media\/[^\"]+)"/g,
        )) {
          expect(
            existsSync(resolve("public", match[1]!)),
            `${item.id}: ${match[1]}`,
          ).toBe(true);
        }
      }
    }
  });
});
