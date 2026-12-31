import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-display text-3xl font-semibold">This page isn’t here</h1>
      <p className="text-muted">The link may be old. Start again from the home page.</p>
      <Link href="/" className="rounded-control bg-brand px-5 py-3 font-semibold text-white">Go home</Link>
    </div>
  );
}
