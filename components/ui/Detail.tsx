/* Pieces of the detail pages (a sponsor, an event): a section with its title on the left, a fact line with an icon,
   a back link, and a sticky action bar. */
import Link from "next/link";
import { cx } from "./cx";
import { Icon } from "./Icon";

export function DetailSection({ title, aside, children, className = "" }: { title: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx("grid gap-6 border-t border-line py-8 first:border-0 md:grid-cols-[300px_1fr] md:gap-10", className)}>
      <div><h2 className="font-display text-2xl font-semibold leading-8">{title}</h2>{aside && <div className="mt-2">{aside}</div>}</div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function Fact({ icon, children, className = "" }: { icon: string; children: React.ReactNode; className?: string }) {
  return <p className={cx("flex items-start gap-3", className)}><Icon name={icon} size={20} className="mt-0.5 text-brand" /><span>{children}</span></p>;
}

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="mb-6 inline-flex items-center gap-1.5 font-semibold text-brand hover:underline"><Icon name="chevron-down" size={18} className="rotate-90" />{children}</Link>;
}

/* a check (met) or an x (not met) in front of a line */
export function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-3">
      <span className={cx("mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px]", ok ? "border-brand text-brand" : "border-warn text-warn")}><Icon name={ok ? "check" : "x"} size={12} strokeWidth={3} /></span>
      <span>{children}</span>
    </p>
  );
}

export function ActionBar({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("sticky bottom-[76px] z-20 my-6 flex flex-wrap items-center gap-4 rounded-card border border-line bg-white p-4 shadow-panel lg:bottom-4", className)}>{children}</div>;
}
