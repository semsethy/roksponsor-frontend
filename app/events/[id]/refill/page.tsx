"use client";
import { use } from "react";
import { Guard } from "@/components/layout/Guard";
import { EventAdd } from "@/components/events/EventAdd";
export default function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = use(params); return <Guard role="organizer"><EventAdd id={id} /></Guard>; }
