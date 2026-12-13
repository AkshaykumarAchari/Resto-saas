
from pathlib import Path
from hashlib import sha256
from datetime import datetime
import json, re, shutil, sys
e=Path('docs/evidence/step-4a-f3-independent-acceptance')
root=Path.cwd()
def read(p):
    b=p.read_bytes()
    return b.decode('utf-16' if b[:2] in (b'\xff\xfe',b'\xfe\xff') else 'utf-8-sig')
def data(p):return json.loads(read(p))
def sha(p):return sha256(p.read_bytes()).hexdigest()
def manifest(p):
    return {n:h for h,n in (line.split('  ',1) for line in read(p).splitlines())}
def marks(contents, label):
    return [l.strip() for l in contents.splitlines() if l.strip().startswith(chr(10004)+' '+label)]
intake=data(e/'intake.json')
protected=Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
historical=Path('docs/STEP_4A_F2_EMPLOYEE_PRESENCE_IMPLEMENTATION.sha256')
target=e/'reviewed-candidate.sha256'
assert sha(historical)==intake['originalManifestSha256'] and sha(target)==intake['reviewedCandidateSha256']
diff={name:{'intake':digest,'close':sha(Path(name))} for name,digest in manifest(target).items() if sha(Path(name))!=digest}
assert set(diff)=={'ENGINEERING_ROADMAP.md','DECISION_REGISTER.md','docs/STEP_4_PENDING_WORK.md'},diff
current=e/'current-candidate.sha256'
closing=''.join(f'{sha(Path(n))}  {n}\n' for n in manifest(target))
current.write_bytes(closing.encode())
assert sha(protected)==intake['protectedManifestSha256']
assert len(manifest(protected))==51 and all(sha(Path(n))==h for n,h in manifest(protected).items())
suites={}
for label in ('unit','full','five-app-browser','presence-browser','review-browser','review-expiry'):
    p=e/(label+'.json')
    if not p.is_file(): continue
    d=data(p)
    log=Path(d['log'])
    inputs=Path(d.get('inputs',d.get('fingerprints')))
    assert sha(log)==(d.get('logSha256') or d['sha256'])
    assert sha(inputs)==(d.get('inputsSha256') or d['fingerprintSha256'])
    assert all(sha(Path(n))==h for n,h in manifest(inputs).items())
    suites[label]=d
for label in ('frontend','types','inventory','syntax'):
    p=e/(label+'.exit')
    l=e/(label+'.log')
    if not p.is_file(): continue
    c={}
    log=read(l)
    for key in ('tests','pass','fail'):
        values=re.findall(r'^(?:\u2139|#) '+key+r' (\d+)',log,re.M)
        c[key]=int(values[-1]) if values else None
    commands={'frontend':('frontend',['npm.cmd','test']),'types':('frontend',['node','scripts/check-type-baseline.cjs']),
              'inventory':('.', ['node','scripts/run-route-inventory.cjs','--check']),
              'syntax':('backend',['node','scripts/check-syntax.cjs'])}
    cwd,command=commands[label]
    suites[label]={'exit':int(read(p).strip()),'counts':c,'cwd':cwd,'command':command,
                   'log':l.as_posix(),'sha256':sha(l),'reviewedCandidateAtIntake':sha(target)}
review=read(e/'review-browser.log') if (e/'review-browser.log').exists() else ''
first=read(e/'review-browser-http-fixture.log') if (e/'review-browser-http-fixture.log').exists() else ''
settled='review-browser' in suites
captured={}
for name in ('canonical-mapping.png','stale-response-discarded.png','offline-with-current-kitchen-session.png','presence-restored-after-kitchen-reload.png'):
    match=re.search(r'Sanitized browser screenshots: ([^\r\n]+)',review)
    if match and (p:=Path(match.group(1))/name).is_file():
        shutil.copyfile(p,e/name)
        captured[name]=sha(e/name)
focusLog=e/'presence-browser.log'
if 'presence-browser' in suites:
    focus=read(focusLog)
    match=re.search(r'Sanitized browser screenshots: ([^\r\n]+)',focus)
    if match:
        for name in ('presence-both.png','presence-kitchen.png','presence-staff.png','presence-offline.png','presence-unavailable.png'):
            source=Path(match.group(1))/name
            if source.is_file():
                shutil.copyfile(source,e/name)
                captured[name]=sha(e/name)
developer=data(Path('docs/evidence/step-4a-f2-employee-presence/verification.json'))
before=Path('backend/node_modules/.cache/reztro-4a-f1-reacceptance-v2/auth-browser+baseline.log')
prior=read(before)
original='independent Admin tab preserves identity continuity after an account replacement'
assert marks(prior,original)
criteria={'originalAdminContinuity':'Independent F3 original Admin replacement continuity',
          'canonicalStaffId':'Independent F3 canonical document ID wins over duplicate historical identifier and embedded id',
          'stalePoll':'Independent F3 discarded delayed presence reply cannot overwrite a newer verified state'}
observations={key:marks(review,value) or marks(first,value) for key,value in criteria.items()}
productFailure=settled and bool('no WebSocket retry during 26 seconds' in review and 'Kitchen must recover live presence after a transient 503 without a manual reload' in review)
shutdown=data(e/'shutdown.json') if (e/'shutdown.json').is_file() else None
expected=('unit','full','five-app-browser','presence-browser','review-browser','review-expiry','frontend','types','inventory','syntax')
pending=[s for s in expected if s not in suites]
nonpassing=[s for s,d in suites.items() if d['exit']]
passGate=not pending and not nonpassing and shutdown and not shutdown['reviewProcesses'] and not shutdown['reviewListeners'] and all(observations.values())
verdict='FAIL' if productFailure else 'PASS' if passGate else 'INCOMPLETE'
ledger={'verdict':verdict,'updatedAt':datetime.now().astimezone().isoformat(),'intake':intake,'f3OwnerDocumentationOnly':diff,'currentCandidateFingerprint':sha(current),
        'submittedDeveloperBrowserCount':developer['suites']['five-app-browser']['counts'],
        'independentF1BrowserCount':50,'additionalF1Assertion':original,'priorExactAssertionLogSha256':sha(before),
        'independentObservations':observations,'confirmedRuntimeFailure':productFailure,
        'suites':suites,'pending':pending,'nonpassing':nonpassing,'screenshots':captured,'shutdown':shutdown}
abandoned=e/'review-browser-http-fixture.log'
if abandoned.is_file():
    ledger['reviewerFixtureAttempt']={'log':abandoned.as_posix(),'sha256':sha(abandoned),
        'exit':int(read(e/'review-browser-http-fixture.exit').strip()),
        'classification':'Probe fault reached an HTTP read and did not establish a product result.'}

(e/'verification.json').write_text(json.dumps(ledger,indent=2)+'\n',encoding='utf8')
print('Verdict:',verdict,'pending:',pending,'nonpassing:',nonpassing,'screenshots:',list(captured))

