"use client";
import { Guard } from "@/components/layout/Guard";
import { useSession } from "@/lib/session";
import { OrgDashboard } from "@/components/dashboard/OrgDashboard";
import { SpDashboard } from "@/components/dashboard/SpDashboard";

function Dashboard() { const { session } = useSession(); return session?.user.role === "sponsor" ? <SpDashboard /> : <OrgDashboard />; }
export default function Page() { return <Guard><Dashboard /></Guard>; }
