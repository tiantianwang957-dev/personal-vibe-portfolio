const reducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function animateArrival(
  element: HTMLElement | null,
  direction = 1,
): void {
  if (!element || reducedMotion() || !element.animate) return;
  element.getAnimations().forEach((animation) => animation.cancel());
  element.animate(
    [
      { opacity: 0.45, transform: `translateX(${direction * 18}px)` },
      { opacity: 1, transform: "translateX(0)" },
    ],
    { duration: 340, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  );
}

export function bindNavigationIndicator(nav: HTMLElement) {
  const indicator = document.createElement("span");
  indicator.className = "nav-indicator";
  indicator.setAttribute("aria-hidden", "true");
  nav.append(indicator);
  const sync = () => {
    const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active) return;
    const parent = nav.getBoundingClientRect();
    const bounds = active.getBoundingClientRect();
    indicator.style.transform = `translateX(${bounds.left - parent.left}px) scaleX(${bounds.width})`;
    nav.classList.add("has-indicator");
  };
  const observer = new ResizeObserver(sync);
  observer.observe(nav);
  return {
    sync,
    destroy: () => {
      observer.disconnect();
      indicator.remove();
    },
  };
}

/** Keep one scroll surface, an interruptible dialog, and its reading location together. */
export function bindCaseDialog(dialog: HTMLDialogElement) {
  const shell = dialog.querySelector<HTMLElement>(".dialog-shell")!;
  const progress = dialog.querySelector<HTMLElement>(
    ".dialog-reading-progress span",
  );
  let animation: Animation | undefined;
  let revision = 0;
  let frame = 0;

  const syncReading = () => {
    frame = 0;
    if (!dialog.open) return;
    const range = shell.scrollHeight - shell.clientHeight;
    if (progress)
      progress.style.transform = `scaleX(${range > 0 ? Math.min(1, Math.max(0, shell.scrollTop / range)) : 1})`;
    const articles = [
      ...shell.querySelectorAll<HTMLElement>(".case-study-section"),
    ];
    const readingLine =
      shell.getBoundingClientRect().top + shell.clientHeight * 0.3;
    let current = articles[0];
    for (const article of articles) {
      if (article.getBoundingClientRect().top <= readingLine) current = article;
    }
    shell
      .querySelectorAll<HTMLAnchorElement>(".case-study-nav nav a")
      .forEach((link) => {
        if (link.hash === `#${current?.id}`)
          link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
  };
  const onScroll = () => {
    if (!frame) frame = requestAnimationFrame(syncReading);
  };
  const reset = () => {
    revision++;
    animation?.cancel();
    animation = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    document.documentElement.classList.remove("case-is-open");
  };
  const open = (trigger?: HTMLElement) => {
    revision++;
    animation?.cancel();
    if (!dialog.open) dialog.showModal();
    document.documentElement.classList.add("case-is-open");
    shell.scrollTop = 0;
    if (trigger) {
      const origin = trigger.getBoundingClientRect();
      const bounds = dialog.getBoundingClientRect();
      dialog.style.transformOrigin = `${Math.max(0, Math.min(bounds.width, origin.left + origin.width / 2 - bounds.left))}px ${Math.max(0, Math.min(bounds.height, origin.top - bounds.top))}px`;
    }
    if (!reducedMotion() && dialog.animate) {
      animation = dialog.animate(
        [
          { opacity: 0, transform: "translateY(14px) scale(.97)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
      );
    }
    onScroll();
  };
  const close = () => {
    if (!dialog.open) return;
    const ticket = ++revision;
    const opacity = getComputedStyle(dialog).opacity;
    const transform = getComputedStyle(dialog).transform;
    animation?.cancel();
    if (reducedMotion() || !dialog.animate) {
      dialog.close();
      return;
    }
    animation = dialog.animate(
      [
        { opacity, transform },
        { opacity: 0, transform: "translateY(8px) scale(.985)" },
      ],
      {
        duration: 180,
        easing: "cubic-bezier(0.55, 0, 1, 0.45)",
        fill: "forwards",
      },
    );
    void animation.finished.then(
      () => {
        if (revision === ticket && dialog.open) dialog.close();
      },
      () => undefined,
    );
  };
  const onCancel = (event: Event) => {
    event.preventDefault();
    close();
  };
  const onNavigation = (event: Event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>(
      ".case-study-nav nav a",
    );
    if (!link) return;
    const article = [
      ...shell.querySelectorAll<HTMLElement>(".case-study-section"),
    ].find((entry) => `#${entry.id}` === link.hash);
    if (!article) return;
    event.preventDefault();
    shell.scrollTo({
      top:
        shell.scrollTop +
        article.getBoundingClientRect().top -
        shell.getBoundingClientRect().top -
        24,
      behavior: reducedMotion() ? "instant" : "smooth",
    });
  };
  shell.addEventListener("scroll", onScroll, { passive: true });
  shell.addEventListener("click", onNavigation);
  dialog.addEventListener("cancel", onCancel);
  dialog.addEventListener("close", reset);
  return {
    open,
    close,
    destroy() {
      reset();
      shell.removeEventListener("scroll", onScroll);
      shell.removeEventListener("click", onNavigation);
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", reset);
    },
  };
}
