"use client";
/* /ask/[listingId]/review?event=… : your words (AI drafts them), how to reach you, the email the sponsor gets, a last
   check, and Send. With no requests left (and no invitation) Send goes to Credits first. */
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as api from "@/lib/api";
import * as ai from "@/lib/ai";
import { evaluate } from "@/lib/fit";
import { logoOf, picOf, longDate, usd, dm } from "@/lib/views";
import { useData, useSession } from "@/lib/session";
import { Button, Card, CardHeader, CardSection, Logo, Thumb, Input, Textarea, Field, Icon, AiTag, PageSkeleton, ErrorBox, useOverlay } from "@/components/ui";
import { BackLink } from "@/components/ui/Detail";

const list = (a: string[]) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);

export function AskReview({ listingId }: { listingId: string }) {
  const q = useSearchParams(), eventId = q.get("event");
  const router = useRouter();
  const { session } = useSession();
  const { toast } = useOverlay();
  const { data, error, reload } = useData(async () => {
    const [listing, ev, draft, wallet, invites] = await Promise.all([api.getListing(listingId), api.getEvent(eventId), api.getRequestDraft(eventId, listingId), api.getWallet(), api.listMyInvites().catch(() => [])]);
    let note = draft?.note ?? "";
    if (!draft?.note && draft?.tiers?.length) {
      const main = draft.tiers.find((t: any) => t.main) || draft.tiers[0];
      try { const { data } = await ai.draftNote({ eventId, listingId, items: main.items, returns: main.returns }); note = data?.text || data?.note || ""; } catch { /* write your own */ }
    }
    return { listing, ev, draft, wallet, invites, note };
  }, [listingId, eventId]);
  const [note, setNote] = useState<string | null>(null);
  const [tg, setTg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <PageSkeleton />;
  const { listing, ev, draft, wallet, invites } = data;
  if (!listing || !ev || !draft?.tiers?.length) { router.replace(`/ask/${listingId}?event=${eventId}`); return null; }

  const sp = listing.org.short || listing.org.name, main = draft.tiers.find((t: any) => t.main) || draft.tiers[0];
  const total = main.items.reduce((t: number, i: any) => t + (+i.value || 0), 0), fit = evaluate(ev, listing, { ...draft, items: main.items, returns: main.returns });
  const cap = listing.requirements.find((r: any) => r.rule?.kind === "maxTotal")?.rule.value;
  const free = invites.some((i: any) => i.eventId === ev.id && i.sponsorOrgId === listing.orgId), left = Math.floor((wallet?.fc || 0) / (wallet?.perRequest || 10));
  const words = note ?? data.note, tgv = tg ?? String(draft.telegram || session?.user?.telegram?.username || "").replace(/^@/, "");
  const what = list(main.items.map((i: any) => i.label));
  const back = Date.now() + 14 * 864e5;

  const send = async () => {
    setBusy(true);
    const save = { ...draft, note: words, telegram: tgv ? "@" + tgv : draft.telegram };
    try {
      await api.saveRequestDraft(ev.id, listing.id, save);
      if (!free && left < 1) { router.push(`/credits?for=${listing.id}&event=${ev.id}`); return; }
      const r = await api.sendRequest(ev.id, listing.id);
      toast(`Sent to ${listing.org.name}. You'll be told when they open it.`);
      router.push(`/requests/${r.id}`);
    } catch (x: any) { toast(x.userMessage || x.message || "That didn't send. Try again.", { tone: "error" }); setBusy(false); }
  };

  return (
    <>
      <BackLink href={`/ask/${listing.id}?event=${ev.id}`}>Back to what you ask</BackLink>
      <header className="mb-6 flex items-center gap-4">
        <Logo src={logoOf(listing.org)} size={56} />
        <div><h1 className="font-display text-[30px] font-semibold leading-9">Request to {listing.org.name}</h1><p className="text-muted">{sp}’s listing closes in {listing.closes} days.</p></div>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Card>
            <CardHeader title={`Write a few words to ${sp}`} sub={`Say why you ask ${sp}. ${sp} then reads one line about your event.`} action={!draft.note && data.note ? <AiTag /> : null} />
            <div className="px-6 pb-6"><Textarea aria-label={`Your words to ${sp}`} rows={5} value={words} onChange={(e) => setNote(e.target.value)} /></div>
          </Card>
          <Card>
            <CardHeader title="How they reach you" sub="They see this once they open the request." />
            <div className="grid gap-4 px-6 pb-6 sm:grid-cols-2">
              <Field label="Your Telegram" optional><div className="relative"><span className="absolute left-3.5 top-2.5 text-muted">@</span><Input className="pl-8" value={tgv} onChange={(e) => setTg(e.target.value.replace(/^@/, ""))} /></div></Field>
              <Field label="Email"><Input value={session?.user?.email || ""} disabled /></Field>
            </div>
          </Card>
          <Card>
            <CardHeader title={`The email ${sp} gets`} />
            <CardSection className="bg-soft">
              <p className="text-sm text-muted">From <b className="text-ink">{session?.user?.name || session?.org?.name} via RokSponsor</b></p>
              <p className="mt-1 font-semibold">{ev.name} asks for {what}</p>
              <div className="mt-4 rounded-card border border-line bg-white p-5">
                <div className="flex items-center gap-4"><Thumb src={picOf(ev) || logoOf(session?.org)} w={96} h={64} /><span><b className="block">{ev.name}</b><span className="text-sm text-muted">{[longDate(ev), [ev.venue, ev.city].filter(Boolean).join(", "), ev.guests ? `${Number(ev.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(" · ")}</span></span></div>
                {words && <p className="mt-4 whitespace-pre-line">{words}</p>}
                <ul className="mt-4 divide-y divide-line-soft border-y border-line-soft">{main.items.map((i: any, n: number) => <li key={n} className="flex justify-between py-2"><span>{i.label}</span><b>{i.value ? usd(i.value) : ""}</b></li>)}<li className="flex justify-between py-2 font-semibold"><span>In total</span><span>{usd(total)}</span></li></ul>
                {main.returns.length > 0 && <p className="mt-3 text-sm">{sp} gets: {main.returns.map((r: any) => (r.qty > 1 ? `${r.qty} × ${r.label}` : r.label)).join(", ")}</p>}
                <p className="mt-4 text-sm text-muted">Answer by {dm(back)}.</p>
              </div>
            </CardSection>
          </Card>
        </div>
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <Card className="p-6">
            <h2 className="font-display text-xl font-semibold">Before you send</h2>
            <ul className="mt-4 flex flex-col gap-2 text-sm">
              <li className="flex gap-2"><Icon name={fit.misses?.length ? "alert" : "check"} size={16} className={fit.misses?.length ? "text-warn" : "text-brand"} />{fit.misses?.length ? `Meets ${fit.meets} of their ${fit.total} rules` : `Meets all ${fit.total} of their rules`}</li>
              <li className="flex gap-2"><Icon name={!cap || total <= cap ? "check" : "alert"} size={16} className={!cap || total <= cap ? "text-brand" : "text-warn"} />{!cap || total <= cap ? "Within their limits" : `Over their ${usd(cap)} limit`}</li>
              <li className="flex gap-2"><Icon name="clock" size={16} className="text-muted" />They usually answer in {listing.org.replyDays || 4} days.</li>
              <li className="flex gap-2"><Icon name="undo" size={16} className="text-muted" />Not opened by {dm(back)}? You get your request back.</li>
            </ul>
            <p className="mt-5 text-sm text-muted">{free ? `${sp} invited you, so this one is free.` : left > 0 ? `This uses 1 of your ${left} ${left === 1 ? "request" : "requests"} left.` : "You have no requests left. Buy one, then it sends."}</p>
            <Button size="lg" className="mt-4 w-full" icon="send" loading={busy} onClick={send}>{free || left > 0 ? `Send to ${sp}` : "Buy 1 request, then send"}</Button>
          </Card>
        </aside>
      </div>
    </>
  );
}
