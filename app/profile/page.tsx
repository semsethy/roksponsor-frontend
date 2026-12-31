"use client";
import { Guard } from "@/components/layout/Guard";
import { Profile } from "@/components/account/Profile";
export default function Page() { return <Guard role="organizer"><Profile /></Guard>; }
