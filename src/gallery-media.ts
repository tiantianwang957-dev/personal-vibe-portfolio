import type { GalleryItem } from "./data/content";
import { observeFeatureTours, renderFeatureTour } from "./feature-tour";
import { renderImage, renderVideo } from "./image-markup";
import { activateMedia, observeMedia } from "./media-loading";
import { renderOperationsEvidence } from "./operations-evidence";

const escape = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

export function renderGalleryMedia(
  media: GalleryItem,
  prefix = "",
  eager = false,
): string {
  if (media.walkthrough)
    return renderFeatureTour(media.walkthrough, prefix, eager);
  const evidence = renderOperationsEvidence(media, prefix);
  if (evidence) return evidence;
  const image = (file: string, alt: string, className = "") =>
    renderImage(file, alt, { prefix, className, deferred: true });
  const asset = (name: string) => `./media/photography/${name}`;
  if (media.presentation === "usage-design" && media.tour) {
    return `<section class="usage-design"><h3>${escape(media.tour.intro)}</h3><div class="usage-design-rules">${media.tour.steps.map((step) => `<div><strong>${escape(step.title)}</strong><p>${escape(step.detail)}</p></div>`).join("")}</div><div class="usage-design-screen">${image(media.src, media.alt)}</div></section>`;
  }
  const board = (className: string, html: string) =>
    `<div class="evidence-board ${className}"><div class="board-content">${html}</div></div>`;

  if (media.presentation === "park-tour" && media.videoSrc && media.tour) {
    const steps = media.tour.steps
      .map(
        (step) =>
          `<li><strong>${escape(step.title)}</strong><p>${escape(step.detail)}</p></li>`,
      )
      .join("");
    return `<div class="park-tour"><div class="park-tour-copy"><span>${escape(media.tour.intro)}</span><ol>${steps}</ol></div>${renderVideo(media.videoSrc, media.src, media.alt, { prefix, className: "gallery-motion", attributes: "data-gallery-video" })}</div>`;
  }

  if (media.presentation === "weibo-event" && media.secondarySrc) {
    return `<div class="weibo-event-story">
      <figure class="weibo-event-person">${image(media.secondarySrc, "本人参与网络普法联盟活动的现场照片")}<figcaption>网络普法联盟 · 活动现场</figcaption></figure>
      <figure class="weibo-event-scene">${image(media.tertiarySrc ?? "./media/weibo/content-event-original.png", "法治题材影视内容活动现场")}<figcaption>法治内容 · 跨领域联动</figcaption></figure>
      <section class="weibo-event-results" aria-label="e法之光话题数据"><p>#e法之光#</p><div><strong>2022.3<small> 万</small></strong><span>阅读量</span></div><dl><div><dt>讨论</dt><dd>4,535</dd></div><div><dt>互动</dt><dd>1.3 万</dd></div><div><dt>热搜最高</dt><dd>第 3 位</dd></div><div><dt>在榜时长</dt><dd>31 分钟</dd></div></dl></section>
    </div>`;
  }
  if (media.presentation === "weibo-portraits" && media.secondarySrc) {
    return `<div class="weibo-portrait-pair"><div class="weibo-portrait-panel">${image(media.src, media.alt)}<span>跨领域普法活动</span></div><div class="weibo-portrait-panel">${image(media.secondarySrc, "律师说法话题页：17.4 亿阅读、92.5 万讨论、423.2 万互动")}<span>律师说法话题运营</span></div>${media.tertiarySrc ? `<div class="weibo-portrait-panel">${image(media.tertiarySrc, "李浩源参与普法知识竞答的号召海报")}<span>KOL 普法内容联动</span></div>` : ""}</div>`;
  }
  if (media.presentation === "photo-series" && media.secondarySrc) {
    return `<div class="photo-series"><div class="photo-sheet">${image(media.src, media.alt)}</div><div class="photo-sheet">${image(media.secondarySrc, media.alt + "，第二组")}</div></div>`;
  }

  if (media.presentation === "photo-overview") {
    return board(
      "photo-overview",
      `
      <div class="photo-editorial">
        <h3>让作品被看见，<br />让喜欢产生连接。</h3>
        <p>毕业季 / 四季人像 / 氛围写真</p>
        <div class="editorial-number"><strong>100<span>+</span></strong><span>原创笔记<br />从定位到发布，独立完成</span></div>
        <div class="editorial-path"><span>发现需求</span><i>→</i><span>创作内容</span><i>→</i><span>约拍服务</span></div>
      </div>
      <div class="photo-contact-sheet photo-selected" aria-label="原创毕业季摄影作品">
        <div class="selected-photo selected-photo-blue">${image(media.src, media.alt)}</div>
        <div class="selected-photo selected-photo-light">${image(media.secondarySrc ?? asset("graduation-light.jpg"), "校园树影中的红裙人像摄影作品")}</div>
        <span class="contact-sheet-label">镜头里的光，也成为被看见的内容。</span>
      </div>`,
    );
  }
  if (media.presentation === "photo-performance") {
    return board(
      "photo-performance",
      `
      <header class="board-heading"><h3>一篇内容，连接更多人。</h3><p>代表笔记 · 曝光到观看，再到关注</p></header>
      <div class="photo-key-numbers"><div><span>曝光</span><strong>680,541</strong></div><div><span>观看</span><strong>205,538</strong></div></div>
      <div class="photo-stat-strip"><div><strong>18.9%</strong><span>封面点击率</span></div><div><strong>19.1<span> 秒</span></strong><span>平均观看时长</span></div><div><strong>67<span> 人</span></strong><span>新增粉丝</span></div><div><strong>20.5%</strong><span>完播率</span></div></div>
      <section class="photo-more-feedback" aria-label="另一篇笔记的内容反馈">
        <header><span>另一篇笔记</span><strong>封面与互动反馈</strong></header>
        <div><strong>24.6<span>%</span></strong><span>封面点击率</span><small>超过 91% 同类</small></div>
        <div><strong>1,394<span> 次</span></strong><span>互动</span><small>超过 99% 同类</small></div>
        <div><strong>17<span> 人</span></strong><span>新增粉丝</span><small>超过 95% 同类</small></div>
      </section>`,
    );
  }
  if (media.presentation === "photo-diagnosis") {
    return board(
      "photo-diagnosis",
      `
      <header class="board-heading"><h3>用数据理解，用户为什么停留。</h3></header>
      <div class="diagnosis-layout"><div class="diagnosis-figure"><div class="diagnosis-crop">${image(media.src, media.alt)}</div></div><div class="diagnosis-notes">
        <div><span>封面与选题</span><h4>找到点击理由</h4><p>结合封面、标题与同类表现，识别用户愿意点开的内容。</p></div>
        <div><span>开头与节奏</span><h4>理解用户停留</h4><p>观察前几秒留存和观看时长，调整作品出现的顺序。</p></div>
        <div class="diagnosis-opportunity"><span>互动与回应</span><h4>接住评论里的需求</h4><p>根据互动表现优化话题，引导交流，并回应拍摄与约拍问题。</p></div>
      </div></div>`,
    );
  }
  if (media.presentation === "photo-experiments") {
    return board(
      "photo-experiments",
      `
      <header class="board-heading"><h3>不同作品，留下不同的反馈。</h3></header>
      <div class="experiment-grid">
        <article><span class="experiment-label">另一篇代表笔记</span><strong>51.92<span> 万曝光</span></strong><p>12.70 万观看 · 封面点击率 24.5%</p><dl class="experiment-results"><div><dt>平均观看</dt><dd>19.9<span> 秒</span></dd></div><div><dt>新增粉丝</dt><dd>17<span> 人</span></dd></div></dl><span class="experiment-insight">从触达到观看，观察内容吸引力。</span></article>
        <article><span class="experiment-label">互动表现样本</span><strong>392<span> 次点赞</span></strong><p>2887 次播放</p><dl class="experiment-results"><div><dt>收藏</dt><dd>14<span> 次</span></dd></div><div><dt>分享</dt><dd>10<span> 次</span></dd></div></dl><span class="experiment-insight">把点赞、收藏与分享分开看。</span></article>
      </div><p class="board-footnote">逐篇复盘选题、封面与节奏，持续积累内容经验。</p>`,
    );
  }
  if (media.secondarySrc) {
    return `<div class="paired-media">${image(media.src, media.alt)}${image(media.secondarySrc, media.alt + "，第二幅")}</div>`;
  }
  if (media.videoSrc) {
    return renderVideo(media.videoSrc, media.src, media.alt, {
      prefix,
      className: "gallery-motion",
      attributes: "data-gallery-video",
    });
  }
  return image(media.src, media.alt);
}

let motionObserver: IntersectionObserver | undefined;
let evidenceObserver: IntersectionObserver | undefined;

export function observeGalleryMotion(): void {
  observeMedia();
  observeFeatureTours();
  evidenceObserver?.disconnect();
  evidenceObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) =>
        entry.target.classList.toggle(
          "is-evidence-visible",
          entry.isIntersecting && entry.intersectionRatio >= 0.4,
        ),
      );
    },
    { threshold: [0, 0.4] },
  );
  document
    .querySelectorAll(".evidence-board")
    .forEach((board) => evidenceObserver!.observe(board));
  motionObserver?.disconnect();
  const videos = document.querySelectorAll<HTMLVideoElement>(
    "[data-gallery-video]",
  );
  const reduceMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  motionObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const video = entry.target as HTMLVideoElement;
        const slide = video.closest<HTMLElement>(".gallery-slide");
        const active = !slide || slide.classList.contains("is-current");
        if (
          entry.isIntersecting &&
          entry.intersectionRatio >= 0.5 &&
          active &&
          !reduceMotion
        ) {
          video.muted = true;
          activateMedia(video);
          void video.play().catch(() => undefined);
        } else video.pause();
      });
    },
    { threshold: [0, 0.5] },
  );
  videos.forEach((video) => motionObserver!.observe(video));
}
