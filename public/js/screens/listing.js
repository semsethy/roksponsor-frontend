/* #/listing/:id?event=<id> for a signed-in organizer (design: Org-listing): one sponsor, whether your event qualifies
   rule by rule, what they give and want back, their questions, events they backed, how to reach them, and Ask. */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { evaluate } from "../lib/fit.js";
import { logoOf, picOf } from "../dc/data.js";

const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const KIND = { yes_no: "Yes or no", choice: "Pick one", number: "A number", text: "Short text", file: "A file" };

export default async function listing({ params, query, session, go }) {
  const [l, events, wallet] = await Promise.all([api.getListing(params.id), api.listMyEvents().catch(() => []), api.getWallet().catch(() => null)]);
  if (!l) { go("#/find"); return null; }
  const live = events.filter((e) => !e.past), ev = live.find((e) => e.id === query.get("event")) || live[0];
  const sp = l.org.short || l.org.name, e = ev ? evaluate(ev, l) : null, left = wallet ? Math.floor((wallet.fc || 0) / (wallet.perRequest || 10)) : 0;
  const cap = l.requirements.find((q) => q.rule?.kind === "maxTotal")?.rule.value, minG = l.requirements.find((q) => q.rule?.kind === "minGuests")?.rule.value;
  const cities = l.requirements.find((q) => q.rule?.kind === "city")?.rule.value || [];
  const C = l.org.contact || {}, tg = String(C.telegram || l.telegram || "").replace(/^@/, "");
  let kept = []; try { kept = JSON.parse(localStorage.getItem("rs-kept") || "[]"); } catch { kept = []; }
  const $L = { saved: kept.includes(l.org.name),
    qualT: ev ? `Does ${ev.name} qualify?` : "Add an event to see if it qualifies",
    qualD: e ? (e.misses.length ? `Meets ${e.meets} of ${e.total} rules` : `Yes, meets all ${e.total} rules`) : "",
    rules: (e?.rows || []).filter((x) => x.req?.type === "rule").map((x) => ({ t: x.req.label, e: (x.ok ? "· " : "· not met: ") + String(x.evidence || "").replace(/^“|”$/g, "") })),
    whyH: `Why ${l.org.short || l.org.name} fits:`, whyT: e?.needMatch ? `your event needs what they give${l.wants.some((w) => w.starred) ? ", and you can offer what they want most" : ""}.` : "check what they give against what your event needs.",
    gives: l.gives.map((g) => ({ t: g.label, d: [g.detail, g.maxQty ? `up to ${Number(g.maxQty).toLocaleString("en-US")} ${g.unit || ""}`.trim() : g.category === "cash" && g.max ? `Up to ${usd(g.max)}` : g.value ? `worth about ${usd(g.value)}` : ""].filter(Boolean).join(" · ") })),
    wants: [...l.wants].sort((a, b) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0)).map((w) => ({ t: w.label, star: !!w.starred })),
    asks: l.requirements.filter((q) => q.type !== "rule").map((q) => ({ t: q.label, k: KIND[q.type] || "Short text" })),
    past: (l.past || []).map((x) => ({ img: x.cover ? "/_blob/" + x.cover : "/_blob/" + logoOf(l.org), n: x.name || x.event, d: [x.guests ? `${Number(x.guests).toLocaleString("en-US")} guests` : "", x.what, x.report ? "report delivered" : ""].filter(Boolean).join(" · ") })),
    askHref: ev ? `@#/ask/${l.id}?event=${ev.id}.dc.html` : "@#/events/new.dc.html", tgHref: tg ? "https://t.me/" + tg : "#", mailHref: C.email ? "mailto:" + C.email : "#" };
  const $saveIt = (on) => { try { const k = new Set(JSON.parse(localStorage.getItem("rs-kept") || "[]")); on ? k.add(l.org.name) : k.delete(l.org.name); localStorage.setItem("rs-kept", JSON.stringify([...k])); } catch {} };
  const starN = l.wants.filter((w) => w.starred).length, cover = "/_blob/" + (l.org.cover || logoOf(l.org));
  return signedIn(session, "Org-listing", () => ({ $L, $saveIt,
    $texts: { "/_blob/f6b3955e5331d094dda64b96626cd7e8": "/_blob/" + logoOf(l.org), "/_blob/663f21da00027aec96d4a3b33a56f6dc": cover, "/_blob/6d1890c15b45faf486157125c294edf4": cover, "/_blob/cb6a95d1d967e1c497359388000dd2b0": cover, "/_blob/fff8c0510923f196bd8c4a3119335fe6": cover },
    $words: [["Grab Cambodia · ride codes, a pick-up zone and cash", `${l.org.name} · ${l.gives.map((g) => g.label.toLowerCase()).slice(0, 3).join(", ")}`], ["Grab Cambodia", l.org.name],
      ["Rides and delivery · Phnom Penh", [l.org.kindLabel, l.org.city].filter(Boolean).join(" · ")], ["Strong fit", e ? `${e.band} fit` : "Fit"], ["Meets all 5 rules", e ? (e.misses.length ? `Meets ${e.meets} of ${e.total} rules` : `Meets all ${e.total} rules`) : ""],
      ["Ride codes so your guests get there and home", l.title], ["Up to 1,000 ride codes and a branded pick-up zone, for events of 500+ people in Phnom Penh or Siem Reap. We back events where getting people home safely is part of the plan.", l.about || ""],
      ["For events of 500+ guests", minG ? `For events of ${Number(minG).toLocaleString("en-US")}+ guests` : "For events of any size"], ["In Phnom Penh or Siem Reap", cities.length ? `In ${cities.join(" or ")}` : "Anywhere in Cambodia"], ["Closes in 25 days", `Closes in ${l.closes} days`],
      ["Asking uses 1 of your 2 requests left.", `Asking uses 1 of your ${left} ${left === 1 ? "request" : "requests"} left.`], ["Gives up to $2,500 an event", cap ? `Gives up to ${usd(cap)} an event` : "Gives what's listed"], ["Up to $2,500", cap ? `Up to ${usd(cap)}` : "No set limit"],
      ["Ask Grab to sponsor", `Ask ${sp} to sponsor`], ["What Grab gives", `What ${sp} gives`], ["What Grab wants back", `What ${sp} wants back`], ["What Grab asks", `What ${sp} asks`], ["Talk to Grab", `Talk to ${sp}`],
      ["Why Grab fits:", `Why ${sp} fits:`], ["your proposal says 600 students need a ride home after midnight. Grab gives ride codes and a pick-up zone, and you can offer all 3 things they want most.", e?.needMatch ? `your event needs what ${sp} gives${starN ? `, and they list ${starN} things they want most` : ""}.` : `check what they give against what your event needs.`],
      ["Dara Kim", C.name || sp], ["Partnerships, reads every request", C.role || "Reads every request"], ["Message @darakim_grab", tg ? "Message @" + tg : "Telegram after you ask"], ["dara.kim@example.com", C.email || "Email after you ask"],
      ["Usually replies in 3 days. Talk first if you like; the request is what Grab decides on.", `Usually replies in ${l.org.replyDays || 4} days. Talk first if you like; the request is what ${sp} decides on.`], ["Sample", ""]] }),
    { title: l.org.name });
}
