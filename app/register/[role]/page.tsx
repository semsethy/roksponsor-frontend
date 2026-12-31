"use client";
import { use } from "react";
import { SignInPage } from "@/components/auth/SignInPage";
export default function Page({ params }: { params: Promise<{ role: string }> }) {
  const { role } = use(params);
  return <SignInPage role={role === "sponsor" ? "sponsor" : "organizer"} />;
}
