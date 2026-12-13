# P0-01 local admin login diagnosis

Verified 2026-09-20. Scope: local admin login failure, emulator availability and disposable signup/login only. P0-02 was not started.

## Root cause and classification

**The separate Firestore emulator was not running on 127.0.0.1:8085.** The running backend accepted HTTP requests, but the admin login query could not connect to its configured database. The route caught that database exception and returned HTTP 500.

Captured from the existing, unmodified handler using a real SDK query against the unavailable loopback endpoint:

```text
ADMIN LOGIN ERROR:
14 UNAVAILABLE: No connection established. Last error:
Error: connect ECONNREFUSED 127.0.0.1:8085. Resolution note:

POST /api/auth/admin-login
HTTP 500
{"error":"Server error during login"}
```

Classification: **emulator process/availability state**. Configuration matched the intended local setup. Empty local data was not the cause of the 500. No application bug or P0-01 regression was identified in this failure; starting the emulator restored the existing behavior without code or environment changes.

The initially running backend was PID 5941 on 127.0.0.1:5000. No process listened on 8085. `/health` returned 200 because it is a liveness response and does not query Firestore. The original terminal's logs were not read; the exception and 500 were captured with a separate instance of the same application factory, on an ephemeral loopback HTTP port, with application background jobs disabled. The diagnostic instance used the same validated local configuration, blocked non-loopback networking and credential-file reads, and disabled metadata discovery. Only that temporary probe shortened SDK RPC/retry settings to avoid waiting through the full outage retry window; neither the running backend nor application files were modified.

## Environment and route inspection

- The explicit server entry loads `backend/.env` with dotenv. A diagnostic load and `loadRuntimeConfig()` validated the actual file without printing its secret values.
- Effective values: `REZTRO_ENV=local`, `FIREBASE_PROJECT_ID=demo-reztro-local`, `FIRESTORE_EMULATOR_HOST=127.0.0.1:8085`, `HOST=127.0.0.1`, `PORT=5000`, `ALLOWED_ORIGINS=http://localhost:5173`.
- JWT secret was present and passed the existing validation; its value was withheld. No `GOOGLE_APPLICATION_CREDENTIALS`, `FIREBASE_CONFIG`, `FIREBASE_TOKEN` or TLS-disable variable was supplied.
- Local initialization selects the explicit emulator gRPC host without loading the packaged production service account. Diagnostic and smoke SDK requests ran with the existing credential/network guard. No production Firestore connection or credential migration occurred.
- `firebase.json` specifies Firestore on 127.0.0.1:8085 with emulator UI disabled and single-project mode enabled. The started emulator used `demo-reztro-local` and these settings, with an isolated CLI profile and cached binary.
- After startup, the original backend established a TCP connection to 127.0.0.1:8085. It read the admin created by local signup and rejected it after its emulator document was deleted. The original backend was not restarted.
- `backend/server.js` admin login queries `admins` by email and password, checks `snapshot.empty` before accessing `snapshot.docs[0]`, and returns 401 for no match. A missing/empty collection needs no manual initialization. Missing JSON fields return 400. Database exceptions reach the existing 500 catch block.
- `frontend/src/pages/admin/LoginPage/Login.tsx` sends `Content-Type: application/json` and `{email,password}`, matching the handler. No frontend payload mismatch was found.
- Existing signup validates the three fields, normalizes email, checks duplicates, and writes one `admins` document. It can create a disposable local account without copying production records or changing auth architecture.

## Commands and results

Commands were run from repository root. Read-only inspection also used `rg`, `sed`, safe dotenv/runtime validation and process/socket inspection. Relevant socket commands:

```bash
lsof -nP -iTCP:5000 -sTCP:LISTEN
lsof -nP -iTCP:8085 -sTCP:LISTEN
lsof -nP -a -p 5941 -iTCP
ps -p 5941 -o pid,lstart,etime,comm
```

Initial HTTP probes:

```bash
curl --silent --show-error --max-time 5 --write-out '\nHTTP %{http_code}\n' http://127.0.0.1:5000/health
curl --silent --show-error --max-time 5 --write-out '\nHTTP %{http_code}\n' http://127.0.0.1:8085/
curl --silent --show-error --max-time 45 --write-out '\nHTTP %{http_code}\n' \
  -H 'Content-Type: application/json' \
  -d '{"email":"p0-invalid-smoke@example.invalid","password":"disposable-invalid-not-a-real-password"}' \
  http://127.0.0.1:5000/api/auth/admin-login
```

Health returned 200; port 8085 refused the connection. The initial login probe waited on SDK retries and did not supply the captured 500 evidence. Sandbox restrictions also blocked initial loopback probes; authorized loopback checks were rerun outside that restriction.

Temporary diagnostic harness (outside application source):

```bash
node /private/tmp/reztro-local-admin-diagnose.cjs failure
node /private/tmp/reztro-local-admin-diagnose.cjs smoke
```

The first failure-harness attempt captured the real database exception but its 20-second HTTP deadline expired; it was not counted as a pass. The final failure run allowed 120 seconds for HTTP and set diagnostic-only RPC timeout/retry options, then asserted both HTTP 500 and SDK code 14 with the 127.0.0.1:8085 endpoint. It passed. The smoke mode used the original backend on port 5000 with its ordinary SDK settings. It verified an empty local `admins` query before signup, checked the localhost frontend CORS origin on every HTTP response, generated disposable credentials in memory, and deleted only its own created record in cleanup. Password values were not printed. This temporary harness is evidence for this session, not a new checked-in test entry; its smoke mode deliberately requires an empty emulator.

The exact emulator startup command is recorded in [P0_BASELINE_RUNBOOK.md](P0_BASELINE_RUNBOOK.md#local-admin-login-returns-http-500). It starts only Firestore for `demo-reztro-local` using the cached Java/emulator installation and no personal CLI login. No dependency installation or production test was needed.

| Check against original backend after emulator startup | Result |
|---|---|
| GET /health | 200, existing liveness response |
| Login with nonexistent disposable credentials, empty admins | 401, Invalid Email or Password |
| Login with empty JSON object | 400, Email and password are required |
| Existing signup with disposable restaurant/email/password | 201, ok and restaurantId |
| Login with created email and wrong password | 401 |
| Login with created email and correct password | 200, ok and matching restaurantId |
| Remove only smoke-created admin document | One record deleted; absence verified |
| Login after removing that test account | 401 |

Baseline commands:

```bash
npm --prefix backend run check:syntax
npm --prefix backend test
python3 scripts/route-inventory.py --check
```

All passed: syntax; 11/11 backend baseline tests; inventory unchanged at 83 active registrations, 81 unique route pairs, 13 dormant registrations, 11 incoming socket commands and 24 event names. Frontend tests were not rerun because no frontend file changed. `backend/test.js` and production tests were not run.

## Changes and final state

- Documentation only: updated `P0_BASELINE_RUNBOOK.md`; added this report. No application, environment, dependency, credential or business-logic file was edited. Emulator startup also generated its usual ignored debug logs.
- One disposable local admin was created through the existing signup route, successfully logged in, and then removed. No test account remains; its generated password was not printed.
- Admin signup/login works locally while the emulator is available. The emulator was left running on 127.0.0.1:8085 for continued local testing; the existing backend remains running on port 5000.
- To test in the browser, use the existing Sign Up screen at `http://localhost:5173/admin.html` to create your own disposable account, then sign in with its lowercase email and local-only password. The runbook includes the steps. Browser interactions were not automated; HTTP behavior and the frontend caller were verified.
- Emulator data is temporary with this startup command. After stopping/restarting an empty emulator, create a fresh disposable account. Java and the diagnostic harness live in temporary directories and may disappear after reboot. `/health` remains liveness-only, and an unavailable emulator can still cause the existing 500 after SDK retries.
- No P0-02 work, auth redesign, credential migration, production access or unrelated business-logic work was started. Stop at this diagnosis.
