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
test("local parameters are private and legacy external references become constants", () => {
  const d = structuredClone(sample);
  const c = d.elements[3];
  c.parameters[0].value = 6;
  assert.equal(play(d, c.id).next.elements[1].value, 20);
  c.parameters[0].value = 2;
  c.rules[0].effects[1].value = { card: "heavy", parameter: "damage" };
  assert.throws(() => parse(JSON.stringify(d)));
  d.version = 3;
  let warning;
  const migrated = parse(JSON.stringify(d), (w) => (warning = w));
  assert.match(warning, /固定値/);
  const r = play(migrated, c.id);
  assert.equal(r.next.elements[0].value, 3);
  assert.equal(r.next.elements[1].value, 10);
  assert.equal(migrated.elements[3].rules[0].effects[1].value, 10);
  freezeReferences(migrated.elements, "hit", "ap");
  assert.equal(migrated.elements[3].rules[0].conditions[0].value, 2);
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
function table(effects, conditions = []) {
  const d = structuredClone(sample);
  for (const type of ["die", "hand", "deck", "mat", "token"])
    d.elements.push({
      ...d.elements[0],
      type,
      id: type,
      value: 1,
      max: 6,
      ...(type === "deck" ? { hand: "hand" } : {}),
    });
  d.elements[3].rules = [{ conditions, effects }];
  return d;
}
test("shared operands, local writes and ordered roll/max effects", () => {
  const local = { card: "hit", parameter: "damage" };
  const d = table(
    [
      { target: "die", op: "roll" },
      { target: local, op: "=", value: { shared: "die" } },
      { target: "hp", op: "=", value: { shared: "ap" } },
      { target: "ap", op: "max" },
    ],
    [
      { target: local, op: "<", value: { shared: "ap" } },
      { target: 1, op: "=", value: { shared: "die" } },
    ],
  );
  d.elements[0].value = 4;
  const {
    next: { elements: e },
    events,
  } = play(parse(JSON.stringify(d)), "hit");
  assert.equal(events[0].type, "roll");
  assert.equal(e[3].parameters[1].value, e.find((t) => t.id === "die").value);
  assert.equal(e[1].value, 4);
  assert.equal(e[0].value, e[0].max);
});
test("dice block increments and decrements, including during migration", () => {
  for (const op of ["+", "-"]) {
    const d = table([{ target: "die", op, value: 1 }]);
    assert.throws(() => parse(JSON.stringify(d)));
    d.version = 3;
    assert.deepEqual(parse(JSON.stringify(d)).elements[3].rules[0].effects, []);
  }
});
test("draw and shuffle, zone-wide actions, card and token rotation", () => {
  const d = table(
    [
      ["deck", "shuffle"],
      ["deck", "draw"],
      ["hand", "down"],
      ["hand", "tap"],
      ["mat", "flip"],
      ["mat", "tap"],
      ["heavy", "up"],
      ["heavy", "untap"],
      ["token", "tap"],
    ].map(([target, op]) => ({ target, op })),
  );
  Object.assign(d.elements[4], { zone: "deck", owner: "deck" });
  Object.assign(d.elements[5], { zone: "mat", slot: 0 });
  const {
    next: { elements: e },
    events,
  } = play(parse(JSON.stringify(d)), "hit");
  assert.deepEqual(
    events.map((t) => t.act),
    ["shuffle", "draw"],
  );
  const byId = Object.fromEntries(e.map((t) => [t.id, t]));
  assert.equal(byId.double.zone, "hand");
  assert.equal(byId.double.flipped, true);
  assert.equal(byId.double.angle, 90);
  assert.equal(byId.heavy.flipped, false);
  assert.equal(byId.heavy.angle, 0);
  assert.equal(byId.token.angle, 90);
});

function project() {
  const d = table([{ target: "finish", op: "call" }]);
  d.globals = [
    { id: "turn", type: "global", name: "ターン", value: 1, max: 10 },
  ];
  d.tags = [
    { id: "enemy", name: "敵" },
    { id: "ally", name: "味方" },
  ];
  for (const t of d.elements.filter((t) =>
    ["ap", "hp", "token"].includes(t.id),
  ))
    t.tags = ["enemy", "ally"];
  d.sets = [
    {
      id: "finish",
      type: "ruleset",
      name: "終了",
      rules: [
        {
          conditions: [{ target: "turn", op: "=", value: 1 }],
          effects: [{ target: "turn", op: "+", value: 1 }],
        },
        {
          conditions: [{ target: 2, op: "=", value: { shared: "turn" } }],
          effects: [
            { target: { tag: "enemy", kind: "counter" }, op: "=", value: 0 },
            { target: { tag: "ally", kind: "token" }, op: "tap" },
            { target: "combo", op: "=", value: { shared: "turn" } },
          ],
        },
      ],
    },
  ];
  return d;
}
test("named sets can run directly or via an element with type-filtered tags and ordered globals", () => {
  const d = parse(JSON.stringify(project()));
  const direct = play(d, "finish").next,
    via = play(d, "hit").next;
  assert.deepEqual(via, direct);
  assert.deepEqual(
    via.elements.slice(0, 3).map((e) => e.value),
    [0, 0, 2],
  );
  assert.equal(via.elements.at(-1).angle, 90);
  assert.equal(via.globals[0].value, 2);
  assert.equal(d.globals[0].value, 1);
  assert.equal(d.elements[0].value, 5);
});
test("one tag effect reads its input once even if its source is also a target", () => {
  const d = project();
  d.sets[0].rules = [
    {
      conditions: [],
      effects: [
        {
          target: { tag: "enemy", kind: "counter" },
          op: "-",
          value: { shared: "ap" },
        },
      ],
    },
  ];
  const next = play(parse(JSON.stringify(d)), "finish").next;
  assert.equal(next.elements[1].value, 15);
});
test("token parameters support multiple visible values and local arithmetic", () => {
  const d = project(),
    pawn = d.elements.at(-1);
  pawn.parameters = ["atk", "def"].map((id) => ({
    id,
    name: id,
    corner: "below",
    value: 2,
    color: "red",
    icon: "sword",
  }));
  pawn.rules = [
    {
      conditions: [],
      effects: [
        {
          target: { card: pawn.id, parameter: "atk" },
          op: "+",
          value: { shared: "turn" },
        },
      ],
    },
  ];
  assert.equal(
    play(parse(JSON.stringify(d)), pawn.id).next.elements.at(-1).parameters[0]
      .value,
    3,
  );
  pawn.parameters[0].corner = "tl";
  assert.throws(() => parse(JSON.stringify(d)));
});
test("invalid global references, tag actions and nested sets are rejected", () => {
  for (const change of [
    (d) => d.tags.pop(),
    (d) => d.globals.pop(),
    (d) => d.sets.pop(),
    (d) => (d.tags[0].id = "ap"),
    (d) => (d.globals[0].value = 11),
    (d) => (d.sets[0].rules[1].effects[0].target.kind = "card"),
    (d) => d.sets[0].rules[0].effects.push({ op: "call", target: "finish" }),
  ]) {
    const d = project();
    change(d);
    assert.throws(() => parse(JSON.stringify(d)));
  }
});
test("v4 migrates without changing elements", () => {
  const d = { ...sample, version: 4 };
  assert.deepEqual(parse(JSON.stringify(d)), sample);
});
