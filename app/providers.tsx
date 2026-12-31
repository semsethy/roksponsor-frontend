"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SessionProvider } from "@/lib/session";
import { OverlayProvider } from "@/components/ui";

/* old links were "#/requests/123": send them to the real address "/requests/123" */
function OldLinks() {
  const router = useRouter();
  useEffect(() => {
    const h = location.hash;
    if (h.startsWith("#/") && h.length > 2) router.replace(h.slice(1));
  }, [router]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <OverlayProvider>
      <SessionProvider>
        <OldLinks />
        {children}
      </SessionProvider>
    </OverlayProvider>
  );
}
