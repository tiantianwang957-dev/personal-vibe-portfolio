import {
  readdirSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  existsSync,
  statSync,
  unlinkSync,
} from "node:fs";
import { resolve } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const root = resolve(import.meta.dirname, "..");
const media = resolve(root, "public/media");
const output = resolve(media, "motion");
mkdirSync(output, { recursive: true });
const manifest = {};
for (const file of readdirSync(media, { recursive: true }).sort()) {
  if (file.startsWith("motion") || !file.endsWith(".mp4")) continue;
  const source = resolve(media, file);
  const key = `./media/${file.replaceAll("\\", "/")}`;
  const hash = createHash("sha256")
    .update(readFileSync(source))
    .digest("hex")
    .slice(0, 8);
  const info = JSON.parse(
    execFileSync(
      "ffprobe",
      [
        "-v",
        "error",
        "-show_entries",
        "stream=width,height,r_frame_rate",
        "-of",
        "json",
        source,
      ],
      { encoding: "utf8", windowsHide: true },
    ),
  ).streams[0];
  const [numerator, denominator] = info.r_frame_rate.split("/").map(Number);
  const fps = Math.min(12, numerator / denominator);
  const variants = [];
  for (const width of [
    ...new Set([Math.min(800, info.width), Math.min(1280, info.width)]),
  ]) {
    const stem = file
      .replaceAll("\\", "-")
      .replaceAll("/", "-")
      .replace(/\.mp4$/, "");
    const name = `${stem}-${hash}-${width}.mp4`;
    const dest = resolve(output, name);
    if (!existsSync(dest))
      execFileSync(
        "ffmpeg",
        [
          "-hide_banner",
          "-loglevel",
          "error",
          "-y",
          "-i",
          source,
          "-vf",
          `fps=${fps},scale=${width}:-2:flags=lanczos`,
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "slow",
          "-crf",
          width <= 800 ? "25" : "23",
          "-pix_fmt",
          "yuv420p",
          "-g",
          String(Math.round(fps * 2)),
          "-movflags",
          "+faststart",
          "-threads",
          "2",
          dest,
        ],
        { windowsHide: true },
      );
    const bytes = statSync(dest).size;
    if (bytes >= statSync(source).size) {
      if (
        !dest.startsWith(output + (process.platform === "win32" ? "\\" : "/"))
      )
        throw new Error("Unexpected derivative path");
      unlinkSync(dest);
    }
    variants.push({
      src: bytes < statSync(source).size ? `./media/motion/${name}` : key,
      width,
      bytes: Math.min(bytes, statSync(source).size),
    });
  }
  manifest[key] = { originalBytes: statSync(source).size, variants };
  console.log(
    file,
    statSync(source).size,
    variants.map((v) => `${v.width}px:${v.bytes}`).join(" "),
  );
}
writeFileSync(
  resolve(root, "src/data/video-manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
