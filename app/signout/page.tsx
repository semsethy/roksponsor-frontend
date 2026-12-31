"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import * as api from "@/lib/api";
export default function Page() { const r = useRouter(); useEffect(() => { api.signOut().finally(() => r.replace("/")); }, [r]); return null; }
