"use client";
import { PublicPage } from "@/components/layout/PublicPage";
import { Help } from "@/components/visit/Help";
export default function Page() { return <PublicPage app={<Help inApp />}><Help /></PublicPage>; }
