/* js/dc/data.js: the app's real data, shaped the way the design boards' own logic expects it (their sample lists:
   positional rows like ['grab', 'Grab Cambodia', logo, …]). Each board's adapter returns the props the board reads:
   $EV, $R, $F … in place of its samples, and $x for text the design had written in. Links are "@#/route.dc.html"
   (the runtime turns them back into app addresses) and pictures are app paths passed through the design's "/_blob/". */
import { money as pkMoney } from "../lib/packages.js";
import * as api from "../api/index.js";
import { evaluate } from "../lib/fit.js";
import BLOBS from "./blobs.js";

/* ---------- small helpers ---------- */
export const usd = (n) => "$" + Math.round(Number(n) || 0).toLocaleString("en-US");
export const at = (h) => "@" + h + ".dc.html";                       // an app address, inside a board
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dm = (d) => { const x = new Date(d); return isNaN(x) ? "" : `${x.getDate()} ${MON[x.getMonth()]}`; };
export const days = (a, b = Date.now()) => Math.round((new Date(a) - new Date(b)) / 864e5);
export const ago = (t) => { const d = -days(t); return d <= 0 ? "Today" : d === 1 ? "Yesterday" : d < 7 ? `${d} days ago` : dm(t); };
export const range = (e) => { if (!e?.start) return "Dates not fixed yet"; const s = new Date(e.start), f = new Date(e.end || e.start); return e.end && e.end !== e.start ? (s.getMonth() === f.getMonth() ? `${s.getDate()}–${f.getDate()} ${MON[s.getMonth()]}` : `${dm(s)} – ${dm(f)}`) : dm(s); };
export const inDays = (e) => { const n = days(e.start); return n > 1 ? `in ${n} days` : n === 1 ? "tomorrow" : n === 0 ? "today" : "done"; };
export const first = (name) => String(name || "").split(" ")[0];
const ini = (name) => String(name || "").split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

/* a logo for an organization: the design's picture for its demo brands, else initials in the brand colour */
const BRAND = { "Grab Cambodia": "f6b3955e5331d094dda64b96626cd7e8", "Smart Axiata": "a943e1d166a80794c8e8fffe69e19b60", "ABA Bank": "f9048a79247893cd1a696b7446b1949c", "Brown Coffee": "50098dbbbf2390accac635026b0377e2", "Lucky Market": "5cc854426afa6fed3d582cf288b7d9b1", "Lucky Supermarket": "5cc854426afa6fed3d582cf288b7d9b1", "Monument Books": "a4aa0d9d80336b289aacecfceae304a0" };
export function logoOf(org) {
  if (!org) return "";
  if (org.logo) return org.logo;
  const b = BRAND[org.name]; if (b && BLOBS[b]) return b;           // the board adds "/_blob/" in front
  const c = org.color || "#0B6B43", t = esc(org.mark || ini(org.name));
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="#FFFFFF"/><text x="48" y="58" text-anchor="middle" font-family="Gabarito, Kantumruy Pro, sans-serif" font-size="${t.length > 2 ? 26 : 32}" font-weight="600" fill="${c}">${t}</text></svg>`);
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
export const picOf = (x) => x?.cover || "";

/* ---------- everything a signed-in page needs, loaded once per screen ---------- */
export async function load(session) {
  const sponsor = session.user.role === "sponsor";
  const [requests, notes, wallet, billing, budget, events, drafts, invites] = await Promise.all([
    api.listMyRequests().catch(() => []), api.listNotifications().catch(() => []),
    sponsor ? null : api.getWallet().catch(() => null), sponsor ? api.getBilling().catch(() => null) : null, sponsor ? api.getBudget().catch(() => null) : null,
    sponsor ? [] : api.listMyEvents().catch(() => []), sponsor ? [] : api.listMyDrafts().catch(() => []), api.listMyInvites().catch(() => []),
  ]);
  return { session, sponsor, requests, notes, wallet, billing, budget, events, drafts, invites, org: session.org, user: session.user };
}
export const isTurn = (d, r) => d.sponsor ? r.status === "sent" || r.status === "opened" : r.status === "talking" || r.noReply || (r.status === "agreed" && reportDue(r));
export const reportDue = (r) => r.status === "agreed" && !r.report && r.event?.start && new Date(r.event.end || r.event.start) <= new Date();

/* ---------- the top bar and side menu (TopBar), on every signed-in board ---------- */
export function topProps(d) {
  const org = !d.sponsor, left = d.wallet ? Math.floor((d.wallet.fc || 0) / 10) : 0;
  const turn = d.requests.filter((r) => r.status === "talking").length;
  const moves = d.requests.filter((r) => isTurn(d, r)).length + (org ? d.invites.length : 0);
  const news = d.notes.slice(0, 6).map((n) => {
    const r = d.requests.find((q) => n.href && n.href.includes(q.id));
    const who = r ? (org ? r.sponsor : r.organizer) : null;
    return { img: who ? "/_blob/" + logoOf(who) : null, tr: who ? null : ini(d.org?.name), t: n.text, d: ago(n.at), href: at(n.href || "#/"), on: !n.read };
  });
  const fresh = org ? !d.events.length && !d.requests.length : !d.requests.length;
  const budgetLeft = d.budget?.total ? d.budget.left : null;
  return {
    who: d.org?.name, logo: d.sponsor ? logoOf(d.org) : undefined, left, turn, moves, news, fresh, email: d.user?.email,
    segs: org ? (d.events.filter((e) => !e.past).map((e) => e.name).slice(0, 6)) : null,
    money: budgetLeft != null ? usd(budgetLeft) + " free" : undefined,
  };
}

/* ---------- organizer dashboard (Org-dashboard) ---------- */
const STATE = (r) => r.status === "agreed" || r.status === "done" ? "ag" : r.status === "talking" ? "ta" : r.noReply ? "bk" : r.status === "sent" || r.status === "opened" ? "as" : r.status === "not_a_fit" || r.status === "cancelled" ? "nf" : "x";
export async function orgDashboard(d) {
  const listings = await api.listPublishedListings().catch(() => []);
  const live = d.events.filter((e) => !e.past);
  const reqs = d.requests.filter((r) => r.status !== "withdrawn");
  const giveRe = (l) => (l?.gives || []).map((g) => g.match).filter(Boolean).join("|");
  const matches = (need, l) => { const re = giveRe(l); try { return re && new RegExp(re, "i").test(need); } catch { return false; } };
  const RANK = { ag: 4, ta: 3, as: 2, nf: 1 };
  /* what each event needs, and how far each need got */
  const EV = live.map((e) => {
    const need = (e.needs || []).filter((n) => n.on !== false).slice(0, 6).map((n, i) => {
      const hits = reqs.filter((r) => r.eventId === e.id && matches(n.label, r.listing)).sort((a, b) => (RANK[STATE(b)] || 0) - (RANK[STATE(a)] || 0));
      const r = hits[0], k = r ? STATE(r) : "no", sp = r?.sponsor?.short || r?.sponsor?.name;
      const w = !r ? "Nobody asked yet" : k === "ag" ? `${sp} gives it` : k === "ta" ? `Talking with ${sp}` : k === "nf" ? `${sp} said no` : r.status === "opened" ? `${sp} opened it` : `Asked ${sp}`;
      return [`${e.id}-${i}`, n.label, k === "nf" || k === "bk" ? "no" : k, w];
    });
    return { id: e.id, n: e.name, w: `${range(e)}, ${inDays(e)}`, img: picOf(e), need, href: at(`#/events/${e.id}/check`), find: at(`#/find?event=${e.id}`) };
  });
  const needOf = (r) => EV.find((e) => e.id === r.eventId)?.need.filter((n) => matches(n[1], r.listing)).map((n) => n[0]) || [];
  const evShort = (r) => "for " + (r.event?.name || "your event");
  /* the requests: one row each, your move first */
  const row = (r) => {
    const sp = r.sponsor || {}, k = STATE(r), a = r.total || 0, h = `#/requests/${r.id}`, nm = sp.short || first(sp.name);
    const due = reportDue(r);
    const base = [r.id, sp.name, logoOf(sp), r.eventId, (r.items || []).map((i) => i.label).slice(0, 2).join(", ") || r.listing?.title || "", a, ""];
    if (k === "ta") return [...base, "ta", "Talking", "Your turn", "Say yes, or change it", `${nm} is interested`, "Answer", at(h), 1, `you say yes`, needOf(r), (r.items || []).map((i) => i.label).join(", ")];
    if (k === "bk") return [...base, "bk", "Came back", "Not opened", "Pick who to ask next", "You have the request back", "Pick", at(h), 1, "", [], ""];
    if (r.status === "opened") return [...base, "as", "Asked", `Opened ${ago(r.history?.find((x) => x.to === "opened")?.at || r.updatedAt).toLowerCase()}`, "Wait for their answer", "They answer by email", "Open", at(h), 0, `${nm} says yes`, needOf(r), ""];
    if (k === "as") { const back = new Date(r.createdAt + 14 * 864e5); return [...base, "as", "Asked", "Not opened yet", "Wait for them", `Comes back on ${dm(back)}`, "Open", at(h), 0, "", [], ""]; }
    if (k === "ag") return [...base, "ag", r.status === "done" ? "Done" : "Agreed", "You both said yes", due ? "Send your report" : r.status === "done" ? "Report sent" : "Send your report", due ? "It’s open now" : r.status === "done" ? "Thank you" : `Opens on ${dm(r.event?.end || r.event?.start)}`, "Open", at(h), due ? 1 : 0, "", [], ""];
    if (k === "nf") return [...base, "bk", "Not a fit", "They wrote why", "Pick who to ask next", "Read their answer", "Read", at(h), 0, "", [], ""];
    return null;
  };
  const rows = reqs.map(row).filter(Boolean), asked0 = new Set(reqs.map((r) => r.eventId + "|" + r.listingId));
  for (const inv of d.invites) {
    const l = listings.find((x) => x.orgId === inv.sponsorOrgId); if (!l || asked0.has(inv.eventId + "|" + l.id)) continue;
    const cap = (l.requirements || []).find((q) => q.rule?.kind === "maxTotal")?.rule.value;
    rows.unshift([`inv-${inv.id}`, l.org?.name, logoOf(l.org), inv.eventId, l.title, cap || 0, cap ? "at most" : "", "in", "Invited you", ago(inv.at), "Ask them, it’s free", "They saw your event", "See it", at(`#/invite/${inv.id}`), 1, `${first(l.org?.name)} says yes`, [], ""]);
  }
  for (const dr of d.drafts) { const l = listings.find((x) => x.id === dr.listingId), e = d.events.find((x) => x.id === dr.eventId); if (l && e) rows.push([`dr-${dr.eventId}-${dr.listingId}`, l.org?.name, logoOf(l.org), dr.eventId, l.title, 0, "", "no", "Not sent", "Your draft", "Finish your request", `You stopped on ${dm(dr.savedAt)}`, "Finish", at(`#/ask/${dr.listingId}?event=${dr.eventId}`), 2, `${first(l.org?.name)} says yes`, [], ""]); }
  rows.sort((a, b) => (b[14] === 1) - (a[14] === 1));
  const R = rows.map((r) => { r.ev2 = evShort(d.requests.find((q) => q.id === r[0]) || { event: d.events.find((e) => e.id === r[3]) }); return r; });
  /* sponsors that give what is still missing */
  const asked = new Set(reqs.map((r) => r.eventId + "|" + r.listingId));
  const F = [];
  for (const e of EV) for (const n of e.need.filter((x) => x[2] === "no")) {
    const ev = live.find((x) => x.id === e.id);
    const best = listings.filter((l) => !asked.has(ev.id + "|" + l.id) && matches(n[1], l)).map((l) => ({ l, f: evaluate(ev, l) })).sort((a, b) => (b.f?.meets || 0) / (b.f?.total || 1) - (a.f?.meets || 0) / (a.f?.total || 1))[0];
    if (best && F.length < 2 && !F.some((f) => f[0] === best.l.id)) {
      const fit = best.f?.band === "Strong" ? "Strong fit" : "Good fit";
      F.push([best.l.id, best.l.org?.name, logoOf(best.l.org), /strong/i.test(fit) ? "Strong fit" : "Good fit", `${n[1]} for ${ev.name}`, best.f ? `You meet ${best.f.meets} of their ${best.f.total} rules.` : best.l.title, "See them", at(`#/listing/${best.l.id}?event=${ev.id}`), [n[0]]]);
      asked.add(ev.id + "|" + best.l.id);
    }
  }
  /* the money key and the titles */
  const sum = (ks) => usd(reqs.filter((r) => ks.includes(STATE(r))).reduce((s, r) => s + (r.total || 0), 0));
  const all = EV.flatMap((e) => e.need), noNeed = all.filter((n) => n[2] === "no");
  const left = d.wallet ? Math.floor((d.wallet.fc || 0) / 10) : 0, waiting = R.filter((r) => r[14] === 1).length;
  const inv = d.invites[0];
  /* what's next: reminders, last days to open, event days, reports */
  const next = [];
  for (const r of reqs.filter((q) => q.status === "sent" && !q.noReply)) {
    const nm = r.sponsor?.name, c = r.createdAt;
    if (!r.nudges && days(c + 5 * 864e5) >= 0) next.push({ t0: c + 5 * 864e5, at: dm(c + 5 * 864e5), t: `We remind ${nm}`, s: "Once, if they haven’t opened it" });
    next.push({ t0: c + 14 * 864e5, at: dm(c + 14 * 864e5), t: `${nm}: last day to open`, s: "If not, you get the request back" });
  }
  for (const e of live) if (e.start && days(e.start) >= 0) next.push({ t0: +new Date(e.start), at: dm(e.start), t: e.name, s: [e.venue, e.guests ? `${Number(e.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(", ") });
  for (const r of reqs.filter((q) => q.status === "agreed" && !q.report && q.event?.start)) { const t = r.event.end || r.event.start; next.push({ t0: +new Date(t), at: dm(t), t: `Your report for ${r.sponsor?.short || first(r.sponsor?.name)} opens`, s: `Photos and numbers of the ${r.event.name}` }); }
  next.sort((a, b) => a.t0 - b.t0);
  const pics = listings.slice(0, 4).map((l) => ({ href: at(`#/listing/${l.id}`), pic: l.org?.cover ? "/_blob/" + l.org.cover : "", logo: "/_blob/" + logoOf(l.org), n: l.org?.name, k: l.org?.kindLabel || "Sponsor", g: "Gives " + (l.gives || []).map((g) => g.label.toLowerCase()).slice(0, 2).join(", ") }));
  const fresh = !d.events.length, bare = (h) => String(h).replace(/\.dc\.html$/, "");   // these two lists get ".dc.html" from the board
  R.forEach((r) => { r[13] = bare(r[13]); }); F.forEach((f) => { f[7] = bare(f[7]); });
  return {
    $EV: EV, $R: R, $F: F,
    $x: {
      fresh, left, demo: [...d.events, ...listings].some((x) => x.demo),
      keyAg: sum(["ag"]), keyTa: sum(["ta"]), keyAs: sum(["as"]), keyNo: `${noNeed.length} ${noNeed.length === 1 ? "thing" : "things"}`,
      ttlD: noNeed.length ? `Nobody gives ${noNeed.slice(0, 2).map((n) => n[1].toLowerCase()).join(" or ")} yet.` : "Every need has a sponsor, or is being asked.",
      waitT: `${waiting} ${waiting === 1 ? "sponsor waits" : "sponsors wait"} for you`,
      waitD: `You have ${left} ${left === 1 ? "request" : "requests"} left.` + (inv ? ` Asking ${first(inv.sponsor?.name)} is free, they invited you.` : ""),
      freeT: `You have ${left} free ${left === 1 ? "request" : "requests"}`,
      next: next.slice(0, 5), pics,
    },
  };
}

/* ---------- sponsor dashboard (Sp-dashboard) ---------- */
const QUARTERS = { "January to March": 1, "April to June": 4, "July to September": 7, "October to December": 10 };
const isCash = (r, i) => { const g = (r.listing?.gives || []).find((x) => x.id === i.giveId); return g?.category === "cash" || /^cash$/i.test(i.label || ""); };
const split$ = (r) => (r.items || []).reduce((a, i) => (isCash(r, i) ? (a.c += +i.value || 0) : (a.k += +i.value || 0), a), { k: 0, c: 0 });
export async function spDashboard(d) {
  const [listing, open] = await Promise.all([api.getMyListing().catch(() => null), api.listOpenEvents().catch(() => [])]);
  const reqs = d.requests.filter((r) => ["sent", "opened", "talking", "agreed", "done"].includes(r.status));
  const lastBy = (r) => [...(r.history || [])].reverse().find((h) => h.by)?.by;
  const EV = reqs.map((r) => {
    const e = r.event || {}, st = new Date(e.start || r.createdAt), en = new Date(e.end || e.start || r.createdAt), { k, c } = split$(r);
    const s = r.status === "agreed" || r.status === "done" ? "ok" : r.status === "talking" ? "talk" : "ask";
    const mine = s === "ask" || (s === "talk" && lastBy(r) !== "sponsor") ? 1 : 0;
    const sc = Math.round(r.screening?.total ?? (r.eval ? (r.eval.meets / Math.max(1, r.eval.total)) * 100 : 0));
    const band = r.screening?.band || r.eval?.band || "Good", by = new Date(r.createdAt + 14 * 864e5);
    const misses = r.eval?.misses?.length || 0, over = budgetLeftFor(d, k + c);
    return {
      id: r.id, n: e.name || "An event", img: picOf(e) || logoOf(r.organizer), h: `@#/inbox/${r.id}`, m: st.getMonth() + 1, d: st.getDate(), e: en.getDate(),
      c: e.city || "", g: e.guests ? `${Number(e.guests).toLocaleString("en-US")} guests` : "", s, k, c$: c,
      nx: s === "ask" ? `Answer by ${dm(by)}` : s === "talk" ? (mine ? "Your turn to answer" : "Wait for their answer") : r.status === "done" ? "Report confirmed" : r.report ? "Check their report" : "Give what you agreed",
      nx2: s === "ask" ? (over ? `${usd(over)} over your limit` : misses ? `Misses ${misses} ${misses === 1 ? "rule" : "rules"}` : `Meets all ${r.eval?.total || 0} rules`) : s === "talk" ? (mine ? "They wrote back" : "You wrote to them") : "Both sides confirmed",
      btn: s === "ask" ? "Answer" : mine ? "Check" : "Open", mine, sc: s === "ask" ? sc : 0, fit: band + " fit",
      why: (r.items || []).map((i) => i.label).slice(0, 3).join(", "),
    };
  });
  const b = d.budget || {}, q = (b.period || "January to March").replace(/ \d{4}$/, "");
  /* events that fit and haven't asked yet */
  const askedEv = new Set(reqs.map((r) => r.eventId));
  const fitting = listing ? open.filter((e) => !askedEv.has(e.id)).map((e) => ({ e, f: evaluate(e, listing) })).filter((x) => x.f.needMatch || x.f.band !== "Partial").sort((a, b) => b.f.meets / Math.max(1, b.f.total) - a.f.meets / Math.max(1, a.f.total)).slice(0, 2) : [];
  const F = fitting.map(({ e }) => { const s = new Date(e.start || Date.now()), f = new Date(e.end || e.start || Date.now());
    return [e.name, e.cover || "", s.getMonth() + 1, s.getDate(), f.getDate(), range(e), [e.city, e.guests ? `${Number(e.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(" · "), (e.needs || []).map((n) => n.label).slice(0, 2).join(", ")]; });
  const done = reqs.filter((r) => r.status === "done" && r.report);
  const gave = (r) => { const x = split$(r); return x.k + x.c; };
  const guests = (r) => Number(r.report?.guests || r.event?.guests || 0);
  const totG = done.reduce((t, r) => t + guests(r), 0), totU = done.reduce((t, r) => t + gave(r), 0);
  const yr = new Date().getFullYear();
  return {
    $EV: EV, $F: F, $q0: QUARTERS[q] || 1,
    $budget: b.total ? { kind: b.inkind, cash: b.cash, q } : { kind: 0, cash: 0, q },
    $saveBudget: (k, c, period) => api.setBudget({ inkind: k, cash: c, period }).catch(() => {}),
    $x: {
      fresh: !reqs.length, live: !!listing?.published && !reqs.length, demo: [...open, ...reqs].some((x) => x.demo),
      gotT: `What you got back in ${yr}`, gotD: done.length ? `${totG.toLocaleString("en-US")} guests for ${usd(totU)}, from the ${done.length} ${done.length === 1 ? "report" : "reports"} you confirmed.` : "Reports you confirm show here, with what each guest cost you.",
      got: done.slice(0, 3).map((r) => ({ img: "/_blob/" + (picOf(r.event) || logoOf(r.organizer)), n: r.event?.name, gave: `You gave ${usd(gave(r))}`, guests: `${guests(r).toLocaleString("en-US")} guests`, each: guests(r) ? "$" + (gave(r) / guests(r)).toFixed(2) + " each" : "" })),
      reportHref: done[0] ? at(`#/inbox/${done[0].id}`) : at("#/deals"),
      open: open.slice(0, 4).map((e) => ({ href: at(`#/event/${e.id}`), img: "/_blob/" + (picOf(e) || logoOf(e.org)), n: e.name, facts: [range(e), e.city, e.guests ? `${Number(e.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(" · "), needs: "Needs " + (e.needs || []).map((n) => n.label.toLowerCase()).slice(0, 2).join(", ") })),
    },
  };
}
const budgetLeftFor = (d, ask) => { const b = d.budget; return b?.total ? Math.max(0, Math.round(ask - b.left)) : 0; };

/* ---------- the request lists: Org-requests (with its offers and agreed views) and Sp-inbox ---------- */
const PILL = { ta: "warn", in: "grey", bk: "warn", as: "grey", op: "info", ag: "dark", done: "ok", nf: "grey" };
export async function orgRequests(d, view) {
  const approvals = await api.listApprovals().catch(() => []), listings = await api.listPublishedListings().catch(() => []);
  const reqs = d.requests.filter((r) => r.status !== "withdrawn");
  const ev = (r) => r.event?.name || "Your event", sp = (r) => r.sponsor?.name || "Sponsor";
  const sent = (r) => ago(r.createdAt).toLowerCase().replace(/^(\d)/, "on $1");
  const R = (r, todo, hot, tag, k, offer = false) => [ev(r), `${sp(r)} · sent ${sent(r)}`, todo, hot, r.total ? usd(r.total) : "", tag, k, logoOf(r.sponsor), at(`#/requests/${r.id}`), offer];
  const move = [], wait = [], agreed = [], done = [];
  for (const r of reqs) {
    const nm = r.sponsor?.short || first(sp(r));
    if (r.status === "talking") move.push(R(r, `${nm} is interested. Say yes, or change something.`, 1, "Your turn", "warn", true));
    else if (r.noReply) move.push(R(r, "Not opened in 14 days. You get the request back, so you can ask someone else.", 1, "Not opened", "warn"));
    else if (r.status === "sent") wait.push(R(r, `Not opened yet. Comes back to you if they don’t open it by ${dm(r.createdAt + 14 * 864e5)}.`, 0, "Sent", "grey"));
    else if (r.status === "opened") wait.push(R(r, "Opened. They answer by email and here.", 0, "Opened", "info"));
    else if (r.status === "agreed") { const due = reportDue(r); (due ? move : agreed).push([ev(r), `${sp(r)} · both confirmed`, due ? "The event is over. Send your report." : `Your report opens on ${dm(r.event?.end || r.event?.start)}.`, due ? 1 : 0, r.total ? usd(r.total) : "", due ? "Report due" : "Agreed", due ? "warn" : "dark", logoOf(r.sponsor), at(`#/requests/${r.id}`), false]); }
    else if (r.status === "done") done.push([ev(r), `${sp(r)}${r.report?.guests ? ` · ${Number(r.report.guests).toLocaleString("en-US")} guests` : ""}`, `Confirmed by ${sp(r)}`, 0, "", "Done", "ok", logoOf(r.sponsor), at(`#/requests/${r.id}`), false]);
    else if (r.status === "not_a_fit") done.push([ev(r), `${sp(r)} · answered ${ago(r.updatedAt).toLowerCase()}`, r.decline?.text || r.decline?.reason || "They said it’s not a fit this time.", 0, "", "Not a fit", "grey", logoOf(r.sponsor), at(`#/requests/${r.id}`), false]);
  }
  for (const inv of d.invites) { const l = listings.find((x) => x.orgId === inv.sponsorOrgId); if (l) move.unshift([d.events.find((e) => e.id === inv.eventId)?.name || "Your event", `${l.org?.name} · invited you ${ago(inv.at).toLowerCase()}`, `${first(l.org?.name)} wants to hear from you. See what they give, then ask or say no.`, 1, "", "Invited", "grey", logoOf(l.org), at(`#/invite/${inv.id}`), false]); }
  const ap = approvals.find((a) => a.status === "pending" || !a.status), apr = ap && reqs.find((r) => r.id === ap.requestId);
  const offers = reqs.filter((r) => r.status === "talking").length, closedN = done.filter((r) => r[5] === "Done").length + agreed.length;
  const $vals = function (row, fu, brown, dr) {
    const s = this.state, gone = s.gone || {}, drafts = d.drafts.map((x) => ({ ...x, key: x.eventId + "|" + x.listingId }));
    const drop = (x) => () => { this.setState({ gone: { ...gone, [x.key]: 1 }, lastGone: x }); clearTimeout(this.dt); this.dt = setTimeout(() => api.deleteDraft(x.eventId, x.listingId).catch(() => {}), 6000); };
    const back = () => { clearTimeout(this.dt); const l = s.lastGone; if (l) this.setState({ gone: { ...gone, [l.key]: 0 }, lastGone: null }); };
    this.props.$x.drafts = drafts.map((x) => ({ img: "/_blob/" + logoOf(x.listing?.org), n: x.event?.name, meta: `${x.listing?.org?.name || "Sponsor"} · you stopped on ${dm(x.savedAt)}`, href: at(`#/ask/${x.listingId}?event=${x.eventId}`), on: !gone[x.key], drop: drop(x) }));
    this.props.$x.drGoneT = s.lastGone ? `Draft to ${s.lastGone.listing?.org?.name || "the sponsor"} deleted` : "";
    const fuText = () => this.root?.getElementById?.("fu-text")?.value ?? document.getElementById("fu-text")?.value ?? ap?.text;
    return { dr: true, drGone: !!s.lastGone, drN: drafts.filter((x) => !gone[x.key]).length, drAny: drafts.length > 0, drDrop: () => {}, drBack: back,
      fuHas: !!apr, fuDraft: !!apr && fu === "draft", fuDone: !!apr && fu !== "draft", fuMsg: fu === "sent" ? `Sent to ${apr?.sponsor?.name} by email. They also see it in the request.` : "OK, not now. RokSponsor checks again in 3 days.",
      send: () => { api.approveFollowUp(ap.id, fuText()).then(() => this.setState({ fu: "sent" })).catch(() => {}); }, skip: () => { api.dismissFollowUp(ap.id).then(() => this.setState({ fu: "skipped" })).catch(() => {}); },
      moveN: move.length, waitN: wait.length, move: row(move), wait: row(wait), agreed: row(agreed), done: row(done) };
  };
  return {
    view, $vals, empty: !reqs.length && !d.invites.length && !d.drafts.length,
    $chips: [["all", "All", reqs.length + d.invites.length, "Org-requests"], ["offers", "Offers", offers, "Org-offers"], ["agreed", "Agreed and reports", closedN, "Org-deals"]],
    $x: { demo: reqs.some((r) => r.demo), nilH: at("#/find"),
      ...(apr ? { fuImg: "/_blob/" + logoOf(apr.sponsor), fuT: `A follow-up to ${apr.sponsor?.name} is ready for your OK`, fuD: `${apr.event?.name} · ${apr.status === "opened" ? "opened" : "sent"} ${ago(apr.updatedAt).toLowerCase()}`, fuL: `Message to ${apr.sponsor?.name}`, fuText: ap.text, fuB: `Send to ${apr.sponsor?.name}` } : {}) },
  };
}
export async function spInbox(d, view) {
  const reqs = d.requests.filter((r) => r.status !== "withdrawn"), b = d.budget;
  const meta = (r) => [r.organizer?.name, r.event ? range(r.event) : "", r.event?.city, r.event?.guests ? `${Number(r.event.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(" · ");
  const pic = (r) => picOf(r.event) || logoOf(r.organizer), href = (r) => at(`#/inbox/${r.id}`);
  const lastBy = (r) => [...(r.history || [])].reverse().find((h) => h.by)?.by;
  const score = (r) => {
    const n = Math.round(r.screening?.total ?? (r.eval ? (r.eval.meets / Math.max(1, r.eval.total)) * 100 : 0)), band = r.screening?.band || r.eval?.band || "Good";
    const over = b?.total ? Math.max(0, Math.round(r.total - b.left)) : 0, miss = r.eval?.misses?.length || 0;
    const note = over ? `${usd(over)} over your limit${miss ? `, misses ${miss} ${miss === 1 ? "rule" : "rules"}` : ""}` : miss ? `Misses ${miss} ${miss === 1 ? "rule" : "rules"}` : `Meets all ${r.eval?.total || 0} rules`;
    return { n, word: band + " fit", kind: band === "Strong" ? "ok" : band === "Good" ? "good" : "part", note, nk: over || miss ? "warn" : "", open: 0, arc: `stroke-dasharray: ${n} 200; stroke: ${n >= 50 ? "#0B7A4C" : "#7A9588"}`, dash: "display: none", label: `Score ${n} out of 100, ${band} fit. ${note}` };
  };
  const move = [], wait = [], agreed = [], closed = [];
  for (const r of reqs) {
    const by = dm(r.createdAt + 14 * 864e5), A = r.total ? usd(r.total) : "";
    if (r.status === "sent" || r.status === "opened") { const sc = score(r); move.push([r.event?.name, meta(r), days(r.createdAt + 14 * 864e5) < 0 ? `Answer now, it was due on ${by}` : `Answer by ${by}`, days(r.createdAt + 14 * 864e5) <= 1 ? 2 : 1, A, sc.word, sc.kind === "ok" ? "ok" : sc.kind === "good" ? "info" : "part", pic(r), href(r), false, sc]); }
    else if (r.status === "talking") (lastBy(r) === "sponsor" ? wait : move).push([r.event?.name, meta(r), lastBy(r) === "sponsor" ? `They have your offer since ${ago(r.updatedAt).toLowerCase()}` : "They answered. Is this what you agreed?", lastBy(r) === "sponsor" ? 0 : 1, A, lastBy(r) === "sponsor" ? "Their turn" : "Your turn", lastBy(r) === "sponsor" ? "grey" : "warn", pic(r), href(r), true, null]);
    else if (r.status === "agreed") agreed.push([r.event?.name, meta(r), r.report ? "Their report is in. Check it and confirm." : `Give what you agreed before ${dm(r.event?.start)}`, 1, A, r.report ? "Report in" : "Agreed", r.report ? "warn" : "dark", pic(r), href(r), false, null]);
    else if (r.status === "done") closed.push([r.event?.name, [r.organizer?.name, r.event?.city].filter(Boolean).join(" · "), `You confirmed the report ${ago(r.updatedAt).toLowerCase()}`, 0, A, "Done", "ok", pic(r), href(r), false, null]);
    else if (r.status === "not_a_fit") closed.push([r.event?.name, [r.organizer?.name, r.event?.city].filter(Boolean).join(" · "), `You said no ${ago(r.updatedAt).toLowerCase()}`, 0, "", "Not a fit", "grey", pic(r), href(r), false, null]);
  }
  const $vals = function (row) {
    return { sorts: ["Answer soonest", "Best score"].map((t, i) => { const on = i === this.state.sort; return { t, on: on ? "true" : "false", cls: on ? "b on" : "b", pick: () => this.setState({ sort: i }), style: "min-height: 44px; padding: 0 16px; border-radius: 999px; font-size: 14px; line-height: 20px; font-weight: 600; border: 1px solid " + (on ? "#0B7A4C; background: #E7F5EE; color: #0B6B43" : "#CFDAD4; background: #FFFFFF; color: #1F2B26") }; }),
      move: this.scored(row(move)), wait: row(wait), agreed: row(agreed), closed: row(closed) };
  };
  return { view, $vals, $empty: !reqs.length, $demo: reqs.some((r) => r.demo),
    $chips: [["all", "All", reqs.length, "Sp-inbox"], ["offers", "Offers", reqs.filter((r) => r.status === "talking").length, "Sp-offers"], ["agreed", "Agreed and reports", agreed.length + closed.filter((r) => r[5] === "Done").length, "Sp-deals"]] };
}

/* ---------- my events (Org-events) ---------- */
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const longDate = (e) => { if (!e.start) return "Dates not fixed yet"; const s = new Date(e.start), f = new Date(e.end || e.start), y = f.getFullYear();
  if (+s === +f) return `${DOW[s.getDay()]} ${s.getDate()} ${MON[s.getMonth()]} ${y}`;
  return s.getMonth() === f.getMonth() && days(f, s) < 7 ? `${DOW[s.getDay()]}–${DOW[f.getDay()]} ${s.getDate()}–${f.getDate()} ${MON[s.getMonth()]} ${y}` : `${s.getDate()} ${MON[s.getMonth()]} – ${f.getDate()} ${MON[f.getMonth()]} ${y}`; };
const many = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
export const localDay = () => { const n = new Date(); return new Date(n - n.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export async function orgEvents(d) {
  const live = d.events.filter((e) => !e.past), reqs = d.requests.filter((r) => r.status !== "withdrawn");
  const state = (e) => { const rs = reqs.filter((r) => r.eventId === e.id), t = rs.filter((r) => r.status === "talking").length, a = rs.filter((r) => ["agreed", "done"].includes(r.status)).length, inv = d.invites.filter((i) => i.eventId === e.id).length;
    if (!rs.length && !inv) return "No requests yet";
    return [many(rs.length, "request"), t ? `${t} talking` : "", a ? (rs.length === 1 ? "agreed" : `${a} agreed`) : "", inv ? many(inv, "invitation") : ""].filter(Boolean).join(", "); };
  const $EV = live.map((e) => ({ id: e.id, n: e.name, img: "/_blob/" + (picOf(e) || logoOf(d.org)), facts: [longDate(e), e.venue || e.city, e.guests ? `${Number(e.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(" · "), state: state(e), listed: e.listed, over: !!e.start && e.start < localDay(), edit: at(`#/events/${e.id}/check`), find: at(`#/find?event=${e.id}`) }));
  const $past = reqs.filter((r) => r.status === "done").map((r) => ({ img: "/_blob/" + (picOf(r.event) || logoOf(r.sponsor)), n: `${r.event?.name} with ${r.sponsor?.name}`, d: [r.report?.guests ? `${Number(r.report.guests).toLocaleString("en-US")} guests` : "", `report sent ${MON[new Date(r.updatedAt).getMonth()]} ${new Date(r.updatedAt).getFullYear()}`].filter(Boolean).join(" · ") }));
  const $list = (id, on) => { const e = d.events.find((x) => x.id === id); if (e) api.saveEvent({ ...e, listed: on }).catch(() => {}); };
  const $del = async (id) => {
    const e = d.events.find((x) => x.id === id), { confirmDialog, dialog, toast } = await import("../ui/overlay.js"), n = d.requests.filter((r) => r.eventId === id).length;
    if (!e || !(await confirmDialog(`Delete ${e.name}?`, `This can't be undone.${n ? " Sponsors who already have a finished request keep their copy of it." : ""}`, { ok: "Delete event", danger: true }))) return false;
    try { await api.deleteEvent(id); toast(`${esc(e.name)} is deleted.`); return true; }
    catch (x) { dialog("This event can't be deleted yet", `<p class="muted">${esc(x.userMessage || x.message || "Something went wrong. Try again.")}</p><div class="dlg-actions"><a class="btn btn-ghost" href="#/requests" data-close>See my requests</a><button type="button" class="btn btn-dark" data-close>OK</button></div>`); return false; }
  };
  return { $EV, $past, $list, $del, $demo: [...d.events, ...reqs].some((x) => x.demo) };
}

/* ---------- find sponsors (Org-find) ---------- */
export const givesSummary = (l) => {
  const cap = (l.requirements || []).find((q) => q.rule?.kind === "maxTotal")?.rule.value || (l.gives || []).reduce((t, g) => t + (Number(g.max) || 0), 0);
  return [...(l.gives || []).filter((g) => g.category !== "cash").map((g) => low1(g.label.split(/[,(]/)[0].trim())).slice(0, 2), cap ? `up to ${usd(cap)}` : ""].filter(Boolean).join(" · ").replace(/^./, (c) => c.toUpperCase());
};
const low1 = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
export const whatLine = (l) => { const g = (l.gives || []).map((x) => low1(x.label.split(/[,(/]/)[0].trim())); return g.length ? (g.length > 1 ? g.slice(0, -1).join(", ") + " and " + g.at(-1) : g[0]).replace(/^./, (c) => c.toUpperCase()) : l.title; };
export const wantLine = (l) => { const r = (l.requirements || []).find((q) => q.rule?.kind === "minGuests"); return r ? `For events of ${Number(r.rule.value).toLocaleString("en-US")}+ guests` : l.objective ? l.objective.replace(/^./, (c) => c.toUpperCase()) : "For events that fit"; };
export async function orgFind(d, query, search) {
  const listings = await api.listPublishedListings().catch(() => []), live = d.events.filter((e) => !e.past);
  const evIdx = Math.max(0, live.findIndex((e) => e.id === query.get("event")));
  const rows = listings.map((l) => [l.org?.name, "/_blob/" + logoOf(l.org), l.org?.kindLabel || "Sponsor", l.title, givesSummary(l), "Good fit", "", `${l.closes} days left`, "", "", l.id]);
  const fitFor = (e) => Object.fromEntries(listings.map((l) => { const f = evaluate(e, l); return [l.id, [f.band + " fit", `${f.meets} of ${f.total} rules`]]; }));
  const $fit = live.length ? live.map(fitFor) : [Object.fromEntries(listings.map((l) => [l.id, ["Good fit", "Add your event to see"]]))];
  const $PIC = Object.fromEntries(listings.filter((l) => l.org?.cover).map((l) => [l.org.name, ["/_blob/" + l.org.cover, "object-position: 50% 50%; transform-origin: 50% 50%; transform: scale(1)", ""]]));
  return {
    $sponsors: rows, $fit, $PIC, $ev: evIdx, search,
    $evNames: live.length ? live.map((e) => e.name) : ["Add an event to see your fit"], $evIds: live.map((e) => e.id),
    $color: Object.fromEntries(listings.map((l) => [l.org?.name, l.org?.color || "#25376B"])),
    $WHAT: Object.fromEntries(listings.map((l) => [l.org?.name, whatLine(l)])), $wants: Object.fromEntries(listings.map((l) => [l.org?.name, wantLine(l)])),
    $isNew: listings.filter((l) => l.publishedAt && days(Date.now(), l.publishedAt) <= 7).map((l) => l.org?.name),
    $empty: !listings.length, $demo: listings.some((l) => l.demo), $checkHref: live[evIdx] ? at(`#/events/${live[evIdx].id}/check`) : at("#/events/new"),
    $pickEv: (i) => { if (live[i]) history.replaceState(null, "", `#/find?event=${live[i].id}`); },
  };
}

/* ---------- find events (Sp-find) ---------- */
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const kindOf = (e) => { const t = `${e.type} ${e.name}`.toLowerCase();
  return /run|race|sport|futsal|football|cycl|swim|marathon/.test(t) ? 1 : /music|concert|art|theatre|film|poetry|jazz|sound/.test(t) ? 2 : /tech|startup|hack|coding|digital|robot/.test(t) ? 3 : /food|coffee|market|fair/.test(t) ? 4 : 5; };
export async function spFind(d, search) {
  const [open, listing] = await Promise.all([api.listOpenEvents(), api.getMyListing().catch(() => null)]);
  const st = (e) => { const r = d.requests.find((x) => x.eventId === e.id && x.status !== "withdrawn");
    return r ? (r.status === "talking" ? "Talking" : ["agreed", "done"].includes(r.status) ? "Agreed" : r.status === "not_a_fit" ? "You said no" : "Asked you") : d.invites.some((i) => i.eventId === e.id) ? "You invited them" : "Not asked yet"; };
  const places = ["", ...new Set(open.map((e) => e.city).filter(Boolean))];
  const months = ["", ...MONTHS.filter((m, i) => open.some((e) => e.start && new Date(e.start).getMonth() === i))];
  const $events = open.map((e) => { const f = listing ? evaluate(e, listing) : null, start = e.start ? new Date(e.start) : null;
    return [e.name, e.org?.name || "", e.start ? range(e) : "Dates not fixed", `${e.city || "Cambodia"} · ${e.guests ? Number(e.guests).toLocaleString("en-US") : "?"} guests`, (e.needs || []).map((n) => low1(n.label)).slice(0, 2).join(", ") || "sponsors",
      f ? f.band + " fit" : "Good fit", f ? `meets ${f.meets} of ${f.total}` : "meets 0 of 0", st(e), picOf(e) || logoOf(e.org), start ? +start : 9e15, e.id, kindOf(e), start ? MONTHS[start.getMonth()] : ""]; });
  const RANK = { S: 0, G: 1, P: 2 };
  $events.sort((a, b) => RANK[a[5][0]] - RANK[b[5][0]] || parseInt(b[6].replace(/\D/g, ""), 10) - parseInt(a[6].replace(/\D/g, ""), 10));
  return { $events, $KIND: Object.fromEntries($events.map((r) => [r[0], r[11]])), $places: places, $months: months, search,
    $empty: !open.length, $demo: open.some((e) => e.demo), $lstHref: at("#/my-listing") };
}

/* ---------- one request, while you talk and once agreed (Org-talking and Sp-talking) ---------- */
const lineOf = (r) => (i, n) => { const g = (r.listing?.gives || []).find((x) => x.id === i.giveId), cash = g?.category === "cash" || /^cash$/i.test(i.label || "");
  return { id: i.id || i.giveId || "g" + n, g: "give", t: i.label, v: Math.round(+i.value || 0), ...(cash ? { cash: 1, step: 50 } : {}) }; };
const backOf = (r) => (i, n) => ({ id: i.id || i.wantId || "w" + n, g: "get", t: i.label, ...((r.listing?.wants || []).find((w) => w.id === i.wantId)?.starred ? { star: 1 } : {}) });
const person = (o, c) => ({ n: c?.name || o?.contact?.name || o?.name || "", s: first(c?.name || o?.contact?.name || o?.short || o?.name), r: o?.name || "", i: ini(o?.name), img: o ? "/_blob/" + logoOf(o) : "",
  tg: (c?.telegram || o?.contact?.telegram) ? "@" + String(c?.telegram || o?.contact?.telegram).replace(/^@/, "") : "", ph: c?.phone || o?.contact?.phone || "", em: c?.email || o?.contact?.email || "" });
export function talkCase(r, d) {
  const lines0 = r.offer?.before ? [...r.offer.before.items.map(lineOf(r)), ...r.offer.before.returns.map(backOf(r))] : [...r.items.map(lineOf(r)), ...r.returns.map(backOf(r))];
  const now = [...r.items.map(lineOf(r)), ...r.returns.map(backOf(r))];
  const offers = [{ by: "org", d: dm(r.createdAt), msg: r.note || "" }];
  const talk = r.history.find((h) => h.to === "talking" && h.from !== "talking");
  if (r.firstMessage) offers.push({ by: "sp", d: dm(talk?.at || r.updatedAt), msg: r.firstMessage, ask: !r.offer });
  if (r.offer) {
    const set = {}, add = [], drop = lines0.filter((a) => !now.some((b) => b.id === a.id)).map((a) => a.id);
    for (const b of now) { const a = lines0.find((x) => x.id === b.id); if (!a) add.push(b); else if (a.v !== b.v || a.t !== b.t) set[b.id] = b.g === "give" ? { v: b.v, t: b.t } : { t: b.t }; }
    offers.push({ by: r.offer.by === "sponsor" ? "sp" : "org", d: dm(r.offer.at), msg: r.offer.words || "", via: r.offer.source === "telegram" ? 1 : 0, set, add, drop });
  }
  const e = r.event || {}, cap = (r.listing?.requirements || []).find((q) => q.rule?.kind === "maxTotal")?.rule.value;
  const due = [e.start ? dm(+new Date(e.start) - 7 * 864e5) : "", e.start ? dm(+new Date(e.start) - 14 * 864e5) : "", dm(e.end || e.start)];
  const contact = { name: "", telegram: r.telegram, phone: r.phone, email: "" };
  return { ev: e.name, org: r.organizer?.name, spName: r.sponsor?.name, when: [longDate(e), e.city].filter(Boolean).join(", "), pic: "/_blob/" + (picOf(e) || logoOf(r.organizer)),
    ppl: { org: person(r.organizer, contact), sp: person(r.sponsor) }, limit: cap || 1e9, budget: d.budget?.total ? Math.round(d.budget.left) : cap || 1e9,
    lines: lines0, offers, due, wh: {}, stopNote: r.decline?.text || [...r.history].reverse().find((h) => h.note)?.note || "",
    more: { give: (r.listing?.gives || []).filter((g) => !r.items.some((i) => i.giveId === g.id)).map((g) => g.label).slice(0, 3), get: (r.listing?.wants || []).filter((w) => !r.returns.some((i) => i.wantId === w.id)).map((w) => w.label).slice(0, 3) } };
}
export function talkView(r, side) {
  if (["agreed", "done"].includes(r.status)) return "agreed";
  if (r.status === "not_a_fit" || r.status === "withdrawn") return "stopped";
  const mine = side === "sponsor" ? "sponsor" : "organizer", last = r.offer ? r.offer.by : r.firstMessage ? "sponsor" : "organizer";
  if (r.offer?.yes?.[mine] && !r.offer?.yes?.[mine === "sponsor" ? "organizer" : "sponsor"]) return last === mine ? "wait" : "turn";
  return last === mine ? "wait" : "turn";
}
/* the board's lines → the request's items and returns */
export function linesTo(r, lines) {
  const items = lines.filter((l) => l.g === "give").map((l) => { const was = r.items.find((i) => (i.id || i.giveId) === l.id); return { ...(was || { id: l.id }), label: l.q != null ? `${l.q} ${l.t}` : l.t, value: l.each ? Math.round(l.q * l.each) : l.v || 0 }; });
  const returns = lines.filter((l) => l.g === "get").map((l) => { const was = r.returns.find((i) => (i.id || i.wantId) === l.id); return { ...(was || { id: l.id }), label: l.t, value: 0 }; });
  return { items, returns };
}

/* ---------- a sponsor's first look at a request (Sp-review): the AI score, why, the rules, what they ask, files ---------- */
export function reviewData(r, d, next) {
  const S = r.screening || {}, ev = r.eval || { rows: [], meets: 0, total: 0, misses: [] };
  const on = "width: 12px; height: 12px; border-radius: 999px; box-sizing: border-box; background: #0B7A4C", off = "width: 12px; height: 12px; border-radius: 999px; box-sizing: border-box; border: 2px solid #7A9588";
  const crit = (S.criteria || []).map((c) => ({ n: c.name, dots: [0, 1, 2, 3].map((i) => (i < c.rating ? on : off)), r: `${c.rating} of 4`, p: c.points, of: `of ${c.max}`,
    q: c.evidenceQuote || "No evidence in the request", src: c.ratingText || "" }));
  const sum = (S.criteria || []).reduce((t, c) => t + (+c.points || 0), 0), score = Math.round(S.total ?? (ev.total ? (ev.meets / ev.total) * 100 : 0));
  const good = (S.criteria || []).filter((c) => c.rating >= 3 && c.evidenceQuote && !/^No evidence/.test(c.evidenceQuote)).slice(0, 3)
    .map((c) => ({ t: c.name, pg: "", pl: "They wrote:", q: c.evidenceQuote }));
  const rows = (S.checks || ev.rows.map((x) => ({ requirement: x.req?.label, ok: x.ok, warn: x.warn, evidence: x.evidence })));
  const okN = rows.filter((x) => x.ok).length, miss = rows.filter((x) => !x.ok);
  const cap = (r.listing?.requirements || []).find((q) => q.rule?.kind === "maxTotal")?.rule.value;
  const starred = (r.listing?.wants || []).filter((w) => w.starred).map((w) => w.id), backIds = r.returns.map((x) => x.wantId);
  const starN = starred.filter((id) => backIds.includes(id)).length;
  const files = [...(r.event?.proposal ? [{ n: r.event.proposal.name || "Proposal", d: "Proposal", href: r.event.proposal.url || "#" }] : []), ...(r.files || []).map((f) => ({ n: f.name, d: f.note || "File", href: f.url || "#" }))];
  const first = (n) => String(n || "").split(" ")[0], who = first(r.organizer?.contact?.name) || r.organizer?.name || "them";
  return { score, band: S.band || ev.band || "Good", headT: S.summary || S.recommendation || (r.event?.name ? `${r.event.name}, ${r.organizer?.name}` : "A new request"),
    crit, sum: Math.round(sum * 10) / 10, good,
    rulesT: rows.length ? (miss.length ? `Meets ${okN} of your ${rows.length} rules` : `Meets all ${rows.length} of your rules`) : "You set no rules",
    rulesD: miss.length ? `Misses: ${miss.map((x) => x.requirement).join(", ")}.` : rows.map((x) => x.requirement).join(", ") + ".",
    packs: (r.tiers || []).length > 1 ? r.tiers.map((t) => ({ id: t.id, n: t.name, main: !!t.main, total: (t.items || []).reduce((a, i) => a + (+i.value || 0), 0),
      price: t.price && t.currency && t.currency !== "USD" ? pkMoney(t.price, t.currency) : t.kind === "in_kind" && !t.price ? "In kind" : "",
      meta: [t.addon ? "Add-on" : "", t.placesLeft != null ? `${t.placesLeft} ${t.placesLeft === 1 ? "place" : "places"} left` : "", t.note || ""].filter(Boolean).join(" · "),
      items: (t.items || []).map((i) => (i.qty ? `${Number(i.qty).toLocaleString("en-US")} × ` : "") + i.label + (+i.value ? ` (${usd(i.value)})` : "")), backs: (t.returns || []).map((x) => (x.qty > 1 ? `${x.qty} × ` : "") + x.label + (x.detail ? ` (${x.detail})` : "")) })) : [],
    packNote: r.event?.packageNote || "",
    ask: r.total || 0, limit: cap || 1e9, askD: (r.items || []).map((i) => i.label).join(", ") || "Nothing listed",
    backs: (r.returns || []).map((i) => i.label + (i.detail ? ` (${i.detail})` : "") + (i.group && (r.returns || []).some((x) => x !== i && x.label === i.label) ? `: ${i.group}` : "")),
    askOwn: (() => { const m = (r.tiers || []).find((t) => t.main); return m && m.price && m.currency && m.currency !== "USD" ? pkMoney(m.price, m.currency) : ""; })(), starT: starred.length ? `${starN} of the ${starred.length} you want most` : "what they give back", alsoT: "",
    qs: (S.questions || []).map((t) => ({ t, d: "" })), qMsg: S.firstMessage ? "AI has a message ready that asks this, sent when you say you’re interested." : "Ask them when you talk.",
    firstMessage: S.firstMessage || "",
    rules: rows.map((x) => ({ t: x.requirement, e: x.ok ? String(x.evidence || "Yes") : x.warn ? `Check this: ${x.evidence || ""}` : `No: ${x.evidence || "not met"}` })), rulesN: `${okN} of ${rows.length}`,
    itemsT: (r.items || []).map((i) => `${i.label} (${usd(i.value)})`).join(", "),
    files, nextOn: !!next, demo: !!r.demo,
    reasons: [["Not our audience", `Thank you for thinking of us. ${r.event?.name || "Your event"} looks great, but it isn’t the audience we are supporting right now. We wish you a good event.`],
      ["Dates don’t work", `Thank you for thinking of us. We can’t have a team ready for ${r.event?.start ? dm(r.event.start) : "those dates"}, so we have to say no this time. Please ask us again for your next one.`],
      ["Budget is for other events", "Thank you for thinking of us. We’re keeping this budget for other events, so we can’t support it this time. Please ask us again for your next one."], ["Another reason", ""]],
    who };
}

/* a picture the person picked, made small (a square up to `px`) and turned into a data URL: logos and card photos */
export function smallPicture(file, px = 256, type = "image/png") {
  return new Promise((ok) => {
    const r = new FileReader();
    r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, px / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext("2d"); if (type === "image/jpeg") { x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, c.width, c.height); } x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL(type, 0.85)); }; im.onerror = () => ok(""); im.src = r.result; };
    r.onerror = () => ok(""); r.readAsDataURL(file);
  });
}
