from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, re, shutil

e = Path('docs/evidence/step-4a-f3-independent-reacceptance-v2')
dev = e.parent/'step-4a-f3-remediation-v2'
prior = e.parent/'step-4a-f3-independent-reacceptance-v1'
submitted = Path('docs/STEP_4A_F3_REMEDIATION_V2.sha256')
source = dev/'current-source.sha256'
protected = Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')

def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()

def info(path):
    return {'path':Path(path).as_posix(), 'sha256':digest(path)}

def read(path):
    data = path.read_bytes()
    return data.decode('utf-16' if data.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig').replace('\r\n','\n')

def obj(path):
    return json.loads(read(path))

def manifest(path):
    return {p:d for d,p in (line.split('  ',1) for line in read(path).splitlines())}

def counts(p):
    present = {}
    for key in ('tests','pass','fail','skipped','cancelled'):
        matched = re.findall(r'^(?:\u2139|#) '+key+r' (\d+)',read(p),re.M)
        if matched:
            present[key] = int(matched[-1])
    return present

intake = obj(e/'intake.json')
snapshot = e/'reviewed-candidate.sha256'
assert digest(submitted)==digest(snapshot)==intake['submittedManifestSha256']
assert digest(source)==intake['runtimeSourceManifestSha256']
assert digest(protected)==intake['protectedManifestSha256']
entries = manifest(snapshot)
refs = manifest(protected)
assert len(entries)==752 and len(refs)==51
assert all(digest(p)==d for p,d in entries.items())
assert all(digest(p)==d for p,d in refs.items())
assert all(entries[p]==d for p,d in manifest(source).items())

fresh = {}
screenshots = {
    'original-conflict': {'f1-kitchen-alias.png'},
    'expanded-refusals': {'combined-presence-after-scoped-refusals.png'},
    'malformed-error-browser': {'malformed-error-kept-kitchen-online.png'},
    'recovery-browser': {'kitchen-handshake-recovered.png','staff-dashboard-handshake-recovered.png',
                         'kitchen-auth-http-recovered.png','kitchen-server-http-recovered.png',
                         'staff-dashboard-room-recovered.png','staff-dashboard-revalidation-recovered.png'},
}
for p in sorted(e.glob('*.json')):
    record = obj(p)
    if 'command' not in record:
        continue
    name = p.stem
    log = e/(name+'.log')
    input_file = e/(name+'.inputs.sha256')
    assert digest(log)==record['logSha256']
    assert digest(input_file)==record['inputsSha256']
    differing = []
    for filename,h in manifest(input_file).items():
        if digest(filename)!=h:
            differing.append(filename)
    assert not differing or name=='malformed-error-browser-attempt1' and differing==[(e/'malformed-error-cases.cjs').as_posix()]
    fresh[name] = dict(record, log=info(log), inputs=info(input_file), checkpoint=info(p),
                       differingInputs=differing)
    if differing:
        preserved = e/'malformed-error-cases-attempt1.cjs'
        assert digest(preserved)==manifest(input_file)[differing[0]]
        fresh[name]['originalReviewerFixture'] = info(preserved)
    if name in screenshots:
        match = re.search(r'Sanitized browser screenshots: ([^\n]+)', read(log))
        if match:
            for image in screenshots[name]:
                source_image = Path(match[1].strip())/image
                if source_image.is_file():
                    out = e/'screenshots'/name/image
                    out.parent.mkdir(parents=True,exist_ok=True)
                    if not out.is_file():
                        shutil.copyfile(source_image,out)

for name, cwd, cmd in [
    ('transport', 'frontend',['node','--test','test/security-transport.test.cjs']),
    ('sdk-heartbeat','.', ['node','--test',(prior/'sdk-heartbeat.test.cjs').as_posix()]),
]:
    log = e/(name+'.log')
    exit_file = e/(name+'.exit')
    if exit_file.exists():
        fresh[name] = {'cwd':cwd,'command':cmd,'log':info(log),'counts':counts(log),'exit':int(read(exit_file).strip()),
                       'candidateFingerprint':intake['submittedManifestSha256'],'exitEvidence':info(exit_file)}
        if name=='sdk-heartbeat':
            fresh[name]['harness'] = info(prior/'sdk-heartbeat.test.cjs')
            fresh[name]['environment'] = {'NODE_ENV':'test','FIREBASE_PROJECT_ID':'demo-reztro-f3-independent-v2-sdk','FIRESTORE_EMULATOR_HOST':'127.0.0.1:28085'}
            fresh[name]['installedInputs'] = [info(p) for p in ('frontend/node_modules/socket.io-client/package.json',
                'frontend/node_modules/engine.io-client/package.json','backend/node_modules/socket.io/package.json')]

for name in ('expanded-refusals','original-conflict','recovery-expiry','recovery-browser','socket','transport','sdk-heartbeat'):
    if name in fresh and fresh[name]['exit']!=0:
        print('Targeted run needs review:',name)

malformed_path = e/'malformed-error-browser.log'
malformed_observations = []
if 'malformed-error-browser' in fresh:
    malformed_observations = [json.loads(line) for line in read(malformed_path).splitlines() if line.startswith('{"scenario":')]
blocked = any(x['scenario']=='operation scope with missing status' and not x['deliveredStatusPresent'] and
              x['clientDisconnects']==0 and x['serverDisconnects']==0 and x['handshakes']==1 and
              x['authenticatedSessionUnchanged'] and x['orderUnchanged'] for x in malformed_observations)
shutdown = obj(e/'shutdown.json') if (e/'shutdown.json').is_file() else None
if shutdown:
    assert not shutdown['reviewListeners'] and not shutdown['matchingGuardedProcesses']
    assert shutdown['matchingOwnerListeners'] == fresh['original-conflict']['ownerListenersBefore']
timings = []
if 'recovery-browser' in fresh:
    timings = [{'application':app,'path':kind,'milliseconds':int(ms)} for app,kind,ms in re.findall(
        r'Recovery verified for (\S+) (\S+) in (\d+)ms with unchanged binding, tenant and expiry\.', read(e/'recovery-browser.log'))]
    if fresh['recovery-browser']['exit']==0:
        assert len(timings)==6 and all(x['milliseconds']<26000 for x in timings)

data = {
    'verdict':'FAIL' if blocked else 'INCOMPLETE',
    'updatedAt':datetime.now().astimezone().isoformat(),
    'candidate':dict(intake, closingEntriesMatched=752, closingProtectedMatched=51, reviewedManifest=info(snapshot)),
    'fresh':fresh,
    'F3-IA-002':'PASS' if all(name in fresh and fresh[name]['exit']==0 for name in ('original-conflict','expanded-refusals')) else 'PENDING',
    'F3-IA-001':'PASS' if all(name in fresh and fresh[name]['exit']==0 for name in ('recovery-browser','recovery-expiry','sdk-heartbeat')) else 'PENDING',
    'errorScopePreservation': 'FAIL' if blocked else 'PENDING',
    'malformedResponseObservations':malformed_observations,
    'timings':timings,
    'screenshots':[info(p) for p in sorted((e/'screenshots').rglob('*.png'))],
    'developerContextOnly':info(dev/'verification.json'),
    'passedIndependentEvidenceReused':[],
    'shutdown':shutdown,
}
if blocked:
    data['blocker']={'id':'F3-IA-003','source':'frontend/src/utils/secureSocket.ts:130-151',
                     'reason':'A tagged frame omitting the status takes the generated 403 fallback and preserves the joined socket as an operation refusal.',
                     'acknowledgements':'Ordinary server validation denial remained in force; this test does not demonstrate access beyond the authenticated session.',
                     'evidence':info(malformed_path)}
    data['regressionsStoppedAtGate']=['complete frontend units','presence browser','five-application production-entry browser',
                                     'backend units','complete Firestore','five-entry build','TypeScript baseline','route and event inventory','backend syntax']
(e/'verification.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
print(data['verdict'], 'candidate 752/752, protected 51/51; fresh records:', sorted(fresh))
for name in fresh:
    print(name, fresh[name]['counts'], fresh[name]['exit'])


