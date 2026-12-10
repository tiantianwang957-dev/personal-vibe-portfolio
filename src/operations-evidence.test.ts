// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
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
    expect(doc.querySelector(".creator-copy")!.textContent).toContain("100");
    expect(
      doc.querySelector(".creator-avatars")!.querySelectorAll("img"),
    ).toHaveLength(5);
    expect(doc.querySelector(".account-work")!.textContent).toContain("50");
    expect(doc.querySelector(".topic-totals")!.textContent).toContain(
      "话题累计数据",
    );
    expect(doc.querySelector(".account-change")!.textContent).toContain(
      "阶段变化",
    );
  });
  it("pairs newly supplied note covers with readable titles, separate from analytics", () => {
    const gallery = getItem("photography")!.gallery!;
    const html = gallery
      .slice(0, 2)
      .map((media) => renderGalleryMedia(media))
      .join("");
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelectorAll(".note-sample")).toHaveLength(4);
    expect(doc.querySelectorAll(".note-sample-copy h4")).toHaveLength(4);
    expect(html).not.toContain("works-original");
    expect(doc.querySelector("[data-feature-tour]")).toBeNull();
    expect(gallery.slice(2).map((media) => media.presentation)).toEqual([
      "photo-performance",
      "photo-diagnosis",
      "photo-experiments",
    ]);
    for (const image of doc.querySelectorAll("img"))
      expect(image.getAttribute("src")).toBeNull();
  });
});
