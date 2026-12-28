/* #/ask/:listingId/review?event=<id> (design: Org-req-review-paid, and the free version when they invited you):
   your words (AI drafts them), the email the sponsor gets, the lines they see, their questions, and Send.
   With no requests left (and no invitation) Send goes to #/credits to buy one for this saved request. */
import { money as pkMoney } from "../lib/packages.js";
import * as api from "../api/index.js";
import * as ai from "../ai-client.js";
import { signedIn } from "../dc/app.js";
import { evaluate } from "../lib/fit.js";
import { logoOf, picOf, longDate } from "../dc/data.js";
import { toast } from "../ui/overlay.js";

const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const longDay = (t) => { const d = new Date(t); return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`; };
const list = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

export default async function review({ params, query, session, go }) {
  const eventId = query.get("event");
  const [listing, ev, draft, wallet, invites] = await Promise.all([api.getListing(params.listingId), api.getEvent(eventId), api.getRequestDraft(eventId, params.listingId), api.getWallet(), api.listMyInvites().catch(() => [])]);
  if (!listing || !ev) { go("#/find"); return null; }
  if (!draft?.tiers?.length) { go(`#/ask/${params.listingId}?event=${eventId}`); return null; }
  const sp = listing.org.short || listing.org.name, main = draft.tiers.find((t) => t.main) || draft.tiers[0];
  const total = main.items.reduce((t, i) => t + (+i.value || 0), 0), e = evaluate(ev, listing, { ...draft, items: main.items, returns: main.returns });
  const maxRule = listing.requirements.find((r) => r.rule?.kind === "maxTotal"), starred = listing.wants.filter((w) => w.starred), got = starred.filter((w) => main.returns.some((r) => r.wantId === w.id)).length;
  const free = invites.some((i) => i.eventId === ev.id && i.sponsorOrgId === listing.orgId), left = Math.floor((wallet?.fc || 0) / (wallet?.perRequest || 10));
  let notes = [];
  if (draft.note) notes = [draft.note];
  else { try { const { data } = await ai.draftNote({ eventId: ev.id, listingId: listing.id, items: main.items, returns: main.returns }); const t = data?.text || data?.note; if (t) notes = [t]; } catch { notes = []; } }
  const save = (patch) => api.saveRequestDraft(ev.id, listing.id, { ...draft, ...patch }).catch(() => {});
  const user = session.user, C = { name: user.name, email: user.email, tg: (typeof draft.telegram === "string" ? draft.telegram : "") || user.telegram?.username || "", phone: draft.phone || user.telegram?.phone || "" };
  const what = list(main.items.map((i) => i.label));
  const $R = { free, left, sp, paid: query.get("paid") === "1", notes, note: draft.note ?? notes[0] ?? "", answers: draft.answers || {}, tg: String(C.tg).replace(/^@/, ""),
    lines: main.items.map((i) => [i.label + (i.note ? ` (${i.note})` : ""), i.value ? usd(i.value) : ""]),
    packs: draft.tiers.length > 1 ? draft.tiers.map((t) => { const v = (t.items || []).reduce((a, i) => a + (+i.value || 0), 0); return { t: t.name, main: t === main, v: t.price && t.currency && t.currency !== "USD" ? pkMoney(t.price, t.currency) : v ? usd(v) : t.kind === "in_kind" ? "In kind" : "Price to agree" }; }) : [],
    last: ev.lastTime ? `${ev.lastTime} came last time.` : "", conf: `You have ${session.org?.confirmed || 0} confirmed ${session.org?.confirmed === 1 ? "sponsorship" : "sponsorships"}.`,
    qs: listing.requirements.filter((r) => r.type !== "rule").map((r) => ({ id: r.id, t: r.label, kind: r.type === "yes_no" ? "yesno" : r.type === "choice" ? "choice" : "text", opts: r.options || [] })),
    rules: [e.misses?.length ? `Meets ${e.meets} of their ${e.total} rules` : `Meets all ${e.total} of their rules`, !maxRule || total <= maxRule.rule.value ? "Within their limits" : `Over their ${usd(maxRule.rule.value)} limit`,
      starred.length ? (got === starred.length ? `Offers the ${starred.length} ${starred.length === 1 ? "thing" : "things"} they want most` : `Offers ${got} of the ${starred.length} things they want most`) : "Offers what they ask for"],
    usually: `They usually answer in ${listing.org.replyDays || 4} days.`, back: `Not opened by ${longDay(Date.now() + 14 * 864e5)}? You get your request back.`, pre: ev.description || "",
    askHref: `@#/ask/${listing.id}?event=${ev.id}.dc.html`, backHref: `@#/listing/${listing.id}?event=${ev.id}.dc.html`, evHref: `@#/events/${ev.id}/check.dc.html`, evHash: `#/events/${ev.id}/check`,
    mail: { who: C.name, ini: String(C.name || session.org?.name || "").split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase(), role: [user.role === "organizer" ? "Organizer" : "", session.org?.name].filter(Boolean).join(", "), first: String(C.name || "").split(" ")[0],
      img: "/_blob/" + (picOf(ev) || logoOf(session.org)), name: ev.name, when: longDate(ev), where: [ev.venue, ev.city].filter(Boolean).join(", "), ppl: ev.guests ? `${Number(ev.guests).toLocaleString("en-US")} ${(ev.audience || "guests").toLowerCase()}` : "",
      mon: ev.start ? MONTHS[new Date(ev.start).getMonth()].slice(0, 3).toUpperCase() : "", day: ev.start ? String(new Date(ev.start).getDate()) : "", line: (ev.description || "").split(/(?<=\.)\s/)[0], to: sp, date: "today",
      say: draft.note ?? notes[0] ?? "", total: usd(total), what, get: main.returns.map((r) => (r.qty > 1 ? `${r.qty} ${r.label.toLowerCase()}s` : r.label)), by: longDay(Date.now() + 14 * 864e5), subj: `${ev.name} asks for ${what}` } };
  const $send = async ({ note, answers, telegram }) => {
    if (!free && left < 1) { await save({ note, answers, telegram }); go(`#/credits?for=${listing.id}&event=${ev.id}`); return false; }
    try { await save({ note, answers, telegram: telegram ? "@" + String(telegram).replace(/^@/, "") : C.tg, phone: C.phone });
      const r = await api.sendRequest(ev.id, listing.id); toast(`Sent to ${listing.org.name}. You'll be told when they open it.`); go(`#/requests/${r.id}`); return true;
    } catch (ex) { toast(ex.userMessage || ex.message || "That didn't send. Try again."); return false; }
  };
  return signedIn(session, "Org-req-review-paid", () => ({ $R, $send, $save: save, $answer: (id, v) => save({ answers: { ...(draft.answers || {}), [id]: v } }), $tg: (v) => save({ telegram: "@" + v }),
    $texts: { "/_blob/f6b3955e5331d094dda64b96626cd7e8": "/_blob/" + logoOf(listing.org) },
    $words: [["Request to Grab Cambodia", `Request to ${listing.org.name}`], ["Grab Cambodia", listing.org.name], ["Grab's listing closes in 25 days.", `${sp}'s listing closes in ${listing.closes} days.`],
      ["Write a few words to Grab", `Write a few words to ${sp}`], ["why you ask Grab.", `why you ask ${sp}.`], ["Your words to Grab", `Your words to ${sp}`], ["Grab then reads one line about your event.", `${sp} then reads one line about your event.`],
      ["The email Grab gets", `The email ${sp} gets`], ["Sokha Chan via RokSponsor", `${C.name || session.org?.name} via RokSponsor`], ["Mekong Youth Hack 2027 asks for 600 ride codes and cash", `${ev.name} asks for ${what}`],
      ["Files Grab can open", `Files ${sp} can open`], ["Mekong-Youth-Hack-2027.pdf", ev.proposal?.name || "No proposal attached yet"], ["Your proposal, 2.4 MB", ev.proposal ? "Your proposal" : "Add one to your event"],
      ["sokha@mekongyouth.org", C.email || ""], ["+855 12 345 678", C.phone || ""], ["Mekong Youth Network", session.org?.name || ""], ["Sokha Chan", C.name || session.user?.name || ""], ["Send to Grab", free || left > 0 ? `Send to ${sp}` : `Buy 1 request, then send`]] }),
    { title: `Request to ${listing.org.name}` });
}
