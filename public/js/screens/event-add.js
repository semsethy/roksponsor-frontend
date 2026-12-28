/* #/events/new (design: Org-event-add): upload a proposal, or describe the event, and AI fills it in; or fill it in
   yourself. The AI result goes to #/events/new/check, where the organizer checks it before anything is saved. */
import * as ai from "../ai-client.js";
import { signedIn } from "../dc/app.js";
import { setPending, takeFile } from "../lib/pending.js";
import { dialog, toast } from "../ui/overlay.js";

function reading(title) {
  const { el, close } = dialog(title, `<div class="stack gap-12" role="status" aria-live="polite"><div class="row gap-8"><span class="spinner ai"></span><b data-step>Starting</b></div><p class="muted small">AI reads it and fills in your event. You check every answer on the next page before anything is saved.</p></div>`);
  return { step: (s) => { const b = el.querySelector("[data-step]"); if (b) b.textContent = s.label + (s.pages ? ` (page ${s.page} of ${s.pages})` : ""); }, close };
}

let failed = null;   // the last file AI couldn't read: the page shows the design's "We couldn't read …" version

export default async function eventAdd({ session, go, rerender }) {
  const run = async (input, from) => {
    const r = reading(from === "words" ? "Reading what you wrote" : "Reading your proposal");
    try {
      const { data } = await ai.fillEvent(input, { onStep: r.step });
      r.close();
      if (data.status === "rejected") {
        if (input.file) { failed = { name: input.file.name, why: data.reason || "There was no event to read in it." }; rerender(); return; }
        toast(data.reason || "AI couldn't find an event in that. Add a few more words."); return;
      }
      failed = null;
      setPending("event", { ...data, from, text: input.text || "", file: input.file ? { name: input.file.name, size: input.file.size, pages: data.pages || null } : null });
      go("#/events/new/check");
    } catch (e) { r.close(); toast(e.userMessage || e.message || "AI couldn't read that. Try again."); }
  };
  const $file = () => {
    const i = document.createElement("input");
    i.type = "file"; i.accept = ".pdf,.pptx,.docx,.doc,.ppt";
    i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; if (f.size > 20 * 1048576) return toast(`${f.name} is more than 20 MB. Save it smaller and try again.`); run({ file: f }, "file"); };
    i.click();
  };
  const $describe = (text) => run({ text }, "words");
  const handed = takeFile();
  if (handed) setTimeout(() => run({ file: handed }, "file"), 300);   // a file chosen at sign-up
  const texts = { "Org-check-hand.dc.html": "#/events/new/check?from=hand", "Org-events.dc.html": "#/events" };
  if (failed) return signedIn(session, "Org-event-add-failed", () => ({ $file, $describe, $texts: texts,
    $words: [["We couldn't read Mekong-Youth-Hack-scan.pdf", `We couldn't read ${failed.name}`], ["The pages are photos, so there is no text to read. Upload the original PDF, PowerPoint or Word file, or describe your event below.", /original|describe|yourself/i.test(failed.why) ? failed.why : `${failed.why} Upload the original PDF, PowerPoint or Word file, or describe your event below.`]] }), { title: "Add an event" });
  return signedIn(session, "Org-event-add", () => ({ $file, $describe, $texts: texts }), { title: "Add an event" });
}
