"use client";
/* One event (/event/[id]): against your listing rule by rule, what they need and offer (yours starred), their past
   events, the organizer, and Invite (free, can be taken back). Visitors see it with sign-up in place of Invite. */
import { useState } from "react";
import * as api from "@/lib/api";
import { evaluate } from "@/lib/fit";
import { logoOf, picOf, range, days } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Wrap } from "@/components/layout/VisitorShell";
import { useSignIn } from "@/components/auth/SignIn";
import { Button, Thumb, Pill, Icon, Initials, ErrorBox, PageSkeleton, Empty, DemoNote, useOverlay } from "@/components/ui";
import { DetailSection, Fact, BackLink, Check, ActionBar } from "@/components/ui/Detail";

const hit = (re: string, t: string) => { try { return !!re && new RegExp(re, "i").test(t); } catch { return false; } };
const Star = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="#b07a00" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>;

function Starred({ items }: { items: { t: string; star: boolean }[] }) {
  return (
    <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
      {items.map((x, i) => <p key={i} className="flex items-center gap-3">{x.star ? <Star /> : <span className="mx-1.5 size-1.5 rounded-full bg-field" />}<span className={x.star ? "font-semibold" : ""}>{x.t}</span></p>)}
    </div>
  );
}

export function EventDetail({ id, visitor }: { id: string; visitor?: boolean }) {
  const d = useWorkspace();
  const signIn = useSignIn();
  const { toast } = useOverlay();
  const { data, error, reload } = useData(async () => {
    const [ev, listing, invites] = await Promise.all([api.getEvent(id), visitor ? null : api.getMyListing().catch(() => null), visitor ? [] : api.listMyInvites().catch(() => [])]);
    return { ev, listing, invites };
  }, [id, visitor]);
  const [invited, setInvited] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  if (error) return <Wrap className="py-8"><ErrorBox error={error} onRetry={reload} /></Wrap>;
  if (!data) return <PageSkeleton />;
  const { ev, listing } = data;
  if (!ev) return <Empty title="This event isn't listed any more" action={<Button href="/find-events">All events</Button>} />;

  const fit = listing ? evaluate(ev, listing) : null, O = ev.org || {}, C = O.contact || {};
  const me = listing?.org?.short || d?.org?.name || "you";
  const isInvited = invited ?? data.invites.some((i: any) => i.eventId === ev.id);
  const asked = d?.requests?.find((r: any) => r.eventId === ev.id && r.status !== "withdrawn");
  const gives = (listing?.gives || []).map((g: any) => g.match).filter(Boolean).join("|"), wants = (listing?.wants || []).map((w: any) => w.match).filter(Boolean).join("|");
  const needs = (ev.needs || []).map((n: any) => ({ t: n.label, star: hit(gives, n.label) })).sort((a: any, b: any) => +b.star - +a.star);
  const offers = (ev.offers || []).map((o: any) => { const t = typeof o === "string" ? o : o.label; return { t, star: hit(wants, t) }; }).sort((a: any, b: any) => +b.star - +a.star);
  const tg = String(C.telegram || ev.telegram || "").replace(/^@/, ""), n = days(ev.start);
  const pic = picOf(ev) || logoOf(O);

  const invite = async () => {
    if (visitor) return signIn({ role: "sponsor", back: `/event/${ev.id}` });
    setBusy(true);
    try {
      if (isInvited) { await api.uninviteOrganizer(ev.id); setInvited(false); toast("Invitation taken back."); }
      else { await api.inviteOrganizer(ev.id); setInvited(true); toast(`${O.name || "The organizer"} is invited. If they ask you, it shows in Requests.`); }
    } catch (x: any) { toast(x.userMessage || x.message, { tone: "error" }); }
    finally { setBusy(false); }
  };

  const body = (
    <>
      <BackLink href="/find-events">All events</BackLink>
      <div className="grid gap-10 md:grid-cols-2">
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="font-display text-[48px] font-semibold leading-[54px] tracking-[-0.02em]">{ev.name}</h1>
            <p className="mt-1 text-muted">by {O.name || "the organizer"} · {O.confirmed || 0} confirmed sponsorships</p>
          </div>
          {!visitor && <p className="flex flex-wrap items-center gap-3">{fit && <Pill tone="outline" className="border-brand text-brand-text">{fit.band} fit</Pill>}<span className="text-muted">{fit ? `Meets ${fit.meets} of your ${fit.total} rules · ${asked ? "asked you" : isInvited ? "you invited them" : "not asked you yet"}` : "Publish your listing to see the fit"}</span></p>}
          {ev.description && <p className="text-ink-soft">{ev.description}</p>}
          <div className="flex flex-col gap-2">
            <Fact icon="calendar">{range(ev)} <span className="text-muted">· {n >= 0 ? `${n} days away` : "done"}</span></Fact>
            {(ev.venue || ev.city) && <Fact icon="pin">{[ev.venue, ev.city].filter(Boolean).join(", ")}</Fact>}
            {ev.guests && <Fact icon="users">{[`${Number(ev.guests).toLocaleString("en-US")} ${(ev.audience || "guests").toLowerCase()}`, ev.age ? `mostly ${ev.age}` : ""].filter(Boolean).join(", ")}{ev.lastTime ? <span className="text-muted"> · {ev.lastTime} last time</span> : null}</Fact>}
          </div>
          <p className="text-sm text-muted">Inviting is free. If they ask, their proposal gets a score like any other request.</p>
        </div>
        <div className="aspect-[3/2] overflow-hidden rounded-panel bg-soft">{pic && <img src={pic} alt="" className="size-full object-cover" />}</div>
      </div>

      <ActionBar>
        <Thumb src={pic} w={72} h={48} />
        <span className="min-w-0 flex-1"><b className="block">{ev.name}</b><span className="text-sm text-muted">{[ev.guests ? `${Number(ev.guests).toLocaleString("en-US")} guests` : "", needs.length ? `needs ${needs.map((x: any) => x.t.toLowerCase()).slice(0, 2).join(" and ")}` : ""].filter(Boolean).join(" · ")}</span></span>
        {asked ? <Button size="lg" href={`/inbox/${asked.id}`}>See their request</Button>
          : <Button size="lg" variant={isInvited ? "secondary" : "primary"} loading={busy} onClick={invite} icon={isInvited ? "undo" : undefined}>{visitor ? "Sign up to invite them" : isInvited ? "Take back the invitation" : `Invite them to ask ${me}`}</Button>}
      </ActionBar>

      {fit && (
        <DetailSection title="Against your listing" aside={<Pill tone="outline" className="border-brand text-brand-text">Meets {fit.meets} of {fit.total}</Pill>}>
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
            {fit.rows.filter((x: any) => x.req?.type === "rule").map((x: any, i: number) => (
              <Check key={i} ok={x.ok}>{x.req.label} <span className="text-muted">· {x.ok ? "" : "not met: "}{String(x.evidence || "").replace(/^“|”$/g, "")}</span></Check>
            ))}
          </div>
          <p className="mt-5 flex items-start gap-3 rounded-card border border-ai-line bg-ai-wash p-4"><Icon name="sparkle" className="mt-0.5 text-ai" /><span><b>Why it fits {me}:</b> {(fit.needMatch ? "they need what you give." : "check what they need against what you give.") + (fit.misses.length ? ` It misses ${fit.misses.length} of your rules, so a smaller package may suit.` : "")}</span></p>
        </DetailSection>
      )}
      {needs.length > 0 && <DetailSection title="What they need" aside={!visitor && needs.some((x: any) => x.star) ? <span className="flex items-center gap-2 text-sm text-muted"><Star />You give this</span> : null}><Starred items={needs} /></DetailSection>}
      {offers.length > 0 && <DetailSection title="What sponsors get" aside={!visitor && offers.some((x: any) => x.star) ? <span className="flex items-center gap-2 text-sm text-muted"><Star />You want this back</span> : null}><Starred items={offers} /></DetailSection>}
      {(ev.pastEvents || []).length > 0 && (
        <DetailSection title="Their past events">
          <div className="flex flex-col gap-4">{ev.pastEvents.map((p: any, i: number) => (
            <div key={i} className="flex items-center gap-4"><Thumb src={picOf(p) || pic} w={72} h={48} /><span><b className="block">{p.name}</b><span className="text-sm text-muted">{[p.guests ? `${p.guests} guests` : "", p.sponsors ? `${p.sponsors} sponsors` : ""].filter(Boolean).join(" · ")}</span></span></div>
          ))}</div>
        </DetailSection>
      )}
      <DetailSection title="Organizer">
        <div className="flex max-w-xl flex-col gap-3">
          <div className="flex items-center gap-3"><Initials name={O.name} size={48} /><span><b className="block">{O.name}</b><span className="text-sm text-muted">{O.confirmed || 0} confirmed sponsorships</span></span></div>
          {visitor ? <p className="text-muted">Their Telegram and email show once you have a free account.</p> : (
            <>
              <Button variant="telegram" size="lg" icon="telegram" href={tg ? "https://t.me/" + tg : "#"}>{tg ? `Message @${tg}` : "Telegram after they ask"}</Button>
              <Button variant="secondary" size="lg" icon="mail" href={C.email ? "mailto:" + C.email : "#"}>{C.email || "Email after they ask"}</Button>
              <p className="text-sm text-muted">Talk first if you like, or invite them to send you a request.</p>
            </>
          )}
        </div>
      </DetailSection>
      <DemoNote show={ev.demo} />
    </>
  );
  return visitor ? <Wrap className="py-8">{body}</Wrap> : body;
}
