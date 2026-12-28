/* #/requests/:id and #/inbox/:id. While the two sides talk, and once they agreed, this is the design's offer page
   (Org-talking and Sp-talking): the lines, what changed, your words, say yes, stop politely, Telegram. Before
   that (sent, opened, not opened in time) and after (report) the request page is still the earlier one. */
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { talkCase, talkView, linesTo } from "../dc/data.js";
import { toast } from "../ui/overlay.js";

export default async function request(ctx) {
  const { session, params, rerender } = ctx, sponsor = session.user.role === "sponsor";
  const r = await api.getRequest(params.id);
  const talked = r && (["talking", "agreed"].includes(r.status) || (["not_a_fit", "withdrawn"].includes(r.status) && r.history.some((h) => h.to === "talking")));
  if (!talked || (r.status === "done")) return (await import(sponsor ? "./sp-request.js" : "./org-request.js")).default(ctx);
  const $act = async (what, body = {}) => {
    try {
      if (what === "yes") return await api.sayYes(r.id);
      if (what === "stop") { await api.stopTalking(r.id, body.words); return true; }
      await api.sendOffer(r.id, { ...linesTo(r, body.lines), words: body.words, telegram: what === "telegram" }); return true;
    } catch (e) { toast(e.userMessage || e.message || "That didn't work. Try again."); return false; }
  };
  void rerender;
  return signedIn(session, sponsor ? "Sp-talking" : "Org-talking", (d) => ({ $case: talkCase(r, d), view: talkView(r, session.user.role), $act,
    $texts: { "Agreed today, 24 Dec. You both have it by email.": `Agreed on ${new Date(r.agreed?.at || r.updatedAt).getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][new Date(r.agreed?.at || r.updatedAt).getMonth()]}. You both have it by email.`,
      "Grab wants most": `${r.sponsor?.short || r.sponsor?.name} wants most`, "You can ask Grab again for your next event.": `You can ask ${r.sponsor?.short || r.sponsor?.name} again for your next event.`,
      "Grab sends the codes by {{due.a}}.": `${r.sponsor?.short || r.sponsor?.name} gives what you agreed before the event.`, "Grab says whether the new date works for them.": `${r.sponsor?.short || r.sponsor?.name} says whether the new date works for them.` } }),
    { title: r.event?.name || "Request" });
}
