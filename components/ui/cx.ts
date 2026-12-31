/* Joins class names, skipping empty ones: cx("a", on && "b") */
export const cx = (...a: (string | false | null | undefined | 0)[]) => a.filter(Boolean).join(" ");
