"use client";
import { Guard } from "@/components/layout/Guard";
import { Plan } from "@/components/account/Plan";
export default function Page() { return <Guard role="sponsor"><Plan /></Guard>; }
