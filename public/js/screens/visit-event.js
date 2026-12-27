/* #/event/:id for someone not signed in (design: Visit-event). The first 2 things they need are open; what sponsors
   get, the fit check and their past events are closed parts that open sign-up. Organizer contacts show once signed in. */
import * as api from "../api/index.js";
import { esc, attr, int } from "../lib/util.js";
import { visitTop, bindVisit, gateStack, seeMore, eventCard, eventArticle, fmtLong, away, I, btnStyle } from "../ui/visit.js";

export default async function visitEvent({ params, go }) {
  const [list, ev0] = await Promise.all([api.listOpenEvents(), api.getEvent(params.id).catch(() => null)]);
  const ev = ev0 || list.find((e) => e.id === params.id);
  if (!ev) { go("#/find-events"); return null; }
  const o = ev.org || {}, card = eventCard(ev, "");
  const needs = (ev.needs || []).filter((n) => n.on !== false), offers = ev.offers || [];
  const L = ev.locked || {};   // the live site sends only the open parts to visitors, with how many there are
  const hidden = Math.max(0, (L.needs ?? needs.length) - 2), nOffers = L.offers ?? offers.length;
  const aud = (ev.audience || "guests").toLowerCase();
  const past = list.filter((e) => e.orgId === ev.orgId && e.id !== ev.id);
  const more = list.filter((e) => e.id !== ev.id).map((e) => eventCard(e, `#/event/${e.id}`)).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 3);
  const parts = [
    offers.length && { t: "What sponsors get", n: Math.max(0, nOffers - 1), d: typeof offers[0] === "string" ? offers[0] : offers[0].label },
    { t: "Does this event fit you?", d: "4 quick questions, then you know" },
    past.length && { t: "Their other events", img: past[0].cover, d: past[0].name },
  ].filter(Boolean);
  const ini = String(o.name || "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

  return {
    title: ev.name, chrome: "bare",
    html: `<div class="vz">${visitTop("events", { seg: 1 })}<main class="vz-main">
      <a href="#/find-events" class="bak" style="margin-top: -10px; margin-bottom: -10px">${I.back}Find events</a>
      <div class="dh"><div class="dh-t">
        <div style="display: flex; flex-direction: column; gap: 8px"><h1>${esc(ev.name)}</h1><p style="margin: 0; font-size: 16px; line-height: 24px; color: #5E6B66">by ${esc(o.name)}${o.delivered ? ` · ${o.delivered} confirmed sponsorship${o.delivered === 1 ? "" : "s"}` : ""}</p></div>
        ${ev.description ? `<p style="margin: 0; font-size: 16px; line-height: 24px; color: #2E3A35">${esc(ev.description)}</p>` : ""}
        <ul class="dh-f"><li>${I.cal()}<span>${esc(fmtLong(ev))} ${away(ev) ? `<span>· ${esc(away(ev))}</span>` : ""}</span></li>${ev.venue || ev.city ? `<li>${I.pin()}<span>${esc([ev.venue, ev.city].filter(Boolean).join(", "))}</span></li>` : ""}${ev.guests ? `<li>${I.people()}<span>${int(ev.guests)} ${esc(aud)}${ev.age ? (ev.age === "All ages" ? ", all ages" : `, mostly ${esc(ev.age)}`) : ""} ${ev.guestsLast ? `<span>· ${int(ev.guestsLast)} last time</span>` : ""}</span></li>` : ""}</ul>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #5E6B66">Inviting needs a free account. They get your invitation and can send you a request.</p>
      </div>${card.img ? `<img src="${attr(card.img)}" alt="" style="width: 100%; aspect-ratio: 5/3; border-radius: 24px; object-fit: cover; display: block">` : ""}</div>
      <div class="db"><div class="db-i">${card.img ? `<img src="${attr(card.img)}" alt="" style="width: 48px; height: 48px; border-radius: 12px; object-fit: cover; flex: none; display: block">` : ""}<span><b><span class="l1" style="font-size: inherit; line-height: inherit; color: inherit">${esc(ev.name)}</span><span class="s1" style="font-size: inherit; line-height: inherit; color: inherit">${esc(card.guests)}</span></b><span><span class="l1">${esc([card.guests, card.want.replace(/^Needs/, "needs")].filter(Boolean).join(" · "))}</span><span class="s1">${esc(card.date)}</span></span></span></div>
        <div class="db-b"><button class="b b2" type="button" data-vz-gate data-vz-role="sponsor" style="${btnStyle.ghost}">Check if it fits me</button><button class="b p" type="button" data-vz-gate data-vz-role="sponsor" style="${btnStyle.green}">Invite them to ask you</button></div></div>
      <section class="ds"><div class="ds-h"><h2 style="margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em">What they need</h2></div><div class="ds-c"><ul class="dg big">${needs.slice(0, 2).map((n) => `<li>${I.need}<span><b>${esc(n.label)}</b></span></li>`).join("") || `<li><span>They haven't listed needs yet.</span></li>`}</ul>${hidden ? seeMore(`${hidden} more ${hidden === 1 ? "thing" : "things"} they need`, "sponsor") : ""}</div></section>
      ${gateStack({ parts, title: "Read the rest about this event", text: `A free account opens these ${parts.length} parts. You stay on this page.`, role: "sponsor" })}
      <section class="ds"><div class="ds-h"><h2 style="margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em">Organizer</h2></div><div class="ds-c">
        <div style="display: flex; align-items: center; gap: 12px"><span aria-hidden="true" style="width: 48px; height: 48px; border-radius: 12px; background: #E7F5EE; color: #0B6B43; flex: none; display: flex; align-items: center; justify-content: center; font-weight: 600">${esc(ini)}</span><span style="display: flex; flex-direction: column"><b style="font-size: 16px; line-height: 24px">${esc(o.name)}</b><span style="font-size: 14px; line-height: 20px; color: #5E6B66">${o.delivered ? `${o.delivered} confirmed sponsorship${o.delivered === 1 ? "" : "s"}` : "New on RokSponsor"}</span></span></div>
        <span style="font-size: 14px; line-height: 20px; color: #5E6B66">Their Telegram and email show here once you’re signed in. The proposal file shows once they send you a request.</span></div></section>
      ${more.length ? `<section class="dm"><div><h2 style="margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em">More events like this</h2><a href="#/find-events" style="display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 16px; line-height: 24px; font-weight: 600; text-decoration: none">See all${I.arrow}</a></div><div class="lg">${more.map(eventArticle).join("")}</div></section>` : ""}
    </main></div>`,
    mount(root) { bindVisit(root, { role: "sponsor" }); },
  };
}
