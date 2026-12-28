/* #/my-listing (design: Sp-start, then Sp-listing): with no listing yet, upload the sponsorship policy (or describe
   it) and AI drafts the listing; then check each part — what you give, what you want back, rules and points —
   and publish. A published listing opens straight in Sp-listing to edit. */
import * as api from "../api/index.js";
import * as ai from "../ai-client.js";
import { signedIn } from "../dc/app.js";
import { clearPending, getPending, setPending } from "../lib/pending.js";
import { dialog, toast } from "../ui/overlay.js";
import { evaluate } from "../lib/fit.js";

const TYPE = { promo: "Promo codes", services: "Service or space", cash: "Cash", product: "Products", products: "Products", media: "Media or posts" };
const CAT = Object.fromEntries(Object.entries(TYPE).map(([k, v]) => [v, k]));
const usd = (n) => (n || n === 0) && n !== "" ? "$" + Number(n).toLocaleString("en-US") : "";
const num = (t) => { const n = Number(String(t || "").replace(/[^\d.]/g, "")); return isFinite(n) && String(t || "").trim() ? n : null; };
const day = (ms) => { const d = new Date(ms); return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`; };
const fromDay = (t) => { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(String(t || "").trim()); return m ? new Date(+m[3], m[2] - 1, +m[1]).getTime() : null; };
const KIND = { yes_no: "yesno", number: "number", choice: "choice", text: "text", file: "file" };
const UNKIND = Object.fromEntries(Object.entries(KIND).map(([k, v]) => [v, k]));

function toBoard(L, org, from, pend) {
  const pol = (s) => s && s.page ? { t: "Policy p. " + s.page, q: s.quote || "" } : from === "words" ? { t: "Your words", q: "" } : null;
  const v = { name: org.name || "", kind: org.kindLabel || "", head: L.title || "", desc: L.about || "", until: day((L.published && L.publishedAt ? L.publishedAt : Date.now()) + (L.closes || 30) * 864e5) };
  const src = from === "file" && pend ? { head: { t: "Policy", q: L.title || "" } } : {};
  const gives = (L.gives || []).map((g, i) => g.category === "cash"
    ? { id: "cash", type: "Cash", name: "Cash", short: "cash", outT: "Cash", say: "cash", f: [["Most per event", "$1,000"], ["Free in this quarter’s budget (only you see this)", "$3,200"]], v: [usd(g.max), ""], ai: [usd(g.max), ""], src: pol(g.source), raw: g }
    : { id: g.id || "g" + i, type: TYPE[g.category] || "Service or space", name: g.label, short: g.label, outT: g.label, say: String(g.label || "").toLowerCase(), f: [["About what it’s worth", "$300"], ["Most per event", "100"]], v: [usd(g.value ?? g.max ?? (g.unitValue && g.maxQty ? Math.round(g.unitValue * g.maxQty) : "")), g.maxQty ? String(g.maxQty) : ""], ai: [], src: pol(g.source), raw: g });
  const wants = (L.wants || []).map((w, i) => ({ id: w.id || "w" + i, t: w.label, most: !!w.starred, src: pol(w.source), raw: w }));
  const rules = [], qs = [];
  for (const r of L.requirements || []) {
    const k = r.rule?.kind, x = r.rule?.value;
    if (r.type === "rule" && k === "city") rules.push({ id: "city", v: Array.isArray(x) ? x : [x], src: pol(r.source), raw: r });
    else if (r.type === "rule" && k === "minGuests") rules.push({ id: "guests", v: Number(x).toLocaleString("en-US"), src: pol(r.source), raw: r });
    else if (r.type === "rule" && k === "notice") rules.push({ id: "notice", v: String(x), src: pol(r.source), raw: r });
    else if (r.type === "rule" && k === "need") rules.push({ id: "ride", v: "1", src: pol(r.source), raw: r });
    else if (r.type === "rule" && k === "wantsMost") rules.push({ id: "most", v: String(x || 1), src: pol(r.source), raw: r });
    else if (r.type === "rule" && k === "maxTotal") { v.limit = usd(x); src.limit = pol(r.source) || undefined; }
    else if (r.type !== "rule") qs.push({ id: r.id || "q" + qs.length, t: r.label, kind: KIND[r.type] || "text", use: "know", crit: "", why: r.why || "", opts: r.options || [], must: (r.accept || [])[0] === "yes" ? "Yes" : "", raw: r });
  }
  if (!src.limit) delete src.limit;
  const crit = (L.criteria || []).map((c, i) => ({ id: "c" + i, name: c.name, hint: c.description || "" }));
  const pts = Object.fromEntries(crit.map((c, i) => [c.id, String(L.criteria[i].weight || 0)]));
  return { from, v, src, gives, wants, rules, crit, pts, qs };
}

function fromBoard(s, base) {
  const rules = [], v = s.v, gone = s.gone || {};
  const ruleOf = { city: (x) => ({ kind: "city", value: x, label: "In " + x.join(" or ") }), guests: (x) => ({ kind: "minGuests", value: num(x), label: `${x}+ guests` }), notice: (x) => ({ kind: "notice", value: num(x), label: `${x}+ days' notice` }), ride: () => ({ kind: "need", value: "transport|ride|home|shuttle|late|pick-up", label: "Guests need transport" }), most: (x) => ({ kind: "wantsMost", value: num(x) || 1, label: "What you want most" }) };
  for (const r of s.rules || []) { if (gone["r-" + r.id] || !ruleOf[r.id]) continue; const o = ruleOf[r.id](r.v); rules.push({ ...(r.raw || {}), id: r.raw?.id || "q-" + r.id, type: "rule", label: r.raw && JSON.stringify(r.raw.rule?.value) === JSON.stringify(o.value) ? r.raw.label : o.label, rule: { kind: o.kind, value: o.value } }); }
  if (num(v.limit)) rules.push({ id: "q-max", type: "rule", label: `${v.limit} or less in total`, rule: { kind: "maxTotal", value: num(v.limit) } });
  const qs = (s.qs || []).filter((q) => !gone["q-" + q.id] && q.t).map((q) => ({ ...(q.raw || {}), id: q.id, type: UNKIND[q.kind] || "text", label: q.t, ...(q.opts?.length ? { options: q.opts } : {}), ...(q.must === "Yes" ? { accept: ["yes"] } : {}), ...(q.why ? { why: q.why } : {}) }));
  const gives = (s.gives || []).filter((g) => !gone[g.id]).map((g) => {
    const cat = g.type === "Cash" ? "cash" : CAT[g.type] || "services", r = g.raw || {};
    if (cat === "cash") return { ...r, id: r.id || "g-cash", label: "Cash", category: "cash", max: num(g.v[0]) ?? r.max ?? null };
    const worth = num(g.v[0]), most = num(g.v[1]);
    return { ...r, id: r.id || g.id, label: g.name || g.outT, category: cat, ...(worth != null ? { value: worth, max: worth } : {}), ...(most != null ? { maxQty: most } : {}) };
  });
  const wants = (s.wants || []).filter((w) => !gone[w.id] && w.t).map((w) => ({ ...(w.raw || {}), id: w.raw?.id || w.id, label: w.t, starred: !!w.most }));
  const crit = (s.crit || []).filter((c) => !gone["c-" + c.id]).map((c) => ({ name: c.name, description: c.hint || "", weight: Number(s.pts[c.id]) || 0 }));
  const until = fromDay(v.until), closes = until ? Math.max(1, Math.round((until - Date.now()) / 864e5)) : base.closes || 30;
  return { ...base, title: v.head || "", about: v.desc || "", closes, gives, wants, requirements: [...rules, ...qs], criteria: crit };
}

function reading(title) {
  const { el, close } = dialog(title, `<div class="stack gap-12" role="status" aria-live="polite"><div class="row gap-8"><span class="spinner ai"></span><b data-step>Starting</b></div><p class="muted small">AI reads it and drafts your listing. You check every part before anything goes live.</p></div>`);
  return { step: (s) => { const b = el.querySelector("[data-step]"); if (b) b.textContent = s.label + (s.pages ? ` (page ${s.page} of ${s.pages})` : ""); }, close };
}

export default async function myListing({ session, query, go, rerender }) {
  const org = session.org || {}, mine = await api.getMyListing().catch(() => null), pend = getPending("listing");
  const cover = org.cover && /^(data:|https?:|img\/)/.test(org.cover) ? org.cover : "";
  window.rsCover = cover ? { src: cover, x: 50, y: 50, z: 1, file: "photo.jpg", mb: 0.3 } : { none: 1 };
  window.rsSaveCover = async (c) => { const src = c && c.src ? c.src : ""; if (src === cover) return; try { await api.updateMyOrg({ cover: src.length > 380000 ? null : src || null }); } catch (e) { toast(e.userMessage || e.message); } };
  const hand = query.get("from") === "hand";
  if (query.get("again") || (!pend && !hand && !(mine && (mine.published || (mine.gives || []).length)))) {
    const $co = { name: org.name || "", kind: org.kindLabel || "" };
    const run = async (input, from) => {
      if ($co.name.trim() && ($co.name !== org.name || $co.kind !== org.kindLabel)) await api.updateMyOrg({ name: $co.name.trim(), kindLabel: $co.kind.trim() }).catch(() => {});
      const r = reading(from === "words" ? "Reading what you wrote" : "Reading your policy");
      try {
        const { data } = await ai.draftListingFromPolicy(input, { onStep: r.step, company: org.name });
        r.close();
        if (data.status === "rejected") return toast(data.reason || "AI couldn't find a sponsorship policy in that. Try another file, or describe it.");
        if (input.file) await api.updateMyOrg({ policy: { name: input.file.name, mb: Math.round(input.file.size / 104857.6) / 10, pages: data.pages || null, path: data.path || null, uploadedAt: new Date().toISOString() } }).catch(() => {});
        setPending("listing", { from, title: data.title, gives: data.gives, wants: data.wantsBack, requirements: data.requirements, tiers: data.tiers });
        rerender();
      } catch (e) { r.close(); toast(e.userMessage || e.message || "AI couldn't read that. Try again."); }
    };
    const $file = () => { const i = document.createElement("input"); i.type = "file"; i.accept = ".pdf,.docx,.doc,.pptx"; i.onchange = () => { const f = i.files && i.files[0]; if (f) run({ file: f }, "file"); }; i.click(); };
    const $describe = (text) => run({ text }, "words");
    return signedIn(session, "Sp-start", () => ({ $file, $describe, $co, $texts: { "Sp-list-hand.dc.html": "#/my-listing?from=hand" } }), { title: "Set up your listing" });
  }
  const base = mine || { title: "", about: "", closes: 30, gives: [], wants: [], requirements: [], criteria: [], tiers: [] };
  const draft = pend ? { ...base, title: pend.title || base.title, gives: pend.gives || [], wants: pend.wants || [], requirements: pend.requirements || [], tiers: pend.tiers || base.tiers } : base;
  const from = pend ? pend.from : hand ? "hand" : "file";
  const $L = { ...toBoard(draft, org, from, pend), tg: session.user.telegram?.username || org.contact?.telegram || "", logo: org.logo || "" };
  const first = !(mine && mine.published);
  const waiting = mine ? (await api.listMyRequests().catch(() => [])).filter((r) => r.status === "sent" || r.status === "opened") : [];
  const fits = waiting.map((r) => { try { const f = evaluate(r.event, mine); return f && f.meets === f.total; } catch (e) { return false; } });
  $L.wMeet = fits.filter(Boolean).length; $L.wMiss = fits.length - $L.wMeet;
  const P = org.policy || {};
  const $publish = async (s, tg) => {
    try {
      if (tg && tg !== $L.tg) await api.updateMyProfile({ telegramUsername: tg });
      await api.updateMyOrg({ ...(s.v.name && s.v.name !== org.name ? { name: s.v.name } : {}), ...(s.v.kind && s.v.kind !== org.kindLabel ? { kindLabel: s.v.kind } : {}) });
      await api.saveMyListing(fromBoard(s, base), { publish: true });
      clearPending("listing"); return true;
    } catch (e) { toast(e.userMessage || e.message || "That didn't publish."); return false; }
  };
  return signedIn(session, "Sp-listing", () => ({ $L, $publish, first, from, named: true,
    $words: [["Grab-Sponsorship-Policy-2027.pdf", P.name || "Your sponsorship policy"], ["8 pages · read by AI", (P.pages ? P.pages + " pages · " : "") + "read by AI"]],
    $texts: { "Sp-inbox.dc.html": "#/inbox", "Sp-start.dc.html": "#/my-listing?again=1" } }), { title: "My listing" });
}
