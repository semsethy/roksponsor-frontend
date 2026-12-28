/* #/find for a signed-in organizer (design: Org-find): every sponsor taking requests, ranked by how well it fits the
   event picked at the top, with search, filters, new and saved. */
import { signedIn } from "../dc/app.js";
import { orgFind } from "../dc/data.js";
import { handedQuery } from "../ui/visit.js";

export default async function find({ session, query }) {
  const q = query.get("q") || handedQuery();
  return signedIn(session, "Org-find", (d) => orgFind(d, query, q), { title: "Find sponsors" });
}
