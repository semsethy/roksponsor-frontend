"use client";
import { Guard } from "@/components/layout/Guard";
import { MyListing } from "@/components/listing/MyListing";
export default function Page() { return <Guard role="sponsor"><MyListing /></Guard>; }
