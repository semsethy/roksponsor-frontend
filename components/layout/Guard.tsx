"use client";
/* Who may see a page. Wrap a page (or a group's layout) in it:
   <Guard role="organizer">…</Guard>           signed-in organizers only; others go to their own home
   <Guard visitor={<VisitSponsors />}>…</Guard> signed-out people see the visitor version of the same address */
import { Suspense, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { AppShell } from "./AppShell";
import { VisitorShell } from "./VisitorShell";
import { PageSkeleton } from "@/components/ui";

export function Guard({ role = "any", visitor, bare, wide, children }: { role?: "organizer" | "sponsor" | "any"; visitor?: React.ReactNode; bare?: boolean; wide?: boolean; children: React.ReactNode }) {
  const { session } = useSession();
  const router = useRouter();
  const path = usePathname();
  const wrong = session && !session.needsOnboarding && role !== "any" && session.user.role !== role;
  useEffect(() => {
    if (!session && !visitor) { try { sessionStorage.setItem("rs.backTo", path); } catch { /* */ } router.replace("/signin"); }
    else if (session?.needsOnboarding) router.replace("/welcome");
    else if (wrong) router.replace("/dashboard");
  }, [session, visitor, wrong, path, router]);

  if (!session) return visitor ? <VisitorShell><Suspense>{visitor}</Suspense></VisitorShell> : null;
  if (session.needsOnboarding || wrong) return null;
  if (bare) return <Suspense>{children}</Suspense>;
  return <AppShell wide={wide}><Suspense fallback={<PageSkeleton />}>{children}</Suspense></AppShell>;
}

/* inside a page: show the skeleton until the shell's shared data is in */
export function Loading() { return <PageSkeleton />; }
