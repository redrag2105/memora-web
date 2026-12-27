import type { gsap } from "@/lib/gsap-setup";

type Mark = {
  text: string; face: string; css: string;
  x: number; y: number; height: number;
};

const words = new Intl.Segmenter("vi", { granularity: "word" });

// Measure the typeset line without splitting the live DOM. That preserves the
// font's kerning, Vietnamese combining marks, wrapping and accessible name.
export function readType(line: HTMLElement, origin: DOMRect) {
  if (!line.textContent || line.textContent.length > 100 || line.querySelector("[data-skeleton]")) return;
  const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const marks: Mark[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement!;
    const style = getComputedStyle(parent);
    const clip = style.overflow === "hidden" ? parent.getBoundingClientRect() : undefined;
    const face = [style.fontFamily, style.fontStyle, style.fontWeight].join("/");
    const css = `font-family:${style.fontFamily};font-size:${style.fontSize};font-style:${style.fontStyle};font-weight:${style.fontWeight};letter-spacing:${style.letterSpacing};color:${style.color};text-transform:${style.textTransform};font-variant-numeric:${style.fontVariantNumeric}`;
    // Move complete words, including ligatures and accented letters. A price
    // travels as a unit so an intermediate frame can never suggest a third price.
    const text = node.textContent!;
    const runs = line.matches("strong") ? [{ segment: text, index: 0 }] : words.segment(text);
    for (const { segment, index } of runs) {
      if (!segment.trim()) continue;
      range.setStart(node, index);
      range.setEnd(node, index + segment.length);
      const rect = range.getBoundingClientRect();
      // Display fonts can extend outside the line box even with a single line.
      // Only fall back when a glyph actually sits beyond the visible clamp.
      if (clip && rect.top + rect.height / 2 > clip.bottom) return;
      if (rect.height && rect.width) marks.push({ text: segment, face, css, x: rect.left - origin.left,
        y: rect.top - origin.top, height: rect.height });
    }
  }
  return marks.length ? marks : undefined;
}

// Keep shared words in reading order. Avoid sending short punctuation across the stage.
function align(from: Mark[], to: Mark[]) {
  const scores = Array.from({ length: from.length + 1 }, () => new Uint8Array(to.length + 1));
  const same = (i: number, j: number) => from[i].text === to[j].text && from[i].face === to[j].face &&
    (from[i].text.length > 1 || Math.abs(from[i].x - to[j].x) < from[i].height * 2);
  for (let i = from.length - 1; i >= 0; i--) {
    for (let j = to.length - 1; j >= 0; j--) {
      scores[i][j] = same(i, j) ? 1 + scores[i + 1][j + 1] : Math.max(scores[i + 1][j], scores[i][j + 1]);
    }
  }
  const pairs = new Map<number, number>();
  for (let i = 0, j = 0; i < from.length && j < to.length;) {
    if (same(i, j)) pairs.set(j++, i++);
    else if (scores[i + 1][j] >= scores[i][j + 1]) i++;
    else j++;
  }
  return pairs;
}

export function morphType(timeline: gsap.core.Timeline, layer: HTMLElement, line: HTMLElement, from: Mark[], to: Mark[]) {
  const pairs = align(from, to);
  const retained = new Set(pairs.values());
  const group = document.createElement("div");
  group.dataset.orderMorph = "";
  layer.append(group);
  function paint(mark: Mark) {
    const node = document.createElement("i");
    node.style.cssText = `position:absolute;left:${mark.x}px;top:${mark.y}px;transform-origin:left center;white-space:pre;line-height:${mark.height}px;${mark.css}`;
    node.textContent = mark.text;
    group.append(node);
    return node;
  }
  timeline.set(line, { opacity: 0 }, 0);
  // Only shared words travel. Replacements dissolve on their actual baseline.
  from.forEach((mark, i) => {
    if (!retained.has(i)) timeline.to(paint(mark), { opacity: 0, duration: .2, ease: "power1.inOut" }, 0);
  });
  to.forEach((mark, j) => {
    const match = pairs.get(j);
    const start = match === undefined ? undefined : from[match];
    if (start) {
      timeline.from(paint(mark), { x: start.x - mark.x, y: start.y - mark.y + (start.height - mark.height) / 2,
        scale: start.height / mark.height, duration: .5, ease: "power3.inOut" }, 0);
    } else {
      timeline.from(paint(mark), { opacity: 0, duration: .31, ease: "power1.out" }, .1);
    }
  });
  timeline.set(line, { clearProps: "opacity" }, .54);
  timeline.call(() => group.remove(), [], .54);
}
