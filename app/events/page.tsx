"use client";
import { Guard } from "@/components/layout/Guard";
import { MyEvents } from "@/components/events/MyEvents";
export default function Page() { return <Guard role="organizer"><MyEvents /></Guard>; }
