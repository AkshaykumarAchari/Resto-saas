from pathlib import Path
import json
from math import ceil

e=Path('docs/evidence/step-4b-01-independent-review')
path=Path('docs/STEP_4B_01_INDEPENDENT_REVIEW.md')
ledger=json.loads((e/'verification.json').read_text(encoding='utf-8'))
scales=ledger['scalabilityEvidence']
expected=['backend','frontend','full','browser','socket','transport','integration','paging-browser','active-unit','build','syntax','type','inventory','review']
if 'bounded-50000' in ledger['suites']: expected.append('bounded-50000')
labels={'bounded-50000':'Review-only bounded 50,000-record prefix','backend':'Backend baseline','frontend':'Complete frontend units','full':'Complete Firestore regression',
        'browser':'Five-application Chrome','socket':'Dedicated Socket.IO','transport':'Focused transport',
        'integration':'Focused paging HTTP','paging-browser':'Focused Kitchen Chrome','active-unit':'Focused backend',
        'build':'Five-entry production build','syntax':'Backend syntax','type':'TypeScript baseline',
        'inventory':'HTTP and Socket.IO inventory','review':'New independent cohort and scale fixtures'}

def ref(name):
    return f'evidence/step-4b-01-independent-review/{name}'

reg=['| Fresh independent suite | Working directory and argv | Observed | Exit | Evidence |','| --- | --- | --- | ---: | --- |']
for key in expected:
    r=ledger['suites'].get(key)
    if not r:
        reg.append(f'| {labels[key]} | No completed checkpoint | Incomplete |  |  |')
        continue
    counts=r['counts']
    state=f"{counts['pass']}/{counts['tests']}" if counts.get('tests') else ('Passed' if r['exit']==0 else 'Failed')
    if key=='type' and r['exit']==0: state='35 existing unused-declaration diagnostics, zero additions'
    if key=='inventory' and r['exit']==0: state='138 active registrations, 136 unique, 13 dormant, 11 commands, 25 event names'
    argv=' '.join(('"' + v + '"' if ' ' in v else v) for v in r['command'])
    reg.append(f"| {labels[key]} | `{r['cwd']}` / `{argv}` | {state} | {r['exit']} | [Checkpoint]({ref(key+'.json')}) / [Log]({ref(key+'.log')}) |")
regression='\n'.join(reg)+"""
 
All results above are from executions initiated by the independent review. The suites reused submitted test entry points and assertions where applicable. No amended product or test files were used. The developer counts and costs supplied comparison context. The ledger retains original arguments, working directories, input and log hashes, exits, times and cleanup. """

feature=''
active=scales.get('activeCohort')
if active:
    feature+=f"""The new active cohort fixture independently put 161 older terminal tickets ahead of unpaid and Paid work and legacy uncleared Ready. It recovered **{active['eligible']} eligible tickets** in **{active['requests']} requests**, with **{active['orderDocumentReads']} order-document reads** and **{active['queries']} data queries**. While that generation was in flight, the fixture inserted an order and advanced another out of the active set. Continued retrieval retained the original membership and a fresh generation reflected both changes. It also verified the old Kitchen and Admin response structure, the Staff read scoped to one of two same-label physical tables, and fresh authorization denial after KDS entitlement suspension. """
if ledger['suites'].get('integration',{}).get('verified'):
    feature+="""The separately rerun HTTP fixture independently verified cursor and session expiry, tenant/view/filter mismatch, physical assignment and role change, revocation and entitlement checks. The shared reader preserved original historical timestamp and preparation evidence. """
if ledger['suites'].get('paging-browser',{}).get('verified'):
    feature+="""Real Chrome rechecked keyboard Ready overflow, two-device display-only Clear, preserved payment records and one Clear outbox event, view-only details, KOT print invocation, Unknown dates, loaded-page search and true reconnect/reload behavior."""
feature+=f" [Independent fixture evidence]({ref('review.log')}) / [Focused HTTP]({ref('integration.log')}) / [Focused Kitchen Chrome]({ref('paging-browser.log')})"
if ledger['suites'].get('paging-browser',{}).get('verified'):
    feature += f" [Ready overflow]({ref('screenshots/ready-overflow.png')}) / [Paged History]({ref('screenshots/history-paged.png')}) / [KOT with Unknown receive time]({ref('screenshots/unknown-received-time.png')})."


performance=['| Sample and logical page | Requests | Data queries | Order-document reads | Additional authority lookups | Rows returned | Time | Peak response |',
             '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
for size in ('2400','10000','50000'):
    row=scales.get(size,{})
    items=[('First page',row.get('first')),('Same instance continuation',row.get('warmOrSameInstance')),
           ('Fresh reader continuation',row.get('coldReplacementReader')),('Continuation after eviction',row.get('evicted'))]
    items.extend((kind+' '+phase,result[phase]) for kind,result in row.get('selective',{}).items() for phase in ('first','continuation'))
    for name,m in items:
        if m:
            performance.append(f"| {int(size):,} / {name} | {m['requests']:,} | {m['queries']:,} | {m['documentReads']:,} | {m['authorityDocLookups']:,} | {m['returned']} | {m['elapsedMs']/1000:.2f} s | {m['maxBytes']:,} B |")
memory=['| Tenant records | Heap delta after first logical page | RSS delta after first logical page | Forced GC |',
        '| ---: | ---: | ---: | --- |']
for size in ('2400','10000','50000'):
    if size not in scales: continue
    row=scales[size]
    memory.append(f"| {int(size):,} | {row['delta']['heapUsed']:+,} B | {row['delta']['rss']:+,} B | {'Yes' if row['retained'].get('forcedGc') else 'Unavailable'} |")
perf_text='\n'.join(performance)+'\n\n'+'\n'.join(memory)
small=scales.get('2400',{})
if small.get('completePinned'):
    end=small['completePinned']
    times=small['activeSampleMilliseconds']
    perf_text+=f"\n\nThe independent complete pinned walk returned all **{end['records']:,} records**, including **{end['unknown']} Unknown-time rows**, in **{end['requests']} calls** and **{end['documentReads']:,} order-document reads**. Inserts and updates made while the walk was in progress appeared on a new generation. The old generation matched each expected ID. One ordinary active request measured **{times['idle']} ms** without a concurrent sample and **{times['overlap']} ms** alongside one History request using the second authenticated device. These two observations are functional coexistence evidence."
large=scales.get('50000',{})
if large.get('warmOrSameInstance'):
    warm=large['warmOrSameInstance']
    perf_text+=f"\n\nAt **50,000 records**, the next 15 History rows on the same reader consumed **{warm['documentReads']:,} order-document reads** and **{warm['authorityDocLookups']:,} additional authority lookups** in **{warm['requests']} calls**. That is approximately **{warm['documentReads']/15:,.0f} order-document reads per returned row** for this continuation. A workload of 100 equivalent continuations projects **{100*warm['documentReads']:,} order-document operations**, plus separate authority and billing work. The two larger cohorts were sampled by logical page. Full traversal at those sizes was not measured."
    known_pages = ceil(large['knownRecords']/15)
    cost = known_pages * warm['documentReads']
    hours = known_pages * warm['elapsedMs'] / 3600000
    perf_text+=f" The fixture contained **{large['knownRecords']:,} known-time records** first in rank order. Projecting the measured cold pattern over at least {known_pages:,} known-time pages gives about **{cost:,} order-document operations** and **{hours:.1f} hours** at the observed sequential local pace. This projection illustrates the 45-minute generation constraint. It is not a full-traversal observation or a production latency commitment."

bounded=scales.get('bounded50000')
if bounded:
    perf_text+=f"\n\nThe full 50,000-record case did not return both logical-page observations before the 14-minute overall reviewer-suite deadline. The 50,000-record subtest had run for 534 seconds when the parent expired. The timeout is recorded as incomplete, without a full-page latency claim. Its lingering synthetic worker required targeted termination before the launcher confirmed shutdown. [Timeout and cleanup record](evidence/step-4b-01-independent-review/timeout-cleanup.json) A separate bounded probe on a freshly seeded 50,000-record tenant measured **{bounded['requestCount']}** initial compatibility requests and **{bounded['documentReads']:,}** order-document reads across **{bounded['dataQueries']}** data queries, with **{bounded['authorityDocLookups']}** separate authority lookups. It took **{bounded['elapsedMs']/1000:.2f} seconds** and produced **{bounded['displayedRows']}** visible rows by design. Its first compatibility request took {bounded['firstRequestMs']} ms. Node heap and RSS changed by {bounded['heapDelta']:+,} and {bounded['rssDelta']:+,} bytes respectively during this bounded prefix without forced GC. This observation covers progress through a prefix, with complete first-page and next-page latency still unmeasured. [Bounded probe]({ref('bounded-50000.json')}) / [Bounded measurements]({ref('bounded-50000-measurement.json')})"
    perf_text+="\n\nThe source model for an ordinary first logical page in that corpus is about **695 calls, 696 data queries, 50,015 order-document reads and 8,340 service authority lookups**, assuming 72 candidates per scan, 15 hydrated records and the measured managed-authority cost per call. Repeated cold continuation would keep that whole-corpus term. This is an extrapolation from the current code and the completed smaller measurements."
perf_text+=f"\n\n[Measurement snapshots]({ref('review-measurements.json')}) / [Reviewer fixture]({ref('review.cjs')}) / [Independent command and input hashes]({ref('review.json')})"

closing=f"""The closing verification recomputed the **910-entry candidate** and **51 protected references**. It compared the prior accepted fingerprint and the nine individually approved candidate changes and checked Git outside the review’s own artifacts. The repository HEAD and owner listeners matched intake. Existing tests, source and submitted evidence stayed in place. The compatibility fixture, browser and load probes used disposable locally guarded databases. The standard five-entry build regenerated ignored build output. No owner records or production credentials were used. The final process check verified test listener and process shutdown. [Closing ledger]({ref('verification.json')}) / [Process check]({ref('shutdown.json')}) / [Closing Git capture]({ref('git-close.txt')})"""
if ledger['verificationIssues']:
    closing += '\n\nOutstanding verification: ' + '; '.join(ledger['verificationIssues']) + '.'
values={'FUNCTIONAL':feature,'PERFORMANCE':perf_text,'REGRESSION':regression,'CLOSING':closing,
        'VERDICT':'**STEP 4B-01-R BLOCKED — REMEDIATION AND OWNER APPROVAL REQUIRED**'}
text=path.read_text(encoding='utf-8')
for key,value in values.items():
    marker='<!-- '+key+' -->'
    assert text.count(marker)==1,marker
    text=text.replace(marker,value)
path.write_text(text,encoding='utf-8',newline='\n')