import React, { useState, useRef } from "react";
import {
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  Folders,
  MoreHorizontal,
  ChevronsDownUp,
  ChevronsUpDown,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Pencil,
  Trash2,
} from "lucide-react";
import { Tool, types } from "./parts";
import { face, numberedName, clamp } from "./board";
import { outline, descendants, moveNodes } from "./outline";

const Sections = React.createContext(null);
export function Heading({ children, minor = false, icon, title }) {
  const register = React.useContext(Sections),
    header = useRef(null);
  React.useLayoutEffect(() => {
    if (register && icon)
      return register(title, icon, () => {
        set(false);
        requestAnimationFrame(() =>
          header.current?.scrollIntoView({ block: "nearest" }),
        );
      });
  }, [register, title, icon]);
  const [closed, set] = useState(false);
  const Arrow = closed ? ChevronRight : ChevronDown;
  return (
    <h3
      ref={header}
      className={
        "foldHeading" + (closed ? " folded" : "") + (minor ? " minor" : "")
      }
      onClick={(ev) => {
        if (!ev.target.closest("button")) set(!closed);
      }}
    >
      <Tool
        icon={Arrow}
        aria-expanded={!closed}
        title={closed ? "展開" : "折りたたむ"}
        onClick={() => set(!closed)}
      />
      {children}
    </h3>
  );
}

export function Side({ side, open, children }) {
  const left = side === "left";
  const key = "lab-panel-" + side;
  const [size, resize] = useState(() => {
    try {
      return Number(localStorage.getItem(key)) || undefined;
    } catch {
      return undefined;
    }
  });
  const [closed, fold] = useState(false);
  const drag = useRef(null);
  const [sections, list] = useState([]);
  const register = React.useCallback((title, icon, reveal) => {
    const item = { title, icon, reveal };
    list((old) => [...old, item]);
    return () => list((old) => old.filter((i) => i !== item));
  }, []);
  const min = left ? 180 : 280;
  const icon = left
    ? closed
      ? PanelLeftOpen
      : PanelLeftClose
    : closed
      ? PanelRightOpen
      : PanelRightClose;
  function update(width) {
    const value = clamp(
      width,
      min,
      Math.max(min, Math.min(560, innerWidth * 0.36)),
    );
    resize(value);
    try {
      localStorage.setItem(key, value);
    } catch {}
  }
  return (
    <aside
      className={
        side +
        " sidePane" +
        (open ? " opened" : "") +
        (closed ? " collapsed" : "")
      }
      style={{ "--panelWidth": size ? size + "px" : undefined }}
    >
      <div className="sideScroll" hidden={closed}>
        <Sections.Provider value={register}>{children}</Sections.Provider>
      </div>
      {closed && (
        <nav className="rail" aria-label={left ? "左カラム" : "右カラム"}>
          {sections.map(({ icon, title, reveal }) => (
            <Tool
              key={title}
              icon={icon}
              title={title}
              onClick={() => {
                fold(false);
                reveal();
              }}
            />
          ))}
        </nav>
      )}
      <Tool
        className="foldSide"
        title={(left ? "左" : "右") + "カラムを" + (closed ? "開く" : "閉じる")}
        icon={icon}
        onClick={() => fold(!closed)}
      />
      {!closed && (
        <div
          role="separator"
          aria-label={(left ? "左" : "右") + "カラムの幅"}
          aria-orientation="vertical"
          tabIndex={0}
          className="splitter"
          onPointerDown={(ev) => {
            if (ev.button) return;
            ev.currentTarget.setPointerCapture(ev.pointerId);
            drag.current = [
              ev.clientX,
              ev.currentTarget.parentNode.offsetWidth,
            ];
          }}
          onPointerMove={(ev) => {
            if (drag.current)
              update(
                drag.current[1] +
                  (ev.clientX - drag.current[0]) * (left ? 1 : -1),
              );
          }}
          onLostPointerCapture={() => (drag.current = null)}
          onKeyDown={(ev) => {
            if (["ArrowLeft", "ArrowRight"].includes(ev.key)) {
              ev.stopPropagation();
              ev.preventDefault();
              update(
                ev.currentTarget.parentNode.offsetWidth +
                  (ev.key === "ArrowRight" ? 12 : -12) * (left ? 1 : -1),
              );
            }
          }}
        />
      )}
    </aside>
  );
}

export function Outliner({
  drag,
  doc,
  ids,
  select,
  pick,
  focus,
  context,
  hidden,
  change,
}) {
  const nodes = outline(doc);
  const [closed, fold] = useState({}),
    [editing, rename] = useState(null),
    [over, mark] = useState(null);
  const moving = useRef([]);
  const [menu, popup] = useState(null);
  React.useEffect(() => {
    if (!menu) return;
    function close(ev) {
      if (
        ev.key === "Escape" ||
        (ev.type === "pointerdown" && !ev.target.closest(".treePopup"))
      )
        popup(null);
    }
    document.addEventListener("pointerdown", close, true);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close, true);
      document.removeEventListener("keydown", close);
    };
  }, [menu]);
  function show(ev) {
    ev.preventDefault();
    ev.stopPropagation();
    popup({
      left: Math.min(innerWidth - 195, ev.clientX),
      top: Math.min(innerHeight - 160, ev.clientY),
    });
  }
  const folders = nodes.filter((n) => n.name !== undefined);
  function save(next) {
    change({ ...doc, outline: next });
  }
  function add(parent) {
    const id = crypto.randomUUID();
    const name = numberedName("フォルダ", new Set(folders.map((n) => n.name)));
    save([...nodes, { id, name, ...(parent ? { parent } : {}) }]);
    fold({ ...closed, [parent]: false });
    rename(id);
  }
  function remove(n) {
    const children = nodes.filter((c) => c.parent === n.id).map((c) => c.id);
    save(moveNodes(nodes, children, n.parent, n.id).filter((c) => c !== n));
  }
  function drop(parent, before, key) {
    return {
      className: over === key ? "dropTarget" : "",
      onDragOver: (ev) => {
        if (!moving.current.length) return;
        ev.preventDefault();
        ev.stopPropagation();
        mark(key);
      },
      onDrop: (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        mark(null);
        const next = moveNodes(nodes, moving.current, parent, before);
        if (next !== nodes) {
          save(next);
          fold({ ...closed, [parent]: false });
        }
        moving.current = [];
      },
    };
  }
  function branch(parent, depth = 0) {
    return nodes
      .filter((n) => n.parent === parent)
      .map((n) => {
        const folder = n.name !== undefined;
        const e = !folder && doc.elements.find((t) => t.id === n.id);
        const I = folder
          ? closed[n.id]
            ? Folder
            : FolderOpen
          : types[e.type][1];
        const keys = folder ? descendants(nodes, n.id) : [n.id];
        const active = keys.length > 0 && keys.every((id) => ids.includes(id));
        const title = folder ? n.name : e.name || types[e.type][0];
        const target = folder
          ? drop(n.id, null, n.id)
          : drop(parent, n.id, n.id);
        return (
          <React.Fragment key={n.id}>
            <div
              {...target}
              data-folder={folder ? n.id : n.parent || ""}
              className={
                "treeRow " +
                target.className +
                (folder && drag?.tree && drag.folder === n.id
                  ? " dropTarget"
                  : "") +
                (active ? " active" : "")
              }
              style={{ paddingLeft: depth * 14 }}
              draggable={editing !== n.id}
              onDragStart={(ev) => {
                moving.current = !folder && active ? ids : [n.id];
                ev.dataTransfer.setData("text/plain", title);
                ev.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => {
                moving.current = [];
                mark(null);
              }}
            >
              {folder && (
                <Tool
                  title={
                    closed[n.id] ? "フォルダを開く" : "フォルダを折りたたむ"
                  }
                  icon={closed[n.id] ? ChevronRight : ChevronDown}
                  onClick={() => fold({ ...closed, [n.id]: !closed[n.id] })}
                />
              )}
              {editing === n.id ? (
                <input
                  autoFocus
                  aria-label="フォルダ名"
                  maxLength={48}
                  defaultValue={title}
                  onFocus={(ev) => ev.target.select()}
                  onKeyDown={(ev) => {
                    ev.stopPropagation();
                    if (ev.key === "Escape") rename(null);
                    if (ev.key === "Enter" && !ev.nativeEvent.isComposing)
                      ev.target.blur();
                  }}
                  onBlur={(ev) => {
                    const name = ev.target.value.trim();
                    if (name && name !== title)
                      save(nodes.map((t) => (t === n ? { ...t, name } : t)));
                    rename(null);
                  }}
                />
              ) : (
                <button
                  className={"treeName " + (folder ? "" : face(e).color)}
                  title={title}
                  onClick={(ev) => {
                    if (ev.shiftKey || ev.ctrlKey || ev.metaKey)
                      select(
                        active
                          ? ids.filter((id) => !keys.includes(id))
                          : [...new Set([...ids, ...keys])],
                      );
                    else select(folder ? keys : pick(n.id));
                  }}
                  onDoubleClick={() => (folder ? rename(n.id) : focus(e))}
                  onContextMenu={(ev) => {
                    if (!folder) context(ev, e);
                  }}
                >
                  <I />
                  <span>
                    {!folder && hidden(e) ? "↳ " : ""}
                    {title}
                  </span>
                  {!folder && <i />}
                </button>
              )}
              {folder && editing !== n.id && (
                <div className="folderTools">
                  <Tool
                    title="子フォルダを作成"
                    icon={FolderPlus}
                    disabled={folders.length >= 150}
                    onClick={() => add(n.id)}
                  />
                  <Tool
                    title="フォルダ名を変更"
                    icon={Pencil}
                    onClick={() => rename(n.id)}
                  />
                  <Tool
                    title="フォルダのみ削除"
                    icon={Trash2}
                    onClick={() => remove(n)}
                  />
                </div>
              )}
            </div>
            {folder && !closed[n.id] && branch(n.id, depth + 1)}
          </React.Fragment>
        );
      });
  }
  return (
    <>
      <Heading title="アウトライナー" icon={Folders}>
        <Folders />
        アウトライナー
        <span className="spacer" />
        <Tool
          title="フォルダを作成"
          icon={FolderPlus}
          disabled={folders.length >= 150}
          onClick={() => add()}
        />
        <Tool
          title="アウトライナーの操作"
          icon={MoreHorizontal}
          onClick={show}
        />
      </Heading>
      <div
        className={"layers" + (drag?.tree ? " receiving" : "")}
        onContextMenu={show}
      >
        {menu && (
          <div className="popup treePopup" style={menu}>
            <button
              disabled={folders.length >= 150}
              onClick={() => {
                popup(null);
                add();
              }}
            >
              <FolderPlus />
              フォルダを作成
            </button>
            <button
              onClick={() => {
                popup(null);
                fold(Object.fromEntries(folders.map((f) => [f.id, true])));
              }}
            >
              <ChevronsDownUp />
              全て折りたたむ
            </button>
            <button
              onClick={() => {
                popup(null);
                fold({});
              }}
            >
              <ChevronsUpDown />
              全て展開
            </button>
          </div>
        )}
        {branch()}
        {!!folders.length && (
          <div {...drop(undefined, null, "root")}>
            <div className="treeRoot">ここにドロップして最上位へ</div>
          </div>
        )}
      </div>
    </>
  );
}
