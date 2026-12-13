from difflib import unified_diff
from hashlib import sha256
from pathlib import Path
import concurrent.futures, json, subprocess

e = Path('docs/evidence/step-4b-01-independent-review')
intake = json.loads((e/'intake.json').read_text(encoding='utf-8'))
def line_bytes(newline, value): return value.count(newline)
def logical(data): return [line+'\n' for line in data.decode('utf-8').splitlines()]
def compare(end):
    name,item=end
    before=subprocess.check_output(['tar','-xOf','../resto-pos.7z','resto-pos/'+name])
    after=Path(name).read_bytes()
    assert sha256(before).hexdigest()==item['before'] and sha256(after).hexdigest()==item['after']
    text=list(unified_diff(logical(before),logical(after),'4A-F3/'+name,'4B-01/'+name))
    return name,''.join(text),{
        'beforeCRLF':line_bytes(b'\r\n',before),'afterCRLF':line_bytes(b'\r\n',after),
        'addedLines':sum(line.startswith('+') for line in text[2:]),
        'removedLines':sum(line.startswith('-') for line in text[2:]),
    }
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    results=list(pool.map(compare,sorted(intake['baselineChanges'].items())))
(e/'baseline-logical.diff').write_text(''.join(text for _,text,_ in results),encoding='utf-8')
(e/'baseline-logical-summary.json').write_text(json.dumps({name:stats for name,_,stats in results},indent=2)+'\n',encoding='utf-8')
print(json.dumps({name:stats for name,_,stats in results}))
