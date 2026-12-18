import { photographyCollections } from "./data/showcase";
import { bindCaseDialog } from "./portfolio-interactions";
import { escapeHtml as esc } from "./text-emphasis";
import { renderImage } from "./image-markup";
import { observeMedia, warmAlbum } from "./media-loading";

export function mountPhotographyPortfolio(
  options: {
    prefix?: string;
    ownerName?: string;
    onOpen?: () => void;
    onClose?: () => void;
  } = {},
) {
  const dialog = document.createElement("dialog");
  dialog.className = "case-dialog photography-dialog";
  dialog.setAttribute("aria-labelledby", "photography-dialog-title");
  dialog.innerHTML = `<div class="dialog-shell">
    <header class="photography-header"><div><span>${esc(options.ownerName ?? (document.body.dataset.edition === "life" ? "咸咸" : "王湉甜"))} · 镜头里的观察</span><h2 id="photography-dialog-title">摄影作品集</h2></div><button type="button" class="photography-close" data-photo-close aria-label="关闭摄影作品集">关闭 <span aria-hidden="true">×</span></button></header>
    <nav class="photography-tabs" aria-label="摄影主题">${photographyCollections.map((group, i) => `<button type="button" data-photo-group="${i}" aria-pressed="${i === 0}">${group.title}</button>`).join("")}</nav>
    <div class="photography-stage" data-photo-stage tabindex="0" aria-roledescription="轮播图" aria-label="摄影作品；使用左右方向键切换主题"></div>
    <footer class="photography-footer"><p data-photo-description></p><div><button type="button" data-photo-prev aria-label="上一组摄影作品">←</button><span data-photo-count></span><button type="button" data-photo-next aria-label="下一组摄影作品">→</button></div></footer>
  </div>`;
  document.body.append(dialog);
  const motion = bindCaseDialog(dialog);
  const stage = dialog.querySelector<HTMLElement>("[data-photo-stage]")!;
  stage.addEventListener("mediaready", () =>
    warmAlbum(stage, index, options.prefix),
  );
  const count = dialog.querySelector<HTMLElement>("[data-photo-count]")!;
  const description = dialog.querySelector<HTMLElement>(
    "[data-photo-description]",
  )!;
  let index = 0;
  let pointer: { id: number; x: number; y: number } | undefined;
  let wheelLocked = false;
  let wheelTimer: ReturnType<typeof setTimeout> | undefined;
  const render = (next: number) => {
    index =
      (next + photographyCollections.length) % photographyCollections.length;
    const collection = photographyCollections[index]!;
    stage.innerHTML = collection.photos
      .map(
        (photo) =>
          `<figure>${renderImage(photo.src, photo.title, { prefix: options.prefix, deferred: true })}<figcaption>${esc(photo.title)}</figcaption></figure>`,
      )
      .join("");
    observeMedia();
    warmAlbum(stage, index, options.prefix);
    description.textContent = collection.subtitle;
    count.textContent = `0${index + 1} / 0${photographyCollections.length}`;
    dialog
      .querySelectorAll<HTMLElement>("[data-photo-group]")
      .forEach((button, i) =>
        button.setAttribute("aria-pressed", String(i === index)),
      );
  };
  const onOpen = (event: Event) => {
    const trigger = (event.target as Element).closest<HTMLElement>(
      "[data-open-photography]",
    );
    if (!trigger) return;
    render(0);
    motion.open(trigger);
    observeMedia();
    options.onOpen?.();
  };
  const onClick = (event: Event) => {
    const target = event.target as Element;
    if (target === dialog || target.closest("[data-photo-close]"))
      motion.close();
    if (target.closest("[data-photo-prev]")) render(index - 1);
    if (target.closest("[data-photo-next]")) render(index + 1);
    const tab = target.closest<HTMLElement>("[data-photo-group]");
    if (tab) render(Number(tab.dataset.photoGroup));
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      event.stopPropagation();
      render(index + (event.key === "ArrowRight" ? 1 : -1));
    }
  };
  const onWheel = (event: WheelEvent) => {
    if (event.ctrlKey || event.metaKey) return;
    if (
      window.matchMedia("(max-width: 600px)").matches &&
      Math.abs(event.deltaY) >= Math.abs(event.deltaX)
    )
      return;
    const delta =
      Math.abs(event.deltaX) > Math.abs(event.deltaY)
        ? event.deltaX
        : event.deltaY;
    if (Math.abs(delta) < 8) return;
    event.preventDefault();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      wheelLocked = false;
    }, 260);
    if (wheelLocked) return;
    wheelLocked = true;
    render(index + Math.sign(delta));
  };
  const onPointerDown = (event: PointerEvent) => {
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    stage.setPointerCapture?.(event.pointerId);
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x,
      dy = event.clientY - pointer.y;
    pointer = undefined;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy))
      render(index + (dx < 0 ? 1 : -1));
  };
  const onClose = () => {
    stage.innerHTML = "";
    pointer = undefined;
    wheelLocked = false;
    clearTimeout(wheelTimer);
    options.onClose?.();
  };
  document.addEventListener("click", onOpen);
  dialog.addEventListener("click", onClick);
  dialog.addEventListener("keydown", onKey);
  dialog.addEventListener("close", onClose);
  stage.addEventListener("wheel", onWheel, { passive: false });
  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointercancel", () => {
    pointer = undefined;
  });
  return {
    isOpen: () => dialog.open,
    destroy: () => {
      clearTimeout(wheelTimer);
      document.removeEventListener("click", onOpen);
      motion.destroy();
      dialog.remove();
    },
  };
}
