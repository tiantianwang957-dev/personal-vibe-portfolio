import {
  readdirSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  statSync,
  existsSync,
} from "node:fs";
import { resolve, relative, extname } from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";

// Display derivatives only: source photos and evidence screenshots stay intact.
const root = resolve(import.meta.dirname, "..");
const media = resolve(root, "public/media");
const destination = resolve(media, "responsive");
mkdirSync(destination, { recursive: true });
const manifestPath = resolve(root, "src/data/image-manifest.json");
const previous = existsSync(manifestPath)
  ? JSON.parse(readFileSync(manifestPath, "utf8"))
  : {};
const manifest = {};
let before = 0,
  after = 0;
for (const file of readdirSync(media, { recursive: true }).sort()) {
  if (file.startsWith("responsive") || !/\.(png|jpe?g|webp)$/i.test(file))
    continue;
  const input = resolve(media, file);
  const hash = createHash("sha256")
    .update(readFileSync(input))
    .digest("hex")
    .slice(0, 10);
  const key = `./media/${file.replaceAll("\\", "/")}`;
  const cached = previous[key];
  const unchanged = cached?.variants.every((v) => v.src.includes(`-${hash}-`));
  const {
    streams: [info],
  } = unchanged
    ? { streams: [cached] }
    : JSON.parse(
        execFileSync(
          "ffprobe",
          [
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=width,height",
            "-of",
            "json",
            input,
          ],
          { encoding: "utf8", windowsHide: true },
        ),
      );
  const stem = file
    .slice(0, -extname(file).length)
    .replaceAll("\\", "-")
    .replaceAll("/", "-");
  const widths = [
    ...new Set(
      [320, 480, 720, 960, 1600].map((width) => Math.min(width, info.width)),
    ),
  ];
  const variants = widths.map((width) => {
    const output = resolve(destination, `${stem}-${hash}-${width}.webp`);
    if (!existsSync(output))
      execFileSync(
        "ffmpeg",
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-y",
          "-i",
          input,
          "-frames:v",
          "1",
          "-vf",
          `scale=${width}:-1:flags=lanczos`,
          "-c:v",
          "libwebp",
          "-quality",
          "84",
          "-compression_level",
          "6",
          "-threads",
          "2",
          output,
        ],
        { windowsHide: true },
      );
    return {
      src: `./${relative(resolve(root, "public"), output).replaceAll("\\", "/")}`,
      width,
      bytes: statSync(output).size,
    };
  });
  manifest[`./media/${file.replaceAll("\\", "/")}`] = {
    width: info.width,
    height: info.height,
    variants,
  };
  before += statSync(input).size;
  after += variants.find((v) => v.width >= Math.min(960, info.width)).bytes;
}
writeFileSync(
  resolve(root, "src/data/image-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(
  JSON.stringify({
    images: Object.keys(manifest).length,
    originalBytes: before,
    displayBytes: after,
  }),
);
