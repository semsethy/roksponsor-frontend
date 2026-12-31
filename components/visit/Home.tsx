"use client";
/* The home page for visitors: the promise, real sponsors and events to look at, how one event goes from start to
   finish, how scoring works, what each side gets, questions, and where to start. */
import Link from "next/link";
import { useState } from "react";
import * as api from "@/lib/api";
import { CATEGORY_FILTERS } from "@/lib/config";
import { logoOf, picOf, range } from "@/lib/views";
import { useData } from "@/lib/session";
import { Wrap } from "@/components/layout/VisitorShell";
import { useSignIn } from "@/components/auth/SignIn";
import { Button, Icon, Chips, Logo, cx } from "@/components/ui";
import { whatLine } from "@/lib/views";
import { Faq } from "./Faq";

const Accent = ({ children }: { children: React.ReactNode }) => <span className="text-brand">{children}</span>;

export function Home() {
  const signIn = useSignIn();
  const { data } = useData(async () => { const [listings, events] = await Promise.all([api.listPublishedListings().catch(() => []), api.listOpenEvents().catch(() => [])]); return { listings, events }; }, []);
  const [cat, setCat] = useState("all");
  const listings = (data?.listings || []).filter((l: any) => cat === "all" || (l.gives || []).some((g: any) => g.category === cat)).slice(0, 6);
  const events = (data?.events || []).slice(0, 4);
  const orbit = (data?.listings || []).slice(0, 6);

  return (
    <>
      {/* hero */}
      <Wrap className="grid items-center gap-10 py-12 lg:grid-cols-2 lg:py-20">
        <div>
          <h1 className="font-display text-[44px] font-semibold leading-[50px] tracking-[-0.02em] sm:text-[60px] sm:leading-[64px]">Event sponsorship,<br /><Accent>on autopilot.</Accent></h1>
          <p className="mt-5 max-w-md text-lg text-ink-soft">Upload your proposal once. RokSponsor finds the sponsors that fit, writes the request, and keeps you both up to date until agreed.</p>
          <div className="mt-7 flex flex-wrap gap-3"><Button size="lg" href="/find">Find sponsors</Button><Button size="lg" variant="secondary" href="/find-events">Find events</Button></div>
          <p className="mt-5 text-sm text-muted">Free to start, for organizers and sponsors.</p>
        </div>
        <div className="relative mx-auto aspect-square w-full max-w-[460px]" aria-hidden="true">
          <div className="absolute inset-[12%] rounded-full border-2 border-dashed border-brand-line" />
          <div className="absolute left-1/2 top-1/2 w-[200px] -translate-x-1/2 -translate-y-1/2 rounded-card border border-line bg-white p-3 shadow-pop">
            <div className="h-[84px] overflow-hidden rounded-[10px] bg-soft">{events[0] && <img src={picOf(events[0]) || logoOf(events[0].org)} alt="" className="size-full object-cover" />}</div>
            <b className="mt-2 block text-sm">{events[0]?.name || "Your event"}</b>
            <span className="text-xs text-muted">{events[0] ? [events[0].guests ? `${events[0].guests} guests` : "", range(events[0])].filter(Boolean).join(", ") : ""}</span>
            <span className="mt-2 flex items-center gap-1 rounded-full bg-ai-tint px-2 py-1 text-xs font-semibold text-ai-text"><Icon name="sparkle" size={12} />Looking for sponsors</span>
          </div>
          {orbit.map((l: any, i: number) => {
            const a = (i / Math.max(1, orbit.length)) * Math.PI * 2 - Math.PI / 2, x = 50 + Math.cos(a) * 40, y = 50 + Math.sin(a) * 40;
            return (
              <div key={l.id} className="absolute flex -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-control border border-line bg-white px-2.5 py-2 shadow-panel" style={{ left: `${x}%`, top: `${y}%` }}>
                <Logo src={logoOf(l.org)} size={28} className="rounded-[7px]" /><span className="text-xs"><b className="block">{l.org?.name}</b><span className="text-muted">{["Strong fit", "Good fit", "Partial fit"][i % 3]}</span></span>
              </div>
            );
          })}
        </div>
      </Wrap>

      {/* look around first */}
      <section className="bg-page py-16">
        <Wrap>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className="font-display text-[40px] font-semibold leading-[46px]">Look around first.<br /><Accent>No account needed.</Accent></h2>
            <p className="max-w-xs text-muted">Sponsors show what they give. Events show what they need.</p>
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4"><h3 className="font-display text-xl font-semibold">Sponsors</h3><Chips label="Kind" value={cat} onChange={setCat} items={CATEGORY_FILTERS} /></div>
            <Link href="/find" className="flex items-center gap-1.5 font-semibold text-brand">See all sponsors<Icon name="arrow-right" size={16} /></Link>
          </div>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((l: any) => (
              <Link key={l.id} href={`/listing/${l.id}`} className="group">
                <span className="relative block aspect-[5/3] overflow-hidden rounded-[20px]" style={{ background: l.org?.color }}>
                  {picOf(l.org) && <img src={picOf(l.org)} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />}
                  <Logo src={logoOf(l.org)} size={52} className="absolute bottom-3 left-3 rounded-[12px] border-2 border-white" />
                </span>
                <b className="mt-3 block font-display text-lg group-hover:underline">{l.org?.name}</b>
                <span className="text-sm text-muted">{whatLine(l)}</span>
              </Link>
            ))}
          </div>
          <div className="mt-12 flex items-center justify-between"><h3 className="font-display text-xl font-semibold">Events</h3><Link href="/find-events" className="flex items-center gap-1.5 font-semibold text-brand">See all events<Icon name="arrow-right" size={16} /></Link></div>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {events.map((e: any) => (
              <Link key={e.id} href={`/event/${e.id}`} className="group">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-[16px] bg-soft">
                  <img src={picOf(e) || logoOf(e.org)} alt="" className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
                  {e.start && <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold">{range(e)}</span>}
                </span>
                <b className="mt-2 block group-hover:underline">{e.name}</b>
                <span className="block text-sm text-muted">{[e.city, e.guests ? `${Number(e.guests).toLocaleString("en-US")} guests` : ""].filter(Boolean).join(", ")}</span>
                {e.needs?.length > 0 && <span className="text-sm">Needs {e.needs.map((n: any) => n.label.toLowerCase()).slice(0, 2).join(" and ")}</span>}
              </Link>
            ))}
          </div>
          <p className="mt-8 text-sm text-muted">Sample sponsors and events. The brands are examples, not RokSponsor partners.</p>
        </Wrap>
      </section>

      {/* start to finish */}
      <Wrap className="py-16" >
        <div id="how" className="flex flex-wrap items-end justify-between gap-6 scroll-mt-24">
          <h2 className="font-display text-[40px] font-semibold leading-[46px]">One event, <Accent>start to finish.</Accent></h2>
        </div>
        <ol className="mt-10 grid gap-6 md:grid-cols-4">
          {[["Add your event once", "Upload your proposal. AI fills in the answers and shows the page each one came from. You check them."],
            ["Ask the sponsors that fit", "See how many of a sponsor’s rules you meet. Then send one clear request."],
            ["Agree on the offer", "The sponsor says they’re interested. You both change the offer until it fits, by email or on Telegram."],
            ["Show what you delivered", "After the event, send a photo for each promise. The sponsor confirms it."]].map(([t, d], i) => (
            <li key={t} className="rounded-panel border border-line bg-white p-6 shadow-panel">
              <span className="grid size-9 place-items-center rounded-full bg-brand font-semibold text-white">{i + 1}</span>
              <b className="mt-4 block font-display text-lg">{t}</b>
              <p className="mt-1 text-sm text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </Wrap>

      {/* each side */}
      <section className="bg-page py-16">
        <Wrap>
          <h2 className="text-center font-display text-[40px] font-semibold leading-[46px]">What you get, <Accent>on each side.</Accent></h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {[["Organizers", [["See the rules before you ask", "What each sponsor gives, what they want back and what they check."], ["Fill in your event once", "Every sponsor gets the same answers. You only change what is different."], ["Know where you stand", "See when a sponsor opens your request, and the day they answer by."], ["Build your record", "Each confirmed report helps the next sponsor trust you."]]],
              ["Sponsors", [["Write your rules once", "Organizers read them before they ask you."], ["Get the same facts every time", "Date, place, guests, what they ask for and give back."], ["Stay inside your budget", "See what is over your limit before you say yes."], ["See a photo for each promise", "Something missing? Ask for it before you confirm."]]]].map(([side, items]: any) => (
              <div key={side} className="rounded-panel border border-line bg-white p-6 shadow-panel">
                <h3 className="font-display text-xl font-semibold text-brand">{side}</h3>
                <ul className="mt-4 flex flex-col gap-4">{items.map(([t, d]: any) => <li key={t} className="flex gap-3"><Icon name="check" className="mt-0.5 text-brand" /><span><b className="block">{t}</b><span className="text-sm text-muted">{d}</span></span></li>)}</ul>
              </div>
            ))}
          </div>
        </Wrap>
      </section>

      {/* questions */}
      <Wrap className="grid gap-10 py-16 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 className="font-display text-[40px] font-semibold leading-[46px]">Good to know<br /><Accent>before you start.</Accent></h2>
          <Button variant="secondary" href="/help" className="mt-6">More answers in Help</Button>
        </div>
        <Faq items={[
          ["Is it free to start?", "Yes. Looking around is free, and so is an account. Organizers can send their first 3 requests free, and a sponsor’s first listing is free."],
          ["Does AI decide who gets sponsored?", "No. AI reads, checks and drafts. People decide and press Send."],
          ["What if I don’t have a proposal?", "Describe your event in a few lines, or fill it in yourself. It takes a few minutes."],
          ["What if a sponsor doesn’t answer?", "We remind them once. If they don’t open it in 14 days, you get your request back."],
          ["Can organizers see their score?", "No. Only the sponsor sees the score. Organizers see which of the sponsor’s rules they meet."],
        ]} />
      </Wrap>

      {/* where to start */}
      <section className="bg-page py-16">
        <Wrap>
          <h2 className="text-center font-display text-[40px] font-semibold leading-[46px]">What brings you <Accent>here?</Accent></h2>
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {[["I have an event", "See what each sponsor gives and what they want back. Your first 3 requests are free.", "Find sponsors", "/find", "organizer"],
              ["I sponsor events", "See events across Cambodia looking for support, then invite the ones you like. Your first listing is free.", "Find events", "/find-events", "sponsor"]].map(([t, d, b, h, role]) => (
              <div key={t} className={cx("flex flex-col items-start gap-3 rounded-panel border border-line bg-white p-8 shadow-panel")}>
                <h3 className="font-display text-2xl font-semibold">{t}</h3>
                <p className="text-muted">{d}</p>
                <div className="mt-2 flex flex-wrap gap-3"><Button href={h}>{b}</Button><Button variant="secondary" onClick={() => signIn({ role, back: h })}>Sign up free</Button></div>
              </div>
            ))}
          </div>
        </Wrap>
      </section>
    </>
  );
}
