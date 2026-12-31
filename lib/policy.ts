/* js/lib/policy.js: what AI read in a sponsorship policy (or in the sponsor's own words), as parts of a listing. */
import { uid } from "./util";

export const matchFrom = (label) => String(label).toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3 && !["with", "your", "from", "event", "events"].includes(w)).join("|") || null;
const low = (t) => String(t || "").trim().toLowerCase();

/* old: the listing being filled again. Something AI finds again keeps its id, so drafts and answers still point at it. */
export function policyParts(d, { words = false, old = {} as any }: { words?: boolean; old?: any } = {}) {
  const source = (x) => (words ? { words: true } : x.sourcePage ? { page: x.sourcePage, quote: x.quote || "" } : null);
  const id = (list, label, p) => (list || []).find((o) => o.id && low(o.label) === low(label))?.id || uid(p);
  return {
    gives: d.gives.map((g) => ({ id: id(old.gives, g.label, "g-"), category: g.category, label: g.label, detail: g.detail || "", unit: g.category === "promo" ? "codes" : g.category === "products" ? "items" : "", unitValue: g.unitValue || null, maxQty: g.maxQty || null, max: g.max || 0, ...(g.category === "services" ? { value: g.max || 0 } : {}), match: matchFrom(g.label), source: source(g) })),
    wants: d.wantsBack.map((w) => ({ id: id(old.wants, w.label, "w-"), label: w.label, starred: !!w.starred, qty: /post/i.test(w.label), match: matchFrom(w.label), source: source(w) })),
    requirements: d.requirements.map((r) => ({ id: id(old.requirements, r.label, "q-"), label: r.label, source: source(r), ...(r.rule ? { type: "rule", rule: r.rule } : { type: r.type, options: r.options, accept: r.type === "yes_no" ? ["yes"] : r.options }) })),
    tiers: d.tiers,
  };
}

/* filling a listing again: each list AI found replaces the old one, a list it didn't find stays. The most you give for
   one event is a field of its own on the page, so it stays too unless AI found a new one. */
export function refillListing(old, p) {
  const isMax = (r) => r.rule?.kind === "maxTotal", some = (a) => (a || []).length > 0;
  const reqs = some(p.requirements) ? [...p.requirements, ...(p.requirements.some(isMax) ? [] : (old.requirements || []).filter(isMax))] : old.requirements || [];
  return { ...old, title: p.title || old.title, gives: some(p.gives) ? p.gives : old.gives || [], wants: some(p.wants) ? p.wants : old.wants || [], requirements: reqs, tiers: some(p.tiers) ? p.tiers : old.tiers || [] };
}
