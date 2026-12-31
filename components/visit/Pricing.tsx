"use client";
/* Pricing (/pricing, /pricing/organizers, /pricing/sponsors). Organizers pay per request; sponsors pay by month. */
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PRICING } from "@/lib/config";
import { useSession } from "@/lib/session";
import { useSignIn } from "@/components/auth/SignIn";
import { Wrap } from "@/components/layout/VisitorShell";
import { Button, Card, Icon, Pill, cx } from "@/components/ui";
import { Faq } from "./Faq";

const PACKS: [number, number, string][] = [[5, 5, "The smallest pack."], [12, 10, "2 more than two packs of 5, for the same $10."], [26, 20, "2 more than two packs of 12, for the same $20."], [50, 35, "The lowest price for each request."]];
const LIMITS: Record<string, [string, string][]> = {
  explorer: [["AI scores to try", "5"], ["Live listing", "1"], ["People", "1"]], starter: [["AI scores a month", "30"], ["Live listings", "3"], ["People", "2"]],
  professional: [["AI scores a month", "100"], ["Live listings", "10"], ["People", "5"]], enterprise: [["AI scores a month", "250"], ["Listings", "Any"], ["People", "20"]],
};

export function Pricing({ side: side0 = "org" }: { side?: "org" | "sponsor" }) {
  const [side, setSide] = useState(side0);
  const { session } = useSession();
  const signIn = useSignIn();
  const router = useRouter();
  const [n, setN] = useState(1);
  const go = (role: string, href: string) => (session ? router.push(href) : signIn({ role, back: href }));
  const org = side === "org";
  return (
    <Wrap className="py-10">
      <div className="text-center">
        <h1 className="font-display text-[44px] font-semibold leading-[52px] tracking-[-0.02em] sm:text-[56px] sm:leading-[62px]">Free to start, on both sides</h1>
        <p className="mx-auto mt-3 max-w-md text-muted">Organizers pay for each request. Sponsors pay by month. No commission on deals at launch.</p>
        <div role="tablist" className="mt-6 inline-flex rounded-full border border-line bg-white p-1">
          {([["org", "I organize events"], ["sponsor", "I sponsor events"]] as const).map(([id, t]) => (
            <button key={id} role="tab" type="button" aria-selected={side === id} onClick={() => setSide(id)} className={cx("min-h-11 rounded-full px-5 text-sm font-semibold", side === id ? "bg-brand text-white" : "text-muted hover:text-ink")}>{t}</button>
          ))}
        </div>
      </div>

      {org ? (
        <>
          <div className="mx-auto mt-8 max-w-md text-center"><h2 className="font-display text-xl font-semibold">Pay once, for as many requests as you need</h2><p className="mt-1 text-muted">One request costs 10 credits and asks one sponsor for one event. Not opened in 14 days? You get it back.</p></div>
          <div className="mt-8 grid gap-4 lg:grid-cols-[260px_1fr]">
            <div className="flex flex-col gap-5 rounded-panel bg-brand p-6 text-white shadow-pop">
              <span className="self-start rounded-full bg-white px-3 py-1 text-sm font-semibold text-brand-text">Everyone starts here</span>
              <p className="flex items-end gap-2"><b className="font-display text-6xl leading-none">3</b><span><b className="block">requests</b><span className="text-sm opacity-80">30 credits</span></span></p>
              <p><b className="font-display text-3xl">$0</b> <span className="text-sm">with your account</span></p>
              <Button variant="secondary" className="border-white text-brand-text" onClick={() => go("organizer", "/find")}>Start free</Button>
              <p className="text-sm opacity-90">Use them for any event. They don’t run out.</p>
            </div>
            <Card className="grid sm:grid-cols-2 xl:grid-cols-4">
              {PACKS.map(([k, p, note], i) => (
                <div key={k} className={cx("flex flex-col gap-4 p-6", i && "border-t border-line sm:border-l sm:border-t-0")}>
                  {k === 12 ? <Pill tone="outline" className="self-start border-brand text-brand-text">Recommended</Pill> : <span className="h-7" />}
                  <p className="flex items-end gap-2"><b className="font-display text-6xl leading-none">{k}</b><span><b className="block">requests</b><span className="text-sm text-muted">{k * 10} credits</span></span></p>
                  <p><b className="font-display text-3xl">${p}</b> <span className="text-sm text-muted">${(p / k).toFixed(2)} each</span></p>
                  <Button variant="secondary" onClick={() => go("organizer", "/credits")}>Get {k} requests</Button>
                  <p className="text-sm text-muted">{note}</p>
                </div>
              ))}
            </Card>
          </div>
          <Card className="mt-4 flex flex-wrap items-center gap-6 p-6">
            <div className="flex-1"><b className="font-display text-xl">Another number</b><p className="text-sm text-muted">In a pack of 5, each one costs $1.</p></div>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="One less" onClick={() => setN(Math.max(1, n - 1))} className="grid size-11 place-items-center rounded-control border border-line-strong">−</button>
              <span className="grid h-14 w-16 place-items-center rounded-control border border-ink text-2xl font-semibold">{n}</span>
              <button type="button" aria-label="One more" onClick={() => setN(n + 1)} className="grid size-11 place-items-center rounded-control border border-line-strong">+</button>
            </div>
            <Button variant="secondary" onClick={() => go("organizer", "/credits")}>Get {n} {n === 1 ? "request" : "requests"}</Button>
          </Card>
          <p className="mt-10 text-center">Not ready yet? <Link href="/find" className="font-semibold text-brand underline">Look at sponsors</Link> without an account.</p>
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="font-display text-xl font-semibold">Always free</h2>
              <ul className="mt-4 flex flex-col gap-3">{["See every sponsor, what they give and their rules", "Check if your event fits", "Basic AI preparation of your event", "Your first 3 requests", "Changes and negotiation after you ask"].map((t) => <li key={t} className="flex gap-3"><Icon name="check" className="text-brand" />{t}</li>)}</ul>
              <div className="mt-6 flex flex-wrap gap-3"><Button href="/find">Find sponsors</Button><Button variant="secondary" onClick={() => go("organizer", "/find")}>Create an account</Button></div>
            </Card>
            <Card className="p-6"><h2 className="mb-3 font-display text-xl font-semibold">Questions</h2><Faq items={[
              ["What is one request?", "One sponsor asked for one event. It uses 10 credits. Changing it or agreeing on the details doesn’t cost more."],
              ["What if a sponsor doesn’t open it?", "After 14 days the request doesn’t count, and you can use it again."],
              ["Does paying help me get a yes?", "No. You pay to send the request. Each sponsor decides."],
              ["Do you take part of the sponsorship?", "No. There is no commission on deals at launch."]]} /></Card>
          </div>
        </>
      ) : (
        <>
          <div className="mx-auto mt-8 max-w-lg text-center"><h2 className="font-display text-xl font-semibold">Pay by month, for the size of your team</h2><p className="mt-1 text-muted">Getting and answering requests is in every plan. A bigger plan has more listings, more people and more requests scored by AI.</p></div>
          <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {PRICING.plans.map((p: any) => (
              <Card key={p.id} className={cx("flex flex-col gap-4 p-6", p.recommended && "border-brand ring-2 ring-brand/15")}>
                <div className="flex items-center justify-between"><b className="font-display text-xl">{p.name}</b>{p.recommended && <Pill tone="brand">Recommended</Pill>}</div>
                <p className="text-sm text-muted">{p.who}</p>
                <p><b className="font-display text-4xl">${p.price}{p.from ? "+" : ""}</b> <span className="text-sm text-muted">{p.price ? "a month" : "free, no end date"}</span></p>
                <Button variant={p.recommended ? "primary" : "secondary"} onClick={() => go("sponsor", "/plan")}>{p.price ? `Choose ${p.name}` : "Start free"}</Button>
                <dl className="flex flex-col gap-1.5 border-t border-line pt-4 text-sm">{(LIMITS[p.id] || []).map(([t, v]) => <div key={t} className="flex justify-between"><dt className="text-muted">{t}</dt><dd className="font-semibold">{v}</dd></div>)}</dl>
                <ul className="flex flex-col gap-1.5 text-sm">{p.features.map((f: string) => <li key={f} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 text-brand" />{f}</li>)}</ul>
              </Card>
            ))}
          </div>
          <p className="mt-10 text-center">Not ready yet? <Link href="/find-events" className="font-semibold text-brand underline">Look at events</Link> without an account.</p>
          <Card className="mx-auto mt-6 max-w-3xl p-6"><h2 className="mb-3 font-display text-xl font-semibold">Questions</h2><Faq items={[
            ["What does AI do with a request?", "It reads the proposal, checks it against your rules and goals, gives a score and shows the words it used. Your team decides."],
            ["What is a listing?", "The page organizers read before they ask: what you give, what you want back and your rules."],
            ["Do organizers pay to ask us?", "Their first 3 requests are free. After that each one costs $1.00 or less."],
            ["Do you take part of the deal?", "No. There is no commission on deals at launch."]]} /></Card>
        </>
      )}
      <p className="mt-10 text-center text-sm text-muted">These prices are proposed. They can change before RokSponsor opens.</p>
    </Wrap>
  );
}
