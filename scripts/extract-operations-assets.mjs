import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

// Crop only the supplied evidence; all labels and figures are rendered as HTML.
const root = resolve(import.meta.dirname, "..");
const [campus, seasons, portraits] = process.argv.slice(2);
if (!portraits) throw new Error("Pass the three original account screenshots.");
const inputs = [
  campus,
  seasons,
  portraits,
  resolve(root, "public/media/weibo/ppt-creators-original.png"),
  resolve(root, "public/media/weibo/ppt-operations-original.png"),
];
const crops = [
  // Keep the complete two-column feed. Only the phone chrome is removed.
  [0, "1080:1912:0:386", "photography/account-notes-campus.webp"],
  [1, "1080:1912:0:386", "photography/account-notes-scenes.webp"],
  [2, "1080:1912:0:386", "photography/account-notes-portraits.webp"],
  [0, "516:440:548:600", "photography/note-campus-cover.webp"],
  [1, "516:456:16:387", "photography/note-booking-cover.webp"],
  [1, "516:440:548:840", "photography/note-blossom-cover.webp"],
  [2, "516:440:16:1140", "photography/note-redhair-cover.webp"],
  [0, "516:698:548:425", "photography/note-campus.webp"],
  [1, "516:686:16:387", "photography/note-booking.webp"],
  [1, "516:685:548:678", "photography/note-blossom.webp"],
  [2, "516:690:16:1069", "photography/note-redhair.webp"],
  [3, "232:376:1078:138", "weibo/creator-campaign.webp"],
  [3, "70:70:278:398", "weibo/creator-yue.webp"],
  [3, "70:70:411:398", "weibo/creator-li.webp"],
  [3, "70:70:547:398", "weibo/creator-pang.webp"],
  [3, "70:70:682:398", "weibo/creator-gong.webp"],
  [3, "70:70:800:398", "weibo/creator-chen.webp"],
  [4, "276:142:551:351", "weibo/account-profile.webp"],
];
const args = [
  "-hide_banner",
  "-loglevel",
  "error",
  "-y",
  ...inputs.flatMap((input) => ["-i", input]),
  "-filter_complex",
  crops
    .map(([input, rect], i) => `[${input}:v]crop=${rect}[crop${i}]`)
    .join(";"),
];
crops.forEach(([, , output], i) =>
  args.push(
    "-map",
    `[crop${i}]`,
    "-frames:v",
    "1",
    "-c:v",
    "libwebp",
    "-quality",
    "90",
    "-compression_level",
    "6",
    "-threads",
    "2",
    resolve(root, "public/media", output),
  ),
);
execFileSync("ffmpeg", args, { windowsHide: true, stdio: "inherit" });
console.log(`Extracted ${crops.length} evidence images.`);
