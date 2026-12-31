"use client";
/* The cards on Find sponsors and Find events, for visitors and signed-in people alike. */
import Link from "next/link";
import { logoOf, picOf, whatLine, wantLine, range, usd, days } from "@/lib/views";
import { Icon, Logo, cx } from "@/components/ui";

export const capOf = (l: any) => (l.requirements || []).find((q: any) => q.rule?.kind === "maxTotal")?.rule.value || (l.gives || []).reduce((t: number, g: any) => t + (Number(g.max) || 0), 0);
export const isNew = (l: any) => !!l.publishedAt && days(Date.now(), l.publishedAt) <= 7;

function FitLine({ fit }: { fit?: { band: string; meets: number; total: number } | null }) {
  if (!fit) return null;
  const strong = fit.band === "Strong", good = fit.band === "Good";
  return (
    <span className="flex items-center gap-2 text-sm">
      <span className={cx("rounded-full px-2.5 py-0.5 font-semibold", strong ? "bg-brand-tint text-brand-text" : good ? "border border-brand text-brand-text" : "border border-line-strong text-ink")}>{fit.band} fit</span>
      <span className="text-muted">{fit.meets} of {fit.total} rules</span>
    </span>
  );
}

export function SponsorCard({ l, href, fit, saved, onSave }: { l: any; href: string; fit?: any; saved?: boolean; onSave?: () => void }) {
  const cover = picOf(l.org), cap = capOf(l);
  return (
    <article className="group relative flex flex-col">
      <Link href={href} className="relative block aspect-[5/3] overflow-hidden rounded-[20px]" style={{ background: l.org?.color || "#25376B" }}>
        {cover && <img src={cover} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />}
        <Logo src={logoOf(l.org)} size={64} className="absolute bottom-3 left-3 rounded-[14px] border-2 border-white shadow" />
        {isNew(l) && <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-semibold"><span className="size-2 rounded-full bg-brand" />New</span>}
      </Link>
      {onSave && (
        <button type="button" onClick={onSave} aria-pressed={saved} aria-label={saved ? `Remove ${l.org?.name} from saved` : `Save ${l.org?.name}`}
          className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-white shadow hover:bg-soft">
          <svg width="20" height="20" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" /></svg>
        </button>
      )}
      <Link href={href} className="mt-3 flex flex-1 flex-col px-1">
        <h3 className="font-display text-xl font-semibold group-hover:underline">{l.org?.name}</h3>
        <span className="text-sm text-muted">{l.org?.kindLabel || "Sponsor"}{l.closes ? ` · ${l.closes} days left` : ""}</span>
        <span className="mt-1">{whatLine(l)}</span>
        <span className="text-sm text-muted">{wantLine(l)}</span>
        <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <b>{cap ? `Up to ${usd(cap)}` : "In kind"}</b>
          <FitLine fit={fit} />
        </span>
      </Link>
    </article>
  );
}

export function EventCard({ e, href, fit, state }: { e: any; href: string; fit?: any; state?: string }) {
  const cover = picOf(e) || logoOf(e.org);
  const needs = (e.needs || []).map((n: any) => low(n.label)).slice(0, 2).join(", ");
  return (
    <Link href={href} className="group flex flex-col">
      <span className="relative block aspect-[5/3] overflow-hidden rounded-[20px] bg-soft">
        {cover && <img src={cover} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" loading="lazy" />}
        {state && state !== "Not asked yet" && <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-sm font-semibold">{state}</span>}
      </span>
      <span className="mt-3 flex flex-1 flex-col px-1">
        <b className="block font-display text-xl font-semibold leading-7 group-hover:underline">{e.name}</b>
        <span className="block text-sm text-muted">{[e.start ? range(e) : "Dates not fixed", e.city].filter(Boolean).join(" · ")}</span>
        {needs && <span className="mt-1 block">Needs {needs}</span>}
        {e.org?.name && <span className="block text-sm text-muted">by {e.org.name}</span>}
        <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <b className="flex items-center gap-2"><Icon name="users" size={18} className="text-muted" />{e.guests ? `${Number(e.guests).toLocaleString("en-US")} guests` : "Guests not set"}</b>
          <FitLine fit={fit} />
        </span>
      </span>
    </Link>
  );
}
const low = (t: string) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

/* the category strip on Find sponsors: All, Cash, Products, Promo codes, Services */
const CAT_ICONS: Record<string, string> = {
  all: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
  products: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  promo: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="m9 15 6-6"/>',
  sports: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  tech: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
  food: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  community: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  services: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8"/>',
};
export function CategoryStrip({ items, value, onChange, note }: { items: { id: string; label: string }[]; value: string; onChange: (id: string) => void; note?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end gap-x-2 border-b border-line">
      {items.map((c) => (
        <button key={c.id} type="button" onClick={() => onChange(c.id)} aria-pressed={c.id === value}
          className={cx("relative flex min-w-[80px] flex-col items-center gap-1.5 px-3 pb-3 pt-1 text-sm", c.id === value ? "font-semibold text-brand-text after:absolute after:inset-x-2 after:bottom-[-1px] after:h-[2px] after:bg-brand" : "text-muted hover:text-ink")}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: CAT_ICONS[c.id] || CAT_ICONS.all }} />
          {c.label}
        </button>
      ))}
      <span className="flex-1" />
      {note && <span className="pb-3 text-sm text-muted">{note}</span>}
    </div>
  );
}

