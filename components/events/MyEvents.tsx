"use client";
/* Organizer: My events. Each event once; every request reuses it. Shown in Find events or private, edit, delete. */
import Link from "next/link";
import { useState } from "react";
import * as api from "@/lib/api";
import { orgEvents } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, Rows, Thumb, Pill, PageHeader, SectionTitle, Empty, PageSkeleton, ErrorBox, DemoNote, useOverlay } from "@/components/ui";

export function MyEvents() {
  const d = useWorkspace();
  const { data: v, error, reload } = useData(async () => (d ? orgEvents(d) : null), [d]);
  const { confirm, toast, open } = useOverlay();
  const [listed, setListed] = useState<Record<string, boolean>>({});
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!v) return <PageSkeleton />;

  const toggle = (e: any) => {
    const on = !(listed[e.id] ?? e.listed);
    setListed((l) => ({ ...l, [e.id]: on }));
    v.$list(e.id, on);
    toast(on ? `${e.n} is shown in Find events.` : `${e.n} is private now.`);
  };
  const del = async (e: any) => {
    const n = d.requests.filter((r: any) => r.eventId === e.id).length;
    if (!(await confirm({ title: `Delete ${e.n}?`, body: `This can't be undone.${n ? " Sponsors who already have a finished request keep their copy of it." : ""}`, ok: "Delete event", danger: true }))) return;
    try { await api.deleteEvent(e.id); toast(`${e.n} is deleted.`); d.reload?.(); }
    catch (x: any) {
      open((close) => (
        <>
          <p className="text-muted">{x.userMessage || x.message || "Something went wrong. Try again."}</p>
          <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" href="/requests" onClick={() => close()}>See my requests</Button><Button variant="dark" onClick={() => close()}>OK</Button></div>
        </>
      ), { title: "This event can't be deleted yet" });
    }
  };

  return (
    <>
      <PageHeader title="My events" sub="Pick an event to find sponsors for it. Add each event once; every request reuses it." action={<Button href="/events/new" size="lg" icon="plus">Add event</Button>} />
      {v.$EV.length ? (
        <Card><Rows>
          {v.$EV.map((e: any) => {
            const on = listed[e.id] ?? e.listed;
            return (
              <div key={e.id} className="flex flex-wrap items-center gap-5 px-6 py-6">
                <Link href={e.edit}><Thumb src={e.img} w={112} h={72} /></Link>
                <div className="min-w-0 flex-1">
                  <Link href={e.edit} className="font-semibold hover:underline">{e.n}</Link>
                  <p className="mt-1 text-sm text-muted">{e.facts}</p>
                  <p className="text-sm font-semibold text-brand-text">{e.over ? "The event is over" : e.state}</p>
                  <p className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                    <span className="text-muted">{on ? "Shown in Find events" : "Private: only you see it"}</span>
                    <button type="button" onClick={() => toggle(e)} className="font-semibold text-brand underline underline-offset-[3px]">{on ? "Make it private" : "Show it in Find events"}</button>
                    <button type="button" onClick={() => del(e)} className="font-semibold text-danger underline underline-offset-[3px]">Delete</button>
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button variant="secondary" size="lg" href={e.edit}>Edit</Button>
                  {!e.over && <Button size="lg" href={e.find}>Find a sponsor</Button>}
                </div>
              </div>
            );
          })}
        </Rows></Card>
      ) : (
        <Empty icon="calendar" title="No events yet" action={<Button href="/events/new">Add an event</Button>}>Upload your proposal. AI reads it and fills in the answers sponsors ask for. You check them.</Empty>
      )}
      {v.$past.length > 0 && (
        <>
          <SectionTitle title="Past sponsorships" line={false} />
          <Card><Rows>
            {v.$past.map((p: any, i: number) => (
              <div key={i} className="flex items-center gap-4 px-6 py-4">
                <Thumb src={p.img} w={72} h={48} />
                <span className="min-w-0 flex-1"><b className="block">{p.n}</b><span className="text-sm text-muted">{p.d}</span></span>
                <Pill tone="ok">Done</Pill>
              </div>
            ))}
          </Rows></Card>
        </>
      )}
      <DemoNote show={v.$demo} />
    </>
  );
}
