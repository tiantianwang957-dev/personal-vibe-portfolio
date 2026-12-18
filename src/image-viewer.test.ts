// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { getItems } from "./data/content";
import { renderGalleryMedia } from "./gallery-media";
import { renderImagePreview } from "./image-markup";
import { bindImageViewer } from "./image-viewer";

let unbind: (() => void) | undefined;
afterEach(() => {
  unbind?.();
  document.body.replaceChildren();
});

it("keeps image files out of all gallery links and download controls", () => {
  const cards = [...getItems("projects"), ...getItems("operations")];
  for (const prefix of ["", "."]) {
    const root = document.createElement("div");
    root.innerHTML = cards
      .flatMap((item) => item.gallery ?? [])
      .map((media) => renderGalleryMedia(media, prefix))
      .join("");
    expect(
      root.querySelector("a:has(img), [download], a[href*='/media/']"),
    ).toBeNull();
    expect(root.querySelectorAll("[data-view-image]").length).toBeGreaterThan(
      6,
    );
    expect(
      [...root.querySelectorAll("img")].every(
        (image) => image.getAttribute("draggable") === "false",
      ),
    ).toBe(true);
  }
});

it("limits native menus and drags to non-media targets, including late-inserted pictures", () => {
  unbind = bindImageViewer();
  document.body.innerHTML =
    '<p>可选择的项目说明</p><a href="#work">查看项目</a><figure><img alt="图片"></figure><video></video>';
  const send = (selector: string, name: string) =>
    document
      .querySelector(selector)!
      .dispatchEvent(new Event(name, { bubbles: true, cancelable: true }));
  for (const type of ["contextmenu", "dragstart"]) {
    for (const target of ["img", "figure", "video"])
      expect(send(target, type)).toBe(false);
    for (const target of ["p", "a"]) expect(send(target, type)).toBe(true);
  }
  expect(send("figure", "touchstart")).toBe(true);
  unbind();
  expect(send("img", "contextmenu")).toBe(true);
});

it("previews in the same page and zooms without modifying the source thumbnail", () => {
  unbind = bindImageViewer();
  document.body.innerHTML = renderImagePreview(
    "./media/photography/account-notes-campus.webp",
    "毕业季",
    "毕业季 · 校园人像",
    ".",
  );
  const frame = document.querySelector(".image-frame")!;
  const source = frame.querySelector("img")!;
  const open = frame.querySelector<HTMLButtonElement>("[data-view-image]")!;
  const original = source.outerHTML;
  open.click();
  const viewer = document.querySelector<HTMLDialogElement>("dialog[open]")!;
  expect(viewer.querySelector("img")?.srcset).toBe(source.dataset.srcset);
  expect(viewer.querySelector("a, [download]")).toBeNull();
  expect(viewer.querySelector("strong")?.textContent).toBe("毕业季 · 校园人像");
  const zoom = viewer.querySelector<HTMLButtonElement>("[data-zoom]")!;
  zoom.click();
  expect(zoom.getAttribute("aria-pressed")).toBe("true");
  expect(viewer.querySelector("img")?.sizes).toBe("200vw");
  zoom.click();
  expect(viewer.querySelector("img")?.sizes).toBe("100vw");
  viewer.querySelector<HTMLButtonElement>("[data-dismiss]")!.click();
  expect(viewer.open).toBe(false);
  expect(source.outerHTML).toBe(original);
});
