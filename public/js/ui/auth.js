/* js/ui/auth.js: sign-in is one pop-up with one button, "Continue with Google". It signs people in or up; there's no
   email and password. Someone new then answers two quick things in a second pop-up (organizer or sponsor, the
   organization's name, their name), and everyone lands on Find sponsors (organizers) or Find events (sponsors). */
import * as api from "../api/index.js";
import { esc, attr } from "../lib/util.js";
import { icon } from "./icons.js";
import { dialog, toast } from "./overlay.js";
import { logo } from "./components.js";
import { PRICING } from "../config.js";

const G_LOGO = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

/* where someone lands after signing in */
export const landingFor = (session) => (session?.user?.role === "sponsor" ? "#/find-events" : "#/find");

let open = null;   // one pop-up at a time

/* "Sign in or sign up": Google only. `role` ("organizer" | "sponsor") pre-picks the answer in the next step. */
export async function openSignIn({ role } = {}) {
  if (open) return;
  if (role) try { sessionStorage.setItem("rs.signupRole", role); } catch { /* private mode */ }
  // the pop-up opens at once; the demo accounts (if this site has them) arrive a moment later
  const demos = [];
  const demoRow = (a) => `<button type="button" class="demo-acct" data-demo="${attr(a.userId)}">${logo({ kind: a.role, color: a.color, mark: a.mark }, "sm")}<span><b>${a.role === "sponsor" ? "Sponsor" : "Organizer"} · ${esc(a.orgName)}</b><span class="muted small">${esc(a.name)}</span></span>${icon("arrow-right", 18)}</button>`;
  const pick = [demos.find((a) => a.role === "organizer"), demos.find((a) => a.role === "sponsor")].filter(Boolean);
  const { el, close } = dialog("Sign in or sign up", `
    <p class="muted" style="margin:0">With your Google account. Free, no card.</p>
    <button type="button" class="btn btn-ghost btn-lg btn-block btn-google" data-google>${G_LOGO}<span>Continue with Google</span></button>
    <p class="muted small center-text" style="margin:0">New here or coming back, it's the same button. No password to remember.</p>
    <div class="form-error" hidden role="alert"></div>
    ${pick.length ? `<div class="demo-box">
      <div class="row between wrap"><b>Try the demo</b><span class="demo-tag">Demo data</span></div>
      ${pick.map(demoRow).join("")}
      ${demos.length > 2 ? `<button type="button" class="link-btn small" data-more>More demo accounts</button>` : ""}
    </div>` : ""}
    <p class="muted xs center-text" style="margin:0">By continuing you agree to the Terms and the Privacy Policy.</p>`, { onClose: () => {
    open = null;
    // closed without signing in: drop #/signin from the address so a reload doesn't reopen it
    if (/^#\/(signin|register)/.test(location.hash)) history.replaceState(null, "", location.pathname + location.search + "#/");
  } });
  open = el;
  api.listDemoAccounts().catch(() => []).then((list) => {
    const pick2 = [list.find((a) => a.role === "organizer"), list.find((a) => a.role === "sponsor")].filter(Boolean);
    if (!pick2.length || !el.isConnected || el.querySelector(".demo-box")) return;
    el.querySelector(".form-error").insertAdjacentHTML("afterend", `<div class="demo-box"><div class="row between wrap"><b>Try the demo</b><span class="demo-tag">Demo data</span></div>${pick2.map(demoRow).join("")}${list.length > 2 ? `<button type="button" class="link-btn small" data-more>More demo accounts</button>` : ""}</div>`);
  });
  const err = el.querySelector(".form-error");
  el.addEventListener("click", async (e) => {
    if (e.target.closest("[data-google]")) {
      err.hidden = true;
      const b = e.target.closest("[data-google]"); b.disabled = true; b.querySelector("span").textContent = "Opening Google…";
      try { await api.signInWithGoogle(); }   // leaves for Google; comes back signed in (app.js finishes the landing)
      catch (ex) { err.hidden = false; err.textContent = ex.userMessage || "Couldn't open Google sign-in. Try again."; b.disabled = false; b.querySelector("span").textContent = "Continue with Google"; }
    }
    const d = e.target.closest("[data-demo]");
    if (d) {
      const s = await api.signInDemo(d.dataset.demo);
      close(); toast(`Signed in as ${esc(s.org.name)} (demo).`);
      { const app = await import("../app.js"); app.go(app.takeBackTo() || landingFor(s)); }
    }
    if (e.target.closest("[data-more]")) { close(); (await import("../app.js")).switchAccount(); }
  });
}

/* the first time only: organizer or sponsor, the organization's name and your name */
export function openOnboarding(session) {
  if (open) return;
  let picked = null;
  try { picked = sessionStorage.getItem("rs.signupRole"); } catch { picked = null; }
  const role = (r, title, sub) => `
    <label class="role-pick">
      <input type="radio" name="w-role" value="${r}" ${picked === r ? "checked" : ""} required>
      <span class="role-pick-box"><b>${title}</b><span class="muted small">${sub}</span></span>
    </label>`;
  const first = session?.user?.name ? ", " + session.user.name.split(" ")[0] : "";
  const { el, close } = dialog(`Welcome${first}! Tell us about you`, `
    <form class="stack gap-14" novalidate>
      <p class="muted" style="margin:0">Asked once${session?.user?.email ? `, for <b>${esc(session.user.email)}</b>` : ""}. You can change it later in your profile.</p>
      <fieldset class="field" style="border:0;padding:0;margin:0">
        <legend class="field-label">What do you want to do?</legend>
        <div class="role-picks">
          ${role("organizer", "I organize events", "I'm looking for sponsors.")}
          ${role("sponsor", "I sponsor events", "We give cash, products or services.")}
        </div>
      </fieldset>
      <div class="field"><label for="w-org" id="w-org-label">Organization or company name</label><input class="input" id="w-org" autocomplete="organization" placeholder="e.g. Mekong Youth Network" required></div>
      <div class="field"><label for="w-name">Your name</label><input class="input" id="w-name" autocomplete="name" value="${attr(session?.user?.name || "")}" required></div>
      <div class="form-error" hidden role="alert"></div>
      <button type="submit" class="btn btn-dark btn-lg btn-block">Continue</button>
      <p class="muted small center-text" style="margin:0">Organizers start with ${PRICING.credits.welcome} free credits. Receiving requests is free for sponsors.</p>
      <button type="button" class="link-btn small" data-out style="align-self:center">${icon("arrow-left", 14)} Use a different Google account</button>
    </form>`, { onClose: () => { open = null; } });
  open = el;
  const form = el.querySelector("form"), err = el.querySelector(".form-error");
  const label = el.querySelector("#w-org-label"), org = el.querySelector("#w-org");
  const sync = () => {
    const r = form.querySelector('input[name="w-role"]:checked')?.value;
    label.textContent = r === "sponsor" ? "Company name" : r === "organizer" ? "Organization name" : "Organization or company name";
    org.placeholder = r === "sponsor" ? "e.g. Kampot Pepper Co." : "e.g. Mekong Youth Network";
    const b = form.querySelector('[type="submit"]'); b.textContent = r === "sponsor" ? "Continue to Find events" : r === "organizer" ? "Continue to Find sponsors" : "Continue";
  };
  form.addEventListener("change", sync); sync();
  form.addEventListener("submit", async (e) => {
    e.preventDefault(); err.hidden = true;
    const r = form.querySelector('input[name="w-role"]:checked')?.value;
    if (!r) { err.hidden = false; err.textContent = "Pick one: organizer or sponsor."; return; }
    if (!org.value.trim()) { err.hidden = false; err.textContent = r === "sponsor" ? "Add your company's name." : "Add your organization's name."; org.focus(); return; }
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      const s = await api.completeSignup({ role: r, orgName: org.value, name: el.querySelector("#w-name").value });
      close(); toast(`Welcome to RokSponsor, ${esc(s.user.name.split(" ")[0])}.`);
      { const app = await import("../app.js"); app.go(app.takeBackTo() || landingFor(s)); }
    } catch (ex) { err.hidden = false; err.textContent = ex.userMessage || "Couldn't finish setting up. Try again."; btn.disabled = false; }
  });
  el.querySelector("[data-out]").addEventListener("click", async () => { close(); await api.signOut(); location.hash = "#/"; });
}
