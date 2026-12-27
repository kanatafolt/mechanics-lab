import { ArrowArt } from "./Extras";
import { editPoint, anchors, attachable } from "./geometry";
import { bagAction, portable, snapTile, mergeChips } from "./board";
import { Heading, Side, Outliner } from "./Panels";
import { syncOutline } from "./outline";
import { takeOut } from "./board";
import { FloatingWindow } from "./FloatingWindow";
import {
  bounds,
  grouping,
  regroup,
  pruneGroups,
  rotateSelection,
} from "./groups";
import { ExternalLink, FlipHorizontal2 } from "lucide-react";
import { Stopwatches } from "./stopwatch";
import { sound, unlockAudio } from "./sounds";
import { Volume2, VolumeX } from "lucide-react";
import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Globe2,
  Grid2X2,
  ChevronDown,
  Undo2,
  Redo2,
  Play,
  Square,
  RotateCcw,
  FileJson,
  Plus,
  Minus,
  Scan,
  Copy,
  Trash2,
  X,
  SlidersHorizontal,
  Box,
  Workflow,
  Upload,
  Download,
  CircleHelp,
  PanelLeft,
  PanelRight,
  Check,
} from "lucide-react";
import sample from "./sample.json";
import {
  serialize,
  version,
  freezeReferences,
  roll,
  parse,
  play,
  clamp,
} from "./engine";
import { types, icons, colors, Tool, Num, Piece, Rules } from "./parts";
import "./style.css";
const categories = [
  {
    name: "基本",
    keys: [
      "card",
      "counter",
      "button",
      "token",
      "text",
      "die",
      "mat",
      "hand",
      "deck",
      "timer",
      "bag",
      "tile",
      "state",
      "note",
      "arrow",
    ],
  },
];
const uid = () => crypto.randomUUID();
const blank = () => ({
  name: "無題の試作",
  version,
  id: uid(),
  elements: [],
});
import {
  Shuffle,
  ListOrdered,
  Lock,
  LockOpen,
  Keyboard,
  RotateCw,
  Moon,
  Sun,
  Hand,
  MousePointer2,
} from "lucide-react";
import {
  grid,
  snapPiece,
  numberedName,
  reorder,
  tidy,
  handInsertion,
  nearestCard,
  cellGroup,
  pawnScales,
  layerOrder,
  naturalSize,
  duplicateGroup,
  sizes,
  dimensions,
  extent,
  zone,
  face,
  inside,
  members,
  layout,
  place,
  attach,
  align,
  deckAction,
} from "./board";
import { Inspector, Palette, Placement } from "./inspector";
import "./table.css";
import "./refinement.css";
import "./extras.css";
import { Globals, HiddenStats } from "./globals";
const key = "mechanics-lab:autosave";
const read = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
let migration = "";
function restore() {
  try {
    const doc = parse(read(key), (text) => (migration = text));
    if (migration)
      try {
        localStorage.setItem(key + ":v3", read(key));
      } catch {}
    layout(doc.elements);
    return doc;
  } catch {
    return sample;
  }
}
function create(type, x, y) {
  const [w, h] = sizes[type];
  return place(
    {
      id: uid(),
      type,
      name: types[type][0] + " 1",
      color: type === "timer" ? "gray" : type === "deck" ? "violet" : "green",
      icon:
        { card: "star", die: "dice", deck: "cycle", timer: "clock" }[type] ||
        "none",
      rules: [],
      ...(type === "card" ? { text: "" } : {}),
      ...(type === "counter" ? { value: 1, max: 10 } : {}),
      ...(type === "tile" ? { shape: "square" } : {}),
      ...(type === "state"
        ? {
            value: 0,
            max: 1,
            states: [
              { name: "OFF", next: 1 },
              { name: "ON", next: 0 },
            ],
          }
        : {}),
      ...(type === "note" ? { memo: "", color: "yellow" } : {}),
      ...(type === "arrow"
        ? {
            start: { x: 0, y: 86, cx: 110, cy: 0 },
            end: { x: 222, y: 0, cx: -110, cy: 0 },
            w: 222,
            h: 86,
            color: "blue",
          }
        : {}),
      ...(type === "timer" ? { autoStart: true, precise: false } : {}),
      ...(type === "die"
        ? { mode: "dice", count: 1, sides: 6, value: 1, max: 6 }
        : {}),
    },
    x - w / 2,
    y - h / 2,
  );
}
function tableExample() {
  const mat = {
    ...create("mat", 0, 0),
    x: 120,
    y: 100,
    rows: 2,
    cols: 5,
    w: 1100,
    h: 600,
  };
  const hand = {
    ...create("hand", 0, 0),
    x: mat.x,
    y: mat.y + mat.h + 20,
    w: mat.w,
    color: "blue",
  };
  const deck = {
    ...create("deck", 0, 0),
    x: mat.x + mat.w + 20,
    y: mat.y + 340,
  };
  deck.hand = hand.id;
  const cards = ["防御", "回復", "雷撃", "連撃", "攻撃"].map((name, i) => ({
    ...create("card", 0, 0),
    name,
    icon: ["shield", "heart", "bolt", "swords", "sword"][i],
    color: ["green", "red", "yellow", "violet", "blue"][i],
    zone: deck.id,
    owner: deck.id,
    back: { color: "violet", name: "", icon: "star", text: "" },
  }));
  return {
    ...blank(),
    name: "カードテーブル",
    elements: [
      ...[deck, hand, mat].map((t) => ({ ...t, locked: true })),
      ...cards,
      templateTimer(deck.x, mat.y),
    ],
  };
}
function templateTimer(x, y) {
  return { ...create("timer", 0, 0), name: "タイマー 1", x, y, locked: true };
}
function raceExample() {
  const time = templateTimer(1060, 280);
  const elements = [
    time,
    {
      ...create("text", 0, 0),
      x: 340,
      y: 280,
      w: 680,
      h: 120,
      color: "gray",
      background: true,
      locked: true,
      textMode: "memo",
      name: "遊び方",
      memo: "ダイスレース  /  先に20点で勝利\n交互に自分のコマをクリック。ダイスの出目だけ得点が増えます。\nゴールしたコマが横を向いたらレース終了です。",
    },
  ];
  const lanes = ["blue", "red"].map((color, i) => {
    const y = 480 + 180 * i,
      name = i ? "赤" : "青";
    const make = (type, x, label) => ({
      ...create(type, 0, 0),
      name: name + label,
      color,
      x,
      y,
      locked: true,
    });
    const token = make("token", 360, "のコマ"),
      die = { ...make("die", 520, "のダイス"), y: y + 20 },
      counter = {
        ...make("counter", 780, "の得点"),
        w: 500,
        value: 0,
        max: 20,
      };
    elements.push(token, die, counter);
    return { token, die, counter };
  });
  for (const { token, die, counter } of lanes) {
    token.rules = [
      {
        conditions: lanes.map((l) => ({
          target: l.counter.id,
          op: "<",
          value: 20,
        })),
        effects: [
          { target: die.id, op: "roll" },
          { target: counter.id, op: "+", value: { shared: die.id } },
        ],
      },
      {
        conditions: [{ target: counter.id, op: "=", value: 20 }],
        effects: [
          { target: token.id, op: "untap" },
          { target: token.id, op: "tap" },
          { target: time.id, op: "stop" },
        ],
      },
    ];
  }
  return { ...blank(), name: "ダイスレース", elements };
}
function readView(id) {
  try {
    const v = JSON.parse(read("lab-view"));
    if (
      v?.id === id &&
      Number.isFinite(v.zoom) &&
      v.zoom > 0 &&
      Array.isArray(v.pan) &&
      v.pan.length === 2 &&
      v.pan.every(Number.isFinite)
    )
      return v;
  } catch {}
  return { pan: [0, 0], zoom: 1, initial: true };
}
function App() {
  const [editorGlobals, openEditorGlobals] = useState(false),
    [playGlobals, openPlayGlobals] = useState(false);
  const [snap, setSnap] = useState(() => read("lab-grid") === "on"),
    [parentId, parent] = useState(null);
  const playPast = useRef([]),
    priorClock = useRef(null);
  const [hover, inspect] = useState(null);
  const [doc, write] = useState(restore),
    [session, test] = useState(null),
    [ids, setIds] = useState([]),
    [rolls, results] = useState({}),
    [anchor, dock] = useState(null),
    [logs, log] = useState([]),
    [migrationNote, note] = useState(migration),
    [modal, open] = useState(""),
    [json, input] = useState(""),
    [error, warn] = useState(""),
    [panel, show] = useState(""),
    [zoom, scale] = useState(() => readView(doc.id).zoom),
    [fit, setFit] = useState(1),
    [pan, move] = useState(() => readView(doc.id).pan),
    [drag, preview] = useState(null),
    [copied, copy] = useState(false);
  const [dark, theme] = useState(() => read("lab-theme") === "dark"),
    [popup, pop] = useState(null),
    [field, inline] = useState(null),
    [message, say] = useState(""),
    [grip, hold] = useState(false),
    [saveError, failed] = useState(false);
  const globals = session ? playGlobals : editorGlobals,
    expand = session ? openPlayGlobals : openEditorGlobals;
  const [pins, setPins] = useState([]);
  function pin(keys) {
    setPins((old) => [...old.filter((a) => a.join() !== keys.join()), keys]);
  }
  function select(next) {
    parent(null);
    setIds(next);
  }
  function drill(next) {
    parent(ids[0]);
    setIds(next);
  }
  const [initialView] = useState(() => readView(doc.id).initial);
  const board = useRef(),
    gesture = useRef(),
    past = useRef([]),
    future = useRef([]),
    space = useRef(false),
    pending = useRef(null),
    latest = useRef(),
    timer = useRef(),
    motion = useRef(),
    nodes = useRef(new Map());
  const data = session || doc,
    els = data.elements,
    z = fit * zoom;
  const [audio, setAudio] = useState(() => read("lab-sound") !== "off");
  const clocks = React.useMemo(
    () =>
      new Stopwatches(doc.id, {
        getItem: read,
        setItem: (k, v) => localStorage.setItem(k, v),
      }),
    [doc.id],
  );
  const [, repaint] = useState(0);
  function firstMove(manualId) {
    if (!session || !clocks.armed) return;
    clocks.first(els, manualId);
    if (audio) unlockAudio();
    repaint((n) => n + 1);
  }
  function cue(kind) {
    if (session && audio) sound(kind);
  }
  function recordPlay(timing = clocks.snapshot()) {
    if (session)
      playPast.current = [
        ...playPast.current.slice(-79),
        { session, rolls, logs, timing },
      ];
  }
  function undoPlay() {
    const old = playPast.current.pop();
    if (!old) return;
    cancelClick();
    preview(null);
    gesture.current = null;
    pop(null);
    dock(null);
    motion.current = null;
    say("");
    test(old.session);
    results(old.rolls);
    log(old.logs);
    clocks.restore(old.timing);
    repaint((n) => n + 1);
  }
  function control(id, op, fromRule = false) {
    firstMove(id);
    const before = clocks.get(id);
    const timing = session && !fromRule ? clocks.snapshot() : null;
    clocks.command(id, op, performance.now(), Date.now(), get(id)?.precise);
    const after = clocks.get(id);
    if (before !== after) {
      if (timing) recordPlay(timing);
      if (op === "lap" && !fromRule) notify("ラップを記録しました");
      cue(op === "reset" ? "reset" : after.since == null ? "stop" : "start");
      repaint((n) => n + 1);
    }
    if (clocks.unsaved) notify("履歴をブラウザに保存できませんでした");
  }
  function resetClocks() {
    clocks.reset(performance.now(), els);
    if (clocks.unsaved) notify("履歴をブラウザに保存できませんでした");
  }
  useEffect(() => {
    for (const [id, c] of clocks.clocks)
      if (
        c.since != null &&
        !els.some((e) => e.id === id && e.type === "timer")
      )
        clocks.command(id, "reset");
  }, [els, clocks]);
  useEffect(() => {
    const leave = () =>
      clocks.reset(performance.now(), latest.current?.data?.elements);
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [clocks]);
  const get = (id) => els.find((e) => e.id === id);
  const hidden = (e) => ["deck", "bag"].includes(get(e.zone)?.type);
  const items = ids.map(get).filter(Boolean),
    current = items[0],
    id = current?.id;
  const selection = items.map((e) => e.id);
  function pick(key) {
    if (ids.includes(key)) return [key];
    return data.groups?.find((g) => g.members.includes(key))?.members || [key];
  }
  const shown = drag?.els || els;
  const order = layerOrder(shown);
  const scales = React.useMemo(() => pawnScales(shown), [shown]);
  const [raised, raise] = useState(null);
  function handHit(ev, e) {
    if (!e || ev.target.closest(".lockMark,[data-handle],.inline")) return e;
    const hand = e.type === "hand" ? e : get(e.zone);
    if (hand?.type !== "hand") return e;
    return nearestCard(els, hand, ...point(ev.clientX, ev.clientY)) || e;
  }
  function trackHand(ev) {
    if (gesture.current) return;
    const target = get(ev.target.closest("[data-key]")?.dataset.key);
    const hit = handHit(ev, target);
    const id = get(hit?.zone)?.type === "hand" ? hit.id : null;
    if (id === raised) return;
    raise(id);
    if (id) {
      const rect = nodes.current.get(id)?.getBoundingClientRect();
      inspect(
        rect && hit.parameters?.some((p) => p.corner === "hidden")
          ? { id, rect }
          : null,
      );
    } else if (
      raised &&
      !target?.parameters?.some((p) => p.corner === "hidden")
    )
      inspect(null);
  }
  function toggleLock(targets) {
    if (!targets.length) return;
    const locked = !targets.every((k) => get(k)?.locked);
    mutate((es) => {
      for (const t of es) if (targets.includes(t.id)) t.locked = locked;
    });
  }

  const directMeter = useRef(null);
  const rightDrag = useRef(false);
  const { patch, edit, duplicate, remove, movePieces, inspector, groupButton } =
    commands(selection);
  function commands(ids, floating = false) {
    const items = ids.map(get),
      current = items[0],
      id = current?.id;
    const { label, exact } = grouping(data, ids);
    const groupButton = (
      <button
        className="groupButton"
        onClick={() => mutate((_, d) => regroup(d, ids, uid))}
      >
        {label}
      </button>
    );
    const runAction = (kind) => action(kind, ids);
    function dropParameter(parameter) {
      mutate((es) => {
        freezeReferences(es, id, parameter);
        const e = es.find((t) => t.id === id);
        e.parameters = e.parameters.filter((p) => p.id !== parameter);
      });
    }
    const deckTools = {
      copy(card) {
        const next = structuredClone(doc);
        const copies = duplicateGroup(next.elements, [card], types, uid);
        if (!copies) {
          notify("最大 150 要素です");
          return card;
        }
        change(next);
        return copies[0];
      },
      remove(card) {
        const stack = members(els, current).reverse(),
          index = stack.findIndex((c) => c.id === card);
        mutate((es, next) => {
          freezeReferences([...es, ...(next.sets || [])], card);
          es.splice(
            es.findIndex((t) => t.id === card),
            1,
          );
        });
        return stack[index + 1]?.id || stack[index - 1]?.id;
      },
      drag(card, x, y, done, list, before) {
        const r = board.current.getBoundingClientRect();
        const onBoard =
          x >= r.left && x < r.right && y >= r.top && y <= r.bottom;
        const [px, py] = point(x, y);
        const c = { ...get(card), flipped: false, angle: 0 };
        delete c.zone;
        place(c, px - dimensions(c)[0] / 2, py - dimensions(c)[1] / 2);
        if (snap) snapPiece(c);
        if (!done) {
          preview(
            onBoard
              ? { ghost: c, marker: handMarker(els, [card], px, py) }
              : null,
          );
          return;
        }
        preview(null);
        if (list)
          mutate((es) => {
            const order = members(es, current).reverse();
            reorder(order, [card], before);
            let i = order.length;
            es.forEach((e, j) => {
              if (e.zone === current.id) es[j] = order[--i];
            });
          });
        else if (get(card).locked) notify("位置が固定されています");
        else if (onBoard)
          mutate((es) => {
            lastPlaced.current = card;
            es.splice(
              es.findIndex((t) => t.id === card),
              1,
            );
            es.push(c);
            attach(es, [card], px, py);
          });
      },
      cancel() {
        preview(null);
      },
    };
    function patch(p) {
      if ("value" in p || "mode" in p)
        results((old) => ({ ...old, [id]: null }));
      mutate((es) =>
        es.forEach((e) => {
          if (ids.includes(e.id)) {
            if (p.textMode === "memo" && e.textMode !== "memo") {
              e.memo ??= e.name;
              e.h = Math.max(160, e.h || 0);
            }
            if (p.chips === false && e.chips) {
              if (get(e.zone)?.type === "bag") delete e.zone;
              delete e.bag;
            }
            if (e.type === "tile" && ("w" in p || "h" in p) && !p.shape) {
              const [baseW, baseH] = naturalSize(e);
              const scale = Math.max(
                32 / baseH,
                Math.min(
                  4200 / baseH,
                  4800 / baseW,
                  p.w ? p.w / baseW : p.h / baseH,
                ),
              );
              e.w = Math.round(baseW * scale);
              e.h = Math.round(baseH * scale);
            } else Object.assign(e, p);
          }
        }),
      );
    }
    function edit(p) {
      if (p.color && !session)
        for (const t of items) {
          try {
            localStorage.setItem("lab-color:" + t.type, p.color);
          } catch {}
        }

      mutate((es) =>
        es.forEach((e) => {
          if (
            !ids.includes(e.id) ||
            ("text" in p && e.type !== "card") ||
            ("memo" in p && !["text", "note"].includes(e.type))
          )
            return;
          if (e.type === "card" && e.flipped) e.back = { ...e.back, ...p };
          else Object.assign(e, p);
        }),
      );
    }
    function duplicate() {
      const next = structuredClone(doc);
      const selected = duplicateGroup(
        next.elements,
        ids,
        types,
        uid,
        next.groups,
      );
      if (!selected) return notify("最大 150 要素です");
      if (snap) {
        for (const e of next.elements)
          if (selected.includes(e.id) && !e.zone) snapPiece(e);
        layout(next.elements);
      }
      change(next);
      lastPlaced.current = selected.at(-1);
      select(selected);
    }
    function remove() {
      const next = structuredClone(data),
        all = next.elements;
      const remaining = all.filter((e) => !ids.includes(e.id));
      const owners = [...remaining, ...(next.sets || [])];
      const refs = (r) =>
        [...r.conditions, ...r.effects].some((a) => ids.includes(a.target));
      if (
        owners.some((e) => e.rules.some(refs)) &&
        !confirm("この要素を参照するルールも削除しますか？")
      )
        return;
      for (const e of owners) e.rules = e.rules.filter((r) => !refs(r));
      for (const key of ids)
        freezeReferences([...all, ...(next.sets || [])], key);
      const es = remaining;
      for (const e of es) {
        for (const k of ["owner", "hand", "zone", "bag"])
          if (ids.includes(e[k])) delete e[k];
      }
      commit({ ...next, elements: es });
      select([]);
    }
    function movePieces(to) {
      if (!to)
        return release(
          items.filter((e) => e.zone).map((e) => e.zone),
          true,
          ids,
        );
      const z = get(to);
      const targets = items.filter(
        (e) =>
          !e.locked &&
          (z.type === "bag"
            ? portable(e)
            : e.type === "card" || (e.type === "token" && z.type === "mat")),
      );
      if (!targets.length)
        return notify("移動する要素の位置固定を解除してください");
      cue(targets[0].type);
      mutate((es) =>
        attach(
          es,
          targets.map((e) => e.id),
          z?.x ?? -9999,
          z?.y ?? -9999,
          z,
        ),
      );
    }

    function inspector() {
      return (
        <Inspector
          popout={floating ? null : () => pin(ids)}
          group={exact}
          groupButton={groupButton}
          rename={(name) =>
            mutate((_, d) => {
              d.groups.find((g) => g.id === exact.id).name = name;
            })
          }
          back={
            !floating && parentId && get(parentId)
              ? () => select([parentId])
              : null
          }
          drill={floating ? pin : drill}
          movePieces={movePieces}
          clock={current?.type === "timer" ? clocks.get(current.id) : null}
          data={data}
          toggleTag={(tag) => {
            const remove = items.every((e) => e.tags?.includes(tag));
            mutate((es) => {
              for (const e of es)
                if (ids.includes(e.id)) {
                  const tags = new Set(e.tags);
                  if (remove) tags.delete(tag);
                  else tags.add(tag);
                  e.tags = [...tags];
                }
            });
          }}
          {...{
            items,
            deckTools,
            dropParameter,
            els,
            edit,
            patch,
            action: runAction,
            notify,
            remove,
            duplicate,
            select,
          }}
        />
      );
    }
    return {
      patch,
      edit,
      duplicate,
      remove,
      movePieces,
      inspector,
      groupButton,
    };
  }
  function handMarker(es, group, x, y) {
    if (!group.some((key) => get(key)?.type === "card")) return;
    const hand = es.findLast(
      (t) => t.type === "hand" && !group.includes(t.id) && inside(x, y, t),
    );
    if (hand) return handInsertion(es, hand, group, x, y);
  }

  function notify(t) {
    say(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => say(""), 2300);
  }
  function change(next) {
    pruneGroups(next);
    syncOutline(next, doc);
    past.current = [...past.current.slice(-79), doc];
    future.current = [];
    write(next);
  }
  function commit(next) {
    layout(next.elements);
    if (session) {
      recordPlay(priorClock.current || clocks.snapshot());
      priorClock.current = null;
      test(next);
    } else change(next);
  }
  function mutate(fn) {
    firstMove();
    const next = structuredClone(data);
    fn(next.elements, next);
    commit(next);
  }
  function undo(back = true) {
    const [from, to] = back ? [past, future] : [future, past];
    if (from.current.length) {
      to.current.push(doc);
      results({});
      write(from.current.pop());
      pop(null);
      inline(null);
    }
  }
  function resetView() {
    scale(1);
    move([0, 0]);
  }
  function point(x, y) {
    const r = board.current.getBoundingClientRect();
    return [
      810 + (x - r.left - r.width / 2 - pan[0]) / z,
      570 + (y - r.top - r.height / 2 - pan[1]) / z,
    ];
  }
  function center() {
    return [810 - pan[0] / z, 570 - pan[1] / z];
  }
  function focus(e) {
    select(pick(e.id));
    move([
      (810 - e.x - extent(e)[0] / 2) * z,
      (570 - e.y - extent(e)[1] / 2) * z,
    ]);
    show("right");
  }
  function all(es = els, baseFit = fit) {
    if (!es.length) return resetView();
    const bounds = ["x", "y"].map((k, i) => [
      Math.min(...es.map((e) => e[k])),
      Math.max(...es.map((e) => e[k] + extent(e)[i])),
    ]);
    const r = board.current.getBoundingClientRect(),
      s = Math.max(
        0.025,
        Math.min(
          1.5,
          (r.width - 50) / (bounds[0][1] - bounds[0][0]),
          (r.height - 130) / (bounds[1][1] - bounds[1][0]),
        ),
      );
    scale(s / baseFit);
    move(bounds.map(([a, b], i) => ((i ? 570 : 810) - (a + b) / 2) * s));
  }
  function zoomAt(value, x = 0, y = 0) {
    const n = clamp(value, 0.025, 6);
    move([x - ((x - pan[0]) * n) / zoom, y - ((y - pan[1]) * n) / zoom]);
    scale(n);
  }
  function fresh(type, pos) {
    const t = create(type, ...pos);
    const color = read("lab-color:" + type);
    if (Object.hasOwn(colors, color)) t.color = color;
    t.name = numberedName(types[type][0], new Set(els.map((t) => t.name)));
    return snap ? snapPiece(t) : t;
  }
  const lastPlaced = useRef(null);
  function add(type, pos, folder) {
    if (els.length >= 150) return notify("最大 150 要素です");
    const e = fresh(type, pos || center());
    const last = get(lastPlaced.current);
    if (!pos && last && !hidden(last)) {
      place(e, last.x + 32, last.y + 32);
      if (snap) snapPiece(e);
    }
    lastPlaced.current = e.id;
    mutate((es, next) => {
      if (folder) next.outline.push({ id: e.id, parent: folder });
      es.push(e);
      if (pos && portable(e)) {
        attach(es, [e.id], ...pos);
        if (type === "tile" && !e.zone) snapTile(es, e);
      }
    });
    select([e.id]);
    show("");
  }
  function toggle() {
    playPast.current = [];
    priorClock.current = null;
    openPlayGlobals(false);
    resetClocks();
    cancelClick();
    pop(null);
    results({});
    test(session ? null : structuredClone(doc));
    log([]);
    show("");
    select([]);
    inline(null);
  }
  function entry(name, lines) {
    log((old) => [{ name, lines }, ...old].slice(0, 40));
  }
  function feedback(e, rolled) {
    const el = nodes.current.get(e.id);
    if (e.type === "die") results((old) => ({ ...old, [e.id]: rolled }));
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (e.type === "button")
      el.querySelector(".piece").animate(
        [
          { translate: "0 0" },
          { translate: "0 4px", boxShadow: "none" },
          { translate: "0 0" },
        ],
        { duration: 190 },
      );
    if (e.type === "die" && e.mode !== "wheel") {
      el.animate(
        [0, -5, 5, -4, 3, -2, 0].map((n) => ({
          translate: n + "px",
          rotate: n * 0.6 + "deg",
        })),
        { duration: 380 },
      );
      el.querySelectorAll(".dieFace").forEach((die, i) => {
        die
          .querySelector("svg")
          ?.animate([{ rotate: "0deg" }, { rotate: "360deg" }], {
            duration: 380,
            easing: "ease-out",
          });
        die.querySelector(".rolling")?.remove();
        const ticks = document.createElement("span");
        ticks.className = "rolling";
        ticks.setAttribute("aria-hidden", "true");
        die.append(ticks);
        let steps = 0;
        const timer = setInterval(() => {
          if (!ticks.isConnected || ++steps >= 7) {
            ticks.remove();
            clearInterval(timer);
            return;
          }
          ticks.textContent = String(roll(e).faces[i]);
        }, 45);
        die.querySelector("b").animate(
          [
            { opacity: 0, translate: "0 -12px" },
            { opacity: 1, translate: "0 0" },
          ],
          { duration: 110, delay: 310 },
        );
      });
    }
  }
  function dispatchRules(e, delta) {
    priorClock.current = clocks.snapshot();
    const result = play(data, e.id, delta);
    for (const event of result.events) {
      if (event.type === "timer") control(event.id, event.op, true);
      else if (event.type === "roll") feedback(get(event.id), event.rolled);
      else if (event.type === "assign")
        results((old) => ({ ...old, [event.id]: null }));
      else motion.current = event;
    }
    entry(e.name, result.log);
    return result.next;
  }
  function run(e, delta) {
    if (!session) {
      if (e.type === "state")
        return mutate(
          (es) =>
            (es.find((t) => t.id === e.id).value = e.states[e.value].next),
        );
      if (e.type === "bag") return action("pick", [e.id]);
      if (e.type === "die") {
        const result = roll(e),
          { value } = result;
        feedback(e, result);
        mutate((es) => (es.find((a) => a.id === e.id).value = value));
      } else if (delta !== undefined)
        mutate(
          (es) =>
            (es.find((a) => a.id === e.id).value = clamp(
              e.value + delta,
              0,
              e.max,
            )),
        );
      return;
    }

    firstMove();
    if (e.type !== "ruleset")
      cue(delta !== undefined ? (delta > 0 ? "up" : "down") : e.type);
    commit(dispatchRules(e, delta));
  }
  function animateDeck(es, d, act) {
    const n = members(es, d).length;
    if (
      act === "collect" &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      for (const c of es.filter((a) => a.owner === d.id && a.zone !== d.id)) {
        const node = nodes.current.get(c.id);
        if (!node) continue;
        const ghost = node.cloneNode(true);
        ghost.removeAttribute("data-key");
        ghost.querySelector(".handles")?.remove();
        ghost.className = "frame returning";
        ghost.inert = true;
        node.parentElement.append(ghost);
        const animation = ghost.animate(
          [
            { translate: "0px 0px" },
            { translate: d.x - c.x + "px " + (d.y - c.y) + "px" },
          ],
          { duration: 165, easing: "ease-in" },
        );
        animation.onfinish = animation.oncancel = () => ghost.remove();
      }
    }
    const hand = d.type === "hand";
    const before = hand
      ? members(es, d).map((c) => ({ id: c.id, x: c.x, y: c.y }))
      : null;
    const card = deckAction(es, d, act);
    if (card && !session) lastPlaced.current = card.id;
    if (!n && act === "draw") notify("デッキは空です");
    else {
      motion.current = {
        before,
        card: card?.id,
        id: d.id,
        x: d.x,
        y: d.y,
        act,
      };
      const label = { shuffle: "シャッフル", draw: "ドロー", collect: "回収" }[
        act
      ];
      notify(
        label + " ・ " + members(es, d).length + (hand ? " 枚" : " 枚 残り"),
      );
      if (session) entry(d.name, [label, card?.name].filter(Boolean));
    }
  }
  React.useLayoutEffect(() => {
    const m = motion.current;
    if (!m) return;
    motion.current = null;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = nodes.current.get(m.card || m.id);
    if (!el) return;
    if (m.act === "collect") return;
    if (m.before) {
      for (const old of m.before) {
        const c = get(old.id);
        nodes.current
          .get(old.id)
          ?.animate(
            [
              { translate: old.x - c.x + "px " + (old.y - c.y) + "px" },
              { translate: "0px 0px" },
            ],
            { duration: 240, easing: "ease-out" },
          );
      }
      return;
    }
    if (m.act === "shuffle") {
      el.querySelectorAll(".packet").forEach((packet, i) => {
        const d = i ? 1 : -1;
        packet.animate(
          [
            { opacity: 0 },
            {
              opacity: 1,
              translate: d * 72 + "px",
              rotate: d * 15 + "deg",
              offset: 0.35,
            },
            {
              opacity: 1,
              translate: -d * 30 + "px",
              rotate: -d * 6 + "deg",
              offset: 0.7,
            },
            { opacity: 0, translate: "0px" },
          ],
          { duration: 520, easing: "ease-in-out" },
        );
      });
    }
    const c = get(m.card);
    el.animate(
      c
        ? [
            {
              translate: m.x - c.x + "px " + (m.y - c.y) + "px",
            },
            { translate: "0px 0px" },
          ]
        : [
            { translate: "0px" },
            { translate: "-35px", rotate: "-9deg" },
            { translate: "32px", rotate: "7deg" },
            { translate: "-17px" },
            { translate: "0px", rotate: "0deg" },
          ],
      { duration: c ? 165 : 390, easing: "ease-out" },
    );
  }, [data]);
  async function action(kind, targets = ids) {
    const first =
      get(targets[0]) || data.sets?.find((t) => t.id === targets[0]);
    if (!first) return;
    if (kind === "pick" || kind === "gather") {
      if (session && kind === "pick") return run(first);
      cue("draw");
      return mutate((es) => {
        const t = es.find((e) => e.id === first.id);
        const drawn = bagAction(es, t, kind);
        if (drawn) lastPlaced.current = drawn.id;
        if (drawn)
          motion.current = {
            id: t.id,
            card: drawn.id,
            x: t.x,
            y: t.y,
            act: "draw",
          };
        else if (kind === "pick") notify("袋は空です");
      });
    }
    if (kind === "front" || kind === "back")
      return mutate((es) =>
        reorder(
          es,
          es.filter((t) => targets.includes(t.id)).map((t) => t.id),
          kind === "back"
            ? es.find((t) => !targets.includes(t.id))?.id
            : undefined,
        ),
      );
    if (kind === "paste") {
      try {
        const raw = JSON.parse(await navigator.clipboard.readText());
        if (latest.current.data !== data || latest.current.session) return;
        const next = structuredClone(doc);
        (first.type === "ruleset" ? next.sets : next.elements)
          .find((e) => e.id === first.id)
          .rules.push(...(Array.isArray(raw) ? raw : [raw]));
        change(parse(JSON.stringify(next)));
        notify("ルールを追加しました");
      } catch {
        notify("貼り付けできません。形式・参照先・件数を確認してください");
      }
      return;
    }
    firstMove();
    cue(kind);
    if (["row", "column", "stack"].includes(kind))
      return mutate((es) => align(es, targets, kind));
    if (["draw", "shuffle", "collect"].includes(kind)) {
      const result =
        session && kind === "draw" && first.rules.length
          ? dispatchRules(first)
          : structuredClone(data);
      animateDeck(
        result.elements,
        result.elements.find((a) => a.id === first.id),
        kind,
      );
      commit(result);
      return;
    }
    if (kind === "flip" || kind === "rotate") {
      const next = structuredClone(data);
      if (kind === "rotate") {
        if (!rotateSelection(next.elements, targets))
          return notify("回転後の高さが配置範囲を超えます");
      } else
        for (const e of next.elements)
          if (targets.includes(e.id) && e.type === "card")
            e.flipped = !e.flipped;
      commit(next);
    }
  }
  function cancelClick() {
    clearTimeout(pending.current?.timer);
    pending.current = null;
  }
  function tap(e, g) {
    firstMove();
    const selecting = !session && !g.selected;
    if (e.type === "button" && !selecting) feedback(e);
    if (!["deck", "card"].includes(e.type)) {
      if (selecting) return;
      if (g.field) inline(g.field);
      else if (session || ["die", "bag", "state"].includes(e.type)) run(e);
      return;
    }
    if (pending.current?.id === e.id) {
      cancelClick();
      action(e.type === "card" ? "flip" : "collect", [e.id]);
      return;
    }
    const fire = () => {
      if (selecting || latest.current.data !== data) return;
      if (g.field) inline(g.field);
      else if (e.type === "deck") action("draw", [e.id]);
      else if (session && e.rules.length) run(e);
      else cue("card");
    };
    pending.current = {
      id: e.id,
      fire,
      timer: setTimeout(() => latest.current.firePending(), 310),
    };
  }
  function firePending() {
    const p = pending.current;
    cancelClick();
    p?.fire();
  }
  latest.current = { zoom, zoomAt, firePending, data, session };
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(doc));
      failed(false);
    } catch {
      failed(true);
    }
  }, [doc]);
  useEffect(() => {
    if (!session)
      try {
        localStorage.setItem(
          "lab-view",
          JSON.stringify({ id: doc.id, pan, zoom }),
        );
      } catch {}
  }, [session, doc.id, pan, zoom]);
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem("lab-theme", dark ? "dark" : "light");
    } catch {}
  }, [dark]);
  useEffect(() => {
    const el = board.current;
    let initial = initialView;
    const ro = new ResizeObserver(([{ contentRect: r }]) => {
      const baseFit = Math.max(
        0.15,
        Math.min(1.22, (r.width - 52) / 656, (r.height - 126) / 506),
      );
      setFit(baseFit);
      if (initial && r.width) {
        initial = false;
        all(doc.elements, baseFit);
      }
    });
    ro.observe(el);
    const wheel = (ev) => {
      ev.preventDefault();
      if (gesture.current) return;
      const r = el.getBoundingClientRect();
      latest.current.zoomAt(
        latest.current.zoom *
          Math.exp(
            -clamp(ev.deltaY * (ev.deltaMode ? 16 : 1), -300, 300) * 0.0016,
          ),
        ev.clientX - r.left - r.width / 2,
        ev.clientY - r.top - r.height / 2,
      );
    };
    const menu = (ev) => ev.preventDefault();
    function outside(ev) {
      if (!ev.target.closest(".popup,.quick")) pop(null);
      if (!ev.target.closest(".popup,.quick,.frame,.layers")) dock(null);
      if (!ev.target.closest(".inline")) inline(null);
      if (
        pending.current &&
        ev.target.closest("[data-key]")?.dataset.key !== pending.current.id
      ) {
        if (ev.target.closest("header,.quick,.popup")) cancelClick();
        else firePending();
      }
    }
    el.addEventListener("wheel", wheel, { passive: false });
    document.addEventListener("contextmenu", menu);
    document.addEventListener("pointerdown", outside, true);
    return () => {
      ro.disconnect();
      el.removeEventListener("wheel", wheel);
      document.removeEventListener("contextmenu", menu);
      document.removeEventListener("pointerdown", outside, true);
    };
  }, []);
  useEffect(() => {
    function keyDown(ev) {
      const key = ev.key.toLowerCase(),
        cmd = ev.metaKey || ev.ctrlKey;
      if (cmd && ["d", "s"].includes(key)) {
        ev.preventDefault();
        if (ev.repeat || ev.isComposing || modal) return;
        cancelClick();
        if (key === "s") dialog("JSON 入出力");
        else if (
          current &&
          !session &&
          !ev.target.matches("input,textarea,select,[contenteditable]")
        )
          duplicate();
        return;
      }

      if (ev.key === "Escape") {
        cancelClick();
        pop(null);
        open("");
        show("");
        expand(false);
        inline(null);
        select([]);
        return;
      }
      if (
        modal ||
        ev.target.matches("input,textarea,select,[contenteditable]") ||
        ev.isComposing
      )
        return;
      if (cmd && key === "a") {
        ev.preventDefault();
        cancelClick();
        pop(null);
        if (!ev.repeat)
          select(
            (items.length === 1 && zone(current)
              ? members(els, current)
              : els
            ).map((e) => e.id),
          );
        return;
      }
      if (ev.code === "Space") {
        if (!ev.repeat) space.current = true;
        ev.preventDefault();
      }
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        if (session) {
          if (!ev.shiftKey) undoPlay();
        } else undo(!ev.shiftKey);
      }
      if (!current) return;
      if (key === "f" && !cmd && !ev.altKey && !ev.repeat) {
        ev.preventDefault();
        cancelClick();
        toggleLock(ids);
        return;
      }
      if (key === "r" && !cmd && !ev.altKey && !ev.repeat) {
        ev.preventDefault();
        cancelClick();
        action("rotate");
        return;
      }
      if (!session && ["Backspace", "Delete"].includes(ev.key)) remove();
      const step = ev.shiftKey ? 10 : 1;
      const d = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }[ev.key];
      if (d) {
        if (!session && !current.locked) lastPlaced.current = current.id;
        firstMove();
        if (!ev.repeat) cue("place");
        ev.preventDefault();
        mutate((es) =>
          es
            .filter(
              (e) => !e.locked && ids.includes(e.id) && !ids.includes(e.zone),
            )
            .forEach((e) => {
              delete e.zone;
              if (snap) {
                e.x += Math.sign(d[0]) * grid;
                e.y += Math.sign(d[1]) * grid;
                snapPiece(e);
              } else place(e, e.x + d[0], e.y + d[1]);
            }),
        );
      }
    }
    const up = (e) => {
      if (e.code === "Space" || e.type === "blur") {
        if (
          e.code === "Space" &&
          space.current === true &&
          !modal &&
          !gesture.current
        )
          toggle();
        space.current = false;
      }
    };
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", up);
    return () => {
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", up);
    };
  });
  function start(ev, e) {
    if (ev.target.closest("button,input,.inline")) return;
    const hit = handHit(ev, e);
    const redirected = hit !== e;
    e = hit;
    rightDrag.current = false;
    ev.stopPropagation();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const x = ev.clientX,
      y = ev.clientY;
    const additive = ev.shiftKey || ev.ctrlKey || ev.metaKey;
    const selected = e && ids.includes(e.id);
    const direct = !session && selected && items.length === 1;
    const group = e
      ? selected
        ? ids
        : additive
          ? [...ids, e.id]
          : pick(e.id)
      : [];
    const g = (gesture.current = {
      e,
      x,
      y,
      group,
      additive,
      initial: ids,
      selected,
      origin: pan,
      pan: space.current || grip || ev.button === 1 || ev.button === 2,
      right: ev.button === 2,
      port: ev.target.dataset.port,
      handle: ev.target.dataset.handle,
      field:
        !redirected &&
        (direct ||
          (session && e?.type === "note" && ev.target.closest(".noteBody"))) &&
        ev.target.closest("[data-field]")?.dataset.field,
      bar: session || group.length === 1 ? ev.target.closest(".track") : null,
      last: [x, y],
      direction: 0,
      turns: 0,
      time: performance.now(),
    });
    if (!g.pan && e) {
      firstMove();
      select(group);
      if (!e.locked && !g.handle && !additive && get(e.zone)?.type === "mat") {
        const stack = cellGroup(els, e);
        if (stack.length > 1)
          g.hold = setTimeout(() => {
            if (gesture.current !== g || g.moved) return;
            cancelClick();
            g.stack = true;
            g.group = stack;
            select(stack);
            preview({ group: stack, stack: true });
          }, 420);
      }
      if (selected && items.length === 1 && !anchor)
        dock({ id: e.id, x: e.x + extent(e)[0], y: e.y });
    }
  }
  function travel(ev, done) {
    const g = gesture.current;
    if (!g) return;
    const x = ev.clientX,
      y = ev.clientY,
      dx = x - g.x,
      dy = y - g.y,
      e = g.e;
    if (Math.hypot(dx, dy) > 4) g.moved = true;
    if (done || g.moved) clearTimeout(g.hold);
    if (g.bar && !g.pan && (g.moved || session || g.selected)) {
      directMeter.current = e.id;
      const r = g.bar.getBoundingClientRect();
      const t =
        {
          90: (y - r.top) / r.height,
          180: (r.right - x) / r.width,
          270: (r.bottom - y) / r.height,
        }[e.angle] ?? (x - r.left) / r.width;
      const value = clamp(Math.round(t * e.max), 0, e.max);
      if (done) {
        run(e, value - e.value);
        requestAnimationFrame(() => (directMeter.current = null));
        preview(null);
        gesture.current = null;
      } else
        preview({ els: els.map((a) => (a.id === e.id ? { ...a, value } : a)) });
      return;
    }
    if (g.moved) {
      if (space.current) space.current = "pan";
      cancelClick();
      if (g.pan) {
        if (g.right) {
          rightDrag.current = true;
          pop(null);
        }
        move([g.origin[0] + dx, g.origin[1] + dy]);
      } else if (!e) {
        const [a, b] = point(g.x, g.y),
          [c, d] = point(x, y);
        const rect = {
          x: Math.min(a, c),
          y: Math.min(b, d),
          w: Math.abs(c - a),
          h: Math.abs(d - b),
        };
        const hits = els.filter(
          (t) =>
            !hidden(t) &&
            t.x <= rect.x + rect.w &&
            t.x + extent(t)[0] >= rect.x &&
            t.y <= rect.y + rect.h &&
            t.y + extent(t)[1] >= rect.y,
        );
        // Shift-click keeps the explicit selection order. A marquee uses
        // the direction in which the selected centers are spread out.
        const mid = (t, k) => (k ? t.y : t.x) + extent(t)[k] / 2;
        const span = (k) =>
          Math.max(...hits.map((t) => mid(t, k))) -
          Math.min(...hits.map((t) => mid(t, k)));
        const k = span(1) > span(0) ? 1 : 0;
        hits.sort(
          (a, b) => mid(a, k) - mid(b, k) || mid(a, 1 - k) - mid(b, 1 - k),
        );
        select([
          ...new Set([
            ...(g.additive ? g.initial : []),
            ...hits.flatMap((t) =>
              g.additive
                ? [t.id]
                : data.groups?.find((group) => group.members.includes(t.id))
                    ?.members || [t.id],
            ),
          ]),
        ]);
        preview({ rect });
      } else {
        const es = structuredClone(els),
          target = es.find((t) => t.id === e.id);
        if (g.port && !e.locked) {
          editPoint(es, target, g.port, ...point(x, y), 19 / z, extent);
        } else if (g.handle) {
          const l = g.handle.includes("l"),
            t = g.handle.includes("t"),
            [w, h] = extent(e),
            rot = e.angle % 180;
          const nw = clamp(
              Math.round(w + (l ? -dx : dx) / z),
              64,
              rot ? 4200 : 4800,
            ),
            nh = clamp(
              Math.round(h + (t ? -dy : dy) / z),
              48,
              rot ? 4800 : 4200,
            );
          target.w = rot ? nh : nw;
          target.h = rot ? nw : nh;
          if (target.type === "tile") {
            const [baseW, baseH] = naturalSize(target);
            const scale = Math.max(
              64 / baseH,
              Math.min(
                4200 / Math.max(baseW, baseH),
                Math.abs(nw - w) > Math.abs(nh - h)
                  ? nw / (rot ? baseH : baseW)
                  : nh / (rot ? baseW : baseH),
              ),
            );
            target.w = Math.round(baseW * scale);
            target.h = Math.round(baseH * scale);
          }
          const [finalW, finalH] = extent(target);
          place(target, e.x + (l ? w - finalW : 0), e.y + (t ? h - finalH : 0));
        } else {
          if (e.type === "deck") {
            const sx = x - g.last[0],
              sy = y - g.last[1],
              dir =
                Math.abs(sx) > Math.abs(sy) ? Math.sign(sx) : Math.sign(sy) * 2;
            if (Math.max(Math.abs(sx), Math.abs(sy)) > 6) {
              if (performance.now() - g.time > 500) g.turns = 0;
              if (dir === -g.direction) g.turns++;
              g.direction = dir;
              g.last = [x, y];
              g.time = performance.now();
              if (g.turns >= 2) g.shuffle = true;
            }
          }
          const anchor = snap
            ? snapPiece({ ...e, x: e.x + dx / z, y: e.y + dy / z })
            : null;
          for (const a of es.filter(
            (t) =>
              !e.locked &&
              !t.locked &&
              g.group.includes(t.id) &&
              !g.group.includes(t.zone),
          )) {
            if (a.type === "arrow")
              for (const p of [a.start, a.end])
                if (!g.group.includes(p.target)) {
                  delete p.target;
                  delete p.port;
                }
            delete a.zone;
            delete a.slot;
            if (anchor) {
              place(a, a.x + anchor.x - e.x, a.y + anchor.y - e.y);
            } else place(a, a.x + dx / z, a.y + dy / z);
          }
          if (done) {
            if (g.shuffle) {
              place(target, e.x, e.y);
              animateDeck(es, target, "shuffle");
            }
            layout(es);
            const [px, py] = point(x, y);
            if (!e.locked)
              attach(
                es,
                g.group.filter((id) => !get(id)?.locked),
                px,
                py,
                undefined,
                g.stack,
              );
            if (!e.locked && !target.zone && g.group.length === 1) {
              if (e.type === "tile") {
                snapTile(es, target);
                layout(es);
              }
              if (e.chips && mergeChips(es, target, px, py))
                place(target, e.x, e.y);
            }
          }
        }
        if (done) {
          if (g.port) layout(es);
          if (g.group.length === 1)
            dock({ id: e.id, x: target.x + extent(target)[0], y: target.y });
          if (g.shuffle || !e.locked) {
            cue(g.shuffle ? "shuffle" : e.type === "card" ? "card" : "place");
            if (!session && !g.handle && !e.locked) lastPlaced.current = e.id;
            commit({ ...data, elements: es });
          }
        } else
          preview({
            ports: g.port && !g.port.includes("control"),
            els: layout(es),
            group: e.locked ? [] : g.group.filter((k) => !get(k)?.locked),
            stack: g.stack,
            shuffle: g.shuffle,
            marker: handMarker(es, g.group, ...point(x, y)),
          });
      }
    } else if (done && !g.pan && !g.handle && !g.stack) {
      if (!e) {
        select([]);
        show("");
      } else if (g.additive)
        select(g.selected ? ids.filter((i) => i !== e.id) : g.group);
      else {
        const next = g.selected ? [e.id] : g.group;
        select(next);
        if (session || (g.group.length === 1 && next.length === 1)) tap(e, g);
        else cancelClick();
      }
    }
    if (done) {
      if (g.moved) raise(null);
      if (g.stack) select([e.id]);
      gesture.current = null;
      preview(null);
    }
  }
  function context(ev, e) {
    if (rightDrag.current && ev.target.closest(".canvas")) return;
    ev.preventDefault();
    ev.stopPropagation();
    cancelClick();
    if (!e) {
      pop(null);
      return;
    }
    if (!ids.includes(e.id)) select(pick(e.id));
    pop({ kind: "menu", x: ev.clientX, y: ev.clientY, id: e.id });
  }
  function load(d) {
    lastPlaced.current = null;
    setPins([]);
    say("");
    expand(false);
    inspect(null);
    d = structuredClone(d);
    layout(d.elements);
    d.outline ??= d.elements.map(({ id }) => ({ id }));
    change(d);
    results({});
    select([]);
    open("");
    show("");
    if (!d.elements.length) resetView();
    else all(d.elements);
  }
  const jsonText = React.useMemo(() => serialize(doc), [doc]);
  function dialog(name) {
    warn("");
    copy(false);
    input(jsonText);
    open(name);
  }
  function renderPiece(e, ghost = false) {
    const parent = shown.find((t) => t.id === e.zone);
    if (["deck", "bag"].includes(parent?.type)) return null;
    const selected = ids.includes(e.id) && !ghost;
    const [ow, oh] = dimensions(e),
      [bw, bh] = extent(e);
    const f = face(e);
    const [sw, sh] = naturalSize(e);
    const ratios = [ow / sw, oh / sh];
    const uniform = ratios.every((v) => v > 1)
      ? Math.min(...ratios)
      : ratios.every((v) => v < 1)
        ? Math.max(...ratios)
        : 1;
    const factor = ["mat", "hand"].includes(e.type) ? 1 : uniform;
    const moving = drag?.group?.includes(e.id) || ghost;
    return (
      <div
        key={e.id}
        ref={(node) => {
          if (node) nodes.current.set(e.id, node);
          else nodes.current.delete(e.id);
        }}
        data-key={e.id}
        role="button"
        tabIndex={ghost ? -1 : 0}
        aria-label={f.name || types[e.type][0]}
        className={[
          "frame",
          e.type === "arrow" ? "arrowFrame" : "",
          zone(e) ? "container" : "",
          parent?.type === "hand" ? "inHand" : "",
          e.id === raised && parent?.type === "hand" && !drag
            ? "handFocus"
            : "",
          moving && drag?.stack ? "stackLift" : "",
          drag?.group?.includes(e.id) || ghost ? "moving" : "",
          selected ? "picked" : "",
          e.locked ? "locked" : "",
        ].join(" ")}
        style={{
          left: e.x - 810,
          top: e.y - 570,
          width: bw,
          height: bh,
          scale: scales.get(e.id),
          zIndex:
            e.type === "arrow" && selected
              ? 30002
              : moving
                ? e.type === "token"
                  ? 30100
                  : 30000
                : order.get(e.id),
        }}
        onPointerEnter={(ev) => {
          if (
            parent?.type !== "hand" &&
            !ghost &&
            e.parameters?.some((p) => p.corner === "hidden")
          )
            inspect({
              id: e.id,
              rect: ev.currentTarget.getBoundingClientRect(),
            });
        }}
        onPointerLeave={() => {
          if (parent?.type !== "hand") inspect(null);
        }}
        onPointerDown={(ev) => {
          inspect(null);
          start(ev, e);
        }}
        onContextMenu={(ev) => context(ev, handHit(ev, e))}
        onKeyDown={(ev) => {
          if (ev.target === ev.currentTarget && ev.key === "Enter") {
            select(pick(e.id));
            if (session || pick(e.id).length === 1) tap(e, { selected });
          }
        }}
      >
        <div className="lift">
          {e.type === "arrow" && (
            <div className={e.color}>
              <ArrowArt e={e} selected={selected} />
            </div>
          )}
          <div
            className={[
              "piece",
              e.type,
              e.chips ? "chips" : "",
              e.mode === "wheel" ? "wheelMode" : "",
              f.color,
              e.icon === "none" ? "plain" : "",
              f.icon === "none" ? "noIcon" : "",
              f.flipped ? "back" : "",
              e.type === "text" && e.background ? "textBg" : "",
            ].join(" ")}
            style={{
              width: ow / factor,
              height: oh / factor,
              left: (bw - ow / factor) / 2,
              top: (bh - oh / factor) / 2,
              transform:
                "rotate(" + (e.angle || 0) + "deg) scale(" + factor + ")",
            }}
          >
            {e.type === "deck" && (
              <>
                <i className="packet" />
                <i className="packet" />
              </>
            )}
            <Piece
              clock={
                e.type === "timer"
                  ? ghost
                    ? { ms: 0, since: null }
                    : clocks.get(e.id)
                  : null
              }
              control={(op) => {
                if (!session) select(pick(e.id));
                control(e.id, op);
              }}
              e={f}
              count={
                zone(e)
                  ? members(shown, e).filter(
                      (t) => e.type === "bag" || t.type === "card",
                    ).length
                  : 0
              }
              pawnCount={
                e.type === "mat"
                  ? members(shown, e).filter((t) => t.type === "token").length
                  : 0
              }
              rollInfo={rolls[e.id]}
              instant={directMeter.current === e.id}
              marker={drag?.marker?.zone === e.id ? drag.marker.left : null}
              field={selected && items.length === 1 ? field : null}
              finish={() => inline(null)}
              edit={edit}
              run={(delta) => run(e, delta)}
            />
          </div>
          {!ghost && (
            <Tool
              icon={e.locked ? Lock : LockOpen}
              title={e.locked ? "位置固定を解除" : "位置を固定"}
              className="lockMark"
              onPointerDown={(ev) => ev.stopPropagation()}
              onClick={(ev) => {
                ev.stopPropagation();
                cancelClick();
                toggleLock([e.id]);
              }}
            />
          )}
          {selected && (
            <div className="handles">
              {!session &&
                !e.locked &&
                items.length === 1 &&
                e.type !== "arrow" &&
                ["tl", "tr", "bl", "br"].map((h) => (
                  <i key={h} data-handle={h} />
                ))}
            </div>
          )}
        </div>
      </div>
    );
  }
  React.useLayoutEffect(() => {
    if (items.length !== 1 || hidden(current)) dock(null);
    else dock({ id, x: current.x + extent(current)[0], y: current.y });
  }, [id, items.length, current?.zone]);
  function quick() {
    if (
      !anchor ||
      anchor.id !== id ||
      items.length !== 1 ||
      hidden(current) ||
      drag ||
      modal
    )
      return null;
    const f = face(current),
      Icon = icons[f.icon];
    const r = board.current.getBoundingClientRect();
    const x = clamp(
      r.width / 2 + pan[0] + (anchor.x - 810) * z + 9,
      4,
      r.width -
        (session ? 44 : 115) -
        (["deck", "hand"].includes(current.type) ? 66 : 0),
    );
    const y = clamp(
      r.height / 2 + pan[1] + (anchor.y - 570) * z - 44,
      4,
      r.height - 44,
    );
    function picker() {
      pop(
        popup?.kind === "palette"
          ? null
          : { kind: "palette", x: x + r.left, y: y + r.top + 42, id },
      );
    }
    return (
      <div className="quick" style={{ left: x, top: y }}>
        {!session && (
          <>
            <button title="カラーを選ぶ" onClick={picker}>
              <i className={f.color} />
            </button>
            <Tool title="アイコンを選ぶ" icon={Icon} onClick={picker} />
          </>
        )}
        {["deck", "hand"].includes(current.type) && (
          <>
            <Tool
              title="整頓"
              icon={ListOrdered}
              onClick={() => sortZone(current)}
            />
            <Tool
              title="シャッフル"
              icon={Shuffle}
              onClick={() => action("shuffle")}
            />
          </>
        )}
        <Tool
          title="90° 回転 (R)"
          icon={RotateCw}
          onClick={() => {
            cancelClick();
            action("rotate");
          }}
        />
      </div>
    );
  }
  function splitChip(e, n) {
    if (els.length >= 150) return notify("最大 150 要素です");
    const next = structuredClone(data);
    const [key] = duplicateGroup(next.elements, [e.id], types, uid);
    const copy = next.elements.find((t) => t.id === key);
    copy.value = n;
    copy.locked = false;
    delete copy.zone;
    next.elements.find((t) => t.id === e.id).value -= n;
    place(copy, e.x + extent(e)[0] + 12, e.y);
    firstMove();
    cue("place");
    commit(next);
    select([key]);
    if (!session) lastPlaced.current = key;
  }
  function release(sources, here = false, keys) {
    const next = structuredClone(data);
    const before = [];
    for (const id of new Set(sources)) {
      const source = next.elements.find((e) => e.id === id);
      if (source)
        before.push(...takeOut(next.elements, source, { here, ids: keys }));
    }
    if (!before.length) return notify("取り出せる要素がありません");
    firstMove();
    cue("draw");
    motion.current = { before, id: before[0].id };
    const label =
      (keys
        ? "置き場から取り出す"
        : here
          ? "すべてその場に出す"
          : "すべて取り出す") +
      " ・ " +
      before.length +
      " 件";
    if (session) entry(get(sources[0]).name, [label]);
    else lastPlaced.current = before.at(-1).id;
    notify(label);
    commit(next);
  }
  function sortZone(e) {
    firstMove();
    cue("card");
    mutate((es) => tidy(es, e, Object.keys(colors), Object.keys(icons)));
  }
  function menu() {
    if (!popup || !current) return;
    const e = get(popup.id) || current;
    const single = items.length === 1;
    const cmd = (name, fn) => (
      <button
        onClick={() => {
          pop(null);
          fn();
        }}
      >
        {name}
      </button>
    );
    return (
      <div
        className="popup"
        style={{
          left: clamp(popup.x, 4, innerWidth - 294),
          top: clamp(popup.y, 4, innerHeight - 500),
        }}
      >
        {popup.kind === "palette" ? (
          <Palette items={items} edit={edit} />
        ) : (
          <>
            <b>
              {single
                ? face(e).name || types[e.type][0]
                : items.length + " 件選択"}
            </b>
            {cmd(
              items.every((t) => t.locked) ? "位置固定を解除" : "位置を固定",
              () => toggleLock(ids),
            )}
            {cmd("最前面に表示", () => action("front"))}
            {cmd("最背面に表示", () => action("back"))}
            <hr />
            {e.type === "deck" && (
              <>
                {cmd("ドロー", () => action("draw", [e.id]))}
                {cmd("すべて取り出す", () => release([e.id]))}
                {cmd("すべてその場に出す", () => release([e.id], true))}
                {cmd("すべて回収", () => action("collect", [e.id]))}
                {cmd("整頓", () => sortZone(e))}
                {cmd("シャッフル", () => action("shuffle", [e.id]))}
                <hr />
              </>
            )}
            {["hand", "mat"].includes(e.type) &&
              cmd("すべて取り出す", () => release([e.id]))}
            {e.type === "hand" && (
              <>
                {cmd("整頓", () => sortZone(e))}
                {cmd("シャッフル", () => action("shuffle", [e.id]))}
                <hr />
              </>
            )}
            {get(e.zone)?.type === "hand" && (
              <>
                {cmd("手札を整頓", () => sortZone(get(e.zone)))}
                {cmd("手札をシャッフル", () => action("shuffle", [e.zone]))}
              </>
            )}
            {e.type === "timer" && (
              <>
                {cmd(
                  clocks.get(e.id).since == null ? "計測を開始" : "計測を停止",
                  () => control(e.id, "toggle"),
                )}
                {clocks.get(e.id).since != null &&
                  cmd("ラップ", () => control(e.id, "lap"))}
                {cmd("タイマーをリセット", () => control(e.id, "reset"))}
                <hr />
              </>
            )}
            {e.type === "bag" && (
              <>
                {cmd("無作為に取り出す", () => run(e))}
                {cmd("すべて取り出す", () => release([e.id]))}
                {cmd("すべて回収", () => action("gather", [e.id]))}
                <hr />
              </>
            )}
            {e.chips && e.value > 1 && (
              <>
                <form
                  className="splitForm"
                  onSubmit={(ev) => {
                    ev.preventDefault();
                    const n = ev.currentTarget.elements.quantity.valueAsNumber;
                    if (Number.isInteger(n) && n > 0 && n < e.value) {
                      pop(null);
                      splitChip(e, n);
                    }
                  }}
                >
                  <input
                    type="number"
                    aria-label="分ける枚数"
                    name="quantity"
                    defaultValue={1}
                    min={1}
                    max={e.value - 1}
                  />
                  <button className="outline">枚を分ける</button>
                </form>
                {cmd("チップを1枚分ける", () => splitChip(e, 1))}
                {cmd("チップを半分に分ける", () =>
                  splitChip(e, Math.floor(e.value / 2)),
                )}
              </>
            )}
            {e.type === "state" && cmd("次の状態へ", () => run(e))}
            {e.type === "note" &&
              cmd("付箋に書き込む", () => {
                select([e.id]);
                inline("memo");
              })}
            {e.type === "die" &&
              cmd(
                e.mode === "wheel"
                  ? "ルーレットを回す"
                  : e.mode === "dice"
                    ? "ダイスを振る"
                    : "抽選",
                () => run(e),
              )}
            {session &&
              e.type !== "die" &&
              e.rules.length > 0 &&
              cmd("ルールを実行", () => run(e))}
            {e.type === "counter" && (
              <>
                {cmd("値を増やす", () => run(e, 1))}
                {cmd("値を減らす", () => run(e, -1))}
              </>
            )}
            {items.some(portable) && (
              <>
                {items.some((a) => a.type === "card") &&
                  cmd("裏返す", () => action("flip"))}
                {items.some((t) => t.zone) &&
                  cmd("置き場から取り出す", () => movePieces())}
              </>
            )}
            <hr />
            {cmd("時計回りに 90° 回転", () => action("rotate"))}
            {!single && alignTools()}
            {!session && (
              <>
                <hr />
                {cmd("テキストを編集", () => {
                  if (single && !hidden(e))
                    inline(e.textMode === "memo" ? "memo" : "name");
                  else {
                    show("right");
                    requestAnimationFrame(() =>
                      document.querySelector('[aria-label="名前"]')?.focus(),
                    );
                  }
                })}
                {single &&
                  e.type === "card" &&
                  !hidden(e) &&
                  cmd("説明を編集", () => inline("text"))}
                <button onClick={() => pop({ ...popup, kind: "palette" })}>
                  アイコン・カラーを編集
                </button>
                {cmd("プロパティを開く", () => {
                  show("right");
                })}
                <hr />
                {cmd("プロパティをポップアップ", () => pin(selection))}
                {!single &&
                  cmd(grouping(doc, selection).label, () =>
                    mutate((_, d) => regroup(d, selection, uid)),
                  )}
                {cmd("複製", duplicate)}
                {cmd("削除", remove)}
              </>
            )}
          </>
        )}
      </div>
    );
  }
  function alignTools() {
    return (
      <div className="align flex">
        {[
          ["row", "横一列"],
          ["column", "縦一列"],
          ["stack", "重ねる"],
        ].map(([k, n]) => (
          <button
            key={k}
            onClick={() => {
              action(k);
              pop(null);
            }}
          >
            {n}
          </button>
        ))}
      </div>
    );
  }
  return (
    <>
      <header className={session ? "testing" : ""}>
        <img src="./mark.svg?v=8" width="32" />
        <b className="brand">Mechanics Lab</b>
        {session && <span className="testBadge">テスト中</span>}
        <i />
        <button
          className="project"
          disabled={!!session}
          onClick={() => dialog("プロジェクト")}
        >
          <span>{doc.name || "無題"}</span>
          <ChevronDown />
        </button>
        {!session && (
          <div className="flex history">
            <Tool
              title="元に戻す"
              icon={Undo2}
              disabled={!past.current.length}
              onClick={() => undo()}
            />
            <Tool
              title="やり直す"
              icon={Redo2}
              disabled={!future.current.length}
              onClick={() => undo(false)}
            />
          </div>
        )}
        <div className="spacer" />
        {migrationNote && (
          <button className="conversion" onClick={() => note("")}>
            {migrationNote} ×
          </button>
        )}
        {session && (
          <Tool
            title="プレイを元に戻す"
            icon={Undo2}
            disabled={!playPast.current.length}
            onClick={undoPlay}
          />
        )}
        <Tool
          title="スナップモード"
          icon={Grid2X2}
          className={snap ? "active" : ""}
          aria-pressed={snap}
          onClick={() => {
            setSnap(!snap);
            try {
              localStorage.setItem("lab-grid", snap ? "off" : "on");
            } catch {}
          }}
        />
        <Tool
          title="グローバル設定"
          icon={Globe2}
          aria-expanded={globals}
          className={globals ? "active" : ""}
          onClick={() => {
            expand(!globals);
            if (session) show(globals ? "" : "right");
          }}
        />
        <Tool
          title={dark ? "ライトモード" : "ダークモード"}
          icon={dark ? Sun : Moon}
          onClick={() => theme(!dark)}
        />
        <Tool
          title="ショートカット一覧"
          icon={Keyboard}
          onClick={() => dialog("ショートカット一覧")}
        />
        <Tool
          title="使い方"
          icon={CircleHelp}
          onClick={() => dialog("使い方")}
        />
        {session ? (
          <>
            <Tool
              title={audio ? "操作音をオフ" : "操作音をオン"}
              icon={audio ? Volume2 : VolumeX}
              aria-pressed={audio}
              onClick={() => {
                setAudio(!audio);
                try {
                  localStorage.setItem("lab-sound", audio ? "off" : "on");
                } catch {}
              }}
            />
            <button
              className="outline"
              title="リセット"
              onClick={() => {
                results({});
                cancelClick();
                recordPlay();
                resetClocks();
                test(structuredClone(doc));
                log([]);
              }}
            >
              <RotateCcw />
              <span>リセット</span>
            </button>
            <button className="primary" title="編集に戻る" onClick={toggle}>
              <Square fill="currentColor" />
              <span>編集に戻る</span>
            </button>
          </>
        ) : (
          <>
            <button className="outline" onClick={() => dialog("JSON 入出力")}>
              <FileJson />
              JSON
            </button>
            <button className="primary" onClick={toggle}>
              <Play fill="currentColor" />
              プレイ<span>テスト</span>
            </button>
          </>
        )}
      </header>
      <main className={session ? "playing" : ""}>
        {!session && (
          <Side side="left" open={panel === "left"}>
            <Heading title="要素を追加" icon={Box}>
              <Box />
              要素を追加
            </Heading>
            <div>
              {categories.map((category) => (
                <React.Fragment key={category.name}>
                  <Heading minor>{category.name}</Heading>
                  <div className="palette">
                    {category.keys.map((type) => {
                      const [name, I] = types[type];
                      return (
                        <button
                          key={type}
                          onPointerDown={(ev) => {
                            if (ev.button !== 0) return;
                            ev.currentTarget.setPointerCapture(ev.pointerId);
                            gesture.current = {
                              type,
                              x: ev.clientX,
                              y: ev.clientY,
                            };
                          }}
                          onPointerMove={(ev) => {
                            const g = gesture.current;
                            if (g?.type !== type) return;
                            if (
                              Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > 4
                            )
                              g.moved = true;
                            if (g.moved) {
                              const pane =
                                ev.currentTarget.closest(".sideScroll");
                              const box = pane.getBoundingClientRect();
                              if (
                                ev.clientX < box.right &&
                                ev.clientY > box.bottom - 30
                              )
                                pane.scrollTop += 16;
                              const hit = document.elementFromPoint(
                                ev.clientX,
                                ev.clientY,
                              );
                              if (hit?.closest(".layers"))
                                return preview({
                                  tree: true,
                                  folder:
                                    hit.closest("[data-folder]")?.dataset
                                      .folder,
                                });
                              preview({
                                ghost: fresh(
                                  type,
                                  point(ev.clientX, ev.clientY),
                                ),
                              });
                            }
                          }}
                          onPointerUp={(ev) => {
                            const g = gesture.current;
                            if (g?.type !== type) return;
                            gesture.current = null;
                            preview(null);
                            const r = board.current.getBoundingClientRect();
                            const hit = document.elementFromPoint(
                              ev.clientX,
                              ev.clientY,
                            );
                            if (!g.moved) add(type);
                            else if (hit?.closest(".layers"))
                              add(
                                type,
                                null,
                                hit.closest("[data-folder]")?.dataset.folder,
                              );
                            else if (
                              ev.clientX >= r.left &&
                              ev.clientX <= r.right &&
                              ev.clientY >= r.top &&
                              ev.clientY <= r.bottom
                            )
                              add(type, point(ev.clientX, ev.clientY));
                          }}
                          onPointerCancel={() => {
                            gesture.current = null;
                            preview(null);
                          }}
                          onClick={(ev) => {
                            if (!ev.detail) add(type);
                          }}
                        >
                          <I />
                          {name}
                        </button>
                      );
                    })}
                  </div>
                </React.Fragment>
              ))}
            </div>
            <Outliner
              drag={drag}
              key={doc.id}
              {...{ doc, ids, pick, focus, context, hidden, change }}
              select={(keys) => {
                select(keys);
                if (innerWidth <= 950) show("");
              }}
            />
          </Side>
        )}
        <div className="workArea">
          <div
            className={"canvas " + (grip ? "grip" : "")}
            ref={board}
            onPointerDown={(ev) => start(ev, null)}
            onPointerMove={(ev) => {
              trackHand(ev);
              travel(ev, false);
            }}
            onPointerLeave={() => {
              raise(null);
              inspect(null);
            }}
            onPointerUp={(ev) => travel(ev, true)}
            onPointerCancel={() => {
              gesture.current = null;
              preview(null);
            }}
          >
            {!session && (
              <Tool
                className="mobileL"
                title="要素"
                icon={PanelLeft}
                onClick={() => show(panel === "left" ? "" : "left")}
              />
            )}
            <Tool
              className="mobileR"
              title="詳細"
              icon={PanelRight}
              onClick={() => show(panel === "right" ? "" : "right")}
            />
            <div
              className="origin"
              style={{
                transform:
                  "translate(" +
                  pan[0] +
                  "px," +
                  pan[1] +
                  "px) scale(" +
                  z +
                  ")",
              }}
            >
              <div
                className="paper"
                style={
                  snap
                    ? {
                        backgroundSize: grid + "px " + grid + "px",
                        backgroundPosition: "-12px -12px",
                      }
                    : { backgroundSize: 20 / z + "px " + 20 / z + "px" }
                }
              />
              {shown.map((e) => renderPiece(e))}
              {data.groups?.map((g) => {
                if (!g.members.every((key) => ids.includes(key))) return null;
                const visible = shown.filter(
                  (e) => g.members.includes(e.id) && !hidden(e),
                );
                if (!visible.length) return null;
                const { x, y, width, height } = bounds(visible);
                return (
                  <div
                    key={g.id}
                    className="groupBox"
                    style={{
                      left: x - 818,
                      top: y - 578,
                      width: width + 16,
                      height: height + 16,
                    }}
                  >
                    <span>{g.name || "グループ"}</span>
                  </div>
                );
              })}
              {drag?.ports &&
                attachable(shown, id).flatMap((t) =>
                  anchors(t, extent).map(([x, y], i) => (
                    <i
                      key={t.id + ":" + i}
                      className="portDot"
                      style={{ left: x - 810, top: y - 570 }}
                    />
                  )),
                )}
              {drag?.ghost && renderPiece(drag.ghost, true)}
              {drag?.rect && (
                <div
                  className="marquee"
                  style={{
                    left: drag.rect.x - 810,
                    top: drag.rect.y - 570,
                    width: drag.rect.w,
                    height: drag.rect.h,
                  }}
                />
              )}
            </div>
            {!els.length && !drag && (
              <p className="empty">「要素を追加」から配置してみましょう</p>
            )}
            {items.length > 1 && (
              <div className="toolbar">
                <Placement
                  items={items}
                  action={action}
                  patch={patch}
                  align={alignTools()}
                >
                  {items.some((e) => e.type === "card") && (
                    <Tool
                      icon={FlipHorizontal2}
                      title="裏返す"
                      onClick={() => action("flip")}
                    />
                  )}
                  {!session && (
                    <>
                      {groupButton}
                      <Tool
                        title="プロパティをポップアップ"
                        icon={ExternalLink}
                        onClick={() => pin(selection)}
                      />
                      <Tool title="複製" icon={Copy} onClick={duplicate} />
                      <Tool title="削除" icon={Trash2} onClick={remove} />
                    </>
                  )}
                </Placement>
              </div>
            )}
            {quick()}
            <div className="zoom flex">
              <Tool
                title="範囲選択"
                icon={MousePointer2}
                className={!grip ? "active" : ""}
                onClick={() => hold(false)}
              />
              <Tool
                title="視点移動"
                icon={Hand}
                className={grip ? "active" : ""}
                onClick={() => hold(true)}
              />
              <i />
              <Tool
                title="縮小"
                icon={Minus}
                onClick={() => zoomAt(zoom / 1.15)}
              />
              <button onClick={resetView}>{Math.round(zoom * 100)}%</button>
              <Tool
                title="拡大"
                icon={Plus}
                onClick={() => zoomAt(zoom * 1.15)}
              />
              <i />
              <Tool title="全体を表示" icon={Scan} onClick={() => all()} />
            </div>
            {(message ||
              saveError ||
              drag?.shuffle ||
              (session && logs.length > 0)) && (
              <div className="notice">
                {saveError
                  ? "一時保存できません。JSON を書き出してください"
                  : drag?.shuffle
                    ? "離してシャッフル"
                    : message ||
                      logs[0]?.name + "　" + logs[0]?.lines.join("　")}
              </div>
            )}
          </div>
          <div
            className="windowDock"
            hidden={!!session}
            onWheel={(ev) => {
              const dock = ev.currentTarget;
              if (
                ev.target.closest(".floatingWindow") ||
                ev.deltaX ||
                dock.scrollWidth <= dock.clientWidth
              )
                return;
              dock.scrollLeft -= ev.deltaY;
            }}
          >
            {editorGlobals && (
              <FloatingWindow
                title="グローバル設定"
                icon={Globe2}
                close={() => openEditorGlobals(false)}
              >
                <Globals
                  data={doc}
                  commit={change}
                  notify={notify}
                  close={() => openEditorGlobals(false)}
                  paste={(id) => action("paste", [id])}
                />
              </FloatingWindow>
            )}
            {pins.map((keys, i) => {
              if (!keys.every(get)) return null;
              const e = get(keys[0]);
              const title =
                keys.length > 1
                  ? grouping(data, keys).exact?.name ||
                    keys.length + " 件のプロパティ"
                  : e.name || types[e.type][0];
              return (
                <FloatingWindow
                  key={keys.join()}
                  request={keys}
                  offset={30 * (1 + (i % 6))}
                  title={title}
                  icon={SlidersHorizontal}
                  close={() => setPins((old) => old.filter((a) => a !== keys))}
                >
                  {commands(keys, true).inspector()}
                </FloatingWindow>
              );
            })}
          </div>
        </div>
        <Side side="right" open={panel === "right"}>
          <React.Fragment key={session ? (globals ? "globals" : "play") : id}>
            {session && globals ? (
              <Globals
                {...{ data, run, notify }}
                commit={(next) => {
                  firstMove();
                  commit(next);
                }}
                paste={(id) => action("paste", [id])}
                playing={!!session}
                close={() => expand(false)}
              />
            ) : session ? (
              <>
                <Heading title="プレイログ" icon={Play}>
                  <Play />
                  プレイログ
                </Heading>
                <div className="pad">
                  {!logs.length && (
                    <p>
                      右クリックで操作一覧を表示。ダブルクリックでカードを裏返し、デッキを回収できます。
                    </p>
                  )}
                  {logs.map((l, i) => (
                    <article key={i}>
                      <b>{l.name}</b>
                      {l.lines.map((s, j) => (
                        <p key={j}>{s}</p>
                      ))}
                    </article>
                  ))}
                </div>
              </>
            ) : (
              inspector()
            )}
          </React.Fragment>
        </Side>
      </main>
      {hover && !drag && !popup && !modal && (
        <HiddenStats e={get(hover.id)} rect={hover.rect} icons={icons} />
      )}
      {menu()}
      {modal && (
        <div
          className="shade"
          onPointerDown={(ev) => {
            if (ev.target === ev.currentTarget) open("");
          }}
        >
          <div className="modal" role="dialog" aria-label={modal}>
            <div className="line">
              <h3>{modal}</h3>
              <Tool title="閉じる" icon={X} onClick={() => open("")} />
            </div>
            {modal === "プロジェクト" ? (
              <>
                <label>プロジェクト名</label>
                <input
                  value={doc.name}
                  maxLength="48"
                  onChange={(ev) => change({ ...doc, name: ev.target.value })}
                />
                <p>現在の編集内容は「元に戻す」で復元できます。</p>
                <div className="flex templates">
                  <button className="outline" onClick={() => load(blank())}>
                    <Plus />
                    白紙から作る
                  </button>
                  <button
                    className="outline"
                    onClick={() => load(tableExample())}
                  >
                    カードテーブル
                  </button>
                  <button
                    className="outline"
                    onClick={() => load(raceExample())}
                  >
                    ダイスレース
                  </button>
                  <button className="outline" onClick={() => load(sample)}>
                    コンボバトル
                  </button>
                </div>
              </>
            ) : modal === "ショートカット一覧" ? (
              <div className="keys">
                {[
                  [
                    "Ctrl / ⌘ + A",
                    "全選択（マット・手札・デッキ選択時は中身）",
                  ],
                  ["Ctrl / ⌘ + D", "選択した要素を複製"],
                  ["Ctrl / ⌘ + S", "JSON 入出力を開く"],
                  ["Ctrl / ⌘ + Z", "編集・プレイを元に戻す"],
                  ["Space", "プレイテストの開始・停止"],
                  ["R", "時計回りに 90° 回転"],
                  ["F", "位置固定の切り替え"],
                  ["マス内で長押し", "同じマスのカードとコマをまとめて移動"],
                  ["Shift + クリック", "選択を追加・解除"],
                  ["矢印キー", "1 移動（Shift で 10）"],
                  ["Delete / Backspace", "選択した要素を削除"],
                  ["Ctrl / ⌘ + Shift + Z", "編集をやり直す"],
                  ["Space + ドラッグ", "視点移動"],
                  ["ホイール", "拡大・縮小"],
                  ["Esc", "閉じる・選択解除"],
                ].map(([k, v]) => (
                  <div className="line" key={k}>
                    <kbd>{k}</kbd>
                    {v}
                  </div>
                ))}
                <p>
                  複製・削除・履歴操作は編集時のみ。文字入力中は入力を優先します。
                </p>
              </div>
            ) : modal === "使い方" ? (
              <>
                <p>
                  プロジェクト名から白紙の試作を作成できます。要素をクリックまたはドラッグして追加し、位置は矢印キーでも調整できます。空白をドラッグして範囲選択、Shift
                  で追加選択。ホイールで拡大縮小、右ドラッグ、スペース＋ドラッグまたは手のアイコンで視点を移動します。
                </p>
                <p>
                  右クリックで操作一覧。編集時の最初のクリックは選択のみ。文字は再クリックで直接編集、アイコンとカラーは選択時の右上メニューで変更します。四隅をドラッグしてサイズを変更します。
                </p>
                <p>
                  回転は R
                  キーか右上メニュー。カードはダブルクリックで反転。プレイマット・手札・デッキにドラッグして配置します。デッキはクリックでドロー、ダブルクリックで回収、左右に振って離すとシャッフルします。
                </p>
                <p>
                  ルールはクリック時に上から順に判定し、すべての条件を満たすと効果を順に実行します。カードの四隅やコマの名前の下に固有値を表示できます。非表示の値はマウスを重ねて確認できます。
                </p>
                <p>
                  複数選択して「グループ化」を押すと、右のプロパティで名前を変更できます。グループ内の要素をもう一度クリックすると単体で選べます。Shift
                  を押しながらクリックすると、個別に選択を追加・解除できます。
                </p>
                <p>
                  チップはカウンターの表示形式、ルーレットは乱数の抽選モードから選べます。ステートマシンでは状態ごとの遷移先を設定できます。袋はクリックで1個抽選、右クリックで回収します。
                </p>
                <p>
                  矢印は両端をドラッグして接続します。ベジェ曲線の黄色い点で曲がり方を調整できます。付箋はプレイ中も本文に書き込めます。
                </p>
                <p>
                  左右のカラムは境界をドラッグして幅を変更できます。見出しをクリックすると項目を折りたためます。アウトライナーでフォルダを作成し、要素やフォルダをドラッグして整理できます。フォルダ名のクリックで配下を全選択できます。
                </p>
                <p>
                  デッキの右クリックから「すべて取り出す」でドロー先へ、「すべてその場に出す」でデッキの外へ順番に並べます。手札・プレイマットからも全件取り出せます。
                </p>
                <p>
                  プロパティ右上の矢印で別ウィンドウを開きます。タイトルバーをクリックすると折りたたみ、ドラッグすると移動、最小化すると右下に収納できます。
                </p>
                <p>
                  右上の地球アイコンでグローバル設定を開きます。タグを作り、プロパティで要素に付けると、効果で種別とタグを選んでまとめて操作できます。ルールセットは効果から呼び出すか、プレイ中に直接実行できます。
                </p>
                <p>
                  上部のグリッドボタンでスナップを切り替えます。位置固定や重なり順はプロパティの上段から変更できます。地球アイコンで開いた設定は見出しをドラッグして移動できます。
                </p>
                <p>
                  タイマーはラップと終了時の記録を20件まで残します。一時停止・再開は記録されません。プレイ中も
                  Ctrl / ⌘ + Z で操作を取り消せます。
                </p>
                <p>
                  サンプルでは「攻撃 → 連撃 →
                  連撃」でコンボが発動します。ターン終了で行動ポイントが回復します。
                </p>
                <p>
                  プレイ中はコマの移動や数値の手動変更も可能です。編集に戻ると初期状態に戻ります。編集内容はこのブラウザに一時保存します。長期保存には
                  JSON を書き出してください。
                </p>
              </>
            ) : (
              <>
                <p>
                  編集内容を書き出すか、JSON を貼り付けて読み込めます。{" "}
                  <a href="./mechanics.schema.json" download>
                    スキーマ v{version}
                  </a>
                </p>
                <div className="flex">
                  <a
                    className="outline"
                    href={
                      "data:application/json;charset=utf-8," +
                      encodeURIComponent(jsonText)
                    }
                    download={doc.id + ".json"}
                  >
                    <Download />
                    書き出す
                  </a>
                  <button
                    className="outline"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(jsonText);
                        copy(true);
                      } catch {
                        warn("コピーできません。テキストを選択してください。");
                      }
                    }}
                  >
                    {copied ? <Check /> : <Copy />}編集内容をコピー
                  </button>
                </div>
                <textarea
                  spellCheck="false"
                  aria-label="JSON"
                  value={json}
                  onChange={(ev) => {
                    input(ev.target.value);
                    warn("");
                  }}
                />
                {error && <p role="alert">{error}</p>}
                <div className="line">
                  <label className="outline">
                    <Upload />
                    ファイル選択
                    <input
                      hidden
                      type="file"
                      accept=".json"
                      onChange={async (ev) => {
                        const file = ev.target.files[0];
                        if (file) {
                          input(await file.text());
                          warn("");
                        }
                      }}
                    />
                  </label>
                  <button
                    className="primary"
                    onClick={() => {
                      try {
                        let message = "";
                        const imported = parse(
                          json,
                          (text) => (message = text),
                        );
                        note(message);
                        if (session) toggle();
                        load(imported);
                      } catch (e) {
                        warn(e.message);
                      }
                    }}
                  >
                    検証して置き換える
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
