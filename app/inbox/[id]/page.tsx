"use client";
import { use } from "react";
import { Guard } from "@/components/layout/Guard";
import { RequestDetail } from "@/components/request/RequestDetail";
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <Guard role="sponsor"><RequestDetail id={id} /></Guard>;
}
