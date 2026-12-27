import { portable } from "./board";
import { ExtraSettings, Sequence, defaultSectors } from "./Extras";
import { Heading } from "./Panels";
import { Tags, ExternalLink } from "lucide-react";
import { TimerSettings } from "./timer";
import React from "react";
import {
  Plus,
  GripVertical,
  Lock,
  LockOpen,
  BringToFront,
  SendToBack,
  ArrowLeft,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignHorizontalJustifyCenter,
  AlignVerticalJustifyCenter,
  Layers,
  Settings2,
  SlidersHorizontal,
  Copy,
  Trash2,
  Workflow,
  ClipboardPaste,
  RotateCcw,
  RotateCw,
  FlipHorizontal2,
} from "lucide-react";
import { types, icons, colors, Tool, Num, Rules } from "./parts";
import { dimensions, face, members, zone } from "./board";
import { minimum, sidesList } from "./engine";
const iconNames =
  "剣 双剣 雷 ハート 炎 盾 循環 星 ダイス なし 王冠 宝石 コイン 鍵 錠 旗 的 トロフィー ドクロ ゴースト 虫 葉 月 太陽 雪 水滴 山 錨 方位磁針 時計".split(
    " ",
  );
const iconKeys = Object.keys(icons);
let recent = [];
try {
  recent = JSON.parse(localStorage.getItem("lab-icons") || "[]")
    .filter((k) => iconKeys.includes(k))
    .slice(0, 8);
} catch {}
function IconPicker({ value, choose }) {
  const [more, expand] = React.useState(false);
  const render = (keys) => (
    <div className="iconGrid">
      {keys.map((k) => (
        <Tool
          key={k}
          icon={icons[k]}
          title={iconNames[iconKeys.indexOf(k)]}
          className={value === k ? "active" : ""}
          onClick={() => {
            recent = [k, ...recent.filter((t) => t !== k)].slice(0, 8);
            try {
              localStorage.setItem("lab-icons", JSON.stringify(recent));
            } catch {}
            choose(k);
          }}
        />
      ))}
    </div>
  );
  return (
    <div className="picker">
      {more ? (
        <>
          <small>最近使ったアイコン</small>
          {recent.length ? render(recent) : <p>まだありません</p>}
          <small>すべてのアイコン</small>
          {render(iconKeys)}
        </>
      ) : (
        render(iconKeys.slice(0, 10))
      )}
      <button className="moreIcons" onClick={() => expand(!more)}>
        {more ? "閉じる" : "もっと選ぶ"}
      </button>
    </div>
  );
}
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
      <IconPicker value={same("icon")} choose={(icon) => edit({ icon })} />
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
      value: count,
    });
  }
  return (
    <>
      <label>抽選モード</label>
      <Options
        title="抽選モード"
        choices={{ dice: "ダイス", random: "数値", wheel: "ルーレット" }}
        value={e.mode || "random"}
        change={(v) =>
          v === "wheel"
            ? patch({
                mode: v,
                sectors: e.sectors || defaultSectors(),
                max: e.sectors?.length || 4,
                value: 1,
              })
            : v === "dice"
              ? setDice(e.sides || 6, e.count || 1)
              : patch({ mode: "random", min: Math.min(e.min ?? 1, e.value) })
        }
      />
      {e.mode === "wheel" ? (
        <Sequence e={e} patch={patch} />
      ) : dice ? (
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
function Parameters({ e, patch, dropParameter }) {
  const [opened, expand] = React.useState(null);
  const list = e.parameters || [];
  const positions =
    e.type === "token"
      ? { hidden: "非表示", below: "名前の下" }
      : {
          hidden: "非表示",
          tl: "左上",
          tr: "右上",
          bl: "左下",
          br: "右下",
        };
  return (
    <>
      <Heading title="パラメータ" icon={Settings2}>
        <Settings2 />
        パラメータ <small>{list.length}</small>
        <div className="spacer" />
        <Tool
          title="パラメータを追加"
          disabled={list.length >= 32}
          icon={Plus}
          onClick={() =>
            patch({
              parameters: [
                ...list,
                {
                  id: crypto.randomUUID(),
                  name: "パラメータ " + (list.length + 1),
                  icon: "none",
                  value: 1,
                  corner: "hidden",
                },
              ],
            })
          }
        />
      </Heading>
      {list.length > 0 && (
        <div className="params">
          {list.map((p) => {
            const change = (changes) =>
              patch({
                parameters: list.map((t) =>
                  t === p ? { ...p, ...changes } : t,
                ),
              });
            return (
              <section key={p.id}>
                <div className="paramFields">
                  <Tool
                    title="パラメータのアイコン"
                    icon={icons[p.icon]}
                    onClick={() => expand(opened === p.id ? null : p.id)}
                  />
                  <input
                    aria-label="パラメータ名"
                    value={p.name}
                    maxLength={48}
                    onChange={(ev) => change({ name: ev.target.value })}
                  />
                  <Num
                    aria-label="パラメータ値"
                    value={p.value}
                    onChange={(value) => change({ value })}
                  />
                  <Tool
                    title="パラメータを削除"
                    icon={Trash2}
                    onClick={() => dropParameter(p.id)}
                  />
                </div>
                <div className="colors flex paramColors">
                  {Object.entries({ inherit: "要素と同色", ...colors }).map(
                    ([key, title]) => (
                      <button
                        key={key}
                        title={title}
                        aria-label={"パラメータ色 " + title}
                        className={
                          key +
                          ((p.color || "inherit") === key ? " chosen" : "")
                        }
                        onClick={() =>
                          change({ color: key === "inherit" ? undefined : key })
                        }
                      >
                        {key === "inherit" ? <RotateCcw size={12} /> : ""}
                      </button>
                    ),
                  )}
                </div>
                {opened === p.id && (
                  <IconPicker
                    value={p.icon}
                    choose={(icon) => change({ icon })}
                  />
                )}
                {e.type === "token" ? (
                  <label className="checkBg">
                    <input
                      type="checkbox"
                      checked={p.corner === "below"}
                      onChange={(ev) =>
                        change({
                          corner: ev.target.checked ? "below" : "hidden",
                        })
                      }
                    />
                    名前の下に表示
                  </label>
                ) : (
                  <label>
                    カード上の表示
                    <select
                      aria-label="表示位置"
                      value={p.corner}
                      onChange={(ev) => change({ corner: ev.target.value })}
                    >
                      {Object.entries(positions).map(([k, n]) => (
                        <option
                          value={k}
                          key={k}
                          disabled={
                            e.type === "card" &&
                            k !== "hidden" &&
                            list.some((t) => t !== p && t.corner === k)
                          }
                        >
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
function DeckList({ cards, select, deckTools }) {
  const [menu, popup] = React.useState(null);
  React.useEffect(() => {
    if (!menu) return;
    const close = (ev) => {
      if (
        ev.key === "Escape" ||
        (ev.type === "pointerdown" && !ev.target.closest(".deckPopup"))
      )
        popup(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);
  function perform(copy) {
    const next = copy ? deckTools.copy(chosen) : deckTools.remove(chosen);
    popup(null);
    pick(next);
    requestAnimationFrame(() =>
      Array.from(list.current?.children || [])
        .find((el) => el.dataset.card === next)
        ?.focus(),
    );
  }

  const [chosen, pick] = React.useState(null),
    [gap, mark] = React.useState(null);
  const gesture = React.useRef(null);
  const list = React.useRef();
  function keyboard(ev) {
    if (!chosen || !cards.some((c) => c.id === chosen)) return;
    const clone = (ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "d";
    if (!clone && !["Delete", "Backspace"].includes(ev.key)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.repeat) return;
    perform(clone);
  }
  function move(ev, done) {
    const g = gesture.current;
    if (!g) return;
    const x = ev.clientX,
      y = ev.clientY;
    if (Math.hypot(x - g.x, y - g.y) > 4) g.moved = true;
    if (g.moved) {
      const r = list.current.getBoundingClientRect();
      const inList =
        x >= r.left - 8 &&
        x <= r.right + 8 &&
        y >= r.top - 10 &&
        y <= r.bottom + 10;
      const before = inList
        ? Array.from(list.current.children).find((el) => {
            const box = el.getBoundingClientRect();
            // Dropping on a row's center should move into that row from either side.
            const threshold = box.top + box.height * (y < g.y ? 0.63 : 0.37);
            return el.dataset.card !== g.id && y < threshold;
          })?.dataset.card
        : null;
      mark(inList ? before || "end" : null);
      deckTools.drag(g.id, x, y, done, inList, before);
    }
    if (done) {
      gesture.current = null;
      mark(null);
    }
  }
  return (
    <>
      <div className="line">
        <label>カードリスト</label>
        <small>上がデッキトップ</small>
      </div>
      <div
        className="deckList"
        ref={list}
        onKeyDown={keyboard}
        onPointerMove={(ev) => move(ev, false)}
        onPointerUp={(ev) => move(ev, true)}
        onPointerCancel={() => {
          gesture.current = null;
          mark(null);
          deckTools.cancel();
        }}
      >
        {cards.map((c, i) => {
          const I = icons[c.icon];
          return (
            <button
              key={c.id}
              data-card={c.id}
              onContextMenu={(ev) => {
                ev.preventDefault();
                pick(c.id);
                popup({ x: ev.clientX, y: ev.clientY });
              }}
              className={
                c.color +
                (gap === c.id
                  ? " gapBefore"
                  : gap === "end" && i === cards.length - 1
                    ? " gapAfter"
                    : "")
              }
              aria-pressed={chosen === c.id}
              onPointerDown={(ev) => {
                if (ev.button !== 0) return;
                ev.currentTarget.setPointerCapture(ev.pointerId);
                pick(c.id);
                gesture.current = { id: c.id, x: ev.clientX, y: ev.clientY };
              }}
              onFocus={() => pick(c.id)}
              onDoubleClick={() => select([c.id])}
              onKeyDown={(ev) => {
                if (ev.key === "Enter") select([c.id]);
              }}
            >
              <I />
              <span>{c.name || "無題"}</span>
              <GripVertical />
            </button>
          );
        })}
      </div>
      {menu && (
        <div
          className="popup deckPopup"
          style={{
            left: Math.min(menu.x, innerWidth - 170),
            top: Math.min(menu.y, innerHeight - 108),
          }}
        >
          <button onClick={() => perform(true)}>複製</button>
          <button onClick={() => perform(false)}>削除</button>
        </div>
      )}
    </>
  );
}
export function Placement({ items, action, patch, children, align }) {
  const many = items.length > 1;
  return (
    <div className="placement">
      <Tool
        title="時計回りに 90° 回転"
        icon={RotateCw}
        onClick={() => action("rotate")}
      />
      <Tool
        title={items.every((t) => t.locked) ? "位置固定を解除" : "位置を固定"}
        icon={items.every((t) => t.locked) ? Lock : LockOpen}
        className={items.every((t) => t.locked) ? "active" : ""}
        onClick={() => patch({ locked: !items.every((t) => t.locked) })}
      />
      <Tool
        title="最前面に表示"
        icon={BringToFront}
        onClick={() => action("front")}
      />
      <Tool
        title="最背面に表示"
        icon={SendToBack}
        onClick={() => action("back")}
      />
      {align ||
        (many && (
          <>
            <Tool
              title="横一列"
              icon={AlignHorizontalJustifyCenter}
              onClick={() => action("row")}
            />
            <Tool
              title="縦一列"
              icon={AlignVerticalJustifyCenter}
              onClick={() => action("column")}
            />
            <Tool
              title="重ねる"
              icon={Layers}
              onClick={() => action("stack")}
            />
          </>
        ))}
      {children}
    </div>
  );
}
export function Inspector({
  groupButton,
  group,
  rename,
  popout,
  back,
  drill,
  movePieces,
  clock,
  data,
  toggleTag,
  items,
  els,
  deckTools,
  dropParameter,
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
  const movable = items.filter(portable);
  const destinations = els.filter(
    (t) =>
      !items.includes(t) &&
      (t.type === "bag" ||
        (t.type === "mat" &&
          movable.some((m) => m.type === "token" || m.type === "card")) ||
        (cards.length > 0 && zone(t))),
  );
  const placeTitle = cards.length
    ? "カードの置き場"
    : e?.type === "token"
      ? "コマの置き場"
      : "置き場";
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
      <Heading title="プロパティ" icon={SlidersHorizontal}>
        {back ? (
          <Tool icon={ArrowLeft} title="前のプロパティに戻る" onClick={back} />
        ) : (
          <SlidersHorizontal />
        )}
        {many ? items.length + " 件を一括編集" : "プロパティ"}
        <div className="spacer" />
        {e && (
          <>
            {popout && (
              <Tool
                title="プロパティをポップアップ"
                icon={ExternalLink}
                onClick={popout}
              />
            )}
            <Tool title="複製" icon={Copy} onClick={duplicate} />
            <Tool title="削除" icon={Trash2} onClick={remove} />
          </>
        )}
      </Heading>
      {!e ? (
        <p className="pad">
          編集する要素を選択してください。空白をドラッグすると複数選択できます。
        </p>
      ) : (
        <>
          <div className="pad">
            <Placement {...{ items, action, patch }} />
            {many && (
              <div className="groupEdit">
                {groupButton}
                {group && (
                  <input
                    aria-label="グループ名"
                    placeholder="グループ名"
                    maxLength={48}
                    value={group.name}
                    onChange={(ev) => rename(ev.target.value)}
                  />
                )}
              </div>
            )}
            {(cards.length > 0 ||
              (movable.length > 0 && destinations.length > 0)) && (
              <div className="line faces">
                <b>
                  {!cards.length
                    ? "置き場"
                    : many
                      ? "表示面"
                      : e.flipped
                        ? "裏面"
                        : "表面"}
                </b>
                {destinations.length > 0 && (
                  <select
                    aria-label={placeTitle}
                    title={placeTitle}
                    className="cardDestination"
                    value={
                      movable.every((t) => t.zone === movable[0].zone)
                        ? movable[0].zone || ""
                        : ":mixed"
                    }
                    onChange={(ev) => movePieces(ev.target.value)}
                  >
                    <option disabled value=":mixed">
                      複数の置き場
                    </option>
                    <option value="">場に出す</option>
                    {destinations.map((t) => (
                      <option value={t.id} key={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                )}
                {cards.length > 0 && (
                  <button onClick={() => action("flip")}>
                    <FlipHorizontal2 />
                    裏返す
                  </button>
                )}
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
            {!many && e.type === "timer" && (
              <TimerSettings {...{ e, clock, patch }} />
            )}
            {!many && <ExtraSettings {...{ e, patch, els, action, drill }} />}
            {!many && e.type === "counter" && (
              <>
                <label>表示形式</label>
                <Options
                  title="表示形式"
                  choices={{ bar: "ゲージ", chips: "チップ" }}
                  value={e.chips ? "chips" : "bar"}
                  change={(v) => patch({ chips: v === "chips" })}
                />
                {e.chips && (
                  <p>
                    右クリックで分割。同じ色のチップに重ねると、上限まで移します。
                  </p>
                )}
              </>
            )}
            {!many && e.type === "tile" && (
              <>
                <label>形状</label>
                <Options
                  title="形状"
                  choices={{ square: "正方形", hex: "六角形" }}
                  value={e.shape || "square"}
                  change={(shape) =>
                    patch({ shape, w: undefined, h: undefined })
                  }
                />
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
                <DeckList
                  cards={members(els, e).reverse()}
                  select={drill}
                  deckTools={deckTools}
                />
                <small>
                  ダブルクリックで編集。ドラッグで並べ替え・場に取り出し。
                </small>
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
            {items.every((t) => t.type === "text") && (
              <>
                <Options
                  title="テキスト形式"
                  choices={{ label: "ラベル", memo: "メモ" }}
                  value={e.textMode || "label"}
                  change={(textMode) => patch({ textMode })}
                />
                {items.every((t) => t.textMode === "memo") && (
                  <textarea
                    aria-label="メモ本文"
                    rows={5}
                    maxLength={2000}
                    value={
                      items.every((t) => t.memo === e.memo)
                        ? (e.memo ?? e.name)
                        : ""
                    }
                    placeholder="メモ本文"
                    onChange={(ev) => edit({ memo: ev.target.value })}
                  />
                )}
                <div className="placement">
                  {[
                    ["horizontal", "left", "左揃え", AlignLeft],
                    ["horizontal", "center", "中央揃え", AlignCenter],
                    ["horizontal", "right", "右揃え", AlignRight],
                    ["vertical", "top", "上揃え", AlignStartHorizontal],
                    ["vertical", "center", "上下中央", AlignCenterHorizontal],
                    ["vertical", "bottom", "下揃え", AlignEndHorizontal],
                  ].map(([k, v, title, I]) => (
                    <Tool
                      key={title}
                      title={title}
                      icon={I}
                      className={
                        (e[k] ?? (k === "horizontal" ? "left" : "center")) === v
                          ? "active"
                          : ""
                      }
                      onClick={() => patch({ [k]: v })}
                    />
                  ))}
                </div>
                <label className="checkBg">
                  <input
                    type="checkbox"
                    checked={!!e.background}
                    onChange={(ev) => patch({ background: ev.target.checked })}
                  />
                  テキストの背景
                </label>
              </>
            )}
            <Palette items={items} edit={edit} />
            {e.type !== "arrow" && (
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
            )}
          </div>
          {!!data.tags?.length && (
            <>
              <Heading title="タグ" icon={Tags}>
                <Tags />
                タグ
              </Heading>
              <div className="pad tagList">
                {data.tags.map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={items.every((i) => i.tags?.includes(t.id))}
                    onClick={() => toggleTag(t.id)}
                  >
                    #{t.name}
                  </button>
                ))}
              </div>
            </>
          )}
          {!many && ["card", "token"].includes(e.type) && (
            <Parameters {...{ e, patch, dropParameter }} />
          )}
          {!many && (
            <>
              <Heading title="ルール" icon={Workflow}>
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
              </Heading>
              <div className="pad">
                <Rules
                  data={data}
                  owner={e}
                  els={els}
                  rules={e.rules}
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

function Options({ title, choices, value, change }) {
  const name = React.useId();
  return (
    <div className="radios" role="radiogroup" aria-label={title}>
      {Object.entries(choices).map(([k, label]) => (
        <label key={k}>
          <input
            type="radio"
            name={name}
            checked={value === k}
            onChange={() => change(k)}
          />
          {label}
        </label>
      ))}
    </div>
  );
}
