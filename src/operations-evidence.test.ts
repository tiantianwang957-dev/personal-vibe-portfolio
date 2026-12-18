// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { bindEvidenceStrips } from "./operations-evidence";
import { getItem } from "./data/content";
import { renderGalleryMedia } from "./gallery-media";

describe("readable operations evidence", () => {
  it("keeps four distinct Weibo pages with native creator and account evidence", () => {
    const gallery = getItem("weibo")!.gallery!;
    expect(gallery).toHaveLength(4);
    const html = gallery.map((media) => renderGalleryMedia(media)).join("");
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelector("[data-feature-tour]")).toBeNull();
    expect(html).not.toContain("ppt-creators-original");
    expect(html).not.toContain("ppt-operations-original");
    expect(
      doc.querySelector(".native-creators .native-copy")!.textContent,
    ).toContain("100");
    expect(
      doc.querySelector(".native-roster")!.querySelectorAll("img"),
    ).toHaveLength(5);
    expect(doc.querySelectorAll(".native-campaign-pair img")).toHaveLength(2);
    expect(doc.querySelector(".native-metrics")!.textContent).toContain("50");
    expect(doc.querySelector(".native-account footer")!.textContent).toContain(
      "话题累计数据",
    );
    expect(doc.querySelector(".native-account footer")!.textContent).toContain(
      "阶段变化",
    );
  });
  it("keeps all three complete account screenshots on one slide", () => {
    const gallery = getItem("photography")!.gallery!;
    expect(gallery).toHaveLength(4);
    const html = renderGalleryMedia(gallery[0]!);
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelectorAll(".account-screens img")).toHaveLength(3);
    expect(doc.querySelectorAll(".account-screens figcaption")).toHaveLength(3);
    expect(
      doc.querySelectorAll(".account-screens [data-view-image]"),
    ).toHaveLength(3);
    expect(doc.querySelector(".account-screens a")).toBeNull();
    expect(html).not.toContain("-cover.webp");
    expect(html).not.toContain("works-original");
    expect(doc.querySelector("[data-feature-tour]")).toBeNull();
    expect(gallery.slice(1).map((media) => media.presentation)).toEqual([
      "photo-performance",
      "photo-diagnosis",
      "photo-experiments",
    ]);
    for (const image of doc.querySelectorAll("img"))
      expect(image.getAttribute("src")).toBeNull();
  });
  it.each([
    ["weibo", 1],
    ["photography", 0],
  ] as const)(
    "keeps all three %s originals in a single snap strip",
    (id, index) => {
      const host = document.createElement("div");
      const media = getItem(id)!.gallery![index]!;
      host.innerHTML = renderGalleryMedia(media, ".");
      const strip = host.querySelector<HTMLElement>("[data-native-scroll]")!;
      const buttons = host.querySelectorAll<HTMLButtonElement>(
        ".evidence-choices button",
      );
      expect(buttons).toHaveLength(3);
      expect(strip.querySelector("a, [download]")).toBeNull();
      expect(strip.querySelectorAll("[data-view-image]")).toHaveLength(3);
      for (const image of strip.querySelectorAll<HTMLImageElement>("img"))
        expect(image.dataset.src).toMatch(/^\.\.\/media\//);
      expect(strip.querySelectorAll("img[data-src]")).toHaveLength(3);
      Object.defineProperties(strip, {
        clientWidth: { value: 300 },
        scrollWidth: { value: 924 },
      });
      const scroll = vi.spyOn(strip, "scrollTo").mockImplementation(() => {});
      bindEvidenceStrips(host);
      bindEvidenceStrips(host);
      buttons[2]!.click();
      expect(scroll).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledWith(
        expect.objectContaining({ left: 624 }),
      );
      strip.scrollLeft = 624;
      strip.dispatchEvent(new Event("scroll"));
      expect(buttons[2]!.getAttribute("aria-pressed")).toBe("true");
      strip.scrollLeft = 312;
      strip.dispatchEvent(new Event("scroll"));
      expect(buttons[1]!.getAttribute("aria-pressed")).toBe("true");
      expect(buttons[2]!.getAttribute("aria-pressed")).toBe("false");
      const arrow = new KeyboardEvent("keydown", {
        key: "ArrowLeft",
        bubbles: true,
        cancelable: true,
      });
      buttons[1]!.dispatchEvent(arrow);
      expect(arrow.defaultPrevented).toBe(true);
      expect(scroll).toHaveBeenLastCalledWith(
        expect.objectContaining({ left: 0 }),
      );
    },
  );
});
