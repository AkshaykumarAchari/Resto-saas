from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, os, re, subprocess, sys

root = Path.cwd()
e = Path('docs/evidence/step-4a-f3-independent-reacceptance-v3')
prior = e.parent/'step-4a-f3-independent-reacceptance-v1'
commands = {
    'syntax':('backend', ['npm.cmd','run','check:syntax']),
    'transport':('frontend', ['node','--test','test/security-transport.test.cjs']),
    'frontend':('frontend', ['npm.cmd','test']),
    'types':('frontend', ['npm.cmd','run','typecheck:baseline']),
    'inventory':('.', ['node','scripts/run-route-inventory.cjs','--check']),
    'build':('frontend', ['npm.cmd','run','build:verify']),
    'sdk-heartbeat':('.', ['node','--test',(prior/'sdk-heartbeat.test.cjs').as_posix()]),
}
env = os.environ.copy()
entries = [line.split('  ',1)[1] for line in (e/'reviewed-candidate.sha256').read_text(encoding='utf8').splitlines()]
def hash(path):
    return sha256(Path(path).read_bytes()).hexdigest()
def now():
    return datetime.now().astimezone().isoformat()

for name in sys.argv[1:]:
    cwd, cmd = commands[name]
    log = e/(name+'.log')
    checkpoint = e/(name+'.json')
    assert not log.exists() and not checkpoint.exists(), name
    inputs = [p for p in entries if p.startswith('frontend/')]
    run_env = env.copy()
    if name in ('inventory','syntax'):
        inputs += [p for p in entries if p.startswith(('backend/','scripts/')) or p in
                   ('P0_ROUTE_EVENT_INVENTORY.md','docs/route-event-inventory.json')]
    if name=='sdk-heartbeat':
        inputs += [(prior/'sdk-heartbeat.test.cjs').as_posix(), 'backend/test/network-guard.cjs',
                   'backend/config/runtime.js', 'backend/package-lock.json',
                   'frontend/node_modules/socket.io-client/package.json', 'frontend/node_modules/engine.io-client/package.json',
                   'frontend/node_modules/typescript/package.json', 'backend/node_modules/socket.io/package.json']
        run_env.update(NODE_ENV='test',FIREBASE_PROJECT_ID='demo-reztro-f3-review-v3-sdk',FIRESTORE_EMULATOR_HOST='127.0.0.1:28085')
    checks = e/(name+'.inputs.sha256')
    checks.write_bytes(''.join(hash(p)+'  '+p+'\n' for p in sorted(set(inputs))).encode())
    started = now()
    argv = ['cmd.exe','/d','/c',*cmd] if cmd[0].endswith('.cmd') else cmd
    print(name, started, ' '.join(argv), flush=True)
    with log.open('wb') as out:
        result = subprocess.run(argv, cwd=root/cwd, env=run_env, stdout=out, stderr=subprocess.STDOUT)
    content = log.read_text(encoding='utf8', errors='replace')
    def count(label):
        values = re.findall(r'^(?:\u2139|#) '+label+r' (\d+)',content,re.M)
        return int(values[-1]) if values else None
    counts = {label:count(label) for label in ('tests','pass','fail','skipped','cancelled')}
    record = {'startedAt':started,'finishedAt':now(),'cwd':cwd,'command':argv,
              'exit':result.returncode,'counts':counts,'log':log.as_posix(),'logSha256':hash(log),
              'inputs':checks.as_posix(),'inputsSha256':hash(checks)}
    if name=='sdk-heartbeat':
        record['environment'] = {k:run_env[k] for k in ('NODE_ENV','FIREBASE_PROJECT_ID','FIRESTORE_EMULATOR_HOST')}
    checkpoint.write_text(json.dumps(record,indent=2)+'\n',encoding='utf8')
    print(name, result.returncode, counts, flush=True)
    if result.returncode:
        print(content[-3000:],flush=True)
        sys.exit(result.returncode)

