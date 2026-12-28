/* #/requests, #/inbox, #/offers, #/agreed and #/deals (design: Org-requests and Sp-inbox, with their offers and
   agreed views): every request, grouped by whose move it is. */
import { signedIn } from "../dc/app.js";
import { orgRequests, spInbox } from "../dc/data.js";

const VIEW = { requests: "new", inbox: "new", offers: "offers", agreed: "agreed", deals: "agreed" };
export default async function requests({ session, path }) {
  const view = VIEW[String(path || location.hash).replace(/^#?\/?/, "").split(/[/?]/)[0]] || "new";
  const title = view === "offers" ? "Offers" : view === "agreed" ? "Agreed and reports" : "Requests";
  if (session.user.role === "sponsor") return signedIn(session, "Sp-inbox", (d) => spInbox(d, view), { title });
  return signedIn(session, "Org-requests", (d) => orgRequests(d, view), { title });
}
