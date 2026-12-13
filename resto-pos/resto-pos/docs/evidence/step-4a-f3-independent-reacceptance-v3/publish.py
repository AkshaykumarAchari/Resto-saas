from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, re, shutil

e = Path('docs/evidence/step-4a-f3-independent-reacceptance-v3')
dev = e.parent/'step-4a-f3-remediation-v3'
submitted = Path('docs/STEP_4A_F3_REMEDIATION_V3.sha256')
protected = Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')

def h(path):
    return sha256(Path(path).read_bytes()).hexdigest()

def info(path):
    return {'path':Path(path).as_posix(),'sha256':h(path)}

def read(path):
    return Path(path).read_text(encoding='utf-8-sig')

def obj(path):
    return json.loads(read(path))

def entries(path):
    return dict(reversed(line.split('  ',1)) for line in read(path).splitlines())

intake = obj(e/'intake.json')
snapshot = e/'reviewed-candidate.sha256'
source = dev/'current-source.sha256'
assert h(snapshot)==h(submitted)==intake['manifestSha256']
assert h(source)==intake['closingSourceSha256']
assert h(protected)==intake['protectedManifestSha256']
candidate = entries(snapshot)
references = entries(protected)
assert len(candidate)==882 and len(references)==51
assert all(h(name)==digest for name,digest in candidate.items())
assert all(h(name)==digest for name,digest in references.items())
assert all(candidate[name]==digest for name,digest in entries(source).items())

fresh = {}
screenshots = {
    'malformed-browser': {'f1-kitchen-alias.png'},
    'original-conflict': {'f1-kitchen-alias.png'},
    'expanded-refusals': {'combined-presence-after-scoped-refusals.png'},
    'recovery-browser': {'kitchen-handshake-recovered.png','staff-dashboard-handshake-recovered.png',
                         'kitchen-auth-http-recovered.png','kitchen-server-http-recovered.png',
                         'staff-dashboard-room-recovered.png','staff-dashboard-revalidation-recovered.png'},
    'presence-browser': {'presence-both.png','presence-unavailable.png'},
    'five-app-browser': {'f1-admin-alias.png','f1-kitchen-alias.png','f1-staff-dashboard-alias.png','f1-platform-alias.png'},
}
for record_path in sorted(e.glob('*.json')):
    if record_path.stem in ('verification','intake','reused-socket','shutdown'):
        continue
    r = obj(record_path)
    if 'command' not in r:
        continue
    name = record_path.stem
    log_path = e/(name+'.log')
    input_path = e/(name+'.inputs.sha256')
    assert h(log_path)==r['logSha256'] and h(input_path)==r['inputsSha256']
    changed = [p for p,d in entries(input_path).items() if h(p)!=d]
    assert not changed,(name,changed)
    if 'ownerListenersBefore' in r:
        assert r['ownerListenersBefore']==r['ownerListenersAfter']==intake['ownerListenersBefore']
    assert not r.get('guardedListenersAfter') and not r.get('isolatedListenersAfter')
    fresh[name] = dict(r,log=info(log_path),inputs=info(input_path),checkpoint=info(record_path),changedInputs=changed)
    if name in screenshots:
        match = re.search(r'Sanitized browser screenshots: ([^\n]+)',read(log_path))
        if match:
            for filename in screenshots[name]:
                prior = Path(match[1].strip())/filename
                if not prior.is_file():
                    continue
                capture = e/'screenshots'/name/filename
                capture.parent.mkdir(parents=True,exist_ok=True)
                if not capture.is_file():
                    shutil.copyfile(prior,capture)

reuse = obj(e/'reused-socket.json')
for key in ('log','inputs','ledger','checkpoint'):
    assert h(reuse[key]['path'])==reuse[key]['sha256']
assert [name for name,value in entries(reuse['inputs']['path']).items() if h(name)!=value]==reuse['unconsumedDifferencePaths']

required = {'malformed-browser':8,'original-conflict':7,'expanded-refusals':9,'recovery-browser':12,'recovery-expiry':3,
    'sdk-heartbeat':1,'transport':83,'frontend':123,'presence-browser':9,'five-app-browser':49,
    'unit':72,'full':407,'build':None,'types':None,'inventory':None,'syntax':None}
def passes(name):
    check=fresh.get(name)
    if check is None or check['exit']!=0:
        return False
    n=required[name]
    return n is None or all(check['counts'].get(key)==n for key in ['pass','tests'])
pending = [name for name in required if name not in fresh]
nonpassing = [name for name in required if name in fresh and not passes(name)]
timings = []
if passes('recovery-browser'):
    log = read(e/'recovery-browser.log')
    timings = [{'application':app,'fault':fault,'milliseconds':int(ms)} for app,fault,ms in re.findall(
        r'Recovery verified for (\S+) (\S+) in (\d+)ms with unchanged binding, tenant and expiry\.',log)]
    assert 'original Admin replacement continuity' in log
    assert len(timings)==6 and all(sample['milliseconds']<26000 for sample in timings if sample['fault']=='handshake')
observations = []
if passes('malformed-browser'):
    observations=[json.loads(line) for line in read(e/'malformed-browser.log').splitlines() if line.startswith('{"scenario":')]
    assert len(observations)==3 and observations[-1]['scenario']=='operation scope with missing status'
    assert not observations[-1]['deliveredStatusPresent'] and observations[-1]['deliveredScope']=='operation'
    assert all(row['clientDisconnects']==1 and row['serverDisconnects']==0 and row['handshakes']==1 and
               row['joined']==1 and row['verifiedApplications']==['staff-dashboard'] and row['replayed']==0 and
               row['orderUnchanged'] and row['authenticatedSessionUnchanged'] for row in observations)
if passes('build'):
    assert 'Verified all five production HTML entries' in read(e/'build.log')
if passes('types'):
    assert '35 existing unused-declaration diagnostics' in read(e/'types.log')
if passes('inventory'):
    assert '136 active registrations, 134 unique; 13 dormant; 11 commands; 25 event names' in read(e/'inventory.log')
if passes('syntax'):
    assert 'Backend syntax passed' in read(e/'syntax.log')

shutdown = obj(e/'shutdown.json') if (e/'shutdown.json').is_file() else None
if shutdown is None:
    pending.append('shutdown')
elif shutdown['reviewListeners'] or shutdown['matchingGuardedProcesses'] or not shutdown['ownerPortsAndPidsMatch']:
    nonpassing.append('shutdown')

findings = {
    'F3-IA-001': 'PASS' if all(passes(n) for n in ('recovery-browser','recovery-expiry','sdk-heartbeat')) else 'PENDING',
    'F3-IA-002': 'PASS' if all(passes(n) for n in ('original-conflict','expanded-refusals')) else 'PENDING',
    'F3-IA-003': 'PASS' if all(passes(n) for n in ('malformed-browser','transport')) else 'PENDING',
}
full_groups = []
if passes('full'):
    full_groups = re.findall(r'^\u25b6 (.+)$',read(e/'full.log'),re.M)
    assert any('actual Socket.IO' in name for name in full_groups)
    assert any('employee department access' in name for name in full_groups)
    assert any('local write suspension, settlement, and upload integrity' in name for name in full_groups)
status = 'FAIL' if nonpassing else 'INCOMPLETE' if pending else 'PASS'
data = {'verdict':status,'updatedAt':datetime.now().astimezone().isoformat(),
        'candidate':dict(intake,closingCandidateMatches=len(candidate),closingProtectedMatches=len(references),
                         reviewedManifest=info(snapshot),sourceManifest=info(source)),
        'findings':findings,
        'sharedRealtimeSecurityAndPreservation':'PASS' if status=='PASS' else 'PENDING',
        'backendRegression':'PASS' if all(passes(n) for n in ('unit','full','syntax')) else 'PENDING',
        'frontendRegression':'PASS' if all(passes(n) for n in ('frontend','presence-browser','five-app-browser','build','types','inventory')) else 'PENDING',
        'fullBackendGroups':full_groups,'required':required,'pending':pending,'nonpassing':nonpassing,'fresh':fresh,'reusedIndependentSocket':reuse,
        'malformedBrowserObservations':observations,'recoveryMilliseconds':timings,'shutdown':shutdown,
        'developerEvidenceContextOnly':info(dev/'verification.json'),
        'screenshots':[info(p) for p in sorted((e/'screenshots').rglob('*.png'))]}
(e/'verification.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
print(status,'pending',pending,'nonpassing',nonpassing)
for name in required:
    if name in fresh:
        print(name,fresh[name]['counts'],fresh[name]['exit'])

