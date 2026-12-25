import React from "react";
import {
  SlidersHorizontal,
  Copy,
  Trash2,
  Workflow,
  ClipboardPaste,
  RotateCw,
  FlipHorizontal2,
} from "lucide-react";
import { types, icons, colors, Tool, Num, Rules } from "./parts";
import { dimensions, face, members } from "./board";
import { numeric, minimum, sidesList, clamp } from "./engine";
export function Palette({ items, edit }) {
  const same = (k) =>
    items.every((e) => face(e)[k] === face(items[0])[k])
      ? face(items[0])[k]
      : null;
  return (
    <>
      <label>カラー</label>
      <div className="flex colors">
        {Object.entries(colors).map(([c, n]) => (
          <button
            title={n}
            key={c}
            className={c + (same("color") === c ? " chosen" : "")}
            onClick={() => edit({ color: c })}
          />
        ))}
      </div>
      <label>アイコン</label>
      <div className="flex symbols">
        {Object.entries(icons).map(([icon, I]) => (
          <Tool
            key={icon}
            title={icon}
            icon={I}
            className={same("icon") === icon ? "active" : ""}
            onClick={() => edit({ icon })}
          />
        ))}
      </div>
    </>
  );
}
function DiceSettings({ e, patch }) {
  const dice = e.mode === "dice";
  function setDice(sides, count) {
    if (sides === 100) count = 1;
    patch({
      mode: "dice",
      sides,
      count,
      max: sides * count,
      value: clamp(e.value, count, sides * count),
    });
  }
  return (
    <>
      <label>抽選モード</label>
      <select
        aria-label="抽選モード"
        value={dice ? "dice" : "random"}
        onChange={(ev) =>
          ev.target.value === "dice"
            ? setDice(e.sides || 6, e.count || 1)
            : patch({ mode: "random", min: Math.min(e.min ?? 1, e.value) })
        }
      >
        <option value="dice">ダイス</option>
        <option value="random">乱数</option>
      </select>
      {dice ? (
        <>
          <div className="flex">
            <div>
              <label>個数</label>
              <Num
                aria-label="個数"
                disabled={e.sides === 100}
                min={1}
                max={20}
                value={e.count}
                onChange={(n) => setDice(e.sides, n)}
              />
            </div>
            <div>
              <label>種類</label>
              <select
                aria-label="種類"
                value={e.sides}
                onChange={(ev) => setDice(+ev.target.value, e.count)}
              >
                {sidesList.map((n) => (
                  <option key={n} value={n}>
                    d{n}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p>
            {e.sides === 100
              ? "十の位と一の位に d10 を使用。00 と 0 は 100。"
              : e.count +
                "d" +
                e.sides +
                " の合計（" +
                e.count +
                " 〜 " +
                e.max +
                "）"}
          </p>
        </>
      ) : (
        <div className="flex">
          <div>
            <label>最小値</label>
            <Num
              aria-label="最小値"
              value={minimum(e)}
              max={e.max}
              onChange={(min) => patch({ min, value: Math.max(e.value, min) })}
            />
          </div>
          <div>
            <label>最大値</label>
            <Num
              aria-label="最大値"
              value={e.max}
              min={minimum(e)}
              onChange={(max) => patch({ max, value: Math.min(e.value, max) })}
            />
          </div>
        </div>
      )}
      <label>初期値</label>
      <Num
        min={minimum(e)}
        max={e.max}
        value={e.value}
        onChange={(value) => patch({ value })}
      />
    </>
  );
}
export function Inspector({
  items,
  els,
  edit,
  patch,
  action,
  notify,
  remove,
  duplicate,
  select,
}) {
  const e = items[0],
    many = items.length > 1;
  const [title, I] = types[e?.type || "card"];
  const cards = items.filter((a) => a.type === "card");
  const [w, h] = e ? dimensions(e) : [];
  function text(k, group) {
    const value = face(group[0])[k],
      same = group.every((a) => face(a)[k] === value);
    return (
      <input
        aria-label={k === "name" ? "名前" : "説明"}
        maxLength={k === "name" ? 48 : 180}
        placeholder={same ? "" : "複数の値"}
        value={same ? value : ""}
        onChange={(ev) => edit({ [k]: ev.target.value })}
      />
    );
  }
  async function copyRule(r) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(r, null, 2));
      notify("ルールをコピーしました");
    } catch {
      notify("クリップボードを利用できません");
    }
  }
  return (
    <>
      <h3>
        <SlidersHorizontal />
        {many ? items.length + " 件を一括編集" : "プロパティ"}
        <div className="spacer" />
        {e && (
          <>
            <Tool title="複製" icon={Copy} onClick={duplicate} />
            <Tool title="削除" icon={Trash2} onClick={remove} />
          </>
        )}
      </h3>
      {!e ? (
        <p className="pad">
          編集する要素を選択してください。空白をドラッグすると複数選択できます。
        </p>
      ) : (
        <>
          <div className="pad">
            {cards.length > 0 && (
              <div className="line faces">
                <b>{many ? "表示面" : e.flipped ? "裏面" : "表面"}</b>
                <button onClick={() => action("flip")}>
                  <FlipHorizontal2 />
                  裏返す
                </button>
                <button onClick={() => action("rotate")}>
                  <RotateCw />
                  90°
                </button>
              </div>
            )}
            <label>
              <I />
              {many ? "要素" : title}名
            </label>
            {text("name", items)}
            {cards.length > 0 && (
              <>
                <label>カードの説明</label>
                {text("text", cards)}
              </>
            )}
            {!many && e.type === "die" && <DiceSettings e={e} patch={patch} />}
            {!many && e.type === "counter" && (
              <div className="flex">
                {["value", "max"].map((k) => (
                  <div key={k}>
                    <label>{k === "value" ? "初期値" : "最大値"}</label>
                    <Num
                      value={e[k]}
                      min={k === "max" || e.type === "die" ? 1 : 0}
                      max={k === "max" ? 99999 : e.max}
                      onChange={(v) =>
                        patch(
                          k === "max"
                            ? { max: v, value: Math.min(e.value, v) }
                            : { value: v },
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
            {!many && e.type === "deck" && (
              <>
                <label>ドロー先</label>
                <select
                  value={e.hand || ""}
                  onChange={(ev) =>
                    patch({ hand: ev.target.value || undefined })
                  }
                >
                  <option value="">デッキの右</option>
                  {els
                    .filter((a) => a.type === "hand")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
                <p>
                  カードをここにドラッグして追加。クリックでドロー、ダブルクリックで回収、振ってシャッフル。
                </p>
                {members(els, e).map((c) => (
                  <button
                    className="wide"
                    key={c.id}
                    onClick={() => select([c.id])}
                  >
                    {c.name || "無題"}
                  </button>
                ))}
              </>
            )}
            {!many && e.type === "mat" && (
              <div className="flex">
                {["rows", "cols"].map((k, i) => (
                  <div key={k}>
                    <label>{i ? "横（列）" : "縦（行）"}</label>
                    <Num
                      aria-label={i ? "列" : "行"}
                      value={e[k] ?? (i ? 3 : 1)}
                      min={1}
                      max={i ? 20 : 14}
                      onChange={(v) =>
                        patch(
                          i
                            ? { cols: v, w: v * 216 + 12 }
                            : { rows: v, h: v * 274 + 40 },
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            )}
            {cards.length === items.length && (
              <>
                <label>所属デッキ</label>
                <select
                  value={e.owner || ""}
                  onChange={(ev) =>
                    patch({
                      owner: ev.target.value || undefined,
                      zone: ev.target.value || undefined,
                    })
                  }
                >
                  <option value="">なし</option>
                  {els
                    .filter((a) => a.type === "deck")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                </select>
              </>
            )}
            <Palette items={items} edit={edit} />
            <div className="flex">
              {["w", "h"].map((k, i) => (
                <div key={k}>
                  <label>{i ? "高さ" : "幅"}</label>
                  <Num
                    aria-label={i ? "高さ" : "幅"}
                    min={e.type === "mat" ? 64 : 32}
                    max={i ? 4200 : 4800}
                    value={i ? h : w}
                    onChange={(v) => patch({ [k]: v })}
                  />
                </div>
              ))}
            </div>
          </div>
          {!many && (
            <>
              <h3>
                <Workflow />
                ルール <small>{e.rules.length}</small>
                <div className="spacer" />
                <Tool
                  title="全ルールをコピー"
                  icon={Copy}
                  onClick={() => copyRule(e.rules)}
                />
                <Tool
                  title="ルールを貼り付けて追加"
                  icon={ClipboardPaste}
                  onClick={() => action("paste")}
                />
              </h3>
              <div className="pad">
                <Rules
                  rules={e.rules}
                  targets={els.filter(numeric)}
                  update={patch}
                  copyRule={copyRule}
                />
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
