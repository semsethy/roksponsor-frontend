"use client";
/* Choosing a file, and the progress card while AI reads it.
   const pick = useFilePick(".pdf,.pptx"); const f = await pick();
   <Reading title="Reading your proposal" step={step} /> */
import { useCallback, useRef } from "react";
import { Icon } from "./Icon";

export const PROPOSAL_TYPES = ".pdf,.pptx,.docx,.doc,.ppt,.png,.jpg,.jpeg,.webp";
export const proposalOf = (file: File, data: any) => ({ name: file.name, size: file.size, pages: data?.pages || null, ...(data?.path ? { path: data.path } : {}) });

export function useFilePick(accept = PROPOSAL_TYPES) {
  const input = useRef<HTMLInputElement | null>(null);
  return useCallback(() => new Promise<File | null>((done) => {
    const el = input.current || Object.assign(document.createElement("input"), { type: "file" });
    input.current = el; el.accept = accept; el.value = "";
    el.onchange = () => done(el.files?.[0] || null);
    el.click();
  }), [accept]);
}

export function Reading({ title, step }: { title: string; step?: any }) {
  const label = step?.label || "Starting";
  const page = step?.page && step?.pages ? ` · page ${step.page} of ${step.pages}` : "";
  return (
    <div className="fixed inset-0 z-[65] grid place-items-center bg-ink-strong/40 p-6" role="status" aria-live="polite">
      <div className="anim-in flex w-full max-w-sm flex-col items-center gap-4 rounded-panel bg-white p-8 text-center shadow-pop">
        <span className="grid size-14 place-items-center rounded-full bg-ai-tint text-ai"><Icon name="sparkle" size={26} /></span>
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        <div className="h-1 w-40 overflow-hidden rounded-full bg-line"><i className="block h-full w-1/3 rounded-full bg-ai" style={{ animation: "rs-bar 1.2s ease-in-out infinite" }} /></div>
        <p className="text-sm text-muted">{label}{page}</p>
      </div>
    </div>
  );
}
