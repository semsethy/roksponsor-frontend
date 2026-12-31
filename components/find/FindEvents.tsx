"use client";
/* Find events (/find-events). Sponsors see each open event with its fit to their listing and where it stands with
   them; visitors see the same events without the fit. Filters: kind, month, size, sort. */
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import * as api from "@/lib/api";
import { evaluate } from "@/lib/fit";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Wrap } from "@/components/layout/VisitorShell";
import { Empty, ErrorBox, PageSkeleton, DemoNote, TextLink } from "@/components/ui";
import { EventCard, CategoryStrip } from "./Cards";

const KINDS = [{ id: "all", label: "All" }, { id: "sports", label: "Sports" }, { id: "music", label: "Music and arts" }, { id: "tech", label: "Tech and startups" }, { id: "food", label: "Food" }, { id: "community", label: "Community" }];
const kindOf = (e: any) => { const t = `${e.type} ${e.name}`.toLowerCase();
  return /run|race|sport|futsal|football|cycl|swim|marathon/.test(t) ? "sports" : /music|concert|art|theatre|film|poetry|jazz|sound|lantern/.test(t) ? "music" : /tech|startup|hack|coding|digital|robot/.test(t) ? "tech" : /food|coffee|market|fair/.test(t) ? "food" : "community"; };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const SIZES: [string, string, (n: number) => boolean][] = [["", "Any size", () => true], ["s", "Under 300 guests", (n) => n < 300], ["m", "300 to 1,000 guests", (n) => n >= 300 && n <= 1000], ["l", "Over 1,000 guests", (n) => n > 1000]];
const RANK: Record<string, number> = { Strong: 0, Good: 1, Partial: 2 };

function Pick({ value, onChange, options, label }: { value: string; onChange: (v: string) => void; options: [string, string][]; label: string }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="h-11 appearance-none rounded-full border border-line-strong bg-white pl-4 pr-10 text-sm font-semibold hover:border-ink focus:border-brand focus:outline-none">
        {options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      <svg className="pointer-events-none absolute right-3.5 top-3.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6" /></svg>
    </label>
  );
}

export function FindEvents({ visitor }: { visitor?: boolean }) {
  const d = useWorkspace();
  const q = useSearchParams();
  const { data, error, reload } = useData(async () => {
    const [open, listing] = await Promise.all([api.listOpenEvents(), visitor ? null : api.getMyListing().catch(() => null)]);
    return { open, listing };
  }, [visitor]);
  const [kind, setKind] = useState("all");
  const [month, setMonth] = useState("");
  const [size, setSize] = useState("");
  const [sort, setSort] = useState(visitor ? "soon" : "fit");
  const search = (q.get("q") || "").toLowerCase();

  const state = (e: any) => {
    if (!d) return "";
    const r = d.requests.find((x: any) => x.eventId === e.id && x.status !== "withdrawn");
    return r ? (r.status === "talking" ? "Talking" : ["agreed", "done"].includes(r.status) ? "Agreed" : r.status === "not_a_fit" ? "You said no" : "Asked you") : d.invites.some((i: any) => i.eventId === e.id) ? "You invited them" : "";
  };
  const rows = useMemo(() => {
    if (!data) return [];
    let r = data.open.map((e: any) => ({ e, fit: data.listing ? evaluate(e, data.listing) : null }));
    if (kind !== "all") r = r.filter(({ e }: any) => kindOf(e) === kind);
    if (month) r = r.filter(({ e }: any) => e.start && MONTHS[new Date(e.start).getMonth()] === month);
    if (size) r = r.filter(({ e }: any) => SIZES.find((s) => s[0] === size)![2](Number(e.guests) || 0));
    if (search) r = r.filter(({ e }: any) => JSON.stringify([e.name, e.city, e.org?.name, (e.needs || []).map((n: any) => n.label)]).toLowerCase().includes(search));
    return sort === "fit" && data.listing ? r.sort((a: any, b: any) => RANK[a.fit.band] - RANK[b.fit.band] || b.fit.meets - a.fit.meets)
      : r.sort((a: any, b: any) => (a.e.start ? +new Date(a.e.start) : 9e15) - (b.e.start ? +new Date(b.e.start) : 9e15));
  }, [data, kind, month, size, sort, search]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return visitor ? <Wrap className="py-8"><PageSkeleton /></Wrap> : <PageSkeleton />;
  const months = MONTHS.filter((m, i) => data.open.some((e: any) => e.start && new Date(e.start).getMonth() === i));

  const body = (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-[34px] font-semibold leading-[42px]">Find events</h1>
        <div className="flex flex-wrap gap-2">
          <Pick label="Month" value={month} onChange={setMonth} options={[["", "Any month"], ...months.map((m) => [m, m] as [string, string])]} />
          <Pick label="Size" value={size} onChange={setSize} options={SIZES.map(([v, t]) => [v, t])} />
          <Pick label="Sort" value={sort} onChange={setSort} options={data.listing ? [["fit", "Sort: best fit"], ["soon", "Sort: soonest"]] : [["soon", "Sort: soonest"]]} />
        </div>
      </div>
      {!visitor && !data.listing && <p className="-mt-3 mb-6 text-muted"><TextLink href="/my-listing">Publish your listing</TextLink> to see how well each event fits what you want.</p>}
      <CategoryStrip items={KINDS} value={kind} onChange={setKind} note={`${rows.length} ${rows.length === 1 ? "event" : "events"}`} />
      {rows.length ? (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map(({ e, fit }: any) => <EventCard key={e.id} e={e} fit={fit} state={state(e)} href={`/event/${e.id}`} />)}
        </div>
      ) : <Empty icon="calendar" title="No events match">Try another month, size or kind.</Empty>}
      <DemoNote show={data.open.some((e: any) => e.demo)} />
    </>
  );
  return visitor ? <Wrap className="py-8">{body}</Wrap> : body;
}
