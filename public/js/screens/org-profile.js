/* Organizer profile: name, organization, and the Telegram link. */
import * as api from "../api/index.js";
import { esc, attr } from "../lib/util.js";
import { logo } from "../ui/components.js";
import { toast } from "../ui/overlay.js";
import { telegramField, bindTelegram, readTelegram } from "../ui/telegram.js";
import { PRICING } from "../config.js";

export default async function orgProfile({ session, rerender }) {
  const { user, org } = session;
  const w = await api.getWallet();
  return {
    title: "Your profile",
    html: `
    <main class="page page-narrow">
      <div class="page-head"><h1 class="h1">Your profile</h1><p class="lead">Sponsors see this on every request you send.</p></div>
      <div class="cols">
        <section class="panel col-main">
          <div class="row">${logo(org, "lg")}<span class="stack"><b class="h3">${esc(org.name)}</b><span class="muted small">Organizer · ${org.delivered || 0} sponsorships delivered</span></span></div>
          <div class="grid-2">
            <label class="mini-label">Organization name<input class="input" id="p-org" value="${attr(org.name)}"></label>
            <label class="mini-label">Your name<input class="input" id="p-name" value="${attr(user.name)}"></label>
          </div>
          <div class="hr"></div>
          <div class="stack gap-6"><h2 class="h2">How sponsors reach you</h2><span class="muted small">Your Telegram username and email show on your events and requests. News about your requests comes to ${esc(user.email)}.</span></div>
          <div id="tg">${telegramField(user, { who: "Sponsors", email: org.contact?.email || user.email, phone: true })}</div>
          <button type="button" class="btn btn-dark" style="align-self:flex-start" data-action="save">Save</button>
        </section>
        <aside class="col-side">
          <a class="panel panel-sm plan-mini" href="#/credits"><b>Credits</b><span class="big-num">${w.fc} FC</span><span class="muted small">Enough for ${w.requestsLeft} request${w.requestsLeft === 1 ? "" : "s"}. Requests a sponsor doesn't open within ${PRICING.credits.unopenedRefundDays} days are refunded.</span><span class="link-btn">Top up →</span></a>
          <div class="side-note ai"><b>Account</b><span>${esc(user.email)}</span></div>
        </aside>
      </div>
    </main>`,
    mount(root) {
      bindTelegram(root);
      root.querySelector('[data-action="save"]').addEventListener("click", async () => {
        const tg = readTelegram(root); if (tg.error) return;
        await api.updateMyProfile({ name: root.querySelector("#p-name").value, telegramUsername: tg.value, phone: root.querySelector("#tg-phone").value });
        await api.updateMyOrg({ name: root.querySelector("#p-org").value.trim() || org.name });
        toast("Profile saved."); rerender();
      });
    },
  };
}
