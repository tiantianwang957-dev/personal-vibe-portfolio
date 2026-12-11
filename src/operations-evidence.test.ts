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
    expect(doc.querySelectorAll(".account-screens a")).toHaveLength(3);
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
});
