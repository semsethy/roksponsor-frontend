"use client";
/* One sponsor (/listing/[id]): what they give and want back, their rules and whether your event qualifies, events
   they backed, how to reach them, and Ask. Visitors see it too, with sign-up in place of Ask. */
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import * as api from "@/lib/api";
import { evaluate } from "@/lib/fit";
import { logoOf, picOf, usd } from "@/lib/views";
import { useData } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Wrap } from "@/components/layout/VisitorShell";
import { useSignIn } from "@/components/auth/SignIn";
import { Button, Logo, Thumb, Pill, Icon, ErrorBox, PageSkeleton, Empty, DemoNote, TextLink } from "@/components/ui";
import { DetailSection, Fact, BackLink, Check, ActionBar } from "@/components/ui/Detail";

const KIND: Record<string, string> = { yes_no: "Yes or no", choice: "Pick one", number: "A number", text: "Short text", file: "A file" };

export function ListingDetail({ id, visitor }: { id: string; visitor?: boolean }) {
  const d = useWorkspace();
  const q = useSearchParams();
  const signIn = useSignIn();
  const { data: l, error, reload } = useData<any>(() => api.getListing(id), [id]);
  const [saved, setSaved] = useState(() => { try { return JSON.parse(localStorage.getItem("rs.saved") || "[]").includes(id); } catch { return false; } });
  if (error) return <Wrap className="py-8"><ErrorBox error={error} onRetry={reload} /></Wrap>;
  if (!l || (!visitor && !d)) return <PageSkeleton />;
  if (!l.org) return <Empty title="This sponsor isn't listed any more" action={<Button href="/find">All sponsors</Button>} />;

  const live = (d?.events || []).filter((e: any) => !e.past), ev = live.find((e: any) => e.id === q.get("event")) || live[0];
  const sp = l.org.short || l.org.name, fit = ev ? evaluate(ev, l) : null;
  const left = d?.wallet ? Math.floor((d.wallet.fc || 0) / (d.wallet.perRequest || 10)) : 0;
  const rule = (k: string) => l.requirements.find((x: any) => x.rule?.kind === k)?.rule.value;
  const cap = rule("maxTotal"), minG = rule("minGuests"), cities = rule("city") || [];
  const C = l.org.contact || {}, tg = String(C.telegram || l.telegram || "").replace(/^@/, "");
  const asked = d?.requests?.find((r: any) => r.listingId === l.id && r.eventId === ev?.id && r.status !== "withdrawn");
  const askHref = ev ? `/ask/${l.id}?event=${ev.id}` : "/events/new";
  const toggleSave = () => { try { const s = new Set(JSON.parse(localStorage.getItem("rs.saved") || "[]")); saved ? s.delete(l.id) : s.add(l.id); localStorage.setItem("rs.saved", JSON.stringify([...s])); } catch { /* */ } setSaved(!saved); };
  const ask = () => visitor ? signIn({ role: "organizer", back: `/listing/${l.id}` }) : undefined;
  const starred = l.wants.filter((w: any) => w.starred).length;

  const body = (
    <>
      <BackLink href={visitor ? "/find" : `/find${ev ? `?event=${ev.id}` : ""}`}>All sponsors</BackLink>
      <div className="grid gap-10 md:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-4">
          <div>
            <h1 className="font-display text-[48px] font-semibold leading-[54px] tracking-[-0.02em]">{l.org.name}</h1>
            <p className="mt-1 text-muted">{[l.org.kindLabel, l.org.city].filter(Boolean).join(" · ")}</p>
          </div>
          {fit && <p className="flex items-center gap-3"><Pill tone="brand">{fit.band} fit</Pill><span className="text-muted">{fit.misses.length ? `Meets ${fit.meets} of ${fit.total} rules` : `Meets all ${fit.total} rules`}</span></p>}
          <p className="text-lg">{l.title}</p>
          {l.about && <p className="text-ink-soft">{l.about}</p>}
          <div className="flex flex-col gap-2">
            <Fact icon="users">{minG ? `For events of ${Number(minG).toLocaleString("en-US")}+ guests` : "For events of any size"}</Fact>
            <Fact icon="pin">{cities.length ? `In ${cities.join(" or ")}` : "Anywhere in Cambodia"}</Fact>
            {l.closes != null && <Fact icon="clock">Closes in {l.closes} days</Fact>}
          </div>
          {!visitor && <p className="text-sm text-muted">Asking uses 1 of your {left} {left === 1 ? "request" : "requests"} left.</p>}
        </div>
        <div className="relative aspect-[5/3] overflow-hidden rounded-panel border border-line" style={{ background: l.org.color || "#25376B" }}>
          {picOf(l.org) && <img src={picOf(l.org)} alt="" className="size-full object-cover" />}
          <Logo src={logoOf(l.org)} size={72} className="absolute bottom-4 left-4 rounded-[16px] border-2 border-white shadow" />
        </div>
      </div>

      <ActionBar>
        <Logo src={logoOf(l.org)} size={48} />
        <span className="min-w-0 flex-1"><b className="block">{cap ? `Gives up to ${usd(cap)} an event` : "Gives what's listed"}</b><span className="text-sm text-muted">{l.org.name} · {l.gives.map((g: any) => g.label.toLowerCase()).slice(0, 3).join(", ")}</span></span>
        {!visitor && <Button variant="secondary" size="lg" icon="bookmark" onClick={toggleSave} aria-pressed={saved}>{saved ? "Saved" : "Save"}</Button>}
        {asked ? <Button size="lg" href={`/requests/${asked.id}`}>See your request</Button>
          : visitor ? <Button size="lg" onClick={ask}>Ask {sp} to sponsor</Button>
          : <Button size="lg" href={askHref}>{ev ? `Ask ${sp} to sponsor` : "Add your event to ask"}</Button>}
      </ActionBar>

      {!visitor && (
        <DetailSection title={ev ? `Does ${ev.name} qualify?` : "Add an event to see if it qualifies"} aside={fit && <Pill tone={fit.misses.length ? "warn" : "brand"}>{fit.misses.length ? `Meets ${fit.meets} of ${fit.total} rules` : `Yes, meets all ${fit.total} rules`}</Pill>}>
          {fit ? (
            <>
              <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {fit.rows.filter((x: any) => x.req?.type === "rule").map((x: any, i: number) => (
                  <Check key={i} ok={x.ok}>{x.req.label} <span className="text-muted">· {x.ok ? "" : "not met: "}{String(x.evidence || "").replace(/^“|”$/g, "")}</span></Check>
                ))}
              </div>
              <p className="mt-5 flex items-start gap-3 rounded-card border border-ai-line bg-ai-wash p-4"><Icon name="sparkle" className="mt-0.5 text-ai" /><span><b>Why {sp} fits:</b> {fit.needMatch ? `your event needs what they give${starred ? ", and you can offer what they want most" : ""}.` : "check what they give against what your event needs."}</span></p>
            </>
          ) : <Button href="/events/new" variant="secondary">Add an event</Button>}
        </DetailSection>
      )}
      {visitor && (
        <DetailSection title="Their rules">
          <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">{l.requirements.filter((x: any) => x.type === "rule").map((x: any) => <p key={x.id} className="flex items-start gap-3"><Icon name="check" className="mt-0.5 text-brand" />{x.label}</p>)}</div>
          <p className="mt-4 text-sm text-muted"><button type="button" onClick={ask} className="font-semibold text-brand underline">Sign up free</button> to check your event against each rule.</p>
        </DetailSection>
      )}

      <DetailSection title={`What ${sp} gives`}>
        <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
          {l.gives.map((g: any) => (
            <p key={g.id} className="flex items-start gap-3"><Icon name="card" size={20} className="mt-0.5 text-brand" /><span><b className="block">{g.label}</b><span className="text-sm text-muted">{[g.detail, g.maxQty ? `up to ${Number(g.maxQty).toLocaleString("en-US")} ${g.unit || ""}`.trim() : g.category === "cash" && g.max ? `Up to ${usd(g.max)}` : g.value ? `worth about ${usd(g.value)}` : ""].filter(Boolean).join(" · ")}</span></span></p>
          ))}
        </div>
      </DetailSection>
      <DetailSection title={`What ${sp} wants back`} aside={starred ? <span className="flex items-center gap-2 text-sm text-muted"><Star />They want these most</span> : null}>
        <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {[...l.wants].sort((a: any, b: any) => (b.starred ? 1 : 0) - (a.starred ? 1 : 0)).map((w: any) => (
            <p key={w.id} className="flex items-center gap-3 font-semibold">{w.starred ? <Star /> : <span className="mx-1.5 size-1.5 rounded-full bg-field" />}<span className={w.starred ? "" : "font-normal"}>{w.label}</span></p>
          ))}
        </div>
      </DetailSection>
      {l.requirements.some((x: any) => x.type !== "rule") && (
        <DetailSection title={`What ${sp} asks`} aside={<span className="text-sm text-muted">You answer these in your request.</span>}>
          <div className="flex flex-col gap-3">{l.requirements.filter((x: any) => x.type !== "rule").map((x: any) => <p key={x.id} className="flex flex-wrap justify-between gap-2 border-b border-line-soft pb-3"><span>{x.label}</span><span className="text-sm text-muted">{KIND[x.type] || "Short text"}</span></p>)}</div>
        </DetailSection>
      )}
      {(l.past || []).length > 0 && (
        <DetailSection title="Events they backed">
          <div className="flex flex-col gap-4">{l.past.map((x: any, i: number) => (
            <div key={i} className="flex items-center gap-4"><Thumb src={picOf(x) || logoOf(l.org)} w={72} h={48} /><span><b className="block">{x.name || x.event}</b><span className="text-sm text-muted">{[x.guests ? `${Number(x.guests).toLocaleString("en-US")} guests` : "", x.what, x.report ? "report delivered" : ""].filter(Boolean).join(" · ")}</span></span></div>
          ))}</div>
        </DetailSection>
      )}
      <DetailSection title={`Talk to ${sp}`}>
        <div className="flex max-w-xl flex-col gap-3">
          <div className="flex items-center gap-3"><Logo src={logoOf(l.org)} size={48} /><span><b className="block">{C.name || sp}</b><span className="text-sm text-muted">{C.role || "Reads every request"}</span></span></div>
          {visitor ? <p className="text-muted">Their Telegram and email show once you have a free account. <TextLink href="#" onClick={(e: any) => { e.preventDefault(); ask(); }}>Sign up</TextLink></p> : (
            <>
              <Button variant="telegram" size="lg" icon="telegram" href={tg ? "https://t.me/" + tg : "#"}>{tg ? `Message @${tg}` : "Telegram after you ask"}</Button>
              <Button variant="secondary" size="lg" icon="mail" href={C.email ? "mailto:" + C.email : "#"}>{C.email || "Email after you ask"}</Button>
            </>
          )}
          <p className="text-sm text-muted">Usually replies in {l.org.replyDays || 4} days. Talk first if you like; the request is what {sp} decides on.</p>
        </div>
      </DetailSection>
      <DemoNote show={l.demo} />
    </>
  );
  return visitor ? <Wrap className="py-8">{body}</Wrap> : body;
}

const Star = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="#b07a00" aria-hidden="true"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>;
