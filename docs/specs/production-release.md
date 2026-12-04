# Production release: ElVote Max v2  (REQ O1–O5, B1–B2) · status: confirmed

Confirmed by the owner 2026-11-25. No Play Store / App Store release in this step (later).

## Goal
Make v2 the production "ElVote Max" at `elvote-max.champn.in` (website + API + Android APK + iOS ad hoc), move the old
v1 website to `elvote-demo.champn.in`, and leave the old v1 API and the v2 demo untouched.

> **Changed by owner 2026-11-25 (after setup):** `elvote-max.champn.in/api` uses the EXISTING v2 backend `elvote-v2-demo`
> (:4100, databases `demo_elvote_*`, with its current data), not a new empty one. Its CORS now also allows
> `https://elvote-max.champn.in`. The empty `elvote-v2-prod` (:4200, `prod_elvote_*`) is stopped and kept, unused.
> B1/B2 below are superseded by this.

## Requirements
### B1 Production backend
- New pm2 process `elvote-v2-prod`, folder `/opt/elvote-v2-prod/api`, `127.0.0.1:4200`, `max_memory_restart 300M`.
- Own databases `prod_elvote_core`, `prod_elvote_pb`, `prod_elvote_up` (DB_PREFIX `prod_`, STATES `PB,UP`), own API role
  `elvote_prod_api`, own secrets (JWT, clear key, VAPID) generated on the server, `.env` mode 600. `NODE_ENV=production`,
  `AUTH_MODE=firebase`, `FIREBASE_PROJECT_ID=elvote-max`, `CORS_ORIGINS=https://elvote-max.champn.in`.
- Daily `pg_dump` of the `prod_elvote_*` databases at 02:30 server time into `/root/backups/prod/`, keep 14 days.
- Acceptance: `GET https://elvote-max.champn.in/api/health` → 200; a protected route without login → 401; a backup file exists.
### B2 Production data
- Starts empty (no demo/made-up data). Super-admin set with `npm run admin:super -- --email <owner email>`.
### O1 Website
- `elvote-max.champn.in`: `/` → v2 web build (`/var/www/elvote-v2-prod`), `/api/` → `127.0.0.1:4200/`. Same nginx shape as the demo.
- Acceptance: site loads the v2 build; sign-in works after `elvote-max.champn.in` is a Firebase authorized domain.
### O2 Android APK "ElVote Max"
- `APP_VARIANT=production` in `app.config.ts`: name "ElVote Max", package/bundle `in.champn.elvotemax`, Firebase files from EAS
  file variables of environment `production`. EAS profile `release` (APK, environment `production`, API `https://elvote-max.champn.in/api`).
- Acceptance: installs next to the demo app; signs in; talks to production (not the demo).
### O3 iOS "ElVote Max" (ad hoc)
- EAS profile `release` builds iOS ad hoc for registered iPhones (owner runs it: Apple login).
### O4 Old v1 website moves to `elvote-demo.champn.in`
- nginx site `elvote-demo.champn.in` → `localhost:3002` (pm2 `elvote-max`, unchanged) + certbot. Needs GoDaddy A record `elvote-demo → 64.227.142.163`.
- The old v1 API `elvote.krishnakutumb.com` (pm2 `elvote`, DB `elvote`) is NOT touched.
### O5 v2 demo unchanged
- `demo.champn.in`, demo APK ("ElVote Demo", `in.champn.elvote.demo`) and EAS channel `demo` keep working.

## Safety
- Before any change: `pg_dump` of every database on the server (including `elvote`, read-only dump) to `/root/backups/`.
- nginx: `nginx -t` before every reload; the old site file is kept as a backup copy.

## Non-functional / known gaps (accepted by owner for now)
- Shared 2-vCPU/4 GB droplet with the old app and the demo: upgrade before the first polling day (move = copy DB + DNS change).
- Map tiles: keyless Esri (needs a MapTiler key before a store release). Load test 10k users: before the first polling day.
- No Play/App Store listing, privacy policy page, or reviewer account yet.

## Out of scope
Migrating old v1 data into v2; stopping the old v1 API; store releases.
