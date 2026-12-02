import { describe, expect, it } from "vitest";
import { renderBullet, renderEmphasis } from "./text-emphasis";

describe("readable emphasis without changing source copy", () => {
  it("escapes source text and highlighted text before inserting HTML", () => {
    const output = renderEmphasis('<img src=x> & "结果"', [
      { text: "<img src=x>", tone: "forest" },
    ]);
    expect(output).not.toContain("<img");
    expect(output).toContain("&lt;img src=x&gt;</mark> &amp; &quot;结果&quot;");
  });

  it("prefers the complete phrase without nesting shorter matches", () => {
    const output = renderEmphasis("AI 产品负责 AI 产品。", [
      { text: "AI", tone: "orange" },
      { text: "AI 产品", tone: "forest" },
    ]);
    expect(output.match(/<mark /g)).toHaveLength(2);
    expect(output.replace(/<[^>]*>/g, "")).toBe("AI 产品负责 AI 产品。");
    expect(output).not.toContain("is-orange");
  });

  it("handles punctuation in facts and preserves a labelled bullet", () => {
    const output = renderBullet("成果：10+ 款实体产品", [
      { text: "10+ 款实体产品", tone: "orange" },
    ]);
    expect(output).toContain(
      '<strong class="detail-bullet-label">成果</strong>：',
    );
    expect(output.replace(/<[^>]*>/g, "")).toBe("成果：10+ 款实体产品");
  });
});
