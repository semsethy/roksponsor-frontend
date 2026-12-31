"use client";
/* /ask/[listingId]?event=… : what you ask this sponsor for, what you give back, and their own questions. AI starts
   it from your event's packages; every change is saved as a draft. Next goes to the review and send page. */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as api from "@/lib/api";
import * as ai from "@/lib/ai";
import { evaluate } from "@/lib/fit";
import { logoOf, range, usd } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, CardHeader, CardSection, Logo, Input, Textarea, Select, Field, Icon, Pill, AiTag, PageSkeleton, ErrorBox, Chips, cx } from "@/components/ui";
import { BackLink } from "@/components/ui/Detail";

type Item = { giveId?: string | null; label: string; value?: number; qty?: number; note?: string; own?: boolean };
type Ret = { wantId?: string | null; label: string; qty?: number; own?: boolean };
type Tier = { id: string; name: string; main?: boolean; items: Item[]; returns: Ret[] };

export function AskBuilder({ listingId }: { listingId: string }) {
  const d = useWorkspace();
  const q = useSearchParams();
  const router = useRouter();
  const { data, error, reload } = useData(async () => {
    const listing = await api.getListing(listingId);
    const events = await api.listMyEvents().catch(() => []);
    const ev = q.get("event") ? await api.getEvent(q.get("event")) : events.find((e: any) => !e.past);
    if (!listing || !ev) return { listing, ev };
    const existing = await api.findRequestFor(ev.id, listing.id);
    if (existing) return { listing, ev, existing };
    let draft = await api.getRequestDraft(ev.id, listing.id).catch(() => null), reason = "";
    const stamp = String(ev.updatedAt || ev.createdAt || ""), stale = draft?.auto && draft.evAt !== stamp;
    if (!draft?.tiers?.length || stale) {
      try { const { data } = await ai.suggestTiers(ev.id, listing.id); draft = { answers: {}, ...draft, tiers: data.tiers, auto: true, evAt: stamp }; reason = data.reason || ""; }
      catch { draft = { answers: {}, ...draft, tiers: draft?.tiers || [] }; }
    }
    return { listing, ev, draft, reason };
  }, [listingId, q.get("event")]);

  useEffect(() => {
    if (!data) return;
    if (data.existing) router.replace(`/requests/${data.existing.id}`);
    else if (!data.listing) router.replace("/find");
    else if (!data.ev) router.replace("/events/new");
  }, [data, router]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data?.draft || !d) return <PageSkeleton />;
  return <Builder listing={data.listing} ev={data.ev} draft0={data.draft} reason={data.reason} />;
}

function Builder({ listing, ev, draft0, reason }: { listing: any; ev: any; draft0: any; reason: string }) {
  const sp = listing.org.short || listing.org.name;
  const [tiers, setTiers] = useState<Tier[]>(() => {
    const t = (draft0.tiers?.length ? draft0.tiers : [{ id: "t-main", name: "Your ask", main: true, items: [], returns: [] }]).map((x: any, k: number) => ({ id: x.id || "t" + k, name: x.name || (k ? `Package ${k + 1}` : "Your ask"), main: !!x.main, items: x.items || [], returns: x.returns || [] }));
    if (!t.some((x: Tier) => x.main)) t[0].main = true;
    return t;
  });
  const [answers, setAnswers] = useState<Record<string, any>>(draft0.answers || {});
  const [cur, setCur] = useState(() => tiers.find((t) => t.main)!.id);
  const [saved, setSaved] = useState<"" | "saving" | "saved">("");
  const timer = useRef<any>(null), first = useRef(true);
  const tier = tiers.find((t) => t.id === cur) || tiers[0];

  /* save a draft a moment after each change */
  useEffect(() => {
    if (first.current) { first.current = false; if (!draft0.savedAt) api.saveRequestDraft(ev.id, listing.id, { ...draft0, tiers, answers }).catch(() => {}); return; }
    setSaved("saving"); clearTimeout(timer.current);
    timer.current = setTimeout(() => api.saveRequestDraft(ev.id, listing.id, { ...draft0, auto: false, tiers, answers }).then(() => setSaved("saved")).catch(() => setSaved("")), 700);
    return () => clearTimeout(timer.current);
  }, [tiers, answers]); // eslint-disable-line react-hooks/exhaustive-deps

  const edit = (fn: (t: Tier) => Tier) => setTiers((ts) => ts.map((t) => (t.id === tier.id ? fn(t) : t)));
  const itemFor = (g: any) => tier.items.find((i) => i.giveId === g.id);
  const setGive = (g: any, on: boolean) => edit((t) => ({ ...t, items: on ? [...t.items, { giveId: g.id, label: g.label, value: g.category === "cash" ? Math.min(g.max || 100, 100) : g.unitValue ? 0 : g.value || 0, qty: g.unitValue ? Math.min(g.maxQty || 100, 100) : undefined }] : t.items.filter((i) => i.giveId !== g.id) }));
  const setAmount = (g: any, n: number) => edit((t) => ({ ...t, items: t.items.map((i) => (i.giveId === g.id ? (g.unitValue ? { ...i, qty: n, value: Math.round(n * g.unitValue), label: g.label } : { ...i, value: n }) : i)) }));
  const valueOf = (i: Item) => { const g = listing.gives.find((x: any) => x.id === i.giveId); return g?.unitValue ? Math.round((i.qty || 0) * g.unitValue) : +(i.value || 0); };
  const total = tier.items.reduce((s, i) => s + valueOf(i), 0);
  const cap = listing.requirements.find((r: any) => r.rule?.kind === "maxTotal")?.rule.value || 0;
  const hasWant = (w: any) => tier.returns.some((r) => r.wantId === w.id);
  const setWant = (w: any, on: boolean) => edit((t) => ({ ...t, returns: on ? [...t.returns, { wantId: w.id, label: w.label, qty: w.qty ? 2 : undefined }] : t.returns.filter((r) => r.wantId !== w.id) }));
  const starred = listing.wants.filter((w: any) => w.starred), got = starred.filter(hasWant).length;
  const qs = listing.requirements.filter((r: any) => r.type !== "rule");
  const fit = useMemo(() => evaluate(ev, listing, { answers, items: tier.items, returns: tier.returns }), [ev, listing, answers, tier]);
  const ready = tier.items.length > 0;

  const addTier = () => { const id = "t" + Date.now(); setTiers((ts) => [...ts, { id, name: `Package ${ts.length + 1}`, items: [], returns: [] }]); setCur(id); };
  const delTier = () => { if (tiers.length < 2) return; const rest = tiers.filter((t) => t.id !== tier.id); if (tier.main) rest[0] = { ...rest[0], main: true }; setTiers(rest); setCur(rest[0].id); };

  return (
    <>
      <BackLink href={`/listing/${listing.id}?event=${ev.id}`}>{listing.org.name}</BackLink>
      <header className="mb-6 flex flex-wrap items-center gap-4">
        <Logo src={logoOf(listing.org)} size={56} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-[30px] font-semibold leading-9">Request to {listing.org.name}</h1>
          <p className="text-muted">For <a href={`/events/${ev.id}/check`} className="font-semibold text-ink underline underline-offset-2">{ev.name}</a> · {[range(ev), ev.city, ev.guests ? `${Number(ev.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(" · ")} · {sp}’s listing closes in {listing.closes} days</p>
        </div>
        <span className="text-sm text-muted" aria-live="polite">{saved === "saving" ? "Saving…" : saved === "saved" ? "Draft saved" : ""}</span>
      </header>

      <Card tone="ai" className="mb-6 p-5">
        <p className="flex items-start gap-3"><Icon name="sparkle" className="mt-0.5 text-ai" /><span><b>{ev.tiers?.length ? "These are your event’s packages." : "We suggested a package."}</b> {reason || (ev.tiers?.length ? `AI matched each price to what ${sp} gives. Change anything you like.` : `AI picked what ${sp} gives that your event needs. Change anything you like.`)}</span></p>
      </Card>

      {tiers.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Chips label="Packages" value={tier.id} onChange={setCur} items={tiers.map((t) => ({ id: t.id, label: <>{t.name}{t.main ? " ★" : ""}</> }))} />
        </div>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader title={`What you ask ${sp} for`} sub={`This is what ${sp} gives. Pick what you need and how much.`}
              action={tiers.length > 1 ? <div className="flex items-center gap-2"><Input aria-label="Package name" value={tier.name} onChange={(e) => edit((t) => ({ ...t, name: e.target.value }))} className="min-h-10 w-44" />{!tier.main && <Button size="sm" variant="secondary" onClick={() => setTiers((ts) => ts.map((t) => ({ ...t, main: t.id === tier.id })))}>Ask for this one</Button>}<Button size="sm" variant="ghost" icon="trash" onClick={delTier} aria-label="Delete package" /></div> : null} />
            {listing.gives.map((g: any) => {
              const it = itemFor(g), on = !!it;
              return (
                <CardSection key={g.id} className="flex flex-wrap items-center gap-4">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                    <input type="checkbox" checked={on} onChange={(e) => setGive(g, e.target.checked)} className="mt-1 size-5 accent-[#0b7a4c]" />
                    <span><b className="block">{g.label}</b><span className="text-sm text-muted">{[g.detail, g.maxQty ? `${sp} gives up to ${Number(g.maxQty).toLocaleString("en-US")} ${g.unit || ""}`.trim() : g.max && g.category === "cash" ? `${sp} gives up to ${usd(g.max)}` : g.value ? `Worth about ${usd(g.value)}` : ""].filter(Boolean).join(" · ")}</span></span>
                  </label>
                  {on && (
                    <span className="flex items-center gap-2">
                      {!g.unitValue && <span className="text-muted">$</span>}
                      <Input aria-label={g.unitValue ? `How many ${g.unit || ""}` : "Worth in $"} inputMode="numeric" className="min-h-10 w-28 text-right" value={String(g.unitValue ? it!.qty ?? "" : it!.value ?? "")} onChange={(e) => setAmount(g, +e.target.value.replace(/\D/g, "") || 0)} />
                      {g.unitValue ? <span className="w-24 text-sm text-muted">{g.unit} · {usd(valueOf(it!))}</span> : null}
                    </span>
                  )}
                </CardSection>
              );
            })}
            {tier.items.filter((i) => !i.giveId).map((i, n) => (
              <CardSection key={"own" + n} className="flex flex-wrap items-center gap-3">
                <Input aria-label="Something else" value={i.label} onChange={(e) => edit((t) => ({ ...t, items: t.items.map((x) => (x === i ? { ...x, label: e.target.value } : x)) }))} className="min-h-10 flex-1" placeholder="Something not on their list" />
                <span className="text-muted">$</span><Input aria-label="Worth" inputMode="numeric" className="min-h-10 w-28 text-right" value={String(i.value || "")} onChange={(e) => edit((t) => ({ ...t, items: t.items.map((x) => (x === i ? { ...x, value: +e.target.value.replace(/\D/g, "") || 0 } : x)) }))} />
                <button type="button" aria-label="Remove" onClick={() => edit((t) => ({ ...t, items: t.items.filter((x) => x !== i) }))} className="grid size-9 place-items-center rounded-full text-muted hover:bg-soft"><Icon name="trash" size={18} /></button>
              </CardSection>
            ))}
            <CardSection className="flex flex-wrap items-center justify-between gap-3 py-4">
              <button type="button" onClick={() => edit((t) => ({ ...t, items: [...t.items, { giveId: null, label: "", value: 0, own: true }] }))} className="flex items-center gap-2 text-sm font-semibold text-brand"><Icon name="plus" size={16} />Ask for something not on their list</button>
              <b className={cx(cap && total > cap && "text-warn")}>{usd(total)}{cap ? ` of their ${usd(cap)} limit` : ""}</b>
            </CardSection>
          </Card>

          <Card>
            <CardHeader title={`What ${sp} gets in return`} sub={starred.length ? `Things ${sp} wants most are marked.` : undefined} />
            {listing.wants.map((w: any) => (
              <CardSection key={w.id} className="flex items-center gap-3 py-3.5">
                <label className="flex flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={hasWant(w)} onChange={(e) => setWant(w, e.target.checked)} className="size-5 accent-[#0b7a4c]" />
                  <span className={w.starred ? "font-semibold" : ""}>{w.label}</span>{w.starred && <Pill tone="warn">{sp} wants this</Pill>}
                </label>
                {w.qty && hasWant(w) && <Input aria-label="How many" inputMode="numeric" className="min-h-10 w-20 text-right" value={String(tier.returns.find((r) => r.wantId === w.id)?.qty || "")} onChange={(e) => edit((t) => ({ ...t, returns: t.returns.map((r) => (r.wantId === w.id ? { ...r, qty: +e.target.value.replace(/\D/g, "") || 1 } : r)) }))} />}
              </CardSection>
            ))}
          </Card>

          {qs.length > 0 && (
            <Card>
              <CardHeader title={`${sp} also asks`} sub="Your answers go with the request." />
              {qs.map((r: any) => (
                <CardSection key={r.id}>
                  <Field label={r.label}>
                    {r.type === "yes_no" ? <Select value={answers[r.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [r.id]: e.target.value }))}><option value="">Pick one</option><option value="yes">Yes</option><option value="no">No</option></Select>
                      : r.type === "choice" ? <Select value={answers[r.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [r.id]: e.target.value }))}><option value="">Pick one</option>{(r.options || []).map((o: string) => <option key={o}>{o}</option>)}</Select>
                      : r.type === "number" ? <Input inputMode="numeric" value={answers[r.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [r.id]: e.target.value }))} />
                      : <Textarea rows={2} value={answers[r.id] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [r.id]: e.target.value }))} />}
                  </Field>
                </CardSection>
              ))}
            </Card>
          )}
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold">{tier.main ? "You ask for" : tier.name}</h2>
            <p className="mt-1 font-display text-3xl font-semibold">{usd(total)}</p>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              <li className="flex gap-2"><Icon name={fit.misses?.length ? "alert" : "check"} size={16} className={fit.misses?.length ? "text-warn" : "text-brand"} />{fit.misses?.length ? `Meets ${fit.meets} of their ${fit.total} rules` : `Meets all ${fit.total} of their rules`}</li>
              <li className="flex gap-2"><Icon name={!cap || total <= cap ? "check" : "alert"} size={16} className={!cap || total <= cap ? "text-brand" : "text-warn"} />{!cap || total <= cap ? "Within their limits" : `Over their ${usd(cap)} limit`}</li>
              {starred.length > 0 && <li className="flex gap-2"><Icon name={got === starred.length ? "check" : "info"} size={16} className={got === starred.length ? "text-brand" : "text-muted"} />Offers {got} of the {starred.length} things they want most</li>}
            </ul>
            {ready ? <Button size="lg" className="mt-6 w-full" href={`/ask/${listing.id}/review?event=${ev.id}`} iconRight="arrow-right">Next: write to {sp}</Button> : <Button size="lg" className="mt-6 w-full" disabled iconRight="arrow-right">Next: write to {sp}</Button>}
            {!ready && <p className="mt-2 text-sm text-muted">Pick at least one thing to ask for.</p>}
          </Card>
          <button type="button" onClick={addTier} className="flex items-center gap-2 self-start text-sm font-semibold text-brand"><Icon name="plus" size={16} />Offer another package</button>
          <span className="self-start"><AiTag>{draft0.auto ? "Started by AI" : "Your draft"}</AiTag></span>
        </aside>
      </div>
    </>
  );
}

