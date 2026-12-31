/* Small labels: status pills, fit badges, counts, the "Drafted by AI" tag.
   <Pill tone="brand">Strong fit</Pill>  <AiTag>Found by AI</AiTag>  <Count n={3} /> */
import { cx } from "./cx";
import { Icon } from "./Icon";

export type PillTone = "brand" | "grey" | "warn" | "info" | "dark" | "ok" | "ai" | "danger" | "outline";
const tones: Record<PillTone, string> = {
  brand: "bg-brand-tint text-brand-text",
  ok: "bg-brand-tint text-brand-text",
  grey: "bg-soft text-ink-soft",
  warn: "bg-warn-tint text-warn",
  info: "bg-info-tint text-[#155c86]",
  dark: "bg-ink text-white",
  ai: "bg-ai-tint text-ai-text",
  danger: "bg-danger-tint text-danger",
  outline: "bg-card text-ink border border-line-strong",
};

export function Pill({ tone = "grey", icon, className = "", children }: { tone?: PillTone; icon?: string; className?: string; children: React.ReactNode }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 min-h-7 text-sm font-semibold leading-5", tones[tone], className)}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </span>
  );
}

export const AiTag = ({ children = "Drafted by AI" }: { children?: React.ReactNode }) => <Pill tone="ai" icon="sparkle">{children}</Pill>;

export function Count({ n, tone = "brand", className = "" }: { n: number; tone?: "brand" | "muted"; className?: string }) {
  if (tone === "muted") return <span className={cx("ml-1.5 text-sm font-normal text-muted", className)}>{n}</span>;
  if (!n) return null;
  return <span className={cx("inline-grid min-w-6 h-6 place-items-center rounded-full bg-brand px-1.5 text-[13px] font-semibold text-white", className)}>{n}</span>;
}

/* A fit label as the design shows it: green outline for strong and good, grey for partial */
export function FitPill({ band }: { band: string }) {
  const b = String(band || "").replace(/ fit$/i, "");
  const strong = /strong/i.test(b), good = /good/i.test(b);
  return <Pill tone="outline" className={cx(strong || good ? "border-brand text-brand-text" : "")}>{b} fit</Pill>;
}

/* the little square that marks a state in lists: agreed (filled), talking (green outline), asked (grey outline), nobody (dashed) */
export function StateMark({ k }: { k: "ag" | "ta" | "as" | "no" | string }) {
  const c = k === "ag" ? "bg-ink-strong border-ink-strong" : k === "ta" ? "bg-brand-wash border-brand" : k === "as" ? "bg-card border-field" : "bg-card border-field border-dashed";
  return <span className={cx("inline-block size-3 shrink-0 rounded-[3px] border-[1.5px]", c)} aria-hidden="true" />;
}
