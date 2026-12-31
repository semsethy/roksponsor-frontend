/* Help (/help): short answers to what people ask first. */
import Link from "next/link";
import { Wrap } from "@/components/layout/VisitorShell";
import { Card } from "@/components/ui";
import { Faq } from "./Faq";

const TOPICS: [string, [string, React.ReactNode][]][] = [
  ["Before you sign up", [
    ["Can I look around without an account?", "Yes. You can search sponsors and events and open any of them. A free account shows the rest: the full lists, the rules each sponsor checks and whether you fit. You also need one to add an event, make a listing, ask a sponsor or invite an organizer."],
    ["What does it cost?", <>A sponsor’s first listing is free, and so are an organizer’s first 3 requests. <Link href="/pricing" className="font-semibold text-brand underline">See pricing</Link></>],
  ]],
  ["For organizers", [
    ["Who can see my event?", "Only the sponsors you ask, unless you choose to show it in Find events. You can change this in My events."],
    ["What if a sponsor doesn’t answer?", "We remind them once, then show you other sponsors that fit. If they don’t open it in 14 days, the request doesn’t count and you can use it again."],
    ["Can a sponsor contact me first?", "If your event is in Find events, a sponsor can invite you to ask them. You see it in Requests."],
  ]],
  ["For sponsors", [
    ["What does AI do?", "It reads each request, checks it against your rules and drafts messages. You decide and you press Send."],
    ["Where do we talk?", "You send offers to each other on RokSponsor, and the other side gets an email. Once a sponsor is interested, you see each other’s email, phone and Telegram. You can continue on Telegram if you both like, and write what you agreed in the offer."],
    ["What if I say no?", "The organizer gets your short note, and the request moves to Closed."],
  ]],
];

export function Help({ inApp }: { inApp?: boolean }) {
  const body = (
    <>
      <h1 className="font-display text-[44px] font-semibold leading-[52px]">Help</h1>
      <p className="mt-2 text-muted">Short answers to what people ask first.</p>
      <div className="mt-8 flex flex-col gap-6">
        {TOPICS.map(([t, items]) => <Card key={t} className="p-6"><h2 className="mb-3 font-display text-xl font-semibold">{t}</h2><Faq items={items} /></Card>)}
      </div>
      <p className="mt-8 text-muted">Something else? Write to <a href="mailto:hello@roksponsor.com" className="font-semibold text-brand underline">hello@roksponsor.com</a>.</p>
    </>
  );
  return inApp ? <div className="max-w-3xl">{body}</div> : <Wrap className="max-w-3xl py-10">{body}</Wrap>;
}
