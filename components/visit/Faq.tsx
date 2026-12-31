/* Questions and answers that open one at a time. <Faq items={[["Q?", "A."]]} /> */
import { Icon, cx } from "@/components/ui";

export function Faq({ items, className = "" }: { items: [string, React.ReactNode][]; className?: string }) {
  return (
    <div className={cx("divide-y divide-line border-t border-line", className)}>
      {items.map(([q, a]) => (
        <details key={q} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold [&::-webkit-details-marker]:hidden">
            {q}<Icon name="chevron-down" size={20} className="shrink-0 text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="anim-in pb-4 text-ink-soft">{a}</div>
        </details>
      ))}
    </div>
  );
}
