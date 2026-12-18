import manifest from "./data/image-manifest.json" with { type: "json" };
import videoManifest from "./data/video-manifest.json" with { type: "json" };
import { escapeHtml as esc } from "./text-emphasis.ts";

type ImageInfo = {
  width: number;
  height: number;
  variants: { src: string; width: number; bytes: number }[];
};
const images: Record<string, ImageInfo> = manifest;
export const gallerySizes =
  "(max-width: 1050px) 90vw, (max-aspect-ratio: 4/3) 90vw, 48vw";

export function imageSource(src: string, prefix = "", sizes = gallerySizes) {
  const info = images[src];
  const fallback =
    info?.variants.find((v) => v.width >= 960) ?? info?.variants.at(-1);
  return {
    src: prefix + (fallback?.src ?? src),
    srcset:
      info?.variants.map((v) => `${prefix}${v.src} ${v.width}w`).join(", ") ??
      "",
    sizes,
    width: info?.width,
    height: info?.height,
  };
}

export function renderImage(
  src: string,
  alt: string,
  options: {
    prefix?: string;
    sizes?: string;
    className?: string;
    deferred?: boolean;
    priority?: boolean;
    embed?: (path: string) => string;
  } = {},
): string {
  const source = imageSource(src, options.prefix, options.sizes);
  // Use the very same WebP bytes as the mobile browser would request. Wider
  // displays can still select every larger candidate from the original set.
  if (options.embed) {
    const variants = images[src]?.variants ?? [];
    const chosen = variants.find(
      (v) => v.width === (options.priority ? 720 : 480),
    );
    if (chosen)
      source.srcset = [
        `${options.embed(chosen.src)} ${chosen.width}w`,
        ...variants
          .filter((v) => v.width > chosen.width)
          .map((v) => `${v.src} ${v.width}w`),
      ].join(", ");
  }
  const attr = options.deferred ? "data-src" : "src";
  return `<img class="${esc(options.className ?? "")}" ${attr}="${esc(source.src)}"${source.srcset ? ` ${attr}set="${esc(source.srcset)}" sizes="${esc(source.sizes)}"` : ""}${source.width ? ` width="${source.width}" height="${source.height}"` : ""} alt="${esc(alt)}" decoding="async" draggable="false"${options.priority ? ' fetchpriority="high"' : ""}${options.deferred ? ` data-media-state="idle"${options.sizes ? "" : " data-auto-size"}` : ' loading="eager"'} />`;
}

/** The preview button and the retry button are siblings, never nested. */
export function renderImagePreview(
  src: string,
  alt: string,
  caption: string,
  prefix: string,
): string {
  return `<figure><div class="image-frame">${renderImage(src, alt, { prefix, deferred: true })}<button type="button" data-view-image aria-haspopup="dialog" aria-label="放大查看${esc(caption)}"></button></div><figcaption>${esc(caption)}</figcaption></figure>`;
}

/** An ordinary image remains visible until the browser actually paints video. */
export function renderVideo(
  src: string,
  poster: string,
  alt: string,
  options: {
    prefix?: string;
    className?: string;
    attributes?: string;
    sizes?: string;
  } = {},
): string {
  const variants = (
    videoManifest as Record<string, { variants: { src: string }[] }>
  )[src]?.variants;
  const desktop = variants?.at(-1)?.src ?? src;
  const mobile = variants?.[0]?.src ?? desktop;
  return `<div class="video-preview ${esc(options.className ?? "")}">${renderImage(poster, alt, { prefix: options.prefix, sizes: options.sizes, deferred: true, className: "video-cover" })}<video data-src="${esc((options.prefix ?? "") + desktop)}" data-src-small="${esc((options.prefix ?? "") + mobile)}" muted loop playsinline controlslist="nodownload" draggable="false" preload="none" aria-label="${esc(alt)}" ${options.attributes ?? ""}></video></div>`;
}
