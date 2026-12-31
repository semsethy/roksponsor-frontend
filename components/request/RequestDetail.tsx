"use client";
/* One request: /requests/[id] (organizer) and /inbox/[id] (sponsor). The page shows where it stands and the next
   step: waiting, the sponsor's first look, talking, agreed, the report, done, not a fit, cancelled or moved. */
import { useState } from "react";
import * as api from "@/lib/api";
import { dm, usd, ago, days, reportDue } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, PageSkeleton, ErrorBox, Empty, Field, Input, Textarea, Select, useOverlay, DemoNote } from "@/components/ui";
import { BackLink } from "@/components/ui/Detail";
import { RequestHeader, Steps, AskSummary, NextCard, atOf } from "./parts";
import { OfferPanel, AgreedPanel } from "./OfferPanel";
import { ReviewPanel } from "./ReviewPanel";
import { ReportForm, ReportView, ReportCheck } from "./ReportPanels";

export function RequestDetail({ id }: { id: string }) {
  const d = useWorkspace();
  const { data, error, reload } = useData(async () => {
    let r = await api.getRequest(id);
    if (r && d?.sponsor && r.status === "sent") r = await api.markOpened(r.id).catch(() => r);
    return r;
  }, [id, !!d]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!d || data === undefined) return <PageSkeleton />;
  const r = data as any, sponsor = d.sponsor;
  if (!r) return <Empty title="This request isn't here any more" action={<Button href={sponsor ? "/inbox" : "/requests"}>All requests</Button>} />;
  const done = () => { reload(); d.reload?.(); };
  return (
    <>
      <BackLink href={sponsor ? "/inbox" : "/requests"}>Requests</BackLink>
      <RequestHeader r={r} sponsor={sponsor} />
      <Steps r={r} />
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px]">
        <div className="order-2 flex min-w-0 flex-col gap-6 lg:order-1"><Main r={r} d={d} sponsor={sponsor} done={done} /></div>
        <div className="order-1 flex flex-col gap-6 lg:order-2"><AskSummary r={r} sponsor={sponsor} /></div>
      </div>
      <DemoNote show={r.demo} />
    </>
  );
}

function Main({ r, d, sponsor, done }: { r: any; d: any; sponsor: boolean; done: () => void }) {
  const talked = r.history.some((h: any) => h.to === "talking");
  const SP = r.sponsor?.name || "the sponsor", SPs = r.sponsor?.short || SP, ORG = r.organizer?.name || "the organizer";
  const left = d.wallet ? Math.floor((d.wallet.fc || 0) / 10) : 0;
  const { toast, confirm } = useOverlay();

  if (r.status === "cancelled") return (
    <NextCard title={r.change?.kind === "moved" ? `${sponsor ? "You" : SP} couldn't do the new date` : `${sponsor ? ORG : "You"} cancelled the event`}>
      {r.change?.words && <p>“{r.change.words}”</p>}
      <p className="text-muted">Nothing is left for you to do.{sponsor ? ` ${usd(r.total)} is back in your budget.` : ""}</p>
      <Button variant="secondary" href={sponsor ? "/find-events" : "/find"}>{sponsor ? "Find another event" : "Find another sponsor"}</Button>
    </NextCard>
  );
  if (sponsor && r.change?.kind === "moved" && !r.change.answer && ["agreed", "talking"].includes(r.status)) return <NewDate r={r} done={done} />;

  if (sponsor) {
    if (r.status === "done" && r.report) return <><ReportCheck r={r} done={done} /><ReportView r={r} /></>;
    if (!talked && ["sent", "opened", "not_a_fit"].includes(r.status)) {
      const next = d.requests.find((q: any) => q.id !== r.id && ["sent", "opened"].includes(q.status));
      return <ReviewPanel r={r} d={d} next={next} done={done} />;
    }
    if (r.status === "agreed" && r.report) return <><ReportCheck r={r} done={done} /><ReportView r={r} /></>;
  }
  if (r.status === "talking") return <><OfferPanel r={r} d={d} sponsor={sponsor} done={done} />{!sponsor && <ChangeEvent r={r} done={done} />}</>;
  if (r.status === "agreed" && !(!sponsor && reportDue(r))) return <><AgreedPanel r={r} sponsor={sponsor} />{!sponsor && <ChangeEvent r={r} done={done} />}</>;
  if (["not_a_fit", "withdrawn"].includes(r.status) && talked) return (
    <NextCard title={r.status === "withdrawn" ? "You withdrew this request" : "You stopped talking"}><p className="text-muted">{r.decline?.text || [...r.history].reverse().find((h: any) => h.note)?.note || "Nothing more to do here."}</p>
      <Button variant="secondary" href={sponsor ? "/find-events" : "/find"}>{sponsor ? "Find events" : "Find another sponsor"}</Button></NextCard>
  );

  /* ---------- the organizer ---------- */
  const withdraw = async () => {
    if (!(await confirm({ title: "Withdraw this request?", body: r.paidFc ? `${SP} won't see it any more, and you get your request back.` : `${SP} won't see it any more.`, ok: "Withdraw", danger: true }))) return;
    try { await api.withdrawRequest(r.id); toast("Withdrawn."); done(); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); }
  };
  const sent = r.createdAt, backAt = sent + 14 * 864e5, remindAt = sent + 5 * 864e5;
  if (r.status === "sent" && (r.noReply || r.returnedAt)) return (
    <NextCard title="Not opened in 14 days, so you have the request back" tone="warn">
      <p>Sent {dm(sent)}, reminded {dm(r.remindedAt || remindAt)}, back {dm(r.returnedAt || backAt)}. You have {left} {left === 1 ? "request" : "requests"} left.</p>
      <div className="flex flex-wrap gap-3"><Button href="/find">Ask someone else</Button><Button variant="secondary" href={`/ask/${r.listingId}?event=${r.eventId}`}>Ask {SPs} again</Button></div>
    </NextCard>
  );
  if (r.status === "sent") {
    const n = days(backAt);
    return (
      <NextCard title={`Waiting for ${SP} to open it`}>
        <p>They usually answer within {r.sponsor?.replyDays || 4} days. If they haven’t opened it by {dm(remindAt)}, we remind them once.</p>
        <p className="text-muted">If it’s still not opened on {dm(backAt)} ({Math.max(0, n)} {n === 1 ? "day" : "days"} left), you get the request back.</p>
        <Button variant="secondary" onClick={withdraw}>{r.paidFc ? "Withdraw, and get 1 back" : "Withdraw"}</Button>
      </NextCard>
    );
  }
  if (r.status === "opened") {
    const op = atOf(r, "opened") || r.updatedAt;
    return (
      <NextCard title={`${SP} opened it ${ago(op).toLowerCase()}`}>
        <p>They usually answer in {r.sponsor?.replyDays || 4} days. They haven’t said no. They answer by email and here.</p>
        <Button variant="secondary" onClick={withdraw}>Withdraw</Button>
      </NextCard>
    );
  }
  if (r.status === "not_a_fit") return (
    <NextCard title={`${SP} said it’s not a fit this time`}>
      <p>{r.decline?.text ? `“${r.decline.text}”` : "They didn’t write a reason."}</p>
      <p className="text-muted">You have {left} {left === 1 ? "request" : "requests"} left.</p>
      <Button href="/find">Find another sponsor</Button>
    </NextCard>
  );
  if (r.status === "agreed" || (r.status === "done" && r.report?.moreAsked && !r.report?.confirmedAt)) return <ReportForm r={r} done={done} />;
  if (r.status === "done") return (
    <>
      <NextCard title={r.report?.confirmedAt ? `Done. ${SP} confirmed it` : `Done. ${SP} has your report`} tone="brand">
        <p>{r.report?.confirmedAt ? "It counts as a confirmed sponsorship." : "Once they confirm it, it counts as a confirmed sponsorship."}</p>
        <Button variant="secondary" href="/find">Ask {SPs} again for your next event</Button>
      </NextCard>
      {r.report && <ReportView r={r} />}
    </>
  );
  return <NextCard title="Nothing to do here"><p className="text-muted">This request is {r.status}.</p></NextCard>;
}

/* the organizer: the event moved or is cancelled */
function ChangeEvent({ r, done }: { r: any; done: () => void }) {
  const { open, toast } = useOverlay();
  const go = () => open((close) => <ChangeForm onSend={async (body) => { try { await api.changeEvent(r.id, body); close(); toast(`${r.sponsor?.name} is told.`); done(); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); } }} />, { title: "The event changed" });
  return <button type="button" onClick={go} className="self-start text-sm font-semibold text-muted underline underline-offset-2 hover:text-ink">The event moved or is cancelled?</button>;
}
function ChangeForm({ onSend }: { onSend: (b: any) => void }) {
  const [kind, setKind] = useState("moved");
  const [start, setStart] = useState("");
  const [words, setWords] = useState("");
  return (
    <div className="flex flex-col gap-4">
      <Field label="What happened"><Select value={kind} onChange={(e) => setKind(e.target.value)}><option value="moved">It moved to a new date</option><option value="cancelled">It is cancelled</option></Select></Field>
      {kind === "moved" && <Field label="New date"><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></Field>}
      <Field label="A few words for the sponsor" optional><Textarea value={words} onChange={(e) => setWords(e.target.value)} rows={2} /></Field>
      <Button variant={kind === "cancelled" ? "danger" : "primary"} disabled={kind === "moved" && !start} onClick={() => onSend({ kind, start, words })}>Tell the sponsor</Button>
    </div>
  );
}

/* the sponsor: does the new date work? */
function NewDate({ r, done }: { r: any; done: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const { toast } = useOverlay();
  const now = new Date(r.change.now.start), who = r.organizer?.contact?.name?.split(" ")[0] || r.organizer?.name;
  const answer = async (ok: boolean) => { setBusy(String(ok)); try { await api.answerNewDate(r.id, ok); toast(ok ? `Agreed for ${dm(now)}. ${who} is told.` : `${who} is told. ${usd(r.total)} is back in your budget.`); done(); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); } finally { setBusy(null); } };
  return (
    <NextCard title={`${r.event?.name} moved to ${dm(now)} ${now.getFullYear()}`} tone="warn">
      <p>{r.change.words ? `${who} wrote: “${r.change.words}”` : `${who} moved the event. Everything else is the same.`}</p>
      <div className="flex flex-wrap gap-3"><Button loading={busy === "true"} onClick={() => answer(true)}>Yes, {dm(now)} works</Button><Button variant="secondary" loading={busy === "false"} onClick={() => answer(false)}>It doesn’t work for us</Button></div>
    </NextCard>
  );
}
