# RokSponsor frontend

The web app for organizers and sponsors: plain HTML, CSS and JavaScript in `public/`, with no build step.
Everything it needs comes from the backend (`roksponsor-backend`, a separate repo). Its Vercel project forwards `/api/*` to the backend, so the browser only ever talks to this site's own address. No keys or secrets live here.

## Deploy on Vercel (after the backend)

1. Deploy the backend first, and copy its address (e.g. `https://roksponsor-api.vercel.app`).
2. In **`vercel.json`**, put that address in place of `https://YOUR-BACKEND.vercel.app`. Keep `/:path*` at the end, and don't add `/api`:
   ```json
   { "source": "/api/:path*", "destination": "https://roksponsor-api.vercel.app/:path*" }
   ```
3. Push this repo to GitHub. `vercel.json` and `public/` must be at the top of the repo.
4. In Vercel, choose **Add New → Project** and import it:
   - Root Directory: empty;
   - Framework Preset: **Other**;
   - no build command, and no environment variables.
5. Deploy, then check two addresses:
   - `https://<site>/` should show the app;
   - `https://<site>/api/health` should show the backend's `{"ok": true, …}`.
6. Back in the backend project, set `APP_URL` to this site's address and redeploy it. In Supabase, under **Authentication → URL configuration**, set the site URL to this address and add `https://<site>/` as a redirect. Sign-in is Google only: turn on the Google provider under **Authentication → Providers** (email sign-up isn't used, so there's no confirmation email).

If you see **404 NOT_FOUND**, `vercel.json` and `public/` aren't at the top of the repo, or the Root Directory isn't empty.

If the site loads but says it **can't reach its server**, check the backend address in `vercel.json` and that `https://<backend>/health` works.

## Run locally
```sh
node dev.mjs                                        # http://localhost:5173, demo mode (data in the browser) if no backend runs
BACKEND_URL=http://localhost:8000 node dev.mjs      # with the backend running locally (see the backend README)
```

## How it fits together
- `public/js/api/index.js` asks `/api/config`. If the backend answers, the app runs live (`http.js`). Otherwise it runs as a demo in the browser (`local.js`).
- `public/js/ai-client.js` is the one door to AI. It calls the backend and falls back to built-in answers (`ai-mock.js`) if the backend can't answer.
- `public/js/ui/agents.js` shows what the backend's AI agents found: "New matches" on Find sponsors and the sponsor dashboard, and follow-ups waiting for the organizer's OK on My requests.
- Sign-in and file uploads go straight to Supabase, using the public settings the backend's `/config` provides.
- Sign-in is one pop-up with "Continue with Google" (`js/ui/auth.js`). Someone new then picks organizer or sponsor and names their organization, and everyone lands on Find sponsors (organizers) or Find events (sponsors).
- There's no Telegram bot. People type their Telegram username when they save an event or publish a listing (`js/ui/telegram.js`); signed-in people see it with the owner's email. New requests, invites and answers are emailed by the backend.
- Pages refresh themselves by checking `/api/v1/changes` every 15 seconds. They also nudge the backend to run queued background jobs, since the backend on Vercel has no always-on worker.

The demo data lives in `public/js/api/seed.js`. The backend keeps a copy for its database seed and tests; copy the file there again if you change it.
