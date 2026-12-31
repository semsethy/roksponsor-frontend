"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { landingFor } from "@/components/auth/SignIn";
import { VisitorShell } from "@/components/layout/VisitorShell";
import { Home } from "@/components/visit/Home";

export default function Page() {
  const { session } = useSession();
  const router = useRouter();
  useEffect(() => { if (session) router.replace(landingFor(session)); }, [session, router]);
  if (session) return null;
  return <VisitorShell><Home /></VisitorShell>;
}
