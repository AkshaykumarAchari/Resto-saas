from pathlib import Path
from hashlib import sha256
from datetime import datetime
import json
import re
import shutil
import sys

root = Path.cwd()
e = Path('docs/evidence/step-4a-f3-remediation-v2')
prior = e.parent / 'step-4a-f3-independent-reacceptance-v1'
base = Path('docs/STEP_4A_F3_REMEDIATION_V1.sha256')
protected = Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
report = Path('docs/STEP_4A_F3_REMEDIATION_V2.md')
manifest_file = Path('docs/STEP_4A_F3_REMEDIATION_V2.sha256')
source_changes = {
    'backend/security-realtime.js',
    'backend/test/socket-security.test.cjs',
    'docs/route-event-inventory.json',
    'P0_ROUTE_EVENT_INVENTORY.md',
    'frontend/src/utils/secureSocket.ts',
    'frontend/test/security-transport.test.cjs',
}

def raw(path):
    return path.read_bytes()

def sha(path):
    return sha256(raw(path)).hexdigest()

def read(path):
    value = raw(path)
    encoding = 'utf-16' if value.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig'
    return value.decode(encoding, errors='replace').replace('\r\n', '\n')

def js(path):
    return json.loads(read(path))

def info(path):
    return {'path': path.as_posix(), 'sha256': sha(path)}

def entries(path):
    return {name: digest for digest, name in (line.split('  ', 1) for line in read(path).splitlines() if line)}

def counts(path):
    results = {}
    for name in ('tests', 'pass', 'fail', 'cancelled', 'skipped'):
        found = re.findall(r'^(?:\u2139|#) '+name+r' (\d+)', read(path), re.M)
        if found:
            results[name] = int(found[-1])
    return results

def snapshot(paths, out):
    out.write_bytes(''.join(sha(Path(name)) + '  ' + name + '\n' for name in sorted(paths)).encode('utf-8'))

intake = js(e/'intake.json')
baseline = entries(base)
protect = entries(protected)
assert len(baseline)==521 and sha(base)==intake['candidate']['sha256']
assert len(protect)==51 and sha(protected)==intake['protected']['sha256']
assert all(Path(p).is_file() and sha(Path(p))==digest for p,digest in protect.items())
changes = {p for p,digest in baseline.items() if sha(Path(p))!=digest}
assert changes==source_changes, sorted(changes)
snapshot(baseline, e/'current-source.sha256')

suites = {}
direct = {
    'syntax': ('backend', ['npm', 'run', 'check:syntax']),
    'red-unit': ('frontend', ['node', '--test', 'test/security-transport.test.cjs']),
    'transport': ('frontend', ['node', '--test', 'test/security-transport.test.cjs']),
    'frontend': ('frontend', ['npm', 'test']),
    'types': ('frontend', ['npm', 'run', 'typecheck:baseline']),
    'build': ('frontend', ['npm', 'run', 'build:verify']),
    'build-sandbox-attempt': ('frontend', ['npm', 'run', 'build:verify']),
    'inventory': ('.', ['node', 'scripts/run-route-inventory.cjs', '--check']),
    'sdk-heartbeat': ('.', ['node', '--test', (prior/'sdk-heartbeat.test.cjs').as_posix()]),
}
for name, (cwd, command) in direct.items():
    output, code_file = e/(name+'.log'), e/(name+'.exit')
    if not code_file.is_file():
        continue
    suites[name] = {'cwd':cwd, 'command':command, 'exit':int(read(code_file).strip()), 'counts':counts(output),
                    'log':info(output), 'exitFile':info(code_file), 'currentSourceSnapshot':info(e/'current-source.sha256')}
    if name=='red-unit':
        suites[name]['runtimeFingerprint'] = baseline['frontend/src/utils/secureSocket.ts']
        suites[name]['testFingerprint'] = sha(Path('frontend/test/security-transport.test.cjs'))
    if name=='sdk-heartbeat':
        suites[name]['harness'] = info(prior/'sdk-heartbeat.test.cjs')
        suites[name]['installedInputs'] = [info(Path(path)) for path in (
            'frontend/node_modules/socket.io-client/package.json', 'frontend/node_modules/engine.io-client/package.json',
            'backend/node_modules/socket.io/package.json')]

screenshots = {
    'green-conflict-browser': {'f1-kitchen-alias.png'},
    'red-conflict-browser': {'authorized-command-conflict-kitchen-offline.png'},
    'scoped-refusal-browser': {'combined-presence-after-scoped-refusals.png'},
    'recovery-browser': {'kitchen-handshake-recovered.png', 'staff-dashboard-handshake-recovered.png',
                         'kitchen-auth-http-recovered.png', 'kitchen-server-http-recovered.png',
                         'staff-dashboard-room-recovered.png', 'staff-dashboard-revalidation-recovered.png'},
    'presence-browser': {'presence-both.png', 'presence-unavailable.png'},
    'five-app-browser': {'f1-admin-alias.png', 'f1-platform-alias.png', 'f1-kitchen-alias.png', 'f1-staff-dashboard-alias.png'},
}
for path in sorted(e.glob('*.json')):
    if path.stem in ('intake','verification','shutdown'):
        continue
    record = js(path)
    if 'command' not in record:
        continue
    name = path.stem
    log = e/(name+'.log')
    inputs = e/(name+'.inputs.sha256')
    assert sha(log)==record.get('sha256', record.get('logSha256')), name
    assert sha(inputs)==record.get('fingerprintSha256', record.get('inputsSha256')), name
    actual_differences = sorted(p for p,h in entries(inputs).items() if not Path(p).is_file() or sha(Path(p))!=h)
    suites[name] = dict(record, log=info(log), inputs=info(inputs), checkpoint=info(path),
                        fingerprintDifferencesToClosingTree=actual_differences)
    if name in ('red-conflict-browser','green-conflict-browser'):
        original_runner=e/'run-original-conflict.py'
        assert sha(original_runner)==entries(inputs)[(e/'run-conflict.py').as_posix()]
        suites[name]['originalRunner']=info(original_runner)
    if name in ('socket', 'full', 'presence-browser', 'five-app-browser',
                'recovery-browser', 'recovery-expiry', 'scoped-refusal-browser', 'green-conflict-browser'):
        # The baseline Node suite alone loads the machine inventory. None of
        # these executions loads the generated route-reference documentation.
        allowed = {'P0_ROUTE_EVENT_INVENTORY.md', 'docs/route-event-inventory.json'}
        if name=='green-conflict-browser': allowed |= {'backend/test/socket-security.test.cjs', (e/'run-conflict.py').as_posix()}
        assert set(actual_differences) <= allowed, (name,actual_differences)
    possible = re.search(r'Sanitized browser screenshots: ([^\n]+)', read(log))
    if possible and name in screenshots:
        for img in screenshots[name]:
            source = Path(possible[1].strip())/img
            if source.is_file():
                output = e/'screenshots'/name/img
                output.parent.mkdir(parents=True,exist_ok=True)
                if not output.is_file():
                    shutil.copyfile(source,output)

prior_review = js(prior/'verification.json')
prior_baselines = {}
for name, required in [('unit',72),('full',406)]:
    record=prior_review['reusedIndependentBackend'][name]
    inputs=Path(record['inputs'])
    assert sha(inputs)==record['inputsSha256']
    assert sha(Path(record['log']))==record['logSha256']
    assert record['counts']['pass']==required
    old = entries(inputs)
    mismatches = sorted(p for p,h in old.items() if sha(Path(p))!=h)
    assert 'backend/security-realtime.js' in mismatches
    prior_baselines[name]={'priorPass':required, 'exit':record['exit'], 'inputs':info(inputs),
                           'mismatchesAgainstV2':mismatches, 'disposition':'Comparison only. Backend runtime change invalidated prior acceptance evidence for affected behavior.'}

mandatory = {
    'transport':46, 'frontend':86, 'socket':39, 'unit':72, 'full':407,
    'green-conflict-browser':7, 'scoped-refusal-browser':9, 'recovery-browser':12,
    'recovery-expiry':3, 'presence-browser':9, 'five-app-browser':49, 'sdk-heartbeat':1,
    'build':None, 'types':None, 'inventory':None, 'syntax':None,
}
pending = [name for name in mandatory if name not in suites]
nonpassing = []
for name, expected in mandatory.items():
    if name not in suites:
        continue
    record = suites[name]
    found = record['counts']
    if record['exit'] or expected is not None and (found.get('pass')!=expected or found.get('tests')!=expected):
        nonpassing.append(name)
shutdown = js(e/'shutdown.json') if (e/'shutdown.json').exists() else None
if not shutdown:
    pending.append('shutdown')
elif shutdown['reviewListeners'] or shutdown['matchingGuardedProcesses']:
    nonpassing.append('shutdown')
status = 'FAIL' if nonpassing else 'INCOMPLETE' if pending else 'DEVELOPER PASS'
assert suites['red-unit']['exit']==1 and suites['red-unit']['counts']['pass']==44
assert suites['red-conflict-browser']['exit']==1 and suites['red-conflict-browser']['counts']['pass']==5
timings = []
recovery_log = e/'recovery-browser.log'
if 'recovery-browser' in suites:
    timings = [{'application':app,'scenario':case,'milliseconds':int(duration)} for app,case,duration in re.findall(
        r'Recovery verified for (\S+) (\S+) in (\d+)ms with unchanged binding, tenant and expiry\.', read(recovery_log))]
    if len(timings)!=6 or any(row['milliseconds']>=26000 for row in timings):
        nonpassing.append('six-path recovery window')
        status='FAIL'

data = {'verdict':status,'updatedAt':datetime.now().astimezone().isoformat(), 'intake':intake,'sourceChanges':sorted(changes),
        'protectedVerified':len(protect), 'closingSourceFingerprints':info(e/'current-source.sha256'),
        'mandatory':mandatory,'suites':suites,'pending':pending,'nonpassing':nonpassing,
        'recoveryMilliseconds':timings, 'historicalBackendEvidence':prior_baselines,
        'historicalIndependentEvidence':info(prior/'verification.json'),
        'scopeMatrix':info(e/'error-disposition.md'), 'shutdown':shutdown,
        'historicalFixtureLimits': {
            'notificationDock': 'The original cooked-item event arrived, but its automatic dock collapse outlasted the visual wait. The unchanged previous rerun and the V2 run passed.',
            'offlinePoll': 'The original historical fixture required an Offline UI sample despite a 10-second poll. The unchanged six-path fixture verifies absence in the authoritative API and requires eventual correct rendering.',
        },
        'v2FixtureCorrections': {
            'scoped-refusal-browser-attempt1': 'The disposable QR menu did not contain a category and the test stopped before exercising refusals.',
            'scoped-refusal-browser-attempt2': 'A one-socket assumption was incorrect for the Admin home and notification consumers. The final test records the original count, instance and disconnect counters before sending commands, and requires them to remain unchanged.',
            'build-sandbox-attempt': 'esbuild could not read a parent directory in the sandbox. The normal five-entry build and verification passed with approved directory read access.',
            'unit-pre-inventory': 'The baseline checks found stale generated line references. Regeneration and the fresh full unit suite passed.',
        },
        'screenshots':[info(p) for p in sorted((e/'screenshots').rglob('*.png'))]}
(e/'verification.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
print(status, 'pending:',pending,'nonpassing:',nonpassing)
for name in mandatory:
    if name in suites:
        print(name, suites[name]['counts'], suites[name]['exit'])
if '--close' in sys.argv:
    assert report.is_file()
    additions = {p.as_posix() for p in e.rglob('*') if p.is_file()}
    additions |= {p.as_posix() for p in prior.rglob('*') if p.is_file()}
    additions |= {'docs/STEP_4A_F3_INDEPENDENT_REACCEPTANCE_V1.md', report.as_posix()}
    snapshot(set(baseline)|additions, manifest_file)
    result=entries(manifest_file)
    assert all(sha(Path(p))==digest for p,digest in result.items())
    print('Final manifest:',len(result),sha(manifest_file))


