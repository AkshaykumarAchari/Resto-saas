
from pathlib import Path
import json
e=Path('docs/evidence/step-4a-f3-independent-acceptance')
ledger=json.loads((e/'verification.json').read_text(encoding='utf8'))
suites=ledger['suites']
rows=['| Suite | Result | Exit |','| --- | --- | ---: |']
labels={'unit':'Backend unit tests','frontend':'Frontend unit tests','types':'TypeScript baseline',
        'inventory':'Route and event inventory','syntax':'Backend syntax',
        'full':'Complete Firestore, including application auth, continuity, Employee Access and Socket.IO',
        'five-app-browser':'Five-application Chrome regression','presence-browser':'Focused presence Chrome',
        'review-browser':'Independent browser probes and original Admin continuity','review-expiry':'Independent Staff and Kitchen expiry and deployment checks'}
for name,label in labels.items():
    s=suites.get(name)
    if not s:
        rows.append(f'| {label} | Pending | — |')
        continue
    c=s['counts']
    detail=(f"{c['pass']}/{c['tests']}" if c.get('tests') is not None else
            {'types':'35 existing diagnostics, none added','inventory':'136 active registrations, 134 unique','syntax':'Pass'}.get(name,'Pass'))
    if name=='review-browser' and s['exit']:
        detail+=' (one failed product case plus its parent)'
    rows.append(f"| [{label}](../{s['log']}) | {detail} | {s['exit']} |")
coverage=(
    'The Firestore suite independently exercised same-tenant Admin access, denied cross-tenant and unauthorized reads, and covered duplicate connections, stale disconnects, silent network loss, logout and logout-all, server restart, password reset, disablement and department revocation. '
    if 'full' in suites and suites['full']['exit']==0 else ''
)
if 'review-expiry' in suites and suites['review-expiry']['exit']==0:
    coverage+='The controlled-clock check verified both Staff and Kitchen as online at four hours minus one millisecond, both absent at the exact deadline before the sockets closed, and HTTP, commands and reconnect rejected with 401. A fresh authentication restored both. '
if 'presence-browser' in suites and suites['presence-browser']['exit']==0:
    coverage+='Fresh Chrome verified Staff-only, Kitchen-only and combined status, normal network reconnection, refresh, logout, browser closure, malformed and failed polls, and recovery without full-roster reload or session renewal. [Both applications online](evidence/step-4a-f3-independent-acceptance/presence-both.png) · [Unavailable state](evidence/step-4a-f3-independent-acceptance/presence-unavailable.png) '
if 'five-app-browser' in suites and suites['five-app-browser']['exit']==0 and 'full' in suites and suites['full']['exit']==0:
    coverage+='The five-entry browser and Firestore checks verified the preserved public identifier, employee access, QR, KDS preparation and historical KOT, notification and payment workflows. '
if ledger['pending']:
    coverage+='Outstanding verification: '+', '.join(ledger['pending'])+'.'
if ledger.get('shutdown') and not ledger['shutdown']['reviewProcesses'] and not ledger['shutdown']['reviewListeners']:
    shutdown='All review-owned emulators and browsers shut down. No guarded listeners remained. The owner listener PIDs matched the intake observation.'
else:
    shutdown='Final process shutdown remains pending.'
text=(e/'report-template.md').read_text(encoding='utf-8-sig')
for key,val in {'VERDICT':ledger['verdict'],'SUMMARY':'Independent Chrome testing reproduced a mandatory presence recovery failure.',
                'INTAKE_SHA':ledger['intake']['reviewedCandidateSha256'],'CLOSE_SHA':ledger['currentCandidateFingerprint'],
                'TABLE':'\n'.join(rows),'COVERAGE':coverage.strip(),'SHUTDOWN':shutdown}.items():
    text=text.replace('@'+key+'@',val)
Path('docs/STEP_4A_F3_INDEPENDENT_ACCEPTANCE.md').write_text(text.lstrip(),encoding='utf8')

