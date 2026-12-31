"use client";
/* /invite/[id]: a sponsor saw your event in Find events and invited you to ask them. What they give and how your
   event fits their rules; asking is free, or say "Not this time". */
import { useState } from "react";
import { useRouter } from "next/navigation";
import * as api from "@/lib/api";
import { evaluate } from "@/lib/fit";
import { ago, logoOf, usd } from "@/lib/views";
import { useData } from "@/lib/session";
import { Button, Card, Logo, Pill, Empty, PageSkeleton, ErrorBox, useOverlay } from "@/components/ui";
import { BackLink, Check } from "@/components/ui/Detail";

export function Invite({ id }: { id: string }) {
  const router = useRouter();
  const { toast } = useOverlay();
  const [no, setNo] = useState<boolean | null>(null);
  const { data, error, reload } = useData(async () => {
    const inv = (await api.listMyInvites({ all: true }).catch(() => [])).find((i: any) => i.id === id);
    if (!inv) return { inv: null };
    const [ev, listings] = await Promise.all([api.getEvent(inv.eventId), api.listPublishedListings()]);
    return { inv, ev, l: listings.find((x: any) => x.orgId === inv.sponsorOrgId) };
  }, [id]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <PageSkeleton />;
  const { inv, ev, l } = data as any;
  if (!inv || !ev || !l) return <Empty title="That invitation isn't there any more" action={<Button href="/requests">Requests</Button>} />;
  const who = l.org?.name || "This sponsor", cap = l.requirements.find((r: any) => r.rule?.kind === "maxTotal")?.rule.value;
  const f = evaluate(ev, l), declined = no ?? !!inv.declinedAt;
  const answer = async (n: boolean) => { try { await api.answerInvite(inv.id, n); setNo(n); if (n) toast(`${who} is told: not this time.`); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); } };
  const wants = (l.wants || []).filter((w: any) => w.starred).map((w: any) => w.label);

  return (
    <>
      <BackLink href="/requests">Requests</BackLink>
      <Card className="p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-4">
          <Logo src={logoOf(l.org)} size={64} />
          <div className="flex-1"><h1 className="font-display text-[30px] font-semibold leading-9">{who} invited you to ask</h1><p className="text-muted">For {ev.name} · {ago(inv.at).toLowerCase()}</p></div>
          <Pill tone="brand">{f.band} fit</Pill>
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div><h2 className="font-semibold">What they give</h2><p className="mt-1">{(l.gives || []).map((g: any) => g.label).slice(0, 3).join(", ")}{cap ? `, up to ${usd(cap)} an event` : ""}</p>
            {wants.length > 0 && <><h2 className="mt-4 font-semibold">What they want most</h2><p className="mt-1">{wants.join(", ")}</p></>}</div>
          <div><h2 className="font-semibold">Your event against their rules</h2><div className="mt-2 flex flex-col gap-2">{f.rows.filter((r: any) => r.ok !== null).map((r: any, i: number) => <Check key={i} ok={!!r.ok}>{r.req.label}</Check>)}</div></div>
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-line pt-6">
          {declined ? <p className="flex-1 text-muted">You said not this time. <button type="button" onClick={() => answer(false)} className="font-semibold text-brand underline">Undo</button></p> : (
            <>
              <span className="flex-1 text-sm text-muted">Asking them is free: they invited you.</span>
              <Button variant="secondary" size="lg" onClick={() => answer(true)}>Not this time</Button>
              <Button size="lg" onClick={() => router.push(`/ask/${l.id}?event=${ev.id}`)}>Ask {who.split(" ")[0]}, free</Button>
            </>
          )}
        </div>
      </Card>
    </>
  );
}
