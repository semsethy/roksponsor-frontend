"use client";
/* The signed-in frame: top bar (logo, search, Workspace / Find tabs, credits or budget, notifications, account menu),
   the side menu on wide screens and a dock along the bottom on phones. It loads what every signed-in page shares
   (requests, notifications, wallet, events…) once, and pages read it with useWorkspace(). */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import * as api from "@/lib/api";
import { load, topProps } from "@/lib/views";
import { NAV, isOn } from "@/lib/nav";
import { useData, useSession } from "@/lib/session";
import { Icon, Logo, Initials, cx } from "@/components/ui";

const WorkspaceCtx = createContext<any>(null);
/* everything the shell loaded: { session, sponsor, requests, notes, wallet, billing, budget, events, drafts, invites, org, user } */
export const useWorkspace = () => useContext(WorkspaceCtx);

export function AppShell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  const { session } = useSession();
  const path = usePathname();
  const { data: d, reload } = useData(() => load(session), [session?.user?.id]);
  const [folded, setFolded] = useState(false);
  useEffect(() => { try { setFolded(localStorage.getItem("rs.side") === "folded"); } catch { /* private mode */ } }, []);
  const fold = () => { setFolded((f) => { try { localStorage.setItem("rs.side", f ? "open" : "folded"); } catch { /* */ } return !f; }); };

  const role = session!.user.role;
  const nav = NAV[role];
  const top = d ? topProps(d) : null;
  const counts = d ? {
    turn: d.requests.filter((r: any) => (d.sponsor ? ["sent", "opened"] : ["talking"]).includes(r.status)).length,
    offers: d.requests.filter((r: any) => r.status === "talking").length,
  } : { turn: 0, offers: 0 };
  const onFind = path === nav.find.href || path.startsWith(nav.find.href + "/") || (role === "organizer" ? path.startsWith("/listing") : path.startsWith("/event/"));

  return (
    <WorkspaceCtx.Provider value={d ? { ...d, reload } : null}>
      <div className="min-h-dvh bg-page">
        <TopBar role={role} top={top} onFind={onFind} org={session!.org} user={session!.user} />
        <div className="flex">
          {!wide && <aside aria-label="Workspace menu" className={cx("sticky top-[72px] hidden h-[calc(100dvh-72px)] shrink-0 flex-col gap-1 overflow-y-auto px-3 py-5 lg:flex", folded ? "w-[76px]" : "w-[248px]")}>
            <div className={cx("mb-3 flex items-center gap-3 px-2", folded && "justify-center")}>
              {!folded && (role === "sponsor" ? <Logo org={session!.org} size={32} /> : <Initials name={session!.org?.name} size={32} className="border border-line bg-white" />)}
              {!folded && <span className="min-w-0 flex-1 text-sm font-semibold leading-5">{session!.org?.name}</span>}
              <button type="button" onClick={fold} aria-label={folded ? "Open the menu" : "Fold the menu"} aria-expanded={!folded} className="grid size-9 place-items-center rounded-[10px] text-muted hover:bg-white">
                <Icon name="panel" size={20} />
              </button>
            </div>
            <nav aria-label="Workspace" className="flex flex-col gap-1">
              {nav.groups.map((g, i) => (
                <div key={i} className={cx("flex flex-col gap-1", i > 0 && "mt-3 border-t border-line pt-4")}>
                  {g.map((m) => {
                    const on = isOn(path, m), n = m.count ? counts[m.count] : 0;
                    return (
                      <Link key={m.href} href={m.href} aria-current={on ? "page" : undefined} title={folded ? m.label : undefined}
                        className={cx("flex min-h-11 items-center gap-3 rounded-control px-3 text-[15px] transition-colors",
                          on ? "border border-line bg-white font-semibold text-brand-text shadow-[0_1px_2px_rgba(15,26,22,.05)]" : "text-ink hover:bg-white/70", folded && "justify-center px-0")}>
                        <Icon name={m.icon} size={20} />
                        {!folded && <span className="flex-1">{m.label}</span>}
                        {!folded && n > 0 && <span className="grid size-6 place-items-center rounded-full bg-brand text-[13px] font-semibold text-white" aria-label={`${n} wait for you`}>{n}</span>}
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </aside>}
          <main id="main" className={cx("min-w-0 flex-1 bg-canvas px-4 pb-28 pt-6 sm:px-6 lg:pb-12 lg:pt-8", !wide && "rounded-tl-[24px] border-l border-t border-line")}>
            <div className={cx("mx-auto", wide ? "max-w-page" : "max-w-[1040px]")}>{children}</div>
          </main>
        </div>
        <Dock role={role} counts={counts} path={path} />
      </div>
    </WorkspaceCtx.Provider>
  );
}

function TopBar({ role, top, onFind, org, user }: any) {
  const nav = NAV[role as "organizer" | "sponsor"];
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<null | "bell" | "menu">(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(null); };
    document.addEventListener("mousedown", away); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);
  const sponsor = role === "sponsor";
  const money = sponsor ? (top?.money || "Plan and budget") : top ? `${top.left} ${top.left === 1 ? "request" : "requests"} left` : "";
  const unread = top?.news?.some((n: any) => n.on);
  const signOut = async () => { setOpen(null); await api.signOut(); router.push("/"); };
  const menu = sponsor
    ? [["/company", "Company and team", "building"], ["/plan", "Plan and billing", "card"], ["/my-listing", "My listing", "store"]]
    : [["/profile", "Profile", "user"], ["/credits", "Credits", "card"], ["/events", "My events", "calendar"]];

  return (
    <header className="sticky top-0 z-40 flex h-[72px] items-center gap-4 bg-page px-4 sm:px-6">
      <Link href={nav.home} className="flex shrink-0 items-center gap-3 lg:w-[224px]" aria-label="RokSponsor home">
        <span className="grid size-[34px] place-items-center rounded-[10px] bg-brand text-white"><Icon name="logo" size={18} /></span>
        <span className="hidden font-display text-xl font-semibold sm:inline">RokSponsor</span>
      </Link>
      <form role="search" className="relative hidden w-full max-w-[360px] md:block" onSubmit={(e) => { e.preventDefault(); router.push(`${nav.find.href}${q ? `?q=${encodeURIComponent(q)}` : ""}`); }}>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={nav.find.search} aria-label={nav.find.search}
          className="h-12 w-full rounded-full border border-line-strong bg-white pl-5 pr-14 text-[15px] placeholder:text-muted focus:border-brand focus:outline-none" />
        <button type="submit" aria-label="Search" className="absolute right-1.5 top-1.5 grid size-9 place-items-center rounded-full bg-brand text-white hover:bg-brand-text"><Icon name="search" size={18} /></button>
      </form>
      <nav aria-label="Main" className="hidden h-full items-stretch gap-6 sm:flex">
        {[[nav.home, "Workspace", !onFind], [nav.find.href, nav.find.label, onFind]].map(([href, label, on]: any) => (
          <Link key={href} href={href} aria-current={on ? "page" : undefined}
            className={cx("relative flex items-center text-[15px]", on ? "font-semibold text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:rounded-t after:bg-brand" : "text-muted hover:text-ink")}>
            {label}
          </Link>
        ))}
      </nav>
      <span className="flex-1" />
      <div ref={ref} className="relative flex items-center gap-2 sm:gap-4">
        {money && (
          <Link href={sponsor ? "/plan" : "/credits"} className="hidden items-center gap-2 text-sm font-semibold hover:underline sm:flex">
            {!sponsor && <Icon name="card" size={18} className="text-brand" />}{money}
          </Link>
        )}
        <button type="button" onClick={() => { setOpen(open === "bell" ? null : "bell"); if (unread) api.markNotificationsRead().catch(() => {}); }}
          aria-label={unread ? "Notifications, new ones" : "Notifications"} aria-expanded={open === "bell"}
          className="relative grid size-11 place-items-center rounded-full bg-white text-ink hover:bg-soft">
          <Icon name="bell" size={20} />
          {unread && <span className="absolute right-[11px] top-[10px] size-2.5 rounded-full border-2 border-white bg-[#d4532b]" />}
        </button>
        <button type="button" onClick={() => setOpen(open === "menu" ? null : "menu")} aria-label="Account menu" aria-expanded={open === "menu"} className="flex items-center gap-2 rounded-full">
          {sponsor ? <Logo org={org} size={44} className="rounded-full" /> : <Initials name={org?.name} size={44} />}
          <Icon name="chevron-down" size={16} className="hidden text-muted sm:block" />
        </button>

        {open === "bell" && (
          <div role="dialog" aria-label="Notifications" className="anim-in absolute right-0 top-14 w-[360px] max-w-[calc(100vw-32px)] rounded-card border border-line bg-white p-2 shadow-pop">
            <p className="px-3 py-2 font-display text-lg font-semibold">Notifications</p>
            {top?.news?.length ? top.news.map((n: any, i: number) => (
              <Link key={i} href={n.href} onClick={() => setOpen(null)} className="flex items-start gap-3 rounded-[10px] px-3 py-2.5 hover:bg-soft">
                {n.img ? <Logo src={n.img} size={36} /> : <Initials name={n.tr} size={36} />}
                <span className="min-w-0 flex-1"><span className="block text-sm leading-5">{n.t}</span><span className="text-[13px] text-muted">{n.d}</span></span>
                {n.on && <span className="mt-1.5 size-2 rounded-full bg-brand" aria-label="New" />}
              </Link>
            )) : (
              <div className="flex items-center gap-3 px-3 py-4 text-sm"><Icon name="bell" className="text-muted" /><span><b>Nothing new yet</b><br /><span className="text-muted">Updates on your requests show here, and by email.</span></span></div>
            )}
          </div>
        )}
        {open === "menu" && (
          <div role="menu" className="anim-in absolute right-0 top-14 w-[280px] rounded-card border border-line bg-white p-2 shadow-pop">
            <div className="px-3 py-2"><b className="block">{org?.name}</b><span className="text-sm text-muted">{user?.email}</span></div>
            <div className="my-1 border-t border-line" />
            {menu.map(([href, t, ic]) => (
              <Link key={href} role="menuitem" href={href} onClick={() => setOpen(null)} className="flex min-h-11 items-center gap-3 rounded-[10px] px-3 hover:bg-soft"><Icon name={ic} size={18} className="text-muted" />{t}</Link>
            ))}
            <Link role="menuitem" href="/help" onClick={() => setOpen(null)} className="flex min-h-11 items-center gap-3 rounded-[10px] px-3 hover:bg-soft"><Icon name="info" size={18} className="text-muted" />Help</Link>
            <div className="my-1 border-t border-line" />
            <button role="menuitem" type="button" onClick={signOut} className="flex min-h-11 w-full items-center gap-3 rounded-[10px] px-3 text-left hover:bg-soft"><Icon name="logout" size={18} className="text-muted" />Sign out</button>
          </div>
        )}
      </div>
    </header>
  );
}

/* phones: the main pages along the bottom */
function Dock({ role, counts, path }: any) {
  const nav = NAV[role as "organizer" | "sponsor"];
  const items = [...nav.groups[0].slice(0, 3), { href: nav.find.href, label: role === "sponsor" ? "Events" : "Sponsors", icon: "search" }];
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      {items.map((m: any) => {
        const on = isOn(path, m), n = m.count ? counts[m.count] : 0;
        return (
          <Link key={m.href} href={m.href} aria-current={on ? "page" : undefined} className={cx("relative flex min-h-[60px] flex-1 flex-col items-center justify-center gap-1 text-xs", on ? "font-semibold text-brand-text" : "text-muted")}>
            <Icon name={m.icon} size={22} />{m.label}
            {n > 0 && <span className="absolute left-1/2 top-2 ml-2 grid size-[18px] place-items-center rounded-full bg-brand text-[11px] font-semibold text-white">{n}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
