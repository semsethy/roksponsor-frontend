"use client";
/* Pop-ups and toasts for the whole app.
   const { toast, confirm, open } = useOverlay();
   toast("Saved");  if (await confirm({ title: "Delete?", ok: "Delete", danger: true })) …
   open((close) => <MyDialogBody onDone={close} />, { title: "Invite a teammate" }) */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { cx } from "./cx";

type DialogOpts = { title?: React.ReactNode; wide?: boolean };
type Ctx = {
  toast: (text: React.ReactNode, opts?: { tone?: "ok" | "error"; action?: { label: string; run: () => void } }) => void;
  confirm: (o: { title: React.ReactNode; body?: React.ReactNode; ok?: string; cancel?: string; danger?: boolean }) => Promise<boolean>;
  open: (render: (close: (v?: any) => void) => React.ReactNode, opts?: DialogOpts) => Promise<any>;
};
const OverlayCtx = createContext<Ctx | null>(null);
export const useOverlay = () => {
  const c = useContext(OverlayCtx);
  if (!c) throw new Error("useOverlay outside OverlayProvider");
  return c;
};

type Toast = { id: number; text: React.ReactNode; tone?: string; action?: { label: string; run: () => void } };
type Dlg = { id: number; node: React.ReactNode; opts: DialogOpts; close: (v?: any) => void };

export function OverlayProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [dialogs, setDialogs] = useState<Dlg[]>([]);
  const n = useRef(0);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const toast: Ctx["toast"] = useCallback((text, opts = {}) => {
    const id = ++n.current;
    setToasts((t) => [...t, { id, text, ...opts }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), opts.action ? 7000 : 4200);
  }, []);

  const open: Ctx["open"] = useCallback((render, opts = {}) => new Promise((resolve) => {
    const id = ++n.current;
    const close = (v?: any) => { setDialogs((d) => d.filter((x) => x.id !== id)); resolve(v); };
    setDialogs((d) => [...d, { id, node: render(close), opts, close }]);
  }), []);

  const confirm: Ctx["confirm"] = useCallback((o) => open((close) => (
    <>
      {o.body && <div className="text-muted">{o.body}</div>}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => close(false)}>{o.cancel || "Cancel"}</Button>
        <Button variant={o.danger ? "danger" : "primary"} onClick={() => close(true)} autoFocus>{o.ok || "OK"}</Button>
      </div>
    </>
  ), { title: o.title }).then(Boolean), [open]);

  return (
    <OverlayCtx.Provider value={{ toast, confirm, open }}>
      {children}
      {mounted && createPortal(
        <>
          {dialogs.map((d) => <Dialog key={d.id} {...d} />)}
          <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex flex-col items-center gap-2 px-4" aria-live="polite">
            {toasts.map((t) => (
              <div key={t.id} className={cx("anim-in pointer-events-auto flex max-w-lg items-center gap-3 rounded-card px-4 py-3 text-white shadow-pop", t.tone === "error" ? "bg-danger" : "bg-ink")}>
                <Icon name={t.tone === "error" ? "alert" : "check"} size={18} />
                <span className="min-w-0">{t.text}</span>
                {t.action && <button type="button" className="ml-2 font-semibold underline underline-offset-2" onClick={() => { t.action!.run(); setToasts((x) => x.filter((y) => y.id !== t.id)); }}>{t.action.label}</button>}
              </div>
            ))}
          </div>
        </>, document.body)}
    </OverlayCtx.Provider>
  );
}

function Dialog({ node, opts, close }: Dlg) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", key);
    const f = box.current?.querySelector<HTMLElement>("[autofocus],input,textarea,select,button");
    f?.focus();
    return () => { document.removeEventListener("keydown", key); prev?.focus?.(); };
  }, [close]);
  return (
    <div className="fixed inset-0 z-[60] grid place-items-end bg-ink-strong/40 p-0 sm:place-items-center sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div ref={box} role="dialog" aria-modal="true" className={cx("anim-in max-h-[90vh] w-full overflow-auto rounded-t-panel bg-card p-6 shadow-pop sm:rounded-panel", opts.wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
        <div className="mb-3 flex items-start justify-between gap-4">
          {opts.title ? <h2 className="font-display text-xl font-semibold leading-7">{opts.title}</h2> : <span />}
          <button type="button" aria-label="Close" onClick={() => close()} className="-mr-2 -mt-1 grid size-9 place-items-center rounded-full text-muted hover:bg-soft"><Icon name="x" size={18} /></button>
        </div>
        {node}
      </div>
    </div>
  );
}
