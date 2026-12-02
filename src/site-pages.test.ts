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
  it("renders the combined resume with the product version of both JD internships", () => {
    const doc = page("career");
    const resume = doc.querySelector('[data-panel="resume"]')!;
    expect(resume.textContent).toContain("4 级权限、6 大模块、31 项功能");
    expect(resume.textContent).toContain("5000");
    expect(resume.textContent).toContain("新浪微博");
    expect(resume.querySelectorAll(".resume-entry")).toHaveLength(8);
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
    expect(doc.querySelector(".dossier-page")).toBeNull();
    expect(doc.body.textContent).not.toContain("4 级权限、6 大模块、31 项功能");
    expect(doc.querySelector(".edition-link")?.getAttribute("data-view")).toBe(
      "resume",
    );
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
});
