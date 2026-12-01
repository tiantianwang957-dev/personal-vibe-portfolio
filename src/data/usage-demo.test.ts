import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const demoRoot = resolve("public/demo/usage-platform-full");

const collectFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const target = join(dir, entry.name);
    return entry.isDirectory() ? collectFiles(target) : [target];
  });

describe("full usage platform public demo", () => {
  it("ships the original module shell and browser data adapter", () => {
    const html = readFileSync(join(demoRoot, "index.html"), "utf8");
    expect(html).toContain("运营总览");
    expect(html).toContain("京ME推送管理");
    expect(html).toContain("数据与行动");
    expect(html).toContain("人员配置");
    expect(html).toContain("使用监控");
    expect(html).toContain("static-demo.js");
  });

  it("contains no known private identity or internal URL", () => {
    const content = collectFiles(demoRoot)
      .filter((file) => /\.(?:html|js|css|json)$/.test(file))
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    expect(content).not.toMatch(
      /wangtiantian|joyapp\.jd\.com|jd\.local|openme\.jd\.local|jdme:\/\/|直营业务组|上海战区|东北战区|云贵战区|北京战区|四川战区|天津战区|安徽战区|山东战区|广佛战区|广西战区|晋蒙战区|江苏战区|河北战区|河南战区|浙江战区|深莞战区|湖北战区|湖南战区|粤海战区|西北战区|重庆战区|闽赣战区|陕西战区/i,
    );
  });

  it("ships complete fixtures for the public product walkthrough", () => {
    const requiredFixtures = [
      "admin-access.json",
      "admin-audit.json",
      "calendar.json",
      "config-audit.json",
      "latest-data.json",
      "plans-board.json",
      "recipient-candidates.json",
      "reminder-preview.json",
      "reminders.json",
      "tracking-metric.json",
      "tracking-object.json",
    ];

    for (const fixture of requiredFixtures) {
      expect(() =>
        readFileSync(join(demoRoot, "fixtures", fixture), "utf8"),
      ).not.toThrow();
    }
  });
});
