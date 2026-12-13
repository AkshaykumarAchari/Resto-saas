# P0-01 QR / phone LAN diagnosis and fix

Verified on macOS, 2026-09-20. Work stopped at local network configuration and smoke testing; P0-02 was not started.

## Diagnosis before implementation

Three failures combined:

1. `TableManagement.tsx` → `getQrUrl(table)` builds `${APP_CONFIG.FRONTEND_BASE_URL}/menu.html?t=${table.qrToken}`. `frontend/src/config.ts` → `resolveOrigin` receives `window.location.origin` as the frontend fallback. The actual `frontend/.env` had no frontend/backend origin override. Opening admin through localhost therefore produced `http://localhost:5173/menu.html?t=f4224faf9e7fcba5e64504525228d761`. A phone interprets localhost as the phone itself, not this computer.
2. `backend/config/runtime.js` read `HOST=127.0.0.1` from the actual `backend/.env`; the explicit entry in `backend/server.js` listened only on loopback. Curl to `http://192.168.31.52:5000/health` failed with connection refused while loopback health returned 200.
3. The same `.env` allowed only `http://localhost:5173`. The existing shared Express/Socket.IO `corsOriginFn` does exact membership checks. A request to loopback health with `Origin: http://192.168.31.52:5173` received no Access-Control-Allow-Origin header. The backend parser supports multiple comma-separated explicit origins, but none for LAN was configured.

Vite was already bound to `0.0.0.0:5173` in `vite.config.ts`; the actual listener was `*:5173`, and curl to its LAN `/menu.html` returned 200. Phone reachability itself could not be measured before the fix; the LAN-address checks ran on this Mac.

The original central config evaluated on localhost yielded `API_URL=http://localhost:5000/api` and `SOCKET_URL=http://localhost:5000`. Evaluated on the LAN origin without overrides it would use that LAN hostname at port 5000, but the backend binding/CORS blockers would still apply. No separate hardcoded menu Socket.IO host was found. `IntegrationModal.tsx` constructs an integration example from `window.location.origin`; it is outside this customer QR path and was not changed.

The existing `frontend/scripts/update-ip.cjs` already used `os.networkInterfaces()`, but only printed candidate frontend/backend settings. It did not apply them, configure CORS/HOST, or choose between adapters. Its printed suggestion had not changed the active dev processes.

The requested `backend/.env.example` was absent in the actual workspace during this inspection; it was not silently reconstructed. The actual `.env` files and `frontend/.env.example` were inspected without printing secret values.

An additional emulator-state fact: the sample token in the request returned 404 and the current local `tables` collection contained zero records before this task's fixture was created. Updating that sample URL's host alone cannot restore a token missing from the emulator. No production data was copied to recreate it.

## Complete QR flow and storage

`TableManagement.handleAddTable` POSTs table name, capacity and area to `/api/tables/:restId`. The backend generates a 16-byte hex `qrToken` and stores it with restaurantId/tableName/capacity/area/createdAt in `tables`. It does **not** store a QR/menu URL.

Admin fetches table records; `getQrUrl` uses the central frontend origin and stored token. `QRCodeCanvas` receives that URL, and `downloadQR` exports the same canvas as a PNG. On scan, `menu.html` loads `MenuApp`, which reads `t`, calls `/api/tables/resolve/:qrToken`, then `/api/sessions/join`, menu/config APIs and Socket.IO through central `API_URL`/`SOCKET_URL`. The backend queries only its configured loopback Firestore emulator. Existing explicit token rotation is a separate endpoint/button and was not called.

## Fix and cross-platform behavior

Chosen approach: **Option C**, automatic private LAN IPv4 detection at startup, feeding the existing canonical URL configuration. Runtime-origin-only generation would continue producing localhost when admin was opened locally. A stable LAN hostname cannot be guaranteed across Windows/macOS, phones and routers without additional network configuration.

`scripts/dev-network.cjs` detects assigned RFC1918 IPv4 addresses; ignores loopback, link-local, public and IPv6 addresses; supports both string and numeric IPv4 family representations; and requires `--ip` selection when multiple candidates exist. It uses Node paths and direct Node child processes rather than shell-specific environment assignments, platform IP commands or npm `.cmd` spawning. These choices and interface-shape tests support Windows as well as macOS. Native Windows execution was not available and is not claimed.

`npm --prefix frontend run dev:lan` starts both the backend and Vite after local/demo/emulator validation, an emulator reachability check and free-port checks. Backend uses all-interface HTTP binding plus three exact allowed frontend origins; Vite receives matching frontend/backend LAN origins and strict port 5173. Backend dotenv values are never passed into the frontend child. The launcher performs no source/.env writes and does not reconfigure Firestore. Child exit/failure stops the sibling; Ctrl+C stops the dev children and leaves the independent emulator running.

The exact runtime values and restart/IP-change instructions are in [LAN_DEVELOPMENT.md](LAN_DEVELOPMENT.md). Actual files `backend/.env`, `frontend/.env`, `firebase.json`, runtime/backend handlers, `frontend/src/config.ts`, `TableManagement.tsx`, `MenuApp.tsx` and `vite.config.ts` were unchanged. Existing table records need no migration and existing tokens need no rotation. A QR image containing an old literal IP must be downloaded/reprinted after restarting with a new IP; the image cannot change itself.

## Files changed

- Added `scripts/dev-network.cjs` — shared detection, preview and opt-in local dev launcher.
- Updated `frontend/scripts/update-ip.cjs` — compatibility preview delegates to the shared helper.
- Updated `frontend/package.json` — added `dev:lan`; no dependency changes.
- Updated `frontend/.env.example` — documents the launcher.
- Updated `frontend/test/baseline.test.cjs` — checks QR/API/socket configuration together when admin uses localhost.
- Added `frontend/test/dev-network.test.cjs` — macOS/Windows interface shapes, ambiguous/invalid address handling and new-IP detection.
- Added `LAN_DEVELOPMENT.md` and this report; linked LAN instructions from `P0_BASELINE_RUNBOOK.md`.

Requested build verification regenerated `frontend/dist` artifacts. Temporary HTTP/browser smoke scripts, fixture metadata and browser screenshot were written under `/private/tmp`; no test password was printed. No business logic, auth architecture, credentials, dependencies or production settings were changed.

## Verification commands and evidence

Reproduction/configuration checks included:

```bash
node frontend/scripts/update-ip.cjs
node scripts/dev-network.cjs --print
lsof -nP -iTCP:5173 -sTCP:LISTEN
lsof -nP -iTCP:5000 -sTCP:LISTEN
lsof -nP -iTCP:8085 -sTCP:LISTEN
curl --silent --show-error --max-time 5 --output /dev/null --write-out 'LAN frontend HTTP %{http_code}\n' http://192.168.31.52:5173/menu.html
curl --silent --show-error --max-time 5 --write-out '\nLAN backend HTTP %{http_code}\n' http://192.168.31.52:5000/health
curl --silent --show-error --max-time 5 --include -H 'Origin: http://192.168.31.52:5173' http://127.0.0.1:5000/health
curl --silent --show-error --max-time 10 http://127.0.0.1:5000/api/tables/resolve/f4224faf9e7fcba5e64504525228d761
```

Both before and after, the actual TypeScript config was transpiled/evaluated with the browser origin and relevant dev environment. Afterward the actual `TableManagement.getQrUrl` function was also evaluated with the fixture table: it produced exactly the working phone URL below from a localhost admin origin, without changing the token.

After confirming process identities/cwds, only the old backend PID 5941 and Vite PID 4221 were stopped with `kill -TERM 5941 4221`. `npm --prefix frontend run dev:lan` started backend PID 6964 and Vite PID 6965. Emulator PID 6208 was left untouched. LAN operations requiring sandbox permission were run with authorization.

```bash
node --check scripts/dev-network.cjs
npm --prefix backend run check:syntax
npm --prefix backend test
npm --prefix frontend test
python3 scripts/route-inventory.py --check
npm --prefix frontend run typecheck:baseline
npm --prefix frontend run build:verify
node /private/tmp/reztro-lan-smoke.cjs
node /private/tmp/reztro-lan-browser.cjs
curl --silent --show-error --max-time 3 --output /dev/null --write-out 'LAN emulator HTTP %{http_code}\n' http://192.168.31.52:8085/
```

| Check | Result |
|---|---|
| Helper and backend syntax | Passed |
| Backend baseline | 11/11 passed |
| Frontend baseline plus LAN tests | 7/7 passed |
| Route inventory | No drift: 83 registrations, 81 unique pairs, 13 dormant, 11 incoming commands, 24 event names |
| TypeScript known-debt check | Passed, same 37 existing unused-declaration diagnostics; raw typecheck is not clean |
| Four-entry build and local asset verification | Passed; existing large admin bundle warning remains |
| LAN admin/menu HTML and backend health | HTTP 200 |
| Disposable admin signup/login over LAN | 201 / 200; temporary admin deleted afterward |
| Table creation and re-fetch | 201 / 200; same token retained; token-only storage confirmed |
| QR resolve | 200, expected restaurant/table identifiers |
| Menu/categories/banners/loyalty/promos/billing-config GETs | All 200 with exact LAN CORS response |
| CORS POST preflight | 204 with exact LAN origin |
| Unlisted origin | No allow-origin response header; no wildcard |
| Socket.IO polling and WebSocket | Both connected and received joined_restaurant acknowledgement |
| Headless Chrome, mobile viewport | Admin login screen rendered from localhost; LAN QR rendered the menu and normal Join your table screen with the test item |
| Browser network | QR resolve, session join, menu API and Socket.IO acknowledgement verified; effective QR/API/socket origins all LAN; no unhandled JS exceptions |
| Firestore listener | Only 127.0.0.1:8085; LAN-IP port 8085 connection refused |

The initial browser harness incorrectly required status 200 for first session creation; the unchanged handler returns 201. That attempt was not counted as passing. The final harness accepts the existing 200/201 contract and passed. It used an isolated Chrome profile and blocked external page resources (Google Fonts, Google login script and CDN assets); it did not use a personal browser profile or contact production Firebase. A screenshot was saved to `/private/tmp/reztro-lan-menu.png`.

## Local fixture, phone test and limits

Exact QR example and phone test URL:

```text
http://192.168.31.52:5173/menu.html?t=525acf3deb63dd4b664e7c6af3cf92a2
```

Retained disposable emulator fixture: restaurant scope `RESTO-WMH5J`, table `JnA3FpKaIsEA81Z4KS7K` named **LAN phone smoke**, menu item `IP8e2ZI1FgCwcSGpAks4` named **LAN connection verified**, category `UBgO6aU8tBXfSPBCJH9q`, and the table session created by opening the menu. The category and a display-valid ₹1 price were used only to satisfy existing menu display filters. No order, payment or settlement was created. The temporary signup admin was removed. Fixture metadata is in `/private/tmp/reztro-lan-fixture.json`; the fixture is retained so the phone URL can actually resolve.

There were zero pre-existing local tables, so this run cannot claim a live-data preservation audit. It verified that the new table's token stayed unchanged through re-fetch, QR construction and resolution. The fix does not write table records or call token regeneration. No production records or tables were read or modified.

The dev servers and separate emulator remain running for the phone check. Actual phone hardware and a native Windows machine were not available: network URLs were verified from this Mac and in headless Chrome; Windows-compatible implementation and interface shapes were tested. Firewall permissions, guest-network isolation, AP client isolation or VPN routing may still prevent a particular phone from reaching the computer. No firewall/router settings were changed. Emulator fixtures disappear if this emulator's data is reset; a literal old-IP QR must be reprinted after an IP change.

Firestore stayed local-only at 127.0.0.1:8085. No production Firebase connection, credential migration, P0-02 work, wildcard CORS or unrelated business-logic change occurred. `backend/test.js` was not run. Stop after this task.
