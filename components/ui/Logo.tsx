/* An organization's logo (a picture, or initials in its colour), and a photo thumbnail.
   <Logo org={r.sponsor} size={44} />  <Thumb src={pic} w={84} h={56} /> */
import { cx } from "./cx";
import { logoOf } from "@/lib/views";

export function Logo({ org, src, size = 44, className = "", alt = "" }: { org?: any; src?: string; size?: number; className?: string; alt?: string }) {
  const url = src || logoOf(org);
  return (
    <span className={cx("inline-grid shrink-0 place-items-center overflow-hidden rounded-[10px] border border-line bg-white", className)} style={{ width: size, height: size }}>
      {url ? <img src={url} alt={alt || org?.name || ""} className="size-full object-contain" loading="lazy" /> : null}
    </span>
  );
}

export function Thumb({ src, w = 84, h = 56, alt = "", className = "", rounded = "rounded-[10px]" }: { src?: string; w?: number; h?: number; alt?: string; className?: string; rounded?: string }) {
  return (
    <span className={cx("block shrink-0 overflow-hidden bg-soft", rounded, className)} style={{ width: w, height: h }}>
      {src ? <img src={src} alt={alt} className="size-full object-cover" loading="lazy" /> : null}
    </span>
  );
}

/* initials in a soft circle, for the signed-in person's menu */
export function Initials({ name, size = 40, className = "" }: { name?: string; size?: number; className?: string }) {
  const t = String(name || "").split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  return <span className={cx("inline-grid shrink-0 place-items-center rounded-full bg-brand-tint font-semibold text-brand-text", className)} style={{ width: size, height: size, fontSize: size * 0.36 }}>{t}</span>;
}
