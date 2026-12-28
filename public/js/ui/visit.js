/* js/ui/visit.js: shared parts of the "Look around first" pages (design: Visit-sponsors, Visit-sponsor, Visit-events,
   Visit-event, TopBar). People who aren't signed in can browse sponsors and events: the first 6 cards are open, the
   next ones lie in a closed pile, and a closed part opens "Sign in or sign up" (Google). After Google they come back
   to the same page with everything open. Styles: styles/visit.css (the design's own, scoped under .vz). */
import { esc, attr, money, int, fmtShort, fmtRange, daysUntil } from "../lib/util.js";
import { openSignIn } from "./auth.js";

/* ---------- icons, as drawn in the design ---------- */
const sv = (d, { s = 20, c = "currentColor", st = "flex: none; display: block", extra = "" } = {}) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="${st}">${extra}${d ? `<path d="${d}"/>` : ""}</svg>`;
export const I = {
  logo: `<svg width="18" height="18" viewBox="0.5 -0.5 24 24" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex: none"><path d="M3 11 22 2l-9 19-2-8z"/></svg>`,
  search: (s = 20, c = "currentColor") => sv("m21 21-4.3-4.3", { s, c, extra: '<circle cx="11" cy="11" r="8"/>' }),
  back: sv("m15 18-6-6 6-6", { st: "flex: none" }),
  arrow: sv("M5 12h14M12 5l7 7-7 7", { s: 16 }),
  lock: (s = 20, c = "currentColor") => sv("M7 11V7a5 5 0 0 1 10 0v4", { s, c, extra: '<rect x="3" y="11" width="18" height="11" rx="2"/>' }),
  ok: (top = "position: relative; top: .35px") => sv("m8 12 3 3 5-6", { s: 24, c: "#0B7A4C", st: `flex: none; ${top}`, extra: '<circle cx="12" cy="12" r="10"/>' }),
  people: (c = "#0B7A4C", s = 20) => sv("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75", { s, c, extra: '<circle cx="9" cy="7" r="4"/>' }),
  pin: (s = 20) => sv("M20 10c0 5-5.5 10.2-7.4 11.8a1 1 0 0 1-1.2 0C9.5 20.2 4 15 4 10a8 8 0 0 1 16 0", { s, c: "#0B7A4C", extra: '<circle cx="12" cy="10" r="3"/>' }),
  clock: sv("M12 6v6l4 2", { c: "#0B7A4C", extra: '<circle cx="12" cy="12" r="10"/>' }),
  cal: (s = 20) => sv("M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M16 2v4M8 2v4M3 10h18", { s, c: "#0B7A4C" }),
  ticket: sv("M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2ZM9 9h.01M15 15h.01M15 9l-6 6", { s: 24, c: "#0B7A4C" }),
  cash: sv("M6 12h.01M18 12h.01", { s: 24, c: "#0B7A4C", extra: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/>' }),
  box: sv("M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73zM12 22V12M3.29 7 12 12l8.71-5M7.5 4.27l9 5.15", { s: 24, c: "#0B7A4C" }),
  hand: sv("m11 17 2 2a1 1 0 1 0 3-3M14 14l2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4M21 3l1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8", { s: 24, c: "#0B7A4C" }),
  need: sv("m8 12 3 3 5-6", { s: 24, c: "#0B7A4C", extra: '<circle cx="12" cy="12" r="10"/>' }),
  star: (role = false) => `<svg width="${role ? 20 : 16}" height="${role ? 20 : 16}" viewBox="0 -0.5 24 24" fill="#B07A00" ${role ? 'role="img" aria-label="Wanted most:"' : 'aria-hidden="true"'} style="flex: none; display: block"><path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/></svg>`,
  dot: `<span aria-hidden="true" style="flex: none; width: 6px; height: 6px; margin: 9px 7px; border-radius: 50%; background: #7A9588"></span>`,
  tg: sv("M22 2 11 13", { st: "flex: none", extra: '<path d="m22 2-7 20-4-9-9-4z"/>' }),
  mail: sv("m22 7-10 6L2 7", { st: "flex: none", extra: '<rect x="2" y="4" width="20" height="16" rx="2"/>' }),
  g: `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="flex: none; position: relative; top: .35px"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A11 11 0 0 0 2.18 7.06L5.84 9.9C6.71 7.3 9.14 5.38 12 5.38z"/></svg>`,
};
const DOCK = { find: "M3 8h18v4H3zM12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5", events: "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M16 2v4M8 2v4M3 10h18", pricing: "M12.59 2.59A2 2 0 0 0 11.17 2H4a2 2 0 0 0-2 2v7.17a2 2 0 0 0 .59 1.42l8.7 8.7a2.43 2.43 0 0 0 3.42 0l6.58-6.58a2.43 2.43 0 0 0 0-3.42zM7.5 7.5h.01", enter: "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" };

/* ---------- buttons, as in the design ---------- */
const BTN = "min-height: 48px; padding: 0 24px; border-radius: 12px; font-size: 16px; line-height: 24px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; gap: 8px; text-align: center; text-decoration: none; box-sizing: border-box;";
export const btnStyle = { ghost: `${BTN} background: #FFFFFF; color: #1F2B26; border: 1px solid #CFDAD4`, green: `${BTN} background: #0B7A4C; color: #FFFFFF; border: 1px solid #0B7A4C`, plain: `${BTN} background: transparent; color: #1F2B26; border: 1px solid transparent; white-space: nowrap` };
const BIG = "min-height: 48px; padding: 0 20px; border-radius: 12px; font-size: 16px; line-height: 24px; font-weight: 600; display: inline-flex; align-items: center; justify-content: center; gap: 8px; box-sizing: border-box; text-decoration: none; width: 100%; min-width: 0; overflow-wrap: anywhere;";

/* ---------- the visitor top bar (TopBar, role "visitor") ---------- */
export function visitTop(active, { q = "", seg = active === "events" ? 1 : 0 } = {}) {
  const doors = [["find", "Find sponsors", "#/find"], ["events", "Find events", "#/find-events"], ["pricing", "Pricing", "#/pricing"]];
  const short = { "Find sponsors": "Sponsors", "Find events": "Events" };
  const dock = [...doors.map(([id, t, href]) => ({ id, t: short[t] || t, href, d: DOCK[id] })), { id: "in", t: "Sign in", href: "#/signin", d: DOCK.enter }];
  return `
  <div class="vz-top">
    <div class="vz-wide" style="height: 72px" aria-hidden="true"></div>
    <header class="tm vz-wide" style="position: relative; z-index: 20; font-family: 'Kantumruy Pro', sans-serif; letter-spacing: -0.01em; color: #1F2B26; background: #FFFFFF; border-bottom: 1px solid #E5ECE8">
      <div style="max-width: 1240px; margin: 0 auto; padding: 0 clamp(16px, 4vw, 24px); display: flex; flex-wrap: wrap; align-items: center; gap: 0 24px; box-sizing: border-box">
        <a href="#/" style="display: flex; align-items: center; gap: 12px; min-height: 72px; text-decoration: none; color: #1F2B26; flex: none"><span style="width: 34px; height: 34px; border-radius: 12px; background: #0B7A4C; display: flex; align-items: center; justify-content: center">${I.logo}</span><span style="font-size: 20px; line-height: 28px; font-weight: 600"><span class="hd">RokSponsor</span></span></a>
        <form class="tq" role="search" novalidate data-vz-search><input type="search" name="q" aria-label="${seg ? "Search events" : "Search sponsors"}" placeholder="${seg ? "Search events" : "Search sponsors"}" value="${attr(q)}"><select name="seg" aria-label="What to search"><option value="0" ${seg ? "" : "selected"}>Sponsors</option><option value="1" ${seg ? "selected" : ""}>Events</option></select><button type="submit" aria-label="Search">${I.search()}</button></form>
        <nav class="td" aria-label="Main">${doors.map(([id, t, href]) => `<a class="${id === active ? "on" : ""}" href="${href}" aria-current="${id === active ? "page" : "false"}">${t}</a>`).join("")}</nav><span class="tsp"></span>
        <div style="display: flex; align-items: center; gap: 8px; flex: none"><a class="b" href="#/signin" data-vz-in style="${btnStyle.plain}">Sign in</a><a class="b p jn" href="#/register" data-vz-join style="${btnStyle.green}; white-space: nowrap">Sign up free</a></div>
      </div>
    </header>
    <header class="vz-narrow" style="position: relative; z-index: 20; color: #1F2B26; background: #FFFFFF; border-bottom: 1px solid #E5ECE8">
      <div style="padding: 0 clamp(16px, 4vw, 24px); display: flex; align-items: center; gap: 0 8px; box-sizing: border-box">
        <a href="#/" style="display: flex; align-items: center; gap: 12px; min-height: 64px; text-decoration: none; color: #1F2B26; flex: none"><span style="width: 34px; height: 34px; border-radius: 12px; background: #0B7A4C; display: flex; align-items: center; justify-content: center">${I.logo}</span><span style="font-size: 20px; line-height: 28px; font-weight: 600"><span class="hd">RokSponsor</span></span></a>
        <span style="flex: 1"></span><a class="b p jn" href="#/register" data-vz-join style="${btnStyle.green}; white-space: nowrap; min-height: 44px; padding: 0 16px; font-size: 14px">Sign up free</a>
      </div>
    </header>
    <nav class="dock vz-narrow" aria-label="Main" style="position: fixed; left: 16px; right: 16px; bottom: 16px; z-index: 24; max-width: 480px; margin: 0 auto; height: 64px; padding: 4px; box-sizing: border-box; border-radius: 999px; background: #FFFFFF; border: 1px solid #E5ECE8; box-shadow: 0 12px 32px rgba(15,61,46,0.16)">${dock.map((t) => { const on = t.id === active; return `<a class="mi" href="${t.href}" ${t.id === "in" ? "data-vz-in" : ""} aria-current="${on ? "page" : "false"}" style="flex: 1 1 auto; min-width: 0; border: 0; padding: 0; border-radius: 999px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; font-size: 14px; line-height: 20px; text-decoration: none; white-space: nowrap; font-weight: ${on ? "600; color: #0B6B43; background: #E7F5EE" : "500; color: #5E6B66; background: none"}"><span style="position: relative; display: flex"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="margin-top: 2px"><path d="${t.d}"/></svg></span><span>${t.t}</span></a>`; }).join("")}</nav>
  </div>`;
}

/* the design's top bar hands a search over in sessionStorage "rs-find" ({ q }) before opening the Find page */
export function handedQuery() { try { const v = JSON.parse(sessionStorage.getItem("rs-find") || "null"); sessionStorage.removeItem("rs-find"); return v?.q || ""; } catch { return ""; } }

/* where someone lands after Google: back on this page (see app.js) */
export function gateOpen(role) {
  try { sessionStorage.setItem("rs.backTo", location.hash || "#/"); } catch { /* private mode */ }
  openSignIn({ role });
}

/* wires the top bar and every closed part on a visitor page */
export function bindVisit(root, { role, rerender } = {}) {
  root.addEventListener("click", (e) => {
    const g = e.target.closest("[data-vz-gate], [data-vz-in], [data-vz-join]");
    if (!g) return;
    e.preventDefault();
    gateOpen(g.dataset.vzRole || role);
  });
  const f = root.querySelector("[data-vz-search]");
  if (f) {
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      const q = f.q.value.trim(), seg = f.seg.value === "1";
      location.hash = `${seg ? "#/find-events" : "#/find"}${q ? "?q=" + encodeURIComponent(q) : ""}`;
    });
    f.seg.addEventListener("change", () => { const seg = f.seg.value === "1"; f.q.placeholder = seg ? "Search events" : "Search sponsors"; f.q.setAttribute("aria-label", f.q.placeholder); });
  }
  void rerender;
}

/* ---------- the closed pile and the sign-up panel (nx) ---------- */
export function gatePile({ tail, more, title, text, role, events = false }) {
  const card = (n) => `<li><button class="nx-c" type="button" data-vz-gate data-vz-role="${role}">
    <span class="nx-p"><img src="${attr(n.img)}" alt=""><span class="nx-when">${I.lock(16)}${esc(n.when)}</span>${n.logo ? `<span class="lc-l" aria-hidden="true" style="color: ${attr(n.ink)}">${esc(n.logo)}</span>` : ""}</span>
    <span class="nx-t"><b>${esc(n.name)}</b><span class="nx-k">${esc(n.kind)}</span><span>${esc(n.what)}</span></span>
    <span class="nx-k2">${I.lock()}</span><span class="nx-sr">Opens with a free account</span></button></li>`;
  return `<div class="nx"><section class="nx-end wide" aria-labelledby="gate-h">
    <div class="nx-l"><ul class="nx-fan ${events ? "ev" : "sg"}">${tail.map(card).join("")}</ul>${more ? `<span style="font-size: 16px; line-height: 24px; font-weight: 600; color: #2E3A35">and ${more} more</span>` : ""}</div>
    ${gateRight({ title, text, role, big: true })}
  </section></div>`;
}
export function gateRight({ title, text, role, big = false }) {
  return `<div class="nx-r"><div style="display: flex; flex-direction: column; gap: 8px"><h2 id="gate-h" style="margin: 0; ${big ? "font-size: 28px; line-height: 32px; font-weight: 600; letter-spacing: -0.02em; text-wrap: balance" : "font-size: 20px; line-height: 28px; font-weight: 600"}">${esc(title)}</h2><p style="margin: 0; font-size: 16px; line-height: 24px; color: #2E3A35">${esc(text)}</p></div>
    <div style="display: flex; flex-direction: column; gap: 12px"><button class="b" style="${btnStyle.ghost}" type="button" data-vz-gate data-vz-role="${role}">${I.g}Continue with Google</button></div>
    <p style="margin: 0; max-width: none; font-size: 14px; line-height: 20px; color: #5E6B66; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0 16px"><span>Free, no card.</span><button style="min-height: 44px; padding: 0; border: 0; background: none; color: #0B7A4C; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; display: inline-flex; align-items: center; font-size: 14px; line-height: 20px" type="button" data-vz-gate data-vz-role="${role}">I have an account</button></p></div>`;
}
/* the stack of closed parts on one sponsor or event */
export function gateStack({ parts, title, text, role }) {
  const li = (p) => `<li><button class="nx-c" type="button" data-vz-gate data-vz-role="${role}"><span class="nx-t"><span class="nx-h"><b>${esc(p.t)}</b><span class="nx-k2">${p.n ? `${p.n} more` : ""}${I.lock()}</span></span><span style="display: flex; align-items: center; gap: 8px; color: #2E3A35">${p.img ? `<img src="${attr(p.img)}" alt="" style="width: 48px; height: 32px; border-radius: 8px; object-fit: cover; display: block; flex: none">` : ""}<span style="min-width: 0">${esc(p.d)}</span></span></span><span class="nx-sr">Opens with a free account</span></button></li>`;
  return `<div class="nx"><section class="nx-end page" aria-labelledby="gate-h"><div class="nx-l"><ul class="nx-stk">${parts.map(li).join("")}</ul></div>${gateRight({ title, text, role })}</section></div>`;
}
export const seeMore = (text, role) => `<button class="mr" type="button" data-vz-gate data-vz-role="${role}">${I.lock(20, "#5E6B66")}<span>${esc(text)}</span><b>See more</b><span class="nx-sr">with a free account</span></button>`;

/* ---------- sponsors: the card data ---------- */
const ini = (name) => String(name || "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const cashOf = (l) => l.locked?.cash ?? (l.gives || []).filter((g) => g.category === "cash").reduce((s, g) => s + (Number(g.max) || 0), 0);
/* the most they give an event: their own cap if they set one, else everything added up */
export const upTo = (l) => {
  if (l.locked?.worth != null) return l.locked.worth;
  const cap = (l.requirements || []).find((r) => r.rule?.kind === "maxTotal")?.rule.value;
  const sum = (l.gives || []).reduce((s, g) => s + (Number(g.max) || Number(g.value) || 0), 0);
  return cap ? Math.min(cap, sum) : sum;
};
/* "Ride codes and a pick-up zone": the gives, in a short line */
export function whatLine(l) {
  const lc = (t) => (/^[A-Z](?![A-Z])/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);   // "Gift vouchers" → "gift vouchers", "ABA Pay" stays
  const w = (l.gives || []).filter((g) => g.category !== "cash").map((g) => g.label.replace(/^[\w]+ \/ [\w]+ /, "").replace(/ with .*$/, "").replace(/^Branded /, "").replace(/ for .*$/, ""));
  if (!w.length) return (l.gives || []).length ? "Cash" : l.title;
  const s = w.length === 1 ? w[0] : [w[0], ...w.slice(1, -1).map(lc)].join(", ") + " and " + lc(w[w.length - 1]);
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/* "For events of 500+ guests": what kind of event they back */
export function forLine(l) {
  const r = (l.requirements || []).map((x) => x.rule).filter(Boolean);
  const g = r.find((x) => x.kind === "minGuests"), c = r.find((x) => x.kind === "city"), n = (l.requirements || []).find((x) => x.rule?.kind === "need");
  if (g && g.value >= 300) return `For events of ${int(g.value)}+ guests`;
  if (n) return `For ${n.label.charAt(0).toLowerCase() + n.label.slice(1).replace(/ focus$/, "")} events`;
  if (c && c.value?.length === 1) return `For events in ${c.value[0]}`;
  if (g) return `For events of ${int(g.value)}+ guests`;
  return l.objective || "";
}
export const closesText = (l) => { const n = Number(l.closes); return Number.isFinite(n) ? (n <= 0 ? "closes today" : `${n} days left`) : ""; };
export function sponsorCard(l, href) {
  const o = l.org || {}, cash = cashOf(l);
  return {
    id: l.id, href, name: o.name, kind: o.kindLabel || "Sponsor", closes: closesText(l), closesN: Number(l.closes) || 999,
    what: whatLine(l), wants: forLine(l), worth: cash ? `Up to ${money(upTo(l))}` : "No cash", worthN: upTo(l), noCash: !cash,
    img: o.cover || "", logo: o.mark || ini(o.name), ink: o.color || "#0B6B43", gives: (l.gives || []).map((g) => g.category),
    text: [o.name, o.kindLabel, l.title, l.about, whatLine(l), forLine(l), ...(l.gives || []).map((g) => g.label)].join(" ").toLowerCase(),
  };
}
export const sponsorArticle = (s) => `<article class="lc"><a class="lc-a" href="${attr(s.href)}"><span class="lc-p${s.img ? " has" : ""}">${s.img ? `<img class="lc-i" src="${attr(s.img)}" alt="" onerror="this.parentNode.classList.add('np')"><span class="lc-l" aria-hidden="true" style="color: ${attr(s.ink)}">${esc(s.logo)}</span>` : ""}<span class="lc-g" aria-hidden="true" style="color: ${attr(s.ink)}">${esc(s.logo)}</span></span><span class="lc-t"><b class="lc-n">${esc(s.name)}</b><span class="lc-m">${esc(s.kind)} · ${esc(s.closes)}</span><span class="lc-x">${esc(s.what)}</span><span class="lc-m">${esc(s.wants)}</span><span class="lc-k"><b class="${s.noCash ? "no" : ""}">${esc(s.worth)}</b></span></span></a></article>`;

/* ---------- events: the card data ---------- */
const KIND = { Hackathon: 3, "Startup event": 3, "Workshop or bootcamp": 3, "Youth programme": 5, "Run or sports": 1, "Concert or music": 2, "Book or arts event": 2, Festival: 2, "Food fair": 4, "Community or volunteering": 5 };
export const kindOf = (e) => KIND[e.type] || 5;
export function eventCard(e, href) {
  const needs = (e.needs || []).filter((n) => n.on !== false).map((n) => n.label);
  const aud = (e.audience || "guests").toLowerCase();
  const who = /students|founders|runners|volunteers/.test(aud) ? aud : "guests";
  return {
    id: e.id, href, name: e.name, org: e.org?.name || "", date: e.start ? fmtShort(e.start, e.end) : "Dates not fixed", place: e.city || "",
    guests: e.guests ? `${int(e.guests)} ${who}` : "", guestsN: Number(e.guests) || 0, want: needs.length ? "Needs " + needs.slice(0, 2).join(", ").replace(/^./, (c) => c.toLowerCase()) : e.description || "",
    img: e.cover || "", start: e.start || "9999", month: e.start ? new Date(e.start).getMonth() : -1, kind: kindOf(e),
    text: [e.name, e.org?.name, e.city, e.type, e.description, ...needs].join(" ").toLowerCase(),
  };
}
export const eventArticle = (e) => `<article class="lc"><a class="lc-a" href="${attr(e.href)}"><span class="lc-p">${e.img ? `<img src="${attr(e.img)}" alt="" style="position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block">` : ""}</span><span class="lc-t"><b class="lc-n">${esc(e.name)}</b><span class="lc-m">${esc(e.date)}${e.place ? " · " + esc(e.place) : ""}</span><span class="lc-x">${esc(e.want)}</span><span class="lc-m">by ${esc(e.org)}</span><span class="lc-k"><b>${I.people("#0B7A4C")}${esc(e.guests)}</b></span></span></a></article>`;

/* the first time back after sign-up: everything opened, a line says so (the design's "back" line) */
export function takeBack() { try { const v = sessionStorage.getItem("rs.opened"); if (v) sessionStorage.removeItem("rs.opened"); return v === location.hash; } catch { return false; } }
export const backLine = (t) => `<p id="back-h" class="in" tabindex="-1" role="status" style="margin: 0; max-width: none; outline: 0; font-size: 16px; line-height: 24px; font-weight: 600; display: flex; gap: 12px; align-items: center">${I.ok()}<span>${esc(t)}</span></p>`;

/* nothing matches */
export const nothing = (what) => `<section aria-labelledby="none-h" style="padding: 24px 0; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 16px"><div style="display: flex; flex-direction: column; gap: 4px"><h2 id="none-h" style="margin: 0; font-size: 20px; line-height: 28px; font-weight: 600">Nothing matches that</h2><p style="margin: 0; font-size: 16px; line-height: 24px; color: #5E6B66">Try another word, or show every ${what}.</p></div><button class="b" type="button" data-vz-clear style="${btnStyle.ghost}">Show everything</button></section>`;

export const fmtLong = (e) => (e.start ? fmtRange(e.start, e.end, { year: false }) : "Dates not fixed yet");
export const away = (e) => { const d = daysUntil(e.start); return d == null ? "" : d <= 0 ? "today" : d === 1 ? "tomorrow" : `${d} days away`; };
export { BIG as bigBtn };
