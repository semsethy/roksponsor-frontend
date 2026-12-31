"use client";
/* Form fields with their label, hint and error in one place.
   <Field label="Event name" hint="As guests see it"><Input value=… onChange=… /></Field> */
import { forwardRef, useId, cloneElement, isValidElement } from "react";
import { cx } from "./cx";

const control =
  "w-full rounded-control border border-line-strong bg-card px-3.5 text-[15px] text-ink placeholder:text-faint transition-colors hover:border-ink focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand/15 disabled:bg-soft disabled:text-muted";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className = "", ...p }, ref) {
  return <input ref={ref} className={cx(control, "min-h-11", className)} {...p} />;
});
export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className = "", rows = 3, ...p }, ref) {
  return <textarea ref={ref} rows={rows} className={cx(control, "py-2.5 leading-6 [field-sizing:content] min-h-24", className)} {...p} />;
});
export const Select = forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className = "", children, ...p }, ref) {
  return (
    <select ref={ref} className={cx(control, "min-h-11 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%235e6b66%22 stroke-width=%222%22><path d=%22m6 9 6 6 6-6%22/></svg>')] bg-[right_12px_center] bg-no-repeat pr-10", className)} {...p}>
      {children}
    </select>
  );
});

export function Field({ label, hint, error, children, className = "", optional }: { label: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; children: React.ReactElement<any>; className?: string; optional?: boolean }) {
  const id = useId();
  const child = isValidElement(children) ? cloneElement(children as React.ReactElement<any>, { id: (children.props as any).id || id, "aria-invalid": error ? true : undefined, "aria-describedby": hint || error ? id + "-d" : undefined }) : children;
  return (
    <div className={cx("flex flex-col gap-1.5", className)}>
      <label htmlFor={(children.props as any).id || id} className="text-sm font-semibold text-ink">
        {label}{optional && <span className="ml-1 font-normal text-muted">(optional)</span>}
      </label>
      {child}
      {(error || hint) && <p id={id + "-d"} className={cx("text-sm", error ? "text-danger" : "text-muted")}>{error || hint}</p>}
    </div>
  );
}

/* A yes/no switch */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cx("relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors", checked ? "bg-brand" : "bg-line-strong", disabled && "opacity-50")}>
      <span className={cx("inline-block size-5 rounded-full bg-white shadow transition-transform", checked ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}
