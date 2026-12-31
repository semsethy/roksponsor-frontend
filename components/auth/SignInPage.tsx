"use client";
/* /signin and /register: the home page with the sign-in pop-up open */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { useSignIn, landingFor } from "@/components/auth/SignIn";
import { VisitorShell } from "@/components/layout/VisitorShell";
import { Home } from "@/components/visit/Home";

export function SignInPage({ role }: { role?: string }) {
  const { session } = useSession();
  const router = useRouter();
  const signIn = useSignIn();
  useEffect(() => {
    if (session) { router.replace(landingFor(session)); return; }
    signIn({ role }).then(() => { if (location.pathname !== "/") history.replaceState(null, "", "/"); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (session) return null;
  return <VisitorShell><Home /></VisitorShell>;
}
