import React, { useEffect, useState } from "react";
import { Play, Square, RotateCcw, History, Flag } from "lucide-react";
import { elapsed, formatTime } from "./stopwatch";

export function Stopwatch({ e, clock, control, children }) {
  const running = clock.since != null;
  const [, refresh] = useState(0);
  useEffect(() => {
    if (!running) return;
    let handle;
    function update() {
      refresh((n) => n + 1);
      schedule();
    }
    function schedule() {
      handle = e.precise
        ? requestAnimationFrame(update)
        : setTimeout(update, 1001 - (elapsed(clock) % 1000));
    }
    schedule();
    return () =>
      e.precise ? cancelAnimationFrame(handle) : clearTimeout(handle);
  }, [clock, running, e.precise]);
  const value = elapsed(clock);
  const [whole, frac] = formatTime(value, e.precise).split(".");
  const Control = running ? Square : Play;
  const title = running ? "停止" : clock.ms ? "再開" : "開始";
  return (
    <>
      <div className="timerName">{children}</div>
      <div className={"readout" + (whole.length > 5 ? " hours" : "")}>
        {whole}
        {frac && <small>.{frac}</small>}
      </div>
      <div className="timerControls">
        <button
          title={title}
          aria-label={title}
          className={running ? "timing" : ""}
          onClick={() => control("toggle")}
        >
          <Control fill="currentColor" />
        </button>
        <button
          title="ラップ"
          aria-label="ラップ"
          disabled={!running}
          onClick={() => control("lap")}
        >
          <Flag />
        </button>
        <button
          title="タイマーをリセット"
          aria-label="タイマーをリセット"
          onClick={() => control("reset")}
        >
          <RotateCcw />
        </button>
      </div>
    </>
  );
}

export function TimerSettings({ e, clock, patch }) {
  return (
    <div className="timerSettings">
      <label className="checkBg">
        <input
          type="checkbox"
          checked={!!e.precise}
          onChange={(ev) => patch({ precise: ev.target.checked })}
        />
        秒以下を記録する
      </label>
      <label className="checkBg">
        <input
          type="checkbox"
          checked={e.autoStart !== false}
          onChange={(ev) => patch({ autoStart: ev.target.checked })}
        />
        プレイ中の最初の操作で自動開始
      </label>
      <details open>
        <summary>
          <History />
          計測履歴 <small>{clock.history.length} / 20</small>
        </summary>
        {!clock.history.length && <p>ラップと終了時の記録を保存します。</p>}
        {clock.history.map(({ ms, at, precise, lap }, i) => (
          <div key={i}>
            {lap && <Flag aria-label="ラップ" />}
            <b>{formatTime(ms, precise ?? true)}</b>
            <small>
              {new Date(at).toLocaleString("ja-JP", {
                month: "2-digit",
                day: "2-digit",
                hour: "2-digit",
                minute: "2-digit",

                hour12: false,
              })}
            </small>
          </div>
        ))}
      </details>
    </div>
  );
}
