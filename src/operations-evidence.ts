import type { GalleryItem } from "./data/content";
import { renderImage } from "./image-markup";
import { escapeHtml as esc } from "./text-emphasis";

/** Original evidence and selectable copy share one stable presentation frame. */
export function renderOperationsEvidence(
  media: GalleryItem,
  prefix = "",
): string | undefined {
  const image = (src: string, alt: string) =>
    renderImage(src, alt, { prefix, deferred: true });
  if (media.presentation === "photo-content") {
    const screens = [
      [media.src, "毕业季 · 校园人像"],
      [media.secondarySrc!, "约拍信息 · 场景选题"],
      [media.tertiarySrc!, "人物风格 · 摄影作品"],
    ];
    return `<section class="ops-evidence photo-account" aria-label="三张完整摄影笔记列表"><header><h3>摄影账号里的作品与约拍</h3><p><span class="account-desktop-hint">三组笔记，点击查看完整大图 ↗</span><span class="account-mobile-hint">左右滑动看三张笔记 · 点击可放大</span></p></header><div class="account-screens" data-native-scroll>${screens.map(([src, title]) => `<figure><a href="${esc(prefix + src!)}" target="_blank" rel="noopener noreferrer" aria-label="查看大图：${esc(title!)}">${image(src!, title!)}</a><figcaption>${esc(title!)}</figcaption></figure>`).join("")}</div></section>`;
  }
  return undefined;
}
