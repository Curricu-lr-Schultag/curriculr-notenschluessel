// Safe element builder: text only via text nodes, attributes only via setAttribute, no event or HTML attributes.
const SVG_NS = 'http://www.w3.org/2000/svg';
const FORBIDDEN = new Set(['innerhtml', 'outerhtml', 'srcdoc', 'style']);

export const isForbiddenAttr = (name) => {
  const n = String(name).toLowerCase();
  return n.startsWith('on') || FORBIDDEN.has(n);
};

function fill(el, attrs, children) {
  for (const [name, value] of Object.entries(attrs ?? {})) {
    if (isForbiddenAttr(name)) throw new TypeError(`Attribut "${name}" ist nicht erlaubt`);
    if (value === false || value === null || value === undefined) continue;
    el.setAttribute(name, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export const h = (tag, attrs, ...children) => fill(document.createElement(tag), attrs, children);
export const svg = (tag, attrs, ...children) => fill(document.createElementNS(SVG_NS, tag), attrs, children);
