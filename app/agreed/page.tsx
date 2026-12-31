"use client";
import { Guard } from "@/components/layout/Guard";
import { RequestsPage } from "@/components/requests/RequestsPage";
export default function Page() { return <Guard role="organizer"><RequestsPage view="agreed" /></Guard>; }
