/* #/profile (design: Org-profile, and its first-day version): your organization and who sponsors talk to, with a
   preview of what sponsors see. Saving updates the organization and your own profile. */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { smallPicture } from "../dc/data.js";
import { toast } from "../ui/overlay.js";

export default async function profile({ session }) {
  const o = session.org || {}, u = session.user, C = o.contact || {};
  const $P = { fresh: !o.about, tg: u.telegram?.username || C.telegram || "", logo: o.logo || "", cover: o.cover ? (/^(data:|https?:|img\/)/.test(o.cover) ? o.cover : "") : "",
    d: { org: o.name || "", kind: o.kindLabel || "Youth organization", city: o.city || "Phnom Penh", web: o.web || "", about: o.about || "", me: u.name || "", role: C.role || "", mail: C.email || u.email || "", tel: u.telegram?.phone || C.phone || "" } };
  const $save = async (d) => {
    try {
      await api.updateMyOrg({ name: d.org, kindLabel: d.kind, city: d.city, web: d.web, about: d.about, contactRole: d.role, contactEmail: d.mail });
      await api.updateMyProfile({ name: d.me, phone: d.tel }); return true;
    } catch (e) { toast(e.userMessage || e.message || "That didn't save."); return false; }
  };
  const $tg = (v) => api.updateMyProfile({ telegramUsername: v }).catch((e) => toast(e.userMessage || e.message));
  const $logo = async (f) => { const url = await smallPicture(f, 256); if (!url) return ""; try { await api.updateMyOrg({ logo: url }); return url; } catch (e) { toast(e.userMessage || e.message); return ""; } };
  const done = (session.org?.delivered || 0);
  const evs = await api.listMyEvents().catch(() => []), past = evs.filter((e) => e.past).length;
  $P.evs = evs.length;
  const agreed = await api.listMyRequests?.().then((rs) => rs.filter((r) => ["agreed", "reported", "done", "confirmed"].includes(r.status))).catch(() => []) || [];
  return signedIn(session, "Org-profile", () => ({ $P, $save, $tg, $logo,
    $words: [["1 sponsorship confirmed", agreed.length ? `${agreed.length} ${agreed.length === 1 ? "sponsorship" : "sponsorships"} agreed` : "No sponsorships yet"], [" by Monument Books", agreed.length ? " by " + [...new Set(agreed.map((r) => r.sponsor?.name || r.sponsorName).filter(Boolean))].slice(0, 2).join(" and ") : ""], ["3 events: 1 done, 2 coming up", evs.length ? `${evs.length} ${evs.length === 1 ? "event" : "events"}: ${past} done, ${evs.length - past} coming up` : "No events yet"]] }),
    { title: "Your profile" });
}
