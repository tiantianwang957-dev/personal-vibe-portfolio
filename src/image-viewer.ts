import "./styles/image-viewer.css";
import { activateMedia } from "./media-loading";

/** Prevent browser actions on media without swallowing scroll, selection of
 *  surrounding text, or taps on the actual project and profile links. */
function protectMedia(event: Event) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (
    target.closest("img, video, [data-view-image], .image-canvas") ||
    target.querySelector(":scope > img, :scope > video")
  ) {
    event.preventDefault();
  }
}

function openImage(trigger: HTMLButtonElement) {
  const source = trigger.parentElement?.querySelector("img");
  if (!source || document.querySelector(".image-viewer[open]")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "image-viewer";
  dialog.setAttribute("aria-label", "图片预览");
  dialog.innerHTML = `<div class="image-toolbar">
    <strong></strong>
    <button type="button" data-zoom aria-pressed="false">放大</button>
    <button type="button" data-dismiss autofocus aria-label="关闭图片预览">关闭 ×</button>
  </div><div class="image-scroll" tabindex="0"><div class="image-canvas"></div></div>`;
  dialog.querySelector("strong")!.textContent =
    trigger.closest("figure")?.querySelector("figcaption")?.textContent ||
    source.alt;
  const viewport = dialog.querySelector<HTMLElement>(".image-scroll")!;
  const canvas = dialog.querySelector<HTMLElement>(".image-canvas")!;
  const zoom = dialog.querySelector<HTMLButtonElement>("[data-zoom]")!;
  // Keep the responsive candidates. Ask for a larger rendition only in this
  // dialog, without navigating to a file or changing the gallery thumbnail.
  const image = new Image();
  image.alt = source.alt;
  image.draggable = false;
  image.decoding = "async";
  image.sizes = "100vw";
  image.dataset.src = source.dataset.src || source.src;
  const candidates = source.dataset.srcset || source.srcset;
  if (candidates) image.dataset.srcset = candidates;
  canvas.append(image);
  dialog.addEventListener("click", (event) => {
    const target = event.target as Element;
    if (target === dialog || target.closest("[data-dismiss]")) {
      dialog.close();
    } else if (target === canvas || target === zoom) {
      const enlarged = dialog.classList.toggle("is-zoomed");
      zoom.textContent = enlarged ? "还原" : "放大";
      zoom.setAttribute("aria-pressed", String(enlarged));
      image.sizes = enlarged ? "200vw" : "100vw";
      viewport.scrollLeft = enlarged
        ? target === canvas
          ? Math.max(0, 2 * event.offsetX - viewport.clientWidth / 2)
          : viewport.clientWidth / 2
        : 0;
      viewport.scrollTop =
        enlarged && target === canvas
          ? Math.max(0, 2 * event.offsetY - viewport.clientHeight / 2)
          : 0;
    }
  });
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  document.body.append(dialog);
  dialog.showModal();
  activateMedia(image);
}

export function bindImageViewer() {
  const onClick = (event: MouseEvent) => {
    if (event.defaultPrevented || !(event.target instanceof Element)) return;
    const trigger =
      event.target.closest<HTMLButtonElement>("[data-view-image]");
    if (trigger) openImage(trigger);
  };
  document.addEventListener("contextmenu", protectMedia, true);
  document.addEventListener("dragstart", protectMedia, true);
  document.addEventListener("click", onClick);
  return () => {
    document.removeEventListener("contextmenu", protectMedia, true);
    document.removeEventListener("dragstart", protectMedia, true);
    document.removeEventListener("click", onClick);
  };
}
