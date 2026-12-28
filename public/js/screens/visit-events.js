/* #/find-events for someone not signed in (design: Visit-events). Open events, soonest first; 6 open cards, then a
   closed pile. Filters: kind of event, place, month, size; sort by soonest or most guests. */
import * as api from "../api/index.js";
import { attr } from "../lib/util.js";
import { handedQuery, visitTop, bindVisit, gatePile, eventCard, eventArticle, nothing, I } from "../ui/visit.js";

const K = [["All", "all"], ["Sports", "run"], ["Music and arts", "music"], ["Tech and startups", "tech"], ["Food", "food"], ["Community", "people"]];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
let S = { q: "", f: 0, pl: "", mo: -1, sz: 0, s: 0 };

export default async function visitEvents({ query, keep }) {
  if (!keep) S = { q: query.get("q") || handedQuery(), f: 0, pl: "", mo: -1, sz: 0, s: 0 };
  const all = (await api.listOpenEvents()).map((e) => eventCard(e, `#/event/${e.id}`));
  const places = [...new Set(all.map((e) => e.place).filter(Boolean))].sort();
  const months = [...new Set(all.map((e) => e.month).filter((m) => m >= 0))].sort((a, b) => a - b);
  return {
    title: "Find events", chrome: "bare",
    html: `<div class="vz">${visitTop("events", { q: S.q, seg: 1 })}<main class="vz-main" id="vz-list"></main></div>`,
    mount(root) {
      bindVisit(root, { role: "sponsor" });
      const host = root.querySelector("#vz-list");
      const paint = (focus) => {
        const low = S.q.trim().toLowerCase();
        const on = [S.f ? K[S.f][0] : "", S.pl, S.mo >= 0 ? MONTHS[S.mo] : "", S.sz === 1 ? "Under 500 guests" : S.sz === 2 ? "500+ guests" : ""].filter(Boolean);
        const shown = all.filter((e) => (!low || e.text.includes(low)) && (!S.f || e.kind === S.f) && (!S.pl || e.place === S.pl) && (S.mo < 0 || e.month === S.mo) && (!S.sz || (S.sz === 2 ? e.guestsN >= 500 : e.guestsN < 500)));
        shown.sort(S.s ? (a, b) => b.guestsN - a.guestsN : (a, b) => a.start.localeCompare(b.start));
        const cut = shown.length > 6, left = shown.length - 6;
        const tailT = `${left} more ${left === 1 ? "event" : "events"}${low ? (left === 1 ? " matches" : " match") + " your search" : on.length ? ` under “${on.join(", ")}”` : " in this list"}`;
        const sel = (id, label, opts, v, act) => `<select class="lp${act ? " on" : ""}" aria-label="${label}" id="${id}">${opts.map(([val, t]) => `<option value="${attr(val)}" ${String(val) === String(v) ? "selected" : ""}>${t}</option>`).join("")}</select>`;
        host.innerHTML = `
          <div class="lh"><div class="lt"><h1>Find events</h1></div><div class="lf"><div class="lq">${I.search(20, "#5E6B66")}<input id="q" type="search" aria-label="Search events" value="${attr(S.q)}" placeholder="Food, run, Siem Reap"></div>
            ${sel("pl", "Place", [["", "Any place"], ...places.map((p) => [p, p])], S.pl, !!S.pl)}${sel("mo", "Month", [[-1, "Any month"], ...months.map((m) => [m, MONTHS[m]])], S.mo, S.mo >= 0)}${sel("sz", "Size", [[0, "Any size"], [1, "Under 500 guests"], [2, "500+ guests"]], S.sz, !!S.sz)}<select class="lp" aria-label="Sort by" id="sort"><option value="0" ${S.s ? "" : "selected"}>Sort: soonest</option><option value="1" ${S.s ? "selected" : ""}>Sort: most guests</option></select></div></div>
          <div class="kr"><div class="kd" role="group" aria-label="What kind of event">${K.map(([t, ic], i) => `<button class="kb${i === S.f ? " on" : ""}" type="button" aria-pressed="${i === S.f}" data-k="${i}"><span class="ki ki-${ic}" aria-hidden="true"></span>${t}</button>`).join("")}</div><p class="kc" role="status">${shown.length} ${shown.length === 1 ? "event" : "events"}</p></div>
          ${shown.length ? `<div class="lg">${shown.slice(0, cut ? 6 : shown.length).map(eventArticle).join("")}</div>` : nothing("event")}
          ${cut ? gatePile({ tail: shown.slice(6, 9).map((e) => ({ img: e.img, when: e.date, name: e.name, kind: [e.place, e.guests].filter(Boolean).join(" · "), what: e.want })), more: shown.length > 9 ? shown.length - 9 : 0, title: tailT, text: "A free account opens the full list, what sponsors get back, and a fit check for your company.", role: "sponsor", events: true }) : ""}`;
        if (focus) { const q = host.querySelector("#q"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
      };
      paint();
      host.addEventListener("input", (e) => { if (e.target.id === "q") { S.q = e.target.value; paint(true); } });
      host.addEventListener("change", (e) => {
        const t = e.target;
        if (t.id === "pl") S.pl = t.value; if (t.id === "mo") S.mo = +t.value; if (t.id === "sz") S.sz = +t.value; if (t.id === "sort") S.s = +t.value;
        paint();
      });
      host.addEventListener("click", (e) => {
        const k = e.target.closest("[data-k]"); if (k) { S.f = +k.dataset.k; paint(); return; }
        if (e.target.closest("[data-vz-clear]")) { S = { q: "", f: 0, pl: "", mo: -1, sz: 0, s: S.s }; paint(); }
      });
    },
  };
}
