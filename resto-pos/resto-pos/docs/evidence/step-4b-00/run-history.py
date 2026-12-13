from datetime import datetime
from hashlib import sha256
import json
import os
from pathlib import Path
import re
import subprocess

root = Path.cwd()
evidence = root / 'docs/evidence/step-4b-00'
pattern = re.compile(r':(?:28085|29150|24400|24500)\s+.*LISTENING')

def listeners():
    output = subprocess.check_output(['netstat', '-ano', '-p', 'tcp'], text=True)
    return [line.strip() for line in output.splitlines() if pattern.search(line)]

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

def now():
    return datetime.now().astimezone().isoformat()

record = evidence / 'history-cap.json'
assert not record.exists(), 'Preserve completed checkpoint'
assert not listeners(), 'History fixture ports already in use'
inputs = evidence / 'history-cap.inputs.sha256'
paths = [
    'backend/order-history.js', 'backend/kitchen-preparation.js', 'backend/ordering.js',
    'backend/security.js', 'backend/security-policy.js', 'backend/outbox.js', 'backend/config/runtime.js',
    'backend/scripts/run-emulator.cjs', 'backend/scripts/emulator-child.cjs',
    'backend/test/network-guard.cjs', 'backend/package-lock.json', 'firebase.json',
    'firestore.rules', 'firestore.indexes.json',
    'docs/evidence/step-4b-00/history-cap.cjs', 'docs/evidence/step-4b-00/history-lane.cjs',
    'docs/evidence/step-4b-00/run-history.py',
]
inputs.write_text(''.join(digest(root / name) + '  ' + name + '\n' for name in paths), encoding='utf-8')
command = ['node', 'docs/evidence/step-4b-00/history-lane.cjs']
log = evidence / 'history-cap.log'
started = now()
with log.open('wb') as output:
    result = subprocess.run(command, env={**os.environ, 'FIRESTORE_EMULATOR_HOST': '127.0.0.1:28085'},
                            stdout=output, stderr=subprocess.STDOUT)
after = listeners()
checkpoint = {'startedAt': started, 'finishedAt': now(), 'command': command, 'cwd': '.',
              'project': 'demo-reztro-4b00-history', 'firestore': '127.0.0.1:28085',
              'exit': result.returncode, 'isolatedListenersAfter': after,
              'log': log.relative_to(root).as_posix(), 'logSha256': digest(log),
              'inputs': inputs.relative_to(root).as_posix(), 'inputsSha256': digest(inputs)}
record.write_text(json.dumps(checkpoint, indent=2) + '\n', encoding='utf-8')
print(json.dumps(checkpoint))
raise SystemExit(result.returncode or bool(after))