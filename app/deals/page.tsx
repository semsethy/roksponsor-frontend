"use client";
import { Guard } from "@/components/layout/Guard";
import { RequestsPage } from "@/components/requests/RequestsPage";
export default function Page() { return <Guard role="sponsor"><RequestsPage view="agreed" /></Guard>; }
