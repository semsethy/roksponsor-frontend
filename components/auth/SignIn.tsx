"use client";
/* Sign in or sign up: Google only, plus the demo accounts when this site has them. A new person then answers two
   quick things on /welcome. useSignIn() opens it as a pop-up from any page. */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import * as api from "@/lib/api";
import { Button, Icon, Logo, useOverlay, Field, Input } from "@/components/ui";
import { useSession } from "@/lib/session";
import { PRICING } from "@/lib/config";

export const landingFor = (s: any) => (s?.needsOnboarding ? "/welcome" : s?.user?.role === "sponsor" ? "/find-events" : "/find");
const remember = (k: string, v?: string | null) => { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch { /* private mode */ } };
export const takeBackTo = () => { try { const v = sessionStorage.getItem("rs.backTo"); sessionStorage.removeItem("rs.backTo"); return v; } catch { return null; } };

const G = (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

export function SignInBody({ role, onDone }: { role?: string; onDone: (s?: any) => void }) {
  const [demos, setDemos] = useState<any[]>([]);
  const [all, setAll] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => { if (role) remember("rs.signupRole", role); api.listDemoAccounts().then(setDemos).catch(() => {}); }, [role]);
  const shown = all ? demos : [demos.find((a) => a.role === "organizer"), demos.find((a) => a.role === "sponsor")].filter(Boolean);

  const google = async () => {
    setErr(""); setBusy("google");
    try { await api.signInWithGoogle({ role }); } catch (e: any) { setErr(e.userMessage || "Couldn't open Google sign-in. Try again."); setBusy(null); }
  };
  const demo = async (id: string) => {
    setErr(""); setBusy(id);
    try { const s = await api.signInDemo(id); onDone(s); } catch (e: any) { setErr(e.userMessage || "That demo account isn't available."); setBusy(null); }
  };
  return (
    <div className="flex flex-col gap-4">
      <p className="text-muted">With your Google account. Free, no card.</p>
      <Button variant="secondary" size="lg" className="w-full" onClick={google} loading={busy === "google"}>{busy !== "google" && G}{busy === "google" ? "Opening Google…" : "Continue with Google"}</Button>
      <p className="text-center text-sm text-muted">New here or coming back, it’s the same button. No password to remember.</p>
      {err && <p role="alert" className="rounded-control bg-danger-tint px-3 py-2 text-sm text-danger">{err}</p>}
      {shown.length > 0 && (
        <div className="flex flex-col gap-2 rounded-card border border-line bg-soft p-3">
          <div className="flex items-center justify-between px-1"><b>Try the demo</b><span className="rounded-full bg-warn-tint px-2.5 py-0.5 text-xs font-semibold text-warn">Demo data</span></div>
          {shown.map((a) => (
            <button key={a.userId} type="button" onClick={() => demo(a.userId)} disabled={!!busy}
              className="flex items-center gap-3 rounded-control border border-line bg-white px-3 py-2.5 text-left hover:border-field disabled:opacity-60">
              <Logo org={{ name: a.orgName, color: a.color, mark: a.mark }} size={36} />
              <span className="min-w-0 flex-1"><b className="block text-sm">{a.role === "sponsor" ? "Sponsor" : "Organizer"} · {a.orgName}</b><span className="text-sm text-muted">{a.name}</span></span>
              <Icon name={busy === a.userId ? "clock" : "arrow-right"} size={18} />
            </button>
          ))}
          {!all && demos.length > 2 && <button type="button" onClick={() => setAll(true)} className="self-start px-1 text-sm font-semibold text-brand underline underline-offset-2">More demo accounts</button>}
        </div>
      )}
      <p className="text-center text-xs text-muted">By continuing you agree to the Terms and the Privacy Policy.</p>
    </div>
  );
}

/* const signIn = useSignIn(); signIn({ role: "sponsor", back: "/event/123" }) */
export function useSignIn() {
  const { open, toast } = useOverlay();
  const router = useRouter();
  const { refresh } = useSession();
  return async ({ role, back }: { role?: string; back?: string } = {}) => {
    if (back) remember("rs.backTo", back);
    const s = await open((close) => <SignInBody role={role} onDone={close} />, { title: "Sign in or sign up" });
    if (!s) return;
    await refresh();
    toast(`Signed in as ${s.org?.name || s.user?.name} (demo).`);
    router.push(s.needsOnboarding ? "/welcome" : takeBackTo() || landingFor(s));
  };
}

/* the first time only: organizer or sponsor, the organization's name and your name */
export function Onboarding() {
  const { session, refresh } = useSession();
  const router = useRouter();
  const { toast } = useOverlay();
  const [role, setRole] = useState<string>(() => { try { return sessionStorage.getItem("rs.signupRole") || ""; } catch { return ""; } });
  const [org, setOrg] = useState("");
  const [name, setName] = useState(session?.user?.name || "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const sp = role === "sponsor";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    if (!role) return setErr("Pick one: organizer or sponsor.");
    if (!org.trim()) return setErr(sp ? "Add your company's name." : "Add your organization's name.");
    setBusy(true);
    try {
      const s = await api.completeSignup({ role, orgName: org, name });
      await refresh();
      toast(`Welcome to RokSponsor, ${String(s.user.name || "").split(" ")[0]}.`);
      router.push(takeBackTo() || landingFor(s));
    } catch (x: any) { setErr(x.userMessage || "Couldn't finish setting up. Try again."); setBusy(false); }
  };
  const pick = (r: string, title: string, sub: string) => (
    <label className={"flex cursor-pointer flex-col gap-1 rounded-card border p-4 " + (role === r ? "border-brand bg-brand-wash ring-2 ring-brand/15" : "border-line-strong bg-white hover:border-field")}>
      <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
      <b>{title}</b><span className="text-sm text-muted">{sub}</span>
    </label>
  );
  return (
    <form onSubmit={submit} noValidate className="mx-auto flex max-w-lg flex-col gap-5 rounded-panel border border-line bg-white p-6 shadow-panel sm:p-8">
      <div>
        <h1 className="font-display text-[28px] font-semibold leading-9">Welcome{session?.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""}! Tell us about you</h1>
        <p className="mt-1 text-muted">Asked once{session?.user?.email ? <>, for <b>{session.user.email}</b></> : null}. You can change it later in your profile.</p>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">What do you want to do?</legend>
        <div className="grid gap-3 sm:grid-cols-2">{pick("organizer", "I organize events", "I'm looking for sponsors.")}{pick("sponsor", "I sponsor events", "We give cash, products or services.")}</div>
      </fieldset>
      <Field label={sp ? "Company name" : role ? "Organization name" : "Organization or company name"}>
        <Input value={org} onChange={(e) => setOrg(e.target.value)} autoComplete="organization" placeholder={sp ? "e.g. Kampot Pepper Co." : "e.g. Mekong Youth Network"} />
      </Field>
      <Field label="Your name"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
      {err && <p role="alert" className="rounded-control bg-danger-tint px-3 py-2 text-sm text-danger">{err}</p>}
      <Button type="submit" variant="dark" size="lg" loading={busy}>{sp ? "Continue to Find events" : role ? "Continue to Find sponsors" : "Continue"}</Button>
      <p className="text-center text-sm text-muted">Organizers start with {PRICING.credits.welcome} free credits. Receiving requests is free for sponsors.</p>
      <button type="button" className="self-center text-sm font-semibold text-brand underline underline-offset-2" onClick={async () => { await api.signOut(); router.push("/"); }}>Use a different Google account</button>
    </form>
  );
}
