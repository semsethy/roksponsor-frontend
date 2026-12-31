/* js/api/http.js: the data API on the RokSponsor backend (FastAPI). Same exports and return shapes as local.js (the
   reference), so screens don't change. Every read and write is a call to /api/v1/… (Vercel forwards /api to the
   backend), and the backend decides what each person may see and do.
   Sign-in: Supabase Auth on the live site (the browser keeps the session); in local development (DEV_AUTH) the backend
   signs demo accounts in itself. Files go to the org's own folder in Supabase Storage (or the backend's disk locally).
   Live updates: the browser polls /v1/changes every 15 seconds and when the tab comes back into view. */
import { PRICING, plan as planOf, DEMO } from "../config.js";
import { clone } from "../lib/util.js";
import { evaluate, requestTotal } from "../lib/fit.js";
import { tiersOf, mainTier, tierTotal } from "../lib/tiers.js";

let cfg = {};
let sb = null;              // Supabase client (sign-in and file uploads only)
let devToken = null;        // local development token
let me = null;              // { user, org }
let stamp = null, poller = null;
const listeners = new Set();
const emit = (info) => listeners.forEach((f) => { try { f(info); } catch (e) { console.error(e); } });
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

const fail = (message) => { const e = new Error(message); e.userMessage = message; throw e; };
const ms = (v) => (v ? Date.parse(v) : null);
const DEV_KEY = "rs.devToken";

/* ---------- start-up (called once by api/index.js with /api/config) ---------- */
export async function init(c) {
  cfg = c || {};
  if (cfg.devAuth) {
    try { devToken = localStorage.getItem(DEV_KEY); } catch { devToken = null; }
  } else {
    if (!window.supabase) await new Promise((ok, no) => { const s = document.createElement("script"); s.src = "vendor/supabase.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
    // PKCE: after Google sign-in, Supabase sends people back with ?code=… (not #access_token=…), which leaves the hash routes alone
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } });
    await sb.auth.getSession();   // waits until a ?code=… from Google has been swapped for a session
    if (/[?&](code|error)=/.test(location.search)) {
      const err = new URLSearchParams(location.search).get("error_description");
      history.replaceState(null, "", location.pathname + (location.hash || "#/"));
      if (err) setTimeout(() => alert("Google sign-in didn't finish: " + err), 0);
    }
    sb.auth.onAuthStateChange(async (event) => {
      if (event === "SIGNED_OUT") { me = null; if (!signingOut) emit({ remote: true }); }   // our own sign-out goes home by itself
      if (event === "PASSWORD_RECOVERY") {   // they came back from the reset email
        const pw = prompt("Choose a new password (at least 8 characters)");
        if (pw && pw.length >= 8) { const { error } = await sb.auth.updateUser({ password: pw }); alert(error ? error.message : "Password changed. You're signed in."); }
      }
    });
  }
  await loadMe().catch(() => null);
  startPolling();
}

/* ---------- calling the backend ---------- */
export async function authToken() {
  if (cfg.devAuth) return devToken || "";
  const { data: { session } } = await sb.auth.getSession();
  return session?.access_token || "";
}
async function call(method, path, body, { quiet401 = false } = {}) {
  const token = await authToken();
  let r;
  try {
    r = await fetch("/api" + path, { method, headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined, cache: "no-store" });
  } catch { fail("RokSponsor can't reach the server. Check your connection and try again."); }
  const out = await r.json().catch(() => ({}));
  if (r.status === 401 && !quiet401) { me = null; fail(out.error || "Please sign in again."); }
  if (!r.ok) fail(out.error || "That didn't work. Try again.");
  return out;
}
const get = (p, o) => call("GET", p, undefined, o);
const post = (p, b = {}) => call("POST", p, b);

/* ---------- mapping rows ↔ the shapes screens use ---------- */
const orgFrom = (o) => o && ({
  id: o.id, kind: o.kind, name: o.name, short: o.short || o.name, mark: o.mark, color: o.color, kindLabel: o.kind_label || "", size: o.size || "",
  city: o.city || "", about: o.about || "", cover: o.cover || "", web: o.web || "", logo: o.logo || "", replyDays: o.reply_days, delivered: o.delivered || 0, policy: o.policy || null,
  team: o.team || [], demo: !!o.demo, createdAt: ms(o.created_at),
  contact: { name: o.contact_public?.name || "", role: o.contact_public?.role || "", telegram: o.org_contacts?.telegram || "", phone: o.org_contacts?.phone || "", email: o.org_contacts?.email || "" },
});
const userFrom = (p) => ({
  id: p.id, email: p.email, role: p.role, name: p.name, orgId: p.org_id, currency: p.currency || "USD", demo: !!p.demo, createdAt: ms(p.created_at),
  telegram: { username: p.telegram_username || "", phone: p.phone || "" },
});
const eventFrom = (e) => e && ({
  id: e.id, orgId: e.org_id, name: e.name, type: e.type || "", description: e.description || "", city: e.city || "", venue: e.venue || "",
  dateKind: e.date_kind || "one", start: e.start_date || "", end: e.end_date || "", guests: e.guests ?? "", guestsLast: e.guests_last ?? "",
  audience: e.audience || "", age: e.age || "", cover: e.cover || "", needs: e.needs || [], offers: e.offers || [], tiers: e.tiers || [], proposal: e.proposal || null,
  packageNote: e.package_note || "", taken: e.taken || {},
  fields: e.fields || {}, extra: e.extra || [], photos: e.photos || [], listed: e.listed !== false, past: !!e.past, demo: !!e.demo, locked: e.locked || null,
  createdAt: ms(e.created_at), updatedAt: ms(e.updated_at), ...(e.org ? { org: orgFrom(e.org) } : {}),
});
const intOrNull = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Math.round(Number(v)));
const eventTo = (e) => ({
  name: String(e.name || "").trim(), type: e.type || null, description: e.description || null, city: e.city || null, venue: e.venue || null,
  date_kind: ["one", "range", "not_fixed"].includes(e.dateKind) ? e.dateKind : e.start ? (e.end && e.end !== e.start ? "range" : "one") : "not_fixed",
  start_date: e.start || null, end_date: e.end || e.start || null, guests: intOrNull(e.guests), guests_last: intOrNull(e.guestsLast),
  audience: e.audience || null, age: e.age || null, cover: e.cover || null, needs: e.needs || [], offers: e.offers || [], tiers: e.tiers || [], proposal: e.proposal || null,
  fields: e.fields || {}, extra: e.extra || [], photos: e.photos || [], listed: e.listed !== false,
});
const listingFrom = (l) => l && ({
  id: l.id, orgId: l.org_id, title: l.title || "", about: l.about || "", objective: l.objective || "", closes: l.closes_days ?? 30,
  published: !!l.published, publishedAt: ms(l.published_at), gives: l.gives || [], wants: l.wants || [], requirements: l.requirements || [],
  criteria: l.criteria || [], tiers: l.tiers || [], past: l.past || [], demo: !!l.demo, locked: l.locked || null, updatedAt: ms(l.updated_at), ...(l.org ? { org: orgFrom(l.org) } : {}),
});
const listingTo = (l) => ({
  title: String(l.title || ""), about: l.about || null, objective: l.objective || null, closes_days: Number(l.closes) || 30,
  gives: l.gives || [], wants: l.wants || [], requirements: l.requirements || [], criteria: l.criteria || [], tiers: l.tiers || [], past: l.past || [],
});
const histFrom = (h) => ({ from: h.from_status, to: h.to_status, followUp: h.from_status === h.to_status, at: ms(h.at), by: h.by_side, source: h.source, note: h.note || "" });
function requestFrom(r) {
  const event = eventFrom(r.event), sponsor = orgFrom(r.sponsor), organizer = orgFrom(r.organizer);
  const listing = r.listing ? { ...listingFrom(r.listing), org: sponsor } : null;
  const base = {
    id: r.id, eventId: r.event_id, listingId: r.listing_id, orgId: r.org_id, sponsorOrgId: r.sponsor_org_id, status: r.status,
    tiers: r.tiers || [], items: r.items || [], returns: r.returns || [], answers: r.answers || {}, note: r.note || "", currency: r.currency || "USD",
    telegram: r.contact?.telegram || "", phone: r.contact?.phone || "", files: r.files || [], paidFc: r.paid_fc || 0, refunded: !!r.refunded,
    talkMode: r.talk_mode || null, firstMessage: r.first_message || "", agreed: r.agreed || null, report: r.report || null, decline: r.decline || null,
    demo: !!r.demo, createdAt: ms(r.created_at), updatedAt: ms(r.updated_at), screening: r.screening || null,
    nudges: r.nudges || 0, lastNudgeAt: ms(r.last_nudge_at),
    offer: r.offer || null, change: r.change || null, remindedAt: ms(r.reminded_at), returnedAt: ms(r.returned_at),
    history: (r.history || []).map(histFrom).sort((a, b) => a.at - b.at),
  };
  return { ...base, tiers: tiersOf(base), event, listing, sponsor, organizer, total: requestTotal(base),
    eval: event && listing ? evaluate(event, listing, base) : null,
    noReply: base.status === "sent" && Date.now() - base.createdAt > PRICING.credits.unopenedRefundDays * 864e5 };
}

/* ---------- session ---------- */
let loading = null;   // one /v1/me at a time: every caller waiting for the session shares it
function loadMe() {
  if (loading) return loading;
  loading = (async () => {
    if (!(await authToken())) { me = null; return null; }
    try {
      const s = await get("/v1/me", { quiet401: true });
      me = s.needsOnboarding
        ? { user: { id: null, role: null, name: s.name || "", email: s.email || "", telegram: { username: "" } }, org: null, needsOnboarding: true }
        : { user: userFrom(s.profile), org: orgFrom(s.org) };
    } catch { me = null; }
    return me;
  })().finally(() => { loading = null; });
  return loading;
}
async function need(role) {
  const m = me || (await loadMe());
  if (!m) fail("Please sign in again.");
  if (role && m.user.role !== role) fail("This page is for " + (role === "sponsor" ? "sponsors" : "organizers") + ".");
  return m;
}
export async function getSession() { const m = me || (await loadMe()); return m ? clone(m) : null; }
const after = async () => { me = null; stamp = null; await loadMe(); emit({}); return getSession(); };

/* email + password is used only by the demo accounts; people sign in with Google */
async function signIn(email, password) {
  if (cfg.devAuth) {
    const out = await post("/v1/auth/dev-sign-in", { email: String(email).trim(), password });
    devToken = out.access_token; try { localStorage.setItem(DEV_KEY, devToken); } catch { /* private mode */ }
    return after();
  }
  const { error } = await sb.auth.signInWithPassword({ email: String(email).trim(), password });
  if (error) fail(/invalid login/i.test(error.message) ? "That demo account isn't set up on this site." : error.message);
  return after();
}
/* Google is the only way in: Supabase opens Google's sign-in, then sends the person back here. Someone new then picks
   organizer or sponsor and names their organization in the "Tell us about you" pop-up (#/welcome). */
export async function signInWithGoogle({ role } = {}) {
  if (cfg.devAuth) fail("Google sign-in works on the live site. Locally, use a demo account.");
  try { if (role) sessionStorage.setItem("rs.signupRole", role); sessionStorage.setItem("rs.afterSignIn", "1"); } catch { /* private mode */ }
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/", queryParams: { prompt: "select_account" } } });
  if (error) { try { sessionStorage.removeItem("rs.afterSignIn"); } catch { /* ignore */ } fail(/provider is not enabled/i.test(error.message) ? "Google sign-in isn't switched on yet on this site." : error.message); }
}
export async function completeSignup({ role, orgName, name }) {
  const out = await post("/v1/onboarding", { role, orgName: String(orgName || "").trim(), name: String(name || "").trim() });
  try { sessionStorage.removeItem("rs.signupRole"); } catch { /* ignore */ }
  void out;
  return after();
}

let signingOut = false;
export async function signOut() {
  signingOut = true;
  try {
    if (cfg.devAuth) { devToken = null; try { localStorage.removeItem(DEV_KEY); } catch { /* ignore */ } }
    else await sb.auth.signOut({ scope: "local" }).catch(() => {});   // this browser only; a network hiccup can't keep them signed in
  } finally { me = null; stamp = null; signingOut = false; }
  emit({});
}

/* demo accounts exist only if the seed ran and settings.demo_accounts is on; they share the published demo password */
let demoList = null;
export async function listDemoAccounts() {
  try { demoList = await get("/v1/demo-accounts"); } catch { demoList = []; }
  return demoList.map((d) => ({ userId: d.demo_key, name: d.name, email: d.email, role: d.role, orgId: d.org_id, orgName: d.org_name, mark: d.mark, color: d.color }));
}
export async function signInDemo(userId) {
  if (!demoList) await listDemoAccounts();
  const d = (demoList || []).find((x) => x.demo_key === userId);
  if (!d) fail("Demo accounts aren't set up on this site.");
  if (!cfg.devAuth) await sb.auth.signOut();
  return signIn(d.email, DEMO.password);
}
export async function resetDemo() { fail("Reset isn't available here. Run the seed script again to restore the demo data."); }

/* ---------- profile and company (the Telegram username lives on the profile) ---------- */
export async function getOrg(id) { return orgFrom(await get(`/v1/orgs/${encodeURIComponent(id)}`)); }
export async function updateMyProfile(patch) { await need(); await call("PATCH", "/v1/me", patch); return after(); }
export async function updateMyOrg(patch) { await need(); await call("PATCH", "/v1/org", patch); await after(); return clone(me.org); }
/* files go to the org's own folder: the private `files` bucket in Supabase Storage (the backend reads them from there) */
export async function uploadFile(file, kind = "files") {
  const m = await need();
  if (cfg.devAuth) {
    const fd = new FormData(); fd.append("file", file, file.name || "file"); fd.append("kind", kind);
    const r = await fetch("/api/v1/files", { method: "POST", headers: { Authorization: `Bearer ${devToken}` }, body: fd });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) fail(out.error || "Couldn't upload the file.");
    return out;
  }
  const safe = String(file.name || "file").replace(/[^\w.\-]+/g, "-").slice(-80);
  const path = `${m.org.id}/${kind}/${Date.now()}-${safe}`;
  const { error } = await sb.storage.from("files").upload(path, file, { upsert: false, contentType: file.type || undefined });
  if (error) fail(error.message);
  return { path, name: file.name, size: file.size };
}

/* ---------- events ---------- */
export async function listMyEvents() {
  await need("organizer");
  return (await get("/v1/events/mine")).map((e) => ({ ...eventFrom(e), requestCount: (e.requests || []).length, statuses: (e.requests || []).map((r) => r.status) }))
    .sort((a, b) => (a.past ? 1 : 0) - (b.past ? 1 : 0) || String(a.start).localeCompare(String(b.start)));
}
export async function getEvent(id) { return eventFrom(await get(`/v1/events/${encodeURIComponent(id)}`)); }
export async function saveEvent(ev) {
  await need("organizer");
  if (!String(ev.name || "").trim()) fail("Add the event name.");
  const saved = eventFrom(await post("/v1/events", ev));
  me = null; emit({}); return saved;   // the Telegram username was saved to the profile too
}
export async function deleteEvent(id) { await need("organizer"); const out = await call("DELETE", `/v1/events/${encodeURIComponent(id)}`); emit({}); return out; }
export async function getProposalLink(id) { await need(); return get(`/v1/events/${encodeURIComponent(id)}/proposal`); }
export async function listOpenEvents() { return (await get("/v1/events/open")).map(eventFrom); }

/* ---------- listings ---------- */
export async function listPublishedListings() { return (await get("/v1/listings")).map(listingFrom); }
export async function getListing(id) { return listingFrom(await get(`/v1/listings/${encodeURIComponent(id)}`)); }
export async function getMyListing() { await need("sponsor"); return listingFrom(await get("/v1/listings/mine")); }
export async function saveMyListing(listing, { publish } = {}) {
  await need("sponsor");
  const crit = listing.criteria || [];
  if (crit.length && crit.reduce((s, c) => s + (Number(c.weight) || 0), 0) !== 100) fail("Scoring weights must add up to 100.");
  const saved = listingFrom(await call("PUT", "/v1/listings/mine", { listing, publish: publish == null ? null : !!publish }));
  me = null; emit({}); return saved;
}

/* ---------- requests ---------- */
export async function listMyRequests() { await need(); return (await get("/v1/requests")).map(requestFrom); }
export async function getRequest(id) { await need(); const r = await get(`/v1/requests/${encodeURIComponent(id)}`); return r ? requestFrom(r) : null; }
export async function findRequestFor(eventId, listingId) {
  await need("organizer");
  const r = await get(`/v1/requests/find?event=${encodeURIComponent(eventId)}&listing=${encodeURIComponent(listingId)}`);
  return r ? { id: r.id, status: r.status, eventId: r.event_id, listingId: r.listing_id } : null;
}

/* ---------- credits (organizers) ---------- */
export async function getWallet() {
  const m = await need();
  if (m.user.role !== "organizer") return null;
  const w = await get("/v1/wallet");
  return { fc: w.fc, ledger: w.ledger.map((l) => ({ at: ms(l.at), text: l.text, n: l.n, bal: l.balance, requestId: l.request_id || null })), perRequest: w.perRequest, requestsLeft: w.requestsLeft };
}
/* payments (backend services/payments.py): KHQR or card. In test mode the page's test buttons stand in for the bank. */
export async function createPayment(body) { await need(); return post("/v1/payments", body); }
export async function getPayment(id) { await need(); return get(`/v1/payments/${encodeURIComponent(id)}`); }
export async function testPayment(id, ok) { await need(); const out = await post(`/v1/payments/${encodeURIComponent(id)}/test`, { ok: !!ok }); emit({}); return out; }
export async function buyPack(packId) { await need("organizer"); await post("/v1/wallet/buy", { packId }); emit({}); return getWallet(); }

/* ---------- plan, billing and budget (sponsors) ---------- */
const billingFrom = (b) => ({ plan: b.plan, next: b.next_plan, renews: b.renews_on, team: b.team ?? 1, listings: b.listings ?? 0, invoices: (b.invoices || []).map((i) => ({ at: ms(i.at), plan: i.plan, amount: Number(i.amount), status: i.status, receipt: i.receipt || null })),
  current: planOf(b.plan), upcoming: b.next_plan ? planOf(b.next_plan) : null, screened: b.screened || 0 });
export async function getBilling() { await need("sponsor"); return billingFrom(await get("/v1/billing")); }
export async function schedulePlan(planId) { await need("sponsor"); const b = billingFrom(await post("/v1/billing/plan", { planId })); emit({}); return b; }
const budgetFrom = (b) => ({ ...b, since: ms(b.since) });
export async function getBudget() { await need("sponsor"); return budgetFrom(await get("/v1/budget")); }
export async function setBudget(b) { await need("sponsor"); const out = budgetFrom(await call("PUT", "/v1/budget", b)); emit({}); return out; }

/* ---------- drafts ---------- */
const pair = (e, l) => `${encodeURIComponent(e)}/${encodeURIComponent(l)}`;
export async function getRequestDraft(eventId, listingId) {
  await need("organizer");
  const d = await get(`/v1/drafts/${pair(eventId, listingId)}`);
  return d ? { ...d.draft, eventId, listingId, savedAt: ms(d.updated_at) } : null;
}
export async function saveRequestDraft(eventId, listingId, draft, { manual = false } = {}) {
  await need("organizer");
  const savedAt = Date.now();
  const clean = { ...draft, eventId, listingId, savedAt, ...(manual ? { manualAt: savedAt } : {}) };
  await call("PUT", `/v1/drafts/${pair(eventId, listingId)}`, { draft: clean });
  if (manual) emit({});
  return clone({ ...draft, savedAt });
}
export async function listMyDrafts() {
  await need("organizer");
  return (await get("/v1/drafts")).filter((d) => d.event && d.listing).map((d) => ({ ...d.draft, eventId: d.event_id, listingId: d.listing_id, savedAt: ms(d.updated_at),
    event: eventFrom(d.event), listing: listingFrom(d.listing), total: tierTotal(mainTier(d.draft)) }));
}
export async function deleteDraft(eventId, listingId) { await need("organizer"); await call("DELETE", `/v1/drafts/${pair(eventId, listingId)}`); emit({}); return true; }

/* ---------- the request loop: every move is checked by the backend ---------- */
const act = async (id, action, body = {}) => { const r = requestFrom(await post(`/v1/requests/${encodeURIComponent(id)}/${action}`, body)); emit({}); return r; };
export async function sendRequest(eventId, listingId) {
  await need("organizer");
  const r = requestFrom(await post("/v1/requests", { eventId, listingId }));
  me = null; emit({}); return r;
}
export async function markOpened(id) { await need("sponsor"); return act(id, "open"); }
export async function startTalk(id, firstMessage) { await need("sponsor"); const out = await post(`/v1/requests/${encodeURIComponent(id)}/talk`, { firstMessage: firstMessage || "" }); emit({}); return out; }
export async function markAgreed(id, { tierId } = {}) { await need(); return act(id, "agree", { tierId: tierId || null }); }
export async function undoAgreed(id) { await need(); return act(id, "undo-agree"); }
export async function sendReport(id, report) {
  const m = await need("organizer");
  if (!String(report.summary || "").trim()) fail("Add a short summary before you send.");
  const proofs = [];
  for (const [i, p] of (report.proofs || []).entries()) {
    const { preview, ...rest } = p;
    if (preview && /^data:image\//.test(preview)) {
      try {
        const blob = await (await fetch(preview)).blob();
        const ext = (blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
        const up = await uploadFile(new File([blob], `${id}-${i}.${ext}`, { type: blob.type }), "reports");
        rest.path = up.path;
      } catch (e) { console.warn("photo upload failed", e); }
    }
    proofs.push(rest);
  }
  void m;
  return act(id, report.again ? "report-again" : "report", { report: { ...report, again: undefined, proofs } });
}
/* the design's offer loop (services/offers.py on the backend): an offer is your yes; the other side's yes agrees it */
export async function sendOffer(id, { items, returns, words = "", telegram = false }) { await need(); return act(id, telegram ? "telegram" : "offer", { items, returns, words }); }
export async function sayYes(id) { await need(); return act(id, "yes"); }
/* the event moved or was cancelled (organizer), and "does the new date work?" (sponsor) */
export async function changeEvent(id, { kind, start, words } = {}) { await need("organizer"); return act(id, "event-changed", { kind, start, words: String(words || "").trim() }); }
export async function answerNewDate(id, ok) { await need("sponsor"); return act(id, "new-date", { ok: !!ok }); }
export async function stopTalking(id, words) { await need(); return act(id, "stop", { words: String(words || "").trim() }); }
export async function askMoreInReport(id, text) { await need("sponsor"); return act(id, "report-more", { text: String(text || "").trim() }); }
export async function confirmReport(id) { await need("sponsor"); return act(id, "confirm-report"); }
export async function declineRequest(id, text) { await need("sponsor"); return act(id, "decline", { text: String(text || "").trim() }); }
export async function reopenRequest(id) { await need("sponsor"); return act(id, "reopen"); }   // undo "Not a fit", for a few days
export async function withdrawRequest(id) { await need("organizer"); return act(id, "withdraw"); }

/* ---------- invites ---------- */
export async function inviteOrganizer(eventId) { await need("sponsor"); await post("/v1/invites", { eventId }); emit({}); return true; }
export async function uninviteOrganizer(eventId) { await need("sponsor"); await call("DELETE", `/v1/invites/${encodeURIComponent(eventId)}`); emit({}); return true; }
export async function listMyInvites({ all = false } = {}) { await need(); return (await get("/v1/invites")).map((i) => ({ id: i.id, eventId: i.event_id, sponsorOrgId: i.sponsor_org_id, at: ms(i.at), declinedAt: ms(i.declined_at) })).filter((i) => all || !i.declinedAt); }
export async function answerInvite(id, no = true) { await need("organizer"); await post(`/v1/invites/${encodeURIComponent(id)}/answer`, { no }); emit({}); return true; }

/* ---------- notifications ---------- */
export async function listNotifications() {
  if (!(me || (await loadMe()))) return [];
  return (await get("/v1/notifications")).map((n) => ({ id: n.id, orgId: n.org_id, text: n.text, href: n.href, at: ms(n.at), read: n.read }));
}
export async function markNotificationsRead() { if (!(me || (await loadMe()))) return; await post("/v1/notifications/read"); emit({}); }

/* ---------- AI agents: suggestions (proactive matching) and approvals (follow-ups waiting for your OK) ---------- */
const suggestionFrom = (s) => ({ id: s.id, kind: s.kind, eventId: s.event_id, listingId: s.listing_id, score: s.score, band: s.band, similarity: s.similarity,
  reason: (s.reasons || [])[0] || "", status: s.status, createdAt: ms(s.created_at), event: eventFrom(s.event), listing: listingFrom(s.listing), organizer: orgFrom(s.organizer) });
export async function listSuggestions() { await need(); return (await get("/v1/suggestions")).map(suggestionFrom); }
export async function setSuggestionStatus(id, status) { await post(`/v1/suggestions/${encodeURIComponent(id)}`, { status }); emit({}); return true; }
const approvalFrom = (a) => ({ id: a.id, kind: a.kind, requestId: a.request_id, status: a.status, text: a.draft?.text || "", reason: a.draft?.reason || "",
  sponsor: a.draft?.sponsor || "", event: a.draft?.event || "", createdAt: ms(a.created_at) });
export async function listApprovals() { const m = await need(); if (m.user.role !== "organizer") return []; return (await get("/v1/approvals")).map(approvalFrom); }
export async function approveFollowUp(id, text) { await need("organizer"); await post(`/v1/approvals/${encodeURIComponent(id)}/approve`, { text }); emit({}); return true; }
export async function dismissFollowUp(id) { await need("organizer"); await post(`/v1/approvals/${encodeURIComponent(id)}/dismiss`); emit({}); return true; }

/* ---------- background work: on Vercel there's no always-on worker, so the open app nudges the backend to run
   queued jobs (matching, screening, follow-ups, Telegram messages). Harmless when a real worker runs too. ---------- */
let ticking = false, tickTimer = null;
async function tick() {
  if (ticking || !me) return;
  ticking = true;
  try { await post("/v1/jobs/tick"); } catch { /* next time */ } finally { ticking = false; }
}
export function nudgeJobs(delay = 800) { clearTimeout(tickTimer); tickTimer = setTimeout(tick, delay); }
onChange((info) => { if (!info || !info.remote) nudgeJobs(); });   // after this person's own actions

/* ---------- live updates: poll a cheap fingerprint and reload when it changes ---------- */
async function check() {
  if (!me || document.hidden) return;
  try {
    const out = await get("/v1/changes", { quiet401: true });
    if (stamp && out.stamp !== stamp) { me = null; emit({ remote: true }); }
    stamp = out.stamp;
  } catch { /* offline for a moment: try again next time */ }
}
function startPolling() {
  clearInterval(poller);
  poller = setInterval(check, 15000);
  setInterval(() => { if (!document.hidden) tick(); }, 30000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) check(); });
  check();
}
export const _test = { orgFrom, eventFrom, eventTo, listingFrom, listingTo, requestFrom, userFrom };
/* the team (Sp-company): invite by work email, change what they can do, or take them off */
export async function inviteTeammate(email, role) { await need(); await call("POST", "/v1/org/team", { email, role }); await after(); return clone(me.org); }
export async function changeTeammate(email, { role, remove } = {}) { await need(); await call("PATCH", "/v1/org/team", { email, role, remove: !!remove }); await after(); return clone(me.org); }
