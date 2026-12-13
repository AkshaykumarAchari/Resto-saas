from collections import Counter
from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, re, subprocess, sys

evidence = Path('docs/evidence/step-4b-01')
report = Path('docs/STEP_4B_01_IMPLEMENTATION.md')
matrix = Path('docs/STEP_4B_01_FEATURE_PRESERVATION.md')
new_manifest = Path('docs/STEP_4B_01_IMPLEMENTATION.sha256')
intake = json.loads((evidence/'intake.json').read_text(encoding='utf-8-sig'))
baseline = Path(intake['candidate']['manifest'])
protected = Path(intake['protected']['manifest'])
authorized = {
    'backend/security-policy.js', 'backend/server.js', 'backend/test/baseline.test.cjs',
    'backend/test/frontend-security.test.cjs', 'firestore.indexes.json', 'P0_ROUTE_EVENT_INVENTORY.md',
    'docs/route-event-inventory.json', 'frontend/src/pages/kitchen/KitchenApp.tsx',
    'frontend/src/pages/kitchen/kitchen.css',
}
added_source = {
    'backend/kitchen-reads.js', 'backend/test/kitchen-reads.test.cjs',
    'backend/test/kitchen-paging-fixture.cjs', 'backend/test/kitchen-paging-integration.cjs',
    'backend/test/kitchen-paging-browser.cjs', 'frontend/src/pages/kitchen/kitchenPaging.ts',
    'frontend/src/pages/kitchen/kitchenTicketTime.ts', 'frontend/src/pages/kitchen/useKitchenHistory.ts',
    'frontend/test/kitchen-paging.test.cjs',
}
included_documents = {
    report.as_posix(), matrix.as_posix(),
    'docs/STEP_4B_00_PREIMPLEMENTATION_ASSESSMENT.md', 'docs/STEP_4B_00_FEATURE_INVENTORY.md',
    'docs/evidence/step-4b-00/verification.json', 'docs/evidence/step-4b-00/accepted-candidate.sha256',
}
planned = {
    'focused-backend-final-source': 10, 'backend-final-source': 72, 'frontend-copy-final': 129,
    'transport-final-source': 83, 'full': 407, 'socket': 39, 'browser': 49,
    'firestore-paging-pass': 7, 'chrome-paging-copy-final': 5, 'syntax-resume': None, 'history-scale': None,
    'inventory-copy-final': None, 'type-copy-final': None, 'build-copy-final': None,
}

def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()

def entries(manifest):
    result = {}
    for line in Path(manifest).read_text(encoding='utf-8-sig').splitlines():
        hash_, name = line.split('  ', 1)
        assert re.fullmatch(r'[a-f0-9]{64}', hash_) and name not in result
        result[name] = hash_
    return result

def changes(previous):
    result = {}
    for name, hash_ in previous.items():
        actual = digest(name) if Path(name).is_file() else None
        if actual != hash_:
            result[name] = {'before': hash_, 'after': actual}
    return result

def status_rows(status):
    return Counter(line for line in status.splitlines() if line[3:] not in authorized | added_source |
                   {report.as_posix(), matrix.as_posix(), new_manifest.as_posix()} and
                   not line[3:].startswith(evidence.as_posix() + '/'))

def clock(): return datetime.now().astimezone().isoformat()
base_entries, protected_entries = entries(baseline), entries(protected)
changed = changes(base_entries)
protected_changed = changes(protected_entries)
git_status = subprocess.check_output(['git','status','--porcelain=v1','-uall']).decode('utf-8')
original = status_rows((evidence/'git-intake.txt').read_text(encoding='utf-8-sig'))
current = status_rows(git_status)
diffs = {'added': list((current-original).elements()), 'removed': list((original-current).elements())}
head = subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
(evidence/'git-close.txt').write_text(git_status,encoding='utf-8')
blockers = []
if len(base_entries) != 882 or digest(baseline) != intake['candidate']['sha256'] or set(changed) != authorized or any(not v['after'] for v in changed.values()):
    blockers.append('Accepted candidate comparison outside expected changes')
if len(protected_entries) != 51 or digest(protected) != intake['protected']['sha256'] or protected_changed:
    blockers.append('Protected reference integrity')
if head != intake['head'] or any(diffs.values()):
    blockers.append('Git status outside approved scope')
if any(not Path(name).exists() for name in added_source | included_documents):
    blockers.append('A required candidate or documentation file is missing')

# These records capture a broad tree. Scope each reuse to the commands'
# actual consumed inputs; log and original snapshot hashes still must match.
browser_fixture = 'backend/test/kitchen-paging-browser.cjs'
paging_labels = 'frontend/src/pages/kitchen/KitchenApp.tsx'
reusable = {
    'focused-backend-final-source': {browser_fixture, paging_labels},
    'backend-final-source': {browser_fixture, paging_labels},
    'transport-final-source': {browser_fixture, paging_labels},
    'syntax-resume': {paging_labels},
    'firestore-paging-pass': {paging_labels},
}
results = {}
for label, expected in planned.items():
    path = evidence/(label+'.json')
    if not path.is_file():
        blockers.append(label + ' has no completed checkpoint')
        continue
    outcome = json.loads(path.read_text(encoding='utf8'))
    passed = outcome['exit'] == 0 and not outcome['listenersAfter']
    counts = outcome['counts']
    if expected is not None:
        passed = passed and counts['tests'] == counts['pass'] == expected and (
            counts['fail'] == counts['skipped'] == counts['cancelled'] == 0)
    valid = digest(outcome['log']) == outcome['logSha256'] and digest(outcome['inputs']) == outcome['inputsSha256']
    inputs = changes(entries(outcome['inputs']))
    excluded = {path: change for path, change in inputs.items() if path in reusable.get(label, set())}
    consumed = {name: change for name, change in inputs.items() if name not in excluded}
    if label == 'history-scale' and not outcome.get('metrics'):
        passed = False
    if not passed or not valid or consumed:
        blockers.append(label + ' exit/count/fingerprint/cleanup verification')
    results[label] = {**outcome, 'checkpoint': path.as_posix(), 'verified': passed and valid and not consumed,
                      'changedInputs': consumed, 'changedButUnconsumedInputs': excluded}

shutdown_file = evidence/'shutdown.json'
shutdown = json.loads(shutdown_file.read_text(encoding='utf-8-sig')) if shutdown_file.exists() else {}
if not shutdown or not shutdown.get('querySucceeded') or shutdown.get('guardedListeners') or shutdown.get('guardedProcesses') or set(shutdown.get('ownerListeners', [])) != set(intake['ownerListeners']):
    blockers.append('Guarded shutdown and owner listener check')

captures = {}
for filename in ('ready-overflow.png','history-paged.png','unknown-received-time.png'):
    path = evidence/'screenshots'/filename
    if path.is_file(): captures[path.as_posix()] = digest(path)
    else: blockers.append('Missing guarded screenshot ' + filename)
metrics = evidence/'render-metrics.json'
if not metrics.exists(): blockers.append('Missing Chrome rendering metrics')

candidate_paths = set(base_entries) | added_source | included_documents
candidate_paths.update((evidence / name).as_posix() for name in ('guarded-lane.cjs','guarded-child.cjs','run.py','scale-lane.cjs','history-scale.cjs','run-scale.py','intake.py','verify-close.py','finalize-report.py'))
candidate_paths.update(captures.keys())
if metrics.exists(): candidate_paths.add(metrics.as_posix())
missing = sorted(path for path in candidate_paths if not Path(path).is_file())
if missing: blockers.extend('Missing candidate file ' + path for path in missing)
if '--publish' in sys.argv and not missing:
    new_manifest.write_text(''.join(digest(p)+'  '+p+'\n' for p in sorted(candidate_paths)),encoding='utf-8',newline='\n')
    assert not changes(entries(new_manifest)), 'Closing manifest cannot be verified'

ledger = {
    'checkedAt': clock(), 'head': head, 'approvals': intake['approvals'],
    'priorCandidate': {'entries': len(base_entries), 'matchedUnchanged': len(base_entries)-len(changed),
                       'authorizedChanges': changed, 'baselineDigest': digest(baseline)},
    'protected': {'entries': len(protected_entries), 'differences': protected_changed, 'sha256': digest(protected)},
    'candidate': {'entries': len(candidate_paths), 'sha256': digest(new_manifest) if new_manifest.exists() else None},
    'newSource': sorted(added_source), 'gitOutsideScope': diffs, 'shutdown': shutdown,
    'suites': results, 'screenshots': captures,
    'renderMetrics': json.loads(metrics.read_text(encoding='utf8')) if metrics.exists() else None,
    'blockers': blockers,
}
(evidence/'verification.json').write_text(json.dumps(ledger,indent=2)+'\n',encoding='utf8')
print(json.dumps({key:value for key,value in ledger.items() if key not in ('suites','shutdown')},indent=2))
raise SystemExit(bool(blockers))