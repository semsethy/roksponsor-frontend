/* js/lib/open-proposal.js: opens an event's proposal in a new tab. The files are private, so the server gives a link that
   works for 10 minutes. The tab opens first, inside the click, or the browser would block it as a pop-up. */
import * as api from "../api/index.js";
import { toast } from "../ui/overlay.js";

export async function openProposal(eventId) {
  const w = window.open("", "_blank");
  if (w) w.opener = null;
  try {
    const { url } = await api.getProposalLink(eventId);
    if (w) w.location.replace(url); else window.location.href = url;
  } catch (e) { w?.close(); toast(e.userMessage || "Couldn't open the proposal. Try again."); }
}
