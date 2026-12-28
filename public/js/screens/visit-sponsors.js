/* #/find for someone not signed in (design: Visit-sponsors). Every published sponsor, closing soonest first. The first
   6 cards are open; the next ones lie in a closed pile with "Continue with Google". Search, sort and "what they give"
   filter work for everyone. */
import * as api from "../api/index.js";
import { attr } from "../lib/util.js";
import { handedQuery, visitTop, bindVisit, gatePile, sponsorCard, sponsorArticle, nothing, I } from "../ui/visit.js";

const K = [["All", "all", () => true], ["Cash", "cash", (s) => s.gives.includes("cash")], ["Products", "box", (s) => s.gives.includes("products")], ["Promo codes", "ticket", (s) => s.gives.includes("promo")], ["Services", "hand", (s) => s.gives.includes("services")]];
let S = { q: "", f: 0, s: 0 };

export default async function visitSponsors({ query, keep }) {
  if (!keep) S = { q: query.get("q") || handedQuery(), f: 0, s: 0 };
  const all = (await api.listPublishedListings()).map((l) => sponsorCard(l, `#/listing/${l.id}`));
  return {
    title: "Find sponsors", chrome: "bare",
    html: `<div class="vz">${visitTop("find", { q: S.q })}<main class="vz-main" id="vz-list"></main></div>`,
    mount(root) {
      bindVisit(root, { role: "organizer" });
      const host = root.querySelector("#vz-list");
      const paint = (focus) => {
        const low = S.q.trim().toLowerCase();
        const shown = all.filter((s) => (!low || (s.text + " " + K.slice(1).filter((k) => k[2](s)).map((k) => k[0]).join(" ").toLowerCase()).includes(low)) && K[S.f][2](s));
        shown.sort(S.s ? (a, b) => b.worthN - a.worthN : (a, b) => a.closesN - b.closesN);
        const cut = shown.length > 6, left = shown.length - 6;
        const tailT = `${left} more ${left === 1 ? "sponsor" : "sponsors"}${low ? (left === 1 ? " matches" : " match") + " your search" : S.f ? ` under “${K[S.f][0]}”` : " in this list"}`;
        host.innerHTML = `
          <div class="lh"><div class="lt"><h1>Find sponsors</h1></div><div class="lf"><div class="lq">${I.search(20, "#5E6B66")}<input id="q" type="search" aria-label="Search sponsors" value="${attr(S.q)}" placeholder="Coffee, cash, books"></div><select class="lp" aria-label="Sort by" id="sort"><option value="0" ${S.s ? "" : "selected"}>Sort: closing soonest</option><option value="1" ${S.s ? "selected" : ""}>Sort: gives the most</option></select></div></div>
          <div class="kr"><div class="kd" role="group" aria-label="What they give">${K.map(([t, ic], i) => `<button class="kb${i === S.f ? " on" : ""}" type="button" aria-pressed="${i === S.f}" data-k="${i}"><span class="ki ki-${ic}" aria-hidden="true"></span>${t}</button>`).join("")}</div><p class="kc" role="status">${shown.length} ${shown.length === 1 ? "sponsor" : "sponsors"}</p></div>
          ${shown.length ? `<div class="lg">${shown.slice(0, cut ? 6 : shown.length).map(sponsorArticle).join("")}</div>` : nothing("sponsor")}
          ${cut ? gatePile({ tail: shown.slice(6, 9).map((s) => ({ img: s.img, when: s.closes, name: s.name, kind: s.kind, what: s.what, logo: s.logo, ink: s.ink })), more: shown.length > 9 ? shown.length - 9 : 0, title: tailT, text: "A free account opens the full list, every rule a sponsor checks, and a fit check for your event.", role: "organizer" }) : ""}
          <p style="font-size: 14px; line-height: 20px; color: #5E6B66; margin: 0">Sponsors marked as demo data are examples, not RokSponsor partners.</p>`;
        if (focus) { const q = host.querySelector("#q"); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
      };
      paint();
      host.addEventListener("input", (e) => { if (e.target.id === "q") { S.q = e.target.value; paint(true); } });
      host.addEventListener("change", (e) => { if (e.target.id === "sort") { S.s = +e.target.value; paint(); } });
      host.addEventListener("click", (e) => {
        const k = e.target.closest("[data-k]"); if (k) { S.f = +k.dataset.k; paint(); return; }
        if (e.target.closest("[data-vz-clear]")) { S = { q: "", f: 0, s: S.s }; paint(); }
      });
    },
  };
}
