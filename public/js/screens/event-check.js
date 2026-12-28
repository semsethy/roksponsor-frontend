/* #/events/new/check and #/events/:id/check (design: Org-event-check): check what AI filled in (each answer shows
   where it came from), add what's missing, choose who can see it, and save. Editing a saved event uses the same page. */
import * as api from "../api/index.js";
import * as ai from "../ai-client.js";
import BLOBS from "../dc/blobs.js";
import { signedIn } from "../dc/app.js";
import { clearPending, getPending } from "../lib/pending.js";
import { toast } from "../ui/overlay.js";

const OFFERS = ["Logo on the backdrop", "Booth in the hall", "Announcement posts", "Thank-you on stage", "Pick-up zone at the main entrance", "Code or logo on the tickets"];
const KEY = { name: "name", type: "type", city: "city", venue: "venue", desc: "description", guests: "guests", last: "guestsLast", aud: "audience", age: "age" };
const toDay = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
const toIso = (d) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(d || "").trim()); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; };
const KIND = { one: 0, range: 1, not_fixed: 3 };
const coverOut = (c) => String(c || "").replace(/^\/_blob\/([0-9a-f]{32})$/, (m, id) => "img/blob/" + (BLOBS[id] || id));

function fromAI(p) {
  const from = p.from === "words" ? "words" : p.from === "file" ? "file" : "hand", v = {}, src = {};
  const tag = (f) => f.via === "description" || from === "words" ? { t: "Your words", q: f.quote || "" } : { t: f.sourcePage ? "Proposal p. " + f.sourcePage : "Proposal", q: f.quote || "" };
  let needs = [], dates = { kind: from === "hand" ? 0 : 3, a: "", b: "" };
  for (const f of p.fields || []) {
    if (f.status !== "found" && !(f.value && (f.value.length || f.value.start))) continue;
    if (f.key === "dates") { if (f.value?.start) { dates = { kind: f.value.end && f.value.end !== f.value.start ? 1 : 0, a: toDay(f.value.start), b: toDay(f.value.end || f.value.start) }; src.dates = tag(f); } continue; }
    if (f.key === "needs") { needs = (f.value || []).map((n) => ({ t: n.label || String(n), on: true, src: n.source?.page ? { t: "Proposal p. " + n.source.page, q: n.quote || n.label } : tag(f) })); continue; }
    const k = Object.keys(KEY).find((x) => KEY[x] === f.key); if (!k) continue;
    v[k] = String(f.value ?? ""); src[k] = tag(f);
  }
  v.dates = dates;
  const offers = p.offers || [];
  const gives = [...OFFERS.map((t) => ({ t, on: offers.includes(t), ...(offers.includes(t) ? { src: { t: from === "words" ? "Your words" : "Proposal", q: t } } : {}) })), ...offers.filter((t) => !OFFERS.includes(t)).map((t) => ({ t, on: true }))];
  return { from, v, src, needs, gives, wrote: p.text || "", cover: "", pub: true, own: { 0: [], 1: [] } };
}

function fromEvent(ev) {
  const v = {}, src = {};
  for (const [k, key] of Object.entries(KEY)) v[k] = ev[key] == null ? "" : String(ev[key]);
  v.dates = { kind: KIND[ev.dateKind] ?? 0, a: toDay(ev.start), b: toDay(ev.end || ev.start) };
  for (const [key, f] of Object.entries(ev.fields || {})) { const k = Object.keys(KEY).find((x) => KEY[x] === key) || key; if (f && f.ai && f.page) src[k] = { t: "Proposal p. " + f.page, q: f.quote || "" }; }
  const offers = ev.offers || [];
  return { from: ev.proposal ? "file" : "hand", v, src, needs: (ev.needs || []).map((n) => ({ t: n.label, on: n.on !== false })), wrote: "",
    gives: [...OFFERS.map((t) => ({ t, on: offers.includes(t) })), ...offers.filter((t) => !OFFERS.includes(t)).map((t) => ({ t, on: true }))],
    cover: ev.cover || "", pub: ev.listed !== false, own: { 0: [], 1: (ev.extra || []).map((x, i) => ({ id: "x" + i, t: x.label, v: x.value, k: "text" })) } };
}

export default async function eventCheck({ session, params, query, go }) {
  const isNew = !params.id || params.id === "new";
  let pend = null, ev = null, E;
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
    const out = {
      ...(ev ? { id: ev.id } : {}), name: v.name, type: v.type || "", city: v.city || "", venue: v.venue || "", description: v.desc || "",
      dateKind: d.kind === 3 || !toIso(d.a) ? "not_fixed" : d.kind ? "range" : "one", start: toIso(d.a), end: d.kind && d.kind !== 3 ? toIso(d.b) || toIso(d.a) : toIso(d.a),
      guests: v.guests, guestsLast: v.last, audience: v.aud || "", age: v.age || "", cover: coverOut(s.cover),
      needs: (s.needs || []).map((n) => ({ label: n.t, on: n.on !== false, ...(n.src && /p\. (\d+)/.test(n.src.t) ? { source: { page: +n.src.t.match(/p\. (\d+)/)[1] } } : {}) })),
      offers: (s.gives || []).filter((g) => g.on).map((g) => g.t),
      extra: [...(s.own[0] || []), ...(s.own[1] || [])].filter((x) => !s.gone[x.id] && x.v).map((x) => ({ label: x.t, value: x.v })),
      fields: Object.fromEntries(Object.entries(s.src || {}).map(([k, w]) => [KEY[k] || k, { ai: true, page: +(/p\. (\d+)/.exec(w.t) || [])[1] || null, quote: w.q, status: "found", edited: !!(s.ed || {})[k], ...(w.t === "Your words" ? { label: "From your description" } : {}) }])),
      listed: !!s.pub, telegram: tg, photos: ev?.photos || [],
      ...(pend?.file && !ev ? { proposal: pend.file } : ev?.proposal ? { proposal: ev.proposal } : {}),
    };
    try {
      const saved = await api.saveEvent(out);
      clearPending("event"); ai.clearCache?.("rank-l:" + saved.id);
      toast(isNew ? `${saved.name} is saved. Here are the sponsors that fit.` : "Changes saved.");
      go(isNew ? `#/find?event=${saved.id}` : "#/events");
    } catch (e) { toast(e.userMessage || e.message || "That didn't save."); }
  };
  const found = Object.keys(E.src).length + (E.needs.length ? 1 : 0), asks = ev ? (ev.requestCount || 0) : 0;
  const file = pend?.file || ev?.proposal;
  return signedIn(session, "Org-event-check", () => ({ $E: E, $save, live: !!(ev && asks), from: E.from,
    $texts: { "Org-find.dc.html": "#/find", "Org-event-add.dc.html": isNew ? "#/events/new" : "#/events" },
    $words: [["Mekong-Youth-Hack-2027.pdf", file?.name || "Your proposal"], ["12 pages · read by AI", (file?.pages ? file.pages + " pages · " : "") + "read by AI"],
      ["AI filled 10 of 11 answers from your proposal.", `AI filled ${found} of 11 answers from your proposal.`], ...(isNew ? [] : [["Check your event", "Edit your event"]]), ["4 sponsors already have it in a request.", `${asks} ${asks === 1 ? "sponsor already has" : "sponsors already have"} it in a request.`]] }),
    { title: isNew ? "Check your event" : "Edit your event" });
}
