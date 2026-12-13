from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, os, re, subprocess, sys

root = Path.cwd()
evidence = Path('docs/evidence/step-4b-01-r1')
suite = {
    'active-unit': ('backend', ['node','--test','test/kitchen-reads.test.cjs','test/kitchen-preparation.test.cjs'], None),
    'backend': ('backend', ['node','scripts/run-tests.cjs'], None),
    'full': ('backend', ['node', str(root/evidence/'regression-lane.cjs'), 'full'], 18085),
    'socket': ('backend', ['node', str(root/evidence/'regression-lane.cjs'), '--socket'], 18085),
    'integration': ('.', ['node', (evidence/'guarded-lane.cjs').as_posix(),'integration'], 48085),
    'browser-indexed': ('.', ['node', str(evidence/'guarded-lane.cjs'), 'browser-indexed'], 48085),
    'paging-browser': ('.', ['node', (evidence/'guarded-lane.cjs').as_posix(),'browser'], 48085),
    'browser': ('backend', ['node', str(root/'docs/evidence/step-4a-f3-remediation-v2/browser-lane.cjs'), '--browser'], 38085),
    'frontend': ('frontend',['node','--test','test/*.test.cjs'], None),
    'capacity': ('.', ['node', str(evidence/'capacity-lane.cjs')], 58085),
    'indexed': ('.', ['node', str(evidence/'indexed-lane.cjs')], 28085),
    'indexed-unit': ('backend', ['node','--test','test/kitchen-history-index.test.cjs'], None),
    'paging-unit': ('frontend',['node','--test','test/kitchen-paging.test.cjs'], None),
    'transport': ('frontend',['node','--test','test/security-transport.test.cjs'], None),
    'type': ('frontend',['node','scripts/check-type-baseline.cjs'], None),
    'build-runner': ('frontend',['cmd.exe','/d','/c','npm.cmd','run','build','--','--configLoader','runner'], None),
    'verify-entries': ('frontend',['node','scripts/verify-build.cjs'], None),
    'build': ('frontend',['cmd.exe','/d','/c','npm.cmd','run','build:verify'], None),
    'syntax': ('backend',['node','scripts/check-syntax.cjs'], None),
    'inventory': ('.',['node','scripts/run-route-inventory.cjs','--check'], None),
}
ports = {18085:[18085,19150,14400,14500], 38085:[38085,39150,34400,34500], 48085:[48085,49150,44400,44500], 28085:[28085,29150,24400,24500], 58085:[58085,59150,54400,54500]}
def leaves(port):
    if not port:
        return []
    output = subprocess.check_output(['netstat','-ano','-p','tcp'], text=True)
    pattern = r':(?:' + '|'.join(map(str,ports[port])) + r')\s+.*LISTENING'
    return [line.strip() for line in output.splitlines() if re.search(pattern,line)]
def timestamp(): return datetime.now().astimezone().isoformat()
def hashfile(path): return sha256(Path(path).read_bytes()).hexdigest()

for name in sys.argv[1:]:
    mode, _, label = name.partition(':')
    cwd, command, host = suite[mode]
    token = label or mode
    assert re.fullmatch(r'[\w-]+',token)
    checkpoint = evidence/(token+'.json')
    log = evidence/(token+'.log')
    inputs = evidence/(token+'.inputs.sha256')
    assert not checkpoint.exists() and not log.exists(), 'Retain existing evidence'
    assert not leaves(host), 'Guarded lane already in use'
    names = subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard','-z']).decode().split('\0')
    paths = {p for p in names if p.startswith(('frontend/', 'backend/', 'scripts/')) or
             p in ('firebase.json','firestore.rules','firestore.indexes.json','docs/route-event-inventory.json','P0_ROUTE_EVENT_INVENTORY.md')}
    paths.update((evidence/f).as_posix() for f in ('run.py','guarded-lane.cjs','guarded-child.cjs','regression-lane.cjs'))
    if mode in ('indexed', 'capacity'):
        paths.update((evidence/f).as_posix() for f in (mode+'-lane.cjs',mode+'-child.cjs',mode+'.cjs'))
    if mode == 'browser-indexed':
        paths.add((evidence/'browser-indexed.cjs').as_posix())
    if mode == 'browser':
        paths.add('docs/evidence/step-4a-f3-remediation-v2/browser-lane.cjs')
    inputs.write_text(''.join(hashfile(p)+'  '+p+'\n' for p in sorted(paths)), encoding='utf8')
    env = dict(os.environ)
    if host: env['FIRESTORE_EMULATOR_HOST'] = f'127.0.0.1:{host}'
    started = timestamp()
    print(started, token, command, flush=True)
    with log.open('wb') as output:
        result = subprocess.run(command, cwd=root/cwd, stdout=output, stderr=subprocess.STDOUT, env=env)
    contents = log.read_text(encoding='utf8', errors='replace')
    def count(label):
        nums = re.findall(r'^(?:\u2139|#) ' + label + r' (\d+)', contents, re.M)
        return int(nums[-1]) if nums else None
    record = {'start':started,'end':timestamp(),'cwd':cwd,'command': command, 'exit':result.returncode,
              'firestore':env.get('FIRESTORE_EMULATOR_HOST') if host else None, 'listenersAfter':leaves(host),
              'counts':{key:count(key) for key in ('tests','pass','fail','skipped','cancelled')},
              'log':log.as_posix(),'logSha256':hashfile(log),'inputs':inputs.as_posix(),'inputsSha256':hashfile(inputs)}
    checkpoint.write_text(json.dumps(record,indent=2)+'\n',encoding='utf8')
    print(token, record['exit'], record['counts'], record['listenersAfter'], flush=True)
    if result.returncode or record['listenersAfter']:
        print(contents[-4500:], flush=True)
        raise SystemExit(result.returncode or 1)