import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { IdentifierDetails, PublicId } from '../../../../utils/PublicId';
import { ApiError, apiFetch, getPrincipal, getSession, sessionCommandId, subscribeSession } from '../../../../utils/apiFetch';
import { employeeLaunchUrl, employeeRoleNames } from '../../../../utils/employeeSignIn';
import { buildBulkReview, bulkReviewChanges, canChangeDepartment, classifyBulkFailure, departmentProposal, departments,
  openDepartmentEdit, reviewedEmployeeChanges, sameGrants, updateDepartmentEdit } from './employeeBulkAccess';
import type { BulkDraft, BulkOutcome, Department, DepartmentEdit, DepartmentEditEvent, Employee, Grants, Roster } from './employeeBulkAccess';
import { beginAccessAttempt, createAccessAttempt, dismissAccessAttempt, employeeAccessRecoveryScope,
  finishAccessAttempt, readAccessRecovery, reconcileAccessRecovery, subscribeAccessRecovery } from './employeeAccessOperations';
import type { AccessRecovery, AccessAttempt, EmployeeAccessAction } from './employeeAccessOperations';
import './EmployeeAccess.css';

const labels: Record<Department, string> = { admin: 'Restaurant Admin', 'staff-dashboard': 'Staff Dashboard', kitchen: 'Kitchen Dashboard' };
type Result = { employee: Employee; outcome: BulkOutcome; detail?: string };
const initialBulk: BulkDraft = { department: 'kitchen', role: 'kitchen', reason: '' };
type Action = EmployeeAccessAction;
type AccessWrite = { action: Action; reason: string; departments?: Grants; manageAccess?: boolean; login?: string; password?: string };
type Audit = { event: string; createdAt: string; actorId?: string; actorName?: string; reason: string; before?: { departments?: Grants }; after?: { departments?: Grants } };
const actions: Record<Action, string> = { create: 'Create account', departments: 'Save department access', reset: 'Reset password', activate: 'Activate account', deactivate: 'Deactivate account' };
const emptyDraft = { login: '', password: '', confirmation: '', departments: {} as Grants, manageAccess: false, reason: '' };

function accessText(grants: Grants) {
  return departments.filter(key => grants[key]).map(key => `${labels[key]} (${employeeRoleNames[grants[key]!] || grants[key]})`).join(', ') || 'No dashboard access';
}

function status(employee: Employee) {
  if (employee.requiresReview) return 'Link requires review';
  if (employee.unavailable) return 'Profile unavailable';
  if (employee.ownerManaged) return 'Owner-managed';
  if (!employee.account) return 'Account not set up';
  return employee.account.active ? 'Active' : 'Inactive';
}

function employeeName(employee: Employee) {
  return employee.name || 'Unnamed employee';
}

function departmentIssue(edit: DepartmentEdit, roster: Roster | null) {
  const proposal = departmentProposal(edit);
  if (!canChangeDepartment(edit.current)) return 'This account is currently unavailable for department changes.';
  if (proposal.delegationNeedsAdmin) return 'Access Management delegation requires a Restaurant Admin role. Grant that role or reset the delegation choice.';
  if (proposal.departments.admin && !roster?.canManageAdmin) return 'Only the owner can manage administrative access.';
  const invalid = departments.find(key => {
    const role = proposal.departments[key];
    return role && !roster?.departmentRoles[key]?.includes(role);
  });
  return invalid ? `The proposed ${labels[invalid]} role is unavailable. Choose an allowed role or use current access.` : '';
}

export default function EmployeeAccess({ restaurantId }: { restaurantId: string }) {
  const principal = useSyncExternalStore(subscribeSession, getPrincipal);
  const recoveryScope = employeeAccessRecoveryScope(principal, restaurantId);
  const [recovery, setRecovery] = useState<{ scope: string; view: AccessRecovery }>();
  const [roster, setRoster] = useState<Roster | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Department | ''>('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState<Employee[]>([]);
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [departmentEdit, setDepartmentEditState] = useState<DepartmentEdit | null>(null);
  const currentEdit = useRef<DepartmentEdit | null>(null);
  const [freshReview, setFreshReview] = useState<Record<string, string>>({});
  const [action, setAction] = useState<Action>('create');
  const [draft, setDraft] = useState(emptyDraft);
  const [bulk, setBulk] = useState(initialBulk);
  const [results, setResults] = useState<Result[]>([]);
  const [audit, setAudit] = useState<Audit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function readRoster(): Promise<Roster> {
    const response = await apiFetch('/access/employees');
    return response.json();
  }

  async function load() {
    refreshRecovery();
    setRoster(await readRoster());
  }

  function refreshRecovery() {
    if (recoveryScope && employeeAccessRecoveryScope(getPrincipal(), restaurantId) === recoveryScope) {
      setRecovery({ scope: recoveryScope, view: readAccessRecovery(recoveryScope) });
    }
  }

  useEffect(() => {
    void load().catch(error => setError(error.message));
    return () => { currentEdit.current = null; };
  }, []);

  useEffect(() => {
    if (!recoveryScope) return;
    refreshRecovery();
    return subscribeAccessRecovery(refreshRecovery);
  }, [recoveryScope]);

  const recoveryView = recovery?.scope === recoveryScope ? recovery?.view : undefined;
  const attempts = recoveryView?.attempts ?? [];
  const shownEmployee = departmentEdit?.current ?? employee;
  const proposal = departmentEdit ? departmentProposal(departmentEdit) : draft;
  const individualBlocked = departmentEdit ? departmentIssue(departmentEdit, roster) : '';
  const availableDepartments = departments.filter(key => key !== 'admin' || roster?.canManageAdmin);
  const filtered = (roster?.employees || []).filter(row =>
    `${row.name} ${row.employeeAlias || ''} ${row.employeeId} ${row.account?.login || ''}`.toLowerCase().includes(search.trim().toLowerCase()) &&
    (!filter || row.account?.departments[filter]) && (!statusFilter || status(row) === statusFilter))
    .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  const shown = new Set(filtered.map(row => row.id));
  const selectedIds = new Set(selected.map(row => row.id));
  const hidden = selected.filter(row => !shown.has(row.id)).length;
  const review = buildBulkReview(selected, roster, bulk);
  const blocked = review.some(row => !row.eligible);
  const hasChanges = review.some(row => row.action !== 'No change');

  function removeSelected(id: string) {
    setSelected(previous => previous.filter(row => row.id !== id));
  }

  function clearSelection() {
    setSelected([]);
    setFreshReview({});
    setBulk(previous => ({ ...previous, reason: '' }));
  }

  function setDepartmentEdit(edit: DepartmentEdit | null) {
    currentEdit.current = edit;
    setDepartmentEditState(edit);
  }

  function editDepartments(event: DepartmentEditEvent) {
    const current = currentEdit.current;
    if (current) setDepartmentEdit(updateDepartmentEdit(current, event));
  }

  function closeEmployee() {
    setEmployee(null); setDepartmentEdit(null); setDraft(emptyDraft);
  }

  function openEmployee(row: Employee, next: Action = row.account ? 'departments' : 'create') {
    const previous = currentEdit.current;
    setMessage(previous && (Object.keys(previous.roles).length || previous.delegation !== undefined || previous.reason.trim())
      ? `Closed the department edit for ${employeeName(previous.original)}.` +
        (attempts.some(attempt => attempt.employeeId === previous.original.id && attempt.status === 'Unconfirmed')
          ? ' The earlier save is unconfirmed. Check the roster and access history.' : '') : '');
    setEmployee(row); setAction(next); setAudit(null); setError('');
    setDepartmentEdit(next === 'departments' ? openDepartmentEdit(row) : null);
    setDraft({ ...emptyDraft, departments: row.account?.departments || {}, manageAccess: row.account?.manageAccess || false });
  }

  function reviewIndividual(edit: DepartmentEdit, latest: Roster) {
    const current = latest.employees.find(row => row.id === edit.original.id);
    const previous = edit.current ?? edit.original;
    const changes = reviewedEmployeeChanges(previous, current);
    if (canChangeDepartment(current) && !canChangeDepartment(edit.current)) changes.push('The account is available for review again');
    const changedRoles = departments.filter(key => previous.account?.departments[key] !== current?.account?.departments[key]);
    if (current?.account && changedRoles.length) changes.push(`Changed roles: ${changedRoles.map(key => labels[key]).join(', ')}`);
    const refreshed = updateDepartmentEdit(edit, { type: 'review', current });
    const issue = departmentIssue(refreshed, latest);
    const detail = [...new Set([...changes.map(change => change + '.'), issue].filter(Boolean))].join(' ');
    return detail ? updateDepartmentEdit(refreshed, { type: 'outcome', notice: { kind: 'Fresh review required',
      detail: detail + ' Review the current and proposed access before saving again.' } }) : refreshed;
  }

  async function write(row: Employee, data: AccessWrite, binding: string | undefined) {
    if (!binding || getSession()?.binding !== binding ||
        !recoveryScope || employeeAccessRecoveryScope(getPrincipal(), restaurantId) !== recoveryScope) {
      throw new ApiError(409, 'ACCESS_SESSION_CHANGED', 'The change was not sent. Sign in and review current access again.');
    }
    let attempt: AccessAttempt;
    try {
      attempt = createAccessAttempt(sessionCommandId(), Date.now(), row, data.action, data.departments, data.manageAccess);
      beginAccessAttempt(recoveryScope, attempt);
    } catch (error) {
      const detail = error instanceof Error && error.message.startsWith('Recovery has') ? error.message : 'Recovery records are unavailable in this tab.';
      throw new ApiError(409, 'ACCESS_RECOVERY_UNAVAILABLE', 'The change was not sent. ' + detail);
    }
    let outcome: 'Updated' | 'Rejected' | 'Unconfirmed' = 'Unconfirmed';
    try {
      const response = await apiFetch(`/access/employees/${encodeURIComponent(row.id)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, version: row.account?.version, credentialVersion: row.account?.credentialVersion }) });
      if ((await response.json())?.ok !== true) throw new Error('Missing update confirmation.');
      outcome = 'Updated';
    } catch (error) {
      outcome = classifyBulkFailure(error);
      throw error;
    } finally {
      finishAccessAttempt(recoveryScope, attempt.id, outcome);
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!employee || busy || individualBlocked) return;
    const edit = currentEdit.current;
    const binding = getSession()?.binding;
    if (action === 'departments' && (!edit || edit !== departmentEdit)) return;
    if ((action === 'create' || action === 'reset') && draft.password !== draft.confirmation) { setError('The passwords must match.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      let target = employee;
      let permissions = draft;
      if (edit) {
        const latest = await readRoster().catch(() => null);
        if (currentEdit.current !== edit) return;
        if (!latest) {
          editDepartments({ type: 'outcome', notice: { kind: 'Fresh review required',
            detail: 'Current access could not be checked. Refresh the roster before saving again.' } });
          return;
        }
        const refreshed = reviewIndividual(edit, latest);
        setRoster(latest);
        if (!refreshed.current?.account || refreshed.notice) {
          setDepartmentEdit(refreshed);
          return;
        }
        target = refreshed.current;
        permissions = { ...draft, ...departmentProposal(refreshed), reason: refreshed.reason };
        const account = refreshed.current.account;
        if (sameGrants(account.departments, permissions.departments) && account.manageAccess === permissions.manageAccess) {
          closeEmployee();
          setMessage(`${employeeName(target)}: verified no change at the time of the roster check.`);
          return;
        }
      }
      await write(target, { action, reason: permissions.reason, ...(action === 'create' ? { login: draft.login.trim() } : {}),
        ...(['create', 'reset'].includes(action) ? { password: draft.password } : {}),
        ...(['create', 'departments'].includes(action) ? { departments: permissions.departments, manageAccess: permissions.manageAccess } : {}) }, binding);
      if (edit && currentEdit.current !== edit) return;
      closeEmployee();
      setMessage(`${target.name || target.employeeId} updated. Affected sessions must sign in again.`);
      await load().catch(() => setError('Could not refresh the employee list. Use Refresh roster before reviewing another change.'));
    } catch (error) {
      if (edit && currentEdit.current !== edit) return;
      const detail = error instanceof Error ? error.message : 'Could not confirm the account change.';
      if (edit) {
        editDepartments({ type: 'outcome', notice: { kind: classifyBulkFailure(error),
          detail: detail + ' Check the roster and access history before attempting another change.' } });
      } else {
        const outcome = classifyBulkFailure(error);
        setError(outcome === 'Unconfirmed' ? 'Unconfirmed. ' + detail + ' Check the roster and access history before attempting another change.' : detail);
      }
    }
    finally { setBusy(false); }
  }

  async function saveSelected(event: React.FormEvent) {
    event.preventDefault();
    const reason = bulk.reason.trim();
    const binding = getSession()?.binding;
    if (busy || blocked || !review.length) return;
    if (reason.length < 8 || reason.length > 500) { setError('Enter a change reason of 8 to 500 characters.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const latest = await readRoster().catch(() => null);
      if (!latest) {
        setError('Could not check the selected accounts. Refresh the roster and review the selection.');
        return;
      }
      const changes = bulkReviewChanges(review, latest, bulk);
      if (Object.keys(changes).length) {
        setRoster(latest);
        setFreshReview(changes);
        setResults([]);
        setError('The selection changed on the server. Review the updated access and confirm again.');
        return;
      }
      setFreshReview({});
      const writes = review.filter(row => row.action !== 'No change');
      const outcomes = new Map<string, Result>();
      for (const { employee: row, grants, manageAccess } of writes) {
        try {
          await write(row, { action: 'departments', reason, departments: grants, manageAccess }, binding);
          outcomes.set(row.id, { employee: row, outcome: 'Updated' });
        } catch (error) {
          const outcome = classifyBulkFailure(error);
          outcomes.set(row.id, { employee: row, outcome, detail: outcome === 'Rejected' && error instanceof Error ? error.message : 'Check the roster and access history before attempting another change.' });
        }
      }
      const settled = writes.length ? await readRoster().catch(() => null) : latest;
      if (settled) setRoster(settled);
      else setError('Could not refresh the employee list. Use Refresh roster before reviewing another change.');
      const unchanged = review.filter(row => row.action === 'No change');
      const changedAfterWrites = settled ? bulkReviewChanges(unchanged, settled, bulk) : {};
      const completed = review.map(({ employee: row }) => {
        const outcome = outcomes.get(row.id);
        if (outcome) return outcome;
        const detail = settled ? changedAfterWrites[row.id] : 'The current permissions could not be verified after the batch.';
        return detail ? { employee: row, outcome: 'Fresh review required', detail } as const :
          { employee: row, outcome: 'Verified no change', detail: 'Requested permissions matched at the time of the roster check.' } as const;
      });
      const updated = completed.filter(result => result.outcome === 'Updated').length;
      const unconfirmed = completed.filter(result => result.outcome === 'Unconfirmed').length;
      const summary = unconfirmed
        ? `${updated} confirmed updates. ${unconfirmed} unconfirmed.`
        : `${updated} of ${review.length} selected employees updated.`;
      setResults(completed);
      setMessage(summary + (updated ? ' Updated accounts must sign in again.' : ''));
      clearSelection();
    } finally { setBusy(false); }
  }

  async function showHistory(row: Employee) {
    setBusy(true); setError(''); setAudit(null);
    try {
      const response = await apiFetch(`/access/employees/${encodeURIComponent(row.id)}/history`);
      setAudit((await response.json()).records);
    } catch (error) { setError(error instanceof Error ? error.message : 'Could not load access history.'); }
    finally { setBusy(false); }
  }

  return <section className="employee-access">
    <header>
      <h1>Access Management</h1>
      <p>Manage individual accounts and dashboard access for this restaurant.</p>
      <div className="employee-access-links">
        <a href={employeeLaunchUrl('staff-dashboard', restaurantId, getPrincipal()?.restaurantAlias)} target="_blank" rel="noopener noreferrer">Staff sign-in link</a>
        <a href={employeeLaunchUrl('kitchen', restaurantId, getPrincipal()?.restaurantAlias)} target="_blank" rel="noopener noreferrer">Kitchen sign-in link</a>
      </div>
    </header>
    {message && <p role="status">{message}</p>}
    {error && <p className="employee-access-error" role="alert">{error}</p>}
    {recoveryView && recoveryView.persistence !== 'Synchronized' && <section className="employee-access-panel" aria-label="Recovery storage">
      {recoveryView.persistence === 'Unavailable' &&
        <p role="status">Employee access recovery notices are unavailable from browser storage. Previously loaded notices are shown when available.</p>}
      <p role="alert">Could not update the recovery notice. Local recovery bookkeeping could not be synchronized. Check the roster and access history.</p>
      {recoveryView.acknowledged.length > 0 && <ul className="employee-access-review">
        {recoveryView.acknowledged.map(({ attempt, outcome }) => <li key={attempt.id}>
          <strong>{outcome}</strong>
          <div>Employee {attempt.employeeNumber || attempt.employeeId} · {actions[attempt.action]} · {attempt.id.slice(0, 8)}</div>
        </li>)}
      </ul>}
      <button type="button" onClick={() => {
        if (recoveryScope && employeeAccessRecoveryScope(getPrincipal(), restaurantId) === recoveryScope) {
          reconcileAccessRecovery(recoveryScope);
        }
      }}>Retry recovery storage</button>
    </section>}
    {attempts.length > 0 && <section className="employee-access-panel" aria-label="Employee access recovery">
      <h2>Employee access recovery</h2>
      {attempts.some(attempt => attempt.status === 'Unconfirmed') &&
        <p role="status">An earlier save is unconfirmed. Check the roster for current access and access history for who made each change.</p>}
      <ul className="employee-access-review">
        {attempts.map(attempt => {
          const employee = roster?.employees.find(row => row.id === attempt.employeeId && row.employeeId === attempt.employeeNumber);
          const identity = attempt.employeeNumber || attempt.employeeId;
          return <li key={attempt.id}>
            <strong>{attempt.status === 'Pending' ? 'Pending save' : 'Unconfirmed save'}</strong>
            <div>{employee?.name ? `${employee.name} · ${identity}` : `Employee ${identity}`}
              {employee?.account?.login && ` · ${employee.account.login}`}
              {!employee && identity !== attempt.employeeId && ` · Record ${attempt.employeeId}`}</div>
            <div>{actions[attempt.action]} · <time dateTime={new Date(attempt.startedAt).toISOString()}>{new Date(attempt.startedAt).toLocaleString()}</time> · {attempt.id.slice(0, 8)}</div>
            {departments.map(key => attempt.roles[key] !== undefined &&
              <div key={key}>{labels[key]} · {attempt.roles[key] ? employeeRoleNames[attempt.roles[key]] || attempt.roles[key] : 'Remove access'}</div>)}
            {attempt.delegation !== undefined && <div>{attempt.delegation ? 'Grant' : 'Remove'} Access Management delegation</div>}
            {attempt.status === 'Unconfirmed' && <div>
              <button type="button" aria-label={`Dismiss unresolved notice for ${identity}, attempt ${attempt.id.slice(0, 8)}`}
                onClick={() => {
                  if (!recoveryScope || employeeAccessRecoveryScope(getPrincipal(), restaurantId) !== recoveryScope) return;
                  if (dismissAccessAttempt(recoveryScope, attempt.id)) {
                    setMessage(`Dismissed the notice for ${identity}. The earlier save is still unconfirmed.`);
                  }
                }}>Dismiss unresolved notice</button>
              <p>Dismissing this notice leaves the operation outcome unknown.</p>
            </div>}
          </li>;
        })}
      </ul>
    </section>}
    {results.length > 0 && <section className="employee-access-panel" aria-label="Bulk update results">
      <h2>Bulk update results</h2>
      <ul className="employee-access-review">
        {results.map(({ employee: row, outcome, detail }) => <li key={row.id}>
          <strong>{outcome}</strong>
          <div>{employeeName(row)}{detail && `: ${detail}`}</div>
          <small>{row.employeeAlias || row.employeeId || 'Employee ID unavailable'} · {row.account?.login}</small>
        </li>)}
      </ul>
      {results.some(result => result.outcome === 'Rejected' || result.outcome === 'Unconfirmed' || result.outcome === 'Fresh review required') &&
        <p>Refresh the roster and review access history before submitting any follow-up change.</p>}
    </section>}
    <div className="employee-access-filters">
      <label>Search employees<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label>Department<select value={filter} onChange={event => setFilter(event.target.value as Department | '')}><option value="">All departments</option>{departments.map(key => <option key={key} value={key}>{labels[key]}</option>)}</select></label>
      <label>Account status<select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">All statuses</option>{['Active', 'Inactive', 'Account not set up', 'Profile unavailable', 'Link requires review', 'Owner-managed'].map(value => <option key={value}>{value}</option>)}</select></label>
      <button type="button" disabled={busy} onClick={async () => {
        const edit = currentEdit.current;
        setBusy(true); setError('');
        if (!edit) closeEmployee();
        try {
          const latest = await readRoster();
          if (edit && currentEdit.current !== edit) return;
          setRoster(latest);
          if (edit) {
            const refreshed = reviewIndividual(edit, latest);
            setDepartmentEdit({ ...refreshed, notice: refreshed.notice ?? edit.notice });
          }
        } catch (error) { setError(error instanceof Error ? error.message : 'Could not refresh the roster.'); }
        finally { setBusy(false); }
      }}>Refresh roster</button>
    </div>
    {roster && <p role="status">{selected.length} selected · {filtered.length} shown</p>}
    {selected.length > 0 && <form className="employee-access-panel" onSubmit={saveSelected}>
      <h2>Change access for selected employees</h2>
      <fieldset disabled={busy}>
        <label>Department for selected employees<select value={bulk.department} onChange={event => setBulk({ ...bulk, department: event.target.value as Department, role: '' })}>{availableDepartments.map(key => <option key={key} value={key}>{labels[key]}</option>)}</select></label>
        <label>Role for selected employees<select value={bulk.role} onChange={event => setBulk({ ...bulk, role: event.target.value })}><option value="">Remove access</option>{roster?.departmentRoles[bulk.department].map(role => <option key={role} value={role}>{employeeRoleNames[role]}</option>)}</select></label>
        <div>
          <h3>Review selected employees</h3>
          <p role="status">{selected.length} selected · {hidden} hidden by filters</p>
          <p>Other department permissions stay in place. Changed accounts must sign in again.</p>
          <ul className="employee-access-review" aria-label="Complete selection">
            {review.map(({ employee: row, eligible, oldRole, action, manageAccess }) => <li key={row.id}>
              <div className="employee-access-review-header">
                <div><strong>{employeeName(row)}</strong>{!shown.has(row.id) && <span> · Hidden by filters</span>}
                  <small>{row.employeeAlias || row.employeeId || 'Employee ID unavailable'}{row.account?.login && ` · ${row.account.login}`}</small></div>
                <button type="button" onClick={() => removeSelected(row.id)} aria-label={`Remove ${employeeName(row)} (${row.employeeId || row.account?.login || row.id}) from selection`}>Remove from selection</button>
              </div>
              {freshReview[row.id] && <div><strong>Fresh review required</strong> · {freshReview[row.id]}</div>}
              {eligible ? <>
                <div>{status(row)}</div><div>Current access: {accessText(row.account!.departments)}</div>
                <div><strong>{action}</strong> · {labels[bulk.department]} · {employeeRoleNames[oldRole] || oldRole || 'No access'} → {employeeRoleNames[bulk.role] || bulk.role || 'No access'}</div>
                {row.account?.manageAccess && !manageAccess && <div>Access Management delegation will be removed.</div>}
              </> : <div className="employee-access-error">This account cannot be updated. Refresh the roster or remove this employee from the selection.</div>}
            </li>)}
          </ul>
          {blocked && <p role="alert">Confirmation is unavailable while the selection includes accounts that cannot be updated.</p>}
          {!blocked && !hasChanges && <p>The selected accounts already have the proposed access.</p>}
        </div>
        <label>Reason for selected change<input required minLength={8} maxLength={500} value={bulk.reason} onChange={event => setBulk({ ...bulk, reason: event.target.value })} /></label>
        <div className="employee-access-actions">
          <button type="submit" disabled={blocked}>Confirm changes to {selected.length} employees</button>
          <button type="button" onClick={clearSelection}>Cancel selection</button>
        </div>
      </fieldset>
    </form>}
    {shownEmployee && <form className="employee-access-panel" onSubmit={save}>
      <h2>{shownEmployee.name || 'Employee'} {(shownEmployee.employeeAlias || shownEmployee.employeeId) && `· ${shownEmployee.employeeAlias || shownEmployee.employeeId}`}</h2>
      {shownEmployee.employeeAlias && <IdentifierDetails employeeId={shownEmployee.employeeId} />}
      {shownEmployee.account && <p>{shownEmployee.account.login} · {status(shownEmployee)}</p>}
      {departmentEdit?.current?.account && <p>Current access: {accessText(departmentEdit.current.account.departments)}</p>}
      {departmentEdit?.notice && <p role="alert"><strong>{departmentEdit.notice.kind}</strong> · {departmentEdit.notice.detail}</p>}
      {individualBlocked && <p role="status">{individualBlocked}</p>}
      {shownEmployee.account && !shownEmployee.account.explicit && <p>This account uses existing role-based access. Saving department access applies the selected roles.</p>}
      <fieldset disabled={busy}>
        {shownEmployee.account && <label>Account action<select value={action} onChange={event => openEmployee(shownEmployee, event.target.value as Action)}>
          <option value="departments">Department access</option><option value="reset">Reset password</option>
          {shownEmployee.account.active ? <option value="deactivate">Deactivate account</option> : <option value="activate">Activate account</option>}
        </select></label>}
        {action === 'create' && <label>Username or email<input autoComplete="off" required minLength={3} maxLength={254} value={draft.login} onChange={event => setDraft({ ...draft, login: event.target.value })} /></label>}
        {['create', 'reset'].includes(action) && <>
          <p>Set an individual password of at least 12 characters. Give it to this employee privately.</p>
          <label>New employee password<input required type="password" autoComplete="new-password" minLength={12} maxLength={256} value={draft.password} onChange={event => setDraft({ ...draft, password: event.target.value })} /></label>
          <label>Confirm employee password<input required type="password" autoComplete="new-password" minLength={12} maxLength={256} value={draft.confirmation} onChange={event => setDraft({ ...draft, confirmation: event.target.value })} /></label>
        </>}
        {['create', 'departments'].includes(action) && availableDepartments.map(key => <div key={key}>
          <label>{labels[key]} role<select value={proposal.departments[key] || ''} onChange={event => {
            const role = event.target.value;
            if (departmentEdit) editDepartments({ type: 'role', department: key, value: role || null });
            else {
              const next = { ...draft.departments };
              if (role) next[key] = role; else delete next[key];
              setDraft({ ...draft, departments: next, manageAccess: Boolean(next.admin && draft.manageAccess) });
            }
          }}><option value="">No access</option>{roster?.departmentRoles[key]?.map(role => <option key={role} value={role}>{employeeRoleNames[role]}</option>)}</select></label>
          {departmentEdit && (departmentEdit.roles[key] === undefined
            ? <button type="button" onClick={() => editDepartments({ type: 'role', department: key, value: proposal.departments[key] ?? null })}>Keep this {labels[key]} role</button>
            : <button type="button" onClick={() => editDepartments({ type: 'role', department: key, value: undefined })}>Use current {labels[key]} role</button>)}
        </div>)}
        {roster?.canManageAdmin && (proposal.departments.admin || departmentEdit?.delegation !== undefined) &&
          ['create', 'departments'].includes(action) && <div>
            <label className="employee-access-check"><input type="checkbox" checked={departmentEdit?.delegation ?? proposal.manageAccess}
              onChange={event => departmentEdit ? editDepartments({ type: 'delegation', value: event.target.checked }) :
                setDraft({ ...draft, manageAccess: event.target.checked })} /> May manage operational employee access</label>
            {departmentEdit && (departmentEdit.delegation === undefined
              ? <button type="button" onClick={() => editDepartments({ type: 'delegation', value: proposal.manageAccess })}>Keep this delegation choice</button>
              : <button type="button" onClick={() => editDepartments({ type: 'delegation', value: undefined })}>Use current delegation</button>)}
          </div>}
        <label>Reason for change<input required minLength={8} maxLength={500} value={departmentEdit?.reason ?? draft.reason}
          onChange={event => departmentEdit ? editDepartments({ type: 'reason', value: event.target.value }) :
            setDraft({ ...draft, reason: event.target.value })} /></label>
        <div className="employee-access-actions"><button type="submit" disabled={Boolean(individualBlocked)}>{actions[action]}</button><button type="button" onClick={closeEmployee}>Cancel</button>
          {shownEmployee.account && <button type="button" onClick={() => void showHistory(shownEmployee)}>View access history</button>}</div>
      </fieldset>
      {audit && <div><h3>Access history</h3>{audit.length ? <ul>{audit.map((record, index) => <li key={`${record.createdAt}-${index}`}>
        <time dateTime={record.createdAt}>{new Date(record.createdAt).toLocaleString()}</time> · {record.actorName || record.actorId || 'Operator'} · {record.event.replace(/^employee_access_/, '').replace(/_/g, ' ')} · {record.reason}
        {record.after?.departments && <div>{accessText(record.before?.departments || {})} → {accessText(record.after.departments)}</div>}
      </li>)}</ul> : <p>No access history has been recorded for this employee.</p>}</div>}
    </form>}
    {!roster && !error && <p role="status">Loading employees…</p>}
    {roster && <div className="employee-access-table"><table><thead><tr><th scope="col">Select</th><th scope="col">Employee</th><th scope="col">Login</th><th scope="col">Status</th><th scope="col">Department access</th><th scope="col">Account</th></tr></thead><tbody>
      {filtered.map(row => <tr key={row.id}>
        <td><input type="checkbox" disabled={busy || !canChangeDepartment(row)} checked={selectedIds.has(row.id)} aria-label={`Select ${row.name} ${row.employeeAlias || row.employeeId}`}
          onChange={event => event.target.checked ? setSelected(previous => [...previous, row]) : removeSelected(row.id)} /></td>
        <th scope="row">
          {row.name || 'Unnamed employee'}
          {row.employeeAlias ? <>
            <div><PublicId value={row.employeeAlias} label="Employee ID" /></div>
            <IdentifierDetails employeeId={row.employeeId} />
          </> : row.employeeId ? <><small>{row.employeeId}</small><small>Legacy ID</small></> : <small>Public ID pending</small>}
        </th>
        <td>{row.account?.login || '—'}</td><td>{status(row)}</td><td>{row.account ? accessText(row.account.departments) : '—'}</td>
        <td><button type="button" disabled={busy || row.requiresReview || row.ownerManaged || (row.unavailable && !row.account)} onClick={() => openEmployee(row)}>{row.account ? 'Manage' : 'Set up account'}<span className="employee-access-sr"> {row.name}</span></button></td>
      </tr>)}
      {!filtered.length && <tr><td colSpan={6}>No employees match. Add employees in Staff Management.</td></tr>}
    </tbody></table></div>}
  </section>;
}
