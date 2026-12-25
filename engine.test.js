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
