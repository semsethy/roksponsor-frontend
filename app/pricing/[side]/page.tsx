"use client";
import { use } from "react";
import { PublicPage } from "@/components/layout/PublicPage";
import { Pricing } from "@/components/visit/Pricing";
export default function Page({ params }: { params: Promise<{ side: string }> }) { const { side } = use(params); return <PublicPage><Pricing side={side === "sponsors" ? "sponsor" : "org"} /></PublicPage>; }
