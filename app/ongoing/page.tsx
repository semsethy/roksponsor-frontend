"use client";
/* the old "On-going" list is now Agreed and reports */
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
export default function Page() { const { session } = useSession(); const r = useRouter(); useEffect(() => { r.replace(session?.user.role === "sponsor" ? "/deals" : "/agreed"); }, [session, r]); return null; }
