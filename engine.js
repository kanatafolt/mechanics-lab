import { arrowOrder } from "./geometry.js";
import { validateOutline } from "./outline.js";
import Ajv from "ajv";
import schema from "./mechanics.schema.json" with { type: "json" };
const validate = new Ajv().compile(schema);
import {
  clamp,
  bagAction,
  portable,
  deckAction,
  extent,
  place,
  members,
  layout,
} from "./board.js";
export { clamp };
export const version = schema.properties.version.const;
export const numeric = (e) =>
  ["counter", "die", "global", "state"].includes(e.type);
export const sidesList = schema.definitions.element.properties.sides.enum;
export const minimum = (e) =>
  e.mode === "wheel"
    ? 1
    : e.type !== "die"
      ? 0
      : e.mode === "dice"
        ? e.count
        : (e.min ?? 1);
export function roll(e, random = Math.random) {
  const pick = (n) => Math.floor(random() * n);
  if (e.mode === "wheel") {
    let n = pick(e.sectors.reduce((s, t) => s + t.weight, 0));
    const index = e.sectors.findIndex((t) => (n -= t.weight) < 0);
    return {
      value: index + 1,
      faces: [index + 1],
      detail: e.sectors[index].name,
    };
  }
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
export const actions = {
  ruleset: ["call"],
  state: ["advance", "="],
  bag: ["pick", "gather"],
  tile: ["tap", "untap"],
  counter: ["+", "-", "=", "max"],
  parameter: ["+", "-", "="],
  timer: ["start", "stop", "reset", "toggle", "lap"],
  die: ["roll", "="],
  deck: ["draw", "shuffle"],
  card: ["up", "down", "flip", "tap", "untap"],
  token: ["tap", "untap"],
};
actions.global = actions.counter;
actions.hand = actions.mat = actions.card;
export const labels = {
  "+": "加算",
  "-": "減算",
  "=": "代入",
  call: "実行",
  advance: "次の状態へ",
  pick: "無作為に取り出す",
  gather: "袋に戻す",
  start: "開始・再開",
  lap: "ラップ",
  stop: "一時停止",
  reset: "リセット",
  toggle: "開始・停止切替",
  max: "最大値にする",
  roll: "振る",
  draw: "ドロー",
  shuffle: "シャッフル",
  up: "表にする",
  down: "裏にする",
  flip: "ひっくり返す",
  tap: "タップ",
  untap: "アンタップ",
};
export const arithmetic = (op) => ["+", "-", "="].includes(op);
function resolve(elements, owner, ref) {
  if (typeof ref === "string") return elements.find((t) => t.id === ref);
  if (ref?.shared)
    return elements.find((t) => t.id === ref.shared && numeric(t));
  if (ref?.card === owner.id)
    return owner.parameters?.find((p) => p.id === ref.parameter);
}
function valueOf(elements, owner, ref) {
  if (typeof ref === "number") return ref;
  const t = resolve(elements, owner, ref);
  if (!t || (t.type && !numeric(t)))
    throw Error(owner.name + " の数値参照が無効です");
  return t.value;
}
export function freezeReferences(elements, id, parameter) {
  const match = (ref) =>
    parameter
      ? ref?.card === id && ref.parameter === parameter
      : ref?.shared === id;
  for (const e of elements)
    for (const r of e.rules) {
      for (const a of [...r.conditions, ...r.effects]) {
        if (match(a.value)) a.value = valueOf(elements, e, a.value);
        if (match(a.target) && r.conditions.includes(a))
          a.target = valueOf(elements, e, a.target);
      }
      if (parameter) r.effects = r.effects.filter((a) => !match(a.target));
      else r.effects = r.effects.filter((a) => a.target !== id);
    }
}
function migrate(data, warn) {
  data.version = version;
  if (!Array.isArray(data.elements)) return;
  let literals = 0,
    removed = 0;
  for (const e of data.elements) {
    for (const r of e.rules || []) {
      for (const a of [...r.conditions, ...r.effects]) {
        if (a.value?.card && a.value.card !== e.id) {
          const ref = data.elements
            .find((t) => t.id === a.value.card)
            ?.parameters?.find((p) => p.id === a.value.parameter);
          if (ref) {
            a.value = ref.value;
            literals++;
          }
        }
      }
      r.effects = r.effects.filter((a) => {
        if (
          ["+", "-"].includes(a.op) &&
          data.elements.some((t) => t.id === a.target && t.type === "die")
        ) {
          removed++;
          return false;
        }
        return true;
      });
    }
  }
  if (literals || removed)
    warn(
      "旧形式の変換 ・ 他カードの参照 " +
        literals +
        " 件を固定値に変更、ダイスへの加減算 " +
        removed +
        " 件を解除しました。",
    );
}
export function parse(text, warn = () => {}) {
  const data = JSON.parse(text);
  if ([1, 2, 3].includes(data?.version)) migrate(data, warn);
  if (
    Number.isInteger(data?.version) &&
    data.version >= 4 &&
    data.version < version
  )
    data.version = version;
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
  const ids = new Set();
  validateOutline(data);
  arrowOrder(data.elements);
  const available = new Set(data.elements.map((e) => e.id));
  for (const g of data.groups || []) {
    if (ids.has(g.id)) throw Error("グループIDが重複しています");
    ids.add(g.id);
    for (const id of g.members)
      if (!available.delete(id))
        throw Error("グループ内の要素が存在しないか複数所属しています");
  }
  const all = targets(data),
    tags = new Set(data.tags?.map((t) => t.id));
  for (const e of [...all, ...(data.tags || [])]) {
    if (e.tags?.some((id) => !tags.has(id))) throw Error("未定義のタグです");

    if (ids.has(e.id)) throw Error("ID の重複: " + e.id);
    ids.add(e.id);
    if (e.parameters) {
      const visible = e.parameters.filter((p) => p.corner !== "hidden");
      if (
        !["card", "token"].includes(e.type) ||
        new Set(e.parameters.map((p) => p.id)).size !== e.parameters.length ||
        (e.type === "card"
          ? visible.some((p) => p.corner === "below") ||
            new Set(visible.map((p) => p.corner)).size !== visible.length
          : visible.some((p) => p.corner !== "below"))
      )
        throw Error(e.id + " のパラメータ ID または表示位置が無効です");
    }
    if (
      e.type === "state" &&
      (e.max !== e.states.length - 1 || e.states.some((t) => t.next > e.max))
    )
      throw Error("状態の遷移先が不正です");
    if (e.mode === "wheel" && e.sectors.length !== e.max)
      throw Error("ルーレットの項目数が不正です");
    if (numeric(e)) {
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
  for (const e of [...data.elements, ...(data.sets || [])])
    for (const rule of e.rules) {
      for (const c of rule.conditions) {
        valueOf(all, e, c.target);
        valueOf(all, e, c.value);
      }
      for (const a of rule.effects) {
        const t = a.target.tag
          ? tags.has(a.target.tag) && { type: a.target.kind }
          : resolve(all, e, a.target);
        if (e.type === "ruleset" && a.op === "call")
          throw Error("ルールセットの入れ子は使用できません");
        if (!t || !actions[t.type ?? "parameter"]?.includes(a.op))
          throw Error(e.name + " の効果の対象または操作が無効です");
        if (arithmetic(a.op)) valueOf(all, e, a.value);
      }
    }
  const byId = new Map(data.elements.map((e) => [e.id, e.type]));
  for (const e of data.elements) {
    if (
      (e.bag && (!portable(e) || byId.get(e.bag) !== "bag")) ||
      (e.zone &&
        !(byId.get(e.zone) === "bag"
          ? portable(e)
          : e.type === "card"
            ? ["mat", "hand", "deck"].includes(byId.get(e.zone))
            : e.type === "token" && byId.get(e.zone) === "mat")) ||
      (e.type === "arrow" &&
        [e.start, e.end].some((p) => p.target && !byId.has(p.target))) ||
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
export const targets = (data) => [
  ...data.elements,
  ...(data.globals || []),
  ...(data.sets || []),
];
export function play(data, id, delta) {
  const next = structuredClone(data),
    els = next.elements,
    log = [],
    events = [];
  const all = targets(next),
    e = all.find((t) => t.id === id);
  function apply(owner, { target, op, value }) {
    if (target.tag) {
      const group = els.filter(
        (t) => t.type === target.kind && t.tags?.includes(target.tag),
      );
      const amount = arithmetic(op) ? valueOf(all, owner, value) : undefined;
      for (const t of group) apply(owner, { target: t.id, op, value: amount });
      return;
    }
    const t = resolve(all, owner, target);
    if (!t || !actions[t.type ?? "parameter"]?.includes(op))
      throw Error("無効な操作です");
    if (op === "call") {
      if (owner.type === "ruleset")
        throw Error("ルールセットの入れ子は使用できません");
      execute(t);
      return;
    }
    if (t.type === "timer") {
      events.push({ type: "timer", id: t.id, op });
      log.push(t.name + " " + labels[op]);
    } else if (op === "advance") {
      t.value = t.states[t.value].next;
      log.push(t.name + " → " + t.states[t.value].name);
    } else if (t.type === "bag") {
      const drawn = bagAction(els, t, op);
      if (drawn)
        events.push({ act: "draw", id: t.id, x: t.x, y: t.y, card: drawn.id });
      log.push(
        t.name + " " + (op === "pick" ? (drawn?.name ?? "空です") : labels[op]),
      );
    } else if (op === "roll") {
      const rolled = roll(t);
      t.value = rolled.value;
      events.push({ type: "roll", id: t.id, rolled });
      log.push(t.name + " " + rolled.detail);
    } else if (t.type === "deck") {
      const card = deckAction(els, t, op);
      if (card || op === "shuffle")
        events.push({ act: op, id: t.id, x: t.x, y: t.y, card: card?.id });
      log.push(
        t.name + " " + (op === "draw" ? (card?.name ?? "空です") : labels[op]),
      );
    } else if (arithmetic(op) || op === "max") {
      if (t.type === "die") events.push({ type: "assign", id: t.id });
      const before = t.value;
      const n = op === "max" ? t.max : valueOf(all, owner, value);
      t.value = clamp(
        op === "+" ? before + n : op === "-" ? before - n : n,
        t.type ? minimum(t) : -99999,
        t.max ?? 99999,
      );
      if (before !== t.value)
        log.push(t.name + "  " + before + " → " + t.value);
    } else {
      const group = ["mat", "hand"].includes(t.type)
        ? members(els, t).filter((c) => c.type === "card")
        : [t];
      for (const piece of group) {
        if (op === "flip") piece.flipped = !piece.flipped;
        else if (op === "up" || op === "down") piece.flipped = op === "down";
        else {
          const [w, h] = extent(piece);
          piece.angle = op === "tap" ? ((piece.angle || 0) + 90) % 360 : 0;
          const [nw, nh] = extent(piece);
          place(piece, piece.x + (w - nw) / 2, piece.y + (h - nh) / 2);
        }
      }
      log.push(t.name + " " + labels[op]);
    }
  }
  function execute(e) {
    const read = (ref) => valueOf(all, e, ref);
    if (e.type === "state") apply(e, { target: e.id, op: "advance" });
    if (e.type === "bag") apply(e, { target: e.id, op: "pick" });
    if (e.type === "die") apply(e, { target: id, op: "roll" });
    for (const rule of e.rules) {
      const failed = rule.conditions.find(
        (a) => !compare[a.op](read(a.target), read(a.value)),
      );
      if (!failed) rule.effects.forEach((a) => apply(e, a));
      else if (!log.length)
        log.push(
          "条件未達  " +
            (resolve(all, e, failed.target)?.name ?? failed.target) +
            " " +
            failed.op +
            " " +
            read(failed.value),
        );
    }
  }
  if (delta !== undefined) apply(e, { target: id, op: "+", value: delta });
  else execute(e);
  layout(els);
  return {
    next,
    log,
    events,
    rolled: events.find((a) => a.type === "roll" && a.id === id)?.rolled,
  };
}

// Omit derived geometry, inactive settings and implicit outliner order in exported projects.
export function serialize(doc) {
  const result = {
    ...doc,
    elements: doc.elements.map((source) => {
      const e = { ...source };
      if (!numeric(e)) {
        delete e.value;
        delete e.max;
      }
      if (e.type !== "card") delete e.text;
      if (e.type === "arrow") {
        delete e.w;
        delete e.h;
      }
      if (e.mode !== "wheel") delete e.sectors;
      if (e.mode !== "dice") {
        delete e.sides;
        delete e.count;
      }
      if (e.mode !== "random" && e.mode) delete e.min;
      return e;
    }),
  };
  if (
    result.outline?.length === result.elements.length &&
    result.outline.every((n, i) => !n.parent && n.id === result.elements[i].id)
  )
    delete result.outline;
  return JSON.stringify(result, null, 2);
}
