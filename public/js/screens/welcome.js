/* Welcome: someone signed in with Google for the first time. Google tells us their name and email, but not whether
   they organize events or sponsor them, so they choose here and name their organization. Then they're in. */
import * as api from "../api/index.js";
import { esc } from "../lib/util.js";
import { icon } from "../ui/icons.js";
import { toast } from "../ui/overlay.js";
import { PRICING } from "../config.js";
import { homeFor } from "../app.js";

export default async function welcome({ session, go }) {
  let picked = null;
  try { picked = sessionStorage.getItem("rs.signupRole"); } catch { picked = null; }
  const role = (r, title, sub) => `
    <label class="role-pick">
      <input type="radio" name="w-role" value="${r}" ${picked === r ? "checked" : ""} required>
      <span class="role-pick-box"><b>${title}</b><span class="muted small">${sub}</span></span>
    </label>`;
  return {
    title: "Finish setting up", chrome: "bare",
    html: `
    <div class="reg">
      <div class="reg-in">
        <div class="stack gap-8">
          <span class="eyebrow">Almost done</span>
          <h1 class="reg-title sm">Welcome${session?.user?.name ? ", " + esc(session.user.name.split(" ")[0]) : ""}</h1>
          <p class="lead">You're signed in with Google${session?.user?.email ? ` as <b>${esc(session.user.email)}</b>` : ""}. Tell us how you'll use RokSponsor.</p>
        </div>
        <form class="panel" novalidate>
          <fieldset class="field" style="border:0;padding:0;margin:0">
            <legend class="field-label">I am…</legend>
            <div class="role-picks">
              ${role("organizer", "An event organizer", "I run events and look for sponsors.")}
              ${role("sponsor", "A sponsor", "My company supports events.")}
            </div>
          </fieldset>
          <div class="field"><label for="w-org" id="w-org-label">Organization or company name</label><input class="input" id="w-org" autocomplete="organization" placeholder="e.g. Mekong Youth Network" required></div>
          <div class="field"><label for="w-name">Your name</label><input class="input" id="w-name" autocomplete="name" value="${esc(session?.user?.name || "")}" required></div>
          <div class="form-error" hidden role="alert"></div>
          <button type="submit" class="btn btn-dark btn-lg btn-block">Continue</button>
          <p class="muted small center-text">Organizers start with ${PRICING.credits.welcome} free credits. Receiving requests is free for sponsors.</p>
          <button type="button" class="link-btn small" data-out style="align-self:center">${icon("arrow-left", 14)} Use a different account</button>
        </form>
      </div>
    </div>`,
    mount(root) {
      const form = root.querySelector("form"), err = root.querySelector(".form-error");
      const label = root.querySelector("#w-org-label"), org = root.querySelector("#w-org");
      const sync = () => {
        const r = form.querySelector('input[name="w-role"]:checked')?.value;
        label.textContent = r === "sponsor" ? "Company name" : r === "organizer" ? "Organization name" : "Organization or company name";
        org.placeholder = r === "sponsor" ? "e.g. Kampot Pepper Co." : "e.g. Mekong Youth Network";
      };
      form.addEventListener("change", sync); sync();
      form.addEventListener("submit", async (e) => {
        e.preventDefault(); err.hidden = true;
        const r = form.querySelector('input[name="w-role"]:checked')?.value;
        if (!r) { err.hidden = false; err.textContent = "Choose organizer or sponsor."; return; }
        const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
        try {
          const s = await api.completeSignup({ role: r, orgName: org.value, name: root.querySelector("#w-name").value });
          toast(`Welcome to RokSponsor, ${esc(s.user.name.split(" ")[0])}.`);
          go(r === "sponsor" ? "#/my-listing" : "#/events/new");
        } catch (ex) { err.hidden = false; err.textContent = ex.userMessage || "Couldn't finish setting up. Try again."; btn.disabled = false; }
      });
      root.querySelector("[data-out]").addEventListener("click", async () => { await api.signOut(); go(await homeFor(null)); });
    },
  };
}
