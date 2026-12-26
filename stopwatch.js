// Runtime clocks are separate from the prototype, play snapshots and undo stack.
export function elapsed(clock, now = performance.now()) {
  return clock.ms + (clock.since == null ? 0 : Math.max(0, now - clock.since));
}
export function formatTime(ms, precise = false) {
  const cs = Math.floor(ms / 10),
    pad = (n) => String(n).padStart(2, "0");
  const seconds = Math.floor(cs / 100),
    hours = Math.floor(seconds / 3600);
  return (
    (hours ? pad(hours) + ":" : "") +
    pad(Math.floor(seconds / 60) % 60) +
    ":" +
    pad(seconds % 60) +
    (precise ? "." + pad(cs % 100) : "")
  );
}
export class Stopwatches {
  clocks = new Map();
  armed = true;
  constructor(project, storage) {
    this.prefix = "mechanics-lab:times:" + project + ":";
    this.storage = storage;
  }
  get(id) {
    if (!this.clocks.has(id)) {
      let history = [];
      try {
        const data = JSON.parse(this.storage.getItem(this.prefix + id));
        if (Array.isArray(data))
          history = data
            .filter(
              (r) =>
                Number.isFinite(r?.ms) && r.ms >= 0 && Number.isFinite(r.at),
            )
            .slice(0, 10);
      } catch {}
      this.clocks.set(id, { ms: 0, since: null, history });
    }
    return this.clocks.get(id);
  }
  command(id, op, now = performance.now(), at = Date.now()) {
    const clock = this.get(id),
      running = clock.since != null;
    if (op === "toggle") op = running ? "stop" : "start";
    if (op === "start") {
      if (running) return;
      this.clocks.set(id, { ...clock, since: now });
    } else if (op === "stop" || op === "reset") {
      const ms = elapsed(clock, now);
      let history = clock.history;
      if (running) {
        history = [{ ms, at }, ...history].slice(0, 10);
        try {
          this.storage.setItem(this.prefix + id, JSON.stringify(history));
        } catch {
          this.unsaved = true;
        }
      }
      this.clocks.set(id, {
        ms: op === "reset" ? 0 : ms,
        since: null,
        history,
      });
    }
  }
  first(elements, manualId, now = performance.now()) {
    if (!this.armed) return;
    this.armed = false;
    for (const t of elements)
      if (t.type === "timer" && t.autoStart !== false && t.id !== manualId)
        this.command(t.id, "start", now);
  }
  reset(now = performance.now()) {
    for (const id of this.clocks.keys()) this.command(id, "reset", now);
    this.armed = true;
  }
}
