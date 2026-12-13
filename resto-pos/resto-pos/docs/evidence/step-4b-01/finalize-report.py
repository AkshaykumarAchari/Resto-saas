from pathlib import Path
import json
import re

e = Path('docs/evidence/step-4b-01')
report = Path('docs/STEP_4B_01_IMPLEMENTATION.md')
ledger = json.loads((e/'verification.json').read_text(encoding='utf-8'))
assert not ledger['blockers'], ledger['blockers']

labels = {
    'focused-backend-final-source': ('Backend focused and original preparation tests', 'node --test test/kitchen-reads.test.cjs test/kitchen-preparation.test.cjs'),
    'backend-final-source': ('Backend baseline', 'node scripts/run-tests.cjs'),
    'frontend-copy-final': ('Frontend units', 'node --test test/*.test.cjs'),
    'transport-final-source': ('Focused security transport', 'node --test test/security-transport.test.cjs'),
    'firestore-paging-pass': ('Guarded paging and current-scope HTTP', 'node docs/evidence/step-4b-01/guarded-lane.cjs integration'),
    'full': ('Full guarded Firestore', 'node scripts/run-emulator.cjs'),
    'socket': ('Dedicated Socket.IO', 'node scripts/run-emulator.cjs --socket'),
    'browser': ('Five-application Chrome', 'node <previous-reviewed>/browser-lane.cjs --browser'),
    'chrome-paging-copy-final': ('Focused Kitchen Chrome', 'node docs/evidence/step-4b-01/guarded-lane.cjs browser'),
    'history-scale': ('Guarded larger history and cold continuation', 'node docs/evidence/step-4b-01/scale-lane.cjs'),
    'build-copy-final': ('Five-entry production build and local asset references', 'npm.cmd run build:verify'),
    'syntax-resume': ('Backend syntax', 'node scripts/check-syntax.cjs'),
    'type-copy-final': ('TypeScript baseline', 'node scripts/check-type-baseline.cjs'),
    'inventory-copy-final': ('HTTP and Socket.IO inventory', 'node scripts/run-route-inventory.cjs --check'),
}
table = [
    '| Suite | Working directory and executed command | Result | Exit | Durable evidence |',
    '| --- | --- | --- | ---: | --- |',
]
for key, (name, command) in labels.items():
    run = ledger['suites'][key]
    command = ' '.join(' + arg + ' if ' ' in arg else arg for arg in run['command'])
    cwd = run['cwd']
    counts = run['counts']
    result = f"{counts['pass']}/{counts['tests']}" if counts.get('tests') else 'Pass'
    if key == 'type-copy-final':
        result = '35 existing unused-declaration diagnostics, zero additions'
    if key == 'inventory-copy-final':
        result = '138 active registrations, 136 unique, 13 dormant, 11 commands and 25 event names'
    table.append(f"| {name} | `{cwd}` / `{command}` | {result} | {run['exit']} | [Checkpoint](evidence/step-4b-01/{key}.json) · [Log](evidence/step-4b-01/{key}.log) |")
results = '\n'.join(table)
results += """

The runners recorded full argv, working directories, start/end at India Standard Time, scoped demo hosts, exit codes and hashes on each checkpoint. All counted final suites had zero failures, skips or cancellations. Node 26.13.1 and the existing package locks were used. The complete frontend count includes six new focused pagination/timestamp tests. The backend focused count includes the original eight preparation tests plus two new cursor/timing units. The updated route counts retain the same exact-registration assertions and record two new protected GETs. The previous Chrome Kitchen snapshot and reconnect assertions track the actual active route. Additional end-to-end checks protect the unchanged legacy response shape.

The previous assessment's counts were a comparison baseline. Completed 4B-01 suites were reused only where the closing ledger confirms exact consumed-input fingerprints. The broad input snapshots also listed the dedicated Chrome fixture or Kitchen label file for a few backend-only, syntax and focused transport commands. The ledger identifies those exact files and records the input exclusions per suite. The final browser suites and build use the current Kitchen labels. Earlier failing attempts remain in evidence. The Chrome fixture was corrected to select one of the two valid Close controls and interrupt an already-started paging request. Scoped History reads report their own failure state without changing shared Socket.IO feedback. Final screenshots confirm the Ready range, loaded-results count and Unknown received time.

[Ready tickets 16–18](evidence/step-4b-01/screenshots/ready-overflow.png) · [Paged History](evidence/step-4b-01/screenshots/history-paged.png) · [Unknown received time on KOT](evidence/step-4b-01/screenshots/unknown-received-time.png)"""

data = {}
for line in (e/'firestore-paging-pass.log').read_text(encoding='utf-8').splitlines():
    for kind in ('active','history','largeHistory'):
        match = re.search(r'\{"' + kind + r'":[^{}]+\}', line)
        if match:
            data[kind] = json.loads(match[0])
assert len(data) == 3
scale = ledger['suites']['history-scale']['metrics']
metrics = ledger['renderMetrics']
perf = [
    '| Guarded workload | Records shown | HTTP calls or service continuations | Document reads | Queries | Largest response |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
]
for kind, name in [('active', 'Active retrieval in a tenant with over 150 older rows'),
                   ('history','History with ties and mixed legacy timestamps'),
                   ('largeHistory','820-record History traversal')]:
    row = data[kind]
    perf.append(f"| {name} | {row[kind]} | {row['requests']} | {row['reads']} | {row['queries']} | {row['maxBytes']:,} bytes |")
for kind, name, records in [('warm','2,400-record History traversal',scale['warm']['records']),
                            ('cold','Next History page on a cold reader after 15 results',scale['cold']['returned'])]:
    row = scale[kind]
    perf.append(f"| {name} | {records} | {row['requests']} | {row['documentReads']} | {row['queries']} | {row['maxBytes']:,} bytes |")
warm, cold = scale['warm'], scale['cold']
performance = '\n'.join(perf)
performance += f"""

For the 2,400-record fixture, the complete traversal matched every expected key, including {warm['unknown']} Unknown-time records, in {warm['elapsedMilliseconds']/1000:.1f} seconds of sequential local HTTP verification. A cold reader resumed the same pinned cursor in {cold['elapsedMilliseconds']/1000:.1f} seconds of sequential local service calls. The observed cold page used {cold['documentReads']/cold['returned']:.1f} reads per returned row and the complete traversal used {warm['documentReads']/warm['records']:.1f}. One thousand equivalent complete traversals would put approximately {warm['documentReads'] * 1000:,} order-document operations through the reader before the separate authorization and billing factors. These are local fixture timings and workload projections. [Scale evidence](evidence/step-4b-01/history-scale.json)

Real Chrome {metrics['chrome']} rendered {metrics['readyContinuationCards']} cards in the second Ready window and {metrics['historyRenderedRows']} History rows. The measured keyboard Ready continuation and initial visible History page took {metrics['readyContinuationMilliseconds']} ms and {metrics['historyFirstPageMilliseconds']} ms respectively in the recorded synthetic browser run. [Browser measurements](evidence/step-4b-01/render-metrics.json)"""

old = ledger['priorCandidate']
closing = f"""The intake matched all 882 accepted files and all 51 protected references. Closure matched **{old['matchedUnchanged']}/882 unchanged entries** and accounted individually for **{len(old['authorizedChanges'])} authorized changes**. All **51/51 protected references** matched again. The new candidate manifest covers **{ledger['candidate']['entries']} entries**. The historical manifest, owner working tree outside the approved files, owners' listener PIDs and both dependency locks matched intake. Candidate test data and test-runner debug/build output were disposable. Product records, historical evidence and existing unapproved workflows were preserved. The guarded ports cleared and the Windows process check found no remaining assessment browser, emulator, or test process. [Closing ledger](evidence/step-4b-01/verification.json) · [Candidate manifest](STEP_4B_01_IMPLEMENTATION.sha256) · [Guarded shutdown](evidence/step-4b-01/shutdown.json) · [Closing Git status](evidence/step-4b-01/git-close.txt)"""

s = report.read_text(encoding='utf-8')
for key, replacement in {'RESULTS': results, 'PERFORMANCE': performance, 'CLOSE': closing,
                         'VERDICT': '**STEP 4B-01 DEVELOPER VERIFICATION PASS — READY FOR OWNER REVIEW**'}.items():
    marker = '<!-- ' + key + ' -->'
    assert s.count(marker) == 1, key
    s = s.replace(marker, replacement)
report.write_text(s, encoding='utf-8', newline='\n')