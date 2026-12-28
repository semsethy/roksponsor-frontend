/* #/event/:id for a signed-in sponsor (design: Sp-event): one event against your listing, rule by rule, what they
   need and offer (yours marked), their past events, the organizer, and Invite (free), which you can take back. */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { evaluate } from "../lib/fit.js";
import { logoOf, picOf, range, days } from "../dc/data.js";

export default async function event({ params, session, go }) {
  const [ev, listing, invites] = await Promise.all([api.getEvent(params.id), api.getMyListing().catch(() => null), api.listMyInvites().catch(() => [])]);
  if (!ev) { go("#/find-events"); return null; }
  const e = listing ? evaluate(ev, listing) : null, O = ev.org || {}, C = O.contact || {}, me = listing?.org?.short || session.org?.name || "you";
  const gives = (listing?.gives || []).map((g) => g.match).filter(Boolean).join("|"), wants = (listing?.wants || []).map((w) => w.match).filter(Boolean).join("|");
  const hit = (re, t) => { try { return !!re && new RegExp(re, "i").test(t); } catch { return false; } };
  const tg = String(C.telegram || ev.telegram || "").replace(/^@/, ""), invited = invites.some((i) => i.eventId === ev.id);
  const $E = { invited, rulesN: e ? `Meets ${e.meets} of ${e.total}` : "",
    rules: (e?.rows || []).filter((x) => x.req?.type === "rule").map((x) => ({ t: x.req.label, e: (x.ok ? "" : "not met: ") + String(x.evidence || "").replace(/^“|”$/g, "") })),
    needs: (ev.needs || []).map((n) => ({ t: n.label, star: hit(gives, n.label) })).sort((a, b) => b.star - a.star),
    offers: (ev.offers || []).map((o) => ({ t: typeof o === "string" ? o : o.label, star: hit(wants, typeof o === "string" ? o : o.label) })).sort((a, b) => b.star - a.star),
    past: (ev.pastEvents || []).map((p) => ({ img: "/_blob/" + (p.cover || picOf(ev) || logoOf(O)), n: p.name, d: [p.guests ? `${p.guests} guests` : "", p.sponsors ? `${p.sponsors} sponsors` : ""].filter(Boolean).join(" · ") })),
    tgHref: tg ? "https://t.me/" + tg : "#", mailHref: C.email ? "mailto:" + C.email : "#" };
  const $invite = async () => { try { await api.inviteOrganizer(ev.id); return true; } catch (x) { (await import("../ui/overlay.js")).toast(x.userMessage || x.message); return false; } };
  const n = days(ev.start);
  const $uninvite = () => api.uninviteOrganizer(ev.id).catch(() => {});
  return signedIn(session, "Sp-event", () => ({ $E, $invite, $uninvite,
    $texts: { "/_blob/42d32602b9e8d95f2d97cdf3d373ce77": "/_blob/" + (picOf(ev) || logoOf(O)) },
    $words: [["Startup Weekend Phnom Penh 2027", ev.name], ["by Startup Cambodia Club · 4 confirmed sponsorships", `by ${O.name || "the organizer"} · ${O.confirmed || 0} confirmed sponsorships`], ["Startup Cambodia Club", O.name || "the organizer"],
      ["Good fit", e ? `${e.band} fit` : "Fit"], ["Meets 4 of your 5 rules · not asked you yet", e ? `Meets ${e.meets} of your ${e.total} rules · ${invited ? "you invited them" : "not asked you yet"}` : "Publish your listing to see the fit"],
      ["Two days where 300 founders build and pitch a startup from scratch. Pitches run until 11 pm on Sunday, so many guests need a safe ride home.", ev.description || ""],
      ["Sat–Sun 6–7 Mar", range(ev)], ["· 76 days away", n >= 0 ? `· ${n} days away` : "· done"], ["Riverside Hub, Phnom Penh", [ev.venue, ev.city].filter(Boolean).join(", ")],
      ["300 founders, mostly 20–30", [ev.guests ? `${Number(ev.guests).toLocaleString("en-US")} ${(ev.audience || "guests").toLowerCase()}` : "", ev.age ? `mostly ${ev.age}` : ""].filter(Boolean).join(", ")], ["· 260 last time", ev.lastTime ? `· ${ev.lastTime} last time` : ""],
      ["300 founders · needs rides home and cash prizes", `${ev.guests ? Number(ev.guests).toLocaleString("en-US") + " guests" : ""} · needs ${(ev.needs || []).map((x) => x.label.toLowerCase()).slice(0, 2).join(" and ")}`], ["300 founders", ev.guests ? `${Number(ev.guests).toLocaleString("en-US")} guests` : ""], ["6–7 Mar", range(ev)],
      ["Invite them to ask Grab", `Invite them to ask ${me}`], ["If Startup Cambodia Club asks you, it shows in Requests.", `If ${O.name || "they"} ask you, it shows in Requests.`],
      ["Why it fits Grab:", `Why it fits ${me}:`], ["the late finish means guests need rides home, and the organizer already offers a pick-up spot and announcement posts. It's below your 500-guest rule, so a smaller package may suit.", e ? (e.needMatch ? "they need what you give." : "check what they need against what you give.") + (e.misses.length ? ` It misses ${e.misses.length} of your rules, so a smaller package may suit.` : "") : ""],
      ["SC", String(O.name || "").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()], ["4 confirmed sponsorships", `${O.confirmed || 0} confirmed sponsorships`],
      ["Message @startupcambodia", tg ? "Message @" + tg : "Telegram after they ask"], ["team@startupcambodia.example", C.email || "Email after they ask"]] }),
    { title: ev.name });
}
