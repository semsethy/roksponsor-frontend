/* Empty, loading and error states, and page-level headings. */
import { cx } from "./cx";
import { Icon } from "./Icon";

export function PageHeader({ title, sub, action, className = "" }: { title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <header className={cx("mb-6 flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="min-w-0">
        <h1 className="font-display text-[34px] font-semibold leading-[42px] tracking-[-0.01em] text-ink">{title}</h1>
        {sub && <p className="mt-1.5 text-muted">{sub}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}

/* "Your move 4" with a line under it */
export function SectionTitle({ title, count, action, className = "", line = true }: { title: React.ReactNode; count?: number; action?: React.ReactNode; className?: string; line?: boolean }) {
  return (
    <div className={cx("mb-4 mt-8 flex flex-wrap items-center justify-between gap-3 first:mt-0", line && "border-b-2 border-line pb-3", className)}>
      <h2 className="font-display text-xl font-semibold leading-7">
        {title}{count != null && <span className="ml-1.5 text-sm font-normal text-muted">{count}</span>}
      </h2>
      {action}
    </div>
  );
}

export function Empty({ icon = "inbox", title, children, action, className = "" }: { icon?: string; title: React.ReactNode; children?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cx("flex flex-col items-center gap-3 rounded-panel border border-dashed border-line-strong bg-card px-6 py-12 text-center", className)}>
      <span className="grid size-12 place-items-center rounded-full bg-brand-tint text-brand"><Icon name={icon} size={22} /></span>
      <h3 className="font-display text-lg font-semibold">{title}</h3>
      {children && <div className="max-w-md text-muted">{children}</div>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: any; onRetry?: () => void }) {
  const msg = error?.userMessage || error?.message || "Something went wrong.";
  return (
    <div role="alert" className="flex flex-wrap items-start gap-3 rounded-card border border-[#f1c7c2] bg-danger-tint p-4 text-danger">
      <Icon name="alert" size={20} className="mt-0.5" />
      <div className="min-w-0 flex-1"><b>That didn’t load.</b> <span className="text-ink-soft">{msg}</span></div>
      {onRetry && <button type="button" onClick={onRetry} className="font-semibold underline underline-offset-2">Try again</button>}
    </div>
  );
}

/* grey shimmering blocks while a page loads */
export const Skeleton = ({ className = "" }: { className?: string }) => <div className={cx("skeleton rounded-[10px]", className)} aria-hidden="true" />;
export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="flex flex-col gap-5">
      <Skeleton className="h-10 w-64" />
      <Skeleton className="h-5 w-96 max-w-full" />
      <div className="mt-4 flex flex-col gap-3 rounded-panel border border-line bg-card p-6">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4"><Skeleton className="size-11 rounded-[10px]" /><div className="flex flex-1 flex-col gap-2"><Skeleton className="h-4 w-1/3" /><Skeleton className="h-3.5 w-2/3" /></div><Skeleton className="h-9 w-20" /></div>
        ))}
      </div>
    </div>
  );
}

/* a note at the foot of pages that show the seeded demo brands */
export const DemoNote = ({ show }: { show?: boolean }) => show ? <p className="mt-8 text-sm text-muted">Sample data for a prototype. The brands named here are examples, not RokSponsor partners.</p> : null;
