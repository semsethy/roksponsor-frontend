"use client";
import { use } from "react";
import { Guard } from "@/components/layout/Guard";
import { ListingDetail } from "@/components/find/ListingDetail";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Guard role="organizer" wide visitor={<ListingDetail id={id} visitor />}><ListingDetail id={id} /></Guard>;
}
