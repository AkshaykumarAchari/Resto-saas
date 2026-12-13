"""Static inventory: never imports/starts the backend. --check detects drift."""
from pathlib import Path
import re,json,sys,collections,subprocess
root=Path(__file__).resolve().parents[1]
http=[];commands=[];events=[]
# Read the inert registration policy only: no server boot, SDK, dotenv or network.
policies=json.loads(subprocess.check_output(['node','-e',
 'process.stdout.write(JSON.stringify(Object.fromEntries(require("./backend/security-policy").POLICIES)))'],cwd=root,text=True))
socket_policy=json.loads(subprocess.check_output(['node','-e',
 'const p=require("./backend/security-realtime");process.stdout.write(JSON.stringify({commands:p.COMMANDS,events:p.EVENTS}))'],cwd=root,text=True))
def policy(method,p,source):
 if source.endswith('integrations.js'):return 'DEFERRED_DISABLED'
 return policies[method+' '+p]['classification']
for source,receiver,prefix in [('backend/server.js','app',''),('backend/routes/integrations.js','router','/api/integrations')]:
 s=(root/source).read_text()
 for m in re.finditer(r'\b'+receiver+r'\.(get|post|put|patch|delete)\(\s*[\'"]([^\'"]+)[\'"]',s):
  method,p=m[1].upper(),prefix+m[2]
  target=policy(method,p,source)
  scope=('Provider signature plus tenant-bound intent; management requires owner/manager capability' if prefix else
         'Separate platform identity/cookie; server-derived platform capability; Origin/CSRF; never a restaurant bypass' if p.startswith('/api/platform/') else
         'No sensitive dependency details; readiness distinct from liveness' if p=='/health' else
         'Controlled credentials or validated QR enrollment; rate/origin controls; no public tenant administration' if target=='AUTH_ENTRY' else
         'Restricted catalog/QR projection or validated enrollment; no contact/config leakage' if target=='PUBLIC' else
         'Preserve records; close unsafe endpoint/callback until full slice enabled' if target.startswith('DEFERRED') else
         'Authenticated tenant + reference ownership + action capability; guests only authorized session projections')
  http.append(dict(source=source,line=s.count('\n',0,m.start())+1,method=method,path=p,target=target,scope=scope,current='UNMOUNTED' if prefix else 'SHARED HTTP POLICY: '+target))
 for m in re.finditer(r'\bsocket\.on\(\s*[\'"]([^\'"]+)[\'"]',s):
  name=m[1];deferred='helper' in name
  purpose={'join_restaurant':'Server derives role/profile or guest-session room; foreign hints denied','leave_restaurant':'Client requests leaving restaurant room','item_ready':'Legacy unique-name full-line preparation command','waiter_call':'Table/session assistance request broadcast','cash_payment_request':'Table payment-assistance request broadcast','payment_confirmation_request':'Customer payment claim relayed as pending; volatile','staff_confirm_payment':'Settlement capability and all order/session references checked; existing business logic retained'}.get(name,'Preserved helper command; server-disabled before handler execution')
  commands.append(dict(name=name,source=source,line=s.count('\n',0,m.start())+1,target='DEFERRED_DISABLED' if deferred else 'PROTECTED',purpose=purpose,capability=socket_policy['commands'][name]))
for source in ['backend/server.js','backend/notificationEngine.js','backend/routes/integrations.js','backend/security-realtime.js']:
 s=(root/source).read_text()
 for m in re.finditer(r'\.emit\(\s*[\'"]([^\'"]+)[\'"]',s):
  line=s[:m.start()].splitlines()[-1] if s[:m.start()].splitlines() else ''
  delivery='requesting socket' if re.search(r'\bsocket$',line.strip()) else 'tenant authorization dispatcher'
  events.append(dict(name=m[1],source=source,line=s.count('\n',0,m.start())+1,delivery=delivery,current='UNMOUNTED' if source.endswith('integrations.js') else 'SHARED SOCKET POLICY: '+socket_policy['events'][m[1]]))
assert {c['name'] for c in commands} == set(socket_policy['commands']), 'Socket command policy drift'
assert {e['name'] for e in events} == set(socket_policy['events']), 'Socket event policy drift'
# Include exact source consumers as evidence, including dormant UI.
frontend=sorted((p for p in (root/'frontend/src').rglob('*') if p.suffix in ['.ts','.tsx']), key=lambda p: p.as_posix())
def callers(event,verb):
 found=[]
 for p in frontend:
  source=p.read_text()
  literal=re.search(r'\.'+verb+r'\(\s*[\'"]'+re.escape(event)+r'[\'"]',source)
  shared=verb=='emit' and re.search(r'\bsendCommand\([^,]+,\s*[\'"]'+re.escape(event)+r'[\'"]',source)
  if literal or shared:found.append(p.relative_to(root).as_posix())
 return ', '.join(found) or 'No literal frontend caller/subscriber found; legacy/external client remains possible'
for c in commands:c['callers']=callers(c['name'],'emit')
inventory={'note':'HTTP classifications come from enforced registration policy; test evidence is in P0_02_ACCEPTANCE_MATRIX.md. Socket policies are enforced; frontend integration evidence is tracked in Batch E.','http':http,'commands':commands,'serverEvents':events}
active=[r for r in http if r['source']=='backend/server.js'];unique={(r['method'],r['path']):r for r in active}
counts=collections.Counter(r['target'] for r in unique.values())
md='''# P0 HTTP and Socket.IO Inventory

Generated from literal registrations with `python3 scripts/route-inventory.py`; validate with `--check`. HTTP classifications are loaded from the inert `backend/security-policy.js` registration policy. Each registered HTTP handler is wrapped by this policy; integration evidence and limitations are in P0_02_ACCEPTANCE_MATRIX.md. **Shared socket authentication/authorization is implemented; browser integration evidence is tracked in Batch E. This inventory does not certify P0-02 acceptance.**

Compared with P0-01: five protected endpoints were added (session, logout, logout-all, controlled account provisioning and disable). Secure credential aliases replace legacy staff-login/verify behavior. Session join is AUTH_ENTRY; verify-session, verify-tenant and participant registration now require authentication. No old registrations were deleted. Dormant integrations remain unmounted.

P0-03A adds two protected endpoints: GET /api/sessions/:sessionId (scoped durable snapshot) and POST /api/sessions/:sessionId/close (ordinary closure). Session join and QR regeneration require a commandId; no Socket.IO command/event names change. Lifecycle verification is recorded in P0_03_ACCEPTANCE_MATRIX.md.

P0-03B retains every route/event classification. POST /api/orders additionally requires a scoped commandId and validated item IDs/quantities: 201 for a new durable order, 200 for authorized semantic replay, 409 for conflicting reuse. Menu prices determine the persisted subtotal; client prices/totals are hints only. Customer/staff callers retain uncertain requests through refresh. No settlement contract changes.

PLATFORM-01B adds ten registrations: six protected platform reporting reads, one protected activation issuance, one Origin/rate-protected single-use activation entry, and two owner-only setup routes. No Socket.IO surface changes. PLATFORM-01A adds ten dedicated platform registrations (one login entry and nine protected auth/onboarding/tenant/plan endpoints), using a separate platform identity/session realm. All existing restaurant policies and socket events remain unchanged. Normal onboarding uses explicit approval, not the disabled restaurant signup route. See PLATFORM_01_ACCEPTANCE_MATRIX.md.

## HTTP registrations

'''
md+=f'Active: **{len(active)} registrations / {len(unique)} unique method-path pairs**. Dormant unmounted integrations: **{len(http)-len(active)} registrations**. Duplicate registrations are retained and shown; do not silently remove them during baseline work.\n\n'
md+='| Target policy (unique active pairs) | Count |\n|---|---:|\n'+''.join(f'| {k} | {v} |\n' for k,v in sorted(counts.items()))
md+='\nFramework OPTIONS/CORS handling and Socket.IO transport polling/upgrades are additional transport surfaces; enforce origin/session policy there in P0-02. No integration routes are mounted by this inventory.\n\n| Method/path | Source:line | Current state | Target policy | Required scope/action |\n|---|---|---|---|---|\n'
for r in http:md+=f"| `{r['method']} {r['path']}` | {r['source']}:{r['line']} | {r['current']} | {r['target']} | {r['scope']} |\n"
md+='''
## Socket connection and rooms

Handshake requires the existing HttpOnly cookie, matching CSRF token and exact configured Origin on polling/WebSocket connections. Rooms are server-derived: `guest:<tenant>:<session>` or `staff:<tenant>:<role>:<profile>`. Producer `restaurant:<id>` targets are dispatch selectors, never raw guest broadcast rooms. Every command and outgoing delivery revalidates current identity and tenant/resource/capability scope. Idle sessions recheck every 15 seconds plus database latency. Unknown commands/events fail closed; helper automation is disabled. Reconnect requires fresh authentication and rejoin; browser integration is Batch E and durable recovery is later work.

## Client commands

'''
md+=f'**{len(commands)} registered client commands** (connection itself is transport lifecycle). All use shared current-principal/tenant/capability enforcement.\n\n| Command | Caller | Payload/current behavior | Target policy/scope | P0-02+ action |\n|---|---|---|---|\n'
for r in commands:
 scope='Preserved optional helper subsystem; disabled pending D14/P1-06' if 'helper' in r['name'] else 'Authorized staff kitchen/order reference' if r['name']=='item_ready' else 'Cashier/manager + tenant bill references' if r['name']=='staff_confirm_payment' else 'Server-derived principal rooms' if 'restaurant' in r['name'] else 'Own guest session or assigned staff service scope'
 md+=f"| `{r['name']}` | {r['callers']} | {r['purpose']} | {r['target']}: {scope} | Shared security-realtime.js authorization; disabled helpers; financial idempotency remains P0-05 |\n"
md+='\n## Server events and customer visibility\n\n'
md+=f"**{len(set(e['name'] for e in events))} distinct literal server event names**, including dormant integration outputs. Every emission location is recorded below. Every enabled output passes through current-principal validation and recipient projection. The dynamic dispatcher uses the same explicit event allowlist; guest and kitchen data is redacted.\n\n"
purposes={'new_order':'Accepted food order/line snapshot','order_updated':'Order/preparation/financial projection','item_ready':'Completed kitchen line with scoped stable event identity','kitchen_updated':'Authorized kitchen preparation revision and display visibility','payment_pending':'Customer payment request/claim','payment_confirmed':'Payment/table confirmation','new_notification':'Notification payload/unread UI','menu_updated':'Catalog/banner invalidation','offers_updated':'Promo/loyalty invalidation','layout_updated':'Area/table changes','staff_updated':'Staff/assignment changes','analytics_update':'Reporting invalidation','session_closed':'Sitting closed','session_started':'Sitting opened','session_participant_joined':'Participant registration/name','waiter_call':'Assistance request','cash_payment_request':'Cashier assistance request','store_throttled':'Dormant provider throttle state'}
md+='| Event | Purpose | Producers/current delivery | Frontend listeners | Target audience / required action |\n|---|---|---|---|\n'
for name in sorted({e['name'] for e in events}):
 es=[e for e in events if e['name']==name]
 locations='; '.join(f"{e['source']}:{e['line']} ({e['delivery']}; {e['current']})" for e in es)
 target='Deferred helper/provider scope; preserve and gate' if 'helper' in name or name=='store_throttled' else 'Requester only; no tenant/identity leakage' if name in ['join_error','joined_restaurant'] else 'Role-scoped staff/kitchen and own-session guest projections only; redact contact data; durable revision/snapshot recovery'
 md+=f"| `{name}` | {purposes.get(name,'Join acknowledgement/error or helper request/session state')} | {locations} | {callers(name,'on')} | {target} |\n"
md+='''
## Required follow-up

- Close insecure legacy signup/Google/phone/table-login paths or replace through approved identity/enrollment flow. Credential-verification endpoints are AUTH ENTRY, not public administration.
- Every PROTECTED document read/write requires tenant/reference ownership and action capability. `GET /billing-config` currently serves mixed customer/admin needs: create a redacted guest projection rather than granting guests raw config access.
- Deferred routes include reads and mutations in this inventory: policy may allow scoped historical reads later, but no unauthenticated data access or unsafe callbacks. Assignment CRUD remains core PROTECTED for floor scope; helper automation is deferred.
- `PATCH /orders/:id/status` changes preparation only. B1-E uses a shared idempotent settlement service for the staff-verified external full bill. D06 tax and invoice policy remains pending.
- Public catalog/category/QR responses need schema/redaction/abuse controls. Guest session capability must authorize subsequent orders/bill reads. `sessions/:id/login` is enrollment capability issuance, not phone ownership proof.
- Duplicate staff-verify and calendar-delete registrations remain known debt. Integrations remain unmounted; route ordering, exact raw signatures, provider contracts and deduplication belong to P3.
'''
outputs={root/'docs/route-event-inventory.json':json.dumps(inventory,indent=2)+'\n',root/'P0_ROUTE_EVENT_INVENTORY.md':md}
for p,value in outputs.items():
 if '--check' in sys.argv:
  if not p.exists() or p.read_text()!=value:raise SystemExit(f'Inventory drift: {p.name}; review before regenerating')
 else:p.write_text(value)
print(f'Inventory: {len(active)} active registrations, {len(unique)} unique; {len(http)-len(active)} dormant; {len(commands)} commands; {len(set(e["name"] for e in events))} event names')
print(dict(counts))
