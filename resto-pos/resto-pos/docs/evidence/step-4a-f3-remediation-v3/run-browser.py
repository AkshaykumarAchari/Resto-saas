from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, os, re, subprocess, sys

e = Path('docs/evidence/step-4a-f3-remediation-v3')
review = e.parent/'step-4a-f3-independent-reacceptance-v2'
v1 = e.parent / 'step-4a-f3-independent-reacceptance-v1'
dev = e.parent / 'step-4a-f3-remediation-v2'
cases = {
    'original-conflict': (v1/'command-conflict-browser.cjs', [v1/'command-conflict-cases.cjs']),
    'expanded-refusals': (dev/'scoped-refusal-browser.cjs', [dev/'scoped-refusal-cases.cjs']),
    'recovery-browser': (v1/'recovery-browser.cjs', [v1/'recovery-cases.cjs']),
    'recovery-expiry': (v1/'recovery-expiry.cjs', []),
    'red-malformed-browser': (review/'malformed-error-browser.cjs', [review/'malformed-error-cases.cjs']),
    'malformed-browser': (review/'malformed-error-browser.cjs', [review/'malformed-error-cases.cjs']),
}
guard = r':(?:28085|29150|24400|24500)\s+.*LISTENING'
owner = r':(?:5000|5173|8085|9150)\s+.*LISTENING'

def listeners(pattern):
    output = subprocess.check_output(['netstat', '-ano', '-p', 'tcp'], text=True)
    return [line.strip() for line in output.splitlines() if re.search(pattern,line)]

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def run(name):
    checkpoint = e/(name+'.json')
    assert not checkpoint.exists(), checkpoint
    assert not listeners(guard), 'Another process owns a guarded port.'
    original_owner = listeners(owner)
    wrapper, fixtures = cases[name]
    log = e/(name+'.log')
    inputs = e/(name+'.inputs.sha256')
    files = set(fixtures + [wrapper, Path(__file__)])
    for entry in (e/'baseline-candidate.sha256').read_text(encoding='utf8').splitlines():
        _, path = entry.split('  ', 1)
        if path.startswith(('frontend/', 'backend/', 'scripts/')) or path in ('firebase.json','firestore.rules','firestore.indexes.json'):
            files.add(Path(path))
    root=Path.cwd()
    inputs.write_bytes(''.join(digest(p)+'  '+(p.relative_to(root) if p.is_absolute() else p).as_posix()+'\n' for p in sorted(files)).encode('utf8'))
    command = ['node', wrapper.as_posix()]
    env = os.environ.copy()
    env['FIRESTORE_EMULATOR_HOST'] = '127.0.0.1:28085'
    start = datetime.now().astimezone().isoformat()
    print(start, name, ' '.join(command), flush=True)
    with log.open('wb') as out:
        result = subprocess.run(command, env=env, stdout=out, stderr=subprocess.STDOUT)
    log_text = log.read_text(encoding='utf8', errors='replace')
    def count(label):
        nums = re.findall(r'^(?:\u2139|#) '+label+r' (\d+)', log_text, re.M)
        return int(nums[-1]) if nums else None
    record = {'startedAt':start, 'finishedAt':datetime.now().astimezone().isoformat(), 'command':command,
              'exit':result.returncode, 'counts':{label:count(label) for label in ('tests','pass','fail','skipped','cancelled')},
              'log':log.as_posix(), 'logSha256':digest(log), 'inputs':inputs.as_posix(), 'inputsSha256':digest(inputs),
              'guardedListenersAfter':listeners(guard), 'ownerListenersBefore':original_owner, 'ownerListenersAfter':listeners(owner)}
    checkpoint.write_text(json.dumps(record,indent=2)+'\n',encoding='utf8')
    print(name, result.returncode, record['counts'], flush=True)
    return result.returncode

for name in sys.argv[1:]:
    if run(name):
        sys.exit(1)

