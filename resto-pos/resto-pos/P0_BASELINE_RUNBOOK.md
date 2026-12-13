# P0-01 Local Baseline Runbook

## Manual Firestore snapshots

Manual `demo-reztro-local` fixtures can persist between emulator sessions by exporting to a private local directory and importing it during startup. Keep the disposable automated `demo-reztro-test` data separate. [Supported demo snapshot commands](LAN_DEVELOPMENT.md#persisting-disposable-manual-development-fixtures)

Verified 2026-09-20. Scope: local build/test/boot safety only. Business APIs and sockets still lack P0-02 authentication/tenant authorization. **Do not expose this baseline as a production-ready restaurant service.** See P0_ROUTE_EVENT_INVENTORY.md and P0_01_COMPLETION_REPORT.md.

## Runtime and environments

Supported baseline: Node 24 (.nvmrc pins 24.18.0), npm lockfile installs, Python 3 for inventory, Java 21+ for Firestore emulator. No Git repository was supplied or initialized. Source/recovery SHA-256 manifests are in docs/; they exclude credentials and generated dependencies/artifacts and are not database backups.

| Environment | Required boundary | Verified status |
|---|---|---|
| Local | REZTRO_ENV=local; demo-reztro-* project; explicit loopback emulator; explicit strong JWT secret; exact origins | Configuration/SDK emulator path verified |
| Automated tests | NODE_ENV=test / REZTRO_ENV=test; disposable demo-reztro-test; sanitized child environment; non-loopback network guard | Unit/import and real emulator tests passed |
| Staging | Separate explicit non-demo project, external credential path, HTTPS origins, explicit deployment HOST | Configuration shape validated only; actual project/deployment unknown and never contacted |
| Production | Separate explicit project/credentials/origins; approved migration/restore/security gates | Not configured/verified/deployed by this task |

No default cloud project, packaged service-account load, default JWT secret or TLS-disable fallback remains in the runtime bootstrap. Existing credential files remain on disk unchanged; ignoring them does not rotate/revoke them or repair previous exposure. Staging/production require `GOOGLE_APPLICATION_CREDENTIALS` pointing to an explicitly managed external credential file. Infrastructure ownership, actual projects/IAM/backups and credential exposure/rotation are still unverified.

Local/test DB initialization requires loopback FIRESTORE_EMULATOR_HOST and demo-reztro-* identity, rejects credential/config/token variables and mismatched project aliases, and explicitly configures the SDK host. Local SDK uses gRPC to the emulator because the installed REST fallback tried to resolve ADC; cloud retains preferRest with TLS verification. A missing emulator is an error, never a cloud fallback. The app factory takes an injected DB and does not start application timers/listeners by default. Only the explicit `npm start` entry enables normal background work (test mode excludes it).

## Reproducible commands

From repository root:

```bash
npm --prefix backend ci --no-audit --no-fund
npm --prefix frontend ci --no-audit --no-fund
npm --prefix backend run check:syntax
npm --prefix backend test
npm --prefix backend run inventory:check
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
npm --prefix backend run test:emulator
```

The inventory launcher uses Python 3. On Windows it checks `py -3`, `python3`, then `python`. For a portable installation, set `$env:REZTRO_PYTHON` to the trusted executable's absolute path in the current PowerShell session. Run `node scripts/run-route-inventory.cjs` from the repository root to regenerate both inventories after reviewing the source changes.

`typecheck` is deliberately raw strict tsc and currently exits 2 with **37 existing unused-declaration diagnostics**. No compiler checks were relaxed. `typecheck:baseline` is a separately named known-debt check: it compares exact diagnostic file/code/message multiplicities and fails on changes. It is not a clean typecheck claim and must not automatically regenerate its baseline. Unrelated cleanup was expressly out of scope. The baseline JSON lists all 37 diagnostics.

`build:verify` builds and checks menu.html, kitchen.html, staff-dashboard.html and admin.html plus their local asset links. Current admin bundle size warning remains; broad code splitting/UI refactoring is deferred. Frontend tests validate configured origins and exact-case relative imports even on case-insensitive local filesystems.

`npm test` in backend uses Node's built-in runner and only `test/baseline.test.cjs`; it never uses backend/test.js, never reads application .env, and does not start a real app listener or DB. Injected DB access on registration throws. A process-level test guard blocks non-loopback TCP/DNS and reads of live .env/packaged service-account/cached ADC files; metadata discovery is disabled in test children. The launcher rejects inherited cloud project/credential settings before it spawns tests, then passes a sanitized environment and ephemeral test-only secret. Direct production database APIs are never fixtures.

`test:emulator` starts only the local Firestore emulator for demo-reztro-test, executes a uniquely identified disposable transaction/read/delete probe, then shuts it down. It uses an isolated temporary CLI profile (no developer Firebase login), no production credentials and a temporary emulator cache. Firebase CLI-injected FIREBASE_CONFIG is accepted only as the exact expected demo-project metadata, then removed before the test child; ordinary tests still reject it. It opens emulator loopback ports 8085, 4400, 4500 and 9150; sandbox permission may be required. It may download the pinned CLI's emulator binary on first use. Do not substitute a real project ID.

Java is not installed system-wide on this laptop. For the verification run only, Temurin JRE 21 was downloaded/extracted under /private/tmp. Exact local command used:

```bash
PATH='/private/tmp/reztro-java21/jdk-21.0.12.1+1-jre/Contents/Home/bin':"$PATH" npm --prefix backend run test:emulator
```

That temporary path may disappear after reboot. Install/provide Java 21+ on PATH for future runs, or use the checked-in CI workflow which provisions it. Do not change HOME or use personal production credentials to make emulator tests pass.

## Explicit manual local startup

Use backend/.env.example and frontend/.env.example as templates; no real secret values are included. For backend local mode, set the disposable project/emulator endpoint, a freshly generated strong JWT_SECRET, allowed frontend origin(s) and optional HOST binding. Start the emulator separately with the pinned backend Firebase CLI and `--project demo-reztro-local --config ../firebase.json`, then run `npm --prefix backend start`. Ordinary tests never start this path. Do not point local mode at the existing credential file.

For Vite development the frontend derives current hostname and port 5000 unless VITE_BACKEND_URL is explicitly set. Production defaults to serving origin with `/api` and `/socket.io` reverse-proxied; alternate origins require explicit build configuration and backend allowlist. HTTPS pages reject HTTP API origins. LAN usage requires explicit allowed origin and backend host binding; wildcard tunnel allowance is gone. The retained update-ip.cjs command now prints suggested environment settings and does not mutate source.

No readiness/dependency endpoint has been implemented: `/health` is still liveness-only with its original response. Do not treat it as proof of Firestore or worker availability. Actual deployed reverse proxy/WSS/HTTPS behavior awaits staging validation.

### Local admin login returns HTTP 500

On 2026-09-20 this was reproduced with the emulator stopped: `ADMIN LOGIN ERROR: 14 UNAVAILABLE ... connect ECONNREFUSED 127.0.0.1:8085`. The backend and `/health` can be running while Firestore is unavailable. Start the separate emulator for **demo-reztro-local** on the host/port in `firebase.json`; do not change the project or supply production credentials. The SDK may take time to retry after an outage.

Exact startup command verified on this laptop, from repository root, using the existing temporary Java installation and emulator cache:

```bash
reztro_cli_profile="$(mktemp -d "${TMPDIR:-/tmp}/reztro-local-cli.XXXXXX")"
env -i \
  PATH="/private/tmp/reztro-java21/jdk-21.0.12.1+1-jre/Contents/Home/bin:$PATH" \
  HOME="$HOME" TMPDIR="${TMPDIR:-/tmp}" \
  XDG_CONFIG_HOME="$reztro_cli_profile" \
  FIREBASE_EMULATORS_PATH="${TMPDIR:-/tmp}/reztro-firestore-emulators" \
  CI=true FIREBASE_CLI_DISABLE_TELEMETRY=1 METADATA_SERVER_DETECTION=none \
  ./backend/node_modules/.bin/firebase emulators:start --only firestore \
  --project demo-reztro-local --config firebase.json
```

Keep that process running while using the backend. If it is already listening on 8085, use that instance instead of starting another. The Java path above is temporary; future runs need Java 21+ available as described earlier. The isolated CLI profile avoids loading a personal Firebase login; HOME is preserved.

With an empty emulator, invalid admin credentials correctly return **401**, without needing to create the `admins` collection manually. To create your own disposable local account, open `http://localhost:5173/admin.html`, choose **Sign Up**, and enter a disposable restaurant name, lowercase `@example.invalid` email and a password used only for this local test. The existing signup route creates the local admin and signs in automatically. Subsequent **Sign In** uses that same lowercase email and password. No production admin records are needed. Emulator data is temporary unless explicitly exported; this startup command does not import or export data.

See [P0_LOCAL_ADMIN_LOGIN_DIAGNOSIS.md](P0_LOCAL_ADMIN_LOGIN_DIAGNOSIS.md) for the captured exception, exact diagnostic commands, signup/login results and cleanup. This diagnosis changed documentation only and did not start P0-02.

## Preservation and next gate

For phone/table-QR testing on the same LAN, use [LAN_DEVELOPMENT.md](LAN_DEVELOPMENT.md). `npm --prefix frontend run dev:lan` starts both dev servers with automatically detected, matching LAN origins and exact CORS entries. Keep the separate Firestore emulator on loopback. This is an opt-in development launcher, not P0-02 authorization or a production deployment.

All 33 FEATURE_PRESERVATION_MATRIX entries were reviewed. Target SERVER-DISABLED is not a claim that flags exist. No collections or historical data were deleted; billing/stock/reward engines and financial UI source remain unchanged against the initial hash manifest. The server factory/bootstrap changed but domain handlers were not redesigned; server.js remained byte-identical throughout recovery. Existing kitchen auto-timer and unsafe Google login remain for their explicitly authorized later slices.

P0-02 may be reviewed next: implement identity/session/tenant/RBAC/socket boundaries and server-enforced gating. **No P0-02 work is authorized by this runbook.** D06 exact tax fixtures, operational load maxima, correction thresholds, expiry/rotation details and recovery/retention targets remain their later gates. Full business E2E, production deploy, live-data migration and restore were not performed.
