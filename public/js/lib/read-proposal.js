/* js/lib/read-proposal.js: choosing a proposal and showing that AI is reading it. Used by "Add an event" and by
   "Upload a new proposal" on a saved event. */
import { dialog, toast } from "../ui/overlay.js";

export function reading(title) {
  const { el, close } = dialog(title, `<div class="stack gap-12" role="status" aria-live="polite"><div class="row gap-8"><span class="spinner ai"></span><b data-step>Starting</b></div><p class="muted small">AI reads it and fills in your event. You check every answer on the next page before anything is saved.</p></div>`);
  return { step: (s) => { const b = el.querySelector("[data-step]"); if (b) b.textContent = s.label + (s.pages ? ` (page ${s.page} of ${s.pages})` : ""); }, close };
}
/* opens the file picker; onFile gets a file of 20 MB or less */
export const FILE_TYPES = ".pdf,.pptx,.docx,.doc,.ppt,.png,.jpg,.jpeg,.webp";
export function pickProposal(onFile) {
  const i = document.createElement("input");
  i.type = "file"; i.accept = FILE_TYPES;
  i.onchange = () => { const f = i.files && i.files[0]; if (!f) return; if (f.size > 20 * 1048576) return toast(`${f.name} is more than 20 MB. Save it smaller and try again.`); onFile(f); };
  i.click();
}
/* what the event keeps about the file: its place in storage too, so it can be opened later */
export const proposalOf = (file, data) => ({ name: file.name, size: file.size, pages: data.pages || null, ...(data.path ? { path: data.path } : {}) });
