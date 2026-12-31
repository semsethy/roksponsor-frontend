"use client";
/* My listing (/my-listing), for sponsors. With no listing yet: upload the sponsorship policy (or describe it) and AI
   drafts the listing, or fill it in by hand. Then check each part (what you give, what you want back, rules, how
   requests are scored) and publish. ?again=1 refills a published listing with AI; nothing changes until Publish. */
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import * as api from "@/lib/api";
import * as ai from "@/lib/ai";
import { policyParts, refillListing } from "@/lib/policy";
import { getPending, setPending, clearPending } from "@/lib/pending";
import { CATEGORIES, CITIES } from "@/lib/config";
import { useData, useSession } from "@/lib/session";
import { Button, Card, CardHeader, CardSection, Field, Input, Textarea, Select, Icon, Pill, AiTag, PageHeader, PageSkeleton, ErrorBox, useOverlay, cx } from "@/components/ui";
import { Reading, useFilePick } from "@/components/ui/FilePick";

const QTYPES = [["yes_no", "Yes or no"], ["choice", "Pick one"], ["number", "A number"], ["text", "Short text"], ["file", "A file"]];
const uid = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const blank = { title: "", about: "", closes: 30, gives: [], wants: [], requirements: [], criteria: [], tiers: [] };

export function MyListing() {
  const q = useSearchParams();
  const { session } = useSession();
  const { data, error, reload } = useData(async () => ({ mine: await api.getMyListing().catch(() => null), pend: getPending("listing") }), [q.get("again"), q.get("from")]);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (!data) return <PageSkeleton />;
  let { mine, pend } = data as any;
  if (pend?.at && mine && pend.at !== mine.updatedAt) { clearPending("listing"); pend = null; }
  const has = !!(pend || (mine && (mine.published || (mine.gives || []).length)));
  if (q.get("again") || (!has && q.get("from") !== "hand")) return <Start again={!!q.get("again") && has} mine={mine} pend={pend} org={session?.org} onDone={reload} />;
  const base = mine || blank, read = !!(pend && pend.gives);
  const draft = read ? refillListing(pend?.form?.listing ? { ...base, ...pend.form.listing } : base, pend) : base;
  return <Editor key={JSON.stringify([mine?.updatedAt, !!pend])} mine={mine} draft={draft} pend={pend} refilled={!!pend?.refill} />;
}

function Start({ again, mine, pend, org, onDone }: any) {
  const router = useRouter();
  const pick = useFilePick(".pdf,.docx,.doc,.pptx");
  const { toast } = useOverlay();
  const [name, setName] = useState(org?.name || "");
  const [kind, setKind] = useState(org?.kindLabel || "");
  const [text, setText] = useState("");
  const [reading, setReading] = useState<any>(null);
  const run = async (input: any, from: "file" | "words") => {
    if (!again && name.trim() && (name !== org?.name || kind !== org?.kindLabel)) await api.updateMyOrg({ name: name.trim(), kindLabel: kind.trim() }).catch(() => {});
    const title = from === "words" ? "Reading what you wrote" : "Reading your policy";
    setReading({ title });
    try {
      const { data } = await ai.draftListingFromPolicy(input, { onStep: (step: any) => setReading({ title, step }), company: org?.name });
      if (data.status === "rejected") { toast(data.reason || "AI couldn't find a sponsorship policy in that.", { tone: "error" }); return; }
      const policy = input.file ? { name: input.file.name, pages: data.pages || null, ...(data.path ? { path: data.path } : {}), uploadedAt: Date.now() } : null;
      if (policy && !again) await api.updateMyOrg({ policy }).catch(() => {});
      setPending("listing", { ...(again ? { at: mine?.updatedAt } : {}), from, title: data.title, ...policyParts(data, { words: from === "words", old: mine || {} }), ...(again && policy ? { policy } : {}), text: input.text || "", refill: again });
      router.replace("/my-listing"); onDone();
    } catch (e: any) { toast(e.userMessage || e.message || "AI couldn't read that. Try again.", { tone: "error" }); }
    finally { setReading(null); }
  };
  return (
    <>
      {reading && <Reading title={reading.title} step={reading.step} />}
      <PageHeader title={again ? "Refill your listing" : "Make your listing"} sub={again ? "AI replaces the answers it finds. The rest stays as it is, and organizers see no change until you publish." : "Organizers see what you give before they ask you. You can change it any time."} />
      {!again && (
        <Card className="mb-6 grid gap-4 p-6 md:grid-cols-2">
          <Field label="Company name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="What you do, in a few words" hint="e.g. Rides and delivery"><Input value={kind} onChange={(e) => setKind(e.target.value)} /></Field>
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="flex flex-col items-start gap-4 p-6">
          <span className="grid size-12 place-items-center rounded-full bg-ai-tint text-ai"><Icon name="upload" size={22} /></span>
          <div><h2 className="font-display text-xl font-semibold">Upload your sponsorship policy</h2><p className="mt-1 text-muted">PDF, Word or PowerPoint. AI drafts what you give, what you want back and your rules, with the page each came from.</p></div>
          <Button size="lg" icon="upload" onClick={async () => { const f = await pick(); if (f) run({ file: f }, "file"); }}>Choose a file</Button>
        </Card>
        <Card className="flex flex-col gap-4 p-6">
          <div><h2 className="font-display text-xl font-semibold">Or describe it</h2><p className="mt-1 text-muted">What you give, to which events, and what you want back. You can leave things out.</p></div>
          <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. We give up to 1,000 ride codes and a pick-up zone for events of 500+ people in Phnom Penh. We want our logo on tickets and an announcement post." />
          <Button variant="secondary" size="lg" disabled={text.trim().length < 20} onClick={() => run({ text }, "words")}>Make my listing from my words</Button>
        </Card>
      </div>
      <p className="mt-6 text-muted">{again ? <>Or <a href="/my-listing" className="font-semibold text-brand underline">go back to your listing</a>.</> : <>Or <a href="/my-listing?from=hand" className="font-semibold text-brand underline">fill it in yourself</a>: 4 short parts.</>}</p>
    </>
  );
}

function Editor({ mine, draft, pend, refilled }: any) {
  const router = useRouter();
  const { session, refresh } = useSession();
  const { toast } = useOverlay();
  const [L, setL] = useState<any>(() => JSON.parse(JSON.stringify({ ...blank, ...draft })));
  const [busy, setBusy] = useState(false);
  const [tg, setTg] = useState(session?.user?.telegram?.username || session?.org?.contact?.telegram || "");
  const set = (k: string, v: any) => setL((x: any) => ({ ...x, [k]: v }));
  const setIn = (k: string, id: string, patch: any) => setL((x: any) => ({ ...x, [k]: x[k].map((y: any) => (y.id === id ? { ...y, ...patch } : y)) }));
  const drop = (k: string, id: string) => setL((x: any) => ({ ...x, [k]: x[k].filter((y: any) => y.id !== id) }));
  const rule = (kind: string) => L.requirements.find((r: any) => r.type === "rule" && r.rule?.kind === kind);
  const setRule = (kind: string, value: any, label: string) => setL((x: any) => {
    const rest = x.requirements.filter((r: any) => !(r.type === "rule" && r.rule?.kind === kind));
    const empty = value == null || value === "" || (Array.isArray(value) && !value.length);
    return { ...x, requirements: empty ? rest : [...rest, { ...(rule(kind) || { id: "q-" + kind }), type: "rule", label, rule: { kind, value } }] };
  });
  const qs = L.requirements.filter((r: any) => r.type !== "rule");
  const weights = L.criteria.reduce((t: number, c: any) => t + (Number(c.weight) || 0), 0);
  const first = !(mine && mine.published);
  const src = (s: any) => (s?.page ? <span title={s.quote} className="ml-2 rounded-full bg-ai-tint px-2 py-0.5 text-xs font-semibold text-ai-text">Policy p. {s.page}</span> : null);

  useEffect(() => { if (pend?.title && !L.title) set("title", pend.title); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const publish = async () => {
    if (!L.title.trim()) return toast("Add a headline before you publish.", { tone: "error" });
    if (!L.gives.length) return toast("Add at least one thing you give.", { tone: "error" });
    setBusy(true);
    try {
      if (tg && tg !== (session?.user?.telegram?.username || "")) await api.updateMyProfile({ telegramUsername: tg.replace(/^@/, "") }).catch(() => {});
      if (pend?.policy) await api.updateMyOrg({ policy: pend.policy }).catch(() => {});
      await api.saveMyListing(L, { publish: true });
      clearPending("listing"); await refresh();
      toast(first ? "Your listing is live. Organizers can find you now." : "Your listing is updated.");
    } catch (e: any) { toast(e.userMessage || e.message || "That didn't publish.", { tone: "error" }); }
    finally { setBusy(false); }
  };
  const undo = () => { clearPending("listing"); router.refresh(); location.reload(); };

  return (
    <>
      <PageHeader title="My listing" sub={first ? "Check each part, then publish. Listing and answering is free." : "What organizers see before they ask you."}
        action={<><Button variant="secondary" icon="sparkle" href="/my-listing?again=1">Refill with AI</Button>{mine?.published && <Button variant="secondary" href={`/listing/${mine.id}`} target="_blank">See it as organizers do</Button>}</>} />
      {refilled && <div className="mb-6 flex flex-wrap items-center gap-3 rounded-card border border-ai-line bg-ai-wash p-4"><Icon name="sparkle" className="text-ai" /><span className="flex-1">AI refilled your listing. Check the new answers, then publish.</span><Button size="sm" variant="secondary" icon="undo" onClick={undo}>Undo</Button></div>}

      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title="1. The headline" sub="The first thing organizers read." />
          <div className="grid gap-5 px-6 pb-6 md:grid-cols-[1fr_200px]">
            <Field label="Headline"><Input value={L.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Ride codes so your guests get there and home" /></Field>
            <Field label="Open for" hint="Days from now"><Input inputMode="numeric" value={String(L.closes || "")} onChange={(e) => set("closes", +e.target.value.replace(/\D/g, "") || "")} /></Field>
            <Field label="A few lines about what you back" className="md:col-span-2"><Textarea rows={3} value={L.about || ""} onChange={(e) => set("about", e.target.value)} /></Field>
          </div>
        </Card>

        <Card>
          <CardHeader title="2. What you give" sub="Organizers pick from these when they ask you." />
          {L.gives.map((g: any) => (
            <CardSection key={g.id} className="grid gap-3 md:grid-cols-[1fr_170px_130px_130px_40px]">
              <Field label={<>What{src(g.source)}</>}><Input value={g.label} onChange={(e) => setIn("gives", g.id, { label: e.target.value })} /></Field>
              <Field label="Kind"><Select value={g.category || "services"} onChange={(e) => setIn("gives", g.id, { category: e.target.value })}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</Select></Field>
              <Field label={g.category === "cash" ? "Most per event, $" : "Worth about, $"}><Input inputMode="numeric" value={String(g.category === "cash" ? g.max ?? "" : g.value ?? g.max ?? "")} onChange={(e) => { const n = +e.target.value.replace(/\D/g, "") || null; setIn("gives", g.id, g.category === "cash" ? { max: n } : { value: n, max: n }); }} /></Field>
              <Field label="Most per event" optional>{g.category === "cash" ? <Input disabled value="" /> : <Input inputMode="numeric" value={String(g.maxQty ?? "")} onChange={(e) => setIn("gives", g.id, { maxQty: +e.target.value.replace(/\D/g, "") || null })} />}</Field>
              <button type="button" aria-label={`Remove ${g.label}`} onClick={() => drop("gives", g.id)} className="mt-7 grid size-10 place-items-center rounded-full text-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={18} /></button>
              <Field label="Details" optional className="md:col-span-4"><Input value={g.detail || ""} onChange={(e) => setIn("gives", g.id, { detail: e.target.value })} placeholder="e.g. 30% off, up to $1.50 a ride" /></Field>
            </CardSection>
          ))}
          <CardSection className="py-4"><button type="button" onClick={() => set("gives", [...L.gives, { id: uid("g-"), label: "", category: "products", value: null }])} className="flex items-center gap-2 text-sm font-semibold text-brand"><Icon name="plus" size={16} />Add something you give</button></CardSection>
        </Card>

        <Card>
          <CardHeader title="3. What you want back" sub="Star what you want most. Requests that offer it score higher." />
          {L.wants.map((w: any) => (
            <CardSection key={w.id} className="flex items-center gap-3 py-3">
              <button type="button" aria-pressed={!!w.starred} aria-label={w.starred ? "Wanted most" : "Mark as wanted most"} onClick={() => setIn("wants", w.id, { starred: !w.starred })} className={cx("grid size-10 place-items-center rounded-full", w.starred ? "text-[#b07a00]" : "text-faint hover:text-[#b07a00]")}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill={w.starred ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" /></svg>
              </button>
              <Input aria-label="What you want back" value={w.label} onChange={(e) => setIn("wants", w.id, { label: e.target.value })} className="flex-1" />{src(w.source)}
              <button type="button" aria-label={`Remove ${w.label}`} onClick={() => drop("wants", w.id)} className="grid size-10 place-items-center rounded-full text-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={18} /></button>
            </CardSection>
          ))}
          <CardSection className="py-4"><button type="button" onClick={() => set("wants", [...L.wants, { id: uid("w-"), label: "", starred: false }])} className="flex items-center gap-2 text-sm font-semibold text-brand"><Icon name="plus" size={16} />Add something you want back</button></CardSection>
        </Card>

        <Card>
          <CardHeader title="4. Your rules" sub="Requests show which rules they meet. You still decide." />
          <div className="grid gap-5 px-6 pb-6 md:grid-cols-2">
            <Field label="Most in total per event, $" optional><Input inputMode="numeric" value={String(rule("maxTotal")?.rule.value ?? "")} onChange={(e) => { const n = +e.target.value.replace(/\D/g, ""); setRule("maxTotal", n || null, `$${n.toLocaleString("en-US")} or less in total`); }} /></Field>
            <Field label="Fewest guests" optional><Input inputMode="numeric" value={String(rule("minGuests")?.rule.value ?? "")} onChange={(e) => { const n = +e.target.value.replace(/\D/g, ""); setRule("minGuests", n || null, `${n.toLocaleString("en-US")}+ guests`); }} /></Field>
            <Field label="Days' notice" optional><Input inputMode="numeric" value={String(rule("notice")?.rule.value ?? "")} onChange={(e) => { const n = +e.target.value.replace(/\D/g, ""); setRule("notice", n || null, `${n}+ days' notice`); }} /></Field>
            <Field label="Things they must offer from your starred list" optional><Input inputMode="numeric" value={String(rule("wantsMost")?.rule.value ?? "")} onChange={(e) => { const n = +e.target.value.replace(/\D/g, ""); setRule("wantsMost", n || null, "What you want most"); }} /></Field>
            <fieldset className="md:col-span-2"><legend className="mb-2 text-sm font-semibold">Cities <span className="font-normal text-muted">(none ticked: anywhere)</span></legend>
              <div className="flex flex-wrap gap-2">{CITIES.map((c) => { const cur: string[] = rule("city")?.rule.value || [], on = cur.includes(c); return (
                <button key={c} type="button" aria-pressed={on} onClick={() => { const nx = on ? cur.filter((x) => x !== c) : [...cur, c]; setRule("city", nx, "In " + nx.join(" or ")); }} className={cx("min-h-10 rounded-full border px-4 text-sm font-semibold", on ? "border-brand bg-brand-tint text-brand-text" : "border-line-strong bg-white")}>{c}</button>); })}</div>
            </fieldset>
          </div>
          <CardSection>
            <h3 className="font-semibold">Questions organizers answer</h3>
            <div className="mt-3 flex flex-col gap-3">
              {qs.map((r: any) => (
                <div key={r.id} className="flex flex-wrap items-center gap-2">
                  <Input aria-label="Question" value={r.label} onChange={(e) => setIn("requirements", r.id, { label: e.target.value })} className="min-w-[240px] flex-1" />
                  <Select aria-label="Answer kind" value={r.type} onChange={(e) => setIn("requirements", r.id, { type: e.target.value })} className="w-40">{QTYPES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Select>
                  {r.type === "choice" && <Input aria-label="Options" placeholder="Options, comma between" value={(r.options || []).join(", ")} onChange={(e) => setIn("requirements", r.id, { options: e.target.value.split(",").map((x: string) => x.trim()).filter(Boolean) })} className="w-56" />}
                  <button type="button" aria-label="Remove question" onClick={() => drop("requirements", r.id)} className="grid size-10 place-items-center rounded-full text-muted hover:bg-soft hover:text-danger"><Icon name="trash" size={18} /></button>
                </div>
              ))}
              <button type="button" onClick={() => set("requirements", [...L.requirements, { id: uid("q-"), type: "text", label: "" }])} className="flex items-center gap-2 self-start text-sm font-semibold text-brand"><Icon name="plus" size={16} />Add a question</button>
            </div>
          </CardSection>
        </Card>

        <Card tone="ai">
          <CardHeader title="How AI scores requests" sub="Points for each thing you care about. They add up to 100." action={<Pill tone={weights === 100 || !L.criteria.length ? "brand" : "warn"}>{weights} of 100</Pill>} />
          {L.criteria.map((c: any, i: number) => (
            <CardSection key={i} className="grid items-end gap-3 border-ai-line md:grid-cols-[1fr_1.4fr_110px_40px]">
              <Field label="What counts"><Input value={c.name} onChange={(e) => set("criteria", L.criteria.map((x: any, j: number) => (j === i ? { ...x, name: e.target.value } : x)))} /></Field>
              <Field label="What a good request shows" optional><Input value={c.description || ""} onChange={(e) => set("criteria", L.criteria.map((x: any, j: number) => (j === i ? { ...x, description: e.target.value } : x)))} /></Field>
              <Field label="Points"><Input inputMode="numeric" value={String(c.weight ?? "")} onChange={(e) => set("criteria", L.criteria.map((x: any, j: number) => (j === i ? { ...x, weight: +e.target.value.replace(/\D/g, "") || 0 } : x)))} /></Field>
              <button type="button" aria-label="Remove" onClick={() => set("criteria", L.criteria.filter((_: any, j: number) => j !== i))} className="mb-0.5 grid size-10 place-items-center rounded-full text-muted hover:bg-white hover:text-danger"><Icon name="trash" size={18} /></button>
            </CardSection>
          ))}
          <CardSection className="border-ai-line py-4"><button type="button" onClick={() => set("criteria", [...L.criteria, { name: "", description: "", weight: 0 }])} className="flex items-center gap-2 text-sm font-semibold text-brand"><Icon name="plus" size={16} />Add what counts</button></CardSection>
        </Card>

        <Card>
          <CardHeader title="How organizers reach you" sub="Shown once they ask you." />
          <div className="px-6 pb-6"><Field label="Telegram" optional><div className="relative max-w-sm"><span className="absolute left-3.5 top-2.5 text-muted">@</span><Input className="pl-8" value={tg.replace(/^@/, "")} onChange={(e) => setTg(e.target.value)} /></div></Field></div>
        </Card>
      </div>

      <div className="sticky bottom-[76px] z-20 mt-6 flex flex-wrap items-center gap-3 rounded-card border border-line bg-white p-4 shadow-panel lg:bottom-4">
        <span className="min-w-0 flex-1 text-sm text-muted">{first ? "Organizers see it once you publish." : "Requests you already have keep the rules they were sent under."}</span>
        {pend && <span className="self-center"><AiTag>Drafted by AI</AiTag></span>}
        <Button size="lg" loading={busy} disabled={L.criteria.length > 0 && weights !== 100} onClick={publish}>{first ? "Publish my listing" : "Publish changes"}</Button>
      </div>
    </>
  );
}

