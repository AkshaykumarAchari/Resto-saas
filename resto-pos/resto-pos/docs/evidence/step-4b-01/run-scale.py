from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, os, re, subprocess

evidence = Path('docs/evidence/step-4b-01')
checkpoint, log, fingerprint = [evidence / ('history-scale' + suffix)
                               for suffix in ('.json', '.log', '.inputs.sha256')]
ports = re.compile(r':(?:58085|59150|54400|54500)\s+.*LISTENING')

def listeners():
    text = subprocess.check_output(['netstat','-ano','-p','tcp'], text=True)
    return [line.strip() for line in text.splitlines() if ports.search(line)]

def sha(path): return sha256(Path(path).read_bytes()).hexdigest()
def now(): return datetime.now().astimezone().isoformat()

assert not any(p.exists() for p in (checkpoint, log, fingerprint)), 'Preserve previous performance evidence'
assert not listeners(), 'Scale lane already in use'
sources = subprocess.check_output(['git','ls-files','--cached','--others','--exclude-standard','-z']).decode().split('\0')
paths = {name for name in sources if name.startswith('backend/') or name in ('firebase.json','firestore.rules','firestore.indexes.json')}
paths.update((evidence / f).as_posix() for f in ('scale-lane.cjs','history-scale.cjs','run-scale.py'))
fingerprint.write_text(''.join(sha(path)+'  '+path+'\n' for path in sorted(paths)),encoding='utf-8')
command = ['node', (evidence/'scale-lane.cjs').as_posix()]
env = dict(os.environ, FIRESTORE_EMULATOR_HOST='127.0.0.1:58085')
started = now()
with log.open('wb') as out:
    process = subprocess.run(command, env=env, stdout=out, stderr=subprocess.STDOUT)
left = listeners()
metrics = None
for line in log.read_text(encoding='utf-8',errors='replace').splitlines():
    if line.startswith('{"warm":'):
        metrics = json.loads(line)
result = {'start':started,'end':now(),'command':command,'cwd':'.','exit':process.returncode, 'firestore':env['FIRESTORE_EMULATOR_HOST'],
          'listenersAfter':left, 'counts':{},'metrics':metrics,'inputs':fingerprint.as_posix(),
          'inputsSha256':sha(fingerprint),'log':log.as_posix(),'logSha256':sha(log)}
checkpoint.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
print(json.dumps(result,indent=2))
raise SystemExit(process.returncode or bool(left) or (metrics is None))