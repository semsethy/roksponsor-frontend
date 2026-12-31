"use client";
/* Sponsor dashboard: the quarter's budget (agreed, still talking, free), the events waiting for you, events that fit
   your listing, and what you got back from confirmed reports. Data: spDashboard() in lib/views.ts. */
import Link from "next/link";
import { useState } from "react";
import { spDashboard } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, CardHeader, CardSection, Rows, Chips, Thumb, AiTag, StateMark, TextLink, Empty, PageSkeleton, ErrorBox, DemoNote, Field, Input, Select, useOverlay, Icon, cx } from "@/components/ui";
import { ScoreRing } from "@/components/requests/RequestRow";

const usd = (n: number) => "$" + Math.round(n || 0).toLocaleString("en-US");
const QUARTERS = ["January to March", "April to June", "July to September", "October to December"];
const SHORT: Record<string, string> = { "January to March": "Jan–Mar", "April to June": "Apr–Jun", "July to September": "Jul–Sep", "October to December": "Oct–Dec" };

export function SpDashboard() {
  const d = useWorkspace();
  const { data: v, error, reload } = useData(async () => (d ? spDashboard(d) : null), [d]);
  const [tab, setTab] = useState("all");
  const [hidden, setHidden] = useState<string[]>([]);
  const { open } = useOverlay();
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!v) return <PageSkeleton />;
  const x = v.$x, EV = v.$EV as any[], b = v.$budget;

  const sum = (s: string) => EV.filter((e) => e.s === s).reduce((t, e) => ({ k: t.k + e.k, c: t.c + e.c$, n: t.n + 1 }), { k: 0, c: 0, n: 0 });
  const ag = sum("ok"), ta = sum("talk"), total = (b.kind || 0) + (b.cash || 0);
  const free = { k: Math.max(0, (b.kind || 0) - ag.k - ta.k), c: Math.max(0, (b.cash || 0) - ag.c - ta.c) };
  const freeT = free.k + free.c, pct = (n: number) => (total ? Math.min(100, (n / total) * 100) : 0);
  const split = (a: { k: number; c: number }) => (!a.c ? "all in kind" : !a.k ? "all cash" : `${usd(a.k)} in kind, ${usd(a.c)} cash`);
  const ask = EV.filter((e) => e.s === "ask"), askSum = ask.reduce((t, e) => t + e.k + e.c$, 0);

  const changeBudget = () => open((close) => <BudgetForm b={b} onSave={async (k, c, q) => { await v.$saveBudget(k, c, q); close(); d.reload?.(); reload(); }} />, { title: "Your budget for a quarter" });

  const groups: [string, string, (e: any) => boolean][] = [["all", "All", () => true], ["ask", "To decide", (e) => e.s === "ask"], ["talk", "Talking", (e) => e.s === "talk"], ["ok", "Agreed", (e) => e.s === "ok"]];
  const shown = EV.filter(groups.find((g) => g[0] === tab)![2]).sort((a, b2) => b2.mine - a.mine);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader size="lg" title={total ? `${usd(freeT)} free for ${SHORT[b.q] || b.q}` : "Set a budget for this quarter"}
          sub={total ? `From a budget of ${usd(total)}: ${usd(b.kind)} in kind and ${usd(b.cash)} cash.` : "So you see at a glance what you can still say yes to. Only you see it."}
          action={<Button variant="secondary" size="lg" onClick={changeBudget}>{total ? "Change budget" : "Set budget"}</Button>} />
        {total > 0 && (
          <div className="px-6 pb-6">
            <div className="flex h-7 gap-1">
              <span className="rounded-[8px] bg-[#0f3d2e]" style={{ width: pct(ag.k + ag.c) + "%" }} />
              <span className="rounded-[8px] border border-brand bg-brand-tint" style={{ width: pct(ta.k + ta.c) + "%" }} />
              <span className="flex-1 rounded-[8px] border border-line bg-[#eef3f0]" />
            </div>
            <div className="mt-5 grid gap-5 sm:grid-cols-3">
              {[["ag", "Agreed", ag.k + ag.c, `${ag.n} ${ag.n === 1 ? "event" : "events"}, ${split(ag)}`], ["ta", "Still talking", ta.k + ta.c, `${ta.n} ${ta.n === 1 ? "event" : "events"}, ${split(ta)}`], ["free", "Free", freeT, `${usd(free.k)} in kind, ${usd(free.c)} cash`]].map(([k, t, n, s]: any) => (
                <div key={k}>
                  <span className="flex items-center gap-2 text-sm">{k === "free" ? <span className="size-3 rounded-[3px] border border-line bg-[#eef3f0]" /> : <StateMark k={k} />}{t}</span>
                  <b className="mt-1 block font-display text-2xl">{usd(n)}</b>
                  <span className="text-sm text-muted">{s}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Card>

      {x.fresh ? (
        <Empty icon="inbox" title={x.live ? "Your listing is live" : "Publish your listing to get requests"} action={<><Button href={x.live ? "/find-events" : "/my-listing"}>{x.live ? "Find events" : "Set up my listing"}</Button></>}>
          {x.live ? "Organizers can find you now. You can also invite events that fit." : "Say what you give and what you want back. Organizers then ask you in one clear request."}
        </Empty>
      ) : (
        <Card>
          <CardHeader title={`${ask.length} ${ask.length === 1 ? "event waits" : "events wait"} for you`}
            sub={ask.length ? `The ${ask.length} new requests ask for ${usd(askSum)} together.${total ? ` ${usd(freeT)} is free${askSum > freeT ? ", so you can’t say yes to all." : "."}` : ""}` : "Nothing to decide right now."}
            action={<Chips label="Show" value={tab} onChange={setTab} items={groups.map(([id, label, f]) => ({ id, label, count: EV.filter(f).length }))} />} />
          <Rows className="border-t border-line">
            {shown.map((e, i) => (
              <div key={e.id} className="grid items-center gap-4 px-6 py-4 md:grid-cols-[72px_1fr_170px_120px_96px]">
                <span className="hidden md:block"><Thumb src={e.img} w={72} h={48} /></span>
                <div className="min-w-0">
                  <Link href={e.h} className="block font-semibold hover:underline">{e.n}</Link>
                  <span className="block text-sm text-muted">{[`${e.d} ${new Date(2000, e.m - 1).toLocaleString("en-GB", { month: "short" })}`, e.c, e.g].filter(Boolean).join(" · ")}</span>
                  <b className="mt-1 block text-sm">{e.nx}</b>
                  <span className={cx("flex items-center gap-1 text-sm", /Misses|over/.test(e.nx2) ? "text-warn" : "text-muted")}>{/Misses|over/.test(e.nx2) && <Icon name="alert" size={14} />}{e.nx2}</span>
                </div>
                <span className="flex items-center gap-3">
                  {e.s === "ask" ? <ScoreRing n={e.sc} /> : <span className="grid w-14 place-items-center"><StateMark k={e.s === "ok" ? "ag" : "ta"} /></span>}
                  <span><b className="block text-sm">{e.s === "ask" ? e.fit : e.s === "ok" ? "Agreed" : "Talking"}</b><span className="text-sm text-muted">{e.s === "ask" ? "To decide" : e.s === "ok" ? "You both said yes" : e.mine ? "Your turn" : "Their turn"}</span></span>
                </span>
                <span className="md:text-right"><b className="block">{usd(e.k + e.c$)}</b><span className="text-sm text-muted">{e.c$ ? `${usd(e.c$)} of it cash` : "in kind"}</span></span>
                <Button href={e.h} variant={e.s === "ask" && i === 0 && tab !== "ok" ? "primary" : "secondary"}>{e.btn}</Button>
              </div>
            ))}
            {!shown.length && <p className="px-6 py-6 text-muted">Nothing here.</p>}
          </Rows>
          <CardSection className="py-4"><TextLink href="/inbox">See all requests</TextLink></CardSection>
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card tone="ai">
          <CardHeader title="Events that fit your listing" sub="You can invite them. They haven’t asked you yet." />
          <div className="-mt-2 px-6 pb-2"><AiTag>Found by AI</AiTag></div>
          {(v.$F as any[]).filter((f) => !hidden.includes(f[8])).map((f) => (
            <CardSection key={f[8]} className="flex items-start gap-4 border-ai-line">
              <Thumb src={f[1]} w={72} h={48} />
              <Link href={`/event/${f[8]}`} className="min-w-0 flex-1 hover:underline"><b className="block">{f[0]}</b><span className="block text-sm text-muted">{[f[5], f[6]].filter(Boolean).join(" · ")}</span><span className="text-sm">{f[7]}</span></Link>
              <button type="button" aria-label={`Hide ${f[0]}`} onClick={() => setHidden((h) => [...h, f[8]])} className="grid size-9 place-items-center rounded-full text-muted hover:bg-white"><Icon name="x" size={18} /></button>
            </CardSection>
          ))}
          {!(v.$F as any[]).filter((f) => !hidden.includes(f[8])).length && <CardSection className="border-ai-line text-muted">No new events fit right now. <TextLink href="/find-events">Browse events</TextLink></CardSection>}
        </Card>
        <Card>
          <CardHeader title={x.gotT} sub={x.gotD} />
          <Rows className="mx-6 border-t border-line">
            {x.got.map((g: any, i: number) => (
              <div key={i} className="flex items-center gap-4 py-4">
                <Thumb src={g.img} w={72} h={48} />
                <span className="min-w-0 flex-1"><b className="block">{g.n}</b><span className="text-sm text-muted">{g.gave}</span></span>
                <span className="text-right"><b className="block">{g.guests}</b><span className="text-sm text-muted">{g.each}</span></span>
              </div>
            ))}
          </Rows>
          <CardSection className="border-0 py-5"><TextLink href={x.reportHref}>See a report</TextLink></CardSection>
        </Card>
      </div>
      <DemoNote show={x.demo} />
    </div>
  );
}

function BudgetForm({ b, onSave }: { b: any; onSave: (k: number, c: number, q: string) => Promise<void> }) {
  const [k, setK] = useState(String(b.kind || ""));
  const [c, setC] = useState(String(b.cash || ""));
  const [q, setQ] = useState(b.q || QUARTERS[0]);
  const [busy, setBusy] = useState(false);
  return (
    <form className="flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); try { await onSave(+k || 0, +c || 0, `${q} ${new Date().getFullYear()}`); } finally { setBusy(false); } }}>
      <p className="text-muted">Only your team sees it. Requests that go over it are marked.</p>
      <Field label="Quarter"><Select value={q} onChange={(e) => setQ(e.target.value)}>{QUARTERS.map((x) => <option key={x}>{x}</option>)}</Select></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="In kind (USD)"><Input inputMode="numeric" value={k} onChange={(e) => setK(e.target.value.replace(/\D/g, ""))} /></Field>
        <Field label="Cash (USD)"><Input inputMode="numeric" value={c} onChange={(e) => setC(e.target.value.replace(/\D/g, ""))} /></Field>
      </div>
      <Button type="submit" loading={busy}>Save budget</Button>
    </form>
  );
}
