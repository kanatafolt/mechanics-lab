import test from "node:test";
import assert from "node:assert/strict";
import { descendants, moveNodes, outline, syncOutline } from "./outline.js";
import { parse } from "./engine.js";
import sample from "./sample.json" with { type: "json" };
const nodes = [
  ...outline(sample),
  { id: "x", name: "親" },
  { id: "y", name: "子", parent: "x" },
];
test("nested folders select descendants independently of groups and stacking order", () => {
  const tree = moveNodes(moveNodes(nodes, ["ap"], "y"), ["combo"], "x");
  assert.deepEqual(descendants(tree, "x"), ["ap", "combo"]);
  assert.equal(moveNodes(tree, ["x"], "y"), tree);
  const doc = {
    ...sample,
    outline: tree,
    groups: [{ id: "g", name: "別", members: ["ap", "hp"] }],
    elements: sample.elements.slice().reverse(),
  };
  syncOutline(doc, sample);
  assert.deepEqual(parse(JSON.stringify(doc)).outline, tree);
  doc.elements = doc.elements.filter((e) => e.id !== "combo");
  syncOutline(doc, sample);
  assert.deepEqual(descendants(doc.outline, "x"), ["ap"]);
});
test("invalid, missing or circular outliner references are rejected", () => {
  for (const bad of [
    nodes.slice(1),
    nodes.concat({ id: "hp" }),
    nodes.concat({ id: "z", name: "", parent: "missing" }),
    nodes.map((n) => (n.id === "x" ? { ...n, parent: "y" } : n)),
  ]) {
    assert.throws(() => parse(JSON.stringify({ ...sample, outline: bad })));
  }
});
