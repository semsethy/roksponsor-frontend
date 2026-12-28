/* #/find-events for a signed-in sponsor (design: Sp-find): events looking for sponsors, best fit for your listing first. */
import { signedIn } from "../dc/app.js";
import { spFind } from "../dc/data.js";
import { handedQuery } from "../ui/visit.js";

export default async function findEvents({ session, query }) {
  const q = query.get("q") || handedQuery();
  return signedIn(session, "Sp-find", (d) => spFind(d, q), { title: "Find events" });
}
