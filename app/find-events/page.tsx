"use client";
import { Guard } from "@/components/layout/Guard";
import { FindEvents } from "@/components/find/FindEvents";
export default function Page() { return <Guard role="sponsor" wide visitor={<FindEvents visitor />}><FindEvents /></Guard>; }
