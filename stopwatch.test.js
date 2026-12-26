import test from "node:test";
import assert from "node:assert/strict";
import { elapsed, formatTime, Stopwatches } from "./stopwatch.js";
import { parse, play } from "./engine.js";
import sample from "./sample.json" with { type: "json" };

function store() {
  const values = new Map();
  return { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) };
}
test("hundredths truncate, hours appear only when needed", () => {
  assert.equal(formatTime(0), "00:00");
  assert.equal(formatTime(9, true), "00:00.00");
  assert.equal(formatTime(3599999, true), "59:59.99");
  assert.equal(formatTime(3600000), "01:00:00");
  assert.equal(formatTime(3723456, true), "01:02:03.45");
});
test("the first move starts eligible watches once, a new playtest re-arms them", () => {
  const timers = [
    { id: "a", type: "timer" },
    { id: "b", type: "timer", autoStart: false },
    { id: "c", type: "timer", autoStart: true },
  ];
  const bank = new Stopwatches("board", store());
  bank.first(timers, "c", 0);
  assert.equal(bank.get("a").since, 0);
  assert.equal(bank.get("b").since, null);
  assert.equal(bank.get("c").since, null);
  bank.command("a", "stop", 200);
  bank.first(timers, null, 300);
  assert.equal(bank.get("a").since, null);
  bank.reset(500);
  bank.first(timers, null, 600);
  assert.equal(bank.get("a").since, 600);
  assert.equal(bank.get("c").since, 600);
  assert.equal(bank.get("b").since, null);
});
test("stop and resume exclude pauses, resets only record running clocks", () => {
  const bank = new Stopwatches("board", store());
  bank.command("a", "start", 0);
  bank.command("a", "start", 500);
  bank.command("a", "stop", 850, 1000);
  bank.command("a", "stop", 900);
  assert.deepEqual(bank.get("a").history, []);
  bank.command("a", "toggle", 1500);
  assert.equal(elapsed(bank.get("a"), 1750), 1100);
  bank.reset(2000);
  bank.reset(3000);
  assert.deepEqual(
    bank.get("a").history.map((r) => r.ms),
    [1000],
  );
  assert.equal(elapsed(bank.get("a"), 3200), 0);
});
test("twenty most recent results persist independently per timer and project", () => {
  const storage = store(),
    bank = new Stopwatches("x", storage);
  for (let i = 0; i < 22; i++) {
    bank.command("a", "start", 0);
    bank.command("a", "reset", 500 + i * 10, 9000 + i, true);
  }
  const fresh = new Stopwatches("x", storage);
  assert.equal(fresh.get("a").history.length, 20);
  assert.equal(fresh.get("a").history[0].ms, 710);
  assert.equal(fresh.get("a").history.at(-1).at, 9002);
  assert.equal(fresh.get("b").history.length, 0);
  assert.equal(new Stopwatches("y", storage).get("a").history.length, 0);
});
test("timer commands respect tags, order, type checks and old documents", () => {
  const doc = structuredClone(sample);
  const t = {
    ...doc.elements[0],
    id: "watch",
    type: "timer",
    precise: true,
    autoStart: false,
    tags: ["team"],
  };
  doc.tags = [{ id: "team", name: "Team" }];
  doc.elements.push(t, { ...t, id: "other" });
  doc.elements[0].tags = ["team"];
  doc.elements[0].rules = [
    {
      conditions: [],
      effects: [
        { target: { kind: "timer", tag: "team" }, op: "start" },
        ...["stop", "toggle", "reset"].map((op) => ({ target: "watch", op })),
      ],
    },
  ];
  const { events, next } = play(parse(JSON.stringify(doc)), doc.elements[0].id);
  assert.deepEqual(
    events.map((e) => [e.id, e.op]),
    [
      ["watch", "start"],
      ["other", "start"],
      ["watch", "stop"],
      ["watch", "toggle"],
      ["watch", "reset"],
    ],
  );
  assert.deepEqual(next, doc);
  doc.elements[0].rules[0].effects[1].target = doc.elements[0].id;
  assert.throws(() => parse(JSON.stringify(doc)));
  assert.deepEqual(parse(JSON.stringify({ ...sample, version: 5 })), sample);
});

test("laps record elapsed time with optional hundredths and undo restores persisted history", () => {
  const storage = store(),
    bank = new Stopwatches("board", storage);
  bank.command("t", "start", 100);
  bank.command("t", "lap", 1334, 2000);
  assert.equal(bank.get("t").since, 100);
  assert.equal(bank.get("t").history[0].ms, 1000);
  const snapshot = bank.snapshot();
  bank.command("t", "lap", 2477, 3000, true);
  assert.equal(bank.get("t").history[0].ms, 2370);
  bank.command("t", "stop", 4000);
  bank.command("t", "lap", 4500);
  assert.equal(bank.get("t").history.length, 2);
  bank.restore(snapshot);
  assert.equal(new Stopwatches("board", storage).get("t").history.length, 1);
});
