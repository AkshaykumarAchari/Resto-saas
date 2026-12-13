from pathlib import Path
from collections import Counter
from hashlib import sha256
import json,subprocess

e=Path('docs/evidence/step-4b-01-independent-review')
p='docs/route-event-inventory.json'
verified=json.loads((e/'intake.json').read_text(encoding='utf-8'))['baselineChanges'][p]
original=subprocess.check_output(['tar','-xOf','../resto-pos.7z','resto-pos/'+p])
current=Path(p).read_bytes()
assert sha256(original).hexdigest()==verified['before'] and sha256(current).hexdigest()==verified['after']
before,after=map(json.loads,(original,current))
changes={}
for section in set(before) & set(after):
    if not isinstance(before[section],list): continue
    def data(items):
        return Counter(json.dumps({key:value for key,value in item.items() if key not in {'line'}},
                                  sort_keys=True) for item in items)
    a,b=data(before[section]),data(after[section])
    changes[section]={'added':[json.loads(x) for x in (b-a).elements()],
                      'removed':[json.loads(x) for x in (a-b).elements()]}
assert not any(row['removed'] for row in changes.values())
assert sorted(row['path'] for row in changes['http']['added'])==['/api/kitchen/:restId/active','/api/kitchen/:restId/history']
assert not any(row['added'] for key,row in changes.items() if key!='http')
(e/'route-semantic-diff.json').write_text(json.dumps(changes,indent=2)+'\n',encoding='utf-8')
print(json.dumps({key:[len(row['added']),len(row['removed'])] for key,row in changes.items()}))
