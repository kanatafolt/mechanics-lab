import { clamp } from "./engine.js";
export const sizes = {
  card: [204, 254],
  counter: [204, 116],
  token: [86, 86],
  die: [160, 56],
  button: [204, 54],
  text: [430, 54],
  mat: [660, 314],
  hand: [588, 314],
  deck: [204, 254],
};
export const zone = (e) => ["hand", "deck", "mat"].includes(e.type);
export const face = (e) =>
  e.type === "card" && e.flipped
    ? { ...e, name: "", text: "", icon: "star", color: "violet", ...e.back }
    : e;
export const dimensions = (e) => [
  e.w ?? sizes[e.type][0],
  e.h ?? sizes[e.type][1],
];
export const extent = (e) =>
  e.angle % 180 ? dimensions(e).reverse() : dimensions(e);
export const inside = (x, y, e) =>
  x >= e.x && x <= e.x + extent(e)[0] && y >= e.y && y <= e.y + extent(e)[1];
export function place(e, x, y) {
  const [w, h] = extent(e);
  e.x = clamp(Math.round(x), -3240, 4860 - w);
  e.y = clamp(Math.round(y), -2280, 3420 - h);
  return e;
}
export const members = (els, z) => els.filter((e) => e.zone === z.id);
export function layout(els) {
  for (const e of els) {
    if (e.type === "mat" && e.h < 64) e.h = 64;
    place(e, e.x, e.y);
  }
  for (const z of els.filter(zone)) {
    const cards = members(els, z),
      [w, h] = dimensions(z);
    const cols = z.cols || 3,
      rows = z.rows || 1;
    const cw = (w - 12) / cols,
      ch = (h - 40) / rows;
    const widths = cards.map((c) => extent(c)[0]);
    const steps = widths.slice(0, -1).map((a) => a + 12);
    // Compress every gap by the same factor, including when a wide card
    // in the middle would otherwise extend beyond the right edge.
    let ratio = 1,
      offset = 0;
    widths.forEach((width, i) => {
      if (offset) ratio = Math.min(ratio, Math.max(0, w - 24 - width) / offset);
      offset += steps[i] || 0;
    });
    let x = z.x + 12;
    cards.forEach((c, i) => {
      const [a, b] = extent(c);
      if (z.type === "deck") {
        c.owner = z.id;
        place(c, z.x, z.y);
      }
      if (z.type === "hand") {
        place(c, x, z.y + 14 + (h - b) / 2);
        x += steps[i] * ratio || 0;
      }
      if (z.type === "mat") {
        const slot = (c.slot = clamp(c.slot ?? i, 0, cols * rows - 1));
        place(
          c,
          z.x + 6 + cw * ((slot % cols) + 0.5) - a / 2,
          z.y + 34 + ch * (Math.floor(slot / cols) + 0.5) - b / 2,
        );
      }
    });
  }
  return els;
}
export function attach(els, ids, x, y, explicit) {
  const z =
    explicit ||
    els.findLast(
      (e) => e.type === "deck" && !ids.includes(e.id) && inside(x, y, e),
    ) ||
    els.findLast((e) => zone(e) && !ids.includes(e.id) && inside(x, y, e));
  const cards = els.filter(
    (e) => e.type === "card" && ids.includes(e.id) && !ids.includes(e.zone),
  );
  for (const [i, c] of cards.entries()) {
    delete c.zone;
    delete c.slot;
    if (!z) continue;
    c.zone = z.id;
    if (z.type === "deck") c.owner = z.id;
    if (z.type === "mat") {
      const cols = z.cols || 3,
        rows = z.rows || 1,
        [w, h] = dimensions(z);
      c.slot =
        (clamp(Math.floor(((y - z.y - 34) / (h - 40)) * rows), 0, rows - 1) *
          cols +
          clamp(Math.floor(((x - z.x - 6) / (w - 12)) * cols), 0, cols - 1) +
          i) %
        (cols * rows);
    }
    els.splice(els.indexOf(c), 1);
    els.push(c);
  }
  return layout(els);
}
export function deckAction(els, z, action) {
  const stack = members(els, z);
  let drawn;
  if (action === "collect") {
    for (const card of els)
      if (card.owner === z.id) {
        card.zone = z.id;
        delete card.slot;
      }
  } else if (action === "shuffle") {
    for (let i = stack.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [stack[i], stack[j]] = [stack[j], stack[i]];
    }
    for (const card of stack) {
      els.splice(els.indexOf(card), 1);
      els.push(card);
    }
  } else if (stack.length) {
    drawn = stack.at(-1);
    delete drawn.zone;
    drawn.flipped = false;
    drawn.angle = 0;
    if (z.hand) drawn.zone = z.hand;
    else place(drawn, z.x + dimensions(z)[0] + 20, z.y);
    els.splice(els.indexOf(drawn), 1);
    els.push(drawn);
  }
  layout(els);
  return drawn;
}
export function align(els, ids, mode) {
  const items = els.filter((e) => ids.includes(e.id) && !ids.includes(e.zone));
  if (!items.length) return;
  const k = mode === "column" ? 1 : 0;
  items.sort((a, b) => (k ? a.y - b.y : a.x - b.x));
  let x = Math.min(...items.map((e) => e.x)),
    y = Math.min(...items.map((e) => e.y));
  const span = items.reduce((n, e) => n + extent(e)[k] + 12, -12);
  if (mode === "row") x = Math.min(x, 4860 - span);
  if (mode === "column") y = Math.min(y, 3420 - span);
  for (const e of items) {
    delete e.zone;
    delete e.slot;
    place(e, x, y);
    if (mode === "row") x += extent(e)[0] + 12;
    if (mode === "column") y += extent(e)[1] + 12;
  }
  layout(els);
}
