"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { Onboarding, landingFor } from "@/components/auth/SignIn";
import { VisitorShell } from "@/components/layout/VisitorShell";

export default function Page() {
  const { session } = useSession();
  const router = useRouter();
  useEffect(() => { if (!session) router.replace("/signin"); else if (!session.needsOnboarding) router.replace(landingFor(session)); }, [session, router]);
  if (!session?.needsOnboarding) return null;
  return <VisitorShell><div className="px-4 py-12"><Onboarding /></div></VisitorShell>;
}
