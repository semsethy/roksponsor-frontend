/* #/company (design: Sp-company): the company, its card in Find sponsors with a photo, the team, Telegram and the
   sponsorship policy file. Everything saves to the backend as the person changes it. */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { toast } from "../ui/overlay.js";

const SEATS = { explorer: 1, starter: 2, professional: 5, enterprise: 20 };
const SIZES = ["Small, up to 50 people", "Medium, 50 to 250", "Large, more than 250"];
const ini = (t) => String(t || "?").replace(/@.*/, "").split(/[\s._-]+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase() || "?";
const say = (e) => toast(e.userMessage || e.message || "That didn't save.");

/* shrink a photo to send: the card keeps up to 1400 px; the server takes up to ~300 KB */
function smaller(src) {
  if (!src || src.length < 380000) return Promise.resolve(src);
  return new Promise((ok) => { const im = new Image(); im.onload = () => { const k = 1000 / im.width, c = document.createElement("canvas"); c.width = 1000; c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL("image/jpeg", 0.78)); }; im.onerror = () => ok(""); im.src = src; });
}

export default async function company({ session }) {
  const o = session.org || {}, u = session.user;
  const bill = await api.getBilling().catch(() => ({ plan: "explorer" }));
  const listing = await api.getMyListing().catch(() => null);
  const pol = o.policy && o.policy.name ? { name: o.policy.name, mb: o.policy.mb || 1, when: (o.policy.pages ? o.policy.pages + " pages, " : "") + "added " + new Date(o.policy.uploadedAt || Date.now()).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) } : null;
  const team = (o.team || []).map((m, i) => ({ id: "m" + i, name: m.email && m.wait ? m.email : m.name, d: m.wait ? "Invited, waiting for them to join" : (m.role === "Owner" ? "Owner" : m.role || "Teammate"), ini: m.mark || ini(m.name), role: m.role === "Owner" ? undefined : m.role || "Say yes or no", wait: !!m.wait, me: m.name === u.name && !m.wait }));
  if (!team.some((m) => m.me)) team.unshift({ id: "me", name: "You", d: (session.org?.contact?.role || "Owner"), ini: ini(u.name), me: true });
  else team.forEach((m) => { if (m.me) { m.d = "You · " + m.d; } });
  const cover = o.cover && /^(data:|https?:|img\/)/.test(o.cover) ? o.cover : "";
  window.rsCover = cover ? { src: cover, x: 50, y: 50, z: 1, file: "photo.jpg", mb: 0.3 } : { none: 1 };
  try { sessionStorage.removeItem("rs-cover"); } catch (e) {}
  let lastCover = cover;
  window.rsSaveCover = async (c) => {
    const src = c && c.src ? await smaller(c.src) : "";
    if (src === lastCover) return;
    try { await api.updateMyOrg({ cover: src || null }); lastCover = src; } catch (e) { say(e); }
  };
  const days = o.replyDays || 3;
  const $C = {
    fresh: !o.about, seats: SEATS[bill.plan] || 1, ppl: team, tg: u.telegram?.username || o.contact?.telegram || "", logo: o.logo || "", pol,
    d: { name: o.name || "", kind: o.kindLabel || "Something else", city: o.city || "Phnom Penh", size: SIZES.find((s) => s.startsWith(o.size || "~")) || o.size || "Medium, 50 to 250", reply: days >= 14 ? "2 weeks" : days >= 7 ? "1 week" : days >= 3 ? "3 days" : "1 day", about: o.about || "" },
  };
  const $save = async (d) => {
    try { await api.updateMyOrg({ name: d.name, kindLabel: d.kind, city: d.city, size: d.size.split(",")[0], about: d.about, replyDays: { "1 day": 1, "3 days": 3, "1 week": 7, "2 weeks": 14 }[d.reply] || 3 }); return true; }
    catch (e) { say(e); return false; }
  };
  const $invite = async (email, role) => { try { await api.inviteTeammate(email, role); return ""; } catch (e) { return e.userMessage || e.message || "That invite didn't go."; } };
  const $role = (email, role) => api.changeTeammate(email, { role }).catch(say);
  const $remove = (email) => api.changeTeammate(email, { remove: true }).catch(say);
  const $back = (m) => m.wait && api.inviteTeammate(m.name, m.role).catch(say);
  const $tg = (v) => api.updateMyProfile({ telegramUsername: v }).catch(say);
  let keptPol = o.policy || null;
  const $policy = async (f) => {
    if (!f) { try { await api.updateMyOrg({ policy: null }); } catch (e) { say(e); } return true; }
    try { const up = await api.uploadFile(f, "policies"); const p = { name: f.name, mb: Math.round(f.size / 104857.6) / 10, path: up?.path || null, uploadedAt: new Date().toISOString() }; await api.updateMyOrg({ policy: p }); keptPol = p; return true; }
    catch (e) { say(e); return false; }
  };
  const $policyBack = () => keptPol && api.updateMyOrg({ policy: keptPol }).catch(say);
  const L = listing || {}, give = (L.gives || [])[0], top = Math.max(0, ...(L.tiers || []).map((t) => Number(t.value ?? t.amount ?? 0) || 0));
  const left = L.published && L.publishedAt ? Math.max(0, Math.ceil((L.publishedAt + (L.closes || 30) * 864e5 - Date.now()) / 864e5)) : null;
  $C.card = { phS: "none", phL: (o.kindLabel || "Sponsor") + (left != null ? ` · ${left} days left` : ""), phW: give ? give.label : "What you give comes from your listing", phF: (L.requirements || [])[0]?.label || "-", phN: top ? `Up to $${top.toLocaleString("en-US")}` : "-" };
  return signedIn(session, "Sp-company", () => ({ $C, $save, $invite, $role, $remove, $back, $tg, $policy, $policyBack }),
    { title: "Your company" });
}
