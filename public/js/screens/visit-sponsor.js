/* #/listing/:id for someone not signed in (design: Visit-sponsor). What they give and want back show the first 2 of
   each; what they check, what they ask, the fit check and their past events are closed parts that open sign-up.
   Their Telegram and email show once signed in. After Google, the person comes back here with everything open. */
import * as api from "../api/index.js";
import { esc, attr, int } from "../lib/util.js";
import { giveDetail } from "../lib/format.js";
import { visitTop, bindVisit, gateStack, seeMore, sponsorCard, sponsorArticle, cashOf, upTo, closesText, I, btnStyle } from "../ui/visit.js";
import { money } from "../lib/util.js";

const GIVE_IC = { cash: I.cash, promo: I.ticket, services: I.pin(24), products: I.box };

export default async function visitSponsor({ params, go }) {
  const [listing, all] = await Promise.all([api.getListing(params.id).catch(() => null), api.listPublishedListings()]);
  if (!listing) { go("#/find"); return null; }
  const o = listing.org || {}, sp = o.short || o.name, cash = cashOf(listing), worth = upTo(listing);
  const req = listing.requirements || [], rules = req.filter((r) => r.type === "rule" && r.rule?.kind !== "wantsMost"), asks = req.filter((r) => r.type !== "rule");
  const city = rules.find((r) => r.rule.kind === "city"), guests = rules.find((r) => r.rule.kind === "minGuests");
  const gives = listing.gives || [], wants = [...(listing.wants || [])].sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0));
  const L = listing.locked || {};   // the live site sends only the open parts to visitors, with how many there are
  const hiddenG = Math.max(0, (L.gives ?? gives.length) - 2), hiddenW = Math.max(0, (L.wants ?? wants.length) - 2);
  const nRules = L.rules ?? rules.length, nAsks = L.asks ?? asks.length, nPast = L.past ?? (listing.past || []).length;
  const card = sponsorCard(listing, "");
  const more = all.filter((l) => l.id !== listing.id).map((l) => sponsorCard(l, `#/listing/${l.id}`)).sort((a, b) => a.closesN - b.closesN).slice(0, 3);
  const n = (x, one, many) => `${x} ${x === 1 ? one : many}`;
  const seeT = [hiddenG && `${n(hiddenG, "more", "more")} they give`, hiddenW && `${n(hiddenW, "more", "more")} they want back`].filter(Boolean).join(", ");
  const parts = [
    nRules && rules.length && { t: `What ${sp} checks`, n: Math.max(0, nRules - 1), d: rules[0].label },
    nAsks && asks.length && { t: `What ${sp} asks`, n: Math.max(0, nAsks - 1), d: asks[0].label },
    { t: `Does your event fit ${sp}?`, d: `${Math.max(3, Math.min(5, nRules))} quick questions, then you know` },
    nPast && (listing.past || []).length && { t: `Events ${sp} has backed`, n: Math.max(0, nPast - 1), img: listing.past[0].img, d: listing.past[0].name || listing.past[0].title || "" },
  ].filter(Boolean);

  return {
    title: o.name, chrome: "bare",
    html: `<div class="vz">${visitTop("find")}<main class="vz-main">
      <a href="#/find" class="bak" style="margin-top: -10px; margin-bottom: -10px">${I.back}Find sponsors</a>
      <div class="dh"><div class="dh-t">
        <div style="display: flex; flex-direction: column; gap: 8px"><h1>${esc(o.name)}</h1><p style="margin: 0; font-size: 16px; line-height: 24px; color: #5E6B66">${esc([o.kindLabel, o.city].filter(Boolean).join(" · "))}</p></div>
        <p style="margin: 0; font-size: 20px; line-height: 28px; font-weight: 500">${esc(listing.title)}</p>
        ${listing.about ? `<p style="margin: 0; font-size: 16px; line-height: 24px; color: #2E3A35">${esc(listing.about)}</p>` : ""}
        <ul class="dh-f">${guests ? `<li>${I.people()}<span>For events of ${int(guests.rule.value)}+ guests</span></li>` : ""}${city ? `<li>${I.pin()}<span>${esc(city.label)}</span></li>` : ""}<li>${I.clock}<span>${listing.closes > 0 ? `Closes in ${listing.closes} days` : "Closes today"}</span></li></ul>
        <p style="margin: 0; font-size: 14px; line-height: 20px; color: #5E6B66">Asking needs a free account.</p>
      </div>
      <span class="lc-p ${card.img ? "has" : ""} big">${card.img ? `<img class="lc-i" src="${attr(card.img)}" alt="" onerror="this.parentNode.classList.add('np')"><span class="lc-l" aria-hidden="true" style="color: ${attr(card.ink)}">${esc(card.logo)}</span>` : ""}<span class="lc-g" aria-hidden="true" style="color: ${attr(card.ink)}">${esc(card.logo)}</span></span></div>
      <div class="db"><div class="db-i"><span aria-hidden="true" style="width: 48px; height: 48px; border-radius: 12px; border: 1px solid #E5ECE8; box-sizing: border-box; background: #FFFFFF; flex: none; display: flex; align-items: center; justify-content: center; font: 600 16px/24px 'Gabarito','Kantumruy Pro',sans-serif; color: ${attr(card.ink)}">${esc(card.logo)}</span><span><b><span class="l1" style="font-size: inherit; line-height: inherit; color: inherit">${worth ? `Gives up to ${money(worth)} an event` : esc(card.what)}</span><span class="s1" style="font-size: inherit; line-height: inherit; color: inherit">${worth ? `Up to ${money(worth)}` : esc(card.what)}</span></b><span><span class="l1">${esc(o.name)} · ${esc(card.what.toLowerCase())}${cash ? " and cash" : ""}</span><span class="s1">an event</span></span></span></div>
        <div class="db-b"><button class="b b2" type="button" data-vz-gate data-vz-role="organizer" style="${btnStyle.ghost}">Check if my event fits</button><button class="b p" type="button" data-vz-gate data-vz-role="organizer" style="${btnStyle.green}">Ask ${esc(sp)} to sponsor</button></div></div>
      <section class="ds"><div class="ds-h"><h2 style="margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em">What ${esc(sp)} gives</h2></div><div class="ds-c"><ul class="dg big">${gives.slice(0, 2).map((g) => `<li>${GIVE_IC[g.category] || I.box}<span><b>${esc(g.label)}</b><span>${esc(giveDetail(g))}</span></span></li>`).join("")}</ul></div></section>
      <section class="ds"><div class="ds-h"><h2 style="margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em">What ${esc(sp)} wants back</h2>${wants.some((w) => w.starred) ? `<span style="display: flex; align-items: center; gap: 8px; font-size: 14px; line-height: 20px; color: #5E6B66">${I.star()}They want these most</span>` : ""}</div>
        <div class="ds-c"><ul class="dg">${wants.slice(0, 2).map((w) => `<li>${w.starred ? I.star(true) : I.dot}<span><b${w.starred ? "" : ' style="font-weight: 400"'}>${esc(w.label)}</b></span></li>`).join("")}</ul>${seeT ? seeMore(seeT, "organizer") : ""}</div></section>
      ${gateStack({ parts, title: `Read the rest about ${sp}`, text: `A free account opens these ${parts.length} parts. You stay on this page.`, role: "organizer" })}
      <section class="ds"><div class="ds-h"><h2 style="margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em">Talk to ${esc(sp)}</h2></div><div class="ds-c">
        ${o.contact?.name ? `<div style="display: flex; align-items: center; gap: 12px"><span aria-hidden="true" style="width: 48px; height: 48px; border-radius: 12px; border: 1px solid #E5ECE8; box-sizing: border-box; background: #FFFFFF; flex: none; display: flex; align-items: center; justify-content: center; font-weight: 600; color: ${attr(card.ink)}">${esc(card.logo)}</span><span style="display: flex; flex-direction: column"><b style="font-size: 16px; line-height: 24px">${esc(o.contact.name)}</b><span style="font-size: 14px; line-height: 20px; color: #5E6B66">${esc(o.contact.role || "Reads every request")}</span></span></div>` : ""}
        <span style="font-size: 14px; line-height: 20px; color: #5E6B66">Their Telegram and email show here once you’re signed in. It’s free, with Google.</span></div></section>
      ${more.length ? `<section class="dm"><div><h2 style="margin: 0; font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: -0.01em">More sponsors like ${esc(sp)}</h2><a href="#/find" style="display: inline-flex; align-items: center; gap: 8px; min-height: 44px; font-size: 16px; line-height: 24px; font-weight: 600; text-decoration: none">See all${I.arrow}</a></div><div class="lg">${more.map(sponsorArticle).join("")}</div></section>` : ""}
    </main></div>`,
    mount(root) { bindVisit(root, { role: "organizer" }); },
  };
}
