/* Surfaces: Card (white, rounded, soft shadow), CardHeader, CardSection and a divided list.
   <Card><CardHeader title="Your move" action={<Button/>} /> ... </Card> */
import { cx } from "./cx";

type Tone = "plain" | "ai" | "brand" | "warn" | "soft";
const tones: Record<Tone, string> = {
  plain: "bg-card border-line",
  ai: "bg-ai-wash border-ai-line",
  brand: "bg-brand-wash border-brand-line",
  warn: "bg-warn-tint border-warn-line",
  soft: "bg-soft border-line",
};

export function Card({ tone = "plain", className = "", children, as: Tag = "section", ...rest }: { tone?: Tone; className?: string; children: React.ReactNode; as?: any } & React.HTMLAttributes<HTMLElement>) {
  return <Tag className={cx("rounded-panel border shadow-panel overflow-hidden", tones[tone], className)} {...rest}>{children}</Tag>;
}

export function CardHeader({ title, sub, action, size = "md", className = "" }: { title: React.ReactNode; sub?: React.ReactNode; action?: React.ReactNode; size?: "md" | "lg"; className?: string }) {
  return (
    <header className={cx("flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-5", className)}>
      <div className="min-w-0">
        <h2 className={cx("font-display font-semibold text-ink", size === "lg" ? "text-[34px] leading-[40px] tracking-[-0.01em]" : "text-xl leading-7")}>{title}</h2>
        {sub && <p className="mt-1 text-muted">{sub}</p>}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  );
}

export function CardSection({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("border-t border-line px-6 py-5", className)}>{children}</div>;
}

/* Rows separated by lines, e.g. a list of requests inside a card */
export function Rows({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("divide-y divide-line", className)}>{children}</div>;
}
