from pathlib import Path
from hashlib import sha256
import datetime, json, re, subprocess
e = Path('docs/evidence/step-4b-01')
accepted = Path('docs/evidence/step-4a-f3-independent-reacceptance-v3/reviewed-candidate.sha256')
protected = Path('backend/node_modules/.cache/reztro-4a-access-independent-20261204/protected.sha256')
review = json.loads(Path('docs/evidence/step-4b-00/verification.json').read_text())
def digest(p): return sha256(Path(p).read_bytes()).hexdigest()
def check(path, key):
    assert digest(path) == review[key]['sha256']
    rows = [line.split('  ', 1) for line in path.read_text().splitlines()]
    diff = [name for hash, name in rows if not Path(name).is_file() or digest(name) != hash]
    assert not diff, diff
    assert len(rows) == review[key]['entries']
    return {'manifest': path.as_posix(), 'sha256': digest(path), 'entries': len(rows)}
def run(*args): return subprocess.check_output(args)
git_status = run('git', 'status', '--porcelain=v1', '-uall')
owners = [line.strip() for line in run('netstat','-ano','-p','tcp').decode().splitlines()
          if re.search(r':(?:5000|5173|8085|9150)\s+.*LISTENING',line)]
session = {'date': datetime.datetime.now().astimezone().isoformat(), 'head': run('git','rev-parse','HEAD').decode().strip(),
    'candidate': check(accepted, 'candidate'), 'protected': check(protected, 'protected'),
    'node': run('node','--version').decode().strip(),
    'locks': {path: digest(path) for path in ('backend/package-lock.json', 'frontend/package-lock.json')},
    'ownerListeners': owners, 'approvals': ['H01a','H01b','H02','H07']}
assert re.match(r'v(?:24|26)\.', session['node'])
(e/'git-intake.txt').write_bytes(git_status)
(e/'intake.json').write_text(json.dumps(session, indent=2)+'\n')
print(json.dumps(session, indent=2))
