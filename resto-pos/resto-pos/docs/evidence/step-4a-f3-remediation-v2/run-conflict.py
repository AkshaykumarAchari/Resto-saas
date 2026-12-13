
from pathlib import Path
from hashlib import sha256
from datetime import datetime
import json, os, re, subprocess, sys
e=Path('docs/evidence/step-4a-f3-remediation-v2')
name=sys.argv[1]
record=e/(name+'.json')
if record.exists(): raise SystemExit('Suite already recorded')
def listeners(pattern):
    return [l.strip() for l in subprocess.check_output(['netstat','-ano','-p','tcp'],text=True).splitlines() if re.search(pattern,l)]
guard=r':(?:28085|29150|24400|24500)\s+.*LISTENING'
owner=r':(?:5000|5173|8085|9150)\s+.*LISTENING'
assert not listeners(guard)
before=listeners(owner)
logs=e/(name+'.log')
checks=e/(name+'.inputs.sha256')
paths=[]
for line in Path('docs/STEP_4A_F3_REMEDIATION_V1.sha256').read_text().splitlines():
    _,filename=line.split('  ',1)
    if filename.startswith(('backend/','frontend/','scripts/')) or filename in {'firebase.json','firestore.rules','firestore.indexes.json'}:
        paths.append(Path(filename))
prior=Path('docs/evidence/step-4a-f3-independent-reacceptance-v1')
paths.extend([e/'run-conflict.py',prior/'command-conflict-browser.cjs',prior/'command-conflict-cases.cjs'])
if name.startswith('scoped-refusal'): paths.extend([e/'scoped-refusal-browser.cjs',e/'scoped-refusal-cases.cjs'])
def digest(p): return sha256(p.read_bytes()).hexdigest()
checks.write_bytes(''.join(f'{digest(p)}  {p.as_posix()}\n' for p in paths).encode())
env=os.environ.copy()
env['FIRESTORE_EMULATOR_HOST']='127.0.0.1:28085'
command=['node',str(e/'scoped-refusal-browser.cjs' if name.startswith('scoped-refusal') else prior/'command-conflict-browser.cjs')]
started=datetime.now().astimezone().isoformat()
print('Started',started,name,flush=True)
with logs.open('wb') as output:
    result=subprocess.run(command,env=env,stdout=output,stderr=subprocess.STDOUT)
data=logs.read_text(encoding='utf8',errors='replace')
def count(w):
    values=re.findall(r'^(?:\u2139|#) '+w+r' (\d+)',data,re.M)
    return int(values[-1]) if values else None
record.write_text(json.dumps({'startedAt':started,'finishedAt':datetime.now().astimezone().isoformat(),'command':command,
    'exit':result.returncode,'counts':{w:count(w) for w in ('tests','pass','fail','skipped','cancelled')},
    'log':logs.as_posix(),'sha256':digest(logs),'fingerprints':checks.as_posix(),'fingerprintSha256':digest(checks),
    'guardListenersAfter':listeners(guard),'ownerListenersBefore':before,'ownerListenersAfter':listeners(owner)},indent=2)+'\n',encoding='utf8')
print(data[-4400:])
sys.exit(result.returncode)


