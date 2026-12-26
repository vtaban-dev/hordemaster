import { localize } from '../lang';

/** Tiny DOM helpers. Every string that can contain user or data text goes through `esc`. */
export const esc = (s: unknown) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }

/** Brings `root` up to date with new markup without replacing what is still there, so a button never vanishes between mouse down and mouse up. A changed `data-key` starts afresh. */
export function patch(root: Element, html: string) { const t = document.createElement('template'); t.innerHTML = html; localize(t.content); sync(root, t.content); }
function sync(a: Element, b: ParentNode) {
  const from = [...a.childNodes], to = [...b.childNodes];
  to.forEach((n, i) => {
    const o = from[i];
    if (!o) a.append(n);
    else if (o.nodeName !== n.nodeName || (n instanceof HTMLElement && n.dataset.key !== (o as HTMLElement).dataset.key)) o.replaceWith(n);
    else if (n instanceof Element && o instanceof Element) {
      for (const { name } of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const { name, value } of [...n.attributes]) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
      sync(o, n);
    } else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
  });
  from.slice(to.length).forEach(o => o.remove());
}
