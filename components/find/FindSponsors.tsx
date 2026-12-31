"use client";
/* Find sponsors (/find). Organizers pick one of their events and see every sponsor with its fit, best fit first.
   Visitors see the first six, closing soonest, and an invitation to sign up for the rest. */
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as api from "@/lib/api";
import { evaluate } from "@/lib/fit";
import { CATEGORY_FILTERS } from "@/lib/config";
import { logoOf, picOf } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Wrap } from "@/components/layout/VisitorShell";
import { useSignIn } from "@/components/auth/SignIn";
import { Button, Empty, ErrorBox, PageSkeleton, DemoNote, Icon, cx } from "@/components/ui";
import { SponsorCard, CategoryStrip, isNew } from "./Cards";

const RANK: Record<string, number> = { Strong: 0, Good: 1, Partial: 2 };
const savedKey = "rs.saved";
const readSaved = (): string[] => { try { return JSON.parse(localStorage.getItem(savedKey) || "[]"); } catch { return []; } };

export function FindSponsors({ visitor }: { visitor?: boolean }) {
  const d = useWorkspace();
  const q = useSearchParams();
  const router = useRouter();
  const { data: listings, error, reload } = useData<any[]>(() => api.listPublishedListings(), []);
  const [cat, setCat] = useState("all");
  const [only, setOnly] = useState<"" | "new" | "saved">("");
  const [saved, setSaved] = useState<string[]>(readSaved);
  const [pickOpen, setPickOpen] = useState(false);
  const search = (q.get("q") || "").toLowerCase();

  const live = useMemo(() => (d?.events || []).filter((e: any) => !e.past), [d]);
  const ev = live.find((e: any) => e.id === q.get("event")) || live[0];
  const rows = useMemo(() => {
    let r = (listings || []).map((l: any) => ({ l, fit: ev ? evaluate(ev, l) : null }));
    if (cat !== "all") r = r.filter(({ l }: any) => (l.gives || []).some((g: any) => g.category === cat));
    if (search) r = r.filter(({ l }: any) => JSON.stringify([l.org?.name, l.title, l.about, (l.gives || []).map((g: any) => g.label)]).toLowerCase().includes(search));
    if (only === "new") r = r.filter(({ l }: any) => isNew(l));
    if (only === "saved") r = r.filter(({ l }: any) => saved.includes(l.id));
    return ev ? r.sort((a: any, b: any) => RANK[a.fit.band] - RANK[b.fit.band] || b.fit.meets / Math.max(1, b.fit.total) - a.fit.meets / Math.max(1, a.fit.total))
      : r.sort((a: any, b: any) => (a.l.closes || 99) - (b.l.closes || 99));
  }, [listings, ev, cat, search, only, saved]);

  const toggleSave = (id: string) => setSaved((s) => { const n = s.includes(id) ? s.filter((x) => x !== id) : [...s, id]; try { localStorage.setItem(savedKey, JSON.stringify(n)); } catch { /* */ } return n; });
  const pick = (id: string) => { setPickOpen(false); router.replace(`/find?event=${id}`); };

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!listings || (!visitor && !d)) return visitor ? <Wrap className="py-8"><PageSkeleton /></Wrap> : <PageSkeleton />;
  const shown = visitor ? rows.slice(0, 6) : rows, more = visitor ? rows.slice(6) : [];

  const body = (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 className="relative font-display text-[34px] font-semibold leading-[42px]">
          {visitor || !ev ? "Find sponsors" : (
            <>Find sponsors for{" "}
              <button type="button" onClick={() => setPickOpen(!pickOpen)} aria-expanded={pickOpen} className="inline-flex items-center gap-2 text-brand hover:underline">{ev.name}<Icon name="chevron-down" size={24} className="text-ink" /></button>
              {pickOpen && (
                <span role="menu" className="anim-in absolute left-0 top-12 z-30 flex min-w-[300px] flex-col rounded-card border border-line bg-white p-2 font-sans text-base font-normal shadow-pop">
                  {live.map((e: any) => <button key={e.id} role="menuitem" type="button" onClick={() => pick(e.id)} className={cx("rounded-[10px] px-3 py-2.5 text-left hover:bg-soft", e.id === ev.id && "font-semibold text-brand-text")}>{e.name}</button>)}
                  <a href="/events/new" className="rounded-[10px] px-3 py-2.5 text-brand hover:bg-soft">+ Add an event</a>
                </span>
              )}
            </>
          )}
        </h1>
        {!visitor && (
          <div className="flex gap-2">
            {[["new", "New", (listings as any[]).filter(isNew).length], ["saved", "Saved", saved.length]].map(([id, t, n]: any) => (
              <button key={id} type="button" onClick={() => setOnly(only === id ? "" : id)} aria-pressed={only === id}
                className={cx("flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold", only === id ? "border-brand bg-brand-tint text-brand-text" : "border-line-strong bg-white")}>
                {id === "new" ? <span className="size-2 rounded-full bg-brand" /> : <Icon name="bookmark" size={16} />}{t}{id === "new" && <span>{n}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
      {!visitor && !ev && <p className="-mt-3 mb-6 text-muted"><a href="/events/new" className="font-semibold text-brand underline">Add your event</a> to see how well you fit each sponsor.</p>}
      <CategoryStrip items={CATEGORY_FILTERS} value={cat} onChange={setCat} note={`${rows.length} ${rows.length === 1 ? "sponsor" : "sponsors"}${ev && !visitor ? ", best fit first" : ""}`} />
      {search && <p className="mb-4 text-sm text-muted">Showing sponsors matching “{q.get("q")}”. <a href={visitor ? "/find" : `/find${ev ? `?event=${ev.id}` : ""}`} className="font-semibold text-brand underline">Clear</a></p>}
      {shown.length ? (
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map(({ l, fit }: any) => (
            <SponsorCard key={l.id} l={l} fit={visitor ? null : fit} href={`/listing/${l.id}${ev && !visitor ? `?event=${ev.id}` : ""}`} saved={saved.includes(l.id)} onSave={visitor ? undefined : () => toggleSave(l.id)} />
          ))}
        </div>
      ) : <Empty icon="search" title="No sponsors match">Try another category, or clear the search.</Empty>}
      {more.length > 0 && <MoreTeaser more={more.map((x: any) => x.l)} />}
      <DemoNote show={(listings as any[]).some((l) => l.demo)} />
    </>
  );
  return visitor ? <Wrap className="py-8">{body}</Wrap> : body;
}

/* visitors: the rest of the list behind a free account */
function MoreTeaser({ more }: { more: any[] }) {
  const signIn = useSignIn();
  return (
    <section className="mt-10 grid overflow-hidden rounded-panel border border-line bg-white shadow-panel md:grid-cols-[1.6fr_1fr]">
      <div className="relative flex min-h-[300px] items-center justify-center overflow-hidden bg-soft p-8" aria-hidden="true">
        {more.slice(0, 3).map((l, i) => (
          <div key={l.id} className="absolute w-[220px] overflow-hidden rounded-card border border-line bg-white shadow-panel" style={{ transform: `translateX(${(i - 1) * 200}px) rotate(${(i - 1) * 6}deg)`, zIndex: i === 1 ? 2 : 1 }}>
            <div className="relative h-[120px]" style={{ background: l.org?.color || "#25376B" }}>{picOf(l.org) && <img src={picOf(l.org)} alt="" className="size-full object-cover" />}<img src={logoOf(l.org)} alt="" className="absolute bottom-2 left-2 size-10 rounded-[10px] border-2 border-white bg-white" /></div>
            <div className="p-4"><b className="block">{l.org?.name}</b><span className="text-sm text-muted">{l.org?.kindLabel}</span></div>
          </div>
        ))}
      </div>
      <div className="flex flex-col justify-center gap-4 p-8">
        <h2 className="font-display text-[28px] font-semibold leading-9">{more.length} more {more.length === 1 ? "sponsor" : "sponsors"} in this list</h2>
        <p className="text-muted">A free account opens the full list, every rule a sponsor checks, and a fit check for your event.</p>
        <Button variant="secondary" size="lg" onClick={() => signIn({ role: "organizer", back: "/find" })}>Continue with Google</Button>
        <p className="flex justify-between text-sm text-muted">Free, no card.<button type="button" onClick={() => signIn({ back: "/find" })} className="font-semibold text-brand underline">I have an account</button></p>
      </div>
    </section>
  );
}
