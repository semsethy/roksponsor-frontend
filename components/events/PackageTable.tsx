"use client";
/* The sponsor packages table (design option B): packages across, what sponsors get down, grouped under headings.
   Each cell is a tick, or a size or amount ("Large", "2 posts"). Up to 10 packages. */
import { useState } from "react";
import { CURRENCIES, newId, aboutUsd } from "@/lib/packages";
import { Button, Icon, Input, Select, Switch, AiTag, cx } from "@/components/ui";

export type Tier = { id: string; name: string; price: string; places: string; inkind: boolean; addon: boolean; note: string; ai?: boolean; page?: number | null };
export type Group = { id: string; h: string; rows: { id: string; t: string; cells: Record<string, string> }[] };
export type Table = { tiers: Tier[]; grid: Group[]; pcur: string; pnote: string };

export function PackageTable({ value, onChange, onRead }: { value: Table; onChange: (t: Table) => void; onRead?: () => void }) {
  const { tiers, grid, pcur, pnote } = value;
  const [editCell, setEditCell] = useState<string | null>(null);
  const set = (patch: Partial<Table>) => onChange({ ...value, ...patch });
  const setTier = (id: string, p: Partial<Tier>) => set({ tiers: tiers.map((t) => (t.id === id ? { ...t, ...p } : t)) });
  const setRow = (gid: string, rid: string, fn: (r: Group["rows"][0]) => Group["rows"][0] | null) =>
    set({ grid: grid.map((g) => (g.id !== gid ? g : { ...g, rows: g.rows.map(fn).filter(Boolean) as Group["rows"] })) });
  const addTier = () => tiers.length < 10 && set({ tiers: [...tiers, { id: newId("p"), name: "", price: "", places: "", inkind: false, addon: false, note: "" }] });
  const delTier = (id: string) => set({ tiers: tiers.filter((t) => t.id !== id), grid: grid.map((g) => ({ ...g, rows: g.rows.map((r) => { const c = { ...r.cells }; delete c[id]; return { ...r, cells: c }; }) })) });
  const addRow = (gid?: string) => {
    const g = gid ? grid.find((x) => x.id === gid) : grid.find((x) => !x.h) || null;
    const row = { id: newId("r"), t: "", cells: {} };
    set({ grid: g ? grid.map((x) => (x.id === g.id ? { ...x, rows: [...x.rows, row] } : x)) : [{ id: newId("g"), h: "", rows: [row] }, ...grid] });
  };
  const addGroup = () => set({ grid: [...grid, { id: newId("g"), h: "New heading", rows: [{ id: newId("r"), t: "", cells: {} }] }] });

  if (!tiers.length) return (
    <div className="flex flex-col items-start gap-3 rounded-card border border-dashed border-line-strong p-6">
      <p className="text-muted">Packages show sponsors what each amount gets them. Most proposals have a table like this.</p>
      <div className="flex flex-wrap gap-2">
        {onRead && <Button variant="secondary" icon="upload" onClick={onRead}>Read packages from a file</Button>}
        <Button variant="secondary" icon="plus" onClick={addTier}>Add a package</Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm"><span className="font-semibold">Prices in</span>
          <Select value={pcur} onChange={(e) => set({ pcur: e.target.value })} className="min-h-10 w-56">{CURRENCIES.map(([c, n]: any) => <option key={c} value={c}>{c} · {n}</option>)}</Select>
        </label>
        <span className="flex-1" />
        {onRead && <Button size="sm" variant="secondary" icon="upload" onClick={onRead}>Read from a file</Button>}
        <Button size="sm" variant="secondary" icon="plus" onClick={addTier} disabled={tiers.length >= 10}>Add a package</Button>
      </div>
      <div className="overflow-x-auto rounded-card border border-line">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="bg-soft align-top">
              <th className="sticky left-0 z-10 w-[240px] bg-soft p-3 text-left font-semibold">Package</th>
              {tiers.map((t) => (
                <th key={t.id} className="min-w-[170px] border-l border-line p-3 text-left font-normal">
                  <div className="flex items-center gap-1">
                    <Input aria-label="Package name" placeholder="Name, e.g. Gold" value={t.name} onChange={(e) => setTier(t.id, { name: e.target.value })} className="min-h-9 px-2.5 font-semibold" />
                    <button type="button" aria-label={`Remove ${t.name || "package"}`} onClick={() => delTier(t.id)} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-white hover:text-danger"><Icon name="x" size={16} /></button>
                  </div>
                  {t.ai && <span className="mt-1 inline-block text-xs text-ai-text">AI{t.page ? ` · p. ${t.page}` : ""}</span>}
                </th>
              ))}
            </tr>
            <tr className="align-top">
              <th className="sticky left-0 z-10 bg-white p-3 text-left font-semibold">Price</th>
              {tiers.map((t) => (
                <td key={t.id} className="border-l border-t border-line p-3">
                  {t.inkind ? <span className="text-muted">In kind</span> : <Input aria-label="Price" inputMode="numeric" placeholder="0" value={t.price} onChange={(e) => setTier(t.id, { price: e.target.value.replace(/[^\d,]/g, "") })} className="min-h-9 px-2.5" />}
                  {t.price && pcur !== "USD" && <span className="mt-1 block text-xs text-muted">{aboutUsd(+t.price.replace(/,/g, ""), pcur)}</span>}
                </td>
              ))}
            </tr>
            <tr className="align-top">
              <th className="sticky left-0 z-10 bg-white p-3 text-left font-semibold">Places and kind</th>
              {tiers.map((t) => (
                <td key={t.id} className="border-l border-t border-line p-3">
                  <Input aria-label="Places" inputMode="numeric" placeholder="Places (any)" value={t.places} onChange={(e) => setTier(t.id, { places: e.target.value.replace(/\D/g, "") })} className="min-h-9 px-2.5" />
                  <label className="mt-2 flex items-center justify-between gap-2"><span>In kind</span><Switch label="In kind" checked={t.inkind} onChange={(v) => setTier(t.id, { inkind: v })} /></label>
                  <label className="mt-2 flex items-center justify-between gap-2"><span>Add-on</span><Switch label="Add-on" checked={t.addon} onChange={(v) => setTier(t.id, { addon: v })} /></label>
                </td>
              ))}
            </tr>
          </thead>
          {grid.map((g) => (
            <tbody key={g.id}>
              <tr className="bg-brand-wash">
                <th colSpan={tiers.length + 1} className="p-2 text-left">
                  <div className="flex items-center gap-2">
                    <Input aria-label="Heading" placeholder="No heading" value={g.h} onChange={(e) => set({ grid: grid.map((x) => (x.id === g.id ? { ...x, h: e.target.value } : x)) })} className="min-h-9 max-w-xs border-transparent bg-transparent px-2 font-semibold hover:border-line-strong" />
                    <button type="button" onClick={() => addRow(g.id)} className="text-xs font-semibold text-brand">+ Row</button>
                  </div>
                </th>
              </tr>
              {g.rows.map((r) => (
                <tr key={r.id} className="align-middle">
                  <th className="sticky left-0 z-10 border-t border-line bg-white p-2 text-left font-normal">
                    <div className="flex items-center gap-1">
                      <Input aria-label="What sponsors get" placeholder="e.g. Logo on the backdrop" value={r.t} onChange={(e) => setRow(g.id, r.id, (x) => ({ ...x, t: e.target.value }))} className="min-h-9 px-2.5" />
                      <button type="button" aria-label="Remove row" onClick={() => setRow(g.id, r.id, () => null)} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-soft hover:text-danger"><Icon name="x" size={14} /></button>
                    </div>
                  </th>
                  {tiers.map((t) => {
                    const has = Object.prototype.hasOwnProperty.call(r.cells, t.id), key = r.id + t.id;
                    const toggle = () => setRow(g.id, r.id, (x) => { const c = { ...x.cells }; if (has) delete c[t.id]; else c[t.id] = ""; return { ...x, cells: c }; });
                    return (
                      <td key={t.id} className="border-l border-t border-line p-2">
                        {editCell === key ? (
                          <Input autoFocus aria-label="Size or amount" value={r.cells[t.id] || ""} onBlur={() => setEditCell(null)} onKeyDown={(e) => e.key === "Enter" && setEditCell(null)}
                            onChange={(e) => setRow(g.id, r.id, (x) => ({ ...x, cells: { ...x.cells, [t.id]: e.target.value } }))} className="min-h-9 px-2.5" />
                        ) : (
                          <div className="flex items-center gap-1">
                            <button type="button" onClick={toggle} aria-pressed={has} aria-label={has ? "Included" : "Not included"} className={cx("grid size-8 place-items-center rounded-[8px] border", has ? "border-brand bg-brand text-white" : "border-line-strong text-transparent hover:border-field")}><Icon name="check" size={16} strokeWidth={3} /></button>
                            {has && <button type="button" onClick={() => setEditCell(key)} className="min-w-0 truncate rounded px-1.5 py-1 text-left text-sm hover:bg-soft">{r.cells[t.id] || <span className="text-muted">size…</span>}</button>}
                          </div>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <button type="button" onClick={() => addRow()} className="flex items-center gap-1.5 font-semibold text-brand"><Icon name="plus" size={16} />Add a row</button>
        <button type="button" onClick={addGroup} className="flex items-center gap-1.5 font-semibold text-brand"><Icon name="plus" size={16} />Add a heading</button>
      </div>
      <label className="flex flex-col gap-1.5 text-sm"><span className="font-semibold">A note for sponsors under the table <span className="font-normal text-muted">(optional)</span></span>
        <Input value={pnote} onChange={(e) => set({ pnote: e.target.value })} placeholder="e.g. Prices include VAT. Packages can be combined." />
      </label>
      {tiers.some((t) => t.ai) && <span className="self-start"><AiTag>Read by AI. Check each package.</AiTag></span>}
    </div>
  );
}
