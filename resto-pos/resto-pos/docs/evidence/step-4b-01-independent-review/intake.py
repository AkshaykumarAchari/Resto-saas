from pathlib import Path
from hashlib import sha256
from datetime import datetime
from difflib import unified_diff
import json, subprocess, re, concurrent.futures

e=Path('docs/evidence/step-4b-01-independent-review')
candidate=Path('docs/STEP_4B_01_IMPLEMENTATION.sha256')
baseline=Path('docs/evidence/step-4a-f3-independent-reacceptance-v3/reviewed-candidate.sha256')
protected=Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
prior=json.loads(Path('docs/evidence/step-4b-01/verification.json').read_text(encoding='utf-8'))
def sha(data): return sha256(data).hexdigest()
def digest(path): return sha(Path(path).read_bytes())
def rows(path):
    parsed=[row.split('  ',1) for row in path.read_text(encoding='utf-8-sig').splitlines()]
    assert len(parsed)==len({name for _,name in parsed})
    return {name:h for h,name in parsed}
def match(entries):
    return [name for name,h in entries.items() if not Path(name).is_file() or digest(name)!=h]
def ports():
    lines=subprocess.check_output(['netstat','-ano','-p','tcp'],text=True).splitlines()
    return [line.strip() for line in lines if re.search(r':(?:5000|5173|8085|9150)\s+.*LISTENING',line)]

c,b,p=map(rows,(candidate,baseline,protected))
changed=match(b)
manifest_diffs = {name: {'before': b[name], 'after': digest(name)} for name in changed}
assert manifest_diffs==prior['priorCandidate']['authorizedChanges']
assert len(c)==910 and len(b)==882 and len(p)==51
assert len(changed)==9 and not match(c) and not match(p)
assert digest(candidate)==prior['candidate']['sha256']
assert digest(baseline)==prior['priorCandidate']['baselineDigest']
assert digest(protected)==prior['protected']['sha256']
status=subprocess.check_output(['git','status','--porcelain=v1','-uall'])
(e/'git-intake.txt').write_bytes(status)
record={'time':datetime.now().astimezone().isoformat(),'candidate':digest(candidate),'candidateEntries':len(c),
 'baseline':digest(baseline),'unchangedBaseline':len(b)-len(changed),'baselineChanges':manifest_diffs,
 'protected':digest(protected),'protectedEntries':len(p),'ownerListeners':ports(),
 'head':subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()}
(e/'intake.json').write_text(json.dumps(record,indent=2)+'\n',encoding='utf-8')
def base_blob(name):
    try:
        data=subprocess.check_output(['tar','-xOf','../resto-pos.7z','resto-pos/'+name],stderr=subprocess.DEVNULL)
    except subprocess.CalledProcessError:
        return (name,None)
    return (name,data if sha(data)==b[name] else None)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    old=dict(pool.map(base_blob,sorted(changed)))
sections=[]
for name in sorted(old):
    data=old[name]
    if data is None: continue
    prev=data.decode('utf-8').splitlines(keepends=True)
    present=Path(name).read_text(encoding='utf-8').splitlines(keepends=True)
    sections.extend(unified_diff(prev,present,fromfile='4A-F3/'+name,tofile='4B-01/'+name))
(e/'baseline-exact.diff').write_text(''.join(sections),encoding='utf-8')
print(json.dumps({'candidateEntries':len(c),'protectedEntries':len(p),'changed':len(changed),
                  'exactArchiveMatches':[name for name,data in old.items() if data is not None],
                  'missingVerifiedBeforeBytes':[name for name,data in old.items() if data is None]}))
