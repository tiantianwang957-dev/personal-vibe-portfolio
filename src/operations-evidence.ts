import type { GalleryItem } from "./data/content";
import { renderImage } from "./image-markup";
import { escapeHtml as esc } from "./text-emphasis";

type Screen = { src: string; label: string; caption: string; alt?: string };

/** Wide layouts show the set together. A narrow layout snaps to one whole original. */
export function renderOperationsEvidence(
  media: GalleryItem,
  prefix = "",
): string | undefined {
  const photo = media.presentation === "photo-content";
  if (!photo && media.presentation !== "weibo-portraits") return;
  const screens: Screen[] = photo
    ? [
        { src: media.src, label: "校园人像", caption: "毕业季 · 校园人像" },
        {
          src: media.secondarySrc!,
          label: "约拍信息",
          caption: "约拍信息 · 场景选题",
        },
        {
          src: media.tertiarySrc!,
          label: "人物风格",
          caption: "人物风格 · 摄影作品",
        },
      ]
    : [
        {
          src: media.src,
          label: "追剧普法",
          caption: "跨领域普法活动",
          alt: media.alt,
        },
        {
          src: media.secondarySrc!,
          label: "律师说法",
          caption: "律师说法话题运营",
          alt: "律师说法话题页：17.4 亿阅读、92.5 万讨论、423.2 万互动",
        },
        {
          src: media.tertiarySrc!,
          label: "知识竞答",
          caption: "KOL 普法内容联动",
          alt: "李浩源参与普法知识竞答的号召海报",
        },
      ];
  const title = photo ? "摄影账号里的作品与约拍" : "普法活动与话题运营";
  const figures = screens
    .map(
      ({ src, caption, alt }) =>
        `<figure><a draggable="false" href="${esc(prefix + src)}" target="_blank" rel="noopener noreferrer" aria-label="查看大图：${esc(caption)}">${renderImage(src, alt ?? caption, { prefix, deferred: true })}</a><figcaption>${esc(caption)}</figcaption></figure>`,
    )
    .join("");
  const controls = screens
    .map(
      ({ label }, i) =>
        `<button type="button" aria-pressed="${i === 0}">${esc(label)}</button>`,
    )
    .join("");
  return `<section class="ops-evidence evidence-strip ${photo ? "photo-account" : "weibo-posters"}" aria-label="${title}">
    <header><h3>${title}</h3><p><span class="account-desktop-hint">三组笔记，点击查看完整大图 ↗</span><span class="account-mobile-hint">左右滑动切换 · 轻点图片看原图 ↗</span></p></header>
    <div class="account-screens" data-native-scroll>${figures}</div>
    <div class="evidence-choices" role="group" aria-label="切换${photo ? "摄影笔记" : "活动素材"}">${controls}</div>
  </section>`;
}

const bound = new WeakSet<HTMLElement>();

export function bindEvidenceStrips(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>(".evidence-strip").forEach((group) => {
    if (bound.has(group)) return;
    bound.add(group);
    const strip = group.querySelector<HTMLElement>("[data-native-scroll]")!;
    const choices = [
      ...group.querySelectorAll<HTMLButtonElement>(".evidence-choices button"),
    ];
    const step = () =>
      (strip.scrollWidth - strip.clientWidth) / (choices.length - 1);
    const mark = (index: number) => {
      choices.forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === index)),
      );
    };
    const go = (index: number) => {
      const distance = step();
      if (distance <= 0) return;
      strip.scrollTo({
        left: distance * index,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    };
    choices.forEach((button, i) => {
      button.addEventListener("click", () => go(i));
      button.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        event.stopPropagation();
        const next =
          (i + (event.key === "ArrowLeft" ? -1 : 1) + choices.length) %
          choices.length;
        choices[next]!.focus({ preventScroll: true });
        go(next);
      });
    });
    strip.addEventListener(
      "scroll",
      () => {
        const distance = step();
        const index =
          distance > 0 ? Math.round(strip.scrollLeft / distance) : 0;
        if (choices[index]?.getAttribute("aria-pressed") === "false")
          mark(index);
      },
      { passive: true },
    );
  });
}
