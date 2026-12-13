from collections import Counter
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess

root = Path.cwd()
evidence = Path('docs/evidence/step-4b-00')
report = Path('docs/STEP_4B_00_PREIMPLEMENTATION_ASSESSMENT.md')
inventory = Path('docs/STEP_4B_00_FEATURE_INVENTORY.md')
protected = Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
intake = json.loads((evidence / 'intake.json').read_text(encoding='utf-8'))
current = Path(intake['acceptedManifest'])
record_names = ['unit', 'frontend', 'full', 'five-app-browser', 'transport',
                'socket', 'build', 'syntax', 'types', 'inventory', 'history-cap']
expected_counts = {'unit': 72, 'frontend': 123, 'full': 407, 'five-app-browser': 49,
                   'transport': 83, 'socket': 39}

def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()

def check_manifest(path):
    entries = [line.split('  ', 1) for line in Path(path).read_text(encoding='utf-8-sig').splitlines()]
    assert len({name for _, name in entries}) == len(entries), str(path)
    differences = []
    for expected, name in entries:
        target = Path(name)
        if not target.is_file() or digest(target) != expected:
            differences.append(name)
    return {'entries': len(entries), 'matches': len(entries) - len(differences),
            'differences': differences, 'sha256': digest(path)}

def artifact_path(path):
    value = path.as_posix()
    return (value.startswith('docs/evidence/step-4b-00/') or
            value in (report.as_posix(), inventory.as_posix()))

def product_status(rows):
    return Counter(line for line in rows if not artifact_path(Path(line[3:])))

def closure_git():
    repo = ['git', '-c', 'safe.directory=' + root.as_posix()]
    after = subprocess.check_output([*repo, 'status', '--porcelain=v1', '-uall']).decode('utf-8').splitlines()
    (evidence / 'git-close.txt').write_text('\n'.join(after) + '\n', encoding='utf-8')
    before = (evidence / 'git-intake.txt').read_text(encoding='utf-8-sig').splitlines()
    earlier, final = product_status(before), product_status(after)
    return {'before': len(before), 'after': len(after), 'productChangesBefore': len(earlier),
            'productChangesAfter': len(final), 'addedOutsideAssessment': list((final - earlier).elements()),
            'missingOutsideAssessment': list((earlier - final).elements()),
            'head': subprocess.check_output([*repo, 'rev-parse', 'HEAD'], text=True).strip(),
            'status': (evidence / 'git-close.txt').as_posix()}

def check_links(paths):
    errors = []
    for source in paths:
        contents = source.read_text(encoding='utf-8')
        for link in re.findall(r'\]\(([^)]+)\)', contents):
            target = link.split('#', 1)[0]
            if target and not re.match(r'\w+://', target):
                path = (source.parent / target).resolve()
                if path != (evidence / 'verification.json').resolve() and not path.exists():
                    errors.append(f'{source}: {link}')
    return errors

records = {}
blockers = []
for name in record_names:
    path = evidence / (name + '.json')
    if not path.exists():
        blockers.append(name + ' lacks a completed checkpoint')
        continue
    run = json.loads(path.read_text(encoding='utf-8-sig'))
    inputs = check_manifest(run['inputs'])
    outputs_match = digest(run['log']) == run['logSha256'] and inputs['sha256'] == run['inputsSha256']
    counts = run.get('counts', {})
    expected = expected_counts.get(name)
    counts_match = expected is None or (counts.get('tests') == counts.get('pass') == expected and
        all(counts.get(key) == 0 for key in ('fail', 'skipped', 'cancelled')))
    if inputs['differences'] or not outputs_match or run['exit'] != 0 or not counts_match or run.get('isolatedListenersAfter'):
        blockers.append(name + ' failed exit, expected count, input fingerprint or shutdown check')
    records[name] = {'record': path.as_posix(), **run, 'inputsAtClose': inputs, 'outputsMatch': outputs_match,
                     'expectedPasses': expected}
candidate = check_manifest(current)
refs = check_manifest(protected)
git = closure_git()
shutdown_file = evidence / 'shutdown.json'
shutdown = json.loads(shutdown_file.read_text(encoding='utf-8-sig')) if shutdown_file.exists() else {}
if candidate['matches'] != 882 or candidate['sha256'] != intake['acceptedHash'] or digest(evidence / 'accepted-candidate.sha256') != candidate['sha256']:
    blockers.append('accepted candidate fingerprints')
if refs['matches'] != 51 or refs['sha256'] != intake['protectedHash']:
    blockers.append('protected reference fingerprints')
if git['head'] != intake['head'] or git['addedOutsideAssessment'] or git['missingOutsideAssessment']:
    blockers.append('Git status or HEAD changed outside assessment files')
if not shutdown or not shutdown.get('querySucceeded') or shutdown.get('guardedListeners') or shutdown.get('guardedProcesses') or set(shutdown.get('ownerListeners', [])) != set(intake['ownerListenersBefore']):
    blockers.append('guarded shutdown or owner listener verification')
links = check_links([report, inventory])
if links:
    blockers.append('broken assessment evidence links: ' + ', '.join(links))
ledger = {'checkedAt': datetime.now().astimezone().isoformat(),
          'assessment': 'STEP 4B-00', 'candidate': candidate, 'protected': refs,
          'git': git, 'shutdown': shutdown, 'suites': records,
          'localLinkIssues': links, 'ownerApprovalRequests': ['H01a', 'H01b', 'H02', 'H03', 'H04', 'H05', 'H06', 'H07'],
          'blockers': blockers}
(evidence / 'verification.json').write_text(json.dumps(ledger, indent=2) + '\n', encoding='utf-8')
print(json.dumps({key: value for key, value in ledger.items() if key not in ('suites', 'shutdown')}, indent=2))
print('Suite exits:', {name: run['exit'] for name, run in records.items()})
raise SystemExit(bool(blockers))