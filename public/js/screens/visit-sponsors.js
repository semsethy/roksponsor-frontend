/* #/find for someone not signed in (design: Visit-sponsors): every published sponsor, closing soonest first; the
   first 6 cards are open, the rest wait behind a free Google sign-up. Search, sort and the "what they give" chips work. */
import * as api from "../api/index.js";
import { boardScreen } from "../dc/runtime.js";
import { days, givesSummary, logoOf, wantLine, whatLine } from "../dc/data.js";
import { VISIT_LINKS, visitorGoogle } from "./visitor.js";

export default async function visitSponsors({ query }) {
  const listings = await api.listPublishedListings().catch(() => []);
  const left = (l) => l.publishedAt ? Math.max(0, Math.ceil((l.publishedAt + (l.closes || 30) * 864e5 - Date.now()) / 864e5)) : l.closes;
  const $sponsors = listings.map((l) => [l.org?.name, "/_blob/" + logoOf(l.org), l.org?.kindLabel || "Sponsor", l.title, givesSummary(l), "", "", `${left(l)} days left`, "", ""]);
  const by = (f) => Object.fromEntries(listings.map((l) => [l.org?.name, f(l)]));
  return boardScreen("Visit-sponsors", {
    $sponsors, $WHAT: by(whatLine), $wants: by(wantLine), $color: by((l) => l.org?.color || "#25376B"), $hrefs: by((l) => `#/listing/${l.id}`),
    $PIC: Object.fromEntries(listings.filter((l) => l.org?.cover).map((l) => [l.org.name, [/^(data:|https?:|img\/)/.test(l.org.cover) ? l.org.cover : "/_blob/" + l.org.cover, "object-position: 50% 50%; transform-origin: 50% 50%; transform: scale(1)", ""]])),
    empty: !listings.length, search: query.get("q") || "", $google: visitorGoogle, $texts: VISIT_LINKS,
    ...(listings.some((l) => l.demo) ? {} : { $words: [["Sample data for a prototype. The brands named here are examples, not RokSponsor partners.", ""]] }),
  }, { title: "Find sponsors" });
}
