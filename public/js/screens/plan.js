/* #/plan (design: Sp-plan with its pay and paid views): your plan, what you use of it, changing plan from the next
   month (can be undone), paying by KHQR or card, and the receipts. Payments run in test mode until a provider is connected. */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dm = (t) => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]}`; };
const dmy = (t) => { const d = new Date(t); return `${d.getDate()} ${MON[d.getMonth()]} ${d.getFullYear()}`; };
const NAME = { explorer: "Explorer", starter: "Starter", professional: "Professional", enterprise: "Enterprise" };

export default async function plan({ session }) {
  return signedIn(session, "Sp-plan", async (d) => {
    const b = d.billing || (await api.getBilling().catch(() => null)) || { plan: "explorer", invoices: [] };
    const renewT = b.renews ? +new Date(b.renews) : Date.now() + 30 * 864e5, after = new Date(renewT); after.setMonth(after.getMonth() + 1);
    const $B = { plan: b.plan || "explorer", next: b.next || "", due: b.renews ? (renewT - Date.now()) / 864e5 <= 2 : false, renew: dm(renewT), codeDay: dm(renewT - 7 * 864e5), after: dm(after), month: dm(after), today: dm(Date.now()),
      used: [b.listings || 0, b.team || 1, b.screened || 0], who: d.org?.name || "",
      inv: (b.invoices || []).map((i) => [i.receipt || "—", dmy(i.at), NAME[i.plan] || i.plan, i.amount]) };
    return { $B,
      $pay: { start: (want, way) => api.createPayment({ what: "plan", plan: want, way }).catch(() => null),
        result: async (id, ok) => { try { return await api.testPayment(id, ok); } catch { return null; } } },
      $plan: (id) => api.schedulePlan(id).catch(() => {}),
      $words: [["Grab Cambodia", d.org?.name || ""]] };
  }, { title: "Plan and billing" });
}
