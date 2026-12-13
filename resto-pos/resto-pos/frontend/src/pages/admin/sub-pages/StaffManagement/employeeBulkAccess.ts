import { ApiError } from '../../../../utils/apiFetch';

export const departments = ['admin', 'staff-dashboard', 'kitchen'] as const;
export type Department = typeof departments[number];
export type Grants = Partial<Record<Department, string>>;
export type Account = { login: string; active: boolean; version: number; credentialVersion: number; departments: Grants; explicit: boolean; manageAccess: boolean };
export type Employee = { id: string; name: string; employeeId: string; employeeAlias?: string; unavailable: boolean; requiresReview?: boolean; ownerManaged?: boolean; account?: Account };
export type Roster = { employees: Employee[]; departmentRoles: Record<Department, string[]>; canManageAdmin: boolean };
export type BulkDraft = { department: Department; role: string; reason: string };
export type BulkOutcome = 'Updated' | 'Rejected' | 'Unconfirmed' | 'Verified no change' | 'Fresh review required';

export function canChangeDepartment(employee?: Employee) {
  return !!employee?.account && !employee.unavailable && !employee.requiresReview && !employee.ownerManaged;
}

export function sameGrants(first: Grants, second: Grants) {
  return departments.every(department => first[department] === second[department]);
}

export function reviewedEmployeeChanges(reviewed: Employee, current?: Employee) {
  if (!current) return ['Employee is missing from the current roster'];
  if (current.requiresReview) return ['Account link requires review'];
  if (current.ownerManaged) return ['Only the owner can manage this account'];
  if (current.unavailable) return ['Employee profile is unavailable'];
  const before = reviewed.account;
  const after = current.account;
  if (!before || !after || current.id !== reviewed.id) return ['Linked account changed'];

  const changes: string[] = [];
  if (reviewed.name !== current.name || reviewed.employeeId !== current.employeeId || before.login !== after.login) {
    changes.push('Employee name, ID or login changed');
  }
  if (before.active !== after.active) changes.push(`Account is now ${after.active ? 'active' : 'inactive'}`);
  if (!sameGrants(before.departments, after.departments)) changes.push('Current department permissions changed');
  if (before.manageAccess !== after.manageAccess) changes.push('Access Management delegation changed');
  if (before.explicit !== after.explicit) changes.push('Assigned access model changed');
  if (before.credentialVersion !== after.credentialVersion) changes.push('Credential or account version changed');
  if (before.version !== after.version && changes.length === 0) changes.push('Membership version changed');
  return changes;
}

type DepartmentEditNotice = { kind: 'Fresh review required' | 'Rejected' | 'Unconfirmed'; detail: string };
export type DepartmentEdit = {
  original: Employee;
  current?: Employee;
  roles: Partial<Record<Department, string | null>>;
  delegation?: boolean;
  reason: string;
  notice?: DepartmentEditNotice;
};
export type DepartmentEditEvent =
  | { type: 'role'; department: Department; value: string | null | undefined }
  | { type: 'delegation'; value: boolean | undefined }
  | { type: 'reason'; value: string }
  | { type: 'review'; current?: Employee; notice?: DepartmentEditNotice }
  | { type: 'outcome'; notice: DepartmentEditNotice };

export function openDepartmentEdit(employee: Employee): DepartmentEdit {
  return { original: employee, current: employee, roles: {}, reason: '' };
}

export function updateDepartmentEdit(edit: DepartmentEdit, event: DepartmentEditEvent): DepartmentEdit {
  switch (event.type) {
    case 'role': {
      const roles = { ...edit.roles };
      if (event.value === undefined) delete roles[event.department];
      else roles[event.department] = event.value;
      return { ...edit, roles };
    }
    case 'delegation':
      return { ...edit, delegation: event.value };
    case 'reason':
      return { ...edit, reason: event.value };
    case 'review':
      return { ...edit, current: event.current, notice: event.notice };
    case 'outcome':
      return { ...edit, notice: event.notice };
  }
}

export function departmentProposal(edit: DepartmentEdit) {
  const current = edit.current?.account;
  const grants = { ...current?.departments };
  for (const department of departments) {
    const role = edit.roles[department];
    if (role === null) delete grants[department];
    else if (role !== undefined) grants[department] = role;
  }
  return {
    departments: grants,
    manageAccess: Boolean(grants.admin && (edit.delegation ?? current?.manageAccess)),
    delegationNeedsAdmin: edit.delegation === true && !grants.admin,
  };
}

export function buildBulkReview(selected: Employee[], roster: Roster | null, { department, role }: BulkDraft) {
  const departmentAllowed = roster && (department !== 'admin' || roster.canManageAdmin) &&
    (!role || roster.departmentRoles[department]?.includes(role));
  return selected.map(selection => {
    const current = roster?.employees.find(employee => employee.id === selection.id);
    const employee = current?.account ? current : selection;
    const account = current?.account;
    const oldRole = account?.departments[department] || '';
    const grants = { ...account?.departments };
    if (role) grants[department] = role;
    else delete grants[department];
    const manageAccess = Boolean(grants.admin && account?.manageAccess);
    const action = oldRole === role ? 'No change' : !oldRole ? 'Grant' : role ? 'Reassign' : 'Remove';
    return { employee, action, oldRole, grants, manageAccess, eligible: !!departmentAllowed && canChangeDepartment(current) } as const;
  });
}

export function bulkReviewChanges(reviewed: ReturnType<typeof buildBulkReview>, latest: Roster, draft: BulkDraft) {
  const current = buildBulkReview(reviewed.map(row => row.employee), latest, draft);
  const changes: Record<string, string> = {};
  for (const [index, before] of reviewed.entries()) {
    const after = current[index];
    const employee = latest.employees.find(row => row.id === before.employee.id);
    const details = reviewedEmployeeChanges(before.employee, employee);
    if (!details.length && (!after.eligible || before.action !== after.action ||
        !sameGrants(before.grants, after.grants) || before.manageAccess !== after.manageAccess)) {
      details.push('The proposed department change needs a new review');
    }
    if (details.length) changes[before.employee.id] = details.join('. ') + '.';
  }
  return changes;
}

export function classifyBulkFailure(error: unknown): 'Rejected' | 'Unconfirmed' {
  return error instanceof ApiError && error.status >= 400 && error.status < 500 &&
    error.status !== 408 && error.code !== 'SESSION_CHANGED' ? 'Rejected' : 'Unconfirmed';
}
