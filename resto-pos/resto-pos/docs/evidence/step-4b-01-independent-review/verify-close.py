from pathlib import Path
from hashlib import sha256
from collections import Counter
from datetime import datetime
import json, subprocess

e=Path('docs/evidence/step-4b-01-independent-review')
report='docs/STEP_4B_01_INDEPENDENT_REVIEW.md'
intake=json.loads((e/'intake.json').read_text(encoding='utf-8'))
original=Path('docs/STEP_4B_01_IMPLEMENTATION.sha256')
baseline=Path('docs/evidence/step-4a-f3-independent-reacceptance-v3/reviewed-candidate.sha256')
protected=Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
developer=Path('docs/evidence/step-4b-01/verification.json')
mandatory={'backend':72,'frontend':129,'active-unit':10,'transport':83,'integration':7,
    'full':407,'socket':39,'paging-browser':5,'browser':49,'syntax':None,'type':None,
    'inventory':None,'build':None,'review':5}
def digest(path): return sha256(Path(path).read_bytes()).hexdigest()
def rows(path):
    return {name:h for h,name in (line.split('  ',1) for line in Path(path).read_text(encoding='utf-8-sig').splitlines())}
def differences(entries):
    return [name for name,h in entries.items() if not Path(name).is_file() or digest(name) != h]
def status(text):
    return Counter(line for line in text.splitlines() if not line[3:].startswith(e.as_posix()+'/') and line[3:]!=report)

current_status=subprocess.check_output(['git','status','--porcelain=v1','-uall']).decode('utf-8')
head=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
(e/'git-close.txt').write_text(current_status,encoding='utf-8')
before=status((e/'git-intake.txt').read_text(encoding='utf-8'))
after=status(current_status)
git_differences={'added':list((after-before).elements()),'removed':list((before-after).elements())}
issues=[]
close={}
for label,path,total,key in [('candidate',original,910,'candidate'),('protected',protected,51,'protected'),
                             ('4A-F3 baseline',baseline,882,'baseline')]:
    digest_=digest(path)
    entries=rows(path)
    delta=differences(entries)
    expected=set(intake['baselineChanges']) if key=='baseline' else set()
    if len(entries)!=total or digest_!=intake[key] or set(delta)!=expected: issues.append(label+' integrity')
    close[key]={'sha256':digest_,'entries':len(entries),'changed':delta}
if head!=intake['head'] or any(git_differences.values()): issues.append('Git outside review scope changed')
before_diff=e/'baseline-logical-summary.json'
if not before_diff.is_file() or set(json.loads(before_diff.read_text(encoding='utf-8')))!=set(intake['baselineChanges']):
    issues.append('Exact SHA-verified archive comparison incomplete')

older=json.loads(developer.read_text(encoding='utf-8'))
historical_diffs=[]
for data in older['suites'].values():
    for field in ('log','inputs'):
        if not Path(data[field]).exists() or digest(data[field])!=data[field+'Sha256']: historical_diffs.append(data[field])
if historical_diffs: issues.append('Prior submitted evidence mismatch')

if (e/'bounded-50000.json').is_file(): mandatory['bounded-50000']=1
suites={}
for key,count in mandatory.items():
    checkpoint=e/(key+'.json')
    if not checkpoint.exists():
        issues.append('Missing '+key)
        continue
    record=json.loads(checkpoint.read_text(encoding='utf-8'))
    observed=record['counts']
    verified=record['exit']==0 and not record['listenersAfter']
    if count is not None:
        verified=verified and observed['pass']==observed['tests']==count and not any(observed[x] for x in ['fail','skipped','cancelled'])
    changes=differences(rows(record['inputs']))
    verified=verified and not changes and all(digest(record[x])==record[x+'Sha256'] for x in ('inputs','log'))
    if not verified: issues.append(key+' failed exit, counts, input or shutdown checks')
    suites[key]={**record,'verified':verified,'changedInputs':changes,'checkpoint':checkpoint.as_posix()}

snap=e/'shutdown.json'
shutdown=json.loads(snap.read_text(encoding='utf-8-sig')) if snap.is_file() else {}
if (not shutdown.get('querySucceeded') or shutdown.get('guardedListeners') or shutdown.get('guardedProcesses')
    or set(shutdown.get('ownerListeners',[]))!=set(intake['ownerListeners'])):
    issues.append('Review process shutdown/owner listener fingerprint incomplete')
metrics=e/'review-measurements.json'
data=json.loads(metrics.read_text(encoding='utf-8')) if metrics.is_file() else {}
if any(size not in data for size in ('2400','10000')): issues.append('Representative 2,400 or 10,000 scale measurement incomplete')
if '50000' not in data: issues.append('Full logical 50,000-row first and continuation pages not measured within the guarded budget')
bounded=e/'bounded-50000-measurement.json'
if bounded.is_file(): data['bounded50000']=json.loads(bounded.read_text(encoding='utf-8'))
result={'checkedAt':datetime.now().astimezone().isoformat(),'head':head,**close,
        'routeReview':json.loads((e/'route-semantic-diff.json').read_text(encoding='utf-8')),
        'verifiedOriginalDeveloperEvidence':not historical_diffs,'developerLedgerSha256':digest(developer),
        'gitOutsideReview':git_differences,'suites':suites,'shutdown':shutdown,
        'scalabilityEvidence':data,'verificationIssues':issues}
(e/'verification.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
print(json.dumps({'suiteStatus':{name:[s['exit'],s['counts'].get('pass'),s['verified']] for name,s in suites.items()},
                  'verificationIssues':issues,'ownerStatusDelta':git_differences}))
raise SystemExit(bool(issues))