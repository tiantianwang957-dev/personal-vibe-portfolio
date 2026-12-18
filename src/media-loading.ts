import imageManifest from "./data/image-manifest.json";
import {
  hisenseTour,
  usageTour,
  photographyCollections,
} from "./data/showcase";
/** Promote only visible media; hidden slides and tour steps never compete for bandwidth. */
let observer: IntersectionObserver | undefined;
const bound = new WeakSet<Element>();
let resizeTimer: ReturnType<typeof setTimeout> | undefined;
if (typeof window !== "undefined")
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      document
        .querySelectorAll<HTMLImageElement>("img[data-auto-size][src]")
        .forEach((image) => {
          if (mediaIsVisible(image)) fitImageSize(image);
        });
    }, 160);
  });

// A portrait contained in a wide stage only needs pixels for the painted image.
function fitImageSize(image: HTMLImageElement): void {
  if (!image.hasAttribute("data-auto-size")) return;
  const rect = image.getBoundingClientRect();
  const slotWidth = image.clientWidth || rect.width;
  const slotHeight = image.clientHeight || rect.height;
  if (slotWidth <= 0) return;
  const sourceWidth = Number(image.getAttribute("width"));
  const sourceHeight = Number(image.getAttribute("height"));
  const contained = getComputedStyle(image).objectFit === "contain";
  const width =
    contained && sourceWidth > 0 && sourceHeight > 0 && slotHeight > 0
      ? Math.min(slotWidth, (slotHeight * sourceWidth) / sourceHeight)
      : slotWidth;
  // Phone screens often report DPR 3-4; 2x is enough for these preview slots.
  // The in-page viewer can request the largest display size on demand.
  const dpr = window.devicePixelRatio || 1;
  const sizes = `${Math.ceil((width * Math.min(dpr, 2)) / dpr)}px`;
  if (image.sizes !== sizes) image.sizes = sizes;
}

export function mediaIsVisible(element: Element, margin = 0): boolean {
  if (element.closest('[aria-hidden="true"], [inert], [hidden]')) return false;
  const dialog = element.closest("dialog");
  if (dialog && !dialog.open) return false;
  const rect = element.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom > -margin &&
    rect.top < window.innerHeight + margin &&
    rect.right > 0 &&
    rect.left < window.innerWidth
  );
}

function bindImage(image: HTMLImageElement): void {
  if (bound.has(image)) return;
  bound.add(image);
  let retried = false;
  const retry = () => {
    image.dataset.mediaState = "loading";
    image.parentElement?.querySelector("[data-media-retry]")?.remove();
    const src = image.getAttribute("src"),
      srcset = image.getAttribute("srcset");
    image.removeAttribute("src");
    image.removeAttribute("srcset");
    if (srcset) image.srcset = srcset;
    if (src) image.src = src;
  };
  const ready = () => {
    image.dataset.mediaState = "ready";
    image.parentElement?.querySelector("[data-media-retry]")?.remove();
    image.dispatchEvent(new CustomEvent("mediaready", { bubbles: true }));
    if (image.closest(".studio-board")) warmHome();
    const gallery = image.closest<HTMLElement>(".case-gallery");
    if (gallery && mediaIsVisible(image)) warmNextGallery(gallery);
  };
  image.addEventListener("load", ready);
  const fail = () => {
    image.dataset.mediaState = "error";
    const parent = image.parentElement;
    if (!parent || parent.querySelector("[data-media-retry]")) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "media-retry";
    button.dataset.mediaRetry = "";
    button.textContent = "图片未加载，点此重试";
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      retry();
    });
    parent.append(button);
    if (!retried && navigator.onLine) {
      retried = true;
      setTimeout(() => {
        if (
          image.dataset.mediaState === "error" &&
          image.isConnected &&
          mediaIsVisible(image)
        )
          retry();
      }, 1000);
    }
  };
  image.addEventListener("error", fail);
  if (image.complete && !image.naturalWidth && image.currentSrc) fail();
  // Cached images are already ready; do not synchronously re-enter tour timers.
  if (image.complete && image.naturalWidth > 0)
    image.dataset.mediaState = "ready";
}

function bindVideo(video: HTMLVideoElement): void {
  if (bound.has(video)) return;
  bound.add(video);
  const showCover = () => video.parentElement?.classList.remove("is-playing");
  video.addEventListener("playing", () => {
    const reveal = () => {
      if (!video.error && (!video.paused || video.readyState >= 2))
        video.parentElement?.classList.add("is-playing");
    };
    if (typeof video.requestVideoFrameCallback === "function")
      video.requestVideoFrameCallback(reveal);
    else video.parentElement?.classList.add("is-playing");
  });
  video.addEventListener("error", showCover);
  video.addEventListener("emptied", showCover);
}

export function activateMedia(root: Element): void {
  const elements = [root, ...root.querySelectorAll("img, video")];
  for (const element of elements) {
    if (element.closest('[aria-hidden="true"], [inert], [hidden]')) continue;
    if (element instanceof HTMLImageElement) {
      bindImage(element);
      if (!element.dataset.src) continue;
      element.dataset.mediaState = "loading";
      fitImageSize(element);
      if (element.classList.contains("video-cover"))
        element.fetchPriority = "high";
      if (element.dataset.srcset) element.srcset = element.dataset.srcset;
      element.src = element.dataset.src;
      delete element.dataset.src;
      delete element.dataset.srcset;
    } else if (element instanceof HTMLVideoElement) {
      bindVideo(element);
      if (element.dataset.src) {
        // A slow poster must not serialize or block the first video request.
        const compact = window.innerWidth <= 760;
        element.preload = "auto";
        element.src =
          (compact && element.dataset.srcSmall) || element.dataset.src;
        delete element.dataset.src;
        delete element.dataset.srcSmall;
      }
    }
  }
}

export function visibleMediaReady(root: Element): boolean {
  return [...root.querySelectorAll<HTMLImageElement>("img")]
    .filter((image) => {
      if (image.closest('[aria-hidden="true"], [inert], [hidden]'))
        return false;
      // Only the wide diagram or the compact stage is displayed at once.
      if (image.closest(".business-chain") && !image.getClientRects().length)
        return false;
      // A snap panel outside the strip is deferred, so waiting for it would
      // prevent both autoplay and warming the next original.
      const strip = image.closest<HTMLElement>("[data-native-scroll]");
      if (!strip || strip.scrollWidth <= strip.clientWidth + 1) return true;
      const bounds = strip.getBoundingClientRect();
      const rect = image.getBoundingClientRect();
      return rect.right > bounds.left + 1 && rect.left < bounds.right - 1;
    })
    .every((image) => image.complete && image.naturalWidth > 0);
}

export function observeMedia(): void {
  observer?.disconnect();
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && mediaIsVisible(entry.target, 120))
          activateMedia(entry.target);
      }
    },
    { rootMargin: "120px 0px", threshold: 0 },
  );
  document
    .querySelectorAll<HTMLImageElement | HTMLVideoElement>("img, video")
    .forEach((element) => {
      if (element instanceof HTMLImageElement) bindImage(element);
      else bindVideo(element);
      if (mediaIsVisible(element, 120)) activateMedia(element);
      observer!.observe(element);
    });
}

// Speculative work never attaches a source to a hidden video or slide.
const warmed = new Set<string>();
const maxWarmBytes = 210_000;
const smallFiles = new Set(
  Object.values(imageManifest).flatMap((info) =>
    info.variants
      .filter((item) => item.bytes <= maxWarmBytes)
      .map((item) => item.src),
  ),
);
const timers = new WeakMap<Element, ReturnType<typeof setTimeout>>();
type Variant = { src: string; width: number; bytes: number };
const variants: Record<string, { variants: Variant[] }> = imageManifest;

export function canWarm() {
  const connection = (
    navigator as Navigator & {
      connection?: {
        saveData?: boolean;
        effectiveType?: string;
        downlink?: number;
      };
    }
  ).connection;
  return (
    !document.hidden &&
    !connection?.saveData &&
    !connection?.effectiveType?.includes("2g") &&
    (connection?.downlink ?? 10) >= 1
  );
}

function variant(src: string, width: number, prefix = "") {
  const list = variants[src]?.variants;
  const target = width * Math.min(devicePixelRatio || 1, 2);
  const pick = list?.find((v) => v.width >= target) ?? list?.at(-1);
  return pick && pick.bytes <= maxWarmBytes ? prefix + pick.src : undefined;
}

// Keep only URLs. The browser handles normal HTTP caching and eviction.
async function warm(urls: (string | undefined)[], active: () => boolean) {
  // One pair at a time: overlap request latency, but recheck navigation
  // before starting the next pair. Never preload the video itself.
  for (let i = 0; i < urls.length; i += 2) {
    if (!active() || !canWarm()) return;
    await Promise.all(
      urls.slice(i, i + 2).map(async (url) => {
        if (!url || warmed.has(url)) return;
        warmed.add(url);
        const image = new Image();
        image.fetchPriority = "low";
        image.decoding = "async";
        image.src = url;
        try {
          await image.decode();
        } catch {
          warmed.delete(url);
        }
      }),
    );
  }
}

function afterReady(root: HTMLElement, task: () => void) {
  clearTimeout(timers.get(root));
  if (!canWarm()) return;
  timers.set(
    root,
    setTimeout(() => {
      if (
        root.isConnected &&
        canWarm() &&
        mediaIsVisible(root) &&
        visibleMediaReady(root)
      )
        task();
    }, 350),
  );
}

function albumUrls(index: number, width: number, prefix = "") {
  return photographyCollections[index]!.photos.map((photo) =>
    variant(photo.src, width, prefix),
  );
}

export function warmHome() {
  const board = document.querySelector<HTMLElement>(".studio-board");
  if (!board) return;
  const active = () =>
    mediaIsVisible(board) && !document.querySelector("dialog[open]");
  afterReady(board, () => {
    const width = Math.min(innerWidth - 64, 760);
    const posters = [hisenseTour, usageTour].map((t) =>
      variant(t.steps[0]!.src, width),
    );
    // Estimate the mobile dialog padding or desktop two-column portrait slot.
    const album = albumUrls(
      0,
      innerWidth <= 600
        ? innerWidth - 48
        : Math.min(530, (innerHeight - 290) * 0.67, (innerWidth - 120) / 2),
    );
    void warm(
      document.body.dataset.edition === "life"
        ? [...album, ...posters]
        : [...posters, ...album],
      active,
    );
  });
}

export function warmAlbum(stage: HTMLElement, index: number, prefix = "") {
  const current = stage.firstElementChild;
  afterReady(stage, () => {
    const image = stage.querySelector("img");
    if (!image?.clientWidth) return;
    void warm(
      albumUrls(
        (index + 1) % photographyCollections.length,
        image.clientWidth,
        prefix,
      ),
      () => stage.firstElementChild === current && mediaIsVisible(stage),
    );
  });
}

function pendingSources(root: Element | null | undefined) {
  if (!root) return [];
  return [...root.querySelectorAll<HTMLImageElement>("img[data-srcset]")]
    .filter(
      (image) =>
        !image.closest('[data-tour-frame][aria-hidden="true"]') ||
        root.matches("[data-tour-frame]"),
    )
    .slice(0, 2)
    .map((image) => {
      fitImageSize(image);
      const candidates = image.dataset.srcset!.split(", ");
      if (!image.sizes.endsWith("px")) return;
      const target = parseFloat(image.sizes) * devicePixelRatio;
      const candidate =
        candidates.find((c) => parseInt(c.split(" ")[1]!) >= target) ??
        candidates.at(-1);
      const url = candidate?.split(" ")[0];
      return url && smallFiles.has(url) ? url : undefined;
    });
}

export function warmNextGallery(gallery: HTMLElement) {
  const current = gallery.querySelector<HTMLElement>(
    ".gallery-slide.is-current",
  );
  if (!current) return;
  const active = () =>
    current.classList.contains("is-current") &&
    current.isConnected &&
    mediaIsVisible(current) &&
    !document.querySelector("dialog[open]");
  afterReady(current, () => {
    const step = current.querySelector(".feature-frame.is-current");
    const next =
      current.nextElementSibling ?? gallery.querySelector(".gallery-slide");
    const sources = [
      ...pendingSources(step?.nextElementSibling),
      ...pendingSources(next),
    ];
    if (gallery.dataset.gallery === "weibo")
      sources.unshift(
        variant(
          "./media/photography/account-notes-campus.webp",
          Math.min(230, gallery.clientHeight * 0.36),
        ),
      );
    if (gallery.dataset.gallery === "aigc")
      sources.push(variant(usageTour.steps[0]!.src, gallery.clientWidth));
    if (gallery.dataset.gallery === "usage-platform")
      sources.push(
        variant(
          "./media/pocket-park/app-walkthrough-poster.jpg",
          Math.min(260, gallery.clientWidth),
        ),
      );
    sources.unshift(
      ...pendingSources(current.querySelector("[data-native-scroll]")),
    );
    void warm(
      sources.filter((url) => url && !warmed.has(url)).slice(0, 2),
      () => active() && (!step || step.classList.contains("is-current")),
    );
  });
}
