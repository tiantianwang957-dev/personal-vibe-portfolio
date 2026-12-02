export interface TextEmphasis {
  text: string;
  tone: "forest" | "orange" | "mustard";
}

export function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "'": "&#39;",
    '"': "&quot;",
  };
  return value.replace(/[&<>'"]/g, (character) => entities[character]!);
}

// Match source text once so overlapping phrases cannot create nested markup.
export function renderEmphasis(
  value: string,
  emphasis: readonly TextEmphasis[] = [],
): string {
  const tones = new Map(
    emphasis
      .filter(({ text }) => text.length > 0)
      .map(({ text, tone }) => [text, tone]),
  );
  if (!tones.size) return escapeHtml(value);
  const pattern = new RegExp(
    [...tones.keys()]
      .sort((a, b) => b.length - a.length)
      .map((text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|"),
    "gu",
  );
  let result = "";
  let cursor = 0;
  for (const match of value.matchAll(pattern)) {
    result += escapeHtml(value.slice(cursor, match.index));
    result += `<mark class="story-keyword is-${tones.get(match[0])}">${escapeHtml(match[0])}</mark>`;
    cursor = match.index + match[0].length;
  }
  return result + escapeHtml(value.slice(cursor));
}

export function renderBullet(
  value: string,
  emphasis: readonly TextEmphasis[],
): string {
  const label = /^([^：\n]{1,18})：(.*)$/u.exec(value);
  if (!label) return renderEmphasis(value, emphasis);
  return `<strong class="detail-bullet-label">${escapeHtml(label[1]!)}</strong>：${renderEmphasis(label[2]!, emphasis)}`;
}
