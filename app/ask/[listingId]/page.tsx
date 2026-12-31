"use client";
import { use } from "react";
import { Guard } from "@/components/layout/Guard";
import { AskBuilder } from "@/components/ask/AskBuilder";
export default function Page({ params }: { params: Promise<{ listingId: string }> }) {
  const { listingId } = use(params);
  return <Guard role="organizer"><AskBuilder listingId={listingId} /></Guard>;
}
