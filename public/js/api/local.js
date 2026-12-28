/* js/api/local.js: the data API, running in this browser on localStorage, seeded with demo data.
   Every function here has a Supabase twin listed in docs/HANDOFF.md (table, RPC or endpoint).
   Screens never touch storage: they import from js/api/index.js.
   The signed-in account is kept per tab (sessionStorage), so two tabs can be an organizer and a sponsor,
   and changes in one tab show up in the other (the "storage" event stands in for Supabase realtime). */
import { buildSeed } from "./seed.js";
import { cleanTelegram, telegramProblem } from "../ui/telegram.js";
import { PRICING, TRANSITIONS, REOPEN_DAYS, DEMO, CURRENCY, plan as planOf } from "../config.js";
import { clone, uid, ageDays, addDays } from "../lib/util.js";
import { evaluate, requestTotal } from "../lib/fit.js";
import { tiersOf, mainTier, tierTotal } from "../lib/tiers.js";

const KEY = "roksponsor.db.v4";
const SKEY = "roksponsor.session";
let db = null;
const listeners = new Set();

function load() {
  if (db) return db;
  try { db = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { db = null; }
  if (!db || db.version !== 4) { db = buildSeed(); persist(false); }
  return db;
}
function persist(notify = true) {
  localStorage.setItem(KEY, JSON.stringify(db));
  if (notify) listeners.forEach((f) => f());
}
addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  db = null; load();
  listeners.forEach((f) => f({ remote: true }));
});
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const fail = (message) => { const e = new Error(message); e.userMessage = message; throw e; };
const tick = () => new Promise((r) => setTimeout(r, 60));

/* ---------- session ---------- */
function sessionUserId() {
  return sessionStorage.getItem(SKEY) || localStorage.getItem(SKEY) || null;
}
function setSession(userId) {
  if (userId) { sessionStorage.setItem(SKEY, userId); localStorage.setItem(SKEY, userId); }
  else { sessionStorage.removeItem(SKEY); localStorage.removeItem(SKEY); }
}
function me() {
  load();
  const id = sessionUserId();
  const user = id && db.users.find((u) => u.id === id);
  if (!user) return null;
  const org = db.orgs.find((o) => o.id === user.orgId);
  return { user, org };
}
function need(role) {
  const m = me();
  if (!m) fail("Please sign in again.");
  if (role && m.user.role !== role) fail("This page is for " + (role === "sponsor" ? "sponsors" : "organizers") + ".");
  return m;
}
/* the Supabase access token the AI service checks; none in local mode */
export async function authToken() { return ""; }
export async function getSession() { const m = me(); return m ? clone({ user: publicUser(m.user), org: m.org }) : null; }
const publicUser = (u) => { const { password, ...rest } = u; return rest; };

async function signIn(email, password) {
  load(); await tick();
  const u = db.users.find((x) => x.email.toLowerCase() === String(email).trim().toLowerCase());
  if (!u) fail("No account with that email. Check it, or create an account.");
  if ((u.password || DEMO.password) !== password) fail("That password isn't right.");
  setSession(u.id); persist();
  return getSession();
}
export async function signInDemo(userId) {
  load();
  if (!db.users.some((u) => u.id === userId)) fail("That demo account is missing. Reset the demo.");
  setSession(userId); persist();
  return getSession();
}
export async function signInWithGoogle() { fail("Google sign-in works on the live site. In this demo, pick a demo account below."); }
export async function completeSignup() { fail("Finish setting up works on the live site."); }
export async function signOut() { setSession(null); persist(); }
export async function resetDemo() { const keep = sessionUserId(); db = buildSeed(); persist(); if (!db.users.some((u) => u.id === keep)) setSession(null); }
export async function listDemoAccounts() {
  load();
  return db.users.filter((u) => u.demo).map((u) => { const o = db.orgs.find((x) => x.id === u.orgId); return { userId: u.id, name: u.name, email: u.email, role: u.role, orgId: o.id, orgName: o.name, mark: o.mark, color: o.color }; });
}

/* ---------- profile and company ---------- */
export async function getOrg(id) { load(); return clone(db.orgs.find((o) => o.id === id) || null); }
export async function updateMyProfile({ name, telegramUsername, phone, currency }) {
  const { user, org } = need();
  if (currency) user.currency = currency === "KHR" ? "KHR" : "USD";
  if (name != null) user.name = String(name).trim() || user.name;
  if (telegramUsername != null) { const t = cleanTelegram(telegramUsername); if (t && telegramProblem(t)) fail(telegramProblem(t)); user.telegram.username = t; }
  if (phone != null) user.telegram.phone = String(phone).trim();
  if (org.contact) { org.contact.name = user.name; if (telegramUsername != null) org.contact.telegram = user.telegram.username; if (phone != null) org.contact.phone = user.telegram.phone; }
  persist(); return getSession();
}
export async function updateMyOrg(patch) {
  const { org } = need();
  const allowed = ["name", "short", "city", "kindLabel", "size", "about", "policy"];
  for (const k of allowed) if (k in patch) org[k] = patch[k];
  persist(); return clone(org);
}
/* files stay in the browser in demo mode (the mock AI reads them there) */
export async function uploadFile() { return null; }

/* ---------- events ---------- */
const enrichEvent = (e) => ({ ...e, org: db.orgs.find((o) => o.id === e.orgId) });
export async function listMyEvents() {
  const { org } = need("organizer");
  return clone(db.events.filter((e) => e.orgId === org.id && !e.deletedAt).sort((a, b) => (a.past ? 1 : 0) - (b.past ? 1 : 0) || String(a.start).localeCompare(String(b.start))).map((e) => {
    const reqs = db.requests.filter((r) => r.eventId === e.id);
    return { ...enrichEvent(e), requestCount: reqs.length, statuses: reqs.map((r) => r.status) };
  }));
}
export async function getEvent(id) { load(); const e = db.events.find((x) => x.id === id); return e ? clone(enrichEvent(e)) : null; }
/* the owner's Telegram username: required on an event and on a published listing; kept on the profile too */
function takeTelegram(m, raw, required, why) {
  const t = cleanTelegram(raw) || m.user.telegram.username || "";
  if (!t) { if (required) fail(`Add your Telegram username before you ${why}`); return; }
  const p = telegramProblem(t); if (p) fail(p);
  m.user.telegram.username = t; if (m.org.contact) { m.org.contact.telegram = t; m.org.contact.email = m.org.contact.email || m.user.email; }
}
export async function saveEvent(ev) {
  const m = need("organizer"), { org } = m;
  const clean = { ...ev }; delete clean.org;
  if (!String(clean.name || "").trim()) fail("Add the event name.");
  takeTelegram(m, clean.telegram, true, "save. Sponsors who open your event message you there."); delete clean.telegram;
  if (clean.id) {
    const i = db.events.findIndex((x) => x.id === clean.id);
    if (i < 0 || db.events[i].orgId !== org.id) fail("You can only edit your own events.");
    db.events[i] = { ...db.events[i], ...clean, updatedAt: Date.now() };
  } else {
    clean.id = uid("e-"); clean.orgId = org.id; clean.createdAt = Date.now(); clean.listed = true;
    db.events.push(clean);
  }
  persist(); return getEvent(clean.id);
}
/* the same rules as catalog.delete_event on the backend */
export async function getProposalLink() { return fail("This is demo mode, so the proposal file isn't kept. On the live site it opens here."); }
export async function deleteEvent(id) {
  const m = need("organizer"), ev = db.events.find((e) => e.id === id && e.orgId === m.org.id && !e.deletedAt);
  if (!ev) fail("That event isn't yours, or it's already deleted.");
  const reqs = db.requests.filter((r) => r.eventId === id), busy = reqs.filter((r) => ["sent", "opened", "talking", "agreed"].includes(r.status));
  if (busy.length) fail(`${[...new Set(busy.map((r) => db.orgs.find((o) => o.id === r.sponsorOrgId)?.name))].join(", ")} still ${busy.length === 1 ? "has" : "have"} an open request for this event. Withdraw or cancel first, then delete it.`);
  if (reqs.length) ev.deletedAt = Date.now(); else db.events = db.events.filter((e) => e !== ev);
  db.invites = db.invites.filter((i) => i.eventId !== id);
  const mine = db.drafts[m.org.id] || {}; for (const k of Object.keys(mine)) if (k.startsWith(id)) delete mine[k];
  persist(); return { deleted: true, kept: reqs.length };
}
/* events looking for sponsors (sponsor search and the home page) */
export async function listOpenEvents() {
  load();
  return clone(db.events.filter((e) => e.listed && !e.past && !e.deletedAt && !(e.start && e.start < new Date().toISOString().slice(0, 10))).map(enrichEvent));
}

/* ---------- listings ---------- */
const enrichListing = (l) => ({ ...l, org: db.orgs.find((o) => o.id === l.orgId) });
export async function listPublishedListings() { load(); return clone(db.listings.filter((l) => l.published).map(enrichListing)); }
export async function getListing(id) { load(); const l = db.listings.find((x) => x.id === id); return l ? clone(enrichListing(l)) : null; }
export async function getMyListing() { const { org } = need("sponsor"); const l = db.listings.find((x) => x.orgId === org.id); return l ? clone(enrichListing(l)) : null; }
export async function saveMyListing(listing, { publish } = {}) {
  const m = need("sponsor"), { org } = m;
  const clean = { ...listing }; delete clean.org;
  const crit = clean.criteria || [];
  if (crit.length && crit.reduce((s, c) => s + (Number(c.weight) || 0), 0) !== 100) fail("Scoring weights must add up to 100.");
  if (publish) {
    if (!String(clean.title || "").trim()) fail("Add a title in About before you publish.");
    if (!(clean.gives || []).length) fail("Add at least one thing you give before you publish.");
  }
  takeTelegram(m, clean.telegram, !!publish, "publish. Organizers who open your listing message you there."); delete clean.telegram;
  const i = db.listings.findIndex((x) => x.orgId === org.id);
  const next = { ...(i >= 0 ? db.listings[i] : { id: uid("l-"), orgId: org.id, closes: 30, past: [] }), ...clean, orgId: org.id, updatedAt: Date.now() };
  if (publish != null) next.published = !!publish;
  if (i >= 0) db.listings[i] = next; else db.listings.push(next);
  persist(); return getListing(next.id);
}

/* ---------- requests ---------- */
function enrichRequest(r) {
  const event = db.events.find((e) => e.id === r.eventId);
  const listing = db.listings.find((l) => l.id === r.listingId);
  const sponsor = db.orgs.find((o) => o.id === r.sponsorOrgId);
  const organizer = db.orgs.find((o) => o.id === r.orgId);
  return { ...r, tiers: tiersOf(r), event, listing: listing && { ...listing, org: sponsor }, sponsor, organizer, total: requestTotal(r), eval: event && listing ? evaluate(event, listing, r) : null,
    noReply: r.status === "sent" && ageDays(r.createdAt) > PRICING.credits.unopenedRefundDays };
}
const mine = (r, m) => (m.user.role === "sponsor" ? r.sponsorOrgId === m.org.id : r.orgId === m.org.id);
export async function listMyRequests() {
  const m = need();
  return clone(db.requests.filter((r) => mine(r, m)).sort((a, b) => b.updatedAt - a.updatedAt).map(enrichRequest));
}
export async function getRequest(id) {
  const m = need();
  const r = db.requests.find((x) => x.id === id);
  if (!r || !mine(r, m)) return null;
  return clone(enrichRequest(r));
}
export async function findRequestFor(eventId, listingId) {
  const m = need("organizer");
  const r = db.requests.find((x) => x.eventId === eventId && x.listingId === listingId && x.orgId === m.org.id && !["withdrawn"].includes(x.status));
  return r ? clone(r) : null;
}
/* ---------- credits (organizers) ---------- */
function walletOf(org) {
  if (!db.wallets[org.id]) db.wallets[org.id] = { fc: 0, ledger: [] };
  return db.wallets[org.id];
}
function addLedger(org, text, n) { const w = walletOf(org); w.fc = Math.max(0, w.fc + n); w.ledger.unshift({ at: Date.now(), text, n, bal: w.fc }); return w; }
/* a request the sponsor never opened within the refund window gives its credits back (a cron job, server side) */
function settleRefunds(org) {
  let changed = false;
  for (const r of db.requests) {
    if (r.orgId !== org.id || r.status !== "sent" || r.refunded || !r.paidFc) continue;
    if (ageDays(r.createdAt) > PRICING.credits.unopenedRefundDays) {
      const ev = db.events.find((e) => e.id === r.eventId), sp = db.orgs.find((o) => o.id === r.sponsorOrgId);
      addLedger(org, `Refund: ${sp.name} didn't open ${ev.name} in ${PRICING.credits.unopenedRefundDays} days`, r.paidFc);
      r.refunded = true; changed = true;
    }
  }
  if (changed) persist(false);
}
export async function getWallet() {
  const m = need();
  if (m.user.role !== "organizer") return null;
  settleRefunds(m.org);
  const w = walletOf(m.org);
  return clone({ fc: w.fc, ledger: w.ledger, perRequest: PRICING.credits.perRequest, requestsLeft: Math.floor(w.fc / PRICING.credits.perRequest) });
}
/* simulated payment: no card details are collected */
export async function buyPack(packId) {
  const m = need("organizer");
  const p = PRICING.credits.packs.find((x) => x.id === packId);
  if (!p) fail("Pick a pack.");
  await tick();
  addLedger(m.org, `Bought ${p.fc} FC for $${p.price}${p.bonus ? ` (+${p.bonus} bonus)` : ""}`, p.fc + p.bonus);
  persist(); return getWallet();
}

/* ---------- plan, billing and budget (sponsors) ---------- */
function billingOf(org) {
  if (!db.billing[org.id]) db.billing[org.id] = { plan: "explorer", next: null, renews: addDays(30), invoices: [] };
  return db.billing[org.id];
}
export async function getBilling() {
  const m = need("sponsor");
  const b = billingOf(m.org);
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const screened = db.requests.filter((r) => r.sponsorOrgId === m.org.id && r.createdAt >= monthStart.getTime()).length;
  return clone({ ...b, current: planOf(b.plan), upcoming: b.next ? planOf(b.next) : null, screened });
}
/* the switch happens on the renewal date; picking the current plan cancels a scheduled switch */
export async function schedulePlan(planId) {
  const m = need("sponsor");
  const b = billingOf(m.org);
  b.next = planId === b.plan ? null : planId;
  persist(); return getBilling();
}
/* budget for the period, set in My listing; "used" counts agreed and finished deals */
export async function getBudget(orgId) {
  load();
  const id = orgId || need("sponsor").org.id;
  const l = db.listings.find((x) => x.orgId === id);
  const b = (l && l.budget) || { period: "", cash: 0, inkind: 0 };
  const gives = (l && l.gives) || [];
  let usedCash = 0, usedInkind = 0;
  for (const r of db.requests) {
    if (r.sponsorOrgId !== id || !["agreed", "done"].includes(r.status)) continue;
    if (b.since && (r.agreed?.at || r.updatedAt) < b.since) continue;
    for (const i of r.items || []) {
      const cat = gives.find((g) => g.id === i.giveId)?.category;
      if (cat === "cash" || /^cash$/i.test(i.label)) usedCash += Number(i.value) || 0; else usedInkind += Number(i.value) || 0;
    }
  }
  const total = (Number(b.cash) || 0) + (Number(b.inkind) || 0);
  return { ...b, usedCash, usedInkind, total, left: Math.max(0, total - usedCash - usedInkind) };
}

export async function setBudget({ period, cash, inkind }) {
  const { org } = need("sponsor");
  const l = db.listings.find((x) => x.orgId === org.id);
  if (!l) fail("Set up your listing first, then add your budget.");
  l.budget = { period: String(period || "").trim() || "This quarter", cash: Math.max(0, Number(cash) || 0), inkind: Math.max(0, Number(inkind) || 0), since: (l.budget && l.budget.since) || Date.now() };
  persist(); return getBudget();
}

/* a request in progress, kept between step 1 (what you ask) and step 2 (review and send) */
const draftKey = (eventId, listingId) => `${eventId}|${listingId}`;
export async function getRequestDraft(eventId, listingId) { const m = need("organizer"); return clone((db.drafts[m.org.id] || {})[draftKey(eventId, listingId)] || null); }
export async function saveRequestDraft(eventId, listingId, draft, { manual = false } = {}) {
  const m = need("organizer");
  const savedAt = Date.now();
  db.drafts[m.org.id] = { ...(db.drafts[m.org.id] || {}), [draftKey(eventId, listingId)]: { ...draft, eventId, listingId, savedAt, ...(manual ? { manualAt: savedAt } : {}) } };
  persist(manual); return clone({ ...draft, savedAt });
}
/* drafts not sent yet, newest first, for My requests → Drafts */
export async function listMyDrafts() {
  const m = need("organizer");
  return clone(Object.values(db.drafts[m.org.id] || {}).map((d) => {
    const event = db.events.find((e) => e.id === d.eventId), listing = db.listings.find((l) => l.id === d.listingId);
    if (!event || !listing) return null;
    return { ...d, event, listing: { ...listing, org: db.orgs.find((o) => o.id === listing.orgId) }, total: tierTotal(mainTier(d)) };
  }).filter(Boolean).sort((a, b) => b.savedAt - a.savedAt));
}
export async function deleteDraft(eventId, listingId) {
  const m = need("organizer");
  if (db.drafts[m.org.id]) delete db.drafts[m.org.id][draftKey(eventId, listingId)];
  persist(); return true;
}

function notify(orgId, text, href) {
  db.notifications.unshift({ id: uid("n-"), orgId, text, href, at: Date.now(), read: false });
}
/* the single way a status changes (mirrors the set_request_status RPC): checks who may do it, records history, tells the other side */
function setStatusInternal(r, to, { by, source = "web", note = "" }) {
  const allowed = (TRANSITIONS[r.status] || {})[to];
  if (!allowed || !allowed.includes(by)) fail(`This request can't go from ${r.status} to ${to}.`);
  r.history.push({ from: r.status, to, at: Date.now(), by, source, note });
  r.status = to; r.updatedAt = Date.now();
}
export async function sendRequest(eventId, listingId) {
  const m = need("organizer");
  settleRefunds(m.org);
  const w = walletOf(m.org), cost = PRICING.credits.perRequest;
  if (w.fc < cost) fail(`Sending costs ${cost} FC and you have ${w.fc}. Top up in Credits; your request is saved.`);
  const draft = (db.drafts[m.org.id] || {})[draftKey(eventId, listingId)];
  if (!draft) fail("This request has no details yet. Go back to step 1.");
  const listing = db.listings.find((l) => l.id === listingId);
  if (!listing || !listing.published) fail("This sponsor isn't taking requests right now.");
  const tiers = (draft.tiers || []).filter((t) => (t.items || []).length);
  const main = tiers.find((t) => t.main) || tiers[0];
  if (!main) fail("Ask for at least one thing in your tier.");
  tiers.forEach((t) => (t.main = t === main));
  takeTelegram(m, draft.telegram, true, "send, so the sponsor can reach you.");
  const ev = db.events.find((e) => e.id === eventId);
  const r = {
    id: uid("r-"), eventId, listingId, orgId: m.org.id, sponsorOrgId: listing.orgId,
    tiers, items: main.items, returns: main.returns, answers: draft.answers || {}, note: draft.note || "", currency: draft.currency || m.user.currency || CURRENCY.default,
    telegram: m.user.telegram.username, phone: draft.phone || "",
    files: draft.files || [], agreed: null, report: null, decline: null, paidFc: cost,
    createdAt: Date.now(), updatedAt: Date.now(), status: "sent",
    history: [{ from: null, to: "sent", at: Date.now(), by: "organizer", source: "web" }],
  };
  db.requests.push(r);
  addLedger(m.org, `Sent to ${db.orgs.find((o) => o.id === listing.orgId).name}: ${ev.name}`, -cost);
  if (draft.phone) m.user.telegram.phone = draft.phone;
  delete db.drafts[m.org.id][draftKey(eventId, listingId)];
  notify(listing.orgId, `New request: ${ev.name} from ${m.org.name}.`, `#/inbox/${r.id}`);
  persist(); return getRequest(r.id);
}
function own(id, role) {
  const m = need(role);
  const r = db.requests.find((x) => x.id === id);
  if (!r || !mine(r, m)) fail("That request isn't yours.");
  return { m, r, ev: db.events.find((e) => e.id === r.eventId) };
}
/* set automatically when the sponsor opens a request; the organizer is told */
export async function markOpened(id) {
  const { m, r, ev } = own(id, "sponsor");
  if (r.status !== "sent") return getRequest(id);
  setStatusInternal(r, "opened", { by: "system", source: "system" });
  notify(r.orgId, `${m.org.name} opened your request for ${ev.name}.`, `#/requests/${r.id}`);
  persist(); return getRequest(id);
}
/* "I'm interested": the request moves to Talking and the sponsor messages the organizer on Telegram */
export async function startTalk(id, firstMessage) {
  const { m, r, ev } = own(id, "sponsor");
  setStatusInternal(r, "talking", { by: "sponsor", source: "web", note: "Sponsor messaged on Telegram" });
  r.talkMode = "link"; r.firstMessage = firstMessage || "";
  notify(r.orgId, `${m.org.name} is interested in your request for ${ev.name}.`, `#/requests/${r.id}`);
  persist();
  const tg = r.telegram || db.orgs.find((o) => o.id === r.orgId)?.contact?.telegram || "";
  return { mode: "link", url: tg ? `https://t.me/${tg}` : null };
}
/* the agreed terms are the tier both sides talked about: no retyping */
export async function markAgreed(id, { tierId } = {}) {
  const m = need(); const { r, ev } = own(id);
  const by = m.user.role;
  const tiers = tiersOf(r), t = tiers.find((x) => x.id === tierId) || mainTier({ tiers });
  setStatusInternal(r, "agreed", { by, source: "web", note: tiers.length > 1 ? `Tier: ${t.name}` : "" });
  r.agreed = { tierId: t.id, tierName: t.name, total: tierTotal(t), by, at: Date.now() };
  if (!t.main) { r.tiers = tiers.map((x) => ({ ...x, main: x.id === t.id })); r.items = t.items; r.returns = t.returns; }
  const other = by === "sponsor" ? r.orgId : r.sponsorOrgId;
  notify(other, `${m.org.name} marked “We've agreed” for ${ev.name}. Check the terms, or undo if that's wrong.`, by === "sponsor" ? `#/requests/${r.id}` : `#/inbox/${r.id}`);
  persist(); return getRequest(id);
}
export async function undoAgreed(id) {
  const m = need(); const { r, ev } = own(id);
  const by = m.user.role;
  setStatusInternal(r, "talking", { by, source: "web", note: "Undo: not agreed yet" });
  r.agreed = null;
  notify(by === "sponsor" ? r.orgId : r.sponsorOrgId, `${m.org.name} undid “We've agreed” for ${ev.name}. You're back to talking.`, by === "sponsor" ? `#/requests/${r.id}` : `#/inbox/${r.id}`);
  persist(); return getRequest(id);
}
export async function sendReport(id, report) {
  const { m, r, ev } = own(id, "organizer");
  if (!String(report.summary || "").trim()) fail("Add a short summary before you send.");
  setStatusInternal(r, "done", { by: "organizer", source: "web" });
  r.report = { ...report, sentAt: Date.now() };
  notify(r.sponsorOrgId, `${m.org.name} sent the report for ${ev.name}. It's done.`, `#/inbox/${r.id}`);
  persist(); return getRequest(id);
}
export async function declineRequest(id, text) {
  const { m, r, ev } = own(id, "sponsor");
  setStatusInternal(r, "not_a_fit", { by: "sponsor", source: "web" });
  r.decline = { text: String(text || "").trim(), at: Date.now() };
  notify(r.orgId, `${m.org.name} said your request for ${ev.name} isn't a fit this time.`, `#/requests/${r.id}`);
  persist(); return getRequest(id);
}
export async function reopenRequest(id) {
  const { m, r, ev } = own(id, "sponsor"), said = [...r.history].reverse().find((h) => h.to === "not_a_fit");
  if (r.status !== "not_a_fit") fail("There's no “not a fit” to undo on this request.");
  if (ev.deletedAt) fail("The organizer removed this event, so it can't be opened again.");
  if (ev.start && ev.start <= new Date().toISOString().slice(0, 10)) fail("This event has already started, so it can't be opened again.");
  if (r.history.some((h) => h.to === "talking")) fail("You stopped talking about this one, so it can't be opened again.");
  if (Date.now() - (said?.at || r.updatedAt) > REOPEN_DAYS * 864e5) fail(`You can undo “Not a fit” for ${REOPEN_DAYS} days. That time has passed.`);
  setStatusInternal(r, "opened", { by: "sponsor", source: "web", note: "Undo: open again" });
  r.decline = null;
  notify(r.orgId, `${m.org.name} opened your request for ${ev.name} again. They're taking another look.`, `#/requests/${r.id}`);
  persist(); return getRequest(id);
}
export async function withdrawRequest(id) {
  const { m, r, ev } = own(id, "organizer");
  setStatusInternal(r, "withdrawn", { by: "organizer", source: "web" });
  notify(r.sponsorOrgId, `${m.org.name} withdrew their request for ${ev.name}.`, `#/inbox/${r.id}`);
  persist(); return getRequest(id);
}

/* ---------- invites (sponsor → organizer) ---------- */
export async function inviteOrganizer(eventId) {
  const m = need("sponsor");
  const ev = db.events.find((e) => e.id === eventId);
  const listing = db.listings.find((l) => l.orgId === m.org.id);
  if (!ev || !listing) fail("Publish your listing first.");
  if (!db.invites.some((i) => i.eventId === eventId && i.sponsorOrgId === m.org.id)) db.invites.push({ id: uid("i-"), eventId, sponsorOrgId: m.org.id, at: Date.now() });
  notify(ev.orgId, `${m.org.name} invited you to send a request for ${ev.name}.`, `#/listing/${listing.id}?event=${ev.id}`);
  persist(); return true;
}
export async function listMyInvites() {
  const m = need();
  return clone(db.invites.filter((i) => (m.user.role === "sponsor" ? i.sponsorOrgId === m.org.id : db.events.some((e) => e.id === i.eventId && e.orgId === m.org.id))));
}

/* ---------- notifications (in-app now; Telegram later) ---------- */
export async function listNotifications() { const m = me(); if (!m) return []; return clone(db.notifications.filter((n) => n.orgId === m.org.id).slice(0, 20)); }
export async function markNotificationsRead() { const m = me(); if (!m) return; db.notifications.forEach((n) => { if (n.orgId === m.org.id) n.read = true; }); persist(); }

/* ---------- AI agents: demo stand-ins for the backend's matching and follow-up agents ----------
   Live, the worker finds these on its own (backend/app/agents). Here they're worked out when the screen asks. */
const FOLLOW_UP_DAYS = 4;
export async function listSuggestions() {
  const m = need(); await tick();
  const st = (db.agentState ||= { suggestions: {}, approvals: {} }).suggestions;
  const taken = new Set(db.requests.filter((r) => r.status !== "withdrawn").map((r) => `${r.eventId}:${r.listingId}`));
  let pairs = [];
  if (m.user.role === "organizer") {
    const mine = (await listMyEvents()).filter((e) => e.listed !== false && !e.past);
    const listings = await listPublishedListings();
    pairs = mine.flatMap((ev) => listings.map((l) => ({ ev, l, kind: "listing_for_event" })));
  } else {
    const l = await getMyListing();
    if (l && l.published) pairs = (await listOpenEvents()).filter((ev) => ev.orgId !== m.org.id).map((ev) => ({ ev, l, kind: "event_for_listing" }));
  }
  const out = [];
  for (const { ev, l, kind } of pairs) {
    const key = `${ev.id}:${l.id}`;
    if (taken.has(key) || st[key] === "dismissed") continue;
    const e = evaluate(ev, l);
    if (!["Strong", "Good"].includes(e.band) || !(e.needMatch > 0)) continue;
    const score = Math.min(100, Math.round((e.total ? (e.meets / e.total) * 100 : 50) + e.needMatch * 8));
    const reason = kind === "listing_for_event"
      ? `${l.org?.short || l.org?.name} gives what ${ev.name} needs, and it meets ${e.meets} of ${e.total} of their checks.`
      : `${ev.name} needs what you give, and it meets ${e.meets} of ${e.total} of your checks.`;
    out.push({ id: "s-" + key, kind, eventId: ev.id, listingId: l.id, score, band: e.band, similarity: null, reason, status: st[key] || "new",
      createdAt: Date.now(), event: ev, listing: l, organizer: ev.org || null });
  }
  return clone(out.sort((a, b) => b.score - a.score).slice(0, 6));
}
export async function setSuggestionStatus(id, status) {
  need(); (db.agentState ||= { suggestions: {}, approvals: {} }).suggestions[String(id).replace(/^s-/, "")] = status;
  persist(); return true;
}
function quietRequests(m) {
  const st = (db.agentState ||= { suggestions: {}, approvals: {} }).approvals;
  return db.requests.filter((r) => r.orgId === m.org.id && ["sent", "opened"].includes(r.status) && (r.nudges || 0) < 2 && !(r.status === "sent" && Date.now() - r.createdAt > PRICING.credits.unopenedRefundDays * 864e5)
    && Date.now() - r.updatedAt > FOLLOW_UP_DAYS * 864e5 && !(st[r.id] && Date.now() - st[r.id] < FOLLOW_UP_DAYS * 864e5));
}
function followUpText(r) {
  const ev = db.events.find((e) => e.id === r.eventId), sp = db.orgs.find((o) => o.id === r.sponsorOrgId);
  const seen = r.status === "opened" ? "opened your request" : "had a chance to look at our request";
  const when = ev?.start ? ` The event is on ${new Date(ev.start).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}, so we're planning the details now.` : "";
  return { text: `Hi ${sp?.name}, we wanted to check whether you've ${seen} for ${ev?.name}.${when} Happy to answer any questions or adjust the package.`,
    reason: `${sp?.name} hasn't ${r.status === "opened" ? "replied" : "opened it"} in ${Math.floor((Date.now() - r.updatedAt) / 864e5)} days.`, sponsor: sp?.name, event: ev?.name };
}
export async function listApprovals() {
  const m = need(); await tick();
  if (m.user.role !== "organizer") return [];
  return clone(quietRequests(m).map((r) => ({ id: "a-" + r.id, kind: "follow_up", requestId: r.id, status: "pending", ...followUpText(r), createdAt: Date.now() })));
}
export async function approveFollowUp(id, text) {
  const m = need("organizer");
  const r = db.requests.find((x) => x.id === String(id).replace(/^a-/, "") && x.orgId === m.org.id);
  if (!r || !["sent", "opened"].includes(r.status)) fail("The sponsor has already answered, so this follow-up wasn't sent.");
  const final = String(text ?? followUpText(r).text).trim();
  if (!final) fail("Write the message first.");
  r.nudges = (r.nudges || 0) + 1; r.lastNudgeAt = Date.now();
  r.history.push({ from: r.status, to: r.status, at: Date.now(), by: "organizer", source: "web", note: "Follow-up sent: " + final.slice(0, 300), followUp: true });
  (db.agentState ||= { suggestions: {}, approvals: {} }).approvals[r.id] = Date.now();
  notify(r.sponsorOrgId, `Follow-up from ${m.org.name} about ${db.events.find((e) => e.id === r.eventId)?.name}: ${final.slice(0, 200)}`, `#/inbox/${r.id}`);
  persist(); return true;
}
export async function dismissFollowUp(id) {
  need("organizer");
  (db.agentState ||= { suggestions: {}, approvals: {} }).approvals[String(id).replace(/^a-/, "")] = Date.now();
  persist(); return true;
}

/* ---------- the new design's steps: on the live site only (backend services/offers.py and payments.py) ---------- */
const liveOnly = () => { const e = new Error("This works on the live site."); e.userMessage = "This works on the live site, with the backend."; throw e; };
export async function sendOffer() { liveOnly(); }
export async function sayYes(id) { return markAgreed(id); }
export async function stopTalking(id, words) { const r = await getRequest(id); return r && (await getSession())?.user?.role === "sponsor" ? declineRequest(id, words) : withdrawRequest(id); }
export async function confirmReport(id) { return getRequest(id); }
export async function askMoreInReport() { liveOnly(); }
export async function createPayment() { liveOnly(); }
export async function getPayment() { liveOnly(); }
export async function testPayment() { liveOnly(); }
export async function uninviteOrganizer() { return true; }
export async function inviteTeammate() { liveOnly(); }
export async function changeTeammate() { liveOnly(); }
export async function answerInvite() { return true; }
export async function changeEvent() { liveOnly(); }
export async function answerNewDate() { liveOnly(); }
