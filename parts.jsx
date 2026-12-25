import React from "react";
import {
  Grid3X3,
  GalleryHorizontalEnd,
  Layers,
  Copy,
  RectangleVertical,
  Hash,
  MousePointer2,
  Circle,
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
  Minus,
  Trash2,
  X,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
export const types = {
  card: ["カード", RectangleVertical],
  counter: ["カウンター", Hash],
  button: ["ボタン", MousePointer2],
  token: ["コマ", Circle],
  text: ["テキスト", Type],
  die: ["ダイス", Dices],
  mat: ["プレイマット", Grid3X3],
  hand: ["手札", GalleryHorizontalEnd],
  deck: ["デッキ", Layers],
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
  return (
    <input
      type="number"
      {...props}
      min={min}
      max={max}
      value={value}
      onChange={(ev) =>
        onChange(Math.min(max, Math.max(min, Math.trunc(+ev.target.value))))
      }
      onFocus={(ev) => ev.target.select()}
    />
  );
}
function Art({ icon }) {
  const Icon = icons[icon];
  const blade = (
    <g stroke="#202631" strokeWidth="3" strokeLinejoin="round">
      <path fill="#fff" d="M-10 12V-35L0-52 10-35V12Z" />
      <path fill="var(--shade)" stroke="none" d="M0-46V10H8V-34Z" />
      <path d="M0-32V8" fill="none" strokeWidth="2" />
      <path fill="var(--tone)" d="M-5 14H5V40H-5Z" />
      <path d="M-5 25L5 20M-5 34L5 29" strokeWidth="2" />
      <path fill="white" d="M-21 9H21V18H-21ZM-7 39H7V47H-7Z" />
    </g>
  );
  return (
    <svg viewBox="-90 -63 180 126" className="art">
      <circle r="50" fill="var(--shade)" opacity=".63" />
      <g stroke="#252934" fill="white" strokeWidth="2">
        <path d="M-54-39q1 9 9 10-8 1-9 10-1-9-9-10 8-1 9-10ZM55 6q1 12 11 13-10 1-11 13-1-12-11-13 10-1 11-13Z" />
        <path d="M-64 10l12-3m-6 14 8-5m101-28 12-6m-9 14h13" />
      </g>
      {icon === "sword" ? (
        <g transform="rotate(42) scale(1.15)">{blade}</g>
      ) : icon === "swords" ? (
        [-42, 42].map((a) => (
          <g key={a} transform={"rotate(" + a + ") scale(1.04)"}>
            {blade}
          </g>
        ))
      ) : icon === "bolt" ? (
        <path
          d="M15-53L-35 8H-4L-14 51 38-13H7Z"
          fill="white"
          stroke="#202631"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      ) : (
        icon !== "none" && (
          <Icon
            x="-38"
            y="-38"
            width="76"
            height="76"
            fill="white"
            strokeWidth="1.3"
          />
        )
      )}
    </svg>
  );
}
export function Piece({ e, run, active, count, field, edit, finish }) {
  const Icon = icons[e.icon],
    symbol = e.icon !== "none" && <Icon />;
  const label = (k = "name") =>
    field === k ? (
      <input
        className="inline"
        autoFocus
        onFocus={(ev) => ev.target.select()}
        onBlur={finish}
        onKeyDown={(ev) => {
          if (
            !ev.nativeEvent.isComposing &&
            ["Enter", "Escape"].includes(ev.key)
          )
            finish();
        }}
        maxLength={k === "name" ? 48 : 180}
        value={e[k]}
        onChange={(ev) => edit({ [k]: ev.target.value })}
      />
    ) : (
      <span data-field={k}>{e[k]}</span>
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
          {label()} ・ {count} 枚
        </div>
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
    const cost = e.rules[0]?.conditions.find((a) => a.op === ">=");
    return (
      <>
        {!e.flipped && cost && <b className="cost">{cost.value}</b>}
        {e.icon !== "none" && <Art icon={e.icon} />}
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
          {active && (
            <Tool title="減らす" icon={Minus} onClick={() => run(-1)} />
          )}
          <b>{e.value}</b>
          <span>/ {e.max}</span>
          {active && <Tool title="増やす" icon={Plus} onClick={() => run(1)} />}
        </div>
        <div className="track">
          {Array.from({ length: e.max <= 10 ? e.max : 1 }, (_, i) => (
            <i key={i}>
              <div
                style={{
                  width:
                    (e.max <= 10 ? +(e.value > i) : e.value / e.max) * 100 +
                    "%",
                }}
              />
            </i>
          ))}
        </div>
      </>
    );
  if (e.type === "die")
    return (
      <>
        {symbol}
        {label()}　{e.value}
      </>
    );
  return (
    <>
      {symbol}
      {label()}
    </>
  );
}
export function Rules({ rules, targets, update, copyRule }) {
  const set = (fn) => {
    const copy = structuredClone(rules);
    fn(copy);
    update({ rules: copy });
  };
  function group(i, key) {
    const cond = key === "conditions",
      rows = rules[i][key];
    return (
      <section>
        <div className="line">
          {cond ? "条件" : "効果"}
          <Tool
            title={cond ? "条件を追加" : "効果を追加"}
            icon={Plus}
            disabled={!targets.length || rows.length >= 20}
            onClick={() =>
              set((d) =>
                d[i][key].push({
                  target: targets[0].id,
                  op: cond ? ">=" : "+",
                  value: 1,
                }),
              )
            }
          />
        </div>
        {!rows.length && <small>{cond ? "常に実行" : "効果なし"}</small>}
        {rows.map((a, j) => {
          const edit = (patch) =>
            set((d) => Object.assign(d[i][key][j], patch));
          return (
            <div className="row" key={j}>
              <select
                aria-label="対象"
                value={a.target}
                onChange={(ev) => edit({ target: ev.target.value })}
              >
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name || t.id}
                  </option>
                ))}
              </select>
              <select
                aria-label="演算"
                value={a.op}
                onChange={(ev) => edit({ op: ev.target.value })}
              >
                {(cond
                  ? [">=", ">", "=", "!=", "<", "<="]
                  : ["+", "-", "="]
                ).map((o) => (
                  <option value={o} key={o}>
                    {{ ">=": "≥", "<=": "≤", "!=": "≠" }[o] || o}
                  </option>
                ))}
              </select>
              <Num
                aria-label="数値"
                value={a.value}
                onChange={(value) => edit({ value })}
              />
              <Tool
                title="行を削除"
                icon={X}
                onClick={() => set((d) => d[i][key].splice(j, 1))}
              />
            </div>
          );
        })}
      </section>
    );
  }
  return (
    <>
      {!targets.length && (
        <p>カウンターかダイスを置くと条件や効果を設定できます。</p>
      )}
      {rules.map((r, i) => (
        <article key={i}>
          <div className="line">
            <b>クリック時　{String(i + 1).padStart(2, "0")}</b>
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
