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
  // The original remains available through the evidence link / photo viewer.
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
  const ready = () => {
    image.dataset.mediaState = "ready";
    const diagram = image.closest<HTMLAnchorElement>(".business-chain");
    if (diagram) void loadBusinessChain(diagram);
    image.parentElement?.querySelector("[data-media-retry]")?.remove();
    image.dispatchEvent(new CustomEvent("mediaready", { bubbles: true }));
  };
  image.addEventListener("load", ready);
  image.addEventListener("error", () => {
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
      image.dataset.mediaState = "loading";
      button.remove();
      // Reassign the same URL so the browser can retry without a stale query cache.
      const src = image.src,
        srcset = image.srcset;
      image.removeAttribute("src");
      image.removeAttribute("srcset");
      image.srcset = srcset;
      image.src = src;
    });
    parent.append(button);
  });
  // Cached images are already ready; do not synchronously re-enter tour timers.
  if (image.complete && image.naturalWidth > 0)
    image.dataset.mediaState = "ready";
}

// Preserve the quick preview until the original type outlines and artwork are ready.
let chainSource: Promise<string> | undefined;
async function loadBusinessChain(link: HTMLAnchorElement) {
  if (link.querySelector("svg")) return;
  try {
    chainSource ??= fetch(link.href).then((response) => {
      if (!response.ok) throw new Error("Diagram unavailable");
      return response.text();
    });
    const svg = new DOMParser().parseFromString(
      await chainSource,
      "image/svg+xml",
    ).documentElement;
    if (svg.localName !== "svg") throw new Error("Invalid diagram");
    link.replaceChildren(document.importNode(svg, true));
  } catch {
    chainSource = undefined;
    const preview = link.querySelector("img");
    if (preview) preview.sizes = "100vw";
  }
}

function bindVideo(video: HTMLVideoElement): void {
  if (bound.has(video)) return;
  bound.add(video);
  const showCover = () => video.parentElement?.classList.remove("is-playing");
  video.addEventListener("playing", () =>
    video.parentElement?.classList.add("is-playing"),
  );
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
    .filter(
      (image) => !image.closest('[aria-hidden="true"], [inert], [hidden]'),
    )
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

const warmed = new Set<string>();
let warmTimer: ReturnType<typeof setTimeout> | undefined;
/** Warm only the next slide's small images once the selected slide has loaded. */
export function warmNextGallery(gallery: HTMLElement): void {
  clearTimeout(warmTimer);
  const connection = (
    navigator as Navigator & {
      connection?: { saveData?: boolean; effectiveType?: string };
    }
  ).connection;
  if (connection?.saveData || /(^|-)2g$/.test(connection?.effectiveType ?? ""))
    return;
  const current = gallery.querySelector<HTMLElement>(
    ".gallery-slide.is-current",
  );
  if (!current) return;
  warmTimer = setTimeout(() => {
    if (!mediaIsVisible(current) || !visibleMediaReady(current)) return;
    const next =
      current.nextElementSibling ?? gallery.querySelector(".gallery-slide");
    // Do not prefetch tour frames or videos: only two first-frame images.
    const images = [
      ...(next?.querySelectorAll<HTMLImageElement>("img[data-src]") ?? []),
    ]
      .filter(
        (image) => !image.closest('[data-tour-frame][aria-hidden="true"]'),
      )
      .slice(0, 2);
    for (const image of images) {
      const candidates = (image.dataset.srcset ?? "").split(", ");
      fitImageSize(image);
      const target = parseFloat(image.sizes) * (window.devicePixelRatio || 1);
      const src =
        candidates
          .find(
            (candidate) =>
              Number(candidate.split(" ")[1]?.replace("w", "")) >= target,
          )
          ?.split(" ")[0] ??
        candidates.at(-1)?.split(" ")[0] ??
        image.dataset.src;
      if (!src || warmed.has(src)) continue;
      warmed.add(src);
      const preload = new Image();
      preload.fetchPriority = "low";
      preload.src = src;
    }
  }, 1200);
}
