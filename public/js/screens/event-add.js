/* #/events/new (design: Org-event-add): upload a proposal, or describe the event, and AI fills it in; or fill it in
   yourself. The AI result goes to #/events/new/check, where the organizer checks it before anything is saved.
   #/events/:id/refill is the same page for a saved event: the result goes to its edit page, and still isn't saved. */
import * as ai from "../ai-client.js";
import * as api from "../api/index.js";
import { signedIn } from "../dc/app.js";
import { getPending, setPending, takeFile } from "../lib/pending.js";
import { pickProposal, proposalOf, reading } from "../lib/read-proposal.js";
import { toast } from "../ui/overlay.js";

let failed = null;   // the last file AI couldn't read: the page shows the design's "We couldn't read …" version

const REFILL = { "Add an event": "Refill your event", "You do this once per event. Every request you send reuses it.": "AI replaces the answers it finds. The rest stays as it is, and nothing changes for sponsors until you press Save.",
  "My events": "Back to your event", "Or fill it in yourself": "Or change it by hand", "11 answers in 4 short parts. You can still use the text box for any part.": "Go back to the form. Your answers are still there.", "Fill it in myself": "Back to the form",
  "You can leave things out. We ask about them next.": "What you leave out stays as it is now.", "Check what was filled in, and add what’s missing.": "Check the new answers on your event.",
  "See sponsors sorted by how well they fit this event.": "Undo them if you prefer what you had.", "Ask one: AI suggests what to ask for. You review and send.": "Press Save when it looks right. Requests you already sent stay as you sent them." };

export default async function eventAdd({ session, params = {}, go, rerender }) {
  const id = params.id || "", key = "event-" + id, back = `#/events/${id}/check`;
  let ev = null;
  if (id) {
    ev = await api.getEvent(id).catch(() => null);
    if (!ev || ev.orgId !== session.org.id) { go("#/events"); return null; }
  }
  if (failed && failed.id !== id) failed = null;
  const run = async (input, from) => {
    const r = reading(from === "words" ? "Reading what you wrote" : "Reading your proposal");
    try {
      const { data } = await ai.fillEvent(input, { onStep: r.step });
      r.close();
      if (data.status === "rejected") {
        if (input.file) { failed = { id, name: input.file.name, why: data.reason || "There was no event to read in it." }; rerender(); return; }
        toast(data.reason || "AI couldn't find an event in that. Add a few more words."); return;
      }
      failed = null;
      const read = { ...data, from, text: input.text || "", file: input.file ? proposalOf(input.file, data) : null };
      if (id) setPending(key, { at: ev.updatedAt, ...getPending(key), ai: read }); else setPending("event", read);
      go(id ? back : "#/events/new/check");
    } catch (e) { r.close(); toast(e.userMessage || e.message || "AI couldn't read that. Try again."); }
  };
  const $file = () => pickProposal((f) => run({ file: f }, "file"));
  const $describe = (text) => run({ text }, "words");
  const handed = takeFile();
  if (handed) setTimeout(() => run({ file: handed }, "file"), 300);   // a file chosen at sign-up
  const texts = id ? { ...REFILL, "Org-check-hand.dc.html": back, "Org-events.dc.html": back } : { "Org-check-hand.dc.html": "#/events/new/check?from=hand", "Org-events.dc.html": "#/events" };
  const title = id ? "Refill your event" : "Add an event";
  if (failed) return signedIn(session, "Org-event-add-failed", () => ({ $file, $describe, $texts: texts,
    $words: [["We couldn't read Mekong-Youth-Hack-scan.pdf", `We couldn't read ${failed.name}`], ["The pages are photos, so there is no text to read. Upload the original PDF, PowerPoint or Word file, or describe your event below.", /original|describe|yourself/i.test(failed.why) ? failed.why : `${failed.why} Upload the original PDF, PowerPoint or Word file, or describe your event below.`]] }), { title });
  return signedIn(session, "Org-event-add", () => ({ $file, $describe, $texts: texts }), { title });
}
