/* #/dashboard (design: Org-dashboard and Sp-dashboard, with their first-day states): the side menu, what each event
   needs and how far it got, who waits for you, sponsors for what is missing, and what's next. */
import { signedIn } from "../dc/app.js";
import { orgDashboard, spDashboard } from "../dc/data.js";

export default async function dashboard({ session }) {
  if (session.user.role === "sponsor") return signedIn(session, "Sp-dashboard", spDashboard, { title: "Dashboard" });
  return signedIn(session, "Org-dashboard", orgDashboard, { title: "Dashboard" });
}
