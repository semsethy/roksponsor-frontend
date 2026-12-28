/* js/dc/runtime.js: runs the design's own board files (public/design/<Name>.dc.html, exported from the Claude Design
   canvas "RokSponsor UI redesign") inside the app, so screens look and move exactly as designed.

   A board file has: <helmet><style> (its CSS), the template inside <x-dc> (HTML with {{path}} values, <sc-if value>,
   <sc-for list as>, on<Event>="{{fn}}" handlers and <dc-import name> for another board), and a script that defines
   `class Component extends DCLogic` with state, setState, renderVals() and lifecycle methods.

   Here: the CSS is scoped to the board's root (.dc-<Name>), the template renders into real DOM and later renders
   patch that DOM in place (so animations and focus survive), links to other boards become app addresses (LINKS),
   /_blob/<id> pictures come from img/blob/, and the app can swap in its own logic class (with real data) for a board. */

import BLOBS from "./blobs.js";

const cache = new Map();          // name -> Promise<{css, tpl, Logic, defaults}>
const custom = new Map();         // name -> (Base) => class (the app's own logic for a board)
const LINKS = {};                 // "Board-name" -> "#/route" (or function(props) -> "#/route")

export function linkBoards(map) { Object.assign(LINKS, map); }
export function useLogic(name, make) { custom.set(name, make); }

/* Feed real data into a board: the board's logic keeps its sample data in constants (`const EV = [...]`). For each
   name listed, the constant becomes `this.props.$NAME ?? <the sample>`, so the app passes $EV, $R … as props and
   the design's own code draws them. "R:head" swaps only the leading [...] (for `const R = [...].map(...)`). */
const patches = new Map();
export function feed(name, consts) { patches.set(name, consts); }
function wrapConsts(src, names) {
  for (const spec of names) {
    const [v, mode] = spec.split(":");
    const re = new RegExp(`\\b(const|let)\\s+${v}\\s*=\\s*|,\\s*${v}\\s*=\\s*`, "g");
    let m, out = src, shift = 0;
    re.lastIndex = 0;
    const hits = [];
    while ((m = re.exec(src))) hits.push(m.index + m[0].length);
    if (!hits.length) { console.warn(`[design] ${v} not found to feed`); continue; }
    const at = hits[0];                                   // the first declaration
    const end = mode === "head" ? scanLiteral(src, at) : scanExpr(src, at);
    out = src.slice(0, at) + `(this.props.$${v} ?? (` + src.slice(at, end) + `))` + src.slice(end);
    src = out; void shift;
  }
  return src;
}
/* the end of one expression starting at i: stops at a top-level , ; or a newline that ends the statement */
function scanExpr(s, i) {
  let d = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") { i = skipStr(s, i); continue; }
    if (c === "`") { i = skipTpl(s, i); continue; }
    if (c === "/" && s[i + 1] === "/") { const n = s.indexOf("\n", i); if (d === 0) return i; i = n < 0 ? s.length : n; continue; }
    if ("([{".includes(c)) d++;
    else if (")]}".includes(c)) { if (d === 0) return i; d--; }
    else if (d === 0 && (c === "," || c === ";" || c === "\n")) {
      if (c === "\n") { const rest = s.slice(i + 1).trimStart()[0]; if (rest && ".?:+-*&|".includes(rest)) continue; }
      return i;
    }
  }
  return i;
}
function scanLiteral(s, i) {
  while (s[i] === " ") i++;
  let d = 0;
  for (; i < s.length; i++) {
    const c = s[i];
    if (c === '"' || c === "'") { i = skipStr(s, i); continue; }
    if (c === "`") { i = skipTpl(s, i); continue; }
    if ("([{".includes(c)) d++;
    else if (")]}".includes(c)) { d--; if (d === 0) return i + 1; }
  }
  return i;
}
function skipStr(s, i) { const q = s[i]; for (i++; i < s.length; i++) { if (s[i] === "\\") { i++; continue; } if (s[i] === q) return i; } return i; }
function skipTpl(s, i) {
  for (i++; i < s.length; i++) {
    if (s[i] === "\\") { i++; continue; }
    if (s[i] === "`") return i;
    if (s[i] === "$" && s[i + 1] === "{") { let d = 1; i += 2; for (; i < s.length && d; i++) { if (s[i] === "{") d++; else if (s[i] === "}") d--; else if (s[i] === "`") i = skipTpl(s, i); else if (s[i] === '"' || s[i] === "'") i = skipStr(s, i); } i--; }
  }
  return i;
}

/* The boards' own scripts look things up with document.getElementById / querySelector. Their DOM lives in shadow
   roots, so those lookups also search the mounted boards when the page itself has no match. */
const ROOTS = new Set();
const _byId = Document.prototype.getElementById, _qs = Document.prototype.querySelector;
Document.prototype.getElementById = function (id) { const hit = _byId.call(this, id); if (hit || this !== document) return hit; for (const r of ROOTS) { const x = r.getElementById(id); if (x) return x; } return null; };
Document.prototype.querySelector = function (q) { const hit = _qs.call(this, q); if (hit || this !== document) return hit; for (const r of ROOTS) { try { const x = r.querySelector(q); if (x) return x; } catch { return null; } } return null; };

/* ---------- DCLogic: the base class the board scripts extend ---------- */
export class DCLogic {
  constructor(props) { this.props = props || {}; this.state = {}; }
  setState(patch, cb) {
    const next = typeof patch === "function" ? patch(this.state, this.props) : patch;
    this.state = { ...this.state, ...next };
    if (this.__render) this.__render();
    if (cb) queueMicrotask(cb);
  }
  forceUpdate() { if (this.__render) this.__render(); }
  componentDidMount() {}
  componentWillUnmount() {}
  renderVals() { return {}; }
}

/* ---------- loading a board file ---------- */
const BASE = new URL("../../design/", import.meta.url);
function scopeCss(css, P) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = []; let i = 0;
  while (i < css.length) {
    const j = css.indexOf("{", i); if (j < 0) break;
    const sel = css.slice(i, j).trim(); let depth = 1, k = j + 1;
    while (depth && k < css.length) { const c = css[k]; if (c === '"' || c === "'") { const q = c; k++; while (k < css.length && css[k] !== q) k++; } else if (c === "{") depth++; else if (c === "}") depth--; k++; }
    const body = css.slice(j + 1, k - 1); i = k;
    if (/^@(keyframes|font-face|-webkit-keyframes|property)/.test(sel)) out.push(`${sel}{${body}}`);
    else if (sel.startsWith("@")) out.push(`${sel}{${scopeCss(body, P)}}`);
    else out.push(sel.split(/,(?![^()]*\))/).map((s) => s.trim()).filter(Boolean).map((s) => (/^(body|html|:root)$/.test(s) ? P : /^(body|html)\b/.test(s) ? P + s.replace(/^(body|html)/, "") : `${P} ${s}`)).join(",") + `{${body}}`);
  }
  return out.join("\n");
}
function load(name) {
  if (!cache.has(name)) cache.set(name, (async () => {
    const res = await fetch(new URL(`${name}.dc.html`, BASE));
    if (!res.ok) throw new Error(`Design board ${name} is missing`);
    const src = await res.text();
    const doc = new DOMParser().parseFromString(src, "text/html");
    const styles = [...doc.querySelectorAll("helmet style, head style")].map((s) => s.textContent).join("\n");
    const links = [...doc.querySelectorAll("helmet link[rel=stylesheet]")].map((l) => l.getAttribute("href"));
    links.forEach((href) => { if (!document.querySelector(`link[href="${CSS.escape(href)}"]`)) { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = href; document.head.append(l); } });
    const x = doc.querySelector("x-dc"); x?.querySelector("helmet")?.remove();
    const tpl = document.createElement("template"); tpl.innerHTML = x ? x.innerHTML : "";
    const sc = doc.querySelector("script[data-dc-script]");
    let defaults = {};
    try { const p = JSON.parse(sc?.getAttribute("data-props") || "{}"); for (const [k, v] of Object.entries(p)) if (!k.startsWith("$") && v && "default" in v) defaults[k] = v.default; } catch { /* none */ }
    // eslint-disable-next-line no-new-func
    const code = patches.has(name) ? wrapConsts(sc?.textContent || "", patches.get(name)) : sc?.textContent || "";
    const Logic = sc ? new Function("DCLogic", `${code}\n;return typeof Component !== "undefined" ? Component : DCLogic;`)(DCLogic) : DCLogic;
    // the board's CSS lives in its own shadow root (see mountBoard), so neither it nor the app's CSS leaks
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(`:host{display:block}\n` + blobUrls(scopeCss(styles, ":host")));
    return { tpl, Logic, defaults, sheet };
  })());
  return cache.get(name);
}

/* ---------- rendering ---------- */
const get = (vals, path) => {
  path = path.trim();
  if (path === "true") return true; if (path === "false") return false; if (path === "null") return null;
  if (/^-?\d+(\.\d+)?$/.test(path)) return +path;
  return path.split(".").reduce((o, k) => (o == null ? undefined : o[k]), vals);
};
const ONE = /^\{\{([^}]+)\}\}$/;
const fill = (str, vals) => str.replace(/\{\{([^}]+)\}\}/g, (m, p) => { const v = get(vals, p); return v == null || v === false ? "" : String(v); });
const EVENT = { onClick: "click", onKeyDown: "keydown", onBlur: "focusout", onFocus: "focusin", onPointerDown: "pointerdown", onScroll: "scroll", onSubmit: "submit", onInput: "input", onMouseEnter: "mouseenter", onMouseLeave: "mouseleave" };
const blob = (v) => {
  if (typeof v !== "string" || !v.startsWith("/_blob/")) return v;
  const id = v.slice(7);
  if (BLOBS[id]) return "img/blob/" + BLOBS[id];
  return /^(data:|https?:|img\/|\.)/.test(id) ? id : "img/blob/" + id;      // the app passes its own pictures through the design's "/_blob/" + name
};
const blobUrls = (v) => v.replace(/\/_blob\/([0-9a-f]{32})/g, (m, id) => "img/blob/" + (BLOBS[id] || id));
const href = (v, vals) => {
  if (typeof v !== "string") return v;
  if (v.startsWith("@") && v.endsWith(".dc.html")) return v.slice(1, -8);       // the app's own address, passed as a board name
  const m = v.match(/^([A-Za-z0-9_-]+)\.dc\.html(#.*)?$/);
  if (!m) return v;
  const to = LINKS[m[1]];
  return typeof to === "function" ? to(vals) : to || "#/";
};

const LONGEST = new WeakMap(), swap = (t, W) => {   // one pass, longest first, so a swapped-in date is never swapped again
  let L = LONGEST.get(W);
  if (!L) { const ks = [...W].filter(([a]) => a).sort((x, y) => y[0].length - x[0].length); L = { re: ks.length ? new RegExp(ks.map(([a]) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g") : null, map: new Map(ks) }; LONGEST.set(W, L); }
  return L.re ? t.replace(L.re, (m) => L.map.get(m) ?? m) : t;
};
function render(nodes, vals, ctx, out = []) {
  for (const n of nodes) {
    if (n.nodeType === 3) {
      const T = ctx?.props?.$texts, k = T && !n.data.includes("{{") ? n.data.trim() : "";
      let t = k && k in T ? n.data.replace(k, T[k]) : n.data.includes("{{") ? fill(n.data, vals) : n.data;
      if (ctx?.props?.$words && !n.data.includes("{{")) t = swap(t, ctx.props.$words);   // $words: sample names and dates → real ones, inside any fixed text
      out.push(document.createTextNode(t));   // $texts: a whole sample sentence → the real one
      continue;
    }
    if (n.nodeType !== 1) continue;
    const tag = n.tagName.toLowerCase();
    if (tag === "sc-if") { if (get(vals, (n.getAttribute("value") || "").replace(/^\{\{|\}\}$/g, ""))) render(n.content ? n.content.childNodes : n.childNodes, vals, ctx, out); continue; }
    if (tag === "sc-for") {
      const list = get(vals, (n.getAttribute("list") || "").replace(/^\{\{|\}\}$/g, "")) || [], as = n.getAttribute("as") || "item";
      list.forEach((item, i) => render(n.childNodes, { ...vals, [as]: item, [as + "Index"]: i }, ctx, out));
      continue;
    }
    if (tag === "dc-import") {
      const props = {};
      for (const a of n.attributes) if (!a.name.startsWith("hint-") && a.name !== "name") { const m = a.value.match(ONE); props[camel(a.name)] = m ? get(vals, m[1]) : a.value; }
      const holder = document.createElement("dc-slot");
      holder.dataset.board = n.getAttribute("name"); holder.__props = props;
      holder.style.display = "contents";
      out.push(holder); continue;
    }
    const el = document.createElementNS(n.namespaceURI, n.localName);
    el.__h = {};
    for (const a of n.attributes) {
      if (a.name.startsWith("hint-")) continue;
      const evName = Object.keys(EVENT).find((k) => k.toLowerCase() === a.name.toLowerCase()) || (/^onchange$/i.test(a.name) ? "onChange" : null);
      if (evName) {
        const m = a.value.match(ONE), fn = m ? get(vals, m[1]) : null;
        if (typeof fn === "function") {
          const type = evName === "onChange" ? (tag === "select" || (tag === "input" && /checkbox|radio|file/.test(n.getAttribute("type") || "")) ? "change" : "input") : EVENT[evName];
          el.__h[type] = fn;
        }
        continue;
      }
      const m = a.value.match(ONE);
      let v = m ? get(vals, m[1]) : a.value.includes("{{") ? fill(a.value, vals) : a.value;
      if (!m && ctx?.props?.$texts && a.value in ctx.props.$texts) v = ctx.props.$texts[a.value];
      else if (!m && ctx?.props?.$words && typeof v === "string" && /^(alt|aria-label|title|placeholder|value|defaultvalue)$/.test(a.name)) v = swap(v, ctx.props.$words);
      if (a.name === "defaultvalue") { if (!el.hasAttribute("value")) { el.setAttribute("value", v); if ("value" in el) el.value = v; } continue; }   // React's defaultValue: the starting text
      if (a.name === "src" || a.name === "srcset") v = blob(v);
      if (a.name === "href") v = href(v, vals);
      if (typeof v === "string" && v.includes("/_blob/")) v = blobUrls(v);
      if (m && (v === false || v == null)) continue;            // a value of false drops the attribute
      if (m && v === true) { el.setAttribute(a.name, ""); continue; }
      el.setAttribute(a.name, v);
    }
    if (tag === "template") { el.content.append(...render(n.content.childNodes, vals, ctx)); }
    else el.append(...render(n.childNodes, vals, ctx));
    out.push(el);
  }
  return out;
}
const camel = (s) => s.replace(/-([a-z])/g, (m, c) => c.toUpperCase());

/* ---------- patching the live DOM so animations, focus and typing survive ---------- */
const LIVE = new WeakSet();
function bind(el) {
  if (LIVE.has(el)) return; LIVE.add(el);
  for (const type of ["click", "keydown", "focusout", "focusin", "pointerdown", "scroll", "submit", "input", "change", "mouseenter", "mouseleave"]) {
    el.addEventListener(type, (e) => { const f = el.__h && el.__h[type]; if (f) { if (type === "submit") e.preventDefault(); f(e); } });
  }
}
function patchChildren(parent, fresh) {
  const old = [...parent.childNodes];
  fresh.forEach((n, i) => {
    const o = old[i];
    if (!o) { parent.append(n); wire(n); return; }
    if (o.nodeType !== n.nodeType || (o.nodeType === 1 && (o.tagName !== n.tagName || (o.dataset?.board !== n.dataset?.board)))) { teardown(o); parent.replaceChild(n, o); wire(n); return; }
    if (o.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    if (o.nodeType === 1) patchEl(o, n);
  });
  for (let i = fresh.length; i < old.length; i++) { teardown(old[i]); old[i].remove(); }
}
function patchEl(o, n) {
  if (o.tagName === "DC-SLOT") { o.__props = n.__props; if (o.__comp) o.__comp.update(n.__props); return; }
  for (const a of [...o.attributes]) if (!n.hasAttribute(a.name)) o.removeAttribute(a.name);
  for (const a of n.attributes) if (o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
  o.__h = n.__h; bind(o);
  if ((o.tagName === "INPUT" || o.tagName === "TEXTAREA" || o.tagName === "SELECT") && n.hasAttribute("value") && document.activeElement !== o) o.value = n.getAttribute("value");
  if (o.tagName === "INPUT" && /checkbox|radio/.test(o.type)) o.checked = n.hasAttribute("checked");
  patchChildren(o, [...n.childNodes]);
  if (o.tagName === "SELECT" && n.hasAttribute("value")) o.value = n.getAttribute("value");   // React-style value on a select
}
function wire(n) {
  if (n.nodeType !== 1) return;
  const all = [n, ...n.querySelectorAll("*")];
  for (const el of all) { if (el.__h) bind(el); if (el.tagName === "DC-SLOT" && !el.__comp) mountSlot(el); }
  for (const el of all) if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.hasAttribute("value")) el.value = el.getAttribute("value");
}
function teardown(n) { if (n.nodeType !== 1) return; [n, ...n.querySelectorAll("dc-slot")].forEach((s) => s.__comp && s.__comp.unmount()); }
function mountSlot(slot) {
  const name = slot.dataset.board;
  slot.__comp = { update() {}, unmount() {} };
  mountBoard(slot, name, slot.__props).then((c) => { slot.__comp = c; });
}

/* ---------- mounting a board: returns { instance, update(props), unmount() } ---------- */
export async function mountBoard(host, name, props = {}) {
  const { tpl, Logic, defaults, sheet } = await load(name);
  const make = custom.get(name);
  const Cls = make ? make(Logic) : Logic;
  const inst = new Cls({ ...defaults, ...props });
  const shell = document.createElement("div");
  shell.className = `dc-shell dc-${name}`;
  shell.style.display = "contents";
  host.append(shell);
  const shadow = shell.attachShadow({ mode: "open" });
  shadow.adoptedStyleSheets = [sheet];
  ROOTS.add(shadow);
  const root = document.createElement("div");
  root.className = "dc-root";
  shadow.append(root);
  let alive = true, queued = false, drawn = false;
  const draw = () => {
    if (!alive) return;
    let vals;
    try { vals = { ...inst.props, ...inst.renderVals() }; } catch (e) { console.error(`[${name}] renderVals`, e); return; }
    patchChildren(root, render(tpl.content.childNodes, vals, inst));
    if (drawn && inst.componentDidUpdate) { try { inst.componentDidUpdate(); } catch (e) { console.error(`[${name}] componentDidUpdate`, e); } }
    drawn = true;
  };
  // a link to a part of the same page ("#how") scrolls there instead of changing the app's address
  root.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.getAttribute("href").startsWith("#/") || a.getAttribute("href") === "#") { if (a && a.getAttribute("href") === "#") e.preventDefault(); return; }
    const t = shadow.getElementById(a.getAttribute("href").slice(1)) || document.getElementById(a.getAttribute("href").slice(1));
    if (t) { e.preventDefault(); t.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }
  });
  inst.__render = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; draw(); }); };
  draw();
  try { inst.componentDidMount(); } catch (e) { console.error(`[${name}] componentDidMount`, e); }
  return {
    instance: inst, root,
    update(p) { inst.props = { ...inst.props, ...p }; inst.__render(); },
    unmount() { if (!alive) return; alive = false; try { inst.componentWillUnmount(); } catch { /* ignore */ } teardown(root); ROOTS.delete(shadow); shell.remove(); },
  };
}

/* a whole screen from one board, for the app router: { title, html, mount, chrome: "bare" } */
export function boardScreen(name, props = {}, { title = "", chrome = "bare" } = {}) {
  let comp = null;
  return {
    title, chrome, html: `<div class="dc-host" data-board="${name}"></div>`,
    async mount(root) { comp = await mountBoard(root.querySelector(".dc-host"), name, props); },
    unmount() { comp?.unmount(); },
  };
}
