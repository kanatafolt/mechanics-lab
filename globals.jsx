import React, { useState } from "react";
import {
  Copy,
  ClipboardPaste,
  Globe2,
  X,
  Plus,
  Trash2,
  Play,
  Tags,
  Workflow,
  Hash,
  ChevronDown,
} from "lucide-react";
import { Num, Rules, Tool } from "./parts";
import { parse } from "./engine";

const names = { globals: "パラメータ", tags: "タグ", sets: "ルールセット" };
export function Globals({ data, commit, playing, run, close, notify, paste }) {
  const [expanded, expand] = useState(null);
  const copyRule = async (r) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(r, null, 2));
      notify("ルールをコピーしました");
    } catch {
      notify("コピーできませんでした");
    }
  };
  const list = (k) => data[k] || [];
  function update(k, id, changes) {
    commit({
      ...data,
      [k]: list(k).map((t) => (t.id === id ? { ...t, ...changes } : t)),
    });
  }
  function add(k) {
    const id = crypto.randomUUID(),
      name = names[k] + " " + (list(k).length + 1);
    const row = {
      id,
      name,
      ...(k === "globals"
        ? { type: "global", value: 0, max: 99999 }
        : k === "sets"
          ? { type: "ruleset", rules: [] }
          : {}),
    };
    if (k === "sets") expand(id);
    commit({ ...data, [k]: [...list(k), row] });
  }
  function remove(k, id) {
    const next = { ...data, [k]: list(k).filter((t) => t.id !== id) };
    if (k === "tags")
      next.elements = data.elements.map((t) =>
        t.tags ? { ...t, tags: t.tags.filter((v) => v !== id) } : t,
      );
    try {
      parse(JSON.stringify(next));
    } catch {
      return notify("参照しているルールを先に変更してください");
    }
    commit(next);
  }
  function heading(k, I) {
    return (
      <h3>
        <I />
        {names[k]} <small>{list(k).length}</small>
        <div className="spacer" />
        {!playing && (
          <Tool
            title={"グローバル" + names[k] + "を追加"}
            icon={Plus}
            disabled={list(k).length >= 64}
            onClick={() => add(k)}
          />
        )}
      </h3>
    );
  }
  function name(k, t) {
    return playing ? (
      <b>{t.name}</b>
    ) : (
      <input
        aria-label={names[k] + "名"}
        maxLength={48}
        value={t.name}
        onChange={(ev) => update(k, t.id, { name: ev.target.value })}
      />
    );
  }
  function del(k, t) {
    return (
      !playing && (
        <Tool
          title={names[k] + "を削除"}
          icon={Trash2}
          onClick={() => remove(k, t.id)}
        />
      )
    );
  }
  return (
    <div className="globals">
      <h3>
        <Globe2 />
        グローバル設定
        <div className="spacer" />
        <Tool title="折りたたむ" icon={X} onClick={close} />
      </h3>
      {heading("globals", Hash)}
      <div className="pad">
        {!list("globals").length && (
          <p>
            {playing
              ? "パラメータはありません"
              : "＋ で盤面に置かずに使える数値を追加します。"}
          </p>
        )}
        {list("globals").map((t) => (
          <div className="globalLine" key={t.id}>
            {name("globals", t)}
            <Num
              aria-label={t.name + " の値"}
              min={0}
              max={t.max}
              value={t.value}
              onChange={(value) => update("globals", t.id, { value })}
            />
            {del("globals", t)}
          </div>
        ))}
      </div>
      {!playing && (
        <>
          {heading("tags", Tags)}
          <div className="pad">
            {!list("tags").length && (
              <p>タグを作成し、各要素のプロパティで割り当てます。</p>
            )}
            {list("tags").map((t) => (
              <div className="globalLine" key={t.id}>
                <span>#</span>
                {name("tags", t)}
                <small>
                  {data.elements.filter((e) => e.tags?.includes(t.id)).length}{" "}
                  件
                </small>
                {del("tags", t)}
              </div>
            ))}
          </div>
        </>
      )}
      {(!playing || list("sets").length > 0) && (
        <>
          {heading("sets", Workflow)}
          <div className="pad">
            {!list("sets").length && (
              <p>
                要素の効果から呼び出したり、プレイ中にここから実行できます。
              </p>
            )}
            {list("sets").map((t) => (
              <div key={t.id}>
                <div className="globalLine">
                  {!playing && (
                    <Tool
                      title="ルールセットを開閉"
                      className={expanded === t.id ? "active" : ""}
                      icon={ChevronDown}
                      onClick={() => expand(expanded === t.id ? null : t.id)}
                    />
                  )}
                  {name("sets", t)}
                  {playing ? (
                    <button className="outline" onClick={() => run(t)}>
                      <Play />
                      実行
                    </button>
                  ) : (
                    del("sets", t)
                  )}
                </div>
                {!playing && expanded === t.id && (
                  <>
                    <div className="line">
                      <small>ルール {t.rules.length}</small>
                      <div className="flex">
                        <Tool
                          title="全ルールをコピー"
                          icon={Copy}
                          onClick={() => copyRule(t.rules)}
                        />
                        <Tool
                          title="ルールを貼り付けて追加"
                          icon={ClipboardPaste}
                          onClick={() => paste(t.id)}
                        />
                      </div>
                    </div>
                    <Rules
                      data={data}
                      els={data.elements}
                      owner={t}
                      rules={t.rules}
                      update={(changes) => update("sets", t.id, changes)}
                      copyRule={copyRule}
                    />
                  </>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

export function HiddenStats({ e, rect, icons }) {
  const hidden = e?.parameters?.filter((p) => p.corner === "hidden");
  if (!hidden?.length) return null;
  const columns = Math.ceil(
    hidden.length / Math.max(1, Math.floor((innerHeight - 48) / 32)),
  );
  const width = Math.min(210 * columns, innerWidth - 20);
  const left =
    rect.right + 10 + width <= innerWidth
      ? rect.right + 10
      : Math.max(8, rect.left - width - 10);
  const top = Math.max(
    8,
    Math.min(
      rect.top,
      innerHeight - 32 * Math.ceil(hidden.length / columns) - 32,
    ),
  );
  return (
    <div
      className="hiddenStats"
      style={{
        left,
        top,
        width,
        gridTemplateColumns: "repeat(" + columns + ", minmax(0,1fr))",
      }}
    >
      {hidden.map((p) => {
        const I = icons[p.icon];
        return (
          <div key={p.id} className={p.color || e.color}>
            {p.icon !== "none" && <I />}
            <span>{p.name}</span>
            <b>{p.value}</b>
          </div>
        );
      })}
    </div>
  );
}

export function FloatingGlobals({ hidden, children }) {
  const [pos, move] = useState(null),
    drag = React.useRef(null);
  const bound = (x, y) => ({
    left: Math.max(
      4,
      Math.min(innerWidth - Math.min(342, innerWidth - 8) - 4, x),
    ),
    top: Math.max(68, Math.min(innerHeight - 140, y)),
  });
  React.useEffect(() => {
    const resize = () => move((p) => (p ? bound(p.left, p.top) : p));
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  return (
    <aside
      className="floatingGlobals"
      role="dialog"
      aria-label="グローバル設定"
      hidden={hidden}
      style={pos ? { ...pos, maxHeight: innerHeight - pos.top - 6 } : {}}
      onPointerDown={(ev) => {
        if (
          ev.button ||
          !ev.target.closest(".globals > h3:first-child") ||
          ev.target.closest("button")
        )
          return;
        const r = ev.currentTarget.getBoundingClientRect();
        drag.current = [ev.clientX - r.left, ev.clientY - r.top];
        ev.currentTarget.setPointerCapture(ev.pointerId);
      }}
      onPointerMove={(ev) => {
        if (drag.current)
          move(
            bound(ev.clientX - drag.current[0], ev.clientY - drag.current[1]),
          );
      }}
      onLostPointerCapture={() => (drag.current = null)}
    >
      {children}
    </aside>
  );
}
