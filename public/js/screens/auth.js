/* #/signin, #/register, #/register/:role and #/welcome (design: Main / Register-organizer, one board with its steps).
   Google only, as decided: the email and password parts of the design are hidden. #/welcome is the "One last thing"
   step after someone's first Google sign-in (their name and email come from Google; they add the organization's
   name, and pick organizer or sponsor if they didn't before), then the design's "Do you have a proposal / policy?". */
import * as api from "../api/index.js";
import { boardScreen } from "../dc/runtime.js";
import { landingFor, openSignIn } from "../ui/auth.js";
import { toast } from "../ui/overlay.js";

const SIDE = "rs.signupRole";
const side0 = () => { try { return sessionStorage.getItem(SIDE) || ""; } catch { return ""; } };

export default async function auth({ params, session, go }) {
  const path = location.hash.replace(/^#\//, "").split("?")[0];
  const welcome = path.startsWith("welcome");
  const role = params.role === "sponsor" ? "sponsor" : params.role === "organizer" ? "organizer" : "";
  const $google = async (side) => {
    if (side) try { sessionStorage.setItem(SIDE, side === "org" ? "organizer" : side); } catch { /* private mode */ }
    try { await api.signInWithGoogle(); }   // leaves for Google; comes back signed in (app.js lands them)
    catch (e) { toast(e.userMessage || "Couldn't open Google sign-in. Try again."); throw e; }
  };
  const map = {
    "Colour-home-2B.dc.html": "#/", "Visit-sponsors.dc.html": "#/find", "Visit-sponsors-open.dc.html": "#/find",
    "Visit-events.dc.html": "#/find-events", "Visit-events-open.dc.html": "#/find-events",
    "S2-add.dc.html": "#/events/new", "S2-describe.dc.html": "#/events/new", "Sp-start-named.dc.html": "#/my-listing", "S2-sp-describe.dc.html": "#/my-listing",
  };
  let props;
  if (welcome) {
    const s = side0(), u = session?.user || {};
    const $finish = async ({ side, org, nm }) => {
      try {
        const done = await api.completeSignup({ role: side === "sponsor" ? "sponsor" : "organizer", orgName: org, name: nm || u.name });
        try { sessionStorage.removeItem(SIDE); } catch { /* ignore */ }
        props.$home = (await import("../app.js")).takeBackTo() || landingFor(done); return true;
      } catch (e) { toast(e.userMessage || e.message || "That didn't save. Try again."); return false; }
    };
    props = { view: s ? "google" : "new", side: s === "sponsor" ? "sponsor" : s ? "organizer" : "none", $who: { nm: u.name || "", em: u.email || "", org: "" }, $google, $finish, $out: async () => { await api.signOut().catch(() => {}); location.hash = "#/signin"; } };
  } else {
    props = { view: path.startsWith("register") ? (role ? "up" : "pick") : "in", side: role || "", $google };
  }
  props.$texts = map;
  const view = boardScreen("Main", props, { title: welcome ? "One last thing" : path.startsWith("register") ? "Sign up" : "Sign in" });
  const demos = welcome ? [] : await api.listDemoAccounts().catch(() => []);
  if (!demos.length) return view;
  return { ...view, mount(root) {
    view.mount?.(root);
    root.insertAdjacentHTML("beforeend", `<button type="button" class="btn btn-ghost btn-sm demo-open" data-demo-open style="position:fixed;right:16px;top:16px;z-index:50">Try a demo account</button>`);
    root.querySelector("[data-demo-open]").addEventListener("click", () => openSignIn({ role }));
  } };
}
