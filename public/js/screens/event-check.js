/* #/events/new/check and #/events/:id/check (design: Org-event-check): check what AI filled in (each answer shows
   where it came from), add what's missing, choose who can see it, and save. Editing a saved event uses the same page. */
import * as api from "../api/index.js";
import * as ai from "../ai-client.js";
import BLOBS from "../dc/blobs.js";
import { signedIn } from "../dc/app.js";
import { smallPicture } from "../dc/data.js";
import { clearPending, getPending, setPending } from "../lib/pending.js";
import { pickProposal, reading } from "../lib/read-proposal.js";
import { benLines, parseBens } from "../lib/packages.js";
import { esc } from "../lib/util.js";
import { confirmDialog, toast } from "../ui/overlay.js";

const OFFERS = ["Logo on the backdrop", "Booth in the hall", "Announcement posts", "Thank-you on stage", "Pick-up zone at the main entrance", "Code or logo on the tickets"];
const KEY = { name: "name", type: "type", city: "city", venue: "venue", desc: "description", guests: "guests", last: "guestsLast", aud: "audience", age: "age" };
const toDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
const toIso = (d) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(d || "").trim()); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; };
const KIND = { one: 0, range: 1, not_fixed: 3 };
const FROM_FILE = "From your proposal";                                 // Word files have no page numbers
const pageT = (n) => (n ? "Proposal p. " + n : FROM_FILE);
const today = () => toIso(new Date().toLocaleDateString("en-GB"));
/* packages: as stored on the event ↔ as edited on the page. What sponsors get is one per line: a size or amount after a
   dash ("Logo on recap videos - Large"), and a line ending in a colon is a heading for the lines under it. */
const packIn = (t, i) => ({ id: String(t.id || "p" + (i + 1)), name: t.name || "", price: t.price ? Number(t.price).toLocaleString("en-US") : "", bens: benLines(t.benefits),
  places: t.places ? String(t.places) : "", inkind: t.kind === "in_kind", addon: !!t.addon, note: t.note || "", ai: !!t.ai, page: t.source?.page || null });
const packOut = (cur) => (t) => ({ id: t.id, name: t.name.trim(), price: +String(t.price).replace(/,/g, "") || null, currency: cur || "USD", kind: t.inkind ? "in_kind" : "cash",
  places: +t.places > 0 ? Math.round(+t.places) : null, addon: !!t.addon, ...(t.note && t.note.trim() ? { note: t.note.trim() } : {}),
  benefits: parseBens(t.bens), ...(t.ai ? { ai: true, ...(t.page ? { source: { page: t.page } } : {}) } : {}) });
const curOf = (list) => (list || []).find((t) => t.currency)?.currency || "USD";
const fileFacts = (f) => ({ fileN: f?.name || "Your proposal", fileD: (f?.pages ? f.pages + (f.pages === 1 ? " page" : " pages") + " · " : "") + "read by AI" });
const coverOut = (c) => String(c || "").replace(/^\/_blob\/([0-9a-f]{32})$/, (m, id) => "img/blob/" + (BLOBS[id] || id));

function fromAI(p) {
  const from = p.from === "words" ? "words" : p.from === "file" ? "file" : "hand", v = {}, src = {};
  const tag = (f) => f.via === "description" || from === "words" ? { t: "Your words", q: f.quote || "" } : { t: pageT(f.sourcePage), q: f.quote || "" };
  let needs = [], dates = { kind: from === "hand" ? 0 : 3, a: "", b: "" };
  for (const f of p.fields || []) {
    if (f.status !== "found" && !(f.value && (f.value.length || f.value.start))) continue;
    if (f.key === "dates") { if (f.value?.start) { dates = { kind: f.value.end && f.value.end !== f.value.start ? 1 : 0, a: toDay(f.value.start), b: toDay(f.value.end || f.value.start) }; src.dates = tag(f); } continue; }
    if (f.key === "needs") { needs = (f.value || []).map((n) => ({ t: n.label || String(n), on: true, src: n.source?.page ? { t: pageT(n.source.page), q: n.quote || n.label } : { ...tag(f), q: n.quote || n.label } })); continue; }
    const k = Object.keys(KEY).find((x) => KEY[x] === f.key); if (!k) continue;
    v[k] = String(f.value ?? ""); src[k] = tag(f);
  }
  v.dates = dates;
  const offers = p.offers || [];
  const gives = [...OFFERS.map((t) => ({ t, on: offers.includes(t), ...(offers.includes(t) ? { src: { t: from === "words" ? "Your words" : FROM_FILE, q: t } } : {}) })), ...offers.filter((t) => !OFFERS.includes(t)).map((t) => ({ t, on: true }))];
  return { from, v, src, needs, gives, wrote: p.text || "", cover: "", pub: true, own: { 0: [], 1: [] },
    tiers: (p.packages || []).map(packIn), pcur: curOf(p.packages), pnote: p.packageNote || "", ideas: p.ideas || [], ...fileFacts(p.file) };
}

function fromEvent(ev) {
  const v = {}, src = {}, ed = {};
  for (const [k, key] of Object.entries(KEY)) v[k] = ev[key] == null ? "" : String(ev[key]);
  v.dates = { kind: KIND[ev.dateKind] ?? 0, a: toDay(ev.start), b: toDay(ev.end || ev.start) };
  for (const [key, f] of Object.entries(ev.fields || {})) { const k = Object.keys(KEY).find((x) => KEY[x] === key) || key; if (f && f.ai) { src[k] = { t: /description/i.test(f.label || "") ? "Your words" : pageT(f.page), q: f.quote || "" }; if (f.edited) ed[k] = true; } }
  const offers = ev.offers || [];
  return { from: ev.proposal ? "file" : "hand", v, src, ed, needs: (ev.needs || []).map((n) => ({ t: n.label, on: n.on !== false, ...(n.source ? { src: { t: pageT(n.source.page), q: n.source.quote || n.label } } : {}) })), wrote: "",
    tiers: (ev.tiers || []).map(packIn), pcur: curOf(ev.tiers), pnote: ev.packageNote || "", taken: ev.taken || {}, ideas: [], ...fileFacts(ev.proposal),
    gives: [...OFFERS.map((t) => ({ t, on: offers.includes(t) })), ...offers.filter((t) => !OFFERS.includes(t)).map((t) => ({ t, on: true }))],
    cover: ev.cover || "", pub: ev.listed !== false, own: { 0: [], 1: (ev.extra || []).map((x, i) => ({ id: "x" + i, t: x.label, v: x.value, k: "text" })) } };
}

/* the edit page's answers, kept while someone is on "Refill your event" so what they typed isn't lost */
const formOf = (s) => ({ v: s.v, src: s.src, ed: s.ed || {}, needs: s.needs, gives: s.gives, tiers: s.tiers, pcur: s.pcur, pnote: s.pnote, own: Object.fromEntries([0, 1].map((i) => [i, (s.own[i] || []).filter((x) => !(s.gone || {})[x.id])])), cover: s.cover, pub: s.pub });

/* filling a saved event again from a new file or description: every answer AI found replaces the one that was there, a
   list (needs, packages, what you give) as a whole. What it didn't find stays, and so do the photo, who can see it, and
   facts you added. Nothing is saved until Save. */
function refilled(E, N) {
  const v = { ...E.v }, src = { ...E.src }, ed = { ...E.ed }, low = (t) => String(t).trim().toLowerCase();
  for (const k of [...Object.keys(KEY), "dates"]) if (N.src[k]) { v[k] = N.v[k]; src[k] = N.src[k]; delete ed[k]; }
  /* a package with the same name keeps its id: the places already taken are counted by it */
  const tiers = N.tiers.map((t, i) => ({ ...t, id: E.tiers.find((x) => low(x.name) === low(t.name))?.id || `n${Date.now()}${i}` })), packs = tiers.length ? { tiers, pcur: N.pcur, pnote: N.pnote || E.pnote } : {};
  const gives = N.gives.some((g) => g.on) ? [...N.gives, ...E.gives.filter((g) => !N.gives.some((n) => low(n.t) === low(g.t))).map((g) => ({ t: g.t, on: false }))] : E.gives;
  return { ...E, from: N.from, v, src, ed, gives, needs: N.needs.length ? N.needs : E.needs, ...packs, ideas: N.ideas, wrote: N.wrote, ...(N.from === "file" ? { fileN: N.fileN, fileD: N.fileD } : {}) };
}

export default async function eventCheck({ session, params, query, go, rerender }) {
  const isNew = !params.id || params.id === "new";
  let pend = null, ev = null, again = null, E, first = "";
  const key = "event-" + params.id;
  if (isNew) {
    pend = query.get("from") === "hand" ? { from: "hand", fields: [], offers: [] } : getPending("event");
    if (!pend) { go("#/events/new"); return null; }
    E = fromAI(pend);
  } else {
    ev = await api.getEvent(params.id).catch(() => null);
    if (!ev || ev.orgId !== session.org.id) { go("#/events"); return null; }
    E = fromEvent(ev); first = JSON.stringify(formOf(E));
    again = getPending(key);
    if (again && (again.at ?? null) !== (ev.updatedAt ?? null)) { clearPending(key); again = null; }       // the event was saved somewhere else since
    if (again?.form) E = { ...E, ...again.form };
    if (again?.ai) E = refilled(E, fromAI(again.ai));
    E.saved = true;
    E.refT = again?.ai ? "AI refilled your event." : again?.form ? "What you typed is still here." : "";
    ev.requestCount = ((await api.listMyEvents().catch(() => [])).find((x) => x.id === ev.id) || {}).requestCount || 0;
  }
  E.tg = session.user.telegram?.username || "";
  const $save = async (s, tg) => {
    const v = s.v, d = v.dates || {};
    if (!String(v.name || "").trim()) { toast("Add the event name before you save."); return; }
    if (s.tiers.some((t) => !t.name.trim() && (t.price || t.bens.trim()))) { toast("Give each sponsor package a name before you save."); return; }
    const past = d.kind !== 3 && toIso(d.a) && toIso(d.a) < today();
    if (past && !(await confirmDialog("This date has passed", `${esc(v.name)} is set to ${esc(d.a)}. Sponsors can't find an event once its date has passed. You can go back and change it.`, { ok: "Save anyway" }))) return;
    const out = {
      ...(ev ? { id: ev.id } : {}), name: v.name, type: v.type || "", city: v.city || "", venue: v.venue || "", description: v.desc || "",
      dateKind: d.kind === 3 || !toIso(d.a) ? "not_fixed" : d.kind ? "range" : "one", start: toIso(d.a), end: d.kind && d.kind !== 3 ? toIso(d.b) || toIso(d.a) : toIso(d.a),
      guests: v.guests, guestsLast: v.last, audience: v.aud || "", age: v.age || "", cover: coverOut(s.cover),
      needs: (s.needs || []).map((n) => ({ label: n.t, on: n.on !== false, ...(n.src && n.src.t !== "Your words" ? { source: { page: +(/p\. (\d+)/.exec(n.src.t) || [])[1] || null, quote: n.src.q || "" } } : {}) })),
      tiers: s.tiers.filter((t) => t.name.trim()).map(packOut(s.pcur)), packageNote: String(s.pnote || "").trim(),
      offers: (s.gives || []).filter((g) => g.on).map((g) => g.t),
      extra: [...(s.own[0] || []), ...(s.own[1] || [])].filter((x) => !s.gone[x.id] && x.v).map((x) => ({ label: x.t, value: x.v })),
      fields: Object.fromEntries(Object.entries(s.src || {}).map(([k, w]) => [KEY[k] || k, { ai: true, page: +(/p\. (\d+)/.exec(w.t) || [])[1] || null, quote: w.q, status: "found", edited: !!(s.ed || {})[k], ...(w.t === "Your words" ? { label: "From your description" } : {}) }])),
      listed: !!s.pub, telegram: tg, photos: ev?.photos || [],
      ...(again?.ai?.file || pend?.file || ev?.proposal ? { proposal: again?.ai?.file || pend?.file || ev.proposal } : {}),
    };
    try {
      const saved = await api.saveEvent(out);
      clearPending(isNew ? "event" : key); ai.clearCache?.("rank-l:" + saved.id);
      toast(isNew ? `${saved.name} is saved. Here are the sponsors that fit.` : "Changes saved.");
      go(isNew ? `#/find?event=${saved.id}` : "#/events");
    } catch (e) { toast(e.userMessage || e.message || "That didn't save."); }
  };
  const $rewrite = async (text) => { try { return (await ai.rewriteDescription(text)).data.text; } catch (e) { toast(e.userMessage || "AI couldn't rewrite that. Try again."); return ""; } };
  const $refill = (s) => {
    const form = formOf(s), typed = JSON.stringify(form) !== first;
    try { setPending(key, { at: ev.updatedAt, ...(typed ? { form } : {}) }); } catch { setPending(key, { at: ev.updatedAt, form: { ...form, cover: E.cover } }); }   // a photo too big to keep
    go(`#/events/${ev.id}/refill`);
  };
  const $undo = () => { if (again?.ai && again.form) setPending(key, { at: again.at, form: again.form }); else clearPending(key); rerender(); };   // back to what was there before the refill, then to what's saved
  /* their own cover photo, made small enough to load fast on every event card */
  const $photo = () => new Promise((done) => {
    const pick = Object.assign(document.createElement("input"), { type: "file", accept: "image/*" });
    pick.onchange = async () => {
      let src = "";
      for (const px of [1200, 900, 640]) { src = await smallPicture(pick.files[0], px, "image/jpeg"); if (src.length < 220000) break; }
      if (!src) toast("We couldn't open that photo. Choose a JPG or PNG.");
      done(src);
    };
    pick.click();
  });
  /* "Read them from a file": a deck, a page or a screenshot with the package table. Found packages are added after the
     ones already there (one with the same name is replaced); nothing is saved until Save. */
  const $readPacks = (s) => new Promise((done) => pickProposal(async (file) => {
    const r = reading("Reading your packages");
    try {
      const { data } = await ai.readPackages(file, { onStep: r.step });
      r.close();
      if (data.status !== "valid" || !data.packages.length) { toast(data.reason || "AI couldn't find packages in that file. Add them yourself."); return done(null); }
      const low = (t) => String(t).trim().toLowerCase(), found = data.packages.map((p, i) => ({ ...packIn(p, i), id: `r${Date.now()}${i}` }));
      const tiers = [...s.tiers.filter((t) => t.name.trim() && !found.some((f) => low(f.name) === low(t.name))), ...found].slice(0, 10);
      toast(`AI found ${found.length} ${found.length === 1 ? "package" : "packages"}. Check each one, then save.`);
      done({ tiers, pcur: curOf(data.packages), pnote: s.pnote || data.packageNote || "", tOut: null });
    } catch (e) { r.close(); toast(e.userMessage || e.message || "AI couldn't read that file. Add the packages yourself."); done(null); }
  }));
  const asks = ev ? (ev.requestCount || 0) : 0;
  return signedIn(session, "Org-event-check", () => ({ $E: E, $save, $rewrite, $readPacks, $photo, ...(ev ? { $refill, $undo } : {}), live: !!(ev && asks), from: E.from,
    $texts: { "Org-find.dc.html": "#/find", "Org-event-add.dc.html": isNew ? "#/events/new" : "#/events" },
    $words: [...(isNew ? [] : [["Check your event", "Edit your event"]]), ["4 sponsors already have it in a request.", `${asks} ${asks === 1 ? "sponsor already has" : "sponsors already have"} it in a request.`]] }),
    { title: isNew ? "Check your event" : "Edit your event" });
}
