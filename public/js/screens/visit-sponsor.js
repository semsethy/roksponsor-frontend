/* #/listing/:id for someone not signed in (design: Visit-sponsor): the first things a sponsor gives and wants back
   are open; what they check, what they ask, the fit check and their past events wait behind a free Google sign-up.
   Their contacts show once signed in. */
import * as api from "../api/index.js";
import { boardScreen } from "../dc/runtime.js";
import { logoOf, wantLine, whatLine } from "../dc/data.js";
import { VISIT_LINKS, visitorGoogle } from "./visitor.js";

const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const daysLeft = (l) => l.publishedAt ? Math.max(0, Math.ceil((l.publishedAt + (l.closes || 30) * 864e5 - Date.now()) / 864e5)) : l.closes;
const topOf = (x) => (x.requirements || []).find((q) => q.rule?.kind === "maxTotal")?.rule.value || Math.max(0, ...(x.gives || []).filter((g) => g.category === "cash").map((g) => +g.max || 0)) || 0;
const pic = (o) => o?.cover ? (/^(data:|https?:|img\/)/.test(o.cover) ? o.cover : "/_blob/" + o.cover) : "/_blob/" + logoOf(o);

export default async function visitSponsor({ params, go }) {
  const [l, all] = await Promise.all([api.getListing(params.id).catch(() => null), api.listPublishedListings().catch(() => [])]);
  if (!l) { go("#/find"); return null; }
  const sp = l.org.short || l.org.name.split(" ")[0], rq = l.requirements || [];
  const rules = rq.filter((q) => q.type === "rule"), asks = rq.filter((q) => q.type !== "rule");
  const cap = topOf(l), minG = rules.find((q) => q.rule?.kind === "minGuests")?.rule.value;
  const cities = rules.find((q) => q.rule?.kind === "city")?.rule.value || [];
  const gives = l.gives.map((g) => ({ t: g.label, d: [g.detail, g.maxQty ? `up to ${Number(g.maxQty).toLocaleString("en-US")} ${g.unit || ""}`.trim() : g.category === "cash" && g.max ? `Up to ${usd(g.max)}` : g.value ? `worth about ${usd(g.value)}` : ""].filter(Boolean).join(" · ") }));
  const wants = [...l.wants].sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0)).map((w) => ({ t: w.label }));
  const moreG = Math.max(0, gives.length - 2), moreW = Math.max(0, wants.length - 2), past = l.past || [];
  const parts = [rules.length, asks.length, 1, past.length].filter(Boolean).length;
  const more = all.filter((x) => x.id !== l.id).slice(0, 3).map((x) => ({ href: `#/listing/${x.id}`, logo: "/_blob/" + logoOf(x.org), pic: pic(x.org), name: x.org.name,
    line: `${x.org.kindLabel || "Sponsor"} · ${daysLeft(x)} days left`, what: whatLine(x), wants: wantLine(x),
    worth: topOf(x) ? `Up to ${usd(topOf(x))}` : "No cash" }));
  const $V = { gives: gives.slice(0, 2), wants: wants.slice(0, 2),
    facts: [minG ? `For events of ${Number(minG).toLocaleString("en-US")}+ guests` : "For events of any size", cities.length ? `In ${cities.join(" or ")}` : "Anywhere in Cambodia", `Closes in ${daysLeft(l)} days`],
    hasRule: rules.length > 0, rule1: rules[0]?.label || "", ruleMore: rules.length > 1 ? `${rules.length - 1} more` : "",
    hasAsk: asks.length > 0, ask1: asks[0]?.label || "", askMore: asks.length > 1 ? `${asks.length - 1} more` : "",
    fitT: rules.length ? `${rules.length} quick ${rules.length === 1 ? "question" : "questions"}, then you know` : "A quick check, then you know",
    hasPast: past.length > 0, past1: past[0]?.name || past[0]?.event || "", pastImg: past[0]?.cover ? "/_blob/" + past[0].cover : "/_blob/" + logoOf(l.org), pastMore: past.length > 1 ? `${past.length - 1} more` : "",
    parts, more, hasMore: more.length > 0 };
  const C = l.org.contact || {};
  const moreT = [moreG ? `${moreG} more they give` : "", moreW ? `${moreW} more they want back` : ""].filter(Boolean).join(", ") || "Their rules and questions";
  return boardScreen("Visit-sponsor", { $V, $google: visitorGoogle,
    $texts: { ...VISIT_LINKS, "/_blob/f6b3955e5331d094dda64b96626cd7e8": "/_blob/" + logoOf(l.org), "/_blob/6d1890c15b45faf486157125c294edf4": pic(l.org) },
    $words: [["Grab Cambodia · ride codes, a pick-up zone and cash", `${l.org.name} · ${l.gives.map((g) => g.label.toLowerCase()).slice(0, 3).join(", ")}`], ["More sponsors like Grab", `More sponsors like ${sp}`],
      ["Read the rest about Grab", `Read the rest about ${sp}`], ["Ask Grab to sponsor", `Ask ${sp} to sponsor`], ["What Grab gives", `What ${sp} gives`], ["What Grab wants back", `What ${sp} wants back`],
      ["What Grab checks", `What ${sp} checks`], ["What Grab asks", `What ${sp} asks`], ["Does your event fit Grab?", `Does your event fit ${sp}?`], ["Events Grab has backed", `Events ${sp} has backed`], ["Talk to Grab", `Talk to ${sp}`],
      ["Grab Cambodia", l.org.name], ["Rides and delivery · Phnom Penh", [l.org.kindLabel, l.org.city].filter(Boolean).join(" · ")], ["Ride codes so your guests get there and home", l.title],
      ["Up to 1,000 ride codes and a branded pick-up zone, for events of 500+ people in Phnom Penh or Siem Reap. We back events where getting people home safely is part of the plan.", l.about || ""],
      ["Gives up to $2,500 an event", cap ? `Gives up to ${usd(cap)} an event` : "Gives what's listed"], ["Up to $2,500", cap ? `Up to ${usd(cap)}` : "No set limit"],
      ["1 more they give, 2 more they want back", moreT], ["Drawing of cars at a green pick-up zone at night", ""],
      ["Dara Kim", C.name || sp], ["Partnerships, reads every request", C.role || "Reads every request"],
      ...(l.demo ? [] : [["Sample data for a prototype. The brands named here are examples, not RokSponsor partners.", ""]])] },
    { title: l.org.name });
}
