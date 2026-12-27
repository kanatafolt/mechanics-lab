export function outline(doc) {
  return doc.outline ?? doc.elements.map(({ id }) => ({ id }));
}
export function syncOutline(doc, previous) {
  const ids = new Set(doc.elements.map((e) => e.id));
  const nodes =
    doc.outline ?? (previous.id === doc.id ? outline(previous) : []);
  doc.outline = nodes
    .filter((n) => n.name !== undefined || ids.delete(n.id))
    .concat([...ids].map((id) => ({ id })));
}
export function descendants(nodes, parent) {
  return nodes
    .filter((n) => n.parent === parent)
    .flatMap((n) => (n.name === undefined ? [n.id] : descendants(nodes, n.id)));
}
export function moveNodes(nodes, ids, parent, before) {
  if (ids.includes(before)) return nodes;
  const map = new Map(nodes.map((n) => [n.id, n]));
  for (let p = parent; p; p = map.get(p)?.parent)
    if (ids.includes(p)) return nodes;
  const moved = nodes
    .filter((n) => ids.includes(n.id))
    .map((n) => {
      const copy = { ...n };
      if (parent) copy.parent = parent;
      else delete copy.parent;
      return copy;
    });
  const rest = nodes.filter((n) => !ids.includes(n.id));
  rest.splice(
    before ? rest.findIndex((n) => n.id === before) : rest.length,
    0,
    ...moved,
  );
  return rest;
}
export function validateOutline(doc) {
  if (!doc.outline) return;
  const elements = new Set(doc.elements.map((e) => e.id));
  const folders = new Map();
  for (const node of doc.outline) {
    if (node.name !== undefined) {
      if (folders.has(node.id) || doc.elements.some((e) => e.id === node.id))
        throw Error("フォルダ ID が重複しています");
      folders.set(node.id, node.parent);
    } else if (!elements.delete(node.id))
      throw Error("アウトライナー内の要素が不正です");
  }
  if (elements.size || folders.size > 150)
    throw Error("アウトライナーの件数が不正です");
  for (const node of doc.outline) {
    const seen = new Set([node.id]);
    for (let p = node.parent; p; p = folders.get(p)) {
      if (!folders.has(p) || seen.has(p))
        throw Error("フォルダの親子関係が不正です");
      seen.add(p);
    }
  }
}
