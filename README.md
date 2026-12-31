# RokSponsor frontend

The web app for organizers and sponsors, built with **Next.js (App Router), React, TypeScript and Tailwind CSS**.
Everything it needs comes from the backend (`roksponsor-backend`, a separate repo). Next.js forwards `/api/*` to the
backend (see `next.config.ts`), so the browser only ever talks to this site's own address. No keys or secrets live here.

## Run locally

```sh
npm install
cp .env.example .env.local          # BACKEND_URL=http://localhost:8000 for a local backend
npm run dev                         # http://localhost:3000
```

Other commands: `npm run build`, `npm start`, `npm run typecheck`.

## Where things are

```
app/                    one folder per address (/find, /requests/[id], /events/[id]/check …); each page.tsx is a few lines
components/ui/          the UI kit: Button, Card, Pill, Logo, Field/Input/Select, Chips, Empty/Skeleton, Overlay (dialogs, toasts), Icon
components/layout/      AppShell (top bar, side menu, phone dock), VisitorShell, Guard (who may see a page), BootScreen
components/<area>/      the pages, by area: dashboard, requests, request, find, events, ask, listing, account, visit, auth
lib/api/                the data API (http.ts talks to the backend; index.ts is what pages import)
lib/views.ts            turns API data into what the pages show (dashboards, request lists, offers…)
lib/                    fit checks, packages, pricing config, the AI client, event form helpers
app/globals.css         the design tokens: colours, fonts, radii, shadows
```

**Changing the design:** colours, fonts and radii live in the `@theme` block of `app/globals.css`; every component uses
them as Tailwind classes (`bg-brand`, `text-muted`, `rounded-card` …). Buttons, cards, pills and fields are in
`components/ui/`, so a change there shows on every page.

Old links like `/#/requests/123` still work: they're sent to `/requests/123`.

## Deploy on Vercel

1. Import the repo in Vercel. `vercel.json` sets the framework to **Next.js** (no output directory, no build command to set).
2. Add one environment variable: `BACKEND_URL` = the backend's address, e.g. `https://roksponsor-backend.vercel.app`
   (without `/api`). If it's missing, that address is the default.
3. Deploy, then check `https://<site>/` (the app) and `https://<site>/api/health` (the backend's `{"ok": true, …}`).
4. In the backend project, set `APP_URL` to this site's address. In Supabase, under **Authentication → URL configuration**,
   set the site URL to this address and add `https://<site>/` as a redirect. Sign-in is Google only.

Payments run in **test mode** until a payment provider is connected on the backend: no money moves.
