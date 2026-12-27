import test from "node:test";
import assert from "node:assert/strict";
import {
  takeOut,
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
  ...structuredClone(sample.elements[0]),
  locked: false,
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
  assert.equal(parse(JSON.stringify({ ...sample, version: 1 })).version, 10);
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
  assert.equal(get(single).name, "カード 5");
});
import { layerOrder, reorder, tidy, members } from "./board.js";
test("mat depth is counted separately for each cell and loose pieces always appear above", () => {
  const mat = piece("m", "mat"),
    token = piece("t", "token");
  const els = [
    token,
    mat,
    ...["a", "b", "c"].map((id, i) => ({
      ...piece(id, "card"),
      zone: "m",
      slot: i === 2 ? 1 : 0,
    })),
  ];
  const order = layerOrder(els);
  assert.equal(order.get("a"), order.get("c"));
  assert.ok(
    order.get("m") < order.get("a") &&
      order.get("b") > order.get("c") &&
      order.get("t") > order.get("b"),
  );
});
test("copy in place and keep parameter links internal", () => {
  const d = structuredClone(sample);
  const mat = piece("m", "mat");
  d.elements.push(mat);
  d.elements.find((t) => t.id === "hit").locked = false;
  attach(d.elements, ["hit"], 65, 60);
  duplicateGroup(d.elements, ["hit"], { card: ["カード"] }, () => "clone");
  const copy = d.elements.find((e) => e.id === "clone");
  assert.equal(copy.zone, "m");
  assert.equal(copy.slot, 0);
  assert.equal(copy.rules[0].conditions[0].value.card, "clone");
  assert.doesNotThrow(() => parse(JSON.stringify(d)));
});
test("hand insertion and color, icon, name sort", () => {
  const hand = piece("h", "hand");
  const els = [
    hand,
    ...["a", "b", "c", "d"].map((id, i) => ({
      ...piece(id, "card"),
      name: id,
      zone: "h",
      color: i === 0 ? "red" : "blue",
      icon: i === 1 ? "star" : "heart",
    })),
  ];
  layout(els);
  const order = () =>
    members(els, hand)
      .map((e) => e.id)
      .join("");
  attach(els, ["d"], 13, 40);
  assert.equal(order(), "dabc");
  reorder(els, ["a"], "c");
  assert.equal(order(), "dbac");
  tidy(els, hand, ["blue", "red"], ["heart", "star"]);
  assert.equal(order(), "cdba");
  duplicateGroup(els, ["d"], { card: ["カード"] }, () => "e");
  assert.equal(order(), "cdeba");
});
import { snapPiece, numberedName } from "./board.js";
test("grid rounding includes negative coordinates and respects the edge", () => {
  const t = piece("a", "card");
  snapPiece(Object.assign(t, { x: -51, y: 34 }));
  assert.deepEqual([t.x, t.y], [-60, 40]);
  snapPiece(Object.assign(t, { x: 4859, y: 3419 }));
  assert.deepEqual([t.x, t.y], [4640, 3160]);
});
test("new and duplicated default names fill the lowest free slot", () => {
  const base = "カード",
    used = new Set(["カード 2"]);
  assert.equal(numberedName(base, used), "カード 1");
  const els = [
    { ...piece("a", "card"), name: "カード 1" },
    { ...piece("b", "card"), name: "カード 3" },
  ];
  duplicateGroup(els, ["a"], { card: [base] }, () => "new");
  assert.equal(els.at(-1).name, "カード 2");
});

import { cellGroup, nearestCard, pawnScales } from "./board.js";
import { play } from "./engine.js";

test("hand hover follows the closest center even through dense overlaps and rotation", () => {
  const hand = piece("h", "hand"),
    cards = Array.from({ length: 45 }, (_, i) => ({
      ...piece(String(i), "card"),
      zone: hand.id,
    }));
  const els = [hand, ...cards, piece("outside", "card")];
  for (const angle of [0, 90, 180, 270]) {
    hand.angle = angle;
    layout(els);
    for (const card of cards) {
      assert.equal(nearestCard(els, hand, card.x + 102, card.y + 127), card);
    }
  }
  assert.equal(nearestCard(els, hand, -10, -20), undefined);
});
test("shuffling a hand retains membership, ownership and face settings", () => {
  const hand = piece("h", "hand"),
    els = [
      hand,
      ...["z", "y", "x"].map((id) => ({
        ...piece(id, "card"),
        zone: "h",
        owner: "deck",
        flipped: true,
      })),
    ];
  deckAction(els, hand, "shuffle");
  assert.deepEqual(
    members(els, hand)
      .map((t) => t.id)
      .sort(),
    ["x", "y", "z"],
  );
  assert.ok(members(els, hand).every((t) => t.flipped && t.owner === "deck"));
});
test("mat pawns stay above new cards, pack in a grid and move as one cell excluding locks", () => {
  const mat = piece("m", "mat"),
    base = piece("b", "card"),
    extra = piece("c", "card");
  const pawns = Array.from({ length: 9 }, (_, i) => piece("p" + i, "token"));
  const els = [mat, base, ...pawns, extra];
  attach(els, ["b"], 45, 60);
  attach(
    els,
    pawns.map((t) => t.id),
    45,
    60,
  );
  attach(els, ["c"], 45, 60);
  const order = layerOrder(els);
  assert.ok(
    order.get("p0") > order.get("c") && order.get("c") > order.get("b"),
  );
  assert.equal(new Set(pawns.map((t) => t.x)).size, 3);
  assert.equal(new Set(pawns.map((t) => t.y)).size, 3);
  assert.ok(pawnScales(els).get("p0") < 1);
  base.locked = true;
  const group = cellGroup(els, extra);
  assert.equal(group.length, 10);
  attach(els, group, 415, 70, undefined, true);
  assert.equal(base.slot, 0);
  assert.ok([...pawns, extra].every((t) => t.slot === 1));
  mat.angle = 90;
  layout(els);
  assert.equal(new Set(pawns.map((t) => t.x + ":" + t.y)).size, 9);
  attach(els, ["p0"], -100, -100);
  assert.equal(pawns[0].zone, undefined);
  assert.equal(pawnScales(els).has("p0"), false);
});
test("only mats accept pawns, and mat-wide card effects skip pawns", () => {
  const mat = piece("mat", "mat"),
    pawn = piece("pawn", "token"),
    card = piece("card", "card"),
    hand = piece("hand", "hand", 1000);
  const elements = [mat, pawn, card, hand];
  attach(elements, ["pawn", "card"], 100, 100);
  assert.equal(pawn.slot, card.slot);
  mat.rules = [
    {
      conditions: [],
      effects: [
        { target: "mat", op: "flip" },
        { target: "mat", op: "tap" },
      ],
    },
  ];
  const load = () => parse(JSON.stringify({ ...sample, elements }));
  const out = play(load(), "mat").next.elements;
  assert.ok(out.find((t) => t.id === "card").flipped);
  assert.deepEqual(
    out.find((t) => t.id === "pawn"),
    pawn,
  );
  attach(elements, ["pawn"], 1050, 120);
  assert.equal(pawn.zone, undefined);
  pawn.zone = "hand";
  assert.throws(load);
});
test("deck releases top first to a linked hand or deals twelve in four columns", () => {
  for (const here of [false, true]) {
    const deck = { ...piece("d", "deck"), hand: "h" },
      hand = piece("h", "hand", -850);
    const cards = Array.from({ length: 12 }, (_, i) => ({
      ...piece("c" + i, "card"),
      zone: "d",
      flipped: true,
      angle: 90,
    }));
    const els = layout([deck, hand, ...cards]);
    const order = cards.slice().reverse();
    assert.deepEqual(
      takeOut(els, deck, { here }).map((t) => t.id),
      order.map((t) => t.id),
    );
    for (const [i, c] of order.entries()) {
      assert.equal(c.owner, "d");
      assert.equal(c.zone, here ? undefined : "h");
      assert.equal(c.flipped, false);
      assert.equal(c.angle, 0);
      if (here) {
        assert.equal(c.x, order[i % 4].x);
        assert.equal(c.y, order[i - (i % 4)].y);
        if (i % 4) assert.ok(c.x > order[i - 1].x);
        if (i >= 4) assert.ok(c.y > order[i - 4].y);
      }
    }
    deckAction(els, deck, "collect");
    assert.ok(cards.every((c) => c.zone === "d"));
  }
});
test("individual and bulk removal clear slots and release outside a rotated mat by the board edge", () => {
  const mat = { ...piece("m", "mat", 4546), angle: 90 };
  const c = { ...piece("c", "card"), zone: "m", slot: 0, flipped: true };
  const t = { ...piece("t", "token"), zone: "m", slot: 1 };
  const els = layout([mat, c, t]);
  takeOut(els, mat, { ids: ["c"] });
  assert.equal(t.zone, "m");
  assert.equal(c.flipped, true);
  takeOut(els, mat);
  for (const e of [c, t]) {
    assert.equal(e.zone, undefined);
    assert.equal(e.slot, undefined);
    assert.ok(
      e.x + extent(e)[0] <= mat.x ||
        e.y >= mat.y + extent(mat)[1] ||
        e.y + extent(e)[1] <= mat.y,
    );
  }
});
