
from pathlib import Path
from hashlib import sha256
from datetime import datetime
import json, os, re, subprocess, sys

root=Path.cwd()
e=root/'docs/evidence/step-4a-f3-independent-reacceptance-v3'
suites={
    'unit':('backend',['node','scripts/run-tests.cjs'],False),
    'presence-integration':('backend',['node','scripts/run-emulator.cjs','--presence'],True),
    'presence-browser':('backend',['node','scripts/run-emulator.cjs','--presence-browser'],True),
    'five-app-browser':('backend',['node','scripts/run-emulator.cjs','--browser'],True),
    'auth':('backend',['node','scripts/run-emulator.cjs','--auth'],True),
    'access':('backend',['node','scripts/run-emulator.cjs','--access'],True),
    'socket':('backend',['node','scripts/run-emulator.cjs','--socket'],True),
    'full':('backend',['node','scripts/run-emulator.cjs'],True),
}
def current_ports():
    data=subprocess.check_output(['netstat','-ano','-p','tcp'],text=True)
    return [line.strip() for line in data.splitlines() if re.search(r':(?:18085|19150|14400|14500)\s+.*LISTENING',line)]
def digest(path):
    return sha256(path.read_bytes()).hexdigest()
def now():
    return datetime.now().astimezone().isoformat()

for name in sys.argv[1:]:
    cwd,command,guarded=suites[name]
    record=e/(name+'.json')
    if record.exists():
        raise SystemExit('Preserved checkpoint exists for '+name)
    active=current_ports() if guarded else []
    if active:
        raise SystemExit('Guarded listeners already active '+str(active))
    names=subprocess.check_output(['git','-c','safe.directory='+root.as_posix(),'ls-files','--cached','--others','--exclude-standard','-z']).decode().split('\0')
    inputs=sorted(p for p in names if p.startswith(('backend/','frontend/','scripts/')) or p in {'firebase.json','firestore.rules','firestore.indexes.json','docs/route-event-inventory.json','P0_ROUTE_EVENT_INVENTORY.md'})
    fingerprint=e/(name+'.inputs.sha256')
    fingerprint.write_text(''.join(digest(root/p)+'  '+p+'\n' for p in inputs),encoding='utf8')
    owner_after_pattern=r':(?:5000|5173|8085|9150)\s+.*LISTENING'
    def owner_ports():
        return [line.strip() for line in subprocess.check_output(['netstat','-ano','-p','tcp'],text=True).splitlines() if re.search(owner_after_pattern,line)]
    owner_before=owner_ports()
    env=os.environ.copy()
    if guarded:
        env['FIRESTORE_EMULATOR_HOST']='127.0.0.1:18085'
    log=e/(name+'.log')
    started=now()
    print(started,name,' '.join(command),flush=True)
    with log.open('wb') as output:
        result=subprocess.run(command,cwd=root/cwd,env=env,stdout=output,stderr=subprocess.STDOUT)
    remained=current_ports() if guarded else []
    contents=log.read_text(encoding='utf8',errors='replace')
    def count(label):
        nums=re.findall(r'^(?:\u2139|#) '+label+r' (\d+)',contents,re.M)
        return int(nums[-1]) if nums else None
    counts={key:count(key) for key in ('tests','pass','fail','skipped','cancelled')}
    checkpoint={'startedAt':started,'finishedAt':now(),'cwd':cwd,'command':command,
                'firestore':env.get('FIRESTORE_EMULATOR_HOST') if guarded else None,
                'exit':result.returncode,'counts':counts,'log':log.relative_to(root).as_posix(),
                'logSha256':digest(log),'inputs':fingerprint.relative_to(root).as_posix(),'inputsSha256':digest(fingerprint),
                'isolatedListenersAfter':remained,'ownerListenersBefore':owner_before,'ownerListenersAfter':owner_ports()}
    record.write_text(json.dumps(checkpoint,indent=2)+'\n',encoding='utf8')
    print(name,checkpoint['exit'],counts,flush=True)
    if result.returncode or remained or not counts['tests'] or counts['pass']!=counts['tests']:
        print(contents[-4900:],flush=True)
        raise SystemExit(1)




