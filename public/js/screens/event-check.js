/* #/events/new/check and #/events/:id/check (design: Org-event-check): check what AI filled in (each answer shows
   where it came from), add what's missing, choose who can see it, and save. Editing a saved event uses the same page. */
import * as api from "../api/index.js";
import * as ai from "../ai-client.js";
import BLOBS from "../dc/blobs.js";
import { signedIn } from "../dc/app.js";
import { clearPending, getPending } from "../lib/pending.js";
import { pickProposal, proposalOf, reading } from "../lib/read-proposal.js";
import { toGrid, benefitsOf } from "../lib/packages.js";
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
/* the table keeps each package's details (tiers) and, separately, the benefit rows (grid): see lib/packages.js */
const packId = (t, i) => String(t.id || "p" + (i + 1));
const packIn = (t, i) => ({ id: packId(t, i), name: t.name || "", price: t.price ? Number(t.price).toLocaleString("en-US") : "",
  places: t.places ? String(t.places) : "", inkind: t.kind === "in_kind", addon: !!t.addon, note: t.note || "", ai: !!t.ai, page: t.source?.page || null });
const tableOf = (list) => ({ tiers: (list || []).map(packIn), grid: toGrid((list || []).map((t, i) => ({ id: packId(t, i), benefits: t.benefits }))) });
const packOut = (cur, grid) => (t) => ({ id: t.id, name: t.name.trim(), price: +String(t.price).replace(/,/g, "") || null, currency: cur || "USD", kind: t.inkind ? "in_kind" : "cash",
  places: +t.places > 0 ? Math.round(+t.places) : null, addon: !!t.addon, ...(t.note && t.note.trim() ? { note: t.note.trim() } : {}),
  benefits: benefitsOf(grid, t.id), ...(t.ai ? { ai: true, ...(t.page ? { source: { page: t.page } } : {}) } : {}) });
const packsOf = (s) => (s.tiers || []).map(packOut(s.pcur, s.grid));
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
    ...tableOf(p.packages), pcur: curOf(p.packages), pnote: p.packageNote || "", ideas: p.ideas || [], ...fileFacts(p.file) };
}

function fromEvent(ev) {
  const v = {}, src = {}, ed = {};
  for (const [k, key] of Object.entries(KEY)) v[k] = ev[key] == null ? "" : String(ev[key]);
  v.dates = { kind: KIND[ev.dateKind] ?? 0, a: toDay(ev.start), b: toDay(ev.end || ev.start) };
  for (const [key, f] of Object.entries(ev.fields || {})) { const k = Object.keys(KEY).find((x) => KEY[x] === key) || key; if (f && f.ai) { src[k] = { t: /description/i.test(f.label || "") ? "Your words" : pageT(f.page), q: f.quote || "" }; if (f.edited) ed[k] = true; } }
  const offers = ev.offers || [];
  return { from: ev.proposal ? "file" : "hand", v, src, ed, needs: (ev.needs || []).map((n) => ({ t: n.label, on: n.on !== false, ...(n.source ? { src: { t: pageT(n.source.page), q: n.source.quote || n.label } } : {}) })), wrote: "",
    ...tableOf(ev.tiers), pcur: curOf(ev.tiers), pnote: ev.packageNote || "", taken: ev.taken || {}, ideas: [], ...fileFacts(ev.proposal),
    gives: [...OFFERS.map((t) => ({ t, on: offers.includes(t) })), ...offers.filter((t) => !OFFERS.includes(t)).map((t) => ({ t, on: true }))],
    cover: ev.cover || "", pub: ev.listed !== false, own: { 0: [], 1: (ev.extra || []).map((x, i) => ({ id: "x" + i, t: x.label, v: x.value, k: "text" })) } };
}

/* a new proposal for an event you already have: AI's new answers replace its old ones; what you wrote or changed yourself
   stays (and so do the photo, who can see it, and facts you added). Nothing is saved until you press Save. */
function withNewProposal(s, N) {
  const v = { ...s.v }, src = {}, ed = {}, mine = (k) => (k === "dates" ? !!s.v.dates?.a : !!String(s.v[k] ?? "").trim()) && (s.ed[k] || !s.src[k]);
  for (const k of [...Object.keys(KEY), "dates"]) {
    if (mine(k)) { ed[k] = true; if (N.src[k]) src[k] = N.src[k]; }
    else if (N.src[k]) { v[k] = N.v[k]; src[k] = N.src[k]; }
  }
  const low = (t) => String(t).trim().toLowerCase(), hand = s.needs.filter((n) => !n.src), old = (t) => s.needs.find((n) => low(n.t) === low(t));
  const needs = [...hand, ...N.needs.filter((n) => !hand.some((h) => low(h.t) === low(n.t))).map((n) => ({ ...n, on: old(n.t)?.on ?? true }))];
  const was = (t) => s.gives.find((g) => low(g.t) === low(t)), gives = [...s.gives.map((g) => { const n = N.gives.find((x) => x.on && low(x.t) === low(g.t)); return n && !g.on ? { ...n } : g; }), ...N.gives.filter((g) => g.on && !was(g.t))];
  const ownPacks = packsOf(s).filter((t) => !t.ai), fresh = packsOf(N);
  const table = fresh.length ? tableOf([...ownPacks, ...fresh.filter((t) => !ownPacks.some((x) => low(x.name) === low(t.name))).map((t, i) => ({ ...t, id: `n${Date.now()}${i}` }))].slice(0, 10)) : { tiers: s.tiers, grid: s.grid };
  const tiers = table.tiers;
  const kept = Object.keys(ed).length + hand.length + ownPacks.length;
  const pcur = N.tiers.length ? N.pcur || s.pcur : s.pcur, pnote = s.pnote || N.pnote || "";
  return { from: "file", part: 0, pcur, pnote, grid: table.grid, pkEdit: false, pkCell: null, v, src, ed, ai: { ...v, ...Object.fromEntries(Object.keys(N.src).map((k) => [k, N.v[k]])) }, needs, gives, tiers, tOut: null, ideas: N.ideas, fileN: N.fileN, fileD: N.fileD, mode: ["ai", "ai", "ai", "ai"], open: {}, pass: {},
    filled: `AI read your new proposal.${kept ? " What you wrote yourself is kept." : ""} Check each part, then save.` };
}

export default async function eventCheck({ session, params, query, go }) {
  const isNew = !params.id || params.id === "new";
  let pend = null, ev = null, newFile = null, E;
  if (isNew) {
    pend = query.get("from") === "hand" ? { from: "hand", fields: [], offers: [] } : getPending("event");
    if (!pend) { go("#/events/new"); return null; }
    E = fromAI(pend);
  } else {
    ev = await api.getEvent(params.id).catch(() => null);
    if (!ev || ev.orgId !== session.org.id) { go("#/events"); return null; }
    E = fromEvent(ev); E.saved = true;
    ev.requestCount = ((await api.listMyEvents().catch(() => [])).find((x) => x.id === ev.id) || {}).requestCount || 0;
  }
  E.tg = session.user.telegram?.username || "";
  const $save = async (s, tg) => {
    const v = s.v, d = v.dates || {};
    if (!String(v.name || "").trim()) { toast("Add the event name before you save."); return; }
    if (s.tiers.some((t) => !t.name.trim() && (t.price || benefitsOf(s.grid, t.id).length))) { toast("Give each sponsor package a name before you save."); return; }
    const past = d.kind !== 3 && toIso(d.a) && toIso(d.a) < today();
    if (past && !(await confirmDialog("This date has passed", `${esc(v.name)} is set to ${esc(d.a)}. Sponsors can't find an event once its date has passed. You can go back and change it.`, { ok: "Save anyway" }))) return;
    const out = {
      ...(ev ? { id: ev.id } : {}), name: v.name, type: v.type || "", city: v.city || "", venue: v.venue || "", description: v.desc || "",
      dateKind: d.kind === 3 || !toIso(d.a) ? "not_fixed" : d.kind ? "range" : "one", start: toIso(d.a), end: d.kind && d.kind !== 3 ? toIso(d.b) || toIso(d.a) : toIso(d.a),
      guests: v.guests, guestsLast: v.last, audience: v.aud || "", age: v.age || "", cover: coverOut(s.cover),
      needs: (s.needs || []).map((n) => ({ label: n.t, on: n.on !== false, ...(n.src && n.src.t !== "Your words" ? { source: { page: +(/p\. (\d+)/.exec(n.src.t) || [])[1] || null, quote: n.src.q || "" } } : {}) })),
      tiers: packsOf(s).filter((t) => t.name), packageNote: String(s.pnote || "").trim(),
      offers: (s.gives || []).filter((g) => g.on).map((g) => g.t),
      extra: [...(s.own[0] || []), ...(s.own[1] || [])].filter((x) => !s.gone[x.id] && x.v).map((x) => ({ label: x.t, value: x.v })),
      fields: Object.fromEntries(Object.entries(s.src || {}).map(([k, w]) => [KEY[k] || k, { ai: true, page: +(/p\. (\d+)/.exec(w.t) || [])[1] || null, quote: w.q, status: "found", edited: !!(s.ed || {})[k], ...(w.t === "Your words" ? { label: "From your description" } : {}) }])),
      listed: !!s.pub, telegram: tg, photos: ev?.photos || [],
      ...(newFile || pend?.file || ev?.proposal ? { proposal: newFile || pend?.file || ev.proposal } : {}),
    };
    try {
      const saved = await api.saveEvent(out);
      clearPending("event"); ai.clearCache?.("rank-l:" + saved.id);
      toast(isNew ? `${saved.name} is saved. Here are the sponsors that fit.` : "Changes saved.");
      go(isNew ? `#/find?event=${saved.id}` : "#/events");
    } catch (e) { toast(e.userMessage || e.message || "That didn't save."); }
  };
  const $rewrite = async (text) => { try { return (await ai.rewriteDescription(text)).data.text; } catch (e) { toast(e.userMessage || "AI couldn't rewrite that. Try again."); return ""; } };
  const $replace = (s) => new Promise((done) => pickProposal(async (file) => {
    const r = reading("Reading your new proposal");
    try {
      const { data } = await ai.fillEvent({ file }, { onStep: r.step });
      r.close();
      if (data.status === "rejected") { toast(data.reason || "AI couldn't find an event in that file. Nothing was changed."); return done(null); }
      newFile = proposalOf(file, data);
      done(withNewProposal(s, fromAI({ ...data, from: "file", file: newFile })));
    } catch (e) { r.close(); toast(e.userMessage || e.message || "AI couldn't read that. Nothing was changed."); done(null); }
  }));
  /* "Read them from a file": a deck, a page or a screenshot with the package table. Found packages are added after the
     ones already there (one with the same name is replaced); nothing is saved until Save. */
  const $readPacks = (s) => new Promise((done) => pickProposal(async (file) => {
    const r = reading("Reading your packages");
    try {
      const { data } = await ai.readPackages(file, { onStep: r.step });
      r.close();
      if (data.status !== "valid" || !data.packages.length) { toast(data.reason || "AI couldn't find packages in that file. Add them yourself."); return done(null); }
      const low = (t) => String(t).trim().toLowerCase(), found = data.packages.map((p, i) => ({ ...p, id: `r${Date.now()}${i}` }));
      const table = tableOf([...packsOf(s).filter((t) => t.name && !found.some((f) => low(f.name) === low(t.name))), ...found].slice(0, 10));
      toast(`AI found ${found.length} ${found.length === 1 ? "package" : "packages"}. Check the table, then save.`);
      done({ ...table, pcur: curOf(data.packages), pnote: s.pnote || data.packageNote || "", tOut: null, pkEdit: false, pkCell: null });
    } catch (e) { r.close(); toast(e.userMessage || e.message || "AI couldn't read that file. Add the packages yourself."); done(null); }
  }));
  const asks = ev ? (ev.requestCount || 0) : 0;
  return signedIn(session, "Org-event-check", () => ({ $E: E, $save, $rewrite, $readPacks, ...(ev ? { $replace } : {}), live: !!(ev && asks), from: E.from,
    $texts: { "Org-find.dc.html": "#/find", "Org-event-add.dc.html": isNew ? "#/events/new" : "#/events" },
    $words: [...(isNew ? [] : [["Check your event", "Edit your event"]]), ["4 sponsors already have it in a request.", `${asks} ${asks === 1 ? "sponsor already has" : "sponsors already have"} it in a request.`]] }),
    { title: isNew ? "Check your event" : "Edit your event" });
}
