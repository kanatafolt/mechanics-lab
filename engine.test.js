import test from "node:test";
import assert from "node:assert/strict";
import { parse, play } from "./engine.js";
import sample from "./sample.json" with { type: "json" };
test("combo, insufficient AP, reset, independent state", () => {
  let data = parse(JSON.stringify(sample));
  for (const id of ["hit", "double", "double", "hit"])
    data = play(data, id).next;
  assert.deepEqual(
    data.elements.slice(0, 3).map((e) => e.value),
    [0, 0, 0],
  );
  assert.equal(play(data, "end").next.elements[0].value, 5);
  assert.equal(sample.elements[1].value, 20);
  assert.equal(
    play(play(sample, "heavy").next, "heavy").next.elements[1].value,
    10,
  );
});
test("reject invalid data", () => {
  for (const change of [
    (d) => d.version++,
    (d) => d.elements.push(d.elements[0]),
    (d) => d.elements.shift(),
    (d) => d.elements[0].value++,
    (d) => (d.script = "x"),
    (d) => (d.elements[3].rules[0].effects[0].op = "eval"),
  ]) {
    const d = structuredClone(sample);
    change(d);
    assert.throws(() => parse(JSON.stringify(d)));
  }
});
test("a new button can increment a counter after a JSON round trip", () => {
  const counter = { ...sample.elements[0], value: 0 };
  const button = {
    ...sample.elements.at(-1),
    rules: [
      { conditions: [], effects: [{ target: counter.id, op: "+", value: 1 }] },
    ],
  };
  const doc = parse(JSON.stringify({ ...sample, elements: [counter, button] }));
  assert.equal(play(doc, button.id).next.elements[0].value, 1);
  assert.equal(play(doc, counter.id, -1).next.elements[0].value, 0);
});
test("a third attack applies bonus damage independently of the main hit", () => {
  let doc = sample;
  for (let i = 0; i < 3; i++) doc = play(doc, "hit").next;
  assert.equal(doc.elements[1].value, 7);
  assert.equal(doc.elements[2].value, 0);
});
import { roll } from "./engine.js";
test("dice sums, percentile zero and random range", () => {
  const die = { mode: "dice", sides: 6, count: 2 };
  assert.equal(roll(die, () => 0).value, 2);
  assert.equal(roll(die, () => 0.999).value, 12);
  const percentile = { ...die, sides: 100, count: 1 };
  assert.equal(roll(percentile, () => 0).value, 100);
  const values = [0.61, 0.23];
  assert.equal(roll(percentile, () => values.shift()).value, 62);
  assert.equal(
    roll({ type: "die", mode: "random", min: -8, max: 12 }, () => 0).value,
    -8,
  );
});
test("validate physical dice and resolve total before applying conditions", () => {
  const die = {
    ...sample.elements[0],
    type: "die",
    mode: "dice",
    sides: 6,
    count: 2,
    max: 12,
    value: 2,
    rules: [
      {
        conditions: [{ target: "ap", op: ">=", value: 2 }],
        effects: [{ target: "hp", op: "-", value: 1 }],
      },
    ],
  };
  const load = () =>
    parse(JSON.stringify({ ...sample, elements: [die, sample.elements[1]] }));
  assert.equal(play(load(), "ap").next.elements[1].value, 19);
  die.sides = 7;
  die.max = 14;
  assert.throws(load);
  die.sides = 100;
  die.max = 200;
  assert.throws(load);
});
import { freezeReferences } from "./engine.js";
test("parameters work in both conditions and effects, including references from other cards", () => {
  const d = structuredClone(sample);
  const c = d.elements[3];
  c.parameters[0].value = 6;
  assert.equal(play(d, c.id).next.elements[1].value, 20);
  c.parameters[0].value = 2;
  c.rules[0].effects[1].value = { card: "heavy", parameter: "damage" };
  const r = play(d, c.id);
  assert.equal(r.next.elements[0].value, 3);
  assert.equal(r.next.elements[1].value, 10);
  freezeReferences(d.elements, "heavy", "damage");
  assert.equal(c.rules[0].effects[1].value, 10);
});
test("reject invalid parameter references and duplicate corners", () => {
  const d = structuredClone(sample);
  const c = d.elements[3];
  c.parameters[1].corner = "tl";
  assert.throws(() => parse(JSON.stringify(d)));
  c.parameters[1].corner = "hidden";
  c.parameters[0].corner = "hidden";
  assert.doesNotThrow(() => parse(JSON.stringify(d)));
  c.parameters.pop();
  assert.throws(() => parse(JSON.stringify(d)));
});
test("percentile roll exposes separate tens and ones", () => {
  const result = roll(
    { type: "die", mode: "dice", count: 1, sides: 100 },
    () => 0,
  );
  assert.deepEqual(result.faces, ["00", 0]);
  assert.equal(result.value, 100);
});
