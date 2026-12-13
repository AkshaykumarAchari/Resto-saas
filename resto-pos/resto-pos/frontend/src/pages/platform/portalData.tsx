import { useEffect, useState } from 'react';
import { apiFetch } from '../../utils/apiFetch';

export async function request<T>(path: string, body?: object): Promise<T> {
  const response = await apiFetch(path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return response.json();
}
export function useData<T>(path: string) {
  const [value, setValue] = useState<T | null>(null), [error, setError] = useState(''), [revision, setRevision] = useState(0);
  useEffect(() => { let active = true; setValue(null); setError(''); request<T>(path).then(v => { if (active) setValue(v); }).catch(e => { if (active) setError(e.message); }); return () => { active = false; }; }, [path, revision]);
  return { value, error, retry: () => setRevision(v => v + 1) };
}
export function State({ error, retry }: { error: string; retry: () => void }) {
  return <div className="portal-state" role={error ? 'alert' : 'status'}>{error || 'Loading…'}{error && <button onClick={retry}>Retry</button>}</div>;
}
