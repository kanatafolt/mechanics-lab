import test from "node:test";
import assert from "node:assert/strict";
import {
  grouping,
  regroup,
  pruneGroups,
  rotateSelection,
  bounds,
} from "./groups.js";
import { duplicateGroup, extent } from "./board.js";
import { parse } from "./engine.js";
import sample from "./sample.json" with { type: "json" };

const fixture = () => structuredClone(sample);
const [a, b, c, d, e, f] = sample.elements.map((t) => t.id);
const uid = () => crypto.randomUUID();
test("group expansion retains identity and name, exact match ungroups", () => {
  const doc = fixture();
  regroup(doc, [a, b], uid);
  doc.groups[0].name = "手番";
  const { id } = doc.groups[0];
  assert.equal(grouping(doc, [b, a, c]).label, "再グループ");
  regroup(doc, [b, a, c], uid);
  assert.deepEqual(doc.groups, [{ id, name: "手番", members: [b, a, c] }]);
  regroup(doc, [c, b, a], uid);
  assert.deepEqual(doc.groups, []);
});
test("regrouping leaves intact pairs, prunes singleton remnants and survives JSON", () => {
  const doc = fixture();
  regroup(doc, [a, b, c], uid);
  regroup(doc, [d, e], uid);
  const old = doc.groups.map((g) => g.id);
  regroup(doc, [a, d, f], uid);
  assert.deepEqual(
    doc.groups.map((g) => g.members),
    [
      [b, c],
      [a, d, f],
    ],
  );
  assert.equal(doc.groups[0].id, old[0]);
  assert.ok(!old.includes(doc.groups[1].id));
  assert.deepEqual(parse(JSON.stringify(doc)).groups, doc.groups);
  doc.elements = doc.elements.filter((t) => t.id !== b);
  pruneGroups(doc);
  assert.deepEqual(
    doc.groups.map((g) => g.members),
    [[a, d, f]],
  );
});
test("invalid membership is rejected and v7 is upgraded", () => {
  const doc = fixture();
  assert.equal(parse(JSON.stringify({ ...doc, version: 7 })).version, 10);
  regroup(doc, [a, b], uid);
  for (const pair of [[a, c], [d, d], [e, "missing"], [f]]) {
    assert.throws(() =>
      parse(
        JSON.stringify({
          ...doc,
          groups: [...doc.groups, { id: uid(), name: "bad", members: pair }],
        }),
      ),
    );
  }
});
test("duplicating a whole group links only its new members", () => {
  const doc = fixture();
  regroup(doc, [a, b], uid);
  const copies = duplicateGroup(
    doc.elements,
    [a, b],
    { counter: ["カウンター"] },
    uid,
    doc.groups,
  );
  assert.deepEqual(doc.groups[1].members, copies);
  assert.notEqual(doc.groups[0].id, doc.groups[1].id);
  assert.deepEqual(parse(JSON.stringify(doc)).groups, doc.groups);
});
test("joint rotation keeps distances, returns to origin after four turns, and shifts as one at edges", () => {
  for (const x of [25, -3240]) {
    const items = [
      { type: "card", x, y: 20, id: a, w: 83, h: 120, angle: 0 },
      { type: "card", x: x + 10, y: 300, id: b, w: 140, h: 101, angle: 90 },
    ];
    const original = structuredClone(items);
    const vector = () =>
      extent(items[0]).map(
        (v, i) =>
          items[1][i ? "y" : "x"] -
          items[0][i ? "y" : "x"] +
          (extent(items[1])[i] - v) / 2,
      );
    for (let i = 0; i < 4; i++) {
      const [dx, dy] = vector();
      assert.ok(rotateSelection(items, [a, b]));
      assert.deepEqual(vector(), [-dy, dx]);
      assert.ok(bounds(items).x >= -3240);
    }
    if (x === 25) assert.deepEqual(items, original);
  }
});
