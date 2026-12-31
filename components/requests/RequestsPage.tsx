"use client";
/* The request lists for both sides, in three views: all requests, offers (you're talking), agreed and reports.
   Organizer: /requests, /offers, /agreed. Sponsor: /inbox, /offers, /deals. */
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import * as api from "@/lib/api";
import { orgRequests, spInbox, logoOf, dm } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, Rows, PageHeader, SectionTitle, Empty, PageSkeleton, ErrorBox, DemoNote, Logo, AiTag, Textarea, Chips, Icon, useOverlay } from "@/components/ui";
import { RequestRow, type Row } from "./RequestRow";

type View = "all" | "offers" | "agreed";

export function RequestsPage({ view }: { view: View }) {
  const d = useWorkspace();
  const { data, error, reload } = useData(async () => (d ? (d.sponsor ? spInbox(d, view) : orgRequests(d, view)) : null), [d, view]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!d || !data) return <PageSkeleton />;
  return d.sponsor ? <SponsorLists v={data} view={view} /> : <OrganizerLists v={data} view={view} d={d} />;
}

const TITLES: Record<View, string> = { all: "Requests", offers: "Offers", agreed: "Agreed and reports" };

function List({ rows, photo }: { rows: Row[]; photo?: boolean }) {
  return <Card><Rows>{rows.map((r, i) => <RequestRow key={r[8] + i} row={r} photo={photo} />)}</Rows></Card>;
}

/* a section that starts folded, like "Not a fit 0" */
function Fold({ title, rows, photo }: { title: string; rows: Row[]; photo?: boolean }) {
  return (
    <details className="group mt-8 border-t border-line">
      <summary className="flex min-h-[72px] cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
        <h2 className="font-display text-xl font-semibold">{title}<span className="ml-1.5 text-sm font-normal text-muted">{rows.length}</span></h2>
        <Icon name="chevron-down" size={20} className="text-muted transition-transform group-open:rotate-180" />
      </summary>
      {rows.length ? <List rows={rows} photo={photo} /> : <p className="pb-4 text-muted">Nothing here.</p>}
    </details>
  );
}

function OrganizerLists({ v, view, d }: { v: any; view: View; d: any }) {
  const offers = (rows: Row[]) => rows.filter((r) => r[9]);
  if (v.empty) return (
    <>
      <PageHeader title={TITLES[view]} />
      <Empty icon="send" title="No requests yet" action={<Button href="/find">Find a sponsor</Button>}>Find a sponsor that gives what your event needs, then send them one clear request.</Empty>
    </>
  );
  return (
    <>
      <PageHeader title={TITLES[view]} action={<Button href="/find" size="lg">Find a sponsor</Button>} />
      {view === "offers" && (offers(v.move).length ? <List rows={offers(v.move)} /> : <Empty icon="swap" title="No offers right now">When a sponsor is interested, you talk here: what they give, what you give back.</Empty>)}
      {view === "agreed" && (
        <>
          <SectionTitle title="Agreed" count={v.agreed.length + v.move.filter((r: Row) => r[5] === "Report due").length} />
          {v.agreed.length + v.move.filter((r: Row) => r[5] === "Report due").length ? <List rows={[...v.move.filter((r: Row) => r[5] === "Report due"), ...v.agreed]} /> : <p className="text-muted">Nothing agreed yet.</p>}
          <SectionTitle title="Done" count={v.done.filter((r: Row) => r[5] === "Done").length} />
          {v.done.some((r: Row) => r[5] === "Done") ? <List rows={v.done.filter((r: Row) => r[5] === "Done")} /> : <p className="text-muted">Reports the sponsor confirmed show here.</p>}
        </>
      )}
      {view === "all" && (
        <>
          <SectionTitle title="Your move" count={v.move.length + (v.approval ? 1 : 0)} />
          {v.approval && <FollowUp ap={v.approval} />}
          {v.move.length > 0 && <div className={v.approval ? "mt-4" : ""}><List rows={v.move} /></div>}
          {!v.move.length && !v.approval && <p className="text-muted">Nothing needs you right now.</p>}
          <SectionTitle title="Waiting for others" count={v.wait.length} line={false} />
          {v.wait.length ? <List rows={v.wait} /> : <p className="text-muted">No requests waiting for a sponsor.</p>}
          {v.agreed.length > 0 && (<><SectionTitle title="Agreed" count={v.agreed.length} line={false} /><List rows={v.agreed} /></>)}
          <Drafts drafts={v.drafts} reload={d.reload} />
          <Fold title="Not a fit" rows={v.done.filter((r: Row) => r[5] === "Not a fit")} />
          <Fold title="Done" rows={v.done.filter((r: Row) => r[5] === "Done")} />
        </>
      )}
      <DemoNote show={v.demo} />
    </>
  );
}

/* AI wrote a follow-up for a sponsor who hasn't answered: the organizer reads it, edits it, sends it or not */
function FollowUp({ ap }: { ap: any }) {
  const r = ap.request, sp = r.sponsor?.name;
  const [text, setText] = useState(ap.text || "");
  const [done, setDone] = useState<null | "sent" | "skipped">(null);
  const [busy, setBusy] = useState(false);
  const act = async (fn: () => Promise<any>, to: "sent" | "skipped") => { setBusy(true); try { await fn(); setDone(to); } finally { setBusy(false); } };
  return (
    <Card tone="ai" className="p-6">
      <div className="flex flex-wrap items-start gap-4">
        <Logo src={logoOf(r.sponsor)} size={44} />
        <div className="min-w-[200px] flex-1">
          <b className="block">A follow-up to {sp} is ready for your OK</b>
          <span className="text-sm text-muted">{r.event?.name} · {r.status === "opened" ? "opened" : "sent"} {dm(r.updatedAt)}</span>
        </div>
        <AiTag />
      </div>
      {done ? (
        <p className="mt-4 flex items-center gap-2 font-semibold text-brand-text"><Icon name="check" />{done === "sent" ? `Sent to ${sp} by email. They also see it in the request.` : "OK, not now. RokSponsor checks again in 3 days."}</p>
      ) : (
        <>
          <Textarea aria-label={`Message to ${sp}`} className="mt-4 bg-white" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button icon="send" size="lg" loading={busy} onClick={() => act(() => api.approveFollowUp(ap.id, text), "sent")}>Send to {sp}</Button>
            <Button variant="secondary" size="lg" disabled={busy} onClick={() => act(() => api.dismissFollowUp(ap.id), "skipped")}>Not now</Button>
            <span className="text-sm text-muted">Nothing is sent until you press Send.</span>
          </div>
        </>
      )}
    </Card>
  );
}

/* requests started but not sent; deleting waits a few seconds so it can be undone */
function Drafts({ drafts, reload }: { drafts: any[]; reload?: () => void }) {
  const [gone, setGone] = useState<Record<string, boolean>>({});
  const timers = useRef<Record<string, any>>({});
  const { toast } = useOverlay();
  const key = (x: any) => x.eventId + "|" + x.listingId;
  const left = drafts.filter((x) => !gone[key(x)]);
  if (!drafts.length) return null;
  const drop = (x: any) => {
    const k = key(x);
    setGone((g) => ({ ...g, [k]: true }));
    timers.current[k] = setTimeout(() => api.deleteDraft(x.eventId, x.listingId).then(() => reload?.()).catch(() => {}), 6000);
    toast(`Draft to ${x.listing?.org?.name || "the sponsor"} deleted`, { action: { label: "Undo", run: () => { clearTimeout(timers.current[k]); setGone((g) => ({ ...g, [k]: false })); } } });
  };
  return (
    <>
      <SectionTitle title="Not sent yet" count={left.length} line={false} />
      {left.length ? (
        <Card><Rows>
          {left.map((x) => (
            <div key={key(x)} className="flex items-center gap-4 px-6 py-4">
              <Logo src={logoOf(x.listing?.org)} size={44} />
              <span className="min-w-0 flex-1"><b className="block">{x.event?.name}</b><span className="text-sm text-muted">{x.listing?.org?.name || "Sponsor"} · you stopped on {dm(x.savedAt)}</span></span>
              <Button variant="secondary" href={`/ask/${x.listingId}?event=${x.eventId}`}>Continue</Button>
              <button type="button" aria-label="Delete draft" onClick={() => drop(x)} className="grid size-10 place-items-center rounded-full text-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={20} /></button>
            </div>
          ))}
        </Rows></Card>
      ) : <p className="text-muted">No drafts.</p>}
    </>
  );
}

function SponsorLists({ v, view }: { v: any; view: View }) {
  const [sort, setSort] = useState("soon");
  const move = useMemo(() => {
    const m = [...v.move];
    return sort === "best" ? m.sort((a, b) => (b[10]?.n || 0) - (a[10]?.n || 0)) : m.sort((a, b) => b[3] - a[3]);
  }, [v.move, sort]);
  const header = <PageHeader title={TITLES[view]} sub={view === "all" ? "AI scores each request against what you want, and shows why. You decide." : undefined} action={<Button href="/my-listing" variant="secondary" size="lg">Edit my listing</Button>} />;
  if (v.empty) return <>{header}<Empty title="No requests yet" action={<Button href="/find-events">Find events</Button>}>When organizers ask you, their requests show here with a score and the reasons.</Empty></>;
  const offers = [...v.move, ...v.wait].filter((r: Row) => r[9]);
  return (
    <>
      {header}
      {view === "all" && (
        <>
          <SectionTitle title="Your move" count={move.length} line={false} action={<Chips label="Sort" value={sort} onChange={setSort} items={[{ id: "soon", label: "Answer soonest" }, { id: "best", label: "Best score" }]} />} />
          {move.length ? <List rows={move} photo /> : <p className="text-muted">Nothing needs you right now.</p>}
          <SectionTitle title="Waiting for them" count={v.wait.length} />
          {v.wait.length > 0 && <List rows={v.wait} photo />}
          {v.agreed.length > 0 && (<><SectionTitle title="Agreed" count={v.agreed.length} line={false} /><List rows={v.agreed} photo /></>)}
          <Fold title="Not a fit" rows={v.closed.filter((r: Row) => r[5] === "Not a fit")} photo />
          <Fold title="Done" rows={v.closed.filter((r: Row) => r[5] === "Done")} photo />
        </>
      )}
      {view === "offers" && (offers.length ? <List rows={offers} photo /> : <Empty icon="swap" title="No offers right now">When you tell an organizer you’re interested, you agree the details here.</Empty>)}
      {view === "agreed" && (
        <>
          <SectionTitle title="Agreed" count={v.agreed.length} />
          {v.agreed.length ? <List rows={v.agreed} photo /> : <p className="text-muted">Nothing agreed yet.</p>}
          <SectionTitle title="Done" count={v.closed.filter((r: Row) => r[5] === "Done").length} />
          {v.closed.some((r: Row) => r[5] === "Done") ? <List rows={v.closed.filter((r: Row) => r[5] === "Done")} photo /> : <p className="text-muted">Reports you confirm show here.</p>}
        </>
      )}
      <DemoNote show={v.demo} />
    </>
  );
}

