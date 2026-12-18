// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderEdition } from "./site-pages";

const shell = readFileSync(
  resolve(import.meta.dirname, "../index.html"),
  "utf8",
);
const page = (edition: "career" | "life") => {
  const doc = new DOMParser().parseFromString(
    renderEdition(shell, edition),
    "text/html",
  );
  return doc;
};

describe("independently shareable portfolio editions", () => {
  it.each(["career", "life"] as const)(
    "links the %s homepage to the public GitHub profile",
    (edition) => {
      const link = page(edition).querySelector(
        ".studio-actions > a.studio-github",
      );
      expect(link?.getAttribute("href")).toBe(
        "https://github.com/tiantianwang957-dev",
      );
      expect(link?.getAttribute("target")).toBe("_blank");
    },
  );

  it("renders the combined resume with the product version of both JD internships", () => {
    const doc = page("career");
    const resume = doc.querySelector('[data-panel="resume"]')!;
    expect(resume.textContent).toContain("4 级权限、6 大模块、31 项功能");
    expect(resume.textContent).toContain("5000");
    expect(resume.textContent).toContain("新浪微博");
    expect(resume.querySelectorAll(".resume-entry")).toHaveLength(8);
    for (const entry of resume.querySelectorAll(".resume-entry")) {
      expect(entry.querySelectorAll("h5").length).toBeGreaterThan(0);
      for (const topic of entry.querySelectorAll(".resume-topic")) {
        expect(topic.querySelectorAll("li").length).toBeGreaterThanOrEqual(2);
      }
    }
    expect(resume.textContent).toContain("Vibe Coding");
    expect(resume.querySelectorAll(".resume-awards li")).toHaveLength(14);
    expect(resume.querySelector("[data-open-honors]")).toBeNull();
    expect(resume.querySelector(".resume-awards")?.textContent).toContain(
      "全国铜奖",
    );
    expect(resume.querySelector(".story-keyword.is-orange")?.textContent).toBe(
      "4 级权限",
    );
    expect(
      doc.querySelector('[data-view-navigation] [data-view="resume"]')
        ?.textContent,
    ).toBe("简历");
    expect(
      doc
        .querySelector<HTMLAnchorElement>(".edition-link")
        ?.getAttribute("href"),
    ).toBe("./life.html");
  });

  it("replaces resume content and navigation in the public life edition", () => {
    const doc = page("life");
    const profile = doc.querySelector('[data-panel="resume"]')!;
    expect(
      doc.querySelector('[data-view-navigation] [data-view="resume"]')
        ?.textContent,
    ).toBe("个人简介");
    expect(profile.textContent).toContain("陶喆");
    expect(profile.textContent).toContain("追星日常");
    expect(profile.querySelector("[data-open-photography]")).not.toBeNull();
    const accounts = Array.from(
      profile.querySelectorAll<HTMLAnchorElement>(".account-card"),
    );
    expect(accounts).toHaveLength(3);
    const mappings = [
      ["咸咸喜欢草莓🥛", "880", "https://xhslink.cn/o/9ogzrEqCeCT"],
      ["📸咸咸最喜欢草莓🍓", "3,479", "https://xhslink.cn/o/4dPvUjZ4bcR"],
      ["咸咸呀", "1.4 万", "https://xhslink.cn/o/6iCzGiX2utT"],
    ];
    for (const [name, appreciation, href] of mappings) {
      const account = accounts.find(
        (item) => item.querySelector("h4")?.textContent === name,
      )!;
      expect(account.getAttribute("href")).toBe(href);
      expect(account.querySelector("dd")?.textContent).toBe(appreciation);
      expect(account.rel).toContain("noopener");
    }
    expect(profile.textContent).not.toContain("私密笔记");
    expect(doc.documentElement.outerHTML).not.toContain("王湉甜");
    expect(page("career").title).toContain("王湉甜");
    expect(profile.textContent).not.toContain("草稿箱");
    expect(doc.querySelector(".dossier-page")).toBeNull();
    expect(doc.body.textContent).not.toContain("4 级权限、6 大模块、31 项功能");
    expect(
      doc.querySelector(".studio-actions [data-open-photography]"),
    ).not.toBeNull();
  });

  it.each(["career", "life"] as const)(
    "keeps four working sections and the honors dialog in %s",
    (edition) => {
      const doc = page(edition);
      for (const button of doc.querySelectorAll<HTMLElement>("[data-view]")) {
        expect(
          doc.querySelector(`[data-panel="${button.dataset.view}"]`),
        ).not.toBeNull();
      }
      expect(
        doc.querySelectorAll("[data-view-navigation] button"),
      ).toHaveLength(4);
      expect(doc.querySelectorAll(".home-honors li")).toHaveLength(6);
      const honors = doc.querySelector("[data-honors-dialog]")!;
      expect(honors.textContent).toContain("全国铜奖");
      expect(doc.body.textContent).not.toContain("优秀营员");
      expect(doc.body.innerHTML).not.toContain("<!-- PROFILE_PAGE -->");
    },
  );

  it("gives career and life distinct introductions and useful primary actions", () => {
    const work = page("career").querySelector(".studio-intro")!;
    const life = page("life").querySelector(".studio-intro")!;
    expect(work.textContent).toContain("Vibe Coding 从 0 到 1");
    expect(work.textContent).toContain("新浪微博");
    expect(work.querySelector('[data-view="resume"]')).not.toBeNull();
    expect(work.textContent).not.toContain("追星");
    expect(life.textContent).toContain("听陶喆");
    expect(life.querySelector("[data-open-photography]")).not.toBeNull();
    expect(life.textContent).not.toContain("实习");
    expect(work.textContent).not.toBe(life.textContent);
  });
});
