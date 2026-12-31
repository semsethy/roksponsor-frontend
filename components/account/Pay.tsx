"use client";
/* Paying: pick KHQR or card, then the payment. Until a payment provider is connected the backend runs payments in
   test mode: no money moves, and the two buttons stand in for the bank's answer. */
import { useState } from "react";
import * as api from "@/lib/api";
import { Button, Icon, cx } from "@/components/ui";

export function PayBody({ what, label, amount, close }: { what: Record<string, any>; label: string; amount?: number; close: (v?: any) => void }) {
  const [way, setWay] = useState<"khqr" | "card">("khqr");
  const [p, setP] = useState<any>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const start = async () => {
    setBusy("start"); setErr("");
    try { setP(await api.createPayment({ ...what, way })); } catch (e: any) { setErr(e.userMessage || e.message || "That didn't start. Try again."); }
    finally { setBusy(null); }
  };
  const answer = async (ok: boolean) => {
    setBusy(String(ok));
    try { const out = await api.testPayment(p.id, ok); setP(out); if (out.status === "paid") setTimeout(() => close(out), 900); }
    catch (e: any) { setErr(e.userMessage || e.message); } finally { setBusy(null); }
  };
  if (p?.status === "paid") return <p className="flex items-center gap-2 py-4 font-semibold text-brand-text"><Icon name="check" />Paid. Receipt {p.receipt}.</p>;
  return (
    <div className="flex flex-col gap-4">
      <p className="flex items-baseline justify-between"><span>{label}</span><b className="font-display text-2xl">{p ? `$${p.amount.toLocaleString("en-US")}` : amount != null ? `$${amount.toLocaleString("en-US")}` : ""}</b></p>
      {!p ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            {([["khqr", "KHQR", "Any Cambodian bank app"], ["card", "Card", "Visa or Mastercard"]] as const).map(([id, t, s]) => (
              <button key={id} type="button" onClick={() => setWay(id)} aria-pressed={way === id} className={cx("flex flex-col items-start rounded-card border p-4 text-left", way === id ? "border-brand bg-brand-wash ring-2 ring-brand/15" : "border-line-strong")}><b>{t}</b><span className="text-sm text-muted">{s}</span></button>
            ))}
          </div>
          <Button size="lg" loading={busy === "start"} onClick={start}>{amount != null ? `Pay $${amount.toLocaleString("en-US")}` : "Continue"}</Button>
        </>
      ) : (
        <div className="flex flex-col gap-3 rounded-card border border-warn-line bg-warn-tint p-4">
          <b className="flex items-center gap-2 text-warn"><Icon name="info" size={18} />Test mode: no money moves</b>
          <p className="text-sm">Payments aren't connected to a bank yet. Pick what the bank would answer.</p>
          {p.status === "failed" && <p className="text-sm font-semibold text-danger">The payment didn't go through. Try again.</p>}
          <div className="flex flex-wrap gap-2"><Button loading={busy === "true"} onClick={() => answer(true)}>Paid</Button><Button variant="secondary" loading={busy === "false"} onClick={() => answer(false)}>Failed</Button></div>
        </div>
      )}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </div>
  );
}
