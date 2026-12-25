import React, { useState, useRef, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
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
  Layers,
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
import { parse, play, numeric, clamp } from "./engine";
import { types, icons, colors, Tool, Num, Piece, Rules } from "./parts";
import "./style.css";
const uid = () => crypto.randomUUID();
const blank = () => ({
  name: "無題の試作",
  version: 1,
  id: uid(),
  elements: [],
});
const size = {
  card: [204, 254],
  counter: [204, 116],
  token: [86, 86],
  die: [160, 56],
  button: [204, 54],
  text: [430, 54],
};
function App() {
  const [doc, write] = useState(sample),
    [session, test] = useState(null),
    [id, select] = useState("hit"),
    [logs, log] = useState([]),
    [modal, open] = useState(""),
    [json, input] = useState(""),
    [error, warn] = useState(""),
    [panel, show] = useState(""),
    [zoom, scale] = useState(1),
    [fit, setFit] = useState(1),
    [pan, move] = useState([0, 0]),
    [drag, preview] = useState(null),
    [copied, copy] = useState(false);
  const board = useRef(),
    gesture = useRef(),
    past = useRef([]),
    future = useRef([]);
  const data = session || doc,
    els = data.elements,
    current = els.find((e) => e.id === id),
    z = fit * zoom;
  function change(next) {
    past.current = [...past.current.slice(-79), doc];
    future.current = [];
    write(next);
  }
  function undo(back = true) {
    const [from, to] = back ? [past, future] : [future, past];
    if (from.current.length) {
      to.current.push(doc);
      write(from.current.pop());
    }
  }
  function patch(key, p) {
    const next = {
      ...data,
      elements: els.map((e) => (e.id === key ? { ...e, ...p } : e)),
    };
    session ? test(next) : change(next);
  }
  const edit = (p) => patch(id, p);
  function resetView() {
    scale(1);
    move([0, 0]);
  }
  function center() {
    return [810 - pan[0] / z, 570 - pan[1] / z];
  }
  function focus(e) {
    select(e.id);
    move([
      (810 - e.x - size[e.type][0] / 2) * z,
      (570 - e.y - size[e.type][1] / 2) * z,
    ]);
    show("right");
  }
  function add(type, pos, base) {
    if (els.length >= 150) return alert("最大 150 要素です");
    const [w, h] = size[type],
      [x, y] = pos || center();
    const e = {
      type,
      name: types[type][0],
      color: "green",
      icon: type === "card" ? "star" : "none",
      text: "",
      rules: [],
      value: 1,
      max: type === "die" ? 6 : 10,
      ...base,
      id: uid(),
      x: clamp(Math.round(x - w / 2), 0, 1440),
      y: clamp(Math.round(y - h / 2), 0, 1040),
    };
    if (base) {
      e.name = (base.name + " 2").slice(0, 48);
      e.rules = structuredClone(base.rules);
      for (const r of e.rules)
        for (const a of [...r.conditions, ...r.effects])
          if (a.target === base.id) a.target = e.id;
    }
    change({ ...doc, elements: [...els, e] });
    select(e.id);
    show("");
  }
  function remove() {
    const remaining = els.filter((e) => e.id !== id);
    const refs = (r) =>
      [...r.conditions, ...r.effects].some((a) => a.target === id);
    if (
      remaining.some((e) => e.rules.some(refs)) &&
      !confirm("この要素を参照するルールも削除しますか？")
    )
      return;
    change({
      ...doc,
      elements: remaining.map((e) => ({
        ...e,
        rules: e.rules.filter((r) => !refs(r)),
      })),
    });
    select(null);
  }
  function toggle() {
    test(session ? null : structuredClone(doc));
    log([]);
    show("");
  }
  useEffect(() => {
    const ro = new ResizeObserver(([{ contentRect: r }]) =>
      setFit(Math.min(1.22, (r.width - 52) / 656, (r.height - 126) / 506)),
    );
    ro.observe(board.current);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    function key(ev) {
      if (modal || ev.target.matches("input,textarea,select") || ev.isComposing)
        return;
      if (ev.key === "Escape") {
        if (panel) show("");
        else if (session) toggle();
        else select(null);
      }
      if (session) return;
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        undo(!ev.shiftKey);
      }
      if (!current) return;
      if (["Backspace", "Delete"].includes(ev.key)) remove();
      const step = ev.shiftKey ? 10 : 1;
      const d = {
        ArrowLeft: [-step, 0],
        ArrowRight: [step, 0],
        ArrowUp: [0, -step],
        ArrowDown: [0, step],
      }[ev.key];
      if (d) {
        ev.preventDefault();
        edit({
          x: clamp(current.x + d[0], 0, 1440),
          y: clamp(current.y + d[1], 0, 1040),
        });
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  function run(e, delta) {
    const result = play(data, e.id, delta);
    test(result.next);
    log([{ name: e.name, lines: result.log }, ...logs].slice(0, 40));
  }
  function start(ev, e) {
    if (ev.button !== 0 || ev.target.closest("button")) return;
    ev.stopPropagation();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    gesture.current = { e, x: ev.clientX, y: ev.clientY, pan };
    if (e && !session) select(e.id);
  }
  function travel(ev, done) {
    const g = gesture.current;
    if (!g) return;
    const dx = ev.clientX - g.x,
      dy = ev.clientY - g.y,
      e = g.e;
    if (Math.hypot(dx, dy) > 4) g.moved = true;
    if (g.moved) {
      if (!e) move([g.pan[0] + dx, g.pan[1] + dy]);
      else {
        const p = {
          x: clamp(Math.round(e.x + dx / z), 0, 1440),
          y: clamp(Math.round(e.y + dy / z), 0, 1040),
        };
        if (done) patch(e.id, p);
        else preview({ ...p, id: e.id });
      }
    } else if (done) {
      if (!e) {
        select(null);
        show("");
      } else if (session) run(e);
      else show("right");
    }
    if (done) {
      gesture.current = null;
      preview(null);
    }
  }
  function load(d) {
    change(d);
    select(d.elements[0]?.id);
    open("");
    show("");
    resetView();
  }
  const jsonText = JSON.stringify(doc, null, 2);
  function dialog(name) {
    warn("");
    copy(false);
    input(jsonText);
    open(name);
  }
  const selected = current && types[current.type],
    LayerIcon = selected?.[1];
  return (
    <>
      <header>
        <img src="./mark.svg" width="32" />
        <b className="brand">Mechanics Lab</b>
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
        <Tool
          title="使い方"
          icon={CircleHelp}
          onClick={() => dialog("使い方")}
        />
        {session ? (
          <>
            <button
              className="outline"
              onClick={() => {
                test(structuredClone(doc));
                log([]);
              }}
            >
              <RotateCcw />
              リセット
            </button>
            <button className="primary" onClick={toggle}>
              <Square fill="currentColor" />
              編集に戻る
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
          <aside className={"left " + (panel === "left" ? "opened" : "")}>
            <h3>
              <Box />
              要素を追加
            </h3>
            <div className="palette">
              {Object.entries(types).map(([type, [name, I]]) => (
                <button
                  draggable
                  key={type}
                  onDragStart={(ev) =>
                    ev.dataTransfer.setData("lab/type", type)
                  }
                  onClick={() => add(type)}
                >
                  <I />
                  {name}
                </button>
              ))}
            </div>
            <h3>
              <Layers />
              レイヤー
              <span className="spacer" />
              <small>{els.length}</small>
            </h3>
            <div className="layers">
              {els.map((e) => {
                const I = types[e.type][1];
                return (
                  <button
                    key={e.id}
                    className={e.color + (e.id === id ? " active" : "")}
                    onClick={() => {
                      select(e.id);
                      show("right");
                    }}
                    onDoubleClick={() => focus(e)}
                  >
                    <I />
                    <span>{e.name || types[e.type][0]}</span>
                    <i />
                  </button>
                );
              })}
            </div>
          </aside>
        )}
        <div
          className="canvas"
          ref={board}
          onPointerDown={(ev) => start(ev, null)}
          onPointerMove={(ev) => travel(ev, false)}
          onPointerUp={(ev) => travel(ev, true)}
          onPointerCancel={() => {
            gesture.current = null;
            preview(null);
          }}
          onDragOver={(ev) => ev.preventDefault()}
          onDrop={(ev) => {
            ev.preventDefault();
            const type = ev.dataTransfer.getData("lab/type");
            if (session || !Object.hasOwn(types, type)) return;
            const r = board.current.getBoundingClientRect(),
              [x, y] = center();
            add(type, [
              x + (ev.clientX - r.left - r.width / 2) / z,
              y + (ev.clientY - r.top - r.height / 2) / z,
            ]);
          }}
          style={{ backgroundPosition: pan[0] + "px " + pan[1] + "px" }}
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
                "translate(" + pan[0] + "px," + pan[1] + "px) scale(" + z + ")",
            }}
          >
            {els.map((e) => {
              const pos = drag?.id === e.id ? drag : e;
              return (
                <div
                  key={e.id}
                  role="button"
                  tabIndex="0"
                  aria-label={e.name}
                  onKeyDown={(ev) => {
                    if (
                      ev.target === ev.currentTarget &&
                      ["Enter", " "].includes(ev.key)
                    ) {
                      ev.preventDefault();
                      if (session) run(e);
                      else {
                        select(e.id);
                        show("right");
                      }
                    }
                  }}
                  className={[
                    "piece",
                    e.type,
                    e.color,
                    !session && id === e.id ? "selected" : "",
                    drag?.id === e.id ? "drag" : "",
                  ].join(" ")}
                  style={{
                    left: pos.x - 810,
                    top: pos.y - 570,
                    width: size[e.type][0],
                    height: size[e.type][1],
                  }}
                  onPointerDown={(ev) => start(ev, e)}
                >
                  <Piece e={e} active={!!session} run={(d) => run(e, d)} />
                  {!session && id === e.id && (
                    <div className="handles">
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {!els.length && (
            <p className="empty">「要素を追加」から配置してみましょう</p>
          )}
          <div className="zoom flex">
            <Tool
              title="縮小"
              icon={Minus}
              onClick={() => scale(Math.max(0.3, zoom - 0.1))}
            />
            <button onClick={resetView}>{Math.round(zoom * 100)}%</button>
            <Tool
              title="拡大"
              icon={Plus}
              onClick={() => scale(Math.min(3, zoom + 0.1))}
            />
            <i />
            <Tool
              title="全体を表示"
              icon={Scan}
              onClick={() => {
                if (!els.length) return resetView();
                const bounds = ["x", "y"].map((k, i) => [
                  Math.min(...els.map((e) => e[k])),
                  Math.max(...els.map((e) => e[k] + size[e.type][i])),
                ]);
                const r = board.current.getBoundingClientRect(),
                  s = Math.min(
                    1.5,
                    (r.width - 50) / (bounds[0][1] - bounds[0][0]),
                    (r.height - 130) / (bounds[1][1] - bounds[1][0]),
                  );
                scale(s / fit);
                move(
                  bounds.map(
                    ([a, b], i) => ((i ? 570 : 810) - (a + b) / 2) * s,
                  ),
                );
              }}
            />
          </div>
          {session && logs.length > 0 && (
            <div className="notice">
              {logs[0].name}　{logs[0].lines.join("　")}
            </div>
          )}
        </div>
        <aside
          className={"right " + (panel === "right" ? "opened" : "")}
          key={session ? "play" : id}
        >
          {session ? (
            <>
              <h3>
                <Play />
                プレイログ
              </h3>
              <div className="pad">
                {!logs.length && (
                  <p>
                    要素をクリックしてルールを実行。ドラッグで自由に移動できます。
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
            <>
              <h3>
                <SlidersHorizontal />
                プロパティ
                <div className="spacer" />
                {current && (
                  <>
                    <Tool
                      title="複製"
                      icon={Copy}
                      onClick={() =>
                        add(
                          current.type,
                          [
                            current.x + size[current.type][0] / 2 + 26,
                            current.y + size[current.type][1] / 2 + 26,
                          ],
                          current,
                        )
                      }
                    />
                    <Tool title="削除" icon={Trash2} onClick={remove} />
                  </>
                )}
              </h3>
              {!current ? (
                <p className="pad">編集する要素を選択してください。</p>
              ) : (
                <>
                  <div className="pad">
                    <label>
                      <LayerIcon />
                      {selected[0]}名
                    </label>
                    <input
                      maxLength="48"
                      value={current.name}
                      onChange={(ev) => edit({ name: ev.target.value })}
                    />
                    {current.type === "card" && (
                      <>
                        <label>説明</label>
                        <input
                          maxLength="180"
                          value={current.text}
                          onChange={(ev) => edit({ text: ev.target.value })}
                        />
                      </>
                    )}
                    {numeric(current) && (
                      <div className="flex">
                        {["value", "max"].map((k) => (
                          <div key={k}>
                            <label>{k === "value" ? "初期値" : "最大値"}</label>
                            <Num
                              value={current[k]}
                              min={
                                k === "max" || current.type === "die" ? 1 : 0
                              }
                              max={k === "max" ? 99999 : current.max}
                              onChange={(v) =>
                                edit(
                                  k === "max"
                                    ? {
                                        max: v,
                                        value: Math.min(current.value, v),
                                      }
                                    : { value: v },
                                )
                              }
                            />
                          </div>
                        ))}
                      </div>
                    )}
                    <label>カラー</label>
                    <div className="flex colors">
                      {Object.entries(colors).map(([c, n]) => (
                        <button
                          title={n}
                          key={c}
                          className={c + (current.color === c ? " chosen" : "")}
                          onClick={() => edit({ color: c })}
                        />
                      ))}
                    </div>
                    {current.type !== "die" && (
                      <>
                        <label>アイコン</label>
                        <div className="flex symbols">
                          {Object.entries(icons).map(([icon, I]) => (
                            <Tool
                              title={icon}
                              key={icon}
                              icon={I}
                              className={current.icon === icon ? "active" : ""}
                              onClick={() => edit({ icon })}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                  <h3>
                    <Workflow />
                    ルール <small>{current.rules.length}</small>
                  </h3>
                  <div className="pad">
                    <Rules
                      rules={current.rules}
                      targets={els.filter(numeric)}
                      update={edit}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </aside>
      </main>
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
                <div className="flex">
                  <button className="outline" onClick={() => load(blank())}>
                    <Plus />
                    白紙から作る
                  </button>
                  <button className="outline" onClick={() => load(sample)}>
                    サンプルを開く
                  </button>
                </div>
              </>
            ) : modal === "使い方" ? (
              <>
                <p>
                  プロジェクト名から白紙の試作を作成できます。要素をクリックまたはドラッグして追加し、位置は矢印キーでも調整できます。空白をドラッグすると視点が移動します。
                </p>
                <p>
                  ルールはクリック時に上から順に判定し、すべての条件を満たすと効果を順に実行します。カード左上の数字は最初のルールにある最初の「≥」の値です。説明文は自由に編集できます。
                </p>
                <p>
                  サンプルでは「攻撃 → 連撃 →
                  連撃」でコンボが発動します。ターン終了で行動ポイントが回復します。
                </p>
                <p>
                  プレイ中はコマの移動や数値の手動変更も可能です。編集に戻ると初期状態に戻ります。再読み込みで編集内容は消えるため、JSON
                  を書き出してください。
                </p>
              </>
            ) : (
              <>
                <p>
                  編集内容を書き出すか、JSON を貼り付けて読み込めます。{" "}
                  <a href="./mechanics.schema.json" download>
                    スキーマ v1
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
                        load(parse(json));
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
