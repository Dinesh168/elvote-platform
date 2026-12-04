# Test cases: db-reconnect

| TC-ID | REQ | Steps | Expected | Type |
|---|---|---|---|---|
| TC-DR-1 | R1 | emit 'error' (57P01) on a pool and on core | no throw; warning with the code | api |
| TC-DR-2 | R1 | pg_terminate_backend on core's idle connection, then query | query returns 1 | api |
