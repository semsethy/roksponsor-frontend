"use client";
import { Guard } from "@/components/layout/Guard";
import { EventAdd } from "@/components/events/EventAdd";
export default function Page() { return <Guard role="organizer"><EventAdd /></Guard>; }
