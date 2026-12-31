"use client";
/* Filter chips and tabs, the rounded toggles the design uses ("All 6", "Your turn 2"...).
   <Chips value={tab} onChange={setTab} items={[{ id: "all", label: "All", count: 6 }]} />
   <ChipLinks items={[{ href: "/offers", label: "Offers", on: true }]} />   (when each chip is its own page) */
import Link from "next/link";
import { cx } from "./cx";

export type Chip = { id: string; label: React.ReactNode; count?: number };
const chip = (on: boolean) =>
  cx("inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors",
    on ? "border-brand bg-brand-tint text-brand-text" : "border-line-strong bg-card text-ink hover:bg-[#f0f5f2]");

export function Chips({ items, value, onChange, label, className = "" }: { items: Chip[]; value: string; onChange: (id: string) => void; label?: string; className?: string }) {
  return (
    <div role="tablist" aria-label={label} className={cx("flex flex-wrap gap-2", className)}>
      {items.map((c) => (
        <button key={c.id} role="tab" type="button" aria-selected={c.id === value} className={chip(c.id === value)} onClick={() => onChange(c.id)}>
          {c.label}{c.count != null && <span className="font-normal text-muted">{c.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function ChipLinks({ items, className = "" }: { items: { href: string; label: React.ReactNode; count?: number; on?: boolean }[]; className?: string }) {
  return (
    <nav className={cx("flex flex-wrap gap-2", className)}>
      {items.map((c) => (
        <Link key={c.href} href={c.href} aria-current={c.on ? "page" : undefined} className={chip(!!c.on)}>
          {c.label}{c.count != null && <span className="font-normal text-muted">{c.count}</span>}
        </Link>
      ))}
    </nav>
  );
}
