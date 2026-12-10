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
  const sizes = `${Math.ceil(width)}px`;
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
      // The poster gets the first network slot; video starts after its image is ready.
      const cover =
        element.parentElement?.querySelector<HTMLImageElement>(".video-cover");
      if (cover && !cover.complete) {
        if (!element.dataset.waitingForCover) {
          element.dataset.waitingForCover = "true";
          const resumeVideo = () => {
            delete element.dataset.waitingForCover;
            cover.removeEventListener("load", resumeVideo);
            cover.removeEventListener("error", resumeVideo);
            if (mediaIsVisible(element)) {
              activateMedia(element);
              if (
                !window.matchMedia("(prefers-reduced-motion: reduce)").matches
              )
                void element.play().catch(() => undefined);
            }
          };
          cover.addEventListener("load", resumeVideo, { once: true });
          cover.addEventListener("error", resumeVideo, { once: true });
        }
        continue;
      }
      if (element.dataset.src) {
        element.src = element.dataset.src;
        delete element.dataset.src;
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
