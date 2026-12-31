"use client";
import { Guard } from "@/components/layout/Guard";
import { FindSponsors } from "@/components/find/FindSponsors";
export default function Page() { return <Guard role="organizer" wide visitor={<FindSponsors visitor />}><FindSponsors /></Guard>; }
