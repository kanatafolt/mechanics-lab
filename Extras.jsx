import React from "react";
import {
  Plus,
  Trash2,
  MoveRight,
  Spline,
  ArrowRight,
  PackageOpen,
} from "lucide-react";
import { endpoints } from "./geometry";

export const defaultSectors = () =>
  ["A", "B", "C", "D"].map((name) => ({ name, weight: 1 }));
export function Wheel({ e, info }) {
  const wheel = React.useRef(null);
  const total = e.sectors.reduce((sum, s) => sum + s.weight, 0);
  let offset = 0;
  const slices = e.sectors.map((s, i) => {
    const a = offset,
      b = (offset += (s.weight / total) * 360);
    return {
      angle: (a + b) / 2,
      fill:
        "hsl(" +
        ((210 + i * 137.51) % 360) +
        " 71% 78%) " +
        a +
        "deg " +
        b +
        "deg",
      ...s,
    };
  });
  const angle = -slices[e.value - 1].angle;
  React.useLayoutEffect(() => {
    if (info && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      wheel.current.animate(
        [
          { transform: "rotate(0deg)" },
          { transform: "rotate(" + (1440 + angle) + "deg)" },
        ],
        { duration: 940, easing: "cubic-bezier(.12,.65,.18,1)" },
      );
  }, [info]);
  return (
    <div className="roulette">
      <div
        className="wheelDisc"
        ref={wheel}
        style={{
          background:
            "conic-gradient(" + slices.map((s) => s.fill).join(",") + ")",
          transform: "rotate(" + angle + "deg)",
        }}
      >
        {slices.map((s, i) => (
          <b
            key={i}
            style={{
              transform: "rotate(" + s.angle + "deg) translateY(-51px)",
            }}
          >
            {i + 1}
          </b>
        ))}
      </div>
      <strong>
        {e.value} ・ {e.sectors[e.value - 1].name}
      </strong>
    </div>
  );
}
export function ArrowArt({ e, selected }) {
  const marker = React.useId();
  const { start: a, end: b } = e;
  const control = (p) => p.x + p.cx + " " + (p.y + p.cy);
  const d =
    "M" +
    a.x +
    " " +
    a.y +
    (e.curve ? " C" + control(a) + " " + control(b) + " " : " L") +
    b.x +
    " " +
    b.y;
  return (
    <svg className="arrowArt" width={e.w} height={e.h}>
      <defs>
        <marker
          id={marker}
          viewBox="0 0 10 10"
          refX="9"
          refY="5"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M0 0 L10 5 L0 10 L2 5Z" fill="currentColor" />
        </marker>
      </defs>
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        markerEnd={"url(#" + marker + ")"}
      />
      <path
        d={d}
        className="arrowHit"
        fill="none"
        stroke="transparent"
        strokeWidth="20"
      />
      {selected &&
        !e.locked &&
        endpoints.map((side) => {
          const p = e[side];
          return (
            <g key={side}>
              {e.curve && (
                <>
                  <line
                    x1={p.x}
                    y1={p.y}
                    x2={p.x + p.cx}
                    y2={p.y + p.cy}
                    stroke="currentColor"
                    strokeDasharray="5 3"
                  />
                  <circle
                    data-port={side + "-control"}
                    cx={p.x + p.cx}
                    cy={p.y + p.cy}
                    r="8"
                    fill="#ffda86"
                  />
                </>
              )}
              <circle
                data-port={side}
                r="9"
                cx={p.x}
                cy={p.y}
                fill={p.target ? "#71e6bd" : "white"}
              />
            </g>
          );
        })}
    </svg>
  );
}
export function Sequence({ e, patch }) {
  const state = e.type === "state",
    key = state ? "states" : "sectors",
    rows = e[key],
    max = state ? 32 : 16;
  const save = (list, value = e.value) =>
    patch({
      [key]: list,
      max: list.length - (state ? 1 : 0),
      value: Math.min(value, list.length - (state ? 1 : 0)),
    });
  function remove(i) {
    const rest = rows.filter((_, j) => i !== j);
    const remap = (n) => (n === i ? 0 : n > i ? n - 1 : n);
    if (state)
      save(
        rest.map((r) => ({ ...r, next: remap(r.next) })),
        remap(e.value),
      );
    else save(rest, remap(e.value - 1) + 1);
  }
  return (
    <div className="sequence">
      {state && (
        <>
          <label>初期状態</label>
          <select
            aria-label="初期状態"
            value={e.value}
            onChange={(ev) => patch({ value: +ev.target.value })}
          >
            {rows.map((r, i) => (
              <option value={i} key={i}>
                {i} ・ {r.name}
              </option>
            ))}
          </select>
        </>
      )}
      <label>{state ? "状態名 → クリック時の遷移先" : "項目名 ・ 重み"}</label>
      {rows.map((r, i) => {
        const change = (p) =>
          save(rows.map((t, j) => (j === i ? { ...t, ...p } : t)));
        return (
          <div className="seqRow" key={i}>
            <small>{i + (state ? 0 : 1)}</small>
            <input
              aria-label={(state ? "状態名" : "項目名") + (i + 1)}
              maxLength={24}
              value={r.name}
              onChange={(ev) => change({ name: ev.target.value })}
            />
            {state ? (
              <>
                <ArrowRight />
                <select
                  aria-label={"遷移先" + (i + 1)}
                  value={r.next}
                  onChange={(ev) => change({ next: +ev.target.value })}
                >
                  {rows.map((t, j) => (
                    <option key={j} value={j}>
                      {j} ・ {t.name}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <input
                type="number"
                min="1"
                max="999"
                aria-label={"重み" + (i + 1)}
                value={r.weight}
                onChange={(ev) =>
                  change({
                    weight: Math.max(
                      1,
                      Math.min(999, Math.trunc(+ev.target.value)),
                    ),
                  })
                }
              />
            )}
            <button
              title="項目を削除"
              disabled={rows.length <= 2}
              onClick={() => remove(i)}
            >
              <Trash2 />
            </button>
          </div>
        );
      })}
      <button
        className="outline"
        disabled={rows.length >= max}
        onClick={() => {
          const list = rows.slice();
          if (state && rows.at(-1).next === 0)
            list[list.length - 1] = { ...rows.at(-1), next: rows.length };
          save([
            ...list,
            state
              ? { name: "状態 " + rows.length, next: 0 }
              : { name: "項目 " + (rows.length + 1), weight: 1 },
          ]);
        }}
      >
        <Plus />
        {state ? "状態を追加" : "項目を追加"}
      </button>
      <small>
        {state
          ? "状態番号はルールの条件・代入に使用できます。"
          : "当選確率は重みの比率で決まります。結果は項目番号です。"}
      </small>
    </div>
  );
}
export function ExtraSettings({ e, patch, els, action, drill }) {
  if (e.type === "note")
    return (
      <>
        <label>付箋の本文</label>
        <textarea
          aria-label="付箋の本文"
          value={e.memo}
          maxLength={2000}
          onChange={(ev) => patch({ memo: ev.target.value })}
        />
        <small>プレイ中も本文をクリックして書き込めます。</small>
      </>
    );
  if (e.type === "state") return <Sequence {...{ e, patch }} />;
  if (e.type === "bag") {
    const inside = els.filter((t) => t.zone === e.id);
    return (
      <>
        <label>袋の中身 ・ {inside.length} 個</label>
        <p>カード、コマ、チップ、タイルをドラッグして入れます。</p>
        <div className="flex">
          <button className="outline" onClick={() => action("pick")}>
            <PackageOpen />
            取り出す
          </button>
          <button className="outline" onClick={() => action("gather")}>
            すべて回収
          </button>
        </div>
        {inside.map((t) => (
          <button key={t.id} className="bagEntry" onClick={() => drill([t.id])}>
            {t.name}
          </button>
        ))}
      </>
    );
  }
  if (e.type === "arrow")
    return (
      <>
        <label>矢印の形状</label>
        <div className="flex">
          {[false, true].map((v) => (
            <button
              key={String(v)}
              className={"outline " + (!!e.curve === v ? "active" : "")}
              onClick={() => patch({ curve: v })}
            >
              {v ? <Spline /> : <MoveRight />}
              {v ? "ベジェ曲線" : "直線"}
            </button>
          ))}
        </div>
        <p>
          両端の丸をドラッグして接続します。曲線では黄色い点で曲がり方を調整できます。
        </p>
      </>
    );
}
