# API survives a database restart  (REQ R1) · status: built, deployed 2026-12-04

Owner picked "Fix API crash" on 2026-12-04 after the 06:54 UTC incident (Ubuntu unattended-upgrade restarted PostgreSQL;
the API died on an unhandled pool 'error' and pm2 restarted it).

## Requirement
### R1 Dropped idle connections do not crash the API
- Every pg pool (core + each state) has an 'error' listener that logs `[db] idle connection dropped (<code>): <message>`
  (no query data) and keeps running; the next query opens a fresh connection.
- AC: Given the database terminates an idle pool connection, When the next request runs, Then it succeeds and the process keeps running.

## Change
`backend-v2/src/db/pools.ts`: `makePool()` used for core and state pools. No API, data or app change.

## Non-functional
Reliability (no restart loop, no lost requests beyond the ones in flight at the restart); privacy (log has code + message only).

## Out of scope
Turning off or rescheduling Ubuntu's automatic updates (server setting, owner decision).
