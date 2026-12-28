/* #/event/:id for someone not signed in (design: Visit-event): the first things an event needs are open; what sponsors
   get back, the fit check and the organizer's past events wait behind a free Google sign-up. Contacts show once signed in. */
import * as api from "../api/index.js";
import { boardScreen } from "../dc/runtime.js";
import { logoOf, picOf, range } from "../dc/data.js";
import { VISIT_LINKS, visitorGoogle } from "./visitor.js";

const n = (x) => Number(x).toLocaleString("en-US");
const low1 = (t) => String(t || "").replace(/^./, (c) => c.toLowerCase());

export default async function visitEvent({ params, go }) {
  const [e, open] = await Promise.all([api.getEvent(params.id).catch(() => null), api.listOpenEvents().catch(() => [])]);
  if (!e) { go("#/find-events"); return null; }
  const img = "/_blob/" + (picOf(e) || logoOf(e.org)), org = e.org || {};
  const away = e.start ? Math.round((new Date(e.start) - Date.now()) / 864e5) : null;
  const needs = (e.needs || []).filter((x) => x.on !== false).map((x) => x.label), offers = e.offers || [];
  const past = open.filter((x) => x.orgId === e.orgId && x.id !== e.id && x.past);
  const more = open.filter((x) => x.id !== e.id && !x.past).slice(0, 3).map((x) => ({ href: `#/event/${x.id}`, img: "/_blob/" + (picOf(x) || logoOf(x.org)), name: x.name,
    line: [x.start ? range(x) : "Dates not fixed", x.city].filter(Boolean).join(" · "), need: (x.needs || []).length ? "Needs " + x.needs.map((y) => low1(y.label)).slice(0, 2).join(", ") : "", by: "by " + (x.org?.name || ""), guests: x.guests ? n(x.guests) + " guests" : "" }));
  const done = org.delivered || 0;
  const $V = { needs: needs.slice(0, 2), when: e.start ? range(e) : "Dates not fixed yet", away: away != null && away >= 0 ? `· ${away} ${away === 1 ? "day" : "days"} away` : "",
    where: [e.venue, e.city].filter(Boolean).join(", ") || "Place not set", who: [e.guests ? `${n(e.guests)} ${low1(e.audience || "guests")}` : "Guests not set", e.age ? `mostly ${e.age}` : ""].filter(Boolean).join(", "),
    last: e.guestsLast ? `· ${n(e.guestsLast)} last time` : "",
    hasGet: offers.length > 0, get1: offers[0] || "", getMore: offers.length > 1 ? `${offers.length - 1} more` : "",
    fitT: "A few quick questions, then you know", hasPast: past.length > 0, past1: past[0]?.name || "", pastImg: past[0] ? "/_blob/" + (picOf(past[0]) || logoOf(org)) : img,
    parts: [offers.length, 1, past.length].filter(Boolean).length, more, hasMore: more.length > 0,
    ini: String(org.name || "?").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase() };
  const moreN = Math.max(0, needs.length - 2), sum = `${e.guests ? n(e.guests) + " " + low1(e.audience || "guests") : "An event"}${needs.length ? " · needs " + needs.slice(0, 2).map(low1).join(" and ") : ""}`;
  return boardScreen("Visit-event", { $V, $google: visitorGoogle,
    $texts: { ...VISIT_LINKS, "/_blob/42d32602b9e8d95f2d97cdf3d373ce77": img },
    $words: [["Startup Weekend Phnom Penh 2027", e.name], ["by Startup Cambodia Club · 4 confirmed sponsorships", `by ${org.name || "an organizer"}${done ? ` · ${done} confirmed ${done === 1 ? "sponsorship" : "sponsorships"}` : ""}`],
      ["Two days where 300 founders build and pitch a startup from scratch. Pitches run until 11 pm on Sunday, so many guests need a safe ride home.", e.description || ""],
      ["300 founders · needs rides home and cash prizes", sum], ["300 founders", e.guests ? `${n(e.guests)} ${low1(e.audience || "guests")}` : ""], ["6–7 Mar", e.start ? range(e) : ""],
      ["2 more things they need", moreN ? `${moreN} more ${moreN === 1 ? "thing" : "things"} they need` : "What sponsors get back"], ["Pitch night stage with an audience of founders", ""],
      ["Startup Cambodia Club", org.name || ""], ["4 confirmed sponsorships", done ? `${done} confirmed ${done === 1 ? "sponsorship" : "sponsorships"}` : "New on RokSponsor"],
      ...(e.demo ? [] : [["Sample data for a prototype. The brands named here are examples, not RokSponsor partners.", ""]])] },
    { title: e.name });
}
