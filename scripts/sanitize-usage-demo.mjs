import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../public/demo/usage-platform-full",
);
const fixtureDir = path.join(root, "fixtures");
const catalogPath = path.join(fixtureDir, "catalog.json");
const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

const replacements = new Map([
  ["wangtiantian.136", "demo.owner"],
  ["wangtiantian", "demo.owner"],
  ["zhangsan.1", "demo.member"],
]);

const regionNames = [
  "星河",
  "北辰",
  "云岭",
  "东岸",
  "南屿",
  "青岚",
  "临川",
  "海棠",
  "长风",
  "澄湾",
  "松涧",
  "晴川",
];
for (const [index, row] of (catalog.regions || []).entries()) {
  const next = `${regionNames[index % regionNames.length]}战区 ${String(index + 1).padStart(2, "0")}`;
  if (row.name) replacements.set(row.name, next);
  if (row.region) replacements.set(row.region, next);
}

// Captured module fixtures can arrive after catalog.json has already been sanitized.
// Keep the legacy source labels here so every incremental fixture receives the same
// stable id-to-fictional-name mapping on later runs as well.
const legacyRegionNames = [
  "直营业务组",
  "上海战区",
  "东北战区",
  "云贵战区",
  "北京战区",
  "四川战区",
  "天津战区",
  "安徽战区",
  "山东战区",
  "广佛战区",
  "广西战区",
  "晋蒙战区",
  "江苏战区",
  "河北战区",
  "河南战区",
  "浙江战区",
  "深莞战区",
  "湖北战区",
  "湖南战区",
  "粤海战区",
  "西北战区",
  "重庆战区",
  "闽赣战区",
  "陕西战区",
];
for (const [index, original] of legacyRegionNames.entries()) {
  const target = catalog.regions?.[index]?.name;
  if (target) replacements.set(original, target);
}

for (const row of catalog.supervisors || []) {
  const match = String(row.id || "").match(/sup-(\d+)-(\d+)/);
  const next = match
    ? `区域督导 ${Number(match[1]) + 1}-${Number(match[2]) + 1}`
    : `区域督导 ${row.id}`;
  if (row.name) replacements.set(row.name, next);
  if (row.supervisor) replacements.set(row.supervisor, next);
}

for (const row of catalog.stores || []) {
  const match = String(row.id || "").match(/store-(\d+)-(\d+)-(\d+)/);
  const next = match
    ? `体验门店 ${Number(match[1]) + 1}-${Number(match[2]) + 1}-${Number(match[3]) + 1}`
    : `体验门店 ${row.id}`;
  if (row.name) replacements.set(row.name, next);
}

const ordered = [...replacements.entries()].sort(
  (a, b) => b[0].length - a[0].length,
);
const sanitizeText = (value) => {
  let result = String(value);
  for (const [from, to] of ordered) result = result.split(from).join(to);
  return result
    .replace(
      /https?:\/\/[^\s"'<>]*\.(?:jd\.com|jd\.local|joyapp\.jd\.com)[^\s"'<>]*/gi,
      "#",
    )
    .replace(/jdme:\/\/[^"'<>\s]*/gi, "#");
};

const sanitizeValue = (value) => {
  if (typeof value === "string") return sanitizeText(value);
  if (Array.isArray(value)) return value.map(sanitizeValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, sanitizeValue(item)]),
    );
  }
  return value;
};

for (const entry of fs.readdirSync(fixtureDir)) {
  if (!entry.endsWith(".json")) continue;
  const file = path.join(fixtureDir, entry);
  const data = sanitizeValue(JSON.parse(fs.readFileSync(file, "utf8")));
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

for (const entry of fs.readdirSync(root)) {
  if (!/\.(?:html|js|css)$/.test(entry)) continue;
  const file = path.join(root, entry);
  let content = sanitizeText(fs.readFileSync(file, "utf8"));
  if (entry.endsWith(".html")) {
    content = content.replace(/\b(href|src)="\/(?!api\/)/g, '$1="./');
  }
  fs.writeFileSync(file, content, "utf8");
}

console.log(`Sanitized ${root}`);
