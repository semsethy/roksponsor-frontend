/* #/ask/:listingId?event=<id> (design: Org-req-ask): what you ask this sponsor for, what you give back, and their
   own questions. Starts from AI's suggested package (or your saved draft); every change is saved as a draft.
   "Next: write to <sponsor>" goes to #/ask/:listingId/review. */
import * as api from "../api/index.js";
import * as ai from "../ai-client.js";
import { signedIn } from "../dc/app.js";
import { evaluate } from "../lib/fit.js";
import { logoOf, picOf, range } from "../dc/data.js";

const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");

export default async function ask(ctx) {
  const { params, query, session, go } = ctx, eventId = query.get("event");
  const [listing, events] = await Promise.all([api.getListing(params.listingId), api.listMyEvents().catch(() => [])]);
  if (!listing) { go("#/find"); return null; }
  const ev = eventId ? await api.getEvent(eventId) : events.find((e) => !e.past);
  if (!ev) { go(`#/events/new`); return null; }
  const existing = await api.findRequestFor(ev.id, listing.id);
  if (existing) { go(`#/requests/${existing.id}`); return null; }
  const sp = listing.org.short || listing.org.name;
  let draft = await api.getRequestDraft(ev.id, listing.id).catch(() => null);
  let reason = "";
  if (!draft?.tiers?.length) {
    try { const { data } = await ai.suggestTiers(ev.id, listing.id); draft = { tiers: data.tiers, answers: {} }; reason = data.reason || ""; } catch { draft = { tiers: [], answers: {} }; }
  }
  const main = (draft.tiers || []).find((t) => t.main) || draft.tiers?.[0] || { items: [], returns: [] };
  const giveCard = (g, it) => ({ id: g.id, giveId: g.id, t: g.label, unit: g.unit, unitValue: g.unitValue || 0, cash: g.category === "cash", value: g.value || 0,
    d: [g.detail, g.maxQty ? `${sp} gives up to ${Number(g.maxQty).toLocaleString("en-US")} ${g.unit || ""}`.trim() : g.max && g.category === "cash" ? `${sp} gives up to ${usd(g.max)}` : g.value ? `Worth about ${usd(g.value)}` : ""].filter(Boolean).join(" · "),
    num: it ? String(g.category === "cash" ? it.value || "" : it.qty || "") : "", note: it?.note || "", sug: !!it?.suggested || !draft.savedAt });
  const items = (main.items || []).filter((i) => i.giveId).map((i) => { const g = listing.gives.find((x) => x.id === i.giveId); return g ? giveCard(g, i) : null; }).filter(Boolean);
  const own = (main.items || []).filter((i) => !i.giveId).map((i, n) => ({ id: "own" + n, t: i.label }));
  const others = listing.gives.filter((g) => !items.some((x) => x.giveId === g.id)).map((g) => giveCard(g, null));
  const wants = [...listing.wants.map((w) => ({ id: w.id, wantId: w.id, name: w.label, want: !!w.starred, count: !!w.qty, on: (main.returns || []).some((r) => r.wantId === w.id) })),
    ...(main.returns || []).filter((r) => !r.wantId && !r.own).map((r, n) => ({ id: "ev" + n, wantId: null, name: r.label, want: false, on: true }))];
  const ownGives = (main.returns || []).filter((r) => !r.wantId && r.own).map((r, n) => ({ id: "og" + n, t: r.label }));
  const posts = (main.returns || []).find((r) => listing.wants.find((w) => w.id === r.wantId)?.qty)?.qty || 2;
  const dyn = listing.requirements.filter((r) => r.type !== "rule");
  const kind = (r) => (r.type === "yes_no" ? "yesno" : r.type === "choice" ? "choice" : r.type === "number" ? "number" : "text");
  const e = evaluate(ev, listing), okRules = (e.rows || []).filter((x) => x.ok && x.req?.type === "rule" && x.evidence).map((x) => [x.req.label, String(x.evidence)]);
  const starN = listing.wants.filter((w) => w.starred).length, minStar = listing.requirements.find((r) => r.rule?.kind === "wantsMost")?.rule.value || 0;
  const back = `@#/listing/${listing.id}?event=${ev.id}.dc.html`;
  const $A = { sp, items, others, own, wants, ownGives, posts, answers: draft.answers || {}, starN, minStar: Math.min(minStar, starN) || (starN ? Math.min(2, starN) : 0),
    qs: dyn.map((r) => ({ id: r.id, t: r.label, kind: kind(r), opts: r.options || [], why: r.why || "" })), qTotal: dyn.length, answered: okRules,
    nextHref: `@#/ask/${listing.id}/review?event=${ev.id}.dc.html`, backHref: back, evHref: `@#/events/${ev.id}/check.dc.html` };
  const $save = (d) => api.saveRequestDraft(ev.id, listing.id, { ...draft, ...d }).catch(() => {});
  if (!draft.savedAt) await $save({ tiers: draft.tiers, answers: draft.answers });
  return signedIn(session, "Org-req-ask", () => ({ $A, $save,
    $texts: { "/_blob/4daa0c1e0a3805f8974569c7625ddcdb": "/_blob/" + (picOf(ev) || logoOf(session.org)), "/_blob/f6b3955e5331d094dda64b96626cd7e8": "/_blob/" + logoOf(listing.org) },
    $words: [["Request to Grab Cambodia", `Request to ${listing.org.name}`], ["Grab Cambodia", listing.org.name], ["Mekong Youth Hack 2027", ev.name],
      ["· Grab's listing closes in 25 days", `· ${sp}'s listing closes in ${listing.closes} days`],
      ["Your proposal says 600 students need rides home after midnight (p.4), and Grab gives ride codes, a pick-up zone and cash. It also offers all 3 things Grab wants most. Change anything you like.", reason || `AI picked what ${sp} gives that your event needs. Change anything you like.`],
      ["13–14 Feb · Phnom Penh · 600 students", [range(ev), ev.city, ev.guests ? `${Number(ev.guests).toLocaleString("en-US")} ${(ev.audience || "guests").toLowerCase()}` : ""].filter(Boolean).join(" · ")],
      ["What you ask Grab for", `What you ask ${sp} for`], ["What Grab gets in return", `What ${sp} gets in return`], ["Grab also asks", `${sp} also asks`], ["Next: write to Grab", `Next: write to ${sp}`],
      ["Things Grab wants most are marked.", `Things ${sp} wants most are marked.`], ["This is what Grab gives.", `This is what ${sp} gives.`], ["and Grab decides.", `and ${sp} decides.`], ["Grab wants this", `${sp} wants this`], ["Grab gets", `${sp} gets`], ["Not on Grab’s list", `Not on ${sp}’s list`]] }),
    { title: `Request to ${listing.org.name}` });
}
