/* One request in a list: picture, event, who and when, what's next, amount, status, and a chevron.
   Rows come from the view models (lib/views.ts): [title, meta, next, hot, amount, tag, tone, picture, href, offer, score?] */
import Link from "next/link";
import { Icon, Logo, Thumb, Pill, cx, type PillTone } from "@/components/ui";

export type Row = [string, string, string, number, string, string, string, string, string, boolean, Score?];
export type Score = { n: number; word: string; kind: string; note: string; nk: string };

const toneOf = (t: string): PillTone => (({ warn: "warn", grey: "grey", info: "grey", dark: "dark", ok: "ok", part: "outline" }) as Record<string, PillTone>)[t] || "grey";

export function RequestRow({ row, photo }: { row: Row; photo?: boolean }) {
  const [title, meta, next, hot, amount, tag, tone, pic, href, , score] = row;
  return (
    <Link href={href} className="group flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6 sm:py-5 transition-colors hover:bg-[#f7fbf9]">
      {score && <ScoreRing n={score.n} warn={!!score.nk} />}
      {photo ? <Thumb src={pic} w={84} h={56} /> : <Logo src={pic} size={44} />}
      <span className="min-w-0 flex-1">
        <b className="block font-semibold leading-6">{title}</b>
        <span className="block text-sm text-muted">{meta}</span>
        <span className={cx("mt-0.5 block", score ? "font-semibold" : "text-muted", hot === 2 && "text-warn")}>{next}</span>
      </span>
      {amount && <span className="hidden font-semibold sm:block">{amount}</span>}
      {score ? (
        <span className="hidden w-[150px] flex-col items-start gap-1 md:flex">
          <Pill tone="outline" className={score.kind === "ok" || score.kind === "good" ? "border-brand text-brand-text" : ""}>{score.word}</Pill>
          <span className={cx("flex items-center gap-1 text-sm font-semibold", score.nk ? "text-warn" : "text-brand-text")}><Icon name={score.nk ? "alert" : "check"} size={14} />{score.note}</span>
        </span>
      ) : (
        tag && <span className="hidden sm:block"><Pill tone={toneOf(tone)}>{tag}</Pill></span>
      )}
      <Icon name="chevron-right" size={20} className="text-muted transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

/* the round score (0–100) with a small warning mark when a rule is missed */
export function ScoreRing({ n, warn, size = 56 }: { n: number; warn?: boolean; size?: number }) {
  const r = 24, c = 2 * Math.PI * r, on = Math.max(0, Math.min(100, n)) / 100;
  return (
    <span className="relative hidden shrink-0 sm:inline-grid" style={{ width: size, height: size }} role="img" aria-label={`Score ${n} out of 100`}>
      <svg viewBox="0 0 56 56" width={size} height={size}>
        <circle cx="28" cy="28" r={r} fill="none" stroke="#eef3f0" strokeWidth="5" />
        <circle cx="28" cy="28" r={r} fill="none" stroke={n >= 50 ? "#0B7A4C" : "#7A9588"} strokeWidth="5" strokeLinecap="round" strokeDasharray={`${on * c} ${c}`} transform="rotate(-90 28 28)" />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-base font-semibold">{n}</span>
      {warn && <span className="absolute -right-1 -top-1 grid size-[18px] place-items-center rounded-full border-2 border-white bg-warn-tint text-warn"><Icon name="alert" size={11} strokeWidth={2.6} /></span>}
    </span>
  );
}
