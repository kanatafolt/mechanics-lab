import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, Minus, X } from "lucide-react";
import { Tool } from "./parts";

let front = 0;
function bound(x, y) {
  return {
    left: Math.max(4, Math.min(innerWidth - 346, x)),
    top: Math.max(4, Math.min(innerHeight - 132, y)),
  };
}
export function FloatingWindow({
  title,
  icon: Icon,
  close,
  children,
  offset = 0,
  request,
}) {
  const [pos, move] = useState(() =>
    bound(innerWidth - 660 - offset, 78 + offset),
  );
  const [folded, fold] = useState(false),
    [minimized, minimize] = useState(false);
  const drag = useRef(null);
  const panel = useRef(null);
  function raise() {
    if (panel.current) panel.current.style.zIndex = String(++front);
  }
  useEffect(() => {
    if (!minimized) raise();
  }, [minimized]);
  useEffect(() => {
    const resize = () => move((p) => bound(p.left, p.top));
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, []);
  const tab = useRef(null);
  useEffect(() => {
    if (minimized)
      tab.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [minimized]);
  useEffect(() => {
    if (request) {
      fold(false);
      minimize(false);
      raise();
    }
  }, [request]);
  const toggle = () => fold((v) => !v);
  return (
    <>
      {minimized && (
        <button
          ref={tab}
          className="windowTab"
          title={title + " を復元"}
          onClick={() => {
            fold(false);
            minimize(false);
          }}
        >
          <Icon />
          <span>{title}</span>
        </button>
      )}
      <aside
        ref={panel}
        className="floatingWindow"
        role="dialog"
        tabIndex={-1}
        aria-label={title}
        hidden={minimized}
        style={{ ...pos, maxHeight: "calc(100dvh - " + (pos.top + 6) + "px)" }}
        onPointerDownCapture={(ev) => {
          raise();
          if (!ev.currentTarget.contains(document.activeElement))
            ev.currentTarget.focus({ preventScroll: true });
        }}
      >
        <h3
          className="windowBar"
          onPointerDown={(ev) => {
            if (ev.button || ev.target.closest("button")) return;
            drag.current = { x: ev.clientX, y: ev.clientY, ...pos };
            ev.currentTarget.setPointerCapture(ev.pointerId);
          }}
          onPointerMove={(ev) => {
            const d = drag.current;
            if (!d) return;
            const dx = ev.clientX - d.x,
              dy = ev.clientY - d.y;
            if (!d.moved && Math.hypot(dx, dy) < 4) return;
            d.moved = true;
            move(bound(d.left + dx, d.top + dy));
          }}
          onPointerUp={() => {
            if (drag.current && !drag.current.moved) toggle();
            drag.current = null;
          }}
          onLostPointerCapture={() => (drag.current = null)}
        >
          <Icon />
          <span title={title}>{title}</span>
          <Tool
            icon={folded ? ChevronRight : ChevronDown}
            aria-expanded={!folded}
            title={folded ? "展開" : "折りたたむ"}
            onClick={toggle}
          />
          <Tool icon={Minus} title="最小化" onClick={() => minimize(true)} />
          <Tool icon={X} title="閉じる" onClick={close} />
        </h3>
        <div className="windowBody" hidden={folded}>
          {children}
        </div>
      </aside>
    </>
  );
}
