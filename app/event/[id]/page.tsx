"use client";
import { use } from "react";
import { Guard } from "@/components/layout/Guard";
import { EventDetail } from "@/components/find/EventDetail";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Guard role="sponsor" wide visitor={<EventDetail id={id} visitor />}><EventDetail id={id} /></Guard>;
}
