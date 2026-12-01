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
      /wangtiantian|joyapp\.jd\.com|jd\.local|openme\.jd\.local|jdme:\/\//i,
    );
  });
});
