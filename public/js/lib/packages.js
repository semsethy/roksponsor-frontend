/* js/lib/packages.js: an event's sponsor packages. Every organizer lays them out differently, so a package can have a
   price in any currency (or none: in kind, or "on request"), a number of places, be an add-on, and give benefits that
   each have a detail for this package ("Large", "5 seconds") and a heading ("Phase II: Battle Zone"). Pure helpers, no DOM. */

export const CURRENCIES = [["USD", "US dollars"], ["KHR", "Riel"], ["SGD", "Singapore dollars"], ["THB", "Thai baht"], ["VND", "Vietnamese dong"],
  ["MYR", "Malaysian ringgit"], ["IDR", "Indonesian rupiah"], ["PHP", "Philippine pesos"], ["LAK", "Lao kip"], ["EUR", "Euros"], ["GBP", "British pounds"],
  ["JPY", "Japanese yen"], ["KRW", "Korean won"], ["CNY", "Chinese yuan"], ["AUD", "Australian dollars"]];
/* roughly what one US dollar buys: only for "about $…" next to another currency (keep in step with rules.USD_RATES) */
const RATES = { USD: 1, KHR: 4020, SGD: 1.35, THB: 34, VND: 26000, MYR: 4.3, IDR: 16500, PHP: 58, LAK: 21800, MMK: 2100, EUR: 0.86, GBP: 0.75, JPY: 155, KRW: 1450, CNY: 7.15, HKD: 7.8, TWD: 31, INR: 88, AUD: 1.52, NZD: 1.72, CAD: 1.38 };

const DASH = /^(.*\S)\s+[-–—]\s+(\S.{0,40})$/;
const clean = (t) => String(t || "").replace(/^\s*[-•*·▪✓✔]\s*/, "").trim();

/* benefits → the text the organizer edits */
export function benLines(benefits) {
  const out = [];
  let group = "";
  /* lines with no heading go first: after a heading, every line belongs to it */
  const all = (benefits || []).map((b) => (typeof b === "string" ? { label: b } : b || {}));
  for (const x of [...all.filter((b) => !b.group), ...all.filter((b) => b.group)]) {
    const g = String(x.group || "").trim();
    if (g !== group) { if (g) { if (out.length) out.push(""); out.push(g + ":"); } group = g; }
    if (x.label) out.push(x.label + (x.detail ? " - " + x.detail : ""));
  }
  return out.join("\n");
}
/* the text → benefits. "Post event:" starts a heading; "Break TVC - 5 seconds" has a detail. */
export function parseBens(text) {
  const out = [];
  let group = "";
  for (const raw of String(text || "").split("\n")) {
    const line = clean(raw);
    if (!line) continue;
    if (/:$/.test(line) && !DASH.test(line)) { group = line.replace(/:+$/, "").trim(); continue; }
    const m = DASH.exec(line);
    const label = m ? m[1].trim() : line, detail = m ? m[2].trim() : "";
    out.push({ label, ...(detail ? { detail } : {}), ...(group ? { group } : {}) });
  }
  return out;
}

export const money = (n, cur = "USD") => {
  const v = Math.round(+n || 0).toLocaleString("en-US");
  return !cur || cur === "USD" ? "$" + v : `${cur} ${v}`;
};
export const aboutUsd = (n, cur) => (cur && cur !== "USD" && RATES[cur] && +n ? "about $" + Math.round(n / RATES[cur]).toLocaleString("en-US") : "");
export const priceText = (p) => (p?.price ? money(p.price, p.currency) : p?.kind === "in_kind" ? "In kind" : "Price on request");
export const placesText = (p, taken) => {
  if (!p?.places) return "";
  const left = Math.max(0, p.places - ((taken || {})[p.id] || 0));
  return left === 0 ? "Full" : p.places === left ? `${p.places} ${p.places === 1 ? "place" : "places"}` : `${left} of ${p.places} places left`;
};
export const benText = (b) => (typeof b === "string" ? b : b.label + (b.detail ? ` (${b.detail})` : ""));

/* ---------- the packages table (event form): packages across, benefits down, grouped under headings ----------
   grid: [{ id, h, rows: [{ id, t, cells: { [packageId]: "" | "Large" } }] }]. A package has a row's benefit when its id
   is a key in cells; the value is its size or amount ("" for a plain tick). */
let seq = 0;
export const newId = (p) => p + Date.now().toString(36) + (seq++).toString(36);
export function toGrid(packages) {
  const grid = [], find = (h) => { let g = grid.find((x) => x.h.toLowerCase() === h.toLowerCase()); if (!g) grid.push(g = { id: newId("g"), h, rows: [] }); return g; };
  for (const p of packages || []) {
    for (const raw of p.benefits || []) {
      const b = typeof raw === "string" ? { label: raw } : raw || {};
      if (!String(b.label || "").trim()) continue;
      const g = find(String(b.group || "").trim());
      let r = g.rows.find((x) => x.t.toLowerCase() === b.label.trim().toLowerCase());
      if (!r) g.rows.push(r = { id: newId("r"), t: b.label.trim(), cells: {} });
      r.cells[p.id] = String(b.detail || "");
    }
  }
  return grid.sort((a, b) => (a.h ? 1 : 0) - (b.h ? 1 : 0));
}
/* each package's benefits back out of the table, in the table's order */
export const benefitsOf = (grid, id) => (grid || []).flatMap((g) => g.rows.filter((r) => r.t.trim() && Object.prototype.hasOwnProperty.call(r.cells, id))
  .map((r) => ({ label: r.t.trim(), ...(String(r.cells[id] || "").trim() ? { detail: String(r.cells[id]).trim() } : {}), ...(g.h.trim() ? { group: g.h.trim() } : {}) })));
