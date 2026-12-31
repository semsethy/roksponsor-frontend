"use client";
/* Shared pieces of a request page: the header, the steps so far, what was asked and given back. */
import { dm, usd, longDate, logoOf, picOf } from "@/lib/views";
import { Logo, Thumb, Pill, Icon, cx, type PillTone } from "@/components/ui";

export const STATUS: Record<string, [string, PillTone]> = {
  sent: ["Sent", "grey"], opened: ["Opened", "grey"], talking: ["Talking", "warn"], agreed: ["Agreed", "dark"], done: ["Done", "ok"],
  not_a_fit: ["Not a fit", "grey"], withdrawn: ["Withdrawn", "grey"], cancelled: ["Cancelled", "grey"],
};
export const atOf = (r: any, to: string) => (to === "not_a_fit" ? [...r.history].reverse() : r.history).find((h: any) => h.to === to)?.at;

export function RequestHeader({ r, sponsor }: { r: any; sponsor: boolean }) {
  const them = sponsor ? r.organizer : r.sponsor;
  const [label, tone] = STATUS[r.noReply ? "sent" : r.status] || [r.status, "grey"];
  return (
    <header className="mb-6 flex flex-wrap items-center gap-5">
      <Thumb src={picOf(r.event) || logoOf(r.organizer)} w={96} h={64} className="rounded-card" />
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-[30px] font-semibold leading-9">{r.event?.name || "Your event"}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-muted"><Logo src={logoOf(them)} size={24} className="rounded-[6px]" />With {them?.name}<span>·</span>{[longDate(r.event || {}), r.event?.city].filter(Boolean).join(", ")}</p>
      </div>
      <Pill tone={tone}>{r.noReply ? "Not opened" : label}</Pill>
    </header>
  );
}

/* Sent → Opened → Talking → Agreed → Report, with the dates each happened */
export function Steps({ r }: { r: any }) {
  const steps: [string, any][] = [["Sent", r.createdAt], ["Opened", atOf(r, "opened")], ["Talking", atOf(r, "talking")], ["Agreed", r.agreed?.at || atOf(r, "agreed")], ["Report", r.report?.confirmedAt || r.report?.sentAt]];
  return (
    <ol className="mb-6 grid grid-cols-5 gap-1" aria-label="Where the request stands">
      {steps.map(([t, at], i) => (
        <li key={t} className="min-w-0">
          <span className={cx("block h-1.5 rounded-full", at ? "bg-brand" : "bg-line")} />
          <b className={cx("mt-2 block text-sm", !at && "font-normal text-muted")}>{t}</b>
          <span className="text-xs text-muted">{at ? dm(at) : i === 0 ? "" : "–"}</span>
        </li>
      ))}
    </ol>
  );
}

export function AskSummary({ r, sponsor }: { r: any; sponsor: boolean }) {
  return (
    <section className="rounded-panel border border-line bg-white p-6 shadow-panel">
      <h2 className="font-display text-xl font-semibold">{sponsor ? "What they ask" : "What you asked"}</h2>
      <ul className="mt-3 divide-y divide-line-soft">
        {(r.items || []).map((i: any, n: number) => <li key={n} className="flex justify-between gap-4 py-2.5"><span>{i.label}</span><b>{+i.value ? usd(i.value) : ""}</b></li>)}
        <li className="flex justify-between gap-4 py-2.5 font-semibold"><span>In total</span><span>{usd(r.total)}</span></li>
      </ul>
      {(r.returns || []).length > 0 && (
        <>
          <h3 className="mt-5 font-semibold">{sponsor ? "What you get back" : "What you give back"}</h3>
          <ul className="mt-2 flex flex-col gap-1.5">{r.returns.map((x: any, n: number) => <li key={n} className="flex items-start gap-2"><Icon name="check" size={16} className="mt-1 text-brand" />{x.label}{x.detail ? <span className="text-muted"> ({x.detail})</span> : null}</li>)}</ul>
        </>
      )}
      {r.note && <blockquote className="mt-5 border-l-[3px] border-brand-line pl-4 text-ink-soft">“{r.note}”</blockquote>}
      {r.event?.proposal && <p className="mt-4 flex items-center gap-2 text-sm"><Icon name="file" size={16} className="text-muted" />{r.event.proposal.name || "Proposal"}</p>}
    </section>
  );
}

/* a card on the right with the next step */
export function NextCard({ title, children, tone = "plain" }: { title: React.ReactNode; children: React.ReactNode; tone?: "plain" | "brand" | "warn" | "ai" }) {
  const t = { plain: "border-line bg-white", brand: "border-brand-line bg-brand-wash", warn: "border-warn-line bg-warn-tint", ai: "border-ai-line bg-ai-wash" }[tone];
  return <section className={cx("rounded-panel border p-6 shadow-panel", t)}><h2 className="font-display text-xl font-semibold leading-7">{title}</h2><div className="mt-3 flex flex-col gap-3">{children}</div></section>;
}
