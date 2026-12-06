let nextId = 0;

export function ensureId(element, prefix) {
  if (!element.id) {
    let id;
    do { id = `${prefix}-${++nextId}`; }
    while (element.ownerDocument.getElementById(id));
    element.id = id;
  }
  return element.id;
}
