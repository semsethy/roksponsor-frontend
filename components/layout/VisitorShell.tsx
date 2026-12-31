"use client";
/* The signed-out frame: header (logo, links, Sign in, Sign up free) and the footer. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { VISITOR_LINKS } from "@/lib/nav";
import { Button, Icon, cx } from "@/components/ui";
import { useSignIn } from "@/components/auth/SignIn";

export function VisitorShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <VisitorHeader />
      <main id="main" className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export function Wrap({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <div className={cx("mx-auto w-full max-w-page px-4 sm:px-8", className)}>{children}</div>;
}

function VisitorHeader() {
  const path = usePathname();
  const signIn = useSignIn();
  const [menu, setMenu] = useState(false);
  const role = path.startsWith("/find-events") || path.startsWith("/event") ? "sponsor" : "organizer";
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/95 backdrop-blur">
      <Wrap className="flex h-[72px] items-center gap-8">
        <Link href="/" className="flex items-center gap-3" aria-label="RokSponsor home">
          <span className="grid size-[34px] place-items-center rounded-[10px] bg-brand text-white"><Icon name="logo" size={18} /></span>
          <span className="font-display text-xl font-semibold">RokSponsor</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
          {VISITOR_LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined} className={cx("text-[15px] hover:text-ink", path === l.href ? "font-semibold text-ink" : "text-muted")}>{l.label}</Link>
          ))}
        </nav>
        <span className="flex-1" />
        <button type="button" onClick={() => signIn({ back: path })} className="hidden text-[15px] font-semibold hover:underline sm:block">Sign in</button>
        <Button size="md" onClick={() => signIn({ role, back: path })}>Sign up free</Button>
        <button type="button" className="grid size-10 place-items-center rounded-full hover:bg-soft md:hidden" aria-label="Menu" aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name={menu ? "x" : "menu"} size={22} /></button>
      </Wrap>
      {menu && (
        <nav className="border-t border-line bg-white px-4 py-2 md:hidden" aria-label="Main">
          {VISITOR_LINKS.map((l) => <Link key={l.href} href={l.href} onClick={() => setMenu(false)} className="block py-3 text-[15px]">{l.label}</Link>)}
          <button type="button" onClick={() => { setMenu(false); signIn({ back: path }); }} className="block py-3 font-semibold">Sign in</button>
        </nav>
      )}
    </header>
  );
}

function Footer() {
  const cols: [string, [string, string][]][] = [
    ["Organizers", [["/#how", "How it works"], ["/find", "Find sponsors"], ["/pricing/organizers", "Pricing"]]],
    ["Sponsors", [["/find-events", "Find events"], ["/pricing/sponsors", "Plans"], ["/help", "Help"]]],
    ["Company", [["/help", "About"], ["/pricing", "Pricing"], ["/help", "Help"], ["mailto:hello@roksponsor.com", "Contact"]]],
  ];
  return (
    <footer className="mt-16 border-t border-line bg-white">
      <Wrap className="grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="flex flex-col items-start gap-3">
          <b className="font-display text-lg">RokSponsor</b>
          <p className="max-w-xs text-sm text-muted">Event sponsorship for Cambodia. AI does the paperwork; people make the events.</p>
        </div>
        {cols.map(([t, links]) => (
          <div key={t} className="flex flex-col gap-2 text-sm">
            <b className="mb-1">{t}</b>
            {links.map(([h, l]) => <Link key={l + h} href={h} className="text-muted hover:text-ink">{l}</Link>)}
          </div>
        ))}
      </Wrap>
      <Wrap className="flex flex-wrap justify-between gap-3 border-t border-line py-5 text-sm text-muted">
        <span>© {new Date().getFullYear()} RokSponsor · Made in Phnom Penh</span>
        <span className="flex gap-5"><Link href="/help">Privacy</Link><Link href="/help">Terms</Link><a href="https://t.me/roksponsor">Telegram</a></span>
      </Wrap>
    </footer>
  );
}
