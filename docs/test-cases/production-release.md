# Test cases: production release  (spec docs/specs/production-release.md)

| TC-ID | REQ | Steps | Expected | Type | Result |
|---|---|---|---|---|---|
| TC-PR-1 | Safety | List `/root/backups/` after the pre-change dump | A dump for every database incl. `elvote`, mode 600 | manual | |
| TC-PR-2 | B1 | `curl https://elvote-max.champn.in/api/health` | 200 | api | |
| TC-PR-3 | B1 | `curl https://elvote-max.champn.in/api/me` without a token | 401 | api | |
| TC-PR-4 | B1 | `pm2 ls` | `elvote-v2-prod` online; `elvote`, `elvote-max`, `elvote-v2-demo` still online | manual | |
| TC-PR-5 | B1 | Run the backup script once | `/root/backups/prod/prod_elvote_core-*.dump` exists; cron line present | manual | |
| TC-PR-6 | B2 | `select count(*)` of voters / teams in `prod_*` (aggregate only) | 0 voters; only the super-admin user | manual | |
| TC-PR-7 | O1 | Open `https://elvote-max.champn.in` | v2 sign-in page; JS entry hash = local `dist-prod` build | e2e | |
| TC-PR-8 | O1 | Sign in with Google on the site | Signed in (after authorized domain added) | manual | |
| TC-PR-9 | O4 | Open `https://elvote-demo.champn.in` | Old v1 website, same as before | manual | |
| TC-PR-10 | O4 | `curl https://elvote.krishnakutumb.com/...` (old API) | Still answers as before | api | |
| TC-PR-11 | O5 | `curl https://demo.champn.in/api/health` | 200 | api | |
| TC-PR-12 | O2 | Install the `release` APK | Name "ElVote Max", installs next to "ElVote Demo", signs in, data from production | manual | |
| TC-PR-13 | O3 | Install the iOS ad hoc build on a registered iPhone | Opens, signs in | manual | |
| TC-PR-14 | Security | `.env` of prod: `stat -c %a` | 600; secrets differ from the demo | manual | |
