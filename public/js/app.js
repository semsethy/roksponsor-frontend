/* js/app.js: hash router, sign-in guard, role → first screen, the app chrome and global actions.
   A screen module exports default async (ctx) => ({ title, html, mount(root), chrome?: "app" | "bare" }). */
import * as api from "./api/index.js";
import { topbar, demoBanner } from "./ui/topbar.js";
import { toast, dialog, confirmDialog } from "./ui/overlay.js";
import { errorBox, logo } from "./ui/components.js";
import { esc, $, $$ } from "./lib/util.js";
import { landingFor } from "./ui/auth.js";

const R = (pattern, mod, opts = {}) => ({ parts: pattern.split("/").filter(Boolean), mod, ...opts });
const ROUTES = [
  R("", "home", { chrome: "bare", public: true }),
  /* sign-in is a pop-up over the home page: Google only (ui/auth.js) */
  R("signin", "auth", { chrome: "bare", public: true, guestOnly: true }),
  R("register", "auth", { chrome: "bare", public: true, guestOnly: true }),
  R("register/:role", "auth", { chrome: "bare", public: true, guestOnly: true }),
  R("welcome", "auth", { chrome: "bare", public: true }),
  R("pricing", "pricing", { chrome: "bare", public: true }),
  R("pricing/:side", "pricing", { chrome: "bare", public: true }),
  R("help", "help", { chrome: "bare", public: true }),
  R("signout", "signout", { chrome: "bare", public: true }),
  R("board/:name", "board", { chrome: "bare", public: true }),
  R("home/:v", "home", { chrome: "bare", public: true }),   // first sign-in: organizer or sponsor, the organization's name (a pop-up)
  /* organizer */
  /* "visit": what someone who isn't signed in sees on the same address (look around first, ui/visit.js) */
  R("find", "find", { role: "organizer", chrome: "bare", visit: "visit-sponsors" }),
  R("listing/:id", "listing", { role: "organizer", chrome: "bare", visit: "visit-sponsor" }),
  R("ask/:listingId", "ask", { role: "organizer", chrome: "bare" }),
  R("ask/:listingId/review", "review", { role: "organizer", chrome: "bare" }),
  R("events", "events", { role: "organizer", chrome: "bare" }),
  R("events/new", "event-add", { role: "organizer", chrome: "bare" }),
  R("events/new/check", "event-check", { role: "organizer", chrome: "bare" }),
  R("events/:id/check", "event-check", { role: "organizer", chrome: "bare" }),
  R("events/:id/refill", "event-add", { role: "organizer", chrome: "bare" }),
  R("requests", "requests", { role: "any", chrome: "bare" }),
  R("offers", "requests", { role: "any", chrome: "bare" }),
  R("agreed", "requests", { role: "any", chrome: "bare" }),
  R("deals", "requests", { role: "any", chrome: "bare" }),
  R("requests/:id", "request", { role: "organizer", nav: "requests" }),
  R("credits", "credits", { role: "organizer", chrome: "bare" }),
  R("profile", "profile", { role: "organizer", chrome: "bare" }),
  R("invite/:id", "invite", { role: "organizer", chrome: "bare" }),
  /* both */
  R("ongoing", "ongoing", { role: "any", nav: "requests" }),
  /* sponsor */
  R("dashboard", "dashboard", { role: "any", chrome: "bare" }),
  R("company", "company", { role: "sponsor", chrome: "bare" }),
  R("inbox", "requests", { role: "any", chrome: "bare" }),
  R("inbox/:id", "request", { role: "sponsor", nav: "inbox" }),
  R("my-listing", "my-listing", { role: "sponsor", chrome: "bare" }),
  R("find-events", "find-events", { role: "sponsor", chrome: "bare", visit: "visit-events" }),
  R("event/:id", "event", { role: "sponsor", chrome: "bare", visit: "visit-event" }),
  R("plan", "plan", { role: "sponsor", chrome: "bare" }),
];

function parse() {
  const [path, q] = (location.hash || "#/").slice(1).split("?");
  return { parts: path.split("/").filter(Boolean), query: new URLSearchParams(q || "") };
}
function match(parts) {
  for (const r of ROUTES) {
    if (r.parts.length !== parts.length) continue;
    const params = {};
    if (r.parts.every((p, i) => (p.startsWith(":") ? ((params[p.slice(1)] = decodeURIComponent(parts[i])), true) : p === parts[i]))) return { route: r, params };
  }
  return null;
}
export const go = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };
export async function homeFor(session) {
  if (!session) return "#/";
  if (session.needsOnboarding) return "#/welcome";
  return landingFor(session);   // Find sponsors (organizers) or Find events (sponsors)
}
/* set just before leaving for Google: when the person comes back signed in, they land on the Find page, or back on the
   page they were looking at (a visitor page that opened sign-up) */
function justSignedIn() {
  try { const v = sessionStorage.getItem("rs.afterSignIn"); if (v) sessionStorage.removeItem("rs.afterSignIn"); return !!v; } catch { return false; }
}
export function takeBackTo() {
  try { const v = sessionStorage.getItem("rs.backTo"); if (v) { sessionStorage.removeItem("rs.backTo"); sessionStorage.setItem("rs.opened", v); } return v || null; } catch { return null; }
}
async function landing(session) { return takeBackTo() || homeFor(session); }

let renderId = 0, current = null;
const app = () => document.getElementById("app");

async function chromeData(session) {
  const sponsor = session.user.role === "sponsor";
  const [reqs, notifications, wallet, billing, budget] = await Promise.all([api.listMyRequests(), api.listNotifications(),
    sponsor ? null : api.getWallet(), sponsor ? api.getBilling() : null, sponsor ? api.getBudget() : null]);
  const reportDue = (r) => r.status === "agreed" && r.event && r.event.start && new Date(r.event.end || r.event.start) < new Date();
  return {
    counts: {
      yourTurn: reqs.filter((r) => r.status === "talking").length,
      toDecide: reqs.filter((r) => r.status === "sent").length,
      ongoing: reqs.filter((r) => r.status === "agreed" && (sponsor || reportDue(r))).length,
    },
    wallet, billing, budget, notifications,
  };
}

/* While a page gets its data: the design's loading layout for that page (Load-* boards), once the top bar knows the
   person's names (so no sample names show), or for visitors. Other pages keep the thin bar along the top. */
const LOADING = { events: "Load-Org-events", "events/:id/check": "Load-Org-event-check", "listing/:id": "Load-Org-listing", "event/:id": "Load-Sp-event",
  inbox: "Load-Sp-inbox", "inbox/:id": "Load-Sp-review", requests: "Load-M-Org-requests" };
const LOADING_VISIT = { find: "Load-Visit-sponsors", "find-events": "Load-Visit-events" };
async function showLoading(route, session, id) {
  try {
    const path = route.parts.join("/"), phone = window.innerWidth < 700;
    let name = session ? LOADING[path] : LOADING_VISIT[path];
    if (name && /^Load-M-/.test(name) && !phone) name = null;           // the phone-only loading layouts
    if (!name || (session && !(await import("./dc/app.js")).hasTop()) || keepingScroll) return;
    const { boardScreen } = await import("./dc/runtime.js");
    const v = boardScreen(name, {}, { title: "" });
    if (id !== renderId) return;
    app().innerHTML = `${demoBanner()}<div id="screen" class="screen-loading">${v.html}</div>`;
    v.mount?.($("#screen"));
  } catch (e) { /* the bar is enough */ }
}
let keepingScroll = false, slowTimer = null;

export async function render({ keep = false } = {}) {
  const id = ++renderId;
  keepingScroll = keep;
  const { parts, query } = parse();
  const m = match(parts);
  const session = await api.getSession();
  if (!m) return go(await homeFor(session));
  const { route, params } = m;
  if (session && !session.needsOnboarding && justSignedIn()) return go(await landing(session));
  const isWelcome = parts[0] === "welcome";
  if (session?.needsOnboarding && !isWelcome) return go("#/welcome");
  if (isWelcome && !session?.needsOnboarding) return go(await homeFor(session));
  if (route.role && !session && !route.visit) return go(`#/signin?next=${encodeURIComponent(location.hash)}`);
  if (route.role && session && route.role !== "any" && session.user.role !== route.role) return go(await homeFor(session));
  if (route.guestOnly && session) return go(await homeFor(session));

  let view;
  /* the loading bar shows only if this page is slow, and only while it is the page being shown: a newer page change
     cancels it (an older one used to fire after the new page was up and leave everything faded until a refresh) */
  clearTimeout(slowTimer);
  slowTimer = setTimeout(() => { if (id !== renderId) return; document.body.classList.add("is-loading"); app().setAttribute("aria-busy", "true"); showLoading(route, session, id); }, 250);
  const slow = slowTimer;
  const done = () => { clearTimeout(slow); if (id === renderId) { document.body.classList.remove("is-loading"); app().removeAttribute("aria-busy"); } };
  try {
    const mod = await import(`./screens/${route.role && !session && route.visit ? route.visit : route.mod}.js`);
    view = await mod.default({ params, query, session, keep, rerender: () => render({ keep: true }), go });
  } catch (e) {
    console.error(e);
    view = { title: "Error", html: `<main class="page">${errorBox(e.userMessage || e.message || "This page couldn't load.", "reload")}</main>` };
  }
  if (id !== renderId) return;
  if (!view) { done(); return; }
  const chrome = view.chrome || route.chrome || "app";
  const y = window.scrollY;
  let top = "";
  if (chrome === "app" && session) top = topbar({ session, active: route.nav, ...(await chromeData(session)) });
  if (id !== renderId) return;
  document.title = view.title ? `${view.title} · RokSponsor` : "RokSponsor";
  try { current?.view?.unmount?.(); } catch { /* ignore */ }   // a design board stops its timers and animations
  done();
  app().innerHTML = `${demoBanner()}${top}<div id="screen" class="screen-${esc(route.mod)}">${view.html}</div>`;
  current = { view, route };
  if (view.mount) try { view.mount($("#screen")); } catch (e) { console.error(e); }
  if (session && !keep) { try { if (sessionStorage.getItem("rs.opened") === location.hash) { sessionStorage.removeItem("rs.opened"); toast("You’re in. You can see everything now."); } } catch { /* ignore */ } }
  if (keep) window.scrollTo(0, y);
  else { window.scrollTo(0, 0); const h = $("#screen h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
}

/* refresh just the top bar (badges, credits or budget, notifications) after a change */
async function refreshChrome() {
  const session = await api.getSession();
  const header = $(".topbar");
  if (!header || !session || !current) return;
  const tmp = document.createElement("div");
  tmp.innerHTML = topbar({ session, active: current.route.nav, ...(await chromeData(session)) });
  header.replaceWith(tmp.firstElementChild);
}
api.onChange((e) => {
  if (e && e.remote) {
    const busy = document.activeElement && document.activeElement.closest("#screen") && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (!busy && !document.querySelector("dialog[open]")) render({ keep: true }); else refreshChrome();
  } else refreshChrome();
});

/* ---------- global actions ---------- */
function closePops(except) { $$(".pop").forEach((p) => { if (p !== except) { p.hidden = true; const b = p.previousElementSibling; if (b) b.setAttribute("aria-expanded", "false"); } }); }
document.addEventListener("click", async (e) => {
  const a = e.target.closest("[data-action]");
  if (!e.target.closest(".pop-wrap")) closePops();
  if (!a) return;
  const act = a.dataset.action;
  if (act === "toggle-notifs" || act === "toggle-menu") {
    const pop = a.nextElementSibling; const open = pop.hidden;
    closePops(pop); pop.hidden = !open; a.setAttribute("aria-expanded", String(open));
  } else if (act === "read-notifs") { await api.markNotificationsRead(); }
  else if (act === "sign-out") { await api.signOut(); go("#/"); toast("You're signed out."); }
  else if (act === "reset-demo") {
    if (await confirmDialog("Reset the demo?", "This puts every event, listing and request back the way the demo started, in this browser.", { ok: "Reset demo" })) {
      await api.resetDemo(); (await import("./ai-client.js")).clearCache(); toast("Demo reset."); render();
    }
  } else if (act === "switch-account") switchAccount();
  else if (act === "reload") render({ keep: true });
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closePops(); });

export async function switchAccount() {
  const list = await api.listDemoAccounts();
  const group = (role, title) => `<h3 class="h4">${title}</h3><div class="acct-list">${list.filter((a) => a.role === role).map((a) => `<button type="button" class="acct" data-user="${a.userId}">${logo({ kind: role, color: a.color, mark: a.mark }, "sm")}<span><b>${esc(a.orgName)}</b><span class="muted small">${esc(a.name)} · ${esc(a.email)}</span></span></button>`).join("")}</div>`;
  const { el, close } = dialog("Switch demo account", `<p class="muted">Every demo account shares the password <b>demo1234</b>. Tip: open a second tab and sign in as the other side to see changes arrive live.</p>${group("organizer", "Organizers")}${group("sponsor", "Sponsors")}`, { wide: true });
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-user]");
    if (!b) return;
    const s = await api.signInDemo(b.dataset.user);
    close(); toast(`Signed in as ${esc(s.org.name)}.`);
    go(await homeFor(s));
  });
}

window.addEventListener("hashchange", () => render());
render();
