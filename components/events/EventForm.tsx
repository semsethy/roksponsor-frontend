"use client";
/* Check your event (new, after AI read the proposal) and Edit your event: the facts, what you need, what sponsors
   get, the packages table, who can see it, and Save. Each AI answer shows where it came from.
   /events/new/check, /events/[id]/check */
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as api from "@/lib/api";
import * as ai from "@/lib/ai";
import { fromAI, fromEvent, eventOut, withNewProposal, tableOf, packsOf, curOf, toIso, today } from "@/lib/eventForm";
import { getPending, clearPending } from "@/lib/pending";
import { EVENT_TYPES, CITIES, AUDIENCES, AGES } from "@/lib/config";
import { useData, useSession } from "@/lib/session";
import { Button, Card, CardHeader, Field, Input, Textarea, Select, Switch, Icon, Pill, PageSkeleton, ErrorBox, useOverlay } from "@/components/ui";
import { BackLink } from "@/components/ui/Detail";
import { Reading, useFilePick, proposalOf } from "@/components/ui/FilePick";
import { PackageTable, type Table } from "./PackageTable";

export function EventForm({ id }: { id?: string }) {
  const isNew = !id;
  const q = useSearchParams();
  const router = useRouter();
  const { session } = useSession();
  const { data, error, reload } = useData(async () => {
    if (isNew) {
      const pend = q.get("from") === "hand" ? { from: "hand", fields: [], offers: [] } : getPending("event");
      return pend ? { E: fromAI(pend), pend, ev: null } : null;
    }
    const ev = await api.getEvent(id).catch(() => null);
    if (!ev || ev.orgId !== session?.org?.id) return null;
    const mine = (await api.listMyEvents().catch(() => [])).find((x: any) => x.id === ev.id);
    let E: any = { ...fromEvent(ev), saved: true }, file = null;
    const refill = getPending("event-" + id)?.ai;          // came back from Refill: AI's new answers, not saved yet
    if (refill) { file = refill.file; E = { ...E, ...withNewProposal(E, fromAI({ ...refill, from: "file" })) }; clearPending("event-" + id); }
    return { E, ev, asks: mine?.requestCount || 0, pend: file ? { file } : null };
  }, [id, q.get("from")]);
  useEffect(() => { if (data === null) router.replace(isNew ? "/events/new" : "/events"); }, [data, isNew, router]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <PageSkeleton />;
  return <Form E0={data.E} ev={data.ev} pend={(data as any).pend} asks={(data as any).asks || 0} />;
}

function Source({ s }: { s?: { t: string; q?: string } }) {
  if (!s) return null;
  return <span title={s.q ? `“${s.q}”` : undefined} className="ml-2 inline-flex items-center gap-1 rounded-full bg-ai-tint px-2 py-0.5 text-xs font-semibold text-ai-text"><Icon name="sparkle" size={11} />{s.t}</span>;
}

function Form({ E0, ev, pend, asks }: { E0: any; ev: any; pend: any; asks: number }) {
  const router = useRouter();
  const { toast, confirm } = useOverlay();
  const pick = useFilePick();
  const [s, setS] = useState<any>(E0);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState<null | { title: string; step?: any }>(null);
  const [newFile, setNewFile] = useState<any>(null);
  const [needText, setNeedText] = useState("");
  const [giveText, setGiveText] = useState("");
  const isNew = !ev;
  const v = s.v, d = v.dates || { kind: 0, a: "", b: "" };
  const setV = (k: string, val: any) => setS((x: any) => ({ ...x, v: { ...x.v, [k]: val }, ed: { ...(x.ed || {}), [k]: true } }));
  const setD = (p: any) => setV("dates", { ...d, ...p });
  const toDate = (t: string) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t || ""); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };
  const fromDate = (t: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
  const table: Table = { tiers: s.tiers || [], grid: s.grid || [], pcur: s.pcur || "USD", pnote: s.pnote || "" };

  const readPacks = async () => {
    const file = await pick(); if (!file) return;
    setReading({ title: "Reading your packages" });
    try {
      const { data } = await ai.readPackages(file, { onStep: (step: any) => setReading({ title: "Reading your packages", step }) });
      if (data.status !== "valid" || !data.packages.length) { toast(data.reason || "AI couldn't find packages in that file. Add them yourself."); return; }
      const low = (t: string) => String(t).trim().toLowerCase(), found = data.packages.map((p: any, i: number) => ({ ...p, id: `r${Date.now()}${i}` }));
      const t = tableOf([...packsOf(s).filter((x: any) => x.name && !found.some((f: any) => low(f.name) === low(x.name))), ...found].slice(0, 10));
      setS((x: any) => ({ ...x, ...t, pcur: curOf(data.packages), pnote: x.pnote || data.packageNote || "" }));
      toast(`AI found ${found.length} ${found.length === 1 ? "package" : "packages"}. Check the table, then save.`);
    } catch (e: any) { toast(e.userMessage || e.message || "AI couldn't read that file. Add the packages yourself.", { tone: "error" }); }
    finally { setReading(null); }
  };
  const replace = async () => {
    const file = await pick(); if (!file) return;
    setReading({ title: "Reading your new proposal" });
    try {
      const { data } = await ai.fillEvent({ file }, { onStep: (step: any) => setReading({ title: "Reading your new proposal", step }) });
      if (data.status === "rejected") { toast(data.reason || "AI couldn't find an event in that file. Nothing was changed."); return; }
      const nf = proposalOf(file, data); setNewFile(nf);
      setS((x: any) => ({ ...x, ...withNewProposal(x, fromAI({ ...data, from: "file", file: nf })) }));
      toast("AI read your new proposal. Check each part, then save.");
    } catch (e: any) { toast(e.userMessage || e.message || "AI couldn't read that. Nothing was changed.", { tone: "error" }); }
    finally { setReading(null); }
  };
  const rewrite = async () => {
    try { const t = (await ai.rewriteDescription(v.desc)).data.text; if (t) setV("desc", t); } catch (e: any) { toast(e.userMessage || "AI couldn't rewrite that. Try again.", { tone: "error" }); }
  };
  const save = async () => {
    if (!String(v.name || "").trim()) return toast("Add the event name before you save.", { tone: "error" });
    if (s.tiers?.some((t: any) => !t.name.trim() && t.price)) return toast("Give each sponsor package a name before you save.", { tone: "error" });
    const past = d.kind !== 3 && toIso(d.a) && toIso(d.a) < today();
    if (past && !(await confirm({ title: "This date has passed", body: `${v.name} is set to ${d.a}. Sponsors can't find an event once its date has passed.`, ok: "Save anyway" }))) return;
    setBusy(true);
    try {
      const saved = await api.saveEvent(eventOut(s, ev, newFile || pend?.file || ev?.proposal));
      clearPending("event");
      toast(isNew ? `${saved.name} is saved. Here are the sponsors that fit.` : "Changes saved.");
      router.push(isNew ? `/find?event=${saved.id}` : "/events");
    } catch (e: any) { toast(e.userMessage || e.message || "That didn't save.", { tone: "error" }); setBusy(false); }
  };

  const list = (key: "needs" | "gives", text: string, setText: (t: string) => void, placeholder: string) => (
    <div className="flex flex-col gap-2 px-6 pb-6">
      {(s[key] || []).map((n: any, i: number) => (
        <label key={i} className="flex items-center gap-3 rounded-control border border-line px-3.5 py-2.5">
          <input type="checkbox" checked={n.on !== false} onChange={(e) => setS((x: any) => ({ ...x, [key]: x[key].map((y: any, j: number) => (j === i ? { ...y, on: e.target.checked } : y)) }))} className="size-5 accent-[#0b7a4c]" />
          <span className="flex-1">{n.t}</span><Source s={n.src} />
        </label>
      ))}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; setS((x: any) => ({ ...x, [key]: [...(x[key] || []), { t: text.trim(), on: true }] })); setText(""); }}>
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="flex-1" /><Button type="submit" variant="secondary" icon="plus">Add</Button>
      </form>
    </div>
  );

  return (
    <>
      {reading && <Reading title={reading.title} step={reading.step} />}
      <BackLink href={isNew ? "/events/new" : "/events"}>{isNew ? "Add an event" : "My events"}</BackLink>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[34px] font-semibold leading-[42px]">{isNew ? "Check your event" : "Edit your event"}</h1>
          <p className="mt-1 text-muted">{s.filled || (s.from === "hand" ? "Fill in what you know. You can leave things out." : s.from === "words" ? "AI filled this in from your words. Check what was filled in, and add what’s missing." : isNew ? "AI read your proposal. Check what was filled in, and add what’s missing." : asks ? `${asks} ${asks === 1 ? "sponsor already has" : "sponsors already have"} it in a request. They keep what you sent.` : "Change anything, then save.")}</p>
        </div>
        {!isNew && <Button variant="secondary" icon="upload" onClick={replace}>Use a new proposal</Button>}
      </header>

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="The event" sub={s.fileN && s.from === "file" ? <span className="flex items-center gap-2"><Icon name="file" size={16} />{s.fileN} · {s.fileD}</span> : undefined} />
          <div className="grid gap-5 px-6 pb-6 md:grid-cols-2">
            <Field label={<>Event name<Source s={s.src?.name} /></>} className="md:col-span-2"><Input value={v.name || ""} onChange={(e) => setV("name", e.target.value)} /></Field>
            <Field label={<>Kind of event<Source s={s.src?.type} /></>}><Select value={v.type || ""} onChange={(e) => setV("type", e.target.value)}><option value="">Pick one</option>{[...new Set([...EVENT_TYPES, v.type].filter(Boolean))].map((t: any) => <option key={t}>{t}</option>)}</Select></Field>
            <Field label={<>When<Source s={s.src?.dates} /></>}>
              <Select value={String(d.kind)} onChange={(e) => setD({ kind: +e.target.value })}><option value="0">One day</option><option value="1">More than one day</option><option value="3">Dates not fixed yet</option></Select>
            </Field>
            {d.kind !== 3 && <Field label={d.kind ? "First day" : "Date"}><Input type="date" value={toDate(d.a)} onChange={(e) => setD({ a: fromDate(e.target.value) })} /></Field>}
            {d.kind === 1 && <Field label="Last day"><Input type="date" value={toDate(d.b)} onChange={(e) => setD({ b: fromDate(e.target.value) })} /></Field>}
            <Field label={<>City<Source s={s.src?.city} /></>}><Select value={v.city || ""} onChange={(e) => setV("city", e.target.value)}><option value="">Pick one</option>{[...new Set([...CITIES, v.city].filter(Boolean))].map((t: any) => <option key={t}>{t}</option>)}</Select></Field>
            <Field label={<>Venue<Source s={s.src?.venue} /></>} optional><Input value={v.venue || ""} onChange={(e) => setV("venue", e.target.value)} /></Field>
            <Field label={<>What happens, in a few lines<Source s={s.src?.desc} /></>} className="md:col-span-2" hint={<button type="button" onClick={rewrite} className="font-semibold text-ai-text underline underline-offset-2">Let AI make it clearer</button>}>
              <Textarea rows={3} value={v.desc || ""} onChange={(e) => setV("desc", e.target.value)} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="Who comes" />
          <div className="grid gap-5 px-6 pb-6 md:grid-cols-2">
            <Field label={<>Guests you expect<Source s={s.src?.guests} /></>}><Input inputMode="numeric" value={v.guests || ""} onChange={(e) => setV("guests", e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label={<>Guests last time<Source s={s.src?.last} /></>} optional><Input inputMode="numeric" value={v.last || ""} onChange={(e) => setV("last", e.target.value.replace(/\D/g, ""))} /></Field>
            <Field label={<>Mostly<Source s={s.src?.aud} /></>}><Select value={v.aud || ""} onChange={(e) => setV("aud", e.target.value)}><option value="">Pick one</option>{[...new Set([...AUDIENCES, v.aud].filter(Boolean))].map((t: any) => <option key={t}>{t}</option>)}</Select></Field>
            <Field label={<>Ages<Source s={s.src?.age} /></>} optional><Select value={v.age || ""} onChange={(e) => setV("age", e.target.value)}><option value="">Any</option>{[...new Set([...AGES, v.age].filter(Boolean))].map((t: any) => <option key={t}>{t}</option>)}</Select></Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="What your event needs" sub="Sponsors that give these show first in Find sponsors." />
          {list("needs", needText, setNeedText, "e.g. Rides home after midnight")}
        </Card>
        <Card>
          <CardHeader title="What sponsors get" sub="Tick what you can offer any sponsor." />
          {list("gives", giveText, setGiveText, "e.g. Logo on the T-shirts")}
        </Card>
        <Card>
          <CardHeader title="Sponsor packages" sub="Optional. Each package says what an amount gets a sponsor." />
          <div className="px-6 pb-6"><PackageTable value={table} onChange={(t) => setS((x: any) => ({ ...x, ...t }))} onRead={readPacks} /></div>
        </Card>
        <Card>
          <CardHeader title="Who can see it" />
          <label className="flex items-center justify-between gap-4 px-6 pb-6">
            <span><b className="block">Show it in Find events</b><span className="text-sm text-muted">Sponsors can find it and invite you to ask them. Off: only sponsors you ask see it.</span></span>
            <Switch label="Show it in Find events" checked={!!s.pub} onChange={(on) => setS((x: any) => ({ ...x, pub: on }))} />
          </label>
        </Card>
      </div>

      <div className="sticky bottom-[76px] z-20 mt-6 flex flex-wrap items-center gap-3 rounded-card border border-line bg-white p-4 shadow-panel lg:bottom-4">
        <span className="min-w-0 flex-1 text-sm text-muted">{isNew ? "Nothing is saved until you press Save." : "Requests you already sent stay as you sent them."}</span>
        {Object.keys(s.src || {}).length > 0 && <Pill tone="ai" icon="sparkle">{Object.keys(s.src).length} answers from AI</Pill>}
        <Button size="lg" loading={busy} onClick={save}>{isNew ? "Save and find sponsors" : "Save changes"}</Button>
      </div>
    </>
  );
}

