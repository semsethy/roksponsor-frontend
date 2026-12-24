/* Register-role: each account is either an organizer or a sponsor. */
import { icon } from "../ui/icons.js";

export const authAside = () => `
  <aside class="auth-aside">
    <a class="brand" href="#/"><span class="brand-mark lg">${icon("logo", 22)}</span><span class="brand-name lg">RokSponsor</span></a>
    <div class="stack gap-22" style="max-width:520px">
      <h2 class="auth-hero">Event sponsorship, <span class="serif green">without the email chase.</span></h2>
      <p class="lead lg">Organizers find sponsors and send one clear request. Sponsors see every request ranked against their own rules, and reply in one tap.</p>
      <ol class="num-list">
        <li><span>1</span><span><b>Sponsors publish what they give</b> and what they want back.</span></li>
        <li><span>2</span><span><b>Organizers send a request</b>: they upload a proposal once, and AI fills each request.</span></li>
        <li><span>3</span><span><b>They talk on Telegram</b>, agree, and close with a short report.</span></li>
      </ol>
    </div>
    <p class="muted small">Made in Phnom Penh for events across Cambodia.</p>
  </aside>`;

const G_LOGO = `<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;
export const googleButton = (label = "Continue with Google") => `<button type="button" class="btn btn-ghost btn-lg btn-block btn-google" data-google>${G_LOGO}<span>${label}</span></button>`;

const check = (t) => `<li>${icon("check", 18, "green")}${t}</li>`;

export default async function registerRole() {
  return {
    title: "Create an account", chrome: "bare",
    html: `
    <div class="reg">
      <div class="reg-in wide">
        <div class="row between"><a class="brand" href="#/"><span class="brand-mark">${icon("logo", 18)}</span><span class="brand-name">RokSponsor</span></a><span class="muted">Have an account? <a href="#/signin">Sign in</a></span></div>
        <div class="stack gap-10 center-text" style="align-items:center">
          <span class="eyebrow">Step 1 of 2</span>
          <h1 class="reg-title">How will you use RokSponsor?</h1>
          <p class="lead">Pick one. Each account is either an organizer or a sponsor.</p>
        </div>
        <div class="role-grid">
          <a class="role-card primary" href="#/register/organizer">
            <span class="role-ic blue">${icon("calendar", 28)}</span>
            <span class="stack gap-6"><b class="role-t">I organize events</b><span class="muted">Hackathons, festivals, runs, workshops. You need sponsors.</span></span>
            <ul class="ticks">${check("Find sponsors and see if your event qualifies")}${check("Upload your proposal once; AI fills every request")}${check("Follow each request until it's done")}</ul>
            <span class="btn btn-dark btn-block">Continue as an organizer</span>
          </a>
          <a class="role-card" href="#/register/sponsor">
            <span class="role-ic">${icon("building", 28, "green")}</span>
            <span class="stack gap-6"><b class="role-t">I sponsor events</b><span class="muted">A company giving cash, products, promo codes or services.</span></span>
            <ul class="ticks">${check("Publish what you give and what you want back")}${check("Get requests ranked against your rules")}${check("AI drafts your listing from your sponsorship policy")}</ul>
            <span class="btn btn-ghost btn-block">Continue as a sponsor</span>
          </a>
        </div>
      </div>
    </div>`,
  };
}
