import test from "node:test";
import assert from "node:assert/strict";
import {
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
  align([a, b], ["a", "b"], "row");
  assert.equal(b.x, 266);
  align([a, b], ["a", "b"], "column");
  assert.equal(b.y, 216);
  align([a, b], ["a", "b"], "stack");
  assert.equal(a.y, b.y);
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
