"use client";
/* After the event: the organizer's report (numbers and a photo or link for each promise), and the sponsor's check of
   it (confirm, or ask for what's missing). */
import { useState } from "react";
import * as api from "@/lib/api";
import { dm } from "@/lib/views";
import { Button, Input, Textarea, Field, Icon, useOverlay } from "@/components/ui";
import { NextCard } from "./parts";

const readImage = (f: File) => new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(f); });

export function ReportForm({ r, done }: { r: any; done: () => void }) {
  const SPs = r.sponsor?.short || r.sponsor?.name;
  const old = r.report || {};
  const [guests, setGuests] = useState(String(old.guests ?? r.event?.guests ?? ""));
  const [summary, setSummary] = useState(old.summary || "");
  const [proofs, setProofs] = useState<any[]>(() => (r.returns || []).map((x: any) => { const p = (old.proofs || []).find((q: any) => q.label === x.label) || {}; return { label: x.label, preview: p.url || "", link: p.link || "" }; }));
  const [busy, setBusy] = useState(false);
  const { toast } = useOverlay();
  const set = (i: number, patch: any) => setProofs((ps) => ps.map((p, n) => (n === i ? { ...p, ...patch } : p)));
  const send = async () => {
    setBusy(true);
    try { await api.sendReport(r.id, { summary, guests: +guests || null, proofs: proofs.map(({ preview, ...p }) => (/^data:/.test(preview) ? { ...p, preview } : p)), again: r.status === "done" }); toast(`${SPs} has your report.`); done(); }
    catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); }
    finally { setBusy(false); }
  };
  return (
    <section className="rounded-panel border border-line bg-white p-6 shadow-panel">
      <h2 className="font-display text-xl font-semibold">{old.moreAsked ? `${SPs} asked for more` : "Send your report"}</h2>
      <p className="mt-1 text-muted">{old.moreAsked ? `“${old.moreAsked.text}” Add it, then send the report again.` : `Your event ended on ${dm(r.event?.end || r.event?.start)}. Add the numbers and proof for each thing ${SPs} was promised.`}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-[200px_1fr]">
        <Field label="Guests who came"><Input inputMode="numeric" value={guests} onChange={(e) => setGuests(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="How it went, in a few lines"><Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={3} /></Field>
      </div>
      <h3 className="mt-6 font-semibold">Proof for each promise</h3>
      <ul className="mt-3 flex flex-col gap-3">
        {proofs.map((p, i) => (
          <li key={i} className="flex flex-wrap items-center gap-3 rounded-card border border-line p-3">
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-soft">{p.preview ? <img src={p.preview} alt="" className="size-full object-cover" /> : <Icon name="image" className="text-muted" />}</span>
            <b className="min-w-[160px] flex-1">{p.label}</b>
            <label className="cursor-pointer rounded-control border border-line-strong px-3.5 py-2 text-sm font-semibold hover:bg-soft">
              {p.preview ? "Change photo" : "Add a photo"}<input type="file" accept="image/*" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) set(i, { preview: await readImage(f) }); }} />
            </label>
            <Input aria-label="Or a link" placeholder="or a link" value={p.link} onChange={(e) => set(i, { link: e.target.value })} className="min-h-10 w-56" />
          </li>
        ))}
      </ul>
      <Button size="lg" className="mt-6" icon="send" loading={busy} onClick={send}>{r.status === "done" ? "Send the report again" : "Send the report"}</Button>
    </section>
  );
}

export function ReportView({ r }: { r: any }) {
  const rep = r.report || {};
  return (
    <section className="rounded-panel border border-line bg-white p-6 shadow-panel">
      <h2 className="font-display text-xl font-semibold">The report</h2>
      <p className="mt-2"><b className="font-display text-3xl">{rep.guests ? Number(rep.guests).toLocaleString("en-US") : "–"}</b> <span className="text-muted">guests{r.event?.guests ? ` · ${Number(r.event.guests).toLocaleString("en-US")} expected` : ""}</span></p>
      {rep.summary && <p className="mt-3 text-ink-soft">{rep.summary}</p>}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {(rep.proofs || []).map((p: any, i: number) => (
          <li key={i} className="flex items-center gap-3 rounded-card border border-line p-3">
            <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-soft">{p.url ? <img src={p.url} alt="" className="size-full object-cover" /> : <Icon name="image" className="text-muted" />}</span>
            <span className="min-w-0"><b className="block">{p.label}</b>{p.link ? <a href={p.link} target="_blank" rel="noreferrer" className="text-sm text-brand underline">Open the link</a> : <span className="text-sm text-muted">{p.url || p.path ? "Photo added" : "Nothing added"}</span>}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* the sponsor checks the report */
export function ReportCheck({ r, done }: { r: any; done: () => void }) {
  const rep = r.report || {};
  const [more, setMore] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const { toast } = useOverlay();
  const run = async (w: string, fn: () => Promise<any>, msg: string) => { setBusy(w); try { await fn(); toast(msg); done(); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); } finally { setBusy(null); } };
  if (rep.confirmedAt) return <NextCard title="You confirmed the report" tone="brand"><p>On {dm(rep.confirmedAt)}. It counts as a confirmed sponsorship for {r.organizer?.name}.</p></NextCard>;
  return (
    <NextCard title="Check their report">
      <p className="text-muted">Answer by {dm((rep.sentAt || r.updatedAt) + 7 * 864e5)}. If something is missing, ask for it.</p>
      {more ? (
        <>
          <Field label="What's missing?"><Textarea value={text} onChange={(e) => setText(e.target.value)} rows={2} placeholder="Could you add a photo of our logo on the programme?" /></Field>
          <Button variant="secondary" loading={busy === "more"} disabled={!text.trim()} onClick={() => run("more", () => api.askMoreInReport(r.id, text), `${r.organizer?.name} is asked.`)}>Ask for it</Button>
        </>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button icon="check" loading={busy === "ok"} onClick={() => run("ok", () => api.confirmReport(r.id), "Report confirmed. Thank you.")}>Confirm the report</Button>
          <Button variant="secondary" onClick={() => setMore(true)}>Something is missing</Button>
        </div>
      )}
    </NextCard>
  );
}
