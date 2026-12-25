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
