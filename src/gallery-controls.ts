type GalleryControls = {
  disabled: () => boolean;
  fallback: () => HTMLElement | undefined;
  navigate: (gallery: HTMLElement, direction: number) => void;
  interact: (gallery: HTMLElement) => void;
};

/** Route input to the gallery under the pointer, including cases in a scrolling layout. */
export function bindGalleryControls(options: GalleryControls): () => void {
  let hovered: HTMLElement | undefined;
  let wheelGallery: HTMLElement | undefined;
  let accumulated = 0;
  let direction = 0;
  let locked = false;
  let releaseTimer: ReturnType<typeof setTimeout> | undefined;

  const belongsToCurrentPanel = (gallery: HTMLElement | undefined) =>
    gallery?.isConnected &&
    gallery.closest("[data-panel]")?.classList.contains("is-active");
  const fromTarget = (target: EventTarget | null) => {
    const gallery =
      target instanceof Element
        ? (target.closest<HTMLElement>("[data-gallery]") ?? undefined)
        : undefined;
    return belongsToCurrentPanel(gallery) ? gallery : undefined;
  };
  const onPointerOver = (event: PointerEvent) => {
    hovered = fromTarget(event.target);
  };
  const onWheel = (event: WheelEvent) => {
    if (options.disabled() || event.ctrlKey || event.metaKey) return;
    const strip =
      event.target instanceof Element
        ? event.target.closest<HTMLElement>("[data-native-scroll]")
        : null;
    if (strip && strip.scrollWidth > strip.clientWidth + 2) return;
    const gallery = fromTarget(event.target);
    if (!gallery) return;
    const raw =
      Math.abs(event.deltaY) >= Math.abs(event.deltaX)
        ? event.deltaY
        : event.deltaX;
    if (!raw) return;
    const nextDirection = Math.sign(raw);
    if (wheelGallery !== gallery || nextDirection !== direction) {
      accumulated = 0;
      locked = false;
    }
    wheelGallery = gallery;
    direction = nextDirection;
    hovered = gallery;
    event.preventDefault();
    event.stopPropagation();
    options.interact(gallery);
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => {
      locked = false;
      accumulated = 0;
    }, 240);
    if (locked) return;
    accumulated +=
      raw * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 320 : 1);
    if (Math.abs(accumulated) < 8) return;
    locked = true;
    accumulated = 0;
    options.navigate(gallery, nextDirection);
  };
  const onKey = (event: KeyboardEvent) => {
    if (
      options.disabled() ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const target = event.target instanceof Element ? event.target : undefined;
    if (
      target?.closest(
        'input, textarea, select, [contenteditable="true"], [role="textbox"]',
      )
    )
      return;
    const gallery =
      fromTarget(event.target) ??
      (belongsToCurrentPanel(hovered) ? hovered : undefined) ??
      options.fallback();
    if (!gallery) return;
    event.preventDefault();
    event.stopPropagation();
    options.interact(gallery);
    options.navigate(gallery, event.key === "ArrowRight" ? 1 : -1);
  };
  window.addEventListener("wheel", onWheel, { passive: false, capture: true });
  document.addEventListener("keydown", onKey);
  document.addEventListener("pointerover", onPointerOver);
  return () => {
    clearTimeout(releaseTimer);
    window.removeEventListener("wheel", onWheel, true);
    document.removeEventListener("keydown", onKey);
    document.removeEventListener("pointerover", onPointerOver);
  };
}
