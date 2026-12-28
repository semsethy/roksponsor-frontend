/* #/invite/:id (design: Org-invite): a sponsor saw the event in Find events and invited the organizer to ask them.
   It shows what they give and how the event fits their rules; asking is free, or say "Not this time". */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { ago, logoOf } from "../dc/data.js";
import { evaluate } from "../lib/fit.js";
import { toast } from "../ui/overlay.js";

const usd = (n) => "$" + Number(n).toLocaleString("en-US");

export default async function invite({ session, params, go }) {
  const inv = (await api.listMyInvites({ all: true }).catch(() => [])).find((i) => i.id === params.id);
  if (!inv) { toast("That invitation isn't there any more."); go("#/requests"); return null; }
  const [ev, listings] = await Promise.all([api.getEvent(inv.eventId), api.listPublishedListings()]);
  const l = listings.find((x) => x.orgId === inv.sponsorOrgId);
  if (!l || !ev) { toast("That sponsor's listing isn't open any more."); go("#/requests"); return null; }
  const who = l.org?.name || "This sponsor", short = who.split(" ")[0];
  const cap = (l.requirements || []).find((r) => r.rule?.kind === "maxTotal")?.rule.value;
  const gives = (l.gives || []).map((g) => g.label).slice(0, 3).join(", ") + (cap ? `, up to ${usd(cap)} an event` : "");
  const left = l.publishedAt ? Math.ceil((l.publishedAt + (l.closes || 30) * 864e5 - Date.now()) / 864e5) : null;
  let f = null; try { f = evaluate(ev, l); } catch (e) {}
  const fits = (f?.rows || []).filter((r) => r.ok !== null).map((r) => ({ t: r.req.label, d: r.evidence || "", ok: !!r.ok }));
  const $I = { who, short, ev: ev.name, when: ago(inv.at).toLowerCase(), gives, wants: (l.wants || []).filter((w) => w.starred).map((w) => w.label).slice(0, 4),
    closes: left == null ? "Open" : left <= 0 ? "Closed" : `In ${left} ${left === 1 ? "day" : "days"}`, band: f ? `${f.band || "Good"} fit` : "Fit not checked", fits, no: !!inv.declinedAt };
  if (!$I.wants.length) $I.wants = (l.wants || []).map((w) => w.label).slice(0, 3);
  const $answer = (no) => api.answerInvite(inv.id, no).catch((e) => toast(e.userMessage || e.message));
  return signedIn(session, "Org-invite", () => ({ $I, $answer,
    $texts: { "/_blob/5cc854426afa6fed3d582cf288b7d9b1": "/_blob/" + logoOf(l.org), "Org-req-review-free.dc.html": `#/ask/${l.id}?event=${ev.id}`, "Org-requests.dc.html": "#/requests" } }),
    { title: `${who} invited you` });
}
