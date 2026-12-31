"use client";
/* The signed-in person for every page, and a small hook to load a page's data.
   const { session } = useSession();                       // null when signed out
   const { data, error, loading, reload } = useData(() => api.listMyRequests(), []); */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import * as api from "@/lib/api";
import { BootScreen } from "@/components/layout/BootScreen";
import { ErrorBox } from "@/components/ui/States";

export type Session = { user: { id: string; name: string; email: string; role: "organizer" | "sponsor"; currency?: string; [k: string]: any }; org: any; needsOnboarding?: boolean; [k: string]: any } | null;
type Ctx = { session: Session; ready: boolean; refresh: () => Promise<void>; version: number };
const SessionCtx = createContext<Ctx>({ session: null, ready: false, refresh: async () => {}, version: 0 });
export const useSession = () => useContext(SessionCtx);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<{ session: Session; ready: boolean; error?: any; version: number }>({ session: null, ready: false, version: 0 });
  const load = useCallback(async () => {
    try {
      await api.ready();
      const s = await api.getSession();
      setState((p) => ({ session: s, ready: true, version: p.version + 1 }));
    } catch (error) { setState((p) => ({ ...p, ready: true, error })); }
  }, []);
  useEffect(() => {
    load();
    let off: any;
    api.ready().then(() => { off = api.onChange(() => load()); }).catch(() => {});
    return () => { if (typeof off === "function") off(); };
  }, [load]);

  if (!state.ready) return <BootScreen />;
  if (state.error && !state.session) return <div className="mx-auto max-w-lg p-6 pt-24"><ErrorBox error={state.error} onRetry={() => location.reload()} /></div>;
  return <SessionCtx.Provider value={{ session: state.session, ready: state.ready, refresh: load, version: state.version }}>{children}</SessionCtx.Provider>;
}

/* Loads data for a page and reloads it when the backend says something changed (a new offer, a reply…). */
export function useData<T>(loader: () => Promise<T>, deps: any[] = []) {
  const { version } = useSession();
  const [st, setSt] = useState<{ data?: T; error?: any; loading: boolean }>({ loading: true });
  const run = useRef(0);
  const reload = useCallback(async () => {
    const id = ++run.current;
    setSt((s) => ({ ...s, loading: true }));
    try { const data = await loader(); if (id === run.current) setSt({ data, loading: false }); }
    catch (error) { if (id === run.current) setSt((s) => ({ ...s, error, loading: false })); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload, version]);
  return { ...st, reload, setData: (data: T) => setSt({ data, loading: false }) };
}
