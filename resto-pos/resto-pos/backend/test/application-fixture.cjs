'use strict';

function applicationForRole(role) {
  if (role === 'owner' || role === 'manager') return 'admin';
  if (role === 'kitchen') return 'kitchen';
  return 'staff-dashboard';
}

function fixtureApplication(cookie, path = '') {
  if (cookie?.startsWith('reztro_staff=')) return 'staff-dashboard';
  if (cookie?.startsWith('reztro_kitchen=')) return 'kitchen';
  if (cookie?.startsWith('reztro_guest_')) return 'guest';
  if (cookie?.startsWith('reztro_platform=') || path.startsWith('/api/platform/')) return 'platform';
  return 'admin';
}

module.exports = { applicationForRole, fixtureApplication };
