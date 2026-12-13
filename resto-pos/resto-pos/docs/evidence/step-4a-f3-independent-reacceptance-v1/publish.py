from pathlib import Path
from hashlib import sha256
from datetime import datetime
import json, re, shutil, subprocess, sys

root = Path.cwd()
e = Path('docs/evidence/step-4a-f3-independent-reacceptance-v1')
prior = Path('docs/evidence/step-4a-f3-independent-acceptance')
developer = Path('docs/evidence/step-4a-f3-remediation-v1')
protected = Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
candidate = Path('docs/STEP_4A_F3_REMEDIATION_V1.sha256')

def read(path):
    data = path.read_bytes()
    return data.decode('utf-16' if data.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig', errors='replace').replace('\r\n','\n')

def js(path):
    return json.loads(read(path))

def sha(path):
    return sha256(path.read_bytes()).hexdigest()

def rel(path):
    return path.relative_to(root).as_posix() if path.is_absolute() else path.as_posix()

def manifest(path):
    return {name: digest for digest, name in (line.split('  ', 1) for line in read(path).splitlines() if line)}

def differences(record):
    return [name for name, digest in record.items() if not Path(name).is_file() or sha(Path(name)) != digest]

def totals(log):
    result = {}
    for label in ('tests','pass','fail','skipped','cancelled'):
        hits = re.findall(r'^(?:\u2139|#) '+label+r' (\d+)', read(log), re.M)
        if hits:
            result[label] = int(hits[-1])
    return result

def names(log):
    return set(re.findall(r'(?m)^[\u2714\u2716] (.+?) \([0-9.]+ms\)$', read(log)))

def evidence_file(path):
    return {'path': rel(path), 'sha256': sha(path)}

intake = js(e/'intake.json')
candidate_entries = manifest(candidate)
protected_entries = manifest(protected)
closed_candidate = manifest(prior/'current-candidate.sha256')
assert sha(candidate) == intake['manifestSHA256'] == sha(e/'reviewed-candidate.sha256')
assert sha(prior/'current-candidate.sha256') == intake['baselineSHA256']
assert sha(protected) == intake['protectedSHA256']
assert len(candidate_entries) == 521 and not differences(candidate_entries)
assert len(protected_entries) == 51 and not differences(protected_entries)
assert len(closed_candidate) == 413 and set(closed_candidate) <= set(candidate_entries)
assert sorted(name for name in closed_candidate if closed_candidate[name] != candidate_entries[name]) == intake['changed']

reused = {}
for key in ('unit', 'full'):
    record = js(prior/'verification.json')['suites'][key]
    for field in ('log', 'inputs'):
        assert sha(Path(record[field])) == record[field+'Sha256']
    inputs = manifest(Path(record['inputs']))
    changed = differences(inputs)
    assert changed == intake['changed']
    assert record['exit'] == 0 and record['counts']['pass'] == record['counts']['tests']
    reused[key] = dict(record, totalRecordedInputs=len(inputs), matchingRecordedInputs=len(inputs)-len(changed),
                       unconsumedFingerprintDifferences=changed,
                       rationale='The explicit backend Node suite does not load the browser client, its frontend unit test or the human Markdown inventory. The backend runner, tests, backend source, package lock, emulator configuration, Firestore rules and machine-readable route inventory match.')

fresh = {}
for name, cwd, command in (
    ('transport','frontend',['node','--test','test/security-transport.test.cjs']),
    ('frontend','frontend',['npm','test']),
    ('types','frontend',['npm','run','typecheck:baseline']),
    ('build','frontend',['npm','run','build:verify']),
    ('inventory','.',['node','scripts/run-route-inventory.cjs','--check']),
    ('sdk-heartbeat','.', ['node','--test',(e/'sdk-heartbeat.test.cjs').as_posix()]),
):
    log = e/(name+'.log')
    exit_file = e/(name+'.exit')
    fresh[name] = {'cwd':cwd, 'command':command, 'exit':int(read(exit_file).strip()), 'counts':totals(log),
                   'log':rel(log), 'logSha256':sha(log), 'exitEvidence':evidence_file(exit_file),
                   'candidateFingerprint':intake['manifestSHA256']}
    if name=='sdk-heartbeat':
        fresh[name]['reviewerHarness'] = evidence_file(e/'sdk-heartbeat.test.cjs')
        fresh[name]['installedInputs'] = {p: sha(Path(p)) for p in (
            'frontend/node_modules/socket.io-client/package.json',
            'frontend/node_modules/engine.io-client/package.json',
            'backend/node_modules/socket.io/package.json')}
        fresh[name]['environment'] = {'NODE_ENV':'test','FIREBASE_PROJECT_ID':'demo-reztro-f3-reacceptance-sdk','FIRESTORE_EMULATOR_HOST':'127.0.0.1:28085'}

for name in ('recovery-browser','recovery-expiry','presence-browser','original-presence-browser','five-app-browser','command-conflict-browser','five-app-browser-attempt1','command-conflict-browser-attempt1'):
    checkpoint = e/(name+'.json')
    if not checkpoint.is_file():
        continue
    record = js(checkpoint)
    for field,suffix in [('log','log'),('inputs','inputs.sha256')]:
        local = e/(name+'.'+suffix)
        if local.is_file():
            expected = record.get(field+'Sha256',record.get(field+'SHA256', record.get('sha256' if field=='log' else 'fingerprintSha256')))
            if expected:
                assert sha(local) == expected
            record[field] = rel(local)
            record[field+'Sha256'] = sha(local)
    fresh[name] = dict(record, checkpoint=evidence_file(checkpoint))
    if 'browser' in name:
        match = re.search(r'Sanitized browser screenshots: ([^\n]+)', read(e/(name+'.log')))
        if match:
            source=Path(match[1].strip())
            for p in sorted(source.glob('*.png')):
                out=e/'screenshots'/name/p.name
                out.parent.mkdir(parents=True,exist_ok=True)
                if not out.exists():
                    shutil.copyfile(p,out)

red = names(developer/'red-unit.log')
green = names(e/'transport.log')
historical = names(prior/'frontend.log')
complete = names(e/'frontend.log')
assert len(red) == 42 and len(green) == 43 and red < green, (len(red),len(green),sorted(red-green))
assert len(historical) == 71 and len(complete) == 83 and historical < complete, (len(historical),len(complete),sorted(historical-complete))
timing = [{'application':app,'fault':kind,'milliseconds':int(ms)} for app,kind,ms in re.findall(
    r'Recovery verified for (\S+) (\S+) in (\d+)ms with unchanged binding, tenant and expiry\.',read(e/'recovery-browser.log'))]
assert len(timing) == 6
assert all(x['milliseconds'] < 26000 for x in timing)
shutdown = js(e/'shutdown.json') if (e/'shutdown.json').is_file() else None
conflict = 'Independent product finding:' in read(e/'command-conflict-browser.log')
assert conflict and fresh['command-conflict-browser']['exit'] == 1
assert shutdown and not shutdown['reviewListeners'] and not shutdown['matchingGuardedProcesses']
assert fresh['five-app-browser']['counts']['pass'] == 49 and fresh['five-app-browser']['exit'] == 0
assert fresh['presence-browser']['counts']['pass'] == 9 and fresh['presence-browser']['exit'] == 0
checkpoint = {
    'verdict':'FAIL', 'updatedAt':datetime.now().astimezone().isoformat(),
    'candidate':dict(intake, closingMatches=521, closingProtectedMatches=51,
                     reviewedManifest=evidence_file(e/'reviewed-candidate.sha256')),
    'originalFinding':{'id':'F3-IA-001','verdict':'PASS','timings':timing,'acceptanceWindowMilliseconds':26000},
    'newBlockingFinding':{'id':'F3-IA-002','verdict':'FAIL','denial':'409 INVALID_PREPARATION_TRANSITION',
                         'log':fresh['command-conflict-browser']['log'],
                         'details':'A definitive business refusal closed an already authorized Kitchen connection from the browser. HTTP remained authorized with original identity, tenant, binding and deadline. The order did not change. Staff stayed online. Kitchen presence did not recover automatically in the observation interval.'},
    'fresh':fresh,'reusedIndependentBackend':reused,
    'reviewerObservations':{
        'five-app-browser-attempt1':'Customer QR received the cooked-item event, but the auto-collapsing dock was hidden at the observation. The unchanged rerun passed 49/49.',
        'command-conflict-browser-attempt1':'The fixture encountered the initial presence reconnecting state before exercising the action. The later checked run tested and confirmed the independent product blocker.',
        'original-presence-browser':'The original Admin continuity, canonical ID and stale-response assertions all passed. The transient case passed the real 503 assertions but timed out waiting for a brief Offline state to appear in the Admin polling UI. See the separate fresh API and browser recovery evidence.',
        'sdk-heartbeat-attempt1':'Required synthetic runtime settings were missing. The process stopped before executing the test. The subsequent isolated real SDK run passed.',
    },
    'assertionReconciliation':{'redNames':len(red),'finalNames':len(green),'removed':sorted(red-green),'added':sorted(green-red),
                               'priorFrontendNames':len(historical),'currentFrontendNames':len(complete),
                               'priorFrontendNamesMissing':sorted(historical-complete),'redLog':evidence_file(developer/'red-unit.log')},
    'screenshots':[evidence_file(p) for p in sorted((e/'screenshots').rglob('*.png'))],
    'reviewerFixtures':[evidence_file(p) for p in sorted(e.glob('*.cjs'))],
    'shutdown':shutdown,
}
(e/'verification.json').write_text(json.dumps(checkpoint,indent=2)+'\n',encoding='utf-8')
print('FAIL; candidate 521/521 and protected 51/51; completed records',sorted(fresh))
print('Red/final names',len(red),len(green),sorted(green-red),'prior/current frontend',len(historical),len(complete))


