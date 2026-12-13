type RestaurantContext = { type: 'restaurantId' | 'restaurantAlias'; value: string };
type EmployeeLaunch = { kind: 'standalone' } | { kind: 'invalid' } | { kind: 'linked'; context: RestaurantContext };

const canonicalPattern = /^[A-Za-z0-9_-]{1,128}$/;
const aliasPattern = /^[A-Z]{3}-[0-9]{6}$/;

export function employeeLaunchContext(search = window.location.search): EmployeeLaunch {
  const params = new URLSearchParams(search);
  const canonical = params.getAll('restaurantId');
  const aliases = params.getAll('restaurantAlias');
  const count = canonical.length + aliases.length;
  if (count === 0) return { kind: 'standalone' };
  if (count !== 1) return { kind: 'invalid' };
  if (canonical.length) {
    const [value] = canonical;
    return canonicalPattern.test(value) ? { kind: 'linked', context: { type: 'restaurantId', value } } : { kind: 'invalid' };
  }
  const value = aliases[0].trim().toUpperCase();
  return aliasPattern.test(value) ? { kind: 'linked', context: { type: 'restaurantAlias', value } } : { kind: 'invalid' };
}

export function employeeLoginContext(launch: EmployeeLaunch, input: string, useLegacyId: boolean): RestaurantContext | null {
  if (launch.kind === 'invalid') return null;
  if (launch.kind === 'linked') return launch.context;
  const value = input.trim();
  const alias = value.toUpperCase();
  if (!useLegacyId && aliasPattern.test(alias)) return { type: 'restaurantAlias', value: alias };
  // Older unmanaged sessions may sign in without a restaurant field. The server decides eligibility.
  if (canonicalPattern.test(value) || (!value && !useLegacyId)) return { type: 'restaurantId', value };
  return null;
}

export function matchesLaunch(principal: { restaurantId: string; restaurantAlias?: string } | undefined, launch = employeeLaunchContext()) {
  if (launch.kind === 'standalone') return true;
  return launch.kind === 'linked' && principal?.[launch.context.type] === launch.context.value;
}

export function employeeLaunchUrl(entry: 'kitchen' | 'staff-dashboard', restaurantId: string, restaurantAlias?: string) {
  const url = new URL(`./${entry}.html`, window.location.href);
  url.searchParams.set(restaurantAlias ? 'restaurantAlias' : 'restaurantId', restaurantAlias || restaurantId);
  return url.href;
}

export const employeeRoleNames: Record<string, string> = {
  owner: 'Restaurant owner', manager: 'Restaurant manager', waiter: 'Waiter', kitchen: 'Kitchen employee',
  cashier: 'Cashier', 'waiter-cashier': 'Waiter with cashier permission', helper: 'Helper', cleaner: 'Cleaner',
};
