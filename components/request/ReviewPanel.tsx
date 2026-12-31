"use client";
/* A sponsor's first look at a new request: the AI score and why, the rules it meets, what it asks against the
   budget, its packages and files, and the answer: interested, yes as it is, or not a fit. */
import { useState } from "react";
import * as api from "@/lib/api";
import { reviewData, usd, dm, localDay } from "@/lib/views";
import { REOPEN_DAYS } from "@/lib/config";
import { Button, Textarea, Icon, Pill, AiTag, useOverlay, Field, cx } from "@/components/ui";
import { ScoreRing } from "@/components/requests/RequestRow";
import { NextCard, atOf } from "./parts";

export function ReviewPanel({ r, d, next, done }: { r: any; d: any; next?: any; done: () => void }) {
  const v = reviewData(r, d, next);
  const { toast, open } = useOverlay();
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (what: string, fn: () => Promise<any>, msg: string) => {
    setBusy(what);
    try { await fn(); toast(msg); done(); } catch (e: any) { toast(e.userMessage || e.message || "That didn't work. Try again.", { tone: "error" }); }
    finally { setBusy(null); }
  };
  const budgetLeft = d.budget?.total ? d.budget.left : null;

  if (r.status === "not_a_fit") {
    const said = atOf(r, "not_a_fit") || r.updatedAt, until = said + REOPEN_DAYS * 864e5, starts = r.event?.start;
    const canUndo = Date.now() < until && !(starts && starts <= localDay());
    return (
      <NextCard title="You said it’s not a fit">
        <p className="text-muted">{r.decline?.text ? `You wrote: “${r.decline.text}”` : "You didn't write a reason."}</p>
        {canUndo && <><p className="text-sm text-muted">You can undo this until {dm(starts ? Math.min(until, +new Date(starts) - 864e5) : until)}. {v.who} is told if you do.</p>
          <Button variant="secondary" icon="undo" loading={busy === "reopen"} onClick={() => run("reopen", () => api.reopenRequest(r.id), "The request is open again.")}>Undo</Button></>}
      </NextCard>
    );
  }

  const decline = () => open((close) => <DeclineForm reasons={v.reasons || []} who={v.who} onSend={async (t) => { close(); await run("no", () => api.declineRequest(r.id, t), `${v.who} is told, with your words.`); }} />, { title: "Not a fit this time", wide: true });

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-panel border border-ai-line bg-ai-wash p-6 shadow-panel">
        <div className="flex flex-wrap items-start gap-5">
          <ScoreRing n={v.score} size={84} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><Pill tone="outline" className="border-brand text-brand-text">{v.band} fit</Pill><AiTag>Scored by AI</AiTag></div>
            <p className="mt-2 text-lg font-semibold leading-7">{v.headT}</p>
            <p className="mt-1 text-sm text-muted">AI scores against what you said you want. You decide.</p>
          </div>
        </div>
        {v.crit.length > 0 && (
          <ul className="mt-5 divide-y divide-ai-line border-t border-ai-line">
            {v.crit.map((c: any, i: number) => (
              <li key={i} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto]">
                <div><b className="block">{c.n}</b><span className="text-sm text-muted">“{c.q}”{c.src ? ` · ${c.src}` : ""}</span></div>
                <div className="flex items-center gap-3 sm:justify-end">
                  <span className="flex gap-1" aria-label={c.r}>{[0, 1, 2, 3].map((k) => <span key={k} className={cx("size-3 rounded-full", k < parseInt(c.r) ? "bg-brand" : "border-2 border-field")} />)}</span>
                  <b className="w-20 text-right">{c.p} <span className="font-normal text-muted">{c.of}</span></b>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid items-start gap-6 md:grid-cols-2">
        <NextCard title={v.rulesT}><p className="text-muted">{v.rulesD}</p></NextCard>
        <NextCard title={`They ask ${usd(v.ask)}`}>
          <p className="text-muted">{v.askD}</p>
          {budgetLeft != null && <p className={cx("text-sm font-semibold", v.ask > budgetLeft ? "text-warn" : "text-brand-text")}>{v.ask > budgetLeft ? `${usd(v.ask - budgetLeft)} over the ${usd(budgetLeft)} free in your budget` : `${usd(Math.max(0, budgetLeft - v.ask))} free after it`}</p>}
          {(v.backs || []).length > 0 && <p className="text-sm">You get back: {v.backs.join(", ")}</p>}
        </NextCard>
      </div>

      {v.packs.length > 0 && (
        <section className="rounded-panel border border-line bg-white p-6 shadow-panel">
          <h2 className="font-display text-xl font-semibold">Their packages</h2>
          <p className="text-sm text-muted">Pick one to offer it as it is, or say you’re interested and talk.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {v.packs.map((p: any) => (
              <div key={p.id} className={cx("flex flex-col gap-2 rounded-card border p-4", p.main ? "border-brand bg-brand-wash" : "border-line")}>
                <div className="flex items-center justify-between gap-2"><b>{p.n}</b>{p.main && <Pill tone="brand">They asked for this</Pill>}</div>
                <b className="font-display text-2xl">{p.price || usd(p.total)}</b>
                {p.meta && <span className="text-sm text-muted">{p.meta}</span>}
                <ul className="text-sm">{p.items.map((t: string, i: number) => <li key={i}>· {t}</li>)}</ul>
                {p.backs.length > 0 && <p className="text-sm text-muted">Back: {p.backs.join(", ")}</p>}
                <Button variant="secondary" className="mt-auto" loading={busy === p.id} onClick={() => run(p.id, () => { const t = r.tiers.find((x: any) => x.id === p.id); return api.sendOffer(r.id, { items: t.items, returns: t.returns, words: `We’d like to go with your ${t.name} package.` }); }, `${v.who} gets your offer.`)}>Offer this package</Button>
              </div>
            ))}
          </div>
        </section>
      )}

      {v.files.length > 0 && (
        <section className="rounded-panel border border-line bg-white p-6 shadow-panel">
          <h2 className="font-display text-xl font-semibold">Files</h2>
          <ul className="mt-3 flex flex-col gap-2">{v.files.map((f: any, i: number) => <li key={i}><a href={f.href} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-control border border-line px-4 py-3 hover:bg-soft"><Icon name="file" className="text-muted" /><span className="flex-1">{f.n}</span><span className="text-sm text-muted">{f.d}</span></a></li>)}</ul>
        </section>
      )}

      <section className="sticky bottom-[76px] z-20 flex flex-wrap items-center gap-3 rounded-card border border-line bg-white p-4 shadow-panel lg:bottom-4">
        <span className="min-w-0 flex-1 text-sm text-muted">{v.qs.length ? `AI would ask: ${v.qs.map((q: any) => q.t).join(" ")}` : `${v.who} gets one email with your answer.`}</span>
        <Button variant="secondary" size="lg" onClick={decline} disabled={!!busy}>Not a fit</Button>
        <Button variant="secondary" size="lg" loading={busy === "yes"} onClick={() => run("yes", () => api.sayYes(r.id), `You said yes. ${v.who} confirms next.`)}>Yes, as it is</Button>
        <Button size="lg" loading={busy === "talk"} onClick={() => run("talk", () => api.startTalk(r.id, v.firstMessage), `${v.who} knows you're interested.`)}>I’m interested</Button>
      </section>
    </div>
  );
}

function DeclineForm({ reasons, who, onSend }: { reasons: any[]; who: string; onSend: (t: string) => void }) {
  const [pick, setPick] = useState(0);
  const [text, setText] = useState(reasons[0]?.[1] || "");
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{who} gets these words by email. Pick a reason, then change the words if you like.</p>
      <div className="flex flex-wrap gap-2">
        {reasons.map(([t, words], i) => <button key={i} type="button" onClick={() => { setPick(i); setText(words); }} className={cx("min-h-10 rounded-full border px-4 text-sm font-semibold", pick === i ? "border-brand bg-brand-tint text-brand-text" : "border-line-strong bg-white")}>{t}</button>)}
      </div>
      <Field label="Your words"><Textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} /></Field>
      <Button variant="dark" onClick={() => onSend(text)}>Send and close the request</Button>
    </div>
  );
}
