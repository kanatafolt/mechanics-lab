export const ports = [
  [0, 0],
  [0.5, 0],
  [1, 0],
  [1, 0.5],
  [1, 1],
  [0.5, 1],
  [0, 1],
  [0, 0.5],
];
export const endpoints = ["start", "end"];
export function anchors(t, extent) {
  const [w, h] = extent(t);
  return ports.map((_, i) => {
    const [u, v] = ports[(i + (t.angle || 0) / 45) % 8];
    return [Math.round(t.x + w * u), Math.round(t.y + h * v)];
  });
}
// Resolve nested connectors in dependency order, independent of paint order.
export function arrowOrder(els) {
  const lines = new Map(
    els.filter((e) => e.type === "arrow").map((e) => [e.id, e]),
  );
  const done = new Set(),
    visiting = new Set(),
    result = [];
  function visit(id) {
    if (!lines.has(id) || done.has(id)) return;
    if (visiting.has(id)) throw Error("矢印の接続が循環しています");
    visiting.add(id);
    const line = lines.get(id);
    for (const side of endpoints) visit(line[side].target);
    visiting.delete(id);
    done.add(id);
    result.push(line);
  }
  for (const id of lines.keys()) visit(id);
  return result;
}
export function attachable(els, id) {
  const excluded = new Set([id]);
  for (const line of arrowOrder(els))
    if (endpoints.some((k) => excluded.has(line[k].target)))
      excluded.add(line.id);
  const hidden = new Set(
    els.filter((t) => ["deck", "bag"].includes(t.type)).map((t) => t.id),
  );
  return els.filter((t) => !excluded.has(t.id) && !hidden.has(t.zone));
}
export function editPoint(els, line, key, x, y, radius, extent) {
  const [side, control] = key.split("-");
  const p = line[side];
  x = Math.round(x);
  y = Math.round(y);
  if (control) {
    p.cx = Math.max(-16200, Math.min(16200, x - line.x - p.x));
    p.cy = Math.max(-16200, Math.min(16200, y - line.y - p.y));
    return;
  }
  delete p.target;
  delete p.port;
  p.x = x - line.x;
  p.y = y - line.y;
  for (const t of attachable(els, line.id)) {
    anchors(t, extent).forEach(([ax, ay], i) => {
      const dist = Math.hypot(ax - x, ay - y);
      if (dist < radius) {
        radius = dist;
        p.target = t.id;
        p.port = i;
      }
    });
  }
}
export function fitArrows(els, extent) {
  const map = new Map(els.map((e) => [e.id, e]));
  for (const line of arrowOrder(els)) {
    const points = endpoints.map((side) => {
      const p = line[side],
        t = map.get(p.target);
      if (t) return anchors(t, extent)[p.port];
      delete p.target;
      delete p.port;
      return [
        Math.max(-3240, Math.min(4860, line.x + p.x)),
        Math.max(-2280, Math.min(3420, line.y + p.y)),
      ];
    });
    const [[x, y], [u, v]] = points;
    line.x = Math.min(4828, x, u);
    line.y = Math.min(3388, y, v);
    line.w = Math.max(32, Math.abs(x - u));
    line.h = Math.max(32, Math.abs(y - v));
    endpoints.forEach((side, i) => {
      line[side].x = points[i][0] - line.x;
      line[side].y = points[i][1] - line.y;
    });
  }
}
export function turnArrow(e) {
  for (const side of endpoints) {
    const p = e[side];
    [p.x, p.y] = [e.h - p.y, p.x];
    [p.cx, p.cy] = [-p.cy, p.cx];
  }
  [e.w, e.h] = [e.h, e.w];
}
