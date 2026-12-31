"use client";
/* Organizer: Requests and credits (/credits). Requests left, packs to buy, the history. ?for=<listing>&event=<event>
   is "none left: buy one for the request you saved", and goes back to it after paying. */
import { useSearchParams, useRouter } from "next/navigation";
import { useState } from "react";
import { dm, logoOf } from "@/lib/views";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, CardHeader, Rows, Logo, Icon, PageHeader, PageSkeleton, Input, useOverlay, cx } from "@/components/ui";
import { PayBody } from "./Pay";

const PACKS = [[5, 5], [12, 10], [26, 20], [50, 35]];

export function Credits() {
  const d = useWorkspace();
  const q = useSearchParams();
  const router = useRouter();
  const { open, toast } = useOverlay();
  const [other, setOther] = useState("3");
  if (!d) return <PageSkeleton />;
  const w = d.wallet || { fc: 0, ledger: [], perRequest: 10 }, per = w.perRequest || 10, left = Math.floor((w.fc || 0) / per);
  const forL = q.get("for"), forE = q.get("event");
  const waiting = d.requests.filter((r: any) => r.status === "sent" && r.paidFc && !r.refunded).sort((a: any, b: any) => a.createdAt - b.createdAt)[0];
  const buy = async (n: number, amount?: number) => {
    const out = await open((close) => <PayBody what={{ what: "credits", n }} label={`${n} ${n === 1 ? "request" : "requests"}`} amount={amount} close={close} />, { title: "Buy requests" });
    if (!out) return;
    toast(`${n} ${n === 1 ? "request" : "requests"} added.`); d.reload?.();
    if (forL) router.push(`/ask/${forL}/review${forE ? `?event=${forE}` : ""}`);
  };

  return (
    <>
      <PageHeader title="Requests and credits" sub="One request sends one sponsor one clear ask. Finding sponsors, talking and agreeing are free." />
      {forL && left === 0 && <div className="mb-6 flex items-center gap-3 rounded-card border border-warn-line bg-warn-tint p-4"><Icon name="info" className="text-warn" /><span>You have no requests left. Your request is saved; buy one and it’s ready to send.</span></div>}
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Buy requests" sub="Packs cost less per request. They don’t run out." />
            <div className="grid gap-4 px-6 pb-6 sm:grid-cols-2">
              {PACKS.map(([n, p]) => (
                <button key={n} type="button" onClick={() => buy(n, p)} className="flex flex-col items-start gap-1 rounded-card border border-line-strong p-5 text-left transition-colors hover:border-brand hover:bg-brand-wash">
                  <b className="font-display text-2xl">{n} requests</b>
                  <span className="text-muted">${p} · ${(p / n).toFixed(2)} each</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-3 border-t border-line px-6 py-5">
              <label className="flex flex-col gap-1.5 text-sm font-semibold">Another number<Input inputMode="numeric" value={other} onChange={(e) => setOther(e.target.value.replace(/\D/g, ""))} className="w-28" /></label>
              <Button variant="secondary" disabled={!+other} onClick={() => buy(+other)}>Buy {+other || 0}</Button>
            </div>
          </Card>
          <Card>
            <CardHeader title="History" />
            <Rows className="border-t border-line">
              {(w.ledger || []).map((l: any, i: number) => {
                const r = l.requestId && d.requests.find((x: any) => x.id === l.requestId), n = Math.round(l.n / per);
                return (
                  <div key={i} className="flex items-center gap-4 px-6 py-4">
                    {r ? <Logo src={logoOf(r.sponsor)} size={40} /> : <span className="grid size-10 place-items-center rounded-[10px] bg-soft text-muted"><Icon name="card" size={18} /></span>}
                    <span className="min-w-0 flex-1"><b className="block">{l.text.split(":")[0]}</b><span className="text-sm text-muted">{[dm(l.at), r?.event?.name].filter(Boolean).join(" · ")}</span></span>
                    <span className="text-right"><b className={cx("block", n > 0 ? "text-brand-text" : "")}>{n > 0 ? "+" : "−"}{Math.abs(n)}</b><span className="text-sm text-muted">{Math.floor(l.bal / per)} left</span></span>
                  </div>
                );
              })}
              {!(w.ledger || []).length && <p className="px-6 py-5 text-muted">Nothing yet.</p>}
            </Rows>
          </Card>
        </div>
        <Card tone="brand" className="p-6">
          <p className="text-muted">You have</p>
          <b className="font-display text-[48px] leading-[56px]">{left}</b>
          <p>{left === 1 ? "request" : "requests"} left</p>
          {waiting && <p className="mt-4 text-sm text-muted">{waiting.sponsor?.name} hasn’t opened yours. If they don’t by {dm(waiting.createdAt + 14 * 864e5)}, you get it back.</p>}
          <Button className="mt-5 w-full" href="/find">Find a sponsor</Button>
        </Card>
      </div>
    </>
  );
}
