import { useState } from 'react';
import { Copy } from 'lucide-react';
import './public-id.css';

export function PublicId({ value, label }: { value: string; label: 'Employee ID' | 'Restaurant ID' }) {
  const [message, setMessage] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setMessage('Copied');
    } catch {
      setMessage('Select the ID to copy it');
    }
  }

  return <span className="public-id">
    <code>{value}</code>
    <button type="button" aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={() => void copy()}>
      <Copy size={14} aria-hidden="true" />
    </button>
    {message && <span role="status">{message}</span>}
  </span>;
}

export function IdentifierDetails({ restaurantId, employeeId }: { restaurantId?: string | null; employeeId?: string }) {
  if (!restaurantId && !employeeId) return null;
  return <details className="identifier-details">
    <summary>Technical information</summary>
    <dl>
      {restaurantId && <><dt>Internal support ID</dt><dd><code>{restaurantId}</code></dd></>}
      {employeeId && <><dt>Legacy employee number</dt><dd><code>{employeeId}</code></dd></>}
    </dl>
  </details>;
}
