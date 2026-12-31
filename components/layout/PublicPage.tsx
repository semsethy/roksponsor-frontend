"use client";
/* A page anyone can open. Signed out: the visitor frame. Signed in: the app frame, with `app` in place of the
   visitor content when given. */
import { useSession } from "@/lib/session";
import { AppShell } from "./AppShell";
import { VisitorShell } from "./VisitorShell";

export function PublicPage({ children, app }: { children: React.ReactNode; app?: React.ReactNode }) {
  const { session } = useSession();
  if (session && !session.needsOnboarding) return <AppShell wide={!app}>{app || children}</AppShell>;
  return <VisitorShell>{children}</VisitorShell>;
}
