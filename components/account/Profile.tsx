"use client";
/* Your organization: Profile (/profile, organizers) and Company and team (/company, sponsors). The details sponsors or
   organizers see, the logo, how to reach you, and for sponsors the team and the sponsorship policy file. */
import { useState } from "react";
import * as api from "@/lib/api";
import { smallPicture } from "@/lib/views";
import { CITIES } from "@/lib/config";
import { useSession } from "@/lib/session";
import { useWorkspace } from "@/components/layout/AppShell";
import { Button, Card, CardHeader, CardSection, Field, Input, Textarea, Select, Logo, Initials, Icon, PageHeader, PageSkeleton, useOverlay } from "@/components/ui";
import { useFilePick } from "@/components/ui/FilePick";

const SIZES = ["Small", "Medium", "Large"];
const REPLY: [number, string][] = [[1, "1 day"], [3, "3 days"], [7, "1 week"], [14, "2 weeks"]];

export function Profile() {
  const { session, refresh } = useSession();
  const d = useWorkspace();
  const { toast } = useOverlay();
  const pickLogo = useFilePick("image/*");
  const sponsor = session?.user.role === "sponsor";
  const o = session?.org || {}, u = session!.user, C = o.contact || {};
  const [f, setF] = useState({
    name: o.name || "", kind: o.kindLabel || "", city: o.city || "Phnom Penh", web: o.web || "", about: o.about || "", size: o.size || "Medium", reply: o.replyDays || 3,
    me: u.name || "", role: C.role || "", mail: C.email || u.email || "", tel: u.telegram?.phone || C.phone || "", tg: u.telegram?.username || C.telegram || "",
  });
  const [logo, setLogo] = useState(o.logo || "");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true);
    try {
      await api.updateMyOrg({ name: f.name, kindLabel: f.kind, city: f.city, about: f.about, ...(sponsor ? { size: f.size, replyDays: f.reply } : { web: f.web, contactRole: f.role, contactEmail: f.mail }) });
      await api.updateMyProfile({ name: f.me, phone: f.tel, ...(f.tg !== (u.telegram?.username || "") ? { telegramUsername: f.tg.replace(/^@/, "") } : {}) });
      await refresh(); toast("Saved.");
    } catch (e: any) { toast(e.userMessage || e.message || "That didn't save.", { tone: "error" }); }
    finally { setBusy(false); }
  };
  const changeLogo = async () => {
    const file = await pickLogo(); if (!file) return;
    const url = await smallPicture(file, 256); if (!url) return toast("That picture didn't open. Try another.", { tone: "error" });
    try { await api.updateMyOrg({ logo: url }); setLogo(url); toast("Logo changed."); } catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); }
  };
  if (!d) return <PageSkeleton />;

  return (
    <>
      <PageHeader title={sponsor ? "Company and team" : "Profile"} sub={sponsor ? "What organizers see about your company, and who works on requests." : "What sponsors see about your organization when you ask them."} />
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader title={sponsor ? "Your company" : "Your organization"} />
          <div className="flex flex-wrap items-center gap-4 px-6 pb-2">
            {logo || sponsor ? <Logo src={logo || undefined} org={o} size={64} /> : <Initials name={f.name} size={64} />}
            <Button variant="secondary" icon="image" onClick={changeLogo}>{logo || sponsor ? "Change logo" : "Add a logo"}</Button>
          </div>
          <div className="grid gap-5 px-6 py-6 md:grid-cols-2">
            <Field label={sponsor ? "Company name" : "Organization name"}><Input value={f.name} onChange={(e) => set("name", e.target.value)} /></Field>
            <Field label="What you do, in a few words"><Input value={f.kind} onChange={(e) => set("kind", e.target.value)} /></Field>
            <Field label="City"><Select value={f.city} onChange={(e) => set("city", e.target.value)}>{[...new Set([...CITIES, f.city])].map((c) => <option key={c}>{c}</option>)}</Select></Field>
            {sponsor ? <Field label="Size"><Select value={f.size} onChange={(e) => set("size", e.target.value)}>{SIZES.map((s) => <option key={s}>{s}</option>)}</Select></Field>
              : <Field label="Website or page" optional><Input value={f.web} onChange={(e) => set("web", e.target.value)} placeholder="facebook.com/…" /></Field>}
            {sponsor && <Field label="You usually answer within"><Select value={String(f.reply)} onChange={(e) => set("reply", +e.target.value)}>{REPLY.map(([n, t]) => <option key={n} value={n}>{t}</option>)}</Select></Field>}
            <Field label="About you, in a few lines" className="md:col-span-2"><Textarea rows={3} value={f.about} onChange={(e) => set("about", e.target.value)} /></Field>
          </div>
        </Card>
        <Card>
          <CardHeader title={sponsor ? "How organizers reach you" : "Who sponsors talk to"} sub="Shown once you're talking about a request." />
          <div className="grid gap-5 px-6 pb-6 md:grid-cols-2">
            <Field label="Your name"><Input value={f.me} onChange={(e) => set("me", e.target.value)} /></Field>
            {!sponsor && <Field label="Your role" optional><Input value={f.role} onChange={(e) => set("role", e.target.value)} placeholder="e.g. Partnerships lead" /></Field>}
            {!sponsor && <Field label="Email for sponsors"><Input type="email" value={f.mail} onChange={(e) => set("mail", e.target.value)} /></Field>}
            <Field label="Phone" optional><Input type="tel" value={f.tel} onChange={(e) => set("tel", e.target.value)} /></Field>
            <Field label="Telegram" optional><div className="relative"><span className="absolute left-3.5 top-2.5 text-muted">@</span><Input className="pl-8" value={f.tg.replace(/^@/, "")} onChange={(e) => set("tg", e.target.value)} /></div></Field>
          </div>
        </Card>
        {sponsor && <Team org={o} />}
        {sponsor && <Policy org={o} />}
      </div>
      <div className="sticky bottom-[76px] z-20 mt-6 flex items-center justify-end gap-3 rounded-card border border-line bg-white p-4 shadow-panel lg:bottom-4">
        <Button size="lg" loading={busy} onClick={save}>Save</Button>
      </div>
    </>
  );
}

function Team({ org }: { org: any }) {
  const { toast } = useOverlay();
  const { refresh } = useSession();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Reviews requests");
  const [busy, setBusy] = useState(false);
  const team = org.team || [];
  const say = (e: any) => toast(e.userMessage || e.message || "That didn't save.", { tone: "error" });
  const invite = async (e: React.FormEvent) => {
    e.preventDefault(); if (!email.includes("@")) return;
    setBusy(true);
    try { await api.inviteTeammate(email, role); toast(`Invitation sent to ${email}.`); setEmail(""); await refresh(); } catch (x) { say(x); } finally { setBusy(false); }
  };
  return (
    <Card>
      <CardHeader title="Your team" sub="Teammates see and answer requests with you." />
      {team.map((m: any, i: number) => (
        <CardSection key={i} className="flex flex-wrap items-center gap-4 py-4">
          <Initials name={m.name || m.email} size={40} />
          <span className="min-w-0 flex-1"><b className="block">{m.wait ? m.email || m.name : m.name}</b><span className="text-sm text-muted">{m.wait ? "Invited, waiting for them to join" : m.role || "Teammate"}</span></span>
          {m.role !== "Owner" && (m.email || m.wait) && <button type="button" onClick={async () => { try { await api.changeTeammate(m.email || m.name, { remove: true }); await refresh(); } catch (x) { say(x); } }} className="text-sm font-semibold text-danger underline">Remove</button>}
        </CardSection>
      ))}
      <CardSection>
        <form onSubmit={invite} className="flex flex-wrap items-end gap-3">
          <Field label="Invite by email" className="min-w-[240px] flex-1"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" /></Field>
          <Field label="They can"><Select value={role} onChange={(e) => setRole(e.target.value)}><option>Reviews requests</option><option>Says yes or no</option></Select></Field>
          <Button type="submit" variant="secondary" loading={busy}>Invite</Button>
        </form>
      </CardSection>
    </Card>
  );
}

function Policy({ org }: { org: any }) {
  const { toast } = useOverlay();
  const { refresh } = useSession();
  const pick = useFilePick(".pdf,.docx,.doc,.pptx");
  const p = org.policy;
  const upload = async () => {
    const f = await pick(); if (!f) return;
    try { const up = await api.uploadFile(f, "policies"); await api.updateMyOrg({ policy: { name: f.name, mb: Math.round(f.size / 104857.6) / 10, path: up?.path || null, uploadedAt: new Date().toISOString() } }); await refresh(); toast("Policy file saved."); }
    catch (e: any) { toast(e.userMessage || e.message, { tone: "error" }); }
  };
  return (
    <Card>
      <CardHeader title="Your sponsorship policy" sub="The file AI read for your listing. Only your team sees it." />
      <CardSection className="flex flex-wrap items-center gap-4">
        <Icon name="file" className="text-muted" />
        <span className="flex-1">{p?.name ? <><b>{p.name}</b> <span className="text-sm text-muted">{p.pages ? `· ${p.pages} pages` : ""}</span></> : <span className="text-muted">No file yet</span>}</span>
        <Button variant="secondary" icon="upload" onClick={upload}>{p?.name ? "Replace" : "Upload"}</Button>
        <Button variant="ghost" href="/my-listing?again=1">Refill my listing from it</Button>
      </CardSection>
    </Card>
  );
}

