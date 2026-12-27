import test from "node:test";
import assert from "node:assert/strict";
import { parse, play, roll, serialize, version } from "./engine.js";
import { anchors, editPoint, attachable } from "./geometry.js";
import {
  attach,
  bagAction,
  layout,
  mergeChips,
  snapTile,
  extent,
  duplicateGroup,
} from "./board.js";
const make = (type, id = type, fields = {}) => ({
  id,
  type,
  x: 0,
  y: 0,
  name: id,
  color: "blue",
  icon: "none",
  rules: [],
  ...fields,
});
const doc = (...elements) => ({
  id: "demo",
  version,
  name: "テスト",
  elements,
});
const read = (d) => parse(JSON.stringify(d));
const line = (id) =>
  make("arrow", id, {
    start: { x: 0, y: 0, cx: 40, cy: 12 },
    end: { x: 140, y: 70, cx: -40, cy: 24 },
    curve: true,
  });
test("arrow endpoints snap to all eight ports and follow movement, rotation and deletion", () => {
  const wire = line("a"),
    tile = make("tile", "t", { x: 150, y: 50 });
  const es = [wire, tile];
  for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) {
    const [x, y] = anchors(tile, extent)[i];
    editPoint(es, wire, "end", x + 2, y - 2, 10, extent);
    layout(es);
    assert.equal(wire.end.port, i);
    assert.deepEqual([wire.x + wire.end.x, wire.y + wire.end.y], [x, y]);
  }
  tile.x += 50;
  tile.angle = 90;
  layout(es);
  assert.deepEqual(
    [wire.x + wire.end.x, wire.y + wire.end.y],
    anchors(tile, extent)[7],
  );
  const loaded = parse(serialize(doc(...es)));
  layout(loaded.elements);
  assert.deepEqual(loaded.elements, es);
  layout([wire]);
  assert.equal(wire.end.target, undefined);
});
test("nested arrows update in order, prevent cycles, and duplicate internal links", () => {
  const a = line("a"),
    b = line("b"),
    t = make("tile", "t", { x: 900 });
  Object.assign(a.end, { target: "b", port: 4 });
  Object.assign(b.end, { target: "t", port: 4 });
  const es = layout([a, b, t]);
  assert.equal(a.w, 1040);
  assert.ok(!attachable(es, "b").includes(a));
  const [u, v, w] = duplicateGroup(
    es,
    ["a", "b", "t"],
    { arrow: ["矢印"], tile: ["タイル"] },
    () => crypto.randomUUID(),
  );
  assert.equal(es.find((t) => t.id === u).end.target, v);
  assert.equal(es.find((t) => t.id === v).end.target, w);
  b.end.target = "a";
  assert.throws(() => read(doc(...es)), /循環/);
});
test("state follows configured transitions before rules, can be set and used as operand", () => {
  const state = make("state", "s", {
    value: 0,
    max: 2,
    states: [
      { name: "OFF", next: 2 },
      { name: "A", next: 0 },
      { name: "B", next: 1 },
    ],
    rules: [
      {
        conditions: [{ target: "s", op: "=", value: 2 }],
        effects: [
          { target: "c", op: "+", value: { shared: "s" } },
          { target: "s", op: "=", value: 1 },
        ],
      },
    ],
  });
  const chip = make("counter", "c", { chips: true, value: 1, max: 10 });
  const next = play(read(doc(state, chip)), "s").next;
  assert.deepEqual(
    next.elements.map((e) => e.value),
    [1, 3],
  );
  state.states[1].next = 3;
  assert.throws(() => read(doc(state, chip)));
});
test("wheel weights select labelled outcomes by one-based index", () => {
  const wheel = make("die", "w", {
    mode: "wheel",
    value: 1,
    max: 2,
    sectors: [
      { name: "A", weight: 1 },
      { name: "B", weight: 3 },
    ],
  });
  assert.equal(roll(wheel, () => 0.249).detail, "A");
  assert.equal(roll(wheel, () => 0.25).value, 2);
  assert.equal(play(parse(serialize(doc(wheel))), "w").events[0].type, "roll");
  wheel.sectors[0].weight = 0;
  assert.throws(() => read(doc(wheel)));
});
test("bag draws without replacement, supports rules and retains deck ownership", () => {
  const bag = make("bag"),
    card = make("card", "a", { owner: "d" }),
    token = make("token"),
    tile = make("tile"),
    chip = make("counter", "c", { chips: true, value: 1, max: 5 }),
    deck = make("deck", "d", { x: 950 });
  const es = [bag, card, token, tile, chip, deck];
  attach(es, ["a", "token", "tile", "c"], 0, 0, bag);
  assert.equal(
    bagAction(es, bag, "pick", () => 0.999),
    chip,
  );
  assert.equal(
    bagAction(es, bag, "pick", () => 0.999),
    tile,
  );
  bagAction(es, bag, "gather");
  assert.equal(card.owner, "d");
  const next = play(read(doc(...es)), "bag").next;
  assert.equal(next.elements.filter((t) => t.zone === "bag").length, 3);
});
test("chip transfers conserve quantity and stop at capacity, hex and square tiles snap", () => {
  const a = make("counter", "a", { chips: true, max: 10, value: 6 }),
    b = { ...a, id: "b" };
  mergeChips([a, b], a, 10, 10);
  assert.deepEqual([a.value, b.value], [2, 10]);
  for (const [shape, x, y] of [
    ["square", 140, 0],
    ["hex", 120, 69.5],
  ]) {
    const fixed = make("tile", "x", { shape }),
      loose = make("tile", "y", { shape, x: x + 5, y: y + 2 });
    snapTile([fixed, loose], loose);
    assert.deepEqual([loose.x, loose.y], [x, Math.round(y)]);
  }
});
