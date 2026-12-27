import { Wheel } from "./Extras";
import {
  ShoppingBag,
  Shapes,
  Waypoints,
  StickyNote,
  MoveUpRight,
} from "lucide-react";
import { Stopwatch } from "./timer";
import { actions, labels, arithmetic, numeric } from "./engine";
import React from "react";
import {
  Crown,
  Gem,
  Coins,
  KeyRound,
  Lock,
  Flag,
  Target,
  Trophy,
  Skull,
  Ghost,
  Bug,
  Leaf,
  Moon,
  Sun,
  Snowflake,
  Droplet,
  Mountain,
  Anchor,
  Compass,
  Timer,
  Clock,
  Grid3X3,
  GalleryHorizontalEnd,
  Layers,
  Copy,
  RectangleVertical,
  Hash,
  MousePointer2,
  ChessPawn,
  Type,
  Dices,
  Sword,
  Swords,
  Zap,
  Heart,
  Flame,
  Shield,
  RefreshCw,
  Star,
  Ban,
  Plus,
  ChevronLeft,
  ChevronRight,
  Trash2,
  X,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
export const types = {
  card: ["カード", RectangleVertical],
  counter: ["カウンター", Hash],
  button: ["ボタン", MousePointer2],
  token: ["コマ", ChessPawn],
  text: ["テキスト", Type],
  die: ["乱数", Dices],
  bag: ["袋", ShoppingBag],
  tile: ["タイル", Shapes],
  state: ["ステートマシン", Waypoints],
  note: ["付箋", StickyNote],
  arrow: ["矢印", MoveUpRight],
  mat: ["プレイマット", Grid3X3],
  hand: ["手札", GalleryHorizontalEnd],
  deck: ["デッキ", Layers],
  timer: ["タイマー", Timer],
};
export const icons = {
  sword: Sword,
  swords: Swords,
  bolt: Zap,
  heart: Heart,
  flame: Flame,
  shield: Shield,
  cycle: RefreshCw,
  star: Star,
  dice: Dices,
  none: Ban,
  crown: Crown,
  gem: Gem,
  coins: Coins,
  key: KeyRound,
  lock: Lock,
  flag: Flag,
  target: Target,
  trophy: Trophy,
  skull: Skull,
  ghost: Ghost,
  bug: Bug,
  leaf: Leaf,
  moon: Moon,
  sun: Sun,
  snow: Snowflake,
  drop: Droplet,
  mountain: Mountain,
  anchor: Anchor,
  compass: Compass,
  clock: Clock,
};
export const colors = {
  blue: "ブルー",
  red: "コーラル",
  yellow: "イエロー",
  green: "グリーン",
  violet: "パープル",
  gray: "グレー",
};
export function Tool({ title, icon: I, ...props }) {
  return (
    <button aria-label={title} title={title} {...props}>
      <I />
    </button>
  );
}
export function Num({ value, onChange, min = -99999, max = 99999, ...props }) {
  const [draft, setDraft] = React.useState(null);
  return (
    <input
      type="number"
      {...props}
      min={min}
      max={max}
      value={draft ?? value}
      onBlur={() => setDraft(null)}
      onKeyDown={(ev) => {
        if (ev.key === "Enter") ev.currentTarget.blur();
      }}
      onChange={(ev) => {
        const text = ev.target.value;
        setDraft(text);
        if (text !== "")
          onChange(Math.min(max, Math.max(min, Math.trunc(+text))));
      }}
      onFocus={(ev) => ev.target.select()}
    />
  );
}
function Art({ icon }) {
  const Icon = icons[icon];
  return (
    <div className="art">
      <Icon strokeWidth={1.65} />
    </div>
  );
}
function Meter({ e, instant }) {
  const ref = React.useRef(null),
    last = React.useRef(e.value);
  React.useLayoutEffect(() => {
    const from = last.current,
      to = e.value;
    last.current = to;
    const segments = ref.current.querySelectorAll("i div");
    const step =
      segments.length > 1 ? Math.min(60, 245 / Math.abs(to - from)) : 90;
    segments.forEach((el, i) => {
      el.getAnimations().forEach((anim) => anim.cancel());
      if (
        instant ||
        from === to ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        return;
      if (
        segments.length > 1 &&
        (i < Math.min(from, to) || i >= Math.max(from, to))
      )
        return;
      const delay =
        segments.length === 1
          ? 0
          : step * (to > from ? i - from : from - i - 1);
      const pct = (v) =>
        segments.length === 1
          ? Math.min(100, (v / e.max) * 100) + "%"
          : i < v
            ? "100%"
            : "0%";
      el.animate([{ width: pct(from) }, { width: pct(to) }], {
        duration: step,
        delay,
        fill: "backwards",
        easing: "linear",
      });
    });
  }, [e.value, e.max, instant]);
  return (
    <div
      ref={ref}
      className="track"
      role="slider"
      aria-label={e.name}
      aria-valuemin={0}
      aria-valuemax={e.max}
      aria-valuenow={e.value}
    >
      {Array.from({ length: e.max <= 10 ? e.max : 1 }, (_, i) => (
        <i key={i}>
          <div
            style={{
              width:
                (e.max <= 10 ? +(e.value > i) : e.value / e.max) * 100 + "%",
            }}
          />
        </i>
      ))}
    </div>
  );
}
function DiceFaces({ e, info, symbol }) {
  const multi = e.mode === "dice" && (e.count > 1 || e.sides === 100);
  let faces = [e.value];
  if (multi) {
    if (info?.value === e.value) faces = info.faces;
    else if (e.sides === 100)
      faces = [
        String(Math.floor((e.value % 100) / 10) * 10).padStart(2, "0"),
        e.value % 10,
      ];
    else {
      let left = e.value - e.count;
      faces = Array.from({ length: e.count }, () => {
        const n = Math.min(left, e.sides - 1);
        left -= n;
        return 1 + n;
      });
    }
  }
  return (
    <div className={"diceGroup" + (multi ? " multi" : "")} title={info?.detail}>
      {faces.map((n, i) => (
        <div key={i} className="dieFace">
          {symbol}
          <b>{n}</b>
        </div>
      ))}
      {multi && <strong className="total">= {e.value}</strong>}
    </div>
  );
}
function InlineText({ value, limit, edit, finish, multiline }) {
  const ref = React.useRef(null);
  React.useLayoutEffect(() => {
    const node = ref.current;
    node.textContent = value;
    node.focus();
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }, []);
  return (
    <span
      ref={ref}
      role="textbox"
      className="inline"
      contentEditable="plaintext-only"
      onBlur={finish}
      onInput={(ev) => {
        const el = ev.currentTarget;
        const text = Array.from(
          multiline ? el.innerText : el.textContent.replace(/[\r\n]/g, " "),
        )
          .slice(0, limit)
          .join("");
        if (text !== (multiline ? el.innerText : el.textContent)) {
          el.textContent = text;
          window.getSelection().collapse(el, el.childNodes.length);
        }
        edit(text);
      }}
      onKeyDown={(ev) => {
        ev.stopPropagation();
        if (
          !ev.nativeEvent.isComposing &&
          (ev.key === "Escape" ||
            (ev.key === "Enter" && (!multiline || ev.ctrlKey || ev.metaKey)))
        ) {
          ev.preventDefault();
          finish();
        }
      }}
    />
  );
}
function BackArt({ icon }) {
  const I = icons[icon];
  return (
    <svg viewBox="-60 -60 120 120" className="backArt" aria-hidden="true">
      <g stroke="currentColor" fill="none" strokeWidth="1.6">
        {[0, 30, 60].map((a) => (
          <rect
            key={a}
            transform={"rotate(" + a + ")"}
            x="-38"
            y="-38"
            width="76"
            height="76"
            rx="9"
          />
        ))}
        <circle r="30" />
        {[0, 90, 180, 270].map((a) => (
          <path
            key={a}
            transform={"rotate(" + a + ")"}
            d="M0 -43l4 5-4 5-4-5Z"
            fill="currentColor"
          />
        ))}
      </g>
      <I x="-18" y="-18" width="36" height="36" strokeWidth="1.6" />
    </svg>
  );
}
function CounterValue({ e, run }) {
  const [draft, set] = React.useState(null);
  if (draft === null)
    return (
      <b
        className="currentNumber"
        title="現在値を編集"
        onPointerDown={(ev) => ev.stopPropagation()}
        onClick={(ev) => {
          ev.stopPropagation();
          set(String(e.value));
        }}
      >
        {e.value}
      </b>
    );
  function save() {
    if (draft !== "")
      run(Math.min(e.max, Math.max(0, Math.trunc(Number(draft)))) - e.value);
    set(null);
  }
  return (
    <input
      type="number"
      className="inline currentNumber"
      aria-label="現在値"
      autoFocus
      onFocus={(ev) => ev.target.select()}
      value={draft}
      onChange={(ev) => set(ev.target.value)}
      onBlur={save}
      onKeyDown={(ev) => {
        ev.stopPropagation();
        if (ev.key === "Enter") ev.currentTarget.blur();
        if (ev.key === "Escape") set(null);
      }}
    />
  );
}
export function Piece({
  clock,
  control,
  e,
  run,
  count,
  pawnCount,
  field,
  edit,
  finish,
  rollInfo,
  instant,
  marker,
}) {
  const Icon = icons[e.icon],
    symbol = e.icon !== "none" && <Icon />;
  const label = (k = "name") =>
    field === k ? (
      <InlineText
        value={e[k] ?? e.name}
        multiline={k === "memo"}
        limit={k === "name" ? 48 : k === "memo" ? 2000 : 180}
        finish={finish}
        edit={(v) => edit({ [k]: v })}
      />
    ) : (
      <span data-field={k}>{e[k] ?? (k === "memo" ? e.name : "")}</span>
    );
  if (e.type === "arrow") return null;
  if (e.type === "tile")
    return (
      <div className={"tileBody " + e.shape}>
        {symbol}
        {label()}
      </div>
    );
  if (e.type === "note")
    return (
      <>
        <b>{label()}</b>
        <div className="noteBody" data-field="memo">
          {label("memo")}
        </div>
      </>
    );
  if (e.type === "bag")
    return (
      <>
        <ShoppingBag className="bagIcon" />
        <b>{count}</b>
        {label()}
      </>
    );
  if (e.type === "state")
    return (
      <>
        {label()}
        <div className={"stateValue " + (e.value ? "on" : "")}>
          <i />
          {e.states[e.value].name}
        </div>
        <div className="stateDots">
          {e.states.map((t, i) => (
            <i key={i} className={i === e.value ? "on" : ""} />
          ))}
        </div>
      </>
    );
  if (e.type === "die" && e.mode === "wheel")
    return (
      <>
        {label()}
        <Wheel e={e} info={rollInfo} />
      </>
    );
  if (e.type === "counter" && e.chips)
    return (
      <>
        {label()}
        <div className="coin" style={{ "--depth": Math.min(8, e.value) }}>
          {symbol}
          <CounterValue e={e} run={run} />
        </div>
        <div className="stepper">
          <Tool title="減らす" icon={ChevronLeft} onClick={() => run(-1)} />
          <Tool title="増やす" icon={ChevronRight} onClick={() => run(1)} />
        </div>
      </>
    );
  if (e.type === "text") {
    const memo = e.textMode === "memo";
    return (
      <div
        className={"textBody " + (memo ? "memo" : "")}
        style={{
          textAlign: e.horizontal || "left",
          justifyContent: {
            left: "flex-start",
            center: "center",
            right: "flex-end",
          }[e.horizontal || "left"],
          alignItems: {
            top: "flex-start",
            center: "center",
            bottom: "flex-end",
          }[e.vertical || "center"],
        }}
      >
        {symbol}
        {label(memo ? "memo" : "name")}
      </div>
    );
  }
  if (e.type === "timer")
    return (
      <Stopwatch {...{ clock, control, e }}>
        {symbol}
        {label()}
      </Stopwatch>
    );
  if (e.type === "token")
    return (
      <>
        <div className="pinLabel">
          {label()}
          <div className="pinStats">
            <Badges e={e} />
          </div>
        </div>
        <div className="pin">{symbol}</div>
      </>
    );
  if (e.type === "deck")
    return (
      <>
        {symbol}
        {label()}
        <b>{count} 枚</b>
      </>
    );
  if (["hand", "mat"].includes(e.type))
    return (
      <>
        <div className="caption">
          {symbol}
          {label()} ・ {count} 枚{pawnCount > 0 && " ・ " + pawnCount + " コマ"}
        </div>
        {marker != null && (
          <i className="insertion" style={{ left: marker - 3 }} />
        )}
        {e.type === "mat" && (
          <div
            className="cells"
            style={{
              gridTemplateColumns: "repeat(" + (e.cols || 3) + ",1fr)",
              gridTemplateRows: "repeat(" + (e.rows || 1) + ",1fr)",
            }}
          >
            {Array.from({ length: (e.rows || 1) * (e.cols || 3) }, (_, i) => (
              <i key={i} />
            ))}
          </div>
        )}
      </>
    );
  if (e.type === "card") {
    return (
      <>
        {!e.flipped && <Badges e={e} />}
        {e.icon !== "none" &&
          (e.flipped ? <BackArt icon={e.icon} /> : <Art icon={e.icon} />)}
        <strong>{label()}</strong>
        <small>{label("text")}</small>
      </>
    );
  }
  if (e.type === "counter")
    return (
      <>
        <div className="counterName">
          {symbol}
          {label()}
        </div>
        <div className="score">
          <CounterValue e={e} run={run} />
          <span>/ {e.max}</span>
          <div className="stepper">
            <Tool title="減らす" icon={ChevronLeft} onClick={() => run(-1)} />
            <Tool title="増やす" icon={ChevronRight} onClick={() => run(1)} />
          </div>
        </div>
        <Meter e={e} instant={instant} />
      </>
    );
  if (e.type === "die")
    return (
      <>
        <DiceFaces e={e} info={rollInfo} symbol={symbol} />
        <div className="dieText">
          {label()}
          <small>
            {e.mode === "dice"
              ? e.count + "d" + e.sides
              : (e.min ?? 1) + " 〜 " + e.max}
          </small>
        </div>
      </>
    );
  return (
    <>
      {symbol}
      {label()}
    </>
  );
}
const comparison = [">=", ">", "=", "!=", "<", "<="];
const compareText = { ">=": "≥", "<=": "≤", "!=": "≠" };
function sourceKey(ref) {
  if (typeof ref === "number") return "";
  if (typeof ref === "string") return ref;
  if (ref.tag) return "#" + ref.kind + ":" + ref.tag;
  return ref.shared ?? ":" + ref.parameter;
}
function ValueField({
  title,
  value,
  choices,
  change,
  allowNumber = true,
  left = false,
}) {
  const key = sourceKey(value);
  return (
    <div className="valueField">
      <select
        aria-label={title}
        title={choices.find((t) => t.key === key)?.label || "固定値"}
        value={key}
        onChange={(ev) => {
          const item = choices.find((t) => t.key === ev.target.value);
          if (!item)
            return change(choices.find((t) => t.key === key)?.value ?? 1);
          change(
            left
              ? item.ref
              : item.type === "parameter"
                ? item.ref
                : { shared: item.key },
          );
        }}
      >
        {allowNumber && <option value="">固定値</option>}
        {choices.map((t) => (
          <option key={t.key} value={t.key}>
            {t.label}
          </option>
        ))}
      </select>
      {typeof value === "number" && (
        <Num aria-label={title + "の数値"} value={value} onChange={change} />
      )}
    </div>
  );
}
export function Rules({ rules, els, owner, update, copyRule, data }) {
  const numericSources = [...els, ...(data.globals || [])];
  const kinds = {
    ...Object.fromEntries(Object.entries(types).map(([k, v]) => [k, v[0]])),
    parameter: "固有パラメータ",
    global: "グローバルパラメータ",
    ruleset: "ルールセット",
  };
  const choices = [
    ...numericSources.filter(numeric).map((t) => ({
      key: t.id,
      type: t.type,
      label: t.name || t.id,
      ref: t.id,
      value: t.value,
    })),
    ...(owner.parameters || []).map((p) => ({
      key: ":" + p.id,
      type: "parameter",
      label: p.name,
      ref: { card: owner.id, parameter: p.id },
      value: p.value,
    })),
  ];
  const direct = [
    ...choices,
    ...[...els, ...(owner.type === "ruleset" ? [] : data.sets || [])]
      .filter((t) => actions[t.type] && !numeric(t))
      .map((t) => ({
        key: t.id,
        type: t.type,
        label: t.name || t.id,
        ref: t.id,
      })),
  ].map((t) => ({ ...t, label: t.label + (t.ref === owner.id ? " ★" : "") }));
  const groups = Object.keys(types)
    .filter((k) => actions[k])
    .flatMap((kind) =>
      (data.tags || []).map((tag) => {
        const ref = { tag: tag.id, kind },
          count = els.filter(
            (e) => e.type === kind && e.tags?.includes(tag.id),
          ).length;
        return {
          key: sourceKey(ref),
          type: kind,
          label: "#" + tag.name + " (" + count + ")",
          ref,
        };
      }),
    );
  const effects = [...direct, ...groups],
    available = [...new Set(effects.map((t) => t.type))];
  const set = (fn) => {
    const copy = structuredClone(rules);
    fn(copy);
    update({ rules: copy });
  };
  function group(i, key) {
    const cond = key === "conditions",
      rows = rules[i][key],
      targets = cond ? choices : effects;
    const ops = (target) =>
      cond
        ? comparison
        : actions[targets.find((t) => t.key === sourceKey(target))?.type] || [];
    const make = (target, op = ops(target)[0], value = 1) =>
      cond || arithmetic(op) ? { target, op, value } : { target, op };
    return (
      <section>
        <div className="line">
          {cond ? "条件" : "効果"}
          <Tool
            title={cond ? "条件を追加" : "効果を追加"}
            icon={Plus}
            disabled={(!cond && !targets.length) || rows.length >= 20}
            onClick={() =>
              set((d) => d[i][key].push(make(targets[0]?.ref ?? 0)))
            }
          />
        </div>
        {!rows.length && <small>{cond ? "常に実行" : "効果なし"}</small>}
        {rows.map((a, j) => {
          const kind = targets.find((t) => t.key === sourceKey(a.target))?.type;
          const replace = (item) => set((d) => (d[i][key][j] = item));
          return (
            <div className={cond ? "logicRow" : "logicRow effectRow"} key={j}>
              {!cond && (
                <select
                  aria-label="対象の種別"
                  value={kind}
                  onChange={(ev) => {
                    const t = effects.find((t) => t.type === ev.target.value);
                    replace(
                      make(
                        t.ref,
                        ops(t.ref).includes(a.op) ? a.op : ops(t.ref)[0],
                        a.value,
                      ),
                    );
                  }}
                >
                  {available.map((k) => (
                    <option key={k} value={k}>
                      {kinds[k]}
                    </option>
                  ))}
                </select>
              )}
              <ValueField
                left
                title={cond ? "左辺" : "対象"}
                value={a.target}
                choices={
                  cond ? targets : targets.filter((t) => t.type === kind)
                }
                allowNumber={cond}
                change={(t) =>
                  replace(
                    make(t, ops(t).includes(a.op) ? a.op : ops(t)[0], a.value),
                  )
                }
              />
              <select
                aria-label="演算"
                value={a.op}
                onChange={(ev) =>
                  replace(make(a.target, ev.target.value, a.value))
                }
              >
                {ops(a.target).map((op) => (
                  <option key={op} value={op}>
                    {cond ? compareText[op] || op : labels[op]}
                  </option>
                ))}
              </select>
              <Tool
                title="行を削除"
                icon={X}
                onClick={() => set((d) => d[i][key].splice(j, 1))}
              />
              {(cond || arithmetic(a.op)) && (
                <ValueField
                  title="右辺"
                  value={a.value}
                  choices={choices}
                  change={(value) => replace({ ...a, value })}
                />
              )}
            </div>
          );
        })}
      </section>
    );
  }
  return (
    <>
      {rules.map((r, i) => (
        <article key={i}>
          <div className="line">
            <b>
              {owner.type === "ruleset" ? "実行時" : "クリック時"}　
              {String(i + 1).padStart(2, "0")}
            </b>
            <div className="flex">
              <Tool
                title="このルールをコピー"
                icon={Copy}
                onClick={() => copyRule(r)}
              />
              {rules.length > 1 && (
                <Tool
                  title={i ? "上へ" : "下へ"}
                  icon={i ? ArrowUp : ArrowDown}
                  onClick={() =>
                    set((d) => d.splice(i ? i - 1 : 1, 0, ...d.splice(i, 1)))
                  }
                />
              )}
              <Tool
                title="ルールを削除"
                icon={Trash2}
                onClick={() => set((d) => d.splice(i, 1))}
              />
            </div>
          </div>
          {group(i, "conditions")}
          {group(i, "effects")}
        </article>
      ))}
      <button
        className="outline wide"
        disabled={rules.length >= 20}
        onClick={() => set((d) => d.push({ conditions: [], effects: [] }))}
      >
        <Plus />
        ルールを追加
      </button>
    </>
  );
}

function Badges({ e }) {
  return e.parameters
    ?.filter((p) => p.corner !== "hidden")
    .map((p) => {
      const I = icons[p.icon];
      return (
        <b
          key={p.id}
          className={["badge", p.corner, p.color || ""].join(" ")}
          title={p.name}
          aria-label={p.name + " " + p.value}
        >
          {p.icon !== "none" && <I />}
          {p.value}
        </b>
      );
    });
}
