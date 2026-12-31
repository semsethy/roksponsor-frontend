"use client";
import { use } from "react";
import { Guard } from "@/components/layout/Guard";
import { Invite } from "@/components/account/Invite";
export default function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = use(params); return <Guard role="organizer"><Invite id={id} /></Guard>; }
