import test from "node:test";
import assert from "node:assert/strict";
import {
  duplicateGroup,
  attach,
  align,
  deckAction,
  layout,
  extent,
  face,
  place,
} from "./board.js";
import { parse } from "./engine.js";
import sample from "./sample.json" with { type: "json" };
const piece = (id, type, x = 0) => ({
  ...structuredClone(sample.elements[3]),
  id,
  type,
  x,
  y: 0,
  rules: [],
});
test("draw, flip, snap, recall, shuffle and serialize", () => {
  const d = piece("d", "deck"),
    h = piece("h", "hand", 600),
    m = { ...piece("m", "mat", 1400), rows: 2, h: 588 };
  const cards = ["a", "b", "c"].map((id) => piece(id, "card")),
    els = [d, h, m, ...cards];
  attach(
    els,
    cards.map((c) => c.id),
    30,
    10,
  );
  cards[2].flipped = true;
  assert.equal(face(cards[2]).color, "violet");
  const c = deckAction(els, d, "draw");
  assert.equal(c.x, 224);
  assert.equal(c.flipped, false);
  d.hand = "h";
  const b = deckAction(els, d, "draw");
  assert.equal(b.zone, "h");
  attach(els, ["b"], 1980, 440);
  assert.equal(b.slot, 5);
  assert.equal(b.owner, "d");
  deckAction(els, d, "collect");
  deckAction(els, d, "shuffle");
  assert.ok(cards.every((a) => a.zone === "d"));
  assert.deepEqual(
    parse(JSON.stringify({ ...sample, elements: els })).elements,
    els,
  );
});
test("compress unequal card widths and return to left alignment", () => {
  const hand = piece("h", "hand"),
    cards = ["a", "b", "c", "d"].map((id) => ({
      ...piece(id, "card"),
      zone: "h",
    }));
  cards[2].w = 330;
  layout([hand, ...cards]);
  assert.ok(cards.every((c) => c.x + extent(c)[0] <= 576));
  assert.equal(cards[0].x, 12);
  layout([hand, ...cards.slice(0, 2)]);
  assert.equal(cards[1].x, 228);
});
test("align rotated cards and constrain full bounds", () => {
  const a = piece("a", "card"),
    b = piece("b", "card");
  a.angle = 90;
  b.x = 625;
  b.y = -25;
  const c = piece("c", "token", 210);
  const els = [a, b, c];
  const center = (e) => [e.x + extent(e)[0] / 2, e.y + extent(e)[1] / 2];
  align(els, ["b", "c", "a"], "row");
  assert.deepEqual([b, c, a].map(center), [
    [127, 78],
    [427, 78],
    [727, 78],
  ]);
  align(els, ["b", "c", "a"], "column");
  assert.deepEqual([b, c, a].map(center), [
    [427, -222],
    [427, 78],
    [427, 378],
  ]);
  align(els, ["b", "c", "a"], "stack");
  assert.deepEqual(center(a), center(b));
  place(a, -9999, 9999);
  assert.equal(a.x, -3240);
  assert.equal(a.y, 3216);
});
test("read v1 and reject dangling deck references", () => {
  assert.equal(parse(JSON.stringify({ ...sample, version: 1 })).version, 2);
  assert.throws(() =>
    parse(
      JSON.stringify({
        ...sample,
        elements: [{ ...piece("a", "card"), owner: "missing" }],
      }),
    ),
  );
});
test("copy grouped cards once and retain deck membership", () => {
  const d = piece("deck", "deck"),
    h = piece("hand", "hand", 300),
    m = piece("mat", "mat", 900);
  const els = [
    d,
    h,
    m,
    ...["a", "b", "c", "d"].map((id) => ({
      ...piece(id, "card"),
      name: "カード",
    })),
  ];
  d.hand = h.id;
  attach(els, ["a", "b", "c", "d"], 1, 1);
  deckAction(els, d, "draw");
  attach(els, ["c", "b"], 930, 30);
  const get = (id) => els.find((e) => e.id === id);
  assert.notEqual(get("b").x, get("c").x);
  const names = {
    card: ["カード"],
    mat: ["プレイマット"],
    deck: ["デッキ"],
    hand: ["手札"],
  };
  let n = 0;
  const copy = (ids) => duplicateGroup(els, ids, names, () => String(++n));
  const [deck, hand, mat] = copy(["deck", "hand", "mat", "a"]);
  assert.equal(els.length, 14);
  assert.equal(get(deck).hand, hand);
  assert.equal(els.filter((e) => e.owner === deck).length, 4);
  assert.equal(els.filter((e) => e.zone === mat).length, 2);
  const [single] = copy(["b"]);
  assert.equal(get(single).owner, "deck");
  assert.equal(get(single).name, "カード 6");
});
