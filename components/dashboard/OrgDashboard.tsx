"use client";
/* Organizer dashboard: how far each event's needs got, the sponsors waiting for you, sponsors for what's still
   missing, and what's next. Data: orgDashboard() in lib/views.ts. */
import Link from "next/link";
import { useState } from "react";
import { orgDashboard } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, CardHeader, CardSection, Rows, Chips, Logo, Thumb, Pill, AiTag, StateMark, TextLink, Empty, PageSkeleton, ErrorBox, DemoNote, cx } from "@/components/ui";

const STATE_WORD: Record<string, string> = { ta: "Your turn", as: "Waiting", ag: "Agreed", no: "Not sent", in: "Invited", bk: "Your turn" };

export function OrgDashboard() {
  const d = useWorkspace();
  const { data: v, error, reload } = useData(async () => (d ? orgDashboard(d) : null), [d]);
  const [tab, setTab] = useState("all");
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!v) return <PageSkeleton />;
  const x = v.$x, EV = v.$EV as any[], R = v.$R as any[], F = v.$F as any[];

  if (x.fresh) return (
    <Empty icon="calendar" title="Add your first event" action={<><Button href="/events/new">Add an event</Button><Button variant="secondary" href="/find">Look at sponsors first</Button></>}>
      Upload your proposal once. AI fills in the answers and finds the sponsors that fit. You have {x.left} free {x.left === 1 ? "request" : "requests"}.
    </Empty>
  );

  const all = EV.flatMap((e) => e.need), agreed = all.filter((n: any) => n[2] === "ag").length;
  const groups: [string, string, (r: any) => boolean][] = [
    ["all", "All", () => true], ["turn", "Your turn", (r) => r[14] === 1], ["draft", "Not sent", (r) => r[14] === 2],
    ["wait", "Waiting", (r) => r[7] === "as"], ["ag", "Agreed", (r) => r[7] === "ag"],
  ];
  const shown = R.filter(groups.find((g) => g[0] === tab)![2]);

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader size="lg" title={`${agreed} of the ${all.length} things you need are agreed`} sub={x.ttlD} action={<Button variant="secondary" size="lg" href="/events/new">Add an event</Button>} />
        {EV.map((e) => (
          <CardSection key={e.id} className="grid gap-5 md:grid-cols-[260px_1fr]">
            <Link href={e.href} className="flex items-start gap-4 hover:underline">
              <Thumb src={e.img} w={72} h={48} />
              <span><b className="block leading-6">{e.n}</b><span className="text-sm text-muted">{e.w}</span></span>
            </Link>
            <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.max(1, e.need.length)}, minmax(0, 1fr))` }}>
              {e.need.map((n: any) => (
                <div key={n[0]} className="min-w-0">
                  <span className={cx("block h-7 rounded-[8px] border", n[2] === "ag" ? "border-ink-strong bg-[#0f3d2e]" : n[2] === "ta" ? "border-brand bg-brand-tint" : n[2] === "as" ? "border-field bg-white" : "border-dashed border-field bg-white")} />
                  <b className="mt-2 block text-sm leading-5">{n[1]}</b>
                  <span className="block text-sm text-muted">{n[3]}</span>
                  {n[2] === "no" && <TextLink href={e.find} className="text-sm">Find a sponsor</TextLink>}
                </div>
              ))}
              {!e.need.length && <p className="text-sm text-muted">Add what you need to this event to see how far each thing got. <TextLink href={e.href}>Edit the event</TextLink></p>}
            </div>
          </CardSection>
        ))}
        <CardSection className="flex flex-wrap gap-x-6 gap-y-2 py-4 text-sm">
          {[["ag", "Agreed", x.keyAg], ["ta", "Still talking", x.keyTa], ["as", "Asked", x.keyAs], ["no", "Nobody yet", x.keyNo]].map(([k, t, val]) => (
            <span key={k} className="flex items-center gap-2"><StateMark k={k} />{t}<b>{val}</b></span>
          ))}
        </CardSection>
      </Card>

      <Card>
        <CardHeader title={x.waitT} sub={x.waitD} action={<Chips label="Show" value={tab} onChange={setTab} items={groups.map(([id, label, f]) => ({ id, label, count: R.filter(f).length }))} />} />
        <Rows className="border-t border-line">
          {shown.map((r) => (
            <div key={r[0]} className="grid items-center gap-4 px-6 py-4 md:grid-cols-[44px_1fr_190px_auto_96px]">
              <span className="hidden md:block"><Logo src={r[2]} size={44} /></span>
              <div className="min-w-0">
                <b className="block">{r[1]}</b>
                <span className="block text-sm text-muted">{r[4]}{r[4] ? ", " : ""}{r.ev2}</span>
                <b className="mt-1 block text-sm">{r[10]}</b>
                <span className="block text-sm text-muted">{r[11]}</span>
              </div>
              <span className="flex items-start gap-3"><span className="mt-1.5"><StateMark k={r[7] === "bk" ? "as" : r[7]} /></span><span><b className="block text-sm">{r[8]}</b><span className="text-sm text-muted">{r[9]}</span></span></span>
              <b className="md:text-right">{r[5] ? `${r[6] ? r[6] + " " : ""}$${Number(r[5]).toLocaleString("en-US")}` : "–"}</b>
              <Button href={r[13]} variant={r[14] === 1 && tab === "all" && r === shown[0] ? "primary" : "secondary"} size="md">{r[12]}</Button>
            </div>
          ))}
          {!shown.length && <p className="px-6 py-6 text-muted">Nothing here.</p>}
        </Rows>
        <CardSection className="py-4"><TextLink href="/requests">See all requests</TextLink></CardSection>
      </Card>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card tone="ai">
          <CardHeader title="For what is still missing" sub="Sponsors that give it and fit your event." action={<AiTag>Found by AI</AiTag>} />
          {F.length ? F.map((f) => (
            <CardSection key={f[0]} className="flex flex-col gap-3 border-ai-line">
              <div className="flex items-start gap-4"><Logo src={f[2]} size={44} /><span><b className="block">{f[1]}</b><b className="block text-sm">{f[4]}</b><span className="text-sm text-muted">{f[5]}</span></span></div>
              <div className="flex items-center gap-3"><Pill tone="brand">{f[3]}</Pill><Button variant="secondary" href={f[7]}>{f[6]}</Button></div>
            </CardSection>
          )) : <CardSection className="border-ai-line text-muted">Every need has a sponsor, or is being asked. <TextLink href="/find">Browse sponsors</TextLink></CardSection>}
        </Card>
        <Card>
          <CardHeader title="What’s next" />
          <Rows className="mx-6 mb-4 border-t border-line">
            {x.next.length ? x.next.map((n: any, i: number) => (
              <div key={i} className="grid grid-cols-[88px_1fr] gap-2 py-4">
                <b className="text-sm">{n.at}</b>
                <span><span className="block">{n.t}</span><span className="text-sm text-muted">{n.s}</span></span>
              </div>
            )) : <p className="py-4 text-muted">Nothing planned yet.</p>}
          </Rows>
        </Card>
      </div>
      <DemoNote show={x.demo} />
    </div>
  );
}
