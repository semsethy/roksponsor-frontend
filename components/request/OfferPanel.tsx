"use client";
/* While both sides talk: what's on the table now, who said what, and your answer. An offer is your yes; the other
   side's yes agrees it. Both sides can change lines, add or remove them, write a few words, or stop. */
import { useState } from "react";
import * as api from "@/lib/api";
import { talkCase, talkView, linesTo, usd, dm } from "@/lib/views";
import { Button, Input, Textarea, Icon, Logo, Pill, useOverlay, Field, cx } from "@/components/ui";
import { NextCard } from "./parts";

type Line = { id: string; g: "give" | "get"; t: string; v?: number; cash?: number };

export function OfferPanel({ r, d, sponsor, done }: { r: any; d: any; sponsor: boolean; done: () => void }) {
  const c = talkCase(r, d), view = talkView(r, sponsor ? "sponsor" : "organizer");
  const now: Line[] = [...(r.items || []).map((i: any, n: number) => ({ id: i.id || i.giveId || "g" + n, g: "give", t: i.label, v: Math.round(+i.value || 0) })), ...(r.returns || []).map((i: any, n: number) => ({ id: i.id || i.wantId || "w" + n, g: "get", t: i.label }))];
  const [lines, setLines] = useState<Line[]>(now);
  const [words, setWords] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const { toast, open } = useOverlay();
  const other = sponsor ? c.ppl.org : c.ppl.sp;
  const total = lines.filter((l) => l.g === "give").reduce((t, l) => t + (+l.v! || 0), 0);
  const changed = JSON.stringify(lines) !== JSON.stringify(now);

  const run = async (what: string, fn: () => Promise<any>, msg: string) => {
    setBusy(what);
    try { await fn(); toast(msg); done(); } catch (e: any) { toast(e.userMessage || e.message || "That didn't work. Try again.", { tone: "error" }); }
    finally { setBusy(null); }
  };
  const send = () => run("send", () => api.sendOffer(r.id, { ...linesTo(r, lines), words }), `${other.s || other.r} gets your offer.`);
  const yes = () => run("yes", () => api.sayYes(r.id), "You said yes.");
  const stop = () => open((close) => <StopForm who={other.r} onStop={async (w) => { close(); await run("stop", () => api.stopTalking(r.id, w), "You stopped talking. They are told."); }} />, { title: "Stop talking?" });
  const set = (id: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-panel border border-line bg-white p-6 shadow-panel">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold">{view === "turn" ? "Your turn: say yes, or change it" : view === "wait" ? `Waiting for ${other.s || other.r}` : "The offer"}</h2>
            <p className="text-sm text-muted">{view === "turn" ? `${other.s || other.r} answered. Is this what you agreed?` : "They have your offer. You can still change it."}</p>
          </div>
          {!editing && <Button variant="secondary" icon="pencil" onClick={() => setEditing(true)}>Change it</Button>}
        </div>
        {(["give", "get"] as const).map((g) => (
          <div key={g} className="mt-5">
            <h3 className="mb-2 text-sm font-semibold text-muted">{g === "give" ? `${c.spName} gives` : `${c.org} gives back`}</h3>
            <ul className="divide-y divide-line-soft rounded-card border border-line">
              {lines.filter((l) => l.g === g).map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                  {editing ? <Input aria-label="What" value={l.t} onChange={(e) => set(l.id, { t: e.target.value })} className="min-h-10 flex-1" /> : <span className="flex-1">{l.t}</span>}
                  {g === "give" && (editing ? (
                    <span className="flex items-center gap-1"><span className="text-muted">$</span><Input aria-label="Worth" inputMode="numeric" value={String(l.v ?? 0)} onChange={(e) => set(l.id, { v: +e.target.value.replace(/\D/g, "") || 0 })} className="min-h-10 w-24 text-right" /></span>
                  ) : <b>{usd(l.v || 0)}</b>)}
                  {editing && <button type="button" aria-label={`Remove ${l.t}`} onClick={() => setLines((ls) => ls.filter((x) => x.id !== l.id))} className="grid size-9 place-items-center rounded-full text-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={18} /></button>}
                </li>
              ))}
              {editing && (
                <li className="px-4 py-2"><button type="button" onClick={() => setLines((ls) => [...ls, { id: `${g}-${Date.now()}`, g, t: "", v: 0 }])} className="flex items-center gap-2 text-sm font-semibold text-brand"><Icon name="plus" size={16} />Add a line</button>
                  {(c.more[g] || []).length > 0 && <span className="ml-3 text-sm text-muted">Also listed: {c.more[g].join(", ")}</span>}</li>
              )}
            </ul>
          </div>
        ))}
        <p className="mt-4 flex justify-between font-semibold"><span>In total</span><span className={cx(total > c.limit && "text-warn")}>{usd(total)}{total > c.limit ? ` · over their ${usd(c.limit)} limit` : ""}</span></p>
        <Field label={`A few words to ${other.s || other.r}`} optional className="mt-5"><Textarea value={words} onChange={(e) => setWords(e.target.value)} rows={2} placeholder="e.g. We can add a second post if that helps." /></Field>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {view === "turn" && !changed && <Button size="lg" icon="check" loading={busy === "yes"} onClick={yes}>Say yes</Button>}
          {(changed || words.trim() || view === "wait") && <Button size="lg" variant={view === "turn" && !changed ? "secondary" : "primary"} icon="send" loading={busy === "send"} disabled={!changed && !words.trim()} onClick={send}>{changed ? "Send the changes" : "Send"}</Button>}
          {editing && <Button variant="ghost" onClick={() => { setLines(now); setEditing(false); }}>Undo changes</Button>}
          <span className="flex-1" />
          <button type="button" onClick={stop} className="text-sm font-semibold text-danger underline underline-offset-2">Stop talking</button>
        </div>
      </section>

      <section className="rounded-panel border border-line bg-white p-6 shadow-panel">
        <h2 className="font-display text-xl font-semibold">What you both said</h2>
        <ol className="mt-4 flex flex-col gap-4">
          {c.offers.map((o: any, i: number) => {
            const p = o.by === "sp" ? c.ppl.sp : c.ppl.org;
            return (
              <li key={i} className="flex gap-3">
                <Logo src={p.img} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm"><b>{p.r}</b> <span className="text-muted">· {o.d}{o.via ? " · from Telegram" : ""}</span></p>
                  <p className="mt-0.5">{o.msg || (i === 0 ? "Sent the request." : "Sent an offer.")}</p>
                  {(o.add?.length || o.drop?.length || Object.keys(o.set || {}).length) ? (
                    <p className="mt-1 flex flex-wrap gap-1.5 text-sm">
                      {Object.entries(o.set || {}).map(([id, s]: any) => <Pill key={id} tone="warn">{s.t}{s.v != null ? `: ${usd(s.v)}` : ""}</Pill>)}
                      {(o.add || []).map((a: any) => <Pill key={a.id} tone="brand">+ {a.t}</Pill>)}
                      {(o.drop || []).map((id: string) => <Pill key={id} tone="grey">removed {c.lines.find((l: any) => l.id === id)?.t}</Pill>)}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function StopForm({ who, onStop }: { who: string; onStop: (w: string) => void }) {
  const [w, setW] = useState("");
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">{who} is told by email. Nothing counts against either of you.</p>
      <Field label="Why, in a few words" optional><Textarea value={w} onChange={(e) => setW(e.target.value)} rows={2} /></Field>
      <Button variant="danger" onClick={() => onStop(w)}>Stop talking</Button>
    </div>
  );
}

/* both said yes */
export function AgreedPanel({ r, sponsor }: { r: any; sponsor: boolean }) {
  const SPs = r.sponsor?.short || r.sponsor?.name;
  return (
    <NextCard title="You both said yes" tone="brand">
      <p>Agreed on {dm(r.agreed?.at || r.updatedAt)}. You both have it by email.</p>
      <p className="text-muted">{sponsor ? `Give what you agreed before ${dm(r.event?.start)}. After the event, ${r.organizer?.name} sends a report with photos and numbers.` : `${SPs} gives what you agreed before the event. Your report opens on ${dm(r.event?.end || r.event?.start)}.`}</p>
    </NextCard>
  );
}
