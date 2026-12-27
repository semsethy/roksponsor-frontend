/* js/ui/telegram.js: the Telegram username field. There's no bot: people type their username once (on their event,
   listing or profile), and everyone signed in sees it with their email, next to a "Message on Telegram" button.
   The same checks run in the backend (app/services/mail.py). */
import { esc, attr } from "../lib/util.js";
import { icon } from "./icons.js";

/* '@Name', 'name', 't.me/name' or 'https://t.me/name' → 'Name' */
export function cleanTelegram(raw) {
  let v = String(raw || "").trim().replace(/^(https?:\/\/)?(www\.)?(t|telegram)\.me\//i, "");
  return v.split("/")[0].split("?")[0].replace(/^@+/, "").trim();
}

/* "" when usable, else what to fix */
export function telegramProblem(v) {
  if (!v) return "Add your Telegram username.";
  if (/^\+?[\d\s()-]{6,}$/.test(v)) return "That's a phone number. Add your Telegram username, the name that starts with @.";
  if (!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(v)) return "A Telegram username has 5 to 32 English letters, numbers or _, and starts with a letter.";
  return "";
}

/* the field. `who`: who will see it ("Sponsors" or "Organizers"); `email`: shown beside it, from the account */
export function telegramField(user, { id = "tg-user", who = "", email = "", phone = false, value } = {}) {
  const t = user?.telegram || {};
  const v = value ?? t.username ?? "";
  return `
  <div class="tg-field stack gap-8" data-tg-field="${attr(id)}">
    <label class="field-label" for="${attr(id)}">Your Telegram username <span class="muted small" style="font-weight:400">(required)</span></label>
    <div class="tg-input"><span aria-hidden="true">@</span><input class="input" id="${attr(id)}" value="${attr(v)}" placeholder="yourname" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="${attr(id)}-msg" aria-required="true"></div>
    <span class="muted small" id="${attr(id)}-msg">${who ? `${esc(who)} who open it see it next to your email${email ? ` (${esc(email)})` : ""}, so they can message you before or after a request.` : "In Telegram: Settings, then Username. You can paste your t.me link too."}</span>
    ${phone ? `<label class="mini-label">Phone (optional, shown once you're talking)<input class="input" id="tg-phone" value="${attr(t.phone || "")}" placeholder="+855 12 345 678" inputmode="tel"></label>` : ""}
  </div>`;
}

/* checks the field as the person leaves it, and shows what to fix under it */
export function bindTelegram(root, id = "tg-user") {
  const input = root.querySelector(`#${id}`);
  if (!input) return;
  const msg = root.querySelector(`#${id}-msg`), hint = msg ? msg.innerHTML : "";
  const show = () => {
    const v = cleanTelegram(input.value), p = v ? telegramProblem(v) : "";
    input.setAttribute("aria-invalid", p ? "true" : "false");
    if (msg) { msg.innerHTML = p ? `<span class="err-text">${icon("alert", 14)} ${esc(p)}</span>` : v ? `${icon("check", 14, "green")} It opens <a href="https://t.me/${esc(v)}" target="_blank" rel="noopener">t.me/${esc(v)}</a>.` : hint; }
  };
  input.addEventListener("blur", show);
  input.addEventListener("input", () => { if (input.getAttribute("aria-invalid") === "true") show(); });
}

/* reads the field: { value, error } */
export function readTelegram(root, id = "tg-user") {
  const input = root.querySelector(`#${id}`);
  const value = cleanTelegram(input ? input.value : "");
  const error = telegramProblem(value);
  if (error && input) { input.setAttribute("aria-invalid", "true"); input.focus(); const msg = root.querySelector(`#${id}-msg`); if (msg) msg.innerHTML = `<span class="err-text">${esc(error)}</span>`; }
  return { value, error };
}

/* what others see on a listing or an event: Message on Telegram, and the email */
export function reachOut(contact, { name = "", signedIn = true } = {}) {
  if (!signedIn) return `<span class="muted small">Their Telegram and email show here once you're signed in.</span>`;
  const tg = cleanTelegram(contact?.telegram), email = contact?.email || "";
  if (!tg && !email) return `<span class="muted small">${esc(name || "They")} haven't added a Telegram username yet.</span>`;
  return `<div class="contact-btns">
    ${tg ? `<a class="btn btn-tg btn-block" href="https://t.me/${esc(tg)}" target="_blank" rel="noopener">${icon("telegram", 18)}Message @${esc(tg)}</a>` : ""}
    ${email ? `<a class="btn btn-ghost btn-block" href="mailto:${esc(email)}">${icon("mail", 18)}${esc(email)}</a>` : ""}
  </div>`;
}
