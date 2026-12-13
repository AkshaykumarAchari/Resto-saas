# Step 4B-01 feature preservation

This matrix updates the Step 4B-00 inventory for the approved active retrieval, historical pagination, Ready continuation and received-time changes. The established KDS and product classifications and the original acceptance records retain their approved meanings. Verification sources include the dedicated pagination tests and the complete five-application baseline recorded in the [4B-01 implementation report](STEP_4B_01_IMPLEMENTATION.md).

| ID | Feature and preservation outcome | Evidence |
| --- | --- | --- |
| K01 | Existing Dashboard, titles, station identity and active counts. Join and mount fetch paged active work, with incomplete counts identified during load. | Active unit, guarded HTTP, five-app Chrome |
| K02 | Dine-In remains dine-in. Online includes online and pre-booked. Existing shortcuts and search reset remain. | Guarded history filter and five-app Chrome |
| K03 | Order IDs, table/name, status and view-only Details retain their meaning. Stable chronological pages and a separate unknown-time segment extend the list. | Guarded HTTP and pagination Chrome |
| K04 | Existing case-insensitive matching and search reset. Lists state which pages were loaded and distinguish no match in loaded pages from complete absence. | Pagination Chrome and focused units |
| K05 | Existing New, In Progress and Ready lanes. Active eligibility comes from the Kitchen projector. Ready renders at most 15 cards per window, with direct access to the rest. | Guarded HTTP, pagination Chrome, focused units |
| K06 | Existing ticket/type/quantity/location labels and chronological display. Missing or invalid received time is Unknown. | Timestamp units and pagination Chrome |
| K07 | Existing minute target and explicit Start Cooking. | Kitchen prep units and five-app Chrome |
| K08 | Stable line IDs, partial completion, full-line shortcut and explicit Mark Ready. | Kitchen prep units, full Firestore and five-app Chrome |
| K09 | View More remains view-only. Every Ready window uses the same Clear command and current revision. | Concurrent Clear and post-read in pagination Chrome |
| K10 | Print remains available only from entitled New and Preparing card actions. List/History and Ready details stay view-only. | Five-app and pagination Chrome |
| K11 | KOT retains known dates, ID, details, quantities, unknown quantity handling and browser print. Missing/invalid date displays Unknown. | Timestamp units, two browser suites |
| K12 | Sound controls and incoming-order alerts stay in the existing subscription and preference handlers. | Source preservation and five-app Chrome consumer coverage |
| K13 | Connected/Offline and existing hard reload remain. Active pagination labels loading or unavailable without changing transport semantics. | Pagination Chrome, frontend transport |
| K14 | Existing logout controls, confirmation, logout, CSRF and application isolation. | Five-app Chrome and full Firestore |
| K15 | Existing authorized drawer fields, public/legacy employee IDs and account details. | Five-app Chrome and full Firestore |
| K16 | Existing Kitchen sign-in, typed public/legacy links and app/employee gatekeeper. | Five-app Chrome, guarded pagination and full Firestore |
| K17 | Existing native keyboard controls and focus. Ready continuation is reachable by keyboard. | Pagination Chrome keyboard continuation |
| K18 | QR and Staff ordering still create immutable stable line IDs through the same authorization and order receipt workflow. | Five-app Chrome and full Firestore |
| K19 | Existing shared and targeted history contracts preserved. Kitchen has separate active and scoped History reads. | Guarded HTTP and existing direct-reader assertions |
| K20 | Existing preparation API, revision, receipt and outbox; no alternate Clear or status writer. | Backend units, full Firestore and pagination Chrome |
| K21 | Existing secure transport and scoped Socket.IO behavior retained. Active reads resume a stable generation, and events and targeted results are merged during active pagination. | Focused transport, Socket.IO, two browser suites |
| K22 | Guest and Staff preparation notifications, Admin Orders Management and NotificationBell remain on their existing event/read paths. | Full Firestore and five-app Chrome |
| K23 | D05 paid unfinished preparation remains visible. Clear only changes kitchen display metadata. Payment, guest terminal receipt and settlement rules remain. | Guarded HTTP, concurrent Clear, full Firestore and five-app Chrome |
| K24 | Admin employee access and roster, Company Portal control/entitlement and application boundaries. New reads currently enforce entitlement and scope. | HTTP paging permission proof, full Firestore and five-app Chrome |
| K25 | Application/session binding, expiry, role changes and revocation retained. Protected continuation requires current authorization on every request. | Guarded HTTP, full Firestore, transport, Socket.IO and five-app Chrome |
| K26 | Order, kitchen and payment outboxes are unchanged; display pagination issues reads only. | Full Firestore, Socket.IO and concurrent Clear outbox record |

## Product classifications

| Approved pilot classification | Features retained | 4B-01 boundary |
| --- | --- | --- |
| ENABLED | Table management, Table sessions, Customer ordering, Staff ordering, Billing, Menu management, Category management, Admin/staff/kitchen identity | Existing table/sitting, checkout and authority contracts. No change to pricing, stored rows or scope. |
| LIMITED | QR menu, KDS / KOT, Payments, Receipts, Staff management, Assignments / helpers, Notifications / assistance, CRM / customer data, Analytics / dashboard, Reports / export, Cloudinary / media, Represented 3D/model menu asset field, WhatsApp / customer messaging, Offline / recovery | Read-only Kitchen additions and unchanged production entries. D05 and recoverable original receipts remain. No offline replay or guest data scope expansion. |
| SERVER-DISABLED | Inventory, Loyalty, Promotions, Banners, Reservations / calendar, Swiggy / Zomato subsystem | Retain the current server gates and all historical data. |
| FUTURE | Reviews / feedback, Multi-outlet, AI restaurant intelligence, Automated marketing / CRM, AR / 3D customer experience | Approved future features remain in their roadmap scope. |

The Company Portal, Restaurant Admin, Staff Dashboard, Kitchen Dashboard and Customer QR Menu retain their separate entry points. Step 4C retains the approved Adaptive Bento direction, Light and Dark, Standard and Focus, responsive density, collapsible navigation and fullscreen design. Future layouts can consume the same paged Kitchen data and existing actions. H03, H04, H05 and H06 remain separately gated. [4B-00 inventory of 26 KDS and 33 product entries](STEP_4B_00_FEATURE_INVENTORY.md) · [Original KDS matrix](STEP_4_KDS_FEATURE_PRESERVATION_MATRIX.md) · [Original product matrix](../FEATURE_PRESERVATION_MATRIX.md)
