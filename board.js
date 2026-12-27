import { fitArrows } from "./geometry.js";
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const sizes = {
  bag: [166, 162],
  tile: [140, 140],
  state: [196, 110],
  note: [204, 192],
  arrow: [222, 86],
  card: [204, 254],
  counter: [204, 116],
  token: [92, 108],
  timer: [224, 132],
  die: [200, 82],
  button: [204, 54],
  text: [430, 54],
  mat: [660, 314],
  hand: [588, 314],
  deck: [204, 254],
};
export const zone = (e) => ["hand", "deck", "mat", "bag"].includes(e.type);
export const face = (e) =>
  e.type === "card" && e.flipped
    ? { ...e, name: "", text: "", icon: "star", color: "violet", ...e.back }
    : e;
export const portable = (e) =>
  ["token", "card", "tile"].includes(e.type) || e.chips;
export function naturalSize(e) {
  if (e.type === "counter" && e.chips) return [144, 156];
  if (e.type === "tile" && e.shape === "hex") return [160, 139];
  if (e.type === "die" && e.mode === "wheel") return [202, 222];
  if (e.type === "text" && e.textMode === "memo") return [430, 160];
  if (e.type !== "die" || e.mode !== "dice" || e.count <= 2)
    return sizes[e.type];
  const rows = Math.ceil(e.count / 4);
  return [Math.min(4, e.count) * 65 + 72, 82 + rows * 44 - 44];
}
export function dimensions(e) {
  const [w, h] = naturalSize(e);
  return [e.w ?? w, e.h ?? h];
}
export const extent = (e) =>
  e.angle % 180 ? dimensions(e).reverse() : dimensions(e);
export const inside = (x, y, e) =>
  x >= e.x && x <= e.x + extent(e)[0] && y >= e.y && y <= e.y + extent(e)[1];
export function fitRect(x, y, w, h) {
  return {
    x: clamp(Math.round(x), -3240, 4860 - w),
    y: clamp(Math.round(y), -2280, 3420 - h),
  };
}
export function place(e, x, y) {
  return Object.assign(e, fitRect(x, y, ...extent(e)));
}
export const members = (els, z) => els.filter((e) => e.zone === z.id);
// Coordinates in a rotated container are relative to its unrotated top left.
export function localPoint(e, x, y) {
  const [w, h] = dimensions(e),
    a = x - e.x,
    b = y - e.y;
  switch (e.angle) {
    case 90:
      return [b, h - a];
    case 180:
      return [w - a, h - b];
    case 270:
      return [w - b, a];
    default:
      return [a, b];
  }
}
function placeChild(c, z, u, v) {
  const [w, h] = dimensions(z),
    [a, b] = extent(c);
  const [x, y] = { 90: [h - v, u], 180: [w - u, h - v], 270: [v, w - u] }[
    z.angle
  ] || [u, v];
  place(c, z.x + x - a / 2, z.y + y - b / 2);
}
// Use the unlifted card bounds, even while the front card is animated.
export function nearestCard(els, hand, x, y) {
  let best,
    distance = Infinity;
  for (const c of els) {
    if (c.zone !== hand.id || !inside(x, y, c)) continue;
    const [w, h] = extent(c),
      d = (x - c.x - w / 2) ** 2 + (y - c.y - h / 2) ** 2;
    if (d < distance) {
      best = c;
      distance = d;
    }
  }
  return best;
}

export function cellGroup(els, piece) {
  if (!piece.zone || !els.some((z) => z.id === piece.zone && z.type === "mat"))
    return [];
  return els
    .filter((t) => t.zone === piece.zone && t.slot === piece.slot && !t.locked)
    .map((t) => t.id);
}

// Keep the authored size of a pawn when it leaves a crowded cell.
export function pawnGrid(mat, pawns) {
  const [w, h] = dimensions(mat),
    cw = (w - 12) / (mat.cols || 3),
    ch = (h - 40) / (mat.rows || 1);
  const turn = !!(mat.angle % 180);
  const width = Math.max(...pawns.map((p) => extent(p)[turn ? 1 : 0])) + 6;
  const height = Math.max(...pawns.map((p) => extent(p)[turn ? 0 : 1])) + 12;
  const columns = Math.ceil(Math.sqrt(pawns.length)),
    rows = Math.ceil(pawns.length / columns);
  const scale = Math.min(1, cw / (columns * width), ch / (rows * height));
  return { columns, rows, scale, dx: width * scale, dy: height * scale };
}
export function pawnScales(els) {
  const scales = new Map();
  for (const mat of els.filter((e) => e.type === "mat")) {
    const cells = new Map();
    for (const pawn of members(els, mat).filter((t) => t.type === "token")) {
      if (!cells.has(pawn.slot)) cells.set(pawn.slot, []);
      cells.get(pawn.slot).push(pawn);
    }
    for (const pawns of cells.values()) {
      const { scale } = pawnGrid(mat, pawns);
      for (const p of pawns) scales.set(p.id, scale);
    }
  }
  return scales;
}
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
    const widths = cards.map((c) => extent(c)[z.angle % 180 ? 1 : 0]);
    const steps = widths.slice(0, -1).map((a) => a + 12);
    // Compress every gap by the same factor, including when a wide card
    // in the middle would otherwise extend beyond the right edge.
    let ratio = 1,
      offset = 0;
    widths.forEach((width, i) => {
      if (offset) ratio = Math.min(ratio, Math.max(0, w - 24 - width) / offset);
      offset += steps[i] || 0;
    });
    let x = 12;
    const stacks = new Map(),
      pawns = new Map();
    cards.forEach((c, i) => {
      if (z.type === "bag") {
        place(c, z.x, z.y);
        return;
      }
      if (z.type === "deck") {
        c.owner = z.id;
        place(c, z.x, z.y);
      }
      if (z.type === "hand") {
        placeChild(c, z, x + widths[i] / 2, 14 + h / 2);
        x += steps[i] * ratio || 0;
      }
      if (z.type === "mat") {
        const slot = (c.slot = clamp(c.slot ?? i, 0, cols * rows - 1));
        if (c.type === "token") {
          if (!pawns.has(slot)) pawns.set(slot, []);
          pawns.get(slot).push(c);
          return;
        }
        const depth = stacks.get(slot) || 0;
        stacks.set(slot, depth + 1);
        const shift = Math.min(depth * 7, 32);
        placeChild(
          c,
          z,
          6 + cw * ((slot % cols) + 0.5) + shift,
          34 + ch * (Math.floor(slot / cols) + 0.5) + shift,
        );
      }
    });
    for (const [slot, group] of pawns) {
      const { columns, rows, dx, dy } = pawnGrid(z, group);
      group.forEach((pawn, i) => {
        const u =
          6 +
          cw * ((slot % cols) + 0.5) +
          ((i % columns) - (columns - 1) / 2) * dx;
        const v =
          34 +
          ch * (Math.floor(slot / cols) + 0.5) +
          (Math.floor(i / columns) - (rows - 1) / 2) * dy;
        placeChild(pawn, z, u, v);
      });
    }
  }
  fitArrows(els, extent);
  return els;
}
export function attach(els, ids, x, y, explicit, stack = false) {
  const z =
    explicit ||
    els.findLast(
      (e) =>
        ["deck", "bag"].includes(e.type) &&
        !ids.includes(e.id) &&
        inside(x, y, e),
    ) ||
    els.findLast((e) => zone(e) && !ids.includes(e.id) && inside(x, y, e));
  const pieces = els.filter(
    (e) =>
      !e.locked && portable(e) && ids.includes(e.id) && !ids.includes(e.zone),
  );
  const insertion =
    z?.type === "hand" && !explicit ? handInsertion(els, z, ids, x, y) : null;
  let offset = 0;
  for (const c of pieces) {
    delete c.zone;
    delete c.slot;
    if (z?.type === "bag") {
      c.zone = z.id;
      c.bag = z.id;
      continue;
    }
    if (!z || (c.type !== "card" && !(c.type === "token" && z.type === "mat")))
      continue;
    c.zone = z.id;
    if (z.type === "deck") c.owner = z.id;
    if (z.type === "mat") {
      const cols = z.cols || 3,
        rows = z.rows || 1,
        [w, h] = dimensions(z);
      const [u, v] = localPoint(z, x, y);
      c.slot =
        (clamp(Math.floor(((v - 34) / (h - 40)) * rows), 0, rows - 1) * cols +
          clamp(Math.floor(((u - 6) / (w - 12)) * cols), 0, cols - 1) +
          (stack || c.type === "token" ? 0 : offset++)) %
        (cols * rows);
    }
    els.splice(els.indexOf(c), 1);
    els.push(c);
  }
  if (insertion?.before)
    reorder(
      els,
      pieces.filter((c) => c.type === "card").map((c) => c.id),
      insertion.before,
    );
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
    else
      placeChild(
        drawn,
        z,
        dimensions(z)[0] + 20 + extent(drawn)[0] / 2,
        extent(drawn)[1] / 2,
      );
    els.splice(els.indexOf(drawn), 1);
    els.push(drawn);
  }
  layout(els);
  return drawn;
}
export function align(els, ids, mode) {
  const items = ids
    .map((id) => els.find((e) => e.id === id))
    .filter((e) => e && !e.locked && !ids.includes(e.zone));
  if (items.length < 2) return;
  const centers = items.map((e) => [
    e.x + extent(e)[0] / 2,
    e.y + extent(e)[1] / 2,
  ]);
  const mid = [0, 1].map(
    (k) =>
      (Math.min(...centers.map((c) => c[k])) +
        Math.max(...centers.map((c) => c[k]))) /
      2,
  );
  const axis = mode === "row" ? 0 : 1;
  let span = 0;
  for (const a of centers)
    for (const b of centers)
      span = Math.max(span, Math.hypot(a[0] - b[0], a[1] - b[1]));
  // A stack has no span. Give it room when spreading back into a line.
  if (!span)
    span =
      (Math.max(...items.map((e) => extent(e)[axis])) + 16) *
      (items.length - 1);
  const step = mode === "stack" ? 0 : span / (items.length - 1);
  const positions = items.map((e, i) =>
    extent(e).map(
      (d, k) =>
        mid[k] - d / 2 + (k === axis ? step * (i - (items.length - 1) / 2) : 0),
    ),
  );
  const shift = [0, 1].map((k) =>
    clamp(
      0,
      [-3240, -2280][k] - Math.min(...positions.map((p) => p[k])),
      [4860, 3420][k] -
        Math.max(...positions.map((p, i) => p[k] + extent(items[i])[k])),
    ),
  );
  items.forEach((e, i) => {
    delete e.zone;
    delete e.slot;
    place(e, positions[i][0] + shift[0], positions[i][1] + shift[1]);
  });
  layout(els);
}
export const grid = 20;
export const snapValue = (n) => Math.round(n / grid) * grid;
export function snapPiece(e) {
  const [w, h] = extent(e);
  return place(
    e,
    Math.min(snapValue(e.x), Math.floor((4860 - w) / grid) * grid),
    Math.min(snapValue(e.y), Math.floor((3420 - h) / grid) * grid),
  );
}
export function numberedName(base, used) {
  let n = 1;
  while (used.has(base + " " + n)) n++;
  return base + " " + n;
}
export function duplicateGroup(els, ids, names, uid, groups = []) {
  const source = els.filter((e) => ids.includes(e.id) || ids.includes(e.zone));
  if (els.length + source.length > 150) return null;
  const map = new Map(source.map((e) => [e.id, uid()]));
  const used = new Set(els.map((e) => e.name));
  for (const e of structuredClone(source)) {
    const base = names[e.type][0];
    if (e.name === base || new RegExp("^" + base + " [0-9]+$").test(e.name)) {
      e.name = numberedName(base, used);
      used.add(e.name);
    }
    const original = els.find((c) => c.id === e.id);
    e.id = map.get(e.id);
    e.zone = map.get(e.zone) || e.zone;
    if (e.bag) e.bag = map.get(e.bag) || e.bag;
    if (e.type === "arrow")
      for (const p of [e.start, e.end]) {
        if (map.has(p.target)) p.target = map.get(p.target);
        else {
          delete p.target;
          delete p.port;
        }
      }
    e.owner = map.get(e.owner) || e.owner;
    e.hand = map.get(e.hand) || e.hand;
    for (const r of e.rules)
      for (const a of [...r.conditions, ...r.effects]) {
        a.target = map.get(a.target) || a.target;
        if (a.target.card && map.has(a.target.card))
          a.target.card = map.get(a.target.card);
        if (a.value?.shared && map.has(a.value.shared))
          a.value.shared = map.get(a.value.shared);
        if (a.value?.card && map.has(a.value.card))
          a.value.card = map.get(a.value.card);
      }
    if (e.zone && e.zone === original.zone) {
      els.splice(
        els.indexOf(original) +
          (els.find((a) => a.id === e.zone)?.type === "deck" ? 0 : 1),
        0,
        e,
      );
      continue;
    }
    els.push(place(e, e.x + 32, e.y + 32));
  }
  layout(els);
  for (const g of groups.slice()) {
    if (g.members.every((id) => map.has(id)))
      groups.push({
        ...g,
        id: uid(),
        members: g.members.map((id) => map.get(id)),
      });
  }
  return ids.map((id) => map.get(id)).filter(Boolean);
}

// Use the same array order for rendering and serializing stacks.
export function reorder(els, ids, before) {
  const moved = ids.map((id) => els.find((e) => e.id === id)).filter(Boolean);
  const rest = els.filter((e) => !ids.includes(e.id));
  const i = rest.findIndex((e) => e.id === before);
  rest.splice(i < 0 ? rest.length : i, 0, ...moved);
  els.splice(0, els.length, ...rest);
}
export function tidy(els, z, colors, icons) {
  const cards = members(els, z);
  const priority = (keys, k) => keys.indexOf(k);
  cards.sort(
    (a, b) =>
      priority(colors, a.color) - priority(colors, b.color) ||
      priority(icons, a.icon) - priority(icons, b.icon) ||
      a.name.localeCompare(b.name, "ja", { numeric: true }),
  );
  if (z.type === "deck") cards.reverse();
  let i = 0;
  els.forEach((e, j) => {
    if (e.zone === z.id) els[j] = cards[i++];
  });
  layout(els);
}
export function handInsertion(els, z, ids, x, y) {
  const [u] = localPoint(z, x, y);
  const cards = members(els, z).filter((c) => !ids.includes(c.id));
  const spans = cards.map((c) => {
    const [w, h] = extent(c),
      width = extent(c)[z.angle % 180 ? 1 : 0];
    const mid = localPoint(z, c.x + w / 2, c.y + h / 2)[0];
    return { start: mid - width / 2, end: mid + width / 2 };
  });
  const index = spans.findIndex(
    ({ start, end }, i) =>
      u < (start + Math.min(end, spans[i + 1]?.start ?? end)) / 2,
  );
  return {
    zone: z.id,
    before: cards[index]?.id,
    left: spans[index]?.start ?? spans.at(-1)?.end ?? 12,
  };
}
export function layerOrder(els) {
  const matIds = new Set(els.filter((e) => e.type === "mat").map((e) => e.id));
  const roots = new Map(els.map((e, i) => [e.id, 300 + 160 * i]));
  const depth = new Map(),
    order = new Map();
  for (const [i, e] of els.entries()) {
    if (matIds.has(e.zone)) {
      if (e.type === "token") {
        order.set(e.id, 200);
        continue;
      }
      const k = e.zone + ":" + e.slot;
      const n = (depth.get(k) || 0) + 1;
      depth.set(k, n);
      order.set(e.id, 10 + n);
    } else
      order.set(
        e.id,
        e.type === "mat"
          ? 1
          : e.zone
            ? roots.get(e.zone) + 1 + i
            : roots.get(e.id),
      );
  }
  // Connected lines pass behind their targets, leaving controls and text clickable.
  for (const e of els.filter((t) => t.type === "arrow")) {
    for (const p of [e.start, e.end])
      if (order.has(p.target))
        order.set(
          e.id,
          Math.min(order.get(e.id), Math.max(2, order.get(p.target) - 1)),
        );
  }
  return order;
}

// Stack order is bottom-first, while a deal starts with the top card.
export function takeOut(els, source, { here = false, ids } = {}) {
  const pieces = members(els, source).filter((e) => !ids || ids.includes(e.id));
  if (!pieces.length) return [];
  const deck = source.type === "deck";
  const hand =
    deck && !here && els.find((e) => e.type === "hand" && e.id === source.hand);
  if (deck) pieces.reverse();
  if (source.type === "mat") pieces.sort((a, b) => a.slot - b.slot);
  const before = pieces.map(({ id, x, y }) => ({ id, x, y }));
  for (const e of pieces) {
    delete e.slot;
    delete e.zone;
    if (deck) {
      e.flipped = false;
      e.angle = 0;
    }
    if (hand) e.zone = hand.id;
    els.splice(els.indexOf(e), 1);
    els.push(e);
  }
  if (!hand) spreadOutside(els, source, pieces);
  layout(els);
  return before;
}

function spreadOutside(els, source, pieces) {
  const [w, h] = extent(source),
    gap = 16;
  const cw = Math.max(...pieces.map((e) => extent(e)[0])),
    ch = Math.max(...pieces.map((e) => extent(e)[1]));
  const count = pieces.length;
  const target = Math.ceil(Math.sqrt(count));
  const obstacles = els.filter(
    (e) => !e.zone && e !== source && !pieces.includes(e),
  );
  const sides = [
    [source.x + w + gap, -2280, 4860, 3420],
    [-3240, -2280, source.x - gap, 3420],
    [-3240, source.y + h + gap, 4860, 3420],
    [-3240, -2280, 4860, source.y - gap],
  ];
  let best;
  for (const [side, [left, top, right, bottom]] of sides.entries()) {
    if (right - left < cw || bottom - top < ch) continue;
    for (let cols = 1; cols <= count; cols++) {
      const rows = Math.ceil(count / cols);
      const dx = Math.min(
        cw + gap,
        (right - left - cw) / Math.max(1, cols - 1),
      );
      const dy = Math.min(
        ch + gap,
        (bottom - top - ch) / Math.max(1, rows - 1),
      );
      const width = cw + dx * (cols - 1),
        height = ch + dy * (rows - 1);
      const x = clamp(
        source.x + (side === 1 ? -width - gap : 0),
        left,
        right - width,
      );
      const y = clamp(
        source.y + (side === 3 ? -height - gap : 0),
        top,
        bottom - height,
      );
      const overlap = obstacles.some(
        (z) =>
          z.x < x + width &&
          z.y < y + height &&
          z.x + extent(z)[0] > x &&
          z.y + extent(z)[1] > y,
      );
      const score =
        (dx < cw || dy < ch ? 1000 : 0) +
        (overlap ? 10 : 0) +
        Math.abs(cols - target) * 16 +
        side;
      if (!best || score < best.score) best = { x, y, cols, dx, dy, score };
    }
  }
  const { x, y, cols, dx, dy } = best || {
    x: source.x + w + gap,
    y: source.y,
    cols: target,
    dx: cw + gap,
    dy: ch + gap,
  };
  pieces.forEach((e, i) =>
    place(e, x + (i % cols) * dx, y + Math.floor(i / cols) * dy),
  );
}

export function bagAction(els, bag, op, random = Math.random) {
  if (op === "gather") {
    for (const e of els)
      if (e.bag === bag.id) {
        e.zone = bag.id;
        delete e.slot;
      }
    layout(els);
    return;
  }
  const list = members(els, bag);
  const e = list[Math.floor(random() * list.length)];
  if (e) takeOut(els, bag, { ids: [e.id] });
  return e;
}
export function snapTile(els, t) {
  const [w, h] = extent(t);
  let best = 24;
  for (const b of els) {
    if (b === t || b.zone || b.type !== "tile" || t.shape !== b.shape) continue;
    const [bw, bh] = extent(b);
    const offsets =
      t.shape === "hex"
        ? t.angle % 180
          ? [
              [1, 0],
              [0.5, 0.75],
              [0.5, -0.75],
            ]
          : [
              [0, 1],
              [0.75, 0.5],
              [0.75, -0.5],
            ]
        : [
            [1, 0],
            [0, 1],
          ];
    for (const [i, j] of offsets)
      for (const sign of [1, -1]) {
        const x = b.x + (bw - w) / 2 + (sign * i * (bw + w)) / 2,
          y = b.y + (bh - h) / 2 + (sign * j * (bh + h)) / 2;
        const dist = Math.hypot(t.x - x, t.y - y);
        if (dist < best) {
          place(t, x, y);
          best = dist;
        }
      }
  }
}
export function mergeChips(els, source, x, y) {
  if (!source.chips || source.zone || !source.value) return;
  const to = els.findLast(
    (t) =>
      t !== source &&
      t.chips &&
      !t.zone &&
      t.color === source.color &&
      inside(x, y, t),
  );
  if (!to) return;
  const n = Math.min(source.value, to.max - to.value);
  to.value += n;
  source.value -= n;
  return n;
}
