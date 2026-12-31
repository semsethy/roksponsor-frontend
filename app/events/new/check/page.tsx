"use client";
import { Guard } from "@/components/layout/Guard";
import { EventForm } from "@/components/events/EventForm";
export default function Page() { return <Guard role="organizer"><EventForm /></Guard>; }
