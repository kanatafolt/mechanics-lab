import Ajv from "ajv";
import schema from "./mechanics.schema.json" with { type: "json" };
const validate = new Ajv().compile(schema);
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const numeric = (e) => ["counter", "die"].includes(e.type);
export const sidesList = schema.definitions.element.properties.sides.enum;
export const minimum = (e) =>
  e.type !== "die" ? 0 : e.mode === "dice" ? e.count : (e.min ?? 1);
export function roll(e, random = Math.random) {
  const pick = (n) => Math.floor(random() * n);
  if (e.mode !== "dice") {
    const value = minimum(e) + pick(e.max - minimum(e) + 1);
    return { value, faces: [value], detail: String(value) };
  }
  if (e.sides === 100) {
    const tens = pick(10) * 10,
      ones = pick(10);
    const value = tens + ones || 100;
    return {
      value,
      faces: [String(tens).padStart(2, "0"), ones],
      detail:
        "1d100 ・ " +
        String(tens).padStart(2, "0") +
        " + " +
        ones +
        " → " +
        value,
    };
  }
  const dice = Array.from({ length: e.count }, () => pick(e.sides) + 1);
  const value = dice.reduce((a, b) => a + b, 0);
  return {
    value,
    faces: dice,
    detail: e.count + "d" + e.sides + " ・ " + dice.join(" + ") + " = " + value,
  };
}
export function operand(elements, value) {
  if (typeof value === "number") return value;
  const p = elements
    .find((e) => e.id === value.card)
    ?.parameters?.find((p) => p.id === value.parameter);
  if (!p)
    throw Error(
      "パラメータがありません: " + value.card + " / " + value.parameter,
    );
  return p.value;
}
// Removing a card or a parameter must leave other rules usable.
export function freezeReferences(elements, card, parameter) {
  for (const e of elements)
    for (const r of e.rules)
      for (const a of [...r.conditions, ...r.effects]) {
        if (
          a.value.card === card &&
          (!parameter || a.value.parameter === parameter)
        )
          a.value = operand(elements, a.value);
      }
}
export function parse(text) {
  const data = JSON.parse(text);
  if ([1, 2].includes(data?.version)) data.version = 3;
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
    if (e.parameters) {
      const visible = e.parameters.filter((p) => p.corner !== "hidden");
      if (
        e.type !== "card" ||
        new Set(e.parameters.map((p) => p.id)).size !== e.parameters.length ||
        new Set(visible.map((p) => p.corner)).size !== visible.length
      )
        throw Error(e.id + " のパラメータ ID または表示位置が無効です");
    }
    if (numeric(e)) {
      targets.add(e.id);
      if (
        e.type === "die" &&
        e.mode === "dice" &&
        (e.count * e.sides !== e.max || (e.sides === 100 && e.count !== 1))
      )
        throw Error(e.id + " のダイス設定が無効です");
      if (e.value > e.max || e.value < minimum(e))
        throw Error(e.id + " の初期値が範囲外です");
    }
  }
  for (const e of data.elements)
    for (const r of e.rules)
      for (const a of [...r.conditions, ...r.effects]) {
        operand(data.elements, a.value);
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
  let rolled;
  const next = structuredClone(data),
    log = [];
  const get = (i) => next.elements.find((e) => e.id === i);
  const e = get(id);
  function apply({ target, op, value }) {
    value = operand(next.elements, value);
    const t = get(target),
      old = t.value;
    t.value = clamp(
      op === "=" ? value : old + (op === "+" ? value : -value),
      minimum(t),
      t.max,
    );
    if (old !== t.value) log.push(t.name + "  " + old + " → " + t.value);
  }
  if (delta !== undefined) apply({ target: id, op: "+", value: delta });
  else {
    if (e.type === "die") {
      rolled = roll(e);
      const { value, detail } = rolled;
      e.value = value;
      log.push(detail);
    }
    for (const rule of e.rules) {
      const failed = rule.conditions.find(
        (a) =>
          !compare[a.op](get(a.target).value, operand(next.elements, a.value)),
      );
      if (!failed) rule.effects.forEach(apply);
      else if (!log.length)
        log.push(
          "条件未達  " +
            get(failed.target).name +
            " " +
            failed.op +
            " " +
            operand(next.elements, failed.value),
        );
    }
  }
  return { next, log, rolled };
}
