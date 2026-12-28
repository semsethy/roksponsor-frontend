/* #/find-events for someone not signed in (design: Visit-events): open events, soonest first; 6 open cards, then a
   closed pile behind a free Google sign-up. Filters: kind of event, place, month, size. */
import * as api from "../api/index.js";
import { boardScreen } from "../dc/runtime.js";
import { logoOf, picOf, range } from "../dc/data.js";
import { VISIT_LINKS, visitorGoogle } from "./visitor.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const kindOf = (e) => { const t = `${e.type} ${e.name}`.toLowerCase();
  return /run|race|sport|futsal|football|cycl|swim|marathon/.test(t) ? 1 : /music|concert|art|theatre|film|poetry|jazz|sound/.test(t) ? 2 : /tech|startup|hack|coding|digital|robot/.test(t) ? 3 : /food|coffee|market|fair/.test(t) ? 4 : 5; };
const low1 = (t) => String(t || "").replace(/^./, (c) => c.toLowerCase());

export default async function visitEvents({ query }) {
  const open = (await api.listOpenEvents().catch(() => [])).sort((a, b) => String(a.start || "9").localeCompare(String(b.start || "9")));
  const $events = open.map((e) => [e.name, e.org?.name || "", e.start ? range(e) : "Dates not fixed",
    `${e.city || "Cambodia"} · ${e.guests ? Number(e.guests).toLocaleString("en-US") + " guests" : "guests not set"}`, (e.needs || []).map((n) => low1(n.label)).slice(0, 2).join(", ") || "sponsors",
    "", "", "", picOf(e) || logoOf(e.org)]);
  return boardScreen("Visit-events", {
    $events, $KIND: Object.fromEntries(open.map((e) => [e.name, kindOf(e)])),
    $places: ["", ...new Set(open.map((e) => e.city).filter(Boolean))], $months: ["", ...MONTHS.filter((m, i) => open.some((e) => e.start && new Date(e.start).getMonth() === i))],
    $hrefs: Object.fromEntries(open.map((e) => [e.name, `#/event/${e.id}`])),
    empty: !open.length, search: query.get("q") || "", $google: visitorGoogle, $texts: VISIT_LINKS,
    ...(open.some((e) => e.demo) ? {} : { $words: [["Sample data for a prototype. The brands named here are examples, not RokSponsor partners.", ""]] }),
  }, { title: "Find events" });
}
