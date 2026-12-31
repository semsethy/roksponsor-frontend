"use client";
/* Sponsor: Plan and billing (/plan). Your plan, what you use, changing plan from the next month (can be undone), and
   receipts. Paying runs in test mode until a payment provider is connected. */
import { PRICING } from "@/lib/config";
import * as api from "@/lib/api";
import { dm } from "@/lib/views";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, CardHeader, Rows, Pill, Icon, PageHeader, PageSkeleton, useOverlay, cx } from "@/components/ui";
import { PayBody } from "./Pay";

export function Plan() {
  const d = useWorkspace();
  const { open, toast, confirm } = useOverlay();
  if (!d) return <PageSkeleton />;
  const b = d.billing || { plan: "explorer", invoices: [] };
  const cur = PRICING.plans.find((p) => p.id === b.plan) || PRICING.plans[0];
  const renew = b.renews ? +new Date(b.renews) : Date.now() + 30 * 864e5;
  const change = async (p: any) => {
    if (p.price > cur.price) {
      const out = await open((close) => <PayBody what={{ what: "plan", plan: p.id }} label={`${p.name}, one month`} amount={p.price} close={close} />, { title: `Move to ${p.name}` });
      if (out) { toast(`You're on ${p.name} now.`); d.reload?.(); }
      return;
    }
    if (!(await confirm({ title: `Move to ${p.name}?`, body: `From ${dm(renew)}. You keep ${cur.name} until then, and you can undo it.`, ok: `Move to ${p.name}` }))) return;
    try { await api.schedulePlan(p.id); toast(`You move to ${p.name} on ${dm(renew)}.`); d.reload?.(); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); }
  };
  const undo = async () => { try { await api.schedulePlan(b.plan); toast(`You stay on ${cur.name}.`); d.reload?.(); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); } };

  return (
    <>
      <PageHeader title="Plan and billing" sub="Receiving and answering requests is included in every plan." />
      <Card tone="brand" className="mb-6 flex flex-wrap items-center gap-4 p-6">
        <div className="flex-1"><p className="text-muted">Your plan</p><b className="font-display text-3xl">{cur.name}</b><p className="text-sm text-muted">{cur.price ? `$${cur.price} a month · renews ${dm(renew)}` : "Free"}</p></div>
        <div className="flex gap-8 text-sm"><span><b className="block text-xl">{b.listings || 0}</b>listings</span><span><b className="block text-xl">{b.team || 1}</b>in your team</span></div>
        {b.next && b.next !== b.plan && <div className="w-full rounded-control bg-white p-3 text-sm">Moving to {PRICING.plans.find((p) => p.id === b.next)?.name} on {dm(renew)}. <button type="button" onClick={undo} className="font-semibold text-brand underline">Undo</button></div>}
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {PRICING.plans.map((p: any) => (
          <Card key={p.id} className={cx("flex flex-col gap-3 p-6", p.id === cur.id && "border-brand ring-2 ring-brand/15")}>
            <div className="flex items-center justify-between"><b className="font-display text-xl">{p.name}</b>{p.recommended && <Pill tone="brand">Most picked</Pill>}</div>
            <p className="font-display text-3xl font-semibold">{p.price ? `${p.from ? "from " : ""}$${p.price}` : "Free"}<span className="text-base font-normal text-muted">{p.price ? " / month" : ""}</span></p>
            <p className="text-sm text-muted">{p.who}</p>
            <ul className="flex flex-col gap-1.5 text-sm">{p.features.map((f: string) => <li key={f} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-brand" />{f}</li>)}</ul>
            <span className="flex-1" />
            {p.id === cur.id ? <Button variant="secondary" disabled>Your plan</Button> : <Button variant={p.price > cur.price ? "primary" : "secondary"} onClick={() => change(p)}>{p.price > cur.price ? `Move up to ${p.name}` : `Move to ${p.name}`}</Button>}
          </Card>
        ))}
      </div>
      <Card className="mt-6">
        <CardHeader title="Receipts" />
        <Rows className="border-t border-line">
          {(b.invoices || []).map((i: any, n: number) => (
            <div key={n} className="flex flex-wrap items-center gap-4 px-6 py-4"><span className="flex-1"><b>{i.receipt || "—"}</b> <span className="text-muted">· {dm(i.at)} · {PRICING.plans.find((p) => p.id === i.plan)?.name || i.plan}</span></span><b>${Number(i.amount).toLocaleString("en-US")}</b></div>
          ))}
          {!(b.invoices || []).length && <p className="px-6 py-5 text-muted">No receipts yet.</p>}
        </Rows>
      </Card>
    </>
  );
}
