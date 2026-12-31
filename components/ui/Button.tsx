"use client";
/* Buttons and button-looking links. One place for every button style in the app.
   <Button>Save</Button>  <Button variant="secondary" size="sm">Open</Button>  <Button href="/find">Find a sponsor</Button> */
import Link from "next/link";
import { forwardRef } from "react";
import { cx } from "./cx";
import { Icon } from "./Icon";

export type Variant = "primary" | "secondary" | "ghost" | "dark" | "danger" | "ai" | "telegram";
export type Size = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold select-none transition-[background-color,border-color,color,transform] duration-150 active:scale-[.97] disabled:opacity-50 disabled:pointer-events-none";
const variants: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-text",
  secondary: "bg-card text-ink border border-line-strong hover:bg-[#f0f5f2] hover:border-field",
  ghost: "bg-transparent text-ink hover:bg-soft",
  dark: "bg-ink text-white hover:bg-ink-strong",
  danger: "bg-card text-danger border border-[#f1c7c2] hover:bg-danger-tint",
  ai: "bg-ai text-white hover:bg-ai-text",
  telegram: "bg-[#1b6fa0] text-white hover:bg-[#155c86]",
};
const sizes: Record<Size, string> = {
  sm: "min-h-9 px-3.5 text-sm rounded-[10px]",
  md: "min-h-11 px-[18px] text-[15px] rounded-control",
  lg: "min-h-12 px-6 text-base rounded-control",
};

export const buttonClass = (variant: Variant = "primary", size: Size = "md", className = "") => cx(base, variants[variant], sizes[size], className);

type Common = { variant?: Variant; size?: Size; icon?: string; iconRight?: string; loading?: boolean; className?: string; children?: React.ReactNode };
type AsButton = Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children"> & { href?: undefined };
type AsLink = Common & { href: string; target?: string; onClick?: React.MouseEventHandler; "aria-label"?: string };

export const Button = forwardRef<HTMLButtonElement, AsButton | AsLink>(function Button(props, ref) {
  const { variant = "primary", size = "md", icon, iconRight, loading, className, children, ...rest } = props as Common & Record<string, any>;
  const inner = (
    <>
      {loading ? <Spinner /> : icon && <Icon name={icon} size={size === "sm" ? 16 : 18} />}
      {children}
      {iconRight && <Icon name={iconRight} size={size === "sm" ? 16 : 18} />}
    </>
  );
  const cls = buttonClass(variant, size, className);
  if (rest.href != null) {
    const external = /^https?:|^mailto:|^tel:/.test(rest.href);
    return external ? <a className={cls} {...rest}>{inner}</a> : <Link className={cls} {...(rest as AsLink)}>{inner}</Link>;
  }
  return (
    <button ref={ref} type={rest.type || "button"} className={cls} disabled={rest.disabled || loading} aria-busy={loading || undefined} {...rest}>
      {inner}
    </button>
  );
});

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={cx("inline-block size-4 rounded-full border-2 border-current border-r-transparent animate-spin", className)} aria-hidden="true" />;
}

/* A round icon-only button (close, more, bell). Always give it a label for screen readers. */
export function IconButton({ icon, label, size = 40, className = "", ...rest }: { icon: string; label: string; size?: number; className?: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} title={label} className={cx("inline-grid place-items-center rounded-full text-ink hover:bg-soft transition-colors", className)} style={{ width: size, height: size }} {...rest}>
      <Icon name={icon} size={Math.round(size / 2)} />
    </button>
  );
}

/* A text link styled the app's way (green, underlined on hover). */
export function TextLink({ href, children, className = "", ...rest }: { href: string; children: React.ReactNode; className?: string } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <Link href={href} className={cx("font-semibold text-brand underline underline-offset-[3px] decoration-1 hover:text-ink", className)} {...rest}>{children}</Link>;
}
