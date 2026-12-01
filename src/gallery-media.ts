import type { GalleryItem } from "./data/content";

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
  const image = (file: string, alt: string, className = "") =>
    `<img class="${className}" src="${prefix}${escape(file)}" alt="${escape(alt)}" loading="${eager ? "eager" : "lazy"}" decoding="async" draggable="false" />`;
  const asset = (name: string) => `./media/photography/${name}`;
  const board = (className: string, html: string) =>
    `<div class="evidence-board ${className}"><div class="board-content">${html}</div></div>`;

  if (media.presentation === "weibo-event" && media.secondarySrc) {
    return `<div class="weibo-event-pair"><div class="weibo-event-data">${image(media.src, "e法之光话题数据：2022.3 万阅读，热搜第 3 位")}</div>${image(media.secondarySrc, "本人参与网络普法联盟活动的现场照片", "weibo-event-portrait")}</div>`;
  }
  if (media.presentation === "weibo-portraits" && media.secondarySrc) {
    return `<div class="weibo-portrait-pair"><div class="weibo-portrait-panel">${image(media.src, media.alt)}<span>跨领域联合普法活动</span></div><div class="weibo-portrait-panel">${image(media.secondarySrc, "律师说法话题页：17.4 亿阅读、92.5 万讨论、423.2 万互动")}<span>律师说法 · 话题运营数据</span></div></div>`;
  }
  if (media.presentation === "weibo-slide") {
    return `<div class="weibo-slide-page">${image(media.src, media.alt)}</div>`;
  }

  if (media.presentation === "photo-overview") {
    return board(
      "photo-overview",
      `
      <div class="photo-editorial">
        <span class="board-eyebrow">PHOTOGRAPHY · CONTENT · GROWTH</span>
        <h3>让作品被看见，<br />让喜欢产生连接。</h3>
        <p>毕业季人像 / 户外写真 / 演出记录</p>
        <div class="editorial-number"><strong>100<span>+</span></strong><span>原创笔记<br />从定位到发布，独立完成</span></div>
        <div class="editorial-path"><span>发现需求</span><i>→</i><span>创作内容</span><i>→</i><span>约拍服务</span></div>
      </div>
      <div class="photo-contact-sheet" aria-label="原创摄影作品拼贴">
        <div class="photo-crop crop-graduation">${image(asset("works-original.jpg"), "毕业季双人人像")}</div>
        <div class="photo-crop crop-forest">${image(asset("works-original.jpg"), "森林光影写真")}</div>
        <div class="photo-crop crop-portrait">${image(asset("works-original.jpg"), "校园毕业人像")}</div>
        <span class="contact-sheet-label">SELECTED WORKS / 原创摄影</span>
      </div>`,
    );
  }
  if (media.presentation === "photo-performance") {
    return board(
      "photo-performance",
      `
      <header class="board-heading"><span class="board-eyebrow">ONE NOTE · REAL RESPONSE</span><h3>一篇内容，连接更多人。</h3><p>代表笔记 · 曝光到观看，再到关注</p></header>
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
      <header class="board-heading"><span class="board-eyebrow">READ THE SIGNALS</span><h3>用数据理解，用户为什么停留。</h3></header>
      <div class="diagnosis-layout"><div class="diagnosis-figure">${image(media.src, media.alt)}</div><div class="diagnosis-notes">
        <div><span>封面吸引</span><strong>19.1%</strong><p>封面点击率<br />高于同类中位数 10.1%</p></div>
        <div><span>开头留存</span><strong>76.6%</strong><p>5 秒完播率<br />开头吸引力较好</p></div>
        <div class="diagnosis-opportunity"><span>下一步优化</span><strong>5.8%</strong><p>互动率有提升空间<br />加强评论话题与回应</p></div>
      </div></div>`,
    );
  }
  if (media.presentation === "photo-experiments") {
    return board(
      "photo-experiments",
      `
      <header class="board-heading"><span class="board-eyebrow">MORE THAN ONE HIT</span><h3>不同作品，留下不同的反馈。</h3></header>
      <div class="experiment-grid">
        <article><span class="experiment-label">另一篇代表笔记</span><strong>51.92<span> 万曝光</span></strong><p>12.70 万观看 · 封面点击率 24.5%</p>${image(asset("second-note.png"), "另一篇笔记的 519217 曝光、126972 观看和 24.5% 点击率")}</article>
        <article><span class="experiment-label">互动表现样本</span><strong>392<span> 次点赞</span></strong><p>2887 次播放 · 14 次收藏 · 10 次分享</p>${image(asset("engagement.png"), "一篇内容的播放和点赞收藏数据")}</article>
      </div><p class="board-footnote">逐篇复盘选题、封面与节奏，持续积累内容经验。</p>`,
    );
  }
  if (media.secondarySrc) {
    return `<div class="paired-media">${image(media.src, media.alt)}${image(media.secondarySrc, media.alt + "，第二幅")}</div>`;
  }
  if (media.videoSrc) {
    return `<video class="gallery-motion" data-gallery-video src="${prefix}${escape(media.videoSrc)}" poster="${prefix}${escape(media.src)}" muted loop playsinline preload="none" aria-label="${escape(media.alt)}"></video>`;
  }
  return image(media.src, media.alt);
}

let motionObserver: IntersectionObserver | undefined;

export function observeGalleryMotion(): void {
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
          void video.play().catch(() => undefined);
        } else video.pause();
      });
    },
    { threshold: [0, 0.5] },
  );
  videos.forEach((video) => motionObserver!.observe(video));
}
