/* #/pricing (organizers) and #/pricing/sponsors (design: Pricing, Pricing-sponsors and their phone layouts) */
import { boardScreen } from "../dc/runtime.js";
import "../dc/links.js";

export default async function pricing({ params }) {
  return boardScreen("Pricing", { side: params.side === "sponsors" ? "sponsor" : "org" }, { title: "Pricing" });
}
