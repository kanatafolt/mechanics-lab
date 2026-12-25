import Ajv from "ajv";
import schema from "./mechanics.schema.json" with { type: "json" };
const validate = new Ajv().compile(schema);
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const numeric = (e) => ["counter", "die"].includes(e.type);
export function parse(text) {
  const data = JSON.parse(text);
  if (data?.version === 1) data.version = 2;
  if (!validate(data)) {
    const err = validate.errors[0];
    throw Error(
      (err.instancePath || "/") +
        " " +
        err.message +
        " " +
        (err.params.allowedValues || err.params.additionalProperty || ""),
    );
  }
  const ids = new Set(),
    targets = new Set();
  for (const e of data.elements) {
    if (ids.has(e.id)) throw Error("ID の重複: " + e.id);
    ids.add(e.id);
    if (numeric(e)) {
      targets.add(e.id);
      if (e.value > e.max || e.value < (e.type === "die" ? 1 : 0))
        throw Error(e.id + " の初期値が範囲外です");
    }
  }
  for (const e of data.elements)
    for (const r of e.rules)
      for (const a of [...r.conditions, ...r.effects]) {
        if (!targets.has(a.target))
          throw Error(e.id + " の参照先が無効です: " + a.target);
      }
  const byId = new Map(data.elements.map((e) => [e.id, e.type]));
  for (const e of data.elements) {
    if (
      (e.zone &&
        (e.type !== "card" ||
          !["deck", "mat", "hand"].includes(byId.get(e.zone)))) ||
      (e.owner && (e.type !== "card" || byId.get(e.owner) !== "deck")) ||
      (e.hand && (e.type !== "deck" || byId.get(e.hand) !== "hand"))
    )
      throw Error(e.id + " の配置先が無効です");
  }
  return data;
}
const compare = {
  "=": (a, b) => a === b,
  "!=": (a, b) => a !== b,
  ">": (a, b) => a > b,
  "<": (a, b) => a < b,
  ">=": (a, b) => a >= b,
  "<=": (a, b) => a <= b,
};
export function play(data, id, delta) {
  const next = structuredClone(data),
    log = [];
  const get = (i) => next.elements.find((e) => e.id === i);
  const e = get(id);
  function apply({ target, op, value }) {
    const t = get(target),
      old = t.value;
    t.value = clamp(
      op === "=" ? value : old + (op === "+" ? value : -value),
      t.type === "die" ? 1 : 0,
      t.max,
    );
    if (old !== t.value) log.push(t.name + "  " + old + " → " + t.value);
  }
  if (delta !== undefined) apply({ target: id, op: "+", value: delta });
  else {
    if (e.type === "die")
      apply({
        target: id,
        op: "=",
        value: 1 + Math.floor(Math.random() * e.max),
      });
    for (const rule of e.rules) {
      const failed = rule.conditions.find(
        (a) => !compare[a.op](get(a.target).value, a.value),
      );
      if (!failed) rule.effects.forEach(apply);
      else if (!log.length)
        log.push(
          "条件未達  " +
            get(failed.target).name +
            " " +
            failed.op +
            " " +
            failed.value,
        );
    }
  }
  return { next, log };
}
