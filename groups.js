import { turnArrow } from "./geometry.js";
import { extent, place, fitRect, numberedName } from "./board.js";

export function grouping({ groups = [] }, ids) {
  const selected = new Set(ids);
  const touched = groups.filter((g) =>
    g.members.some((id) => selected.has(id)),
  );
  const complete =
    touched.length === 1 && touched[0].members.every((id) => selected.has(id))
      ? touched[0]
      : null;
  const exact = complete?.members.length === selected.size ? complete : null;
  return {
    complete,
    exact,
    label: exact
      ? "グループ解除"
      : touched.length
        ? "再グループ"
        : "グループ化",
  };
}

export function pruneGroups(doc, excluded = []) {
  if (!doc.groups) return;
  const remaining = new Set(doc.elements.map((e) => e.id));
  for (const id of excluded) remaining.delete(id);
  doc.groups = doc.groups
    .map((g) => ({
      ...g,
      members: g.members.filter((id) => remaining.has(id)),
    }))
    .filter((g) => g.members.length >= 2);
}

export function regroup(doc, ids, uid) {
  if (ids.length < 2) return;
  const { complete, exact } = grouping(doc, ids);
  if (exact) {
    doc.groups = doc.groups.filter((g) => g !== exact);
    return;
  }
  if (complete) {
    complete.members = [...ids];
    return;
  }
  pruneGroups(doc, ids);
  doc.groups ??= [];
  const name = numberedName("グループ", new Set(doc.groups.map((g) => g.name)));
  doc.groups.push({ id: uid(), name, members: [...ids] });
}

export function bounds(items) {
  const x = Math.min(...items.map((e) => e.x)),
    y = Math.min(...items.map((e) => e.y));
  return {
    x,
    y,
    width: Math.max(...items.map((e) => e.x + extent(e)[0])) - x,
    height: Math.max(...items.map((e) => e.y + extent(e)[1])) - y,
  };
}

export function rotateSelection(els, ids) {
  const selected = new Set(ids);
  const decks = new Set(
    els.filter((e) => ["deck", "bag"].includes(e.type)).map((e) => e.id),
  );
  const items = els.filter((e) => selected.has(e.id) || selected.has(e.zone));
  const visible = items.filter(
    (e) => !decks.has(e.zone) && !selected.has(e.zone),
  );
  const { x, y, width, height } = bounds(visible.length ? visible : items);
  if (width > 5700) return false;
  // Rotate the bounding box about its centre, translating it as a unit at board edges.
  const origin = fitRect(
    x + Math.trunc((width - height) / 2),
    y - Math.trunc((width - height) / 2),
    height,
    width,
  );
  for (const e of items) {
    const h = extent(e)[1];
    if (e.type === "arrow") turnArrow(e);
    else e.angle = ((e.angle || 0) + 90) % 360;
    if (selected.has(e.zone) || decks.has(e.zone)) continue;
    if (visible.length > 1) {
      delete e.zone;
      delete e.slot;
    }
    place(e, origin.x + height - (e.y - y) - h, origin.y + e.x - x);
  }
  return true;
}
