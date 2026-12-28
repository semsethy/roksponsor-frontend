/* #/credits (design: Org-credits with its pay and paid views): requests left, packs, another number, KHQR or card,
   the receipt, and the history. #/credits?for=<listingId>&event=<eventId> is the "none left, buy 1 for a saved request" case.
   Payments go through the backend (services/payments.py); until a provider is connected they run in test mode. */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { dm, logoOf, orgDashboard } from "../dc/data.js";

export default async function credits({ session, query }) {
  const forL = query.get("for"), forE = query.get("event");
  return signedIn(session, "Org-credits", async (d) => {
    const w = d.wallet || { fc: 0, ledger: [], perRequest: 10 }, per = w.perRequest || 10, left = Math.floor((w.fc || 0) / per);
    const buys = w.ledger.filter((l) => /^Bought/.test(l.text)).length;
    const listing = forL ? await api.getListing(forL).catch(() => null) : null;
    const kind = forL && left === 0 ? "request" : !d.requests.length && !buys ? "fresh" : buys ? "full" : "first";
    const reqOf = (id) => d.requests.find((r) => r.id === id);
    const hist = w.ledger.map((l) => { const r = l.requestId && reqOf(l.requestId), n = Math.round(l.n / per), img = r ? "/_blob/" + logoOf(r.sponsor) : "";
      return { img, noImg: !img, t: l.text.split(":")[0].replace(/^Refund: withdrawn before it was opened$/, "Back: withdrawn before it was opened"),
        d: [dm(l.at), r?.event?.name, r && r.status === "sent" ? "not opened yet" : ""].filter(Boolean).join(" · "),
        n: `${n > 0 ? "+" : "−"}${Math.abs(n)} ${Math.abs(n) === 1 ? "request" : "requests"}`, left: `${Math.floor(l.bal / per)} left` }; });
    const waiting = d.requests.filter((r) => r.status === "sent" && r.paidFc && !r.refunded).sort((a, b) => a.createdAt - b.createdAt)[0];
    const sp = listing?.org?.name || "the sponsor";
    const dash = await orgDashboard(d).catch(() => null), F = dash?.$F || [], ev = d.events.find((e) => !e.past);
    const fits = F.map((f) => ({ href: f[7] + ".dc.html", img: "/_blob/" + f[2], n: f[1], d: f[4] }));
    const $pay = {
      start: (n, way) => api.createPayment({ what: "credits", n, way }).catch(() => null),
      result: async (id, ok) => { try { const p = await api.testPayment(id, ok); return p; } catch { return null; } },
    };
    return { kind, $left: left, $pay, $payer: d.org?.name, $today: dm(Date.now()),
      $next: forL ? `@#/ask/${forL}${forE ? "?event=" + forE : ""}.dc.html` : undefined,
      $x: { hist, fits, fitsT: fits.length ? `${fits.length} ${fits.length === 1 ? "sponsor fits" : "sponsors fit"} ${ev?.name || "your event"}` : "", back: waiting ? { img: "/_blob/" + logoOf(waiting.sponsor), t: "1 may come back", d: `${waiting.sponsor?.name} hasn’t opened yours. If they don’t by ${dm(waiting.createdAt + 14 * 864e5)}, you get it back.` } : null },
      $words: [["Your request to Grab Cambodia", `Your request to ${sp}`], ["Your request to Grab", `Your request to ${sp}`], ["Send your request to Grab", `Send your request to ${sp}`], ["Grab", sp], ["20 Dec", dm(Date.now())], ["Mekong Youth Network", d.org?.name || ""]],
      $texts: { "/_blob/f6b3955e5331d094dda64b96626cd7e8": listing ? "/_blob/" + logoOf(listing.org) : "/_blob/f6b3955e5331d094dda64b96626cd7e8", "Org-req-review-limit.dc.html": forL ? `@#/ask/${forL}${forE ? "?event=" + forE : ""}.dc.html` : "@#/requests.dc.html" } };
  }, { title: "Requests and credits" });
}
