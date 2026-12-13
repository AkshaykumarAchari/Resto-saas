# Local phone and table QR development

## Persisting disposable manual development fixtures

Use a separate `demo-reztro-local` Firestore emulator for manual data. Export it while it is active, then restore that snapshot on a later startup. Choose a new export-on-exit path until you verify the restore. Keep both paths private and outside version control. Automated suites use isolated `demo-reztro-test` fixtures. Keep the automatic runner away from the manual dataset.

```powershell
& .\backend\node_modules\.bin\firebase.cmd emulators:export ../reztro-local-firestore-snapshot --project demo-reztro-local --config firebase.json
& .\backend\node_modules\.bin\firebase.cmd emulators:start --only firestore --project demo-reztro-local --config firebase.json --import=../reztro-local-firestore-snapshot --export-on-exit=../reztro-local-firestore-next
```

[Firebase emulator commands](https://firebase.google.com/docs/emulator-suite/install_and_configure#export_and_import_emulator_data)

From repository root, on macOS or Windows with the project's Node dependencies installed:

```text
npm --prefix frontend run dev:lan
```

First keep the separate Firestore emulator running for `demo-reztro-local` on `127.0.0.1:8085` (see [P0_BASELINE_RUNBOOK.md](P0_BASELINE_RUNBOOK.md)). Stop any existing frontend/backend dev servers so ports 5173 and 5000 are free. The launcher starts **both** servers; do not start a second backend. Ctrl+C stops those dev children and leaves the separate emulator alone.

`backend/.env` must still have valid local credentials/configuration, including its strong local JWT secret and:

```dotenv
REZTRO_ENV=local
FIREBASE_PROJECT_ID=demo-reztro-local
FIRESTORE_EMULATOR_HOST=127.0.0.1:8085
```

Do not put IP addresses into application source or rewrite `.env` for each network change. The launcher uses Node's `os.networkInterfaces()`, accepts only assigned private IPv4 addresses, and supplies environment overrides to the child processes. It validates the existing runtime's local/demo/emulator requirements before launching. It does not start, reconfigure or expose Firestore.

For a settings preview without starting anything:

```text
node scripts/dev-network.cjs --print
```

If Wi-Fi, Ethernet, VPN or virtual adapters produce multiple private addresses, the launcher lists them and requires an explicit choice rather than guessing which network your phone uses:

```text
npm --prefix frontend run dev:lan -- --ip 192.168.31.52
```

Replace that example with a listed address belonging to the phone's network. An unassigned/public address is rejected. The compatibility command `node frontend/scripts/update-ip.cjs` now previews this same configuration and also accepts `--ip`.

## Configuration supplied to dev processes

Example for the address detected during verification:

```dotenv
# Backend process only; existing .env file is unchanged:
HOST=0.0.0.0
PORT=5000
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://192.168.31.52:5173

# Vite process only:
VITE_FRONTEND_URL=http://192.168.31.52:5173
VITE_BACKEND_URL=http://192.168.31.52:5000
```

Vite starts with `--host 0.0.0.0 --port 5173 --strictPort`. Occupied ports cause a clear failure instead of silently serving on a different port. The existing backend CORS parser accepts comma-separated exact origins; there is no wildcard CORS entry. Backend `.env` contents are not passed to the frontend child.

The existing `frontend/src/config.ts` remains the canonical URL configuration. TableManagement uses its frontend origin for QR URLs; HTTP and Socket.IO use its backend origin. Even when admin is opened at `http://localhost:5173/admin.html`, QR generation under this launcher uses the detected LAN frontend origin. Ordinary `npm --prefix frontend run dev` keeps its existing behavior; use **dev:lan** for phone testing. Production builds retain their existing configuration and are not assigned these dev-process overrides.

## QR tokens and changing networks

Tables store `qrToken` and table metadata, not the full menu URL. Opening **QR Code** renders the current configured frontend host plus the same token. Use **Download QR PNG** to download/reprint the corrected image.

The existing **Regenerate QR** button rotates the token and closes active sessions. It is not needed for an IP/host change and was not used in this fix.

Detection runs each time the launcher starts. After the computer's IP changes:

1. Stop and restart `dev:lan` to detect the new IP and update both child environments/CORS.
2. Reload the admin page.
3. Open **QR Code** and download/reprint the image for the same table/token.

A printed QR containing an old literal IP cannot update itself. This launcher does not monitor IP changes continuously. A stable `.local`/LAN hostname is not assumed because name resolution depends on the router, phone and Windows/macOS network configuration. No database migration or token rotation is required for an IP change. Data in an empty/restarted emulator must exist before its QR can resolve.

## Verified phone test URL

While this local emulator fixture and the current IP remain available:

```text
http://192.168.31.52:5173/menu.html?t=525acf3deb63dd4b664e7c6af3cf92a2
```

It opens the disposable **LAN phone smoke** table and shows the normal **Join your table** screen, with a **LAN connection verified** menu item behind it. The fixture is local test data, not a production restaurant. The original sample token supplied for diagnosis was absent from the current emulator and returned 404.

On the phone, use the same non-isolated Wi-Fi network. If this URL works on the development computer but not the phone, check guest Wi-Fi/AP client isolation, VPN routing and the macOS or Windows firewall. Allow inbound Node/dev-server traffic on TCP 5173 and 5000 for the intended private network. Do not open 8085 or add internet/router port forwarding. No firewall settings were changed by this task.

See [P0_LAN_QR_DIAGNOSIS.md](P0_LAN_QR_DIAGNOSIS.md) for reproduction, changes, smoke-test evidence and limitations. P0-02 was not started.
