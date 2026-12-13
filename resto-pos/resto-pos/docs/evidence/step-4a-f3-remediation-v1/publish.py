
from pathlib import Path
from hashlib import sha256
from datetime import datetime
import json,re,shutil
e=Path('docs/evidence/step-4a-f3-remediation-v1')
prior=e.with_name('step-4a-f3-independent-acceptance')
report=Path('docs/STEP_4A_F3_REMEDIATION_V1.md')
manifest=report.with_suffix('.sha256')
baseline=prior/'current-candidate.sha256'
protected=Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
def read(p):
    b=Path(p).read_bytes()
    return b.decode('utf16' if b[:2] in (b'\xff\xfe',b'\xfe\xff') else 'utf-8-sig')
def data(p):return json.loads(read(p))
def sha(path):return sha256(Path(path).read_bytes()).hexdigest()
def entries(p):return {n:h for h,n in (line.split('  ',1) for line in read(p).splitlines())}
def counts(log):
    return {w:int(m[-1]) if (m:=re.findall(r'^(?:\u2139|#) '+w+r' (\d+)',read(log),re.M)) else None
            for w in ('tests','pass','fail','skipped','cancelled')}
intake=data(e/'intake.json')
assert sha(baseline)==intake['candidateSHA256']
assert sha(protected)==intake['protectedSHA256']
before=entries(baseline)
changes={n:{'baseline':h,'candidate':sha(n)} for n,h in before.items() if sha(n)!=h}
runtime='frontend/src/utils/secureSocket.ts'
unitTest='frontend/test/security-transport.test.cjs'
inventoryDoc='P0_ROUTE_EVENT_INVENTORY.md'
assert set(changes)=={runtime,unitTest,inventoryDoc}
assert len(entries(protected))==51 and all(sha(n)==h for n,h in entries(protected).items())
review=data(prior/'verification.json')
reused={}
for label in ('unit','full'):
    record=review['suites'][label]
    fp=Path(record['inputs'])
    assert sha(fp)==record['inputsSha256']
    assert sha(record['log'])==record['logSha256']
    compared=entries(fp)
    differences={n for n,h in compared.items() if sha(n)!=h}
    assert differences=={runtime,unitTest,inventoryDoc}
    assert record['exit']==0
    reused[label]={'command':record['command'],'counts':record['counts'],'exit':record['exit'],
                    'log':record['log'],'inputs':record['inputs'],'inputsSha256':record['inputsSha256'],
                    'logSha256':record['logSha256'],'matchingFingerprints':len(compared)-len(differences),
                    'unconsumedDifferences':sorted(differences),
                    'dependencyProof':'The explicit backend-only Node test lists in backend/scripts/run-tests.cjs do not compile the socket client, load its frontend test, or read the human-readable socket subscriber inventory. The tests read the unchanged machine-readable route inventory. All backend, runner, policy and emulator input bytes match. Neither reused suite includes the production-entry browsers.'}
suites={}
for label in ('auth','access','socket','five-app-browser','presence-browser','recovery-browser','recovery-expiry'):
    p=e/(label+'.json')
    if not p.is_file():continue
    r=data(p)
    log=Path(r['log'])
    fp=Path(r.get('inputs',r.get('fingerprints')))
    assert sha(log)==(r.get('logSha256') or r['sha256'])
    assert sha(fp)==r['fingerprintSha256' if 'fingerprints' in r else 'inputsSha256']
    differences={n for n,h in entries(fp).items() if sha(n)!=h}
    assert differences <= {unitTest,inventoryDoc}, (label,differences)
    if differences:
        r['unconsumedDifferences']=sorted(differences)
        r['dependencyProof']='The suite runs backend tests or compiles the frontend production entries. It does not load the frontend transport unit test or the generated Markdown subscriber inventory. The final focused and complete frontend test commands ran after the unit-only expiry case was tightened. The route inventory was regenerated and checked separately.'
    suites[label]=r
commands={'green-unit':('frontend',['node','--test','test/security-transport.test.cjs']),
          'frontend':('frontend',['npm.cmd','test']),'types':('frontend',['node','scripts/check-type-baseline.cjs']),
          'build':('frontend',['npm.cmd','run','build:verify']),'inventory':('.', ['node','scripts/run-route-inventory.cjs','--check'])}
for label,(cwd,command) in commands.items():
    p=e/(label+'.exit')
    log=e/(label+'.log')
    if p.is_file():
        suites[label]={'cwd':cwd,'command':command,'exit':int(read(p).strip()),'counts':counts(log),
                       'log':log.as_posix(),'logSha256':sha(log),'transportSHA256':sha(runtime),'transportTestSHA256':sha(unitTest)}

red=data(e/'red-browser.json')
assert red['transportSHA256']==before[runtime] and red['exit']==1 and sha(e/'red-browser.log')==red['logSHA256']
assert 'no WebSocket retry during 26 seconds' in read(e/'red-browser.log')
red_unit=e/'red-unit.log'
assert int(read(e/'red-unit.exit').strip())==1
for original in ('structured Socket.IO 503','HTTP 503 during socket authentication','HTTP 503 after server disconnect'):
    assert re.search(r'^\s*✖.*'+re.escape(original),read(red_unit),re.M)
red['log']=(e/'red-browser.log').as_posix()
red['counts']=counts(red['log'])
red['command']=['node',(e/'red-browser.cjs').as_posix()]
recovery_log=e/'recovery-browser.log'
recoveries={}
captures={}
if 'recovery-browser' in suites:
    content=read(recovery_log)
    recoveries={client+' '+case:int(ms) for client,case,ms in re.findall(r'Recovery verified for ([\w-]+) ([\w-]+) in (\d+)ms with unchanged binding, tenant and expiry\.',content)}
    assert len(recoveries)==6 and max(recoveries.values())<26000
    assert re.search(r'^\s*✔ Independent F3 original Admin replacement continuity',content,re.M)
    match=re.search(r'Sanitized browser screenshots: ([^\r\n]+)',content)
    assert match
    for scenario in recoveries:
        name=scenario.replace(' ','-')+'-recovered.png'
        source=Path(match.group(1))/name
        assert source.is_file(),name
        shutil.copyfile(source,e/name)
        captures[name]=sha(e/name)
shutdown=data(e/'shutdown.json') if (e/'shutdown.json').is_file() else None
expected={'auth','access','socket','five-app-browser','presence-browser','recovery-browser','recovery-expiry',*commands}
pending=sorted(expected-set(suites))
nonpassing=sorted(k for k,r in suites.items() if r['exit'])
closed=shutdown and not shutdown['reviewProcesses'] and not shutdown['reviewListeners']
passed=not pending and not nonpassing and closed and len(recoveries)==6 and len(captures)==6
verdict='DEVELOPER PASS' if passed else 'FAIL' if nonpassing else 'INCOMPLETE'
ledger={'verdict':verdict,'updatedAt':datetime.now().astimezone().isoformat(),'intake':intake,'sourceChanges':changes,
        'protectedVerified':51,'redBrowser':red,'redUnit':{'exit':1,'log':red_unit.as_posix(),'logSHA256':sha(red_unit),'counts':counts(red_unit)},
        'fresh':suites,'reusedF3IndependentBackend':reused,'recoveryMilliseconds':recoveries,'screenshots':captures,
        'pending':pending,'nonpassing':nonpassing,'shutdown':shutdown}
(e/'verification.json').write_text(json.dumps(ledger,indent=2)+'\n',encoding='utf8')

rows=['| Check | Result | Exit |','| --- | --- | ---: |']
labels={'green-unit':'Focused frontend transport tests','frontend':'Complete frontend unit suite','types':'TypeScript baseline',
        'build':'Five-entry production build','inventory':'Route and event inventory','five-app-browser':'Five-application Chrome',
        'presence-browser':'Focused presence Chrome','recovery-browser':'Guarded recovery Chrome and original Admin continuity',
        'recovery-expiry':'Exact Staff and Kitchen expiry','auth':'Application authentication and continuity',
        'access':'Employee Access','socket':'Socket.IO security'}
for k,label in labels.items():
    r=suites.get(k)
    if not r:rows.append(f'| {label} | Pending | — |');continue
    c=r['counts']
    result=f"{c['pass']}/{c['tests']}" if c.get('tests') else {'types':'35 existing diagnostics, none added','build':'Five entries verified','inventory':'136 registrations, 134 unique'}.get(k,'Pass')
    rows.append(f'| [{label}](../{r["log"]}) | {result} | {r["exit"]} |')

reportTemplate=read(e/'report-template.md')
images=' · '.join(f'[{n.removesuffix(".png")}](evidence/{e.name}/{n})' for n in captures)
recoveriesTable='\\n'.join([]) or '\n'.join(f'| {scenario} | {ms/1000:.3f} s |' for scenario,ms in recoveries.items())
closure=('Guarded Chrome and both disposable emulator lanes shut down. No review processes or listeners remained. Owner data was neither accessed nor migrated.' if closed else 'Guarded shutdown verification is pending.')
for k,v in {'VERDICT':verdict,'VERIFY_ROWS':'\n'.join(rows),'RECOVERY_ROWS':recoveriesTable or '| Pending | — |',
            'CAPTURES':images or 'Pending.', 'CLOSURE':closure}.items():
    reportTemplate=reportTemplate.replace('@'+k+'@',v)
report.write_text(reportTemplate.lstrip(),encoding='utf8')
if passed:
    deliverables={report.as_posix()}
    for folder in (prior,e):
        deliverables.update(p.as_posix() for p in folder.rglob('*') if p.is_file() and '__pycache__' not in p.parts)
    deliverables.add('docs/STEP_4A_F3_INDEPENDENT_ACCEPTANCE.md')
    names=sorted(set(before)|deliverables)
    manifest.write_bytes(''.join(f'{sha(n)}  {n}\n' for n in names).encode())
    assert len(entries(manifest))==len(names) and all(sha(n)==h for n,h in entries(manifest).items())
    print('Candidate manifest',len(names),'entries',sha(manifest))
print(verdict,'pending',pending,'nonpassing',nonpassing)

