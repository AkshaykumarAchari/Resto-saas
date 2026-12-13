from datetime import datetime
from hashlib import sha256
from pathlib import Path
import json, re, shutil, sys

e = Path('docs/evidence/step-4a-f3-remediation-v3')
dev = e.parent/'step-4a-f3-remediation-v2'
review = e.parent/'step-4a-f3-independent-reacceptance-v2'
baseline = Path('docs/STEP_4A_F3_REMEDIATION_V2.sha256')
protected = Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
report = Path('docs/STEP_4A_F3_REMEDIATION_V3.md')
output_manifest = Path('docs/STEP_4A_F3_REMEDIATION_V3.sha256')
runtime = 'frontend/src/utils/secureSocket.ts'
focused_tests = 'frontend/test/security-transport.test.cjs'
expected_changes = {runtime, focused_tests}

def digest(path):
    return sha256(Path(path).read_bytes()).hexdigest()

def info(path):
    return {'path':Path(path).as_posix(), 'sha256':digest(path)}

def read(path):
    data = Path(path).read_bytes()
    return data.decode('utf-16' if data.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig').replace('\r\n','\n')

def obj(path):
    return json.loads(read(path))

def entries(path):
    return {path:h for h,path in (line.split('  ',1) for line in read(path).splitlines())}

def differences(values):
    return sorted(path for path,h in values.items() if digest(path)!=h)

def write_manifest(paths, output):
    output.write_bytes(''.join(digest(name)+'  '+name+'\n' for name in sorted(paths)).encode('utf8'))

intake = obj(e/'intake.json')
base = entries(baseline)
refs = entries(protected)
assert len(base)==752 and digest(baseline)==intake['candidateManifestSha256']==digest(e/'baseline-candidate.sha256')
assert len(refs)==51 and digest(protected)==intake['protectedManifestSha256'] and not differences(refs)
assert set(differences(base))==expected_changes
old_assertions = Path(focused_tests).read_bytes().split(b'\nconst malformedRejectionShapes',1)[0]
assert sha256(old_assertions).hexdigest()==base[focused_tests]
compiled_before_es2020 = Path(runtime).read_bytes().replace(b'Object.prototype.hasOwnProperty.call(record,', b'Object.hasOwn(record,')
prior_frontend_hash = sha256(compiled_before_es2020).hexdigest()
write_manifest(base, e/'current-source.sha256')

fresh = {}
captures = {
    'red-malformed-browser':{'malformed-error-kept-kitchen-online.png'},
    'malformed-browser':{'f1-kitchen-alias.png'},
    'original-conflict':{'f1-kitchen-alias.png'},
    'expanded-refusals':{'combined-presence-after-scoped-refusals.png'},
    'recovery-browser':{'kitchen-handshake-recovered.png','staff-dashboard-handshake-recovered.png',
                        'kitchen-auth-http-recovered.png','kitchen-server-http-recovered.png',
                        'staff-dashboard-room-recovered.png','staff-dashboard-revalidation-recovered.png'},
    'presence-browser':{'presence-both.png','presence-unavailable.png'},
    'five-app-browser':{'f1-admin-alias.png','f1-kitchen-alias.png','f1-staff-dashboard-alias.png','f1-platform-alias.png'},
}
for path in sorted(e.glob('*.json')):
    record = obj(path)
    if 'command' not in record:
        continue
    name = path.stem
    log = e/(name+'.log')
    manifest = e/(name+'.inputs.sha256')
    assert digest(log)==record['logSha256'] and digest(manifest)==record['inputsSha256']
    sampled = entries(manifest)
    diff = set(differences(sampled))
    if name=='red-malformed-browser':
        assert diff <= expected_changes and sampled[runtime]==base[runtime]
    elif name=='malformed-browser-pre-es2020':
        assert diff=={runtime} and sampled[runtime]==prior_frontend_hash
    else:
        assert not diff, (name, sorted(diff))
    if 'ownerListenersBefore' in record:
        assert record['ownerListenersBefore']==record['ownerListenersAfter'] and not record['guardedListenersAfter']
    fresh[name] = dict(record, log=info(log), inputs=info(manifest), checkpoint=info(path),
                       differencesFromClosingSource=sorted(diff))
    if name in captures:
        rendered = re.search(r'Sanitized browser screenshots: ([^\n]+)',read(log))
        if rendered:
            for filename in captures[name]:
                source = Path(rendered[1].strip())/filename
                if source.is_file():
                    out = e/'screenshots'/name/filename
                    out.parent.mkdir(parents=True,exist_ok=True)
                    if not out.exists():
                        shutil.copyfile(source,out)

red_unit_log = e/'red-unit.log'
red_unit_checks = e/'red-unit.inputs.sha256'
assert entries(red_unit_checks)[runtime]==base[runtime]
assert set(differences(entries(red_unit_checks)))=={runtime}
assert (e/'red-unit.exit').read_text().strip()=='1'
assert re.search(r'^\u2139 tests 83$',read(red_unit_log),re.M) and re.search(r'^\u2139 pass 59$',read(red_unit_log),re.M)
assert fresh['red-malformed-browser']['exit']==1 and fresh['red-malformed-browser']['counts']['pass']==6
red_unit = {'cwd':'frontend','command':['node','--test','test/security-transport.test.cjs'],
            'exit':1,'counts':{'tests':83,'pass':59,'fail':24},'log':info(red_unit_log),'inputs':info(red_unit_checks)}

def scenarios(name):
    return [json.loads(line) for line in read(e/(name+'.log')).splitlines() if line.startswith('{"scenario":')]

red_cases = scenarios('red-malformed-browser')
assert len(red_cases)==3 and red_cases[-1]['clientDisconnects']==0 and not red_cases[-1]['deliveredStatusPresent']
green_cases = scenarios('malformed-browser') if 'malformed-browser' in fresh else None
if 'malformed-browser' in fresh and fresh['malformed-browser']['exit']==0:
    assert len(green_cases)==3
    assert all(x['clientDisconnects']==1 and x['serverDisconnects']==0 and x['handshakes']==1 and
               x['joined']==1 and x['verifiedApplications']==['staff-dashboard'] and
               x['orderUnchanged'] and x['authenticatedSessionUnchanged'] and x['replayed']==0 for x in green_cases)

backend_reuse = {}
for name, origin, group, count in [('unit',dev,'suites',72),('full',dev,'suites',407),('socket',review,'fresh',39)]:
    ledger = origin/'verification.json'
    record = obj(ledger)[group][name]
    assert record['exit']==0 and record['counts']['pass']==count
    for label in ('log','inputs'):
        item = record[label]
        assert digest(item['path'])==item['sha256']
    original = entries(record['inputs']['path'])
    differing = differences(original)
    allowed = expected_changes if name!='full' else expected_changes|{'P0_ROUTE_EVENT_INVENTORY.md','docs/route-event-inventory.json'}
    assert set(differing)==allowed
    backend_reuse[name]={'origin':'independent' if name=='socket' else 'developer','sourceLedger':info(ledger),
                         'command':record['command'],'counts':record['counts'],'exit':record['exit'],
                         'inputs':record['inputs'],'log':record['log'],
                         'recordedInputs':len(original), 'matchingInputs':len(original)-len(differing),
                         'nonconsumedChangedPaths':differing,
                         'justification':'The explicit backend runner loads Node backend tests only. It does not compile the frontend transport or load its unit test. The full mode excludes the baseline test and loads neither inventory artifact. The fresh V3 inventory check verified the current generated inventory.'}

mandatory = {'transport':83,'frontend':123,'malformed-browser':8,'original-conflict':7,'expanded-refusals':9,
             'recovery-browser':12,'presence-browser':9,'five-app-browser':49,'recovery-expiry':3,'sdk-heartbeat':1,
             'build':None,'types':None,'inventory':None}
pending = [name for name in mandatory if name not in fresh]
nonpassing = []
for name, n in mandatory.items():
    if name in fresh and (fresh[name]['exit'] or n is not None and
                          (fresh[name]['counts']['pass']!=n or fresh[name]['counts']['tests']!=n)):
        nonpassing.append(name)
shutdown = obj(e/'shutdown.json') if (e/'shutdown.json').is_file() else None
if not shutdown:
    pending.append('shutdown')
elif shutdown['reviewListeners'] or shutdown['matchingGuardedProcesses'] or not shutdown['ownerPortsAndPidsMatch']:
    nonpassing.append('shutdown')
timings = []
if 'recovery-browser' in fresh:
    timings = [{'application':app,'fault':fault,'milliseconds':int(ms)} for app,fault,ms in re.findall(
        r'Recovery verified for (\S+) (\S+) in (\d+)ms with unchanged binding, tenant and expiry\.',read(e/'recovery-browser.log'))]
    if len(timings)!=6 or any(x['milliseconds']>=26000 for x in timings):
        nonpassing.append('original recovery window')
status = 'FAIL' if nonpassing else 'INCOMPLETE' if pending else 'DEVELOPER PASS'
data = {'verdict':status,'updatedAt':datetime.now().astimezone().isoformat(), 'intake':intake,
        'closingProtectedMatches':51,'inheritedSourceChanges':sorted(expected_changes),
        'runtimeFingerprints':{runtime:digest(runtime),'backend/security-realtime.js':digest('backend/security-realtime.js')},
        'closingSourceManifest':info(e/'current-source.sha256'),'previousFocusedAssertionsByteIdentical':True,
        'redUnits':red_unit,'fresh':fresh,'required':mandatory,'pending':pending,'nonpassing':nonpassing,
        'browserRedObservations':red_cases,'browserGreenObservations':green_cases,'recoveryMilliseconds':timings,
        'reusedBackend':backend_reuse,'independentClosureOutstanding':['Backend baseline units','Complete Firestore'],
        'matrix':info(e/'error-disposition.md'),'screenshots':[info(p) for p in sorted((e/'screenshots').rglob('*.png'))],
        'preliminaryVerification':{
            'typescriptES2022Method':{'log':info(e/'types-pre-es2020.log'),
                'exit':int(read(e/'types-pre-es2020.exit').strip()),
                'classification':'The project targets ES2020. Replaced Object.hasOwn with an ES2020-compatible own-property check.'},
            'browserFirstGreenRun':{'log':info(e/'malformed-browser-pre-es2020.log'),
                'fingerprint':prior_frontend_hash,'classification':'Passed on the earlier syntax. The exact final source was verified separately.'},
        },
        'portAndProcessShutdown':shutdown}
(e/'verification.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
print(status,'pending',pending,'nonpassing',nonpassing)
for k,n in mandatory.items():
    if k in fresh:
        print(k, fresh[k]['counts'],fresh[k]['exit'])
if '--close' in sys.argv:
    assert report.is_file()
    names = set(base)
    names.add(report.as_posix())
    names.add('docs/STEP_4A_F3_INDEPENDENT_REACCEPTANCE_V2.md')
    names.update(p.as_posix() for folder in (e,review) for p in folder.rglob('*') if p.is_file())
    write_manifest(names, output_manifest)
    checked = entries(output_manifest)
    assert not differences(checked)
    print('Final manifest',len(checked),digest(output_manifest))


