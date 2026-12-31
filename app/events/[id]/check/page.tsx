"use client";
import { use } from "react";
import { Guard } from "@/components/layout/Guard";
import { EventForm } from "@/components/events/EventForm";
export default function Page({ params }: { params: Promise<{ id: string }> }) { const { id } = use(params); return <Guard role="organizer"><EventForm id={id} /></Guard>; }
