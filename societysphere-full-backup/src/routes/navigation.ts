import type { Role } from '../types';

/** Sidebar groups per role. Every entry must also be allowed in permissions.ts. */
export const navigation: Record<Role, { group: string; items: string[] }[]> = {
  superAdmin: [
    { group: 'platform', items: ['societies', 'users', 'analytics', 'activity'] },
    { group: 'communication', items: ['notices', 'notifications'] },
    { group: 'account', items: ['settings'] },
  ],
  admin: [
    { group: 'community', items: ['society', 'residents', 'move', 'parking', 'facilities', 'domestic-help', 'ev-charging'] },
    { group: 'money', items: ['maintenance', 'finance', 'vendors', 'utilities'] },
    { group: 'operations', items: ['complaints', 'visitors', 'staff', 'emergencies'] },
    { group: 'communication', items: ['notices', 'polls', 'events', 'notifications'] },
    { group: 'records', items: ['documents', 'analytics', 'activity', 'settings'] },
  ],
  resident: [
    { group: 'home', items: ['society', 'residents', 'parking', 'move'] },
    { group: 'money', items: ['maintenance', 'finance', 'utilities'] },
    { group: 'services', items: ['complaints', 'visitors', 'facilities', 'domestic-help', 'ev-charging'] },
    { group: 'community', items: ['notices', 'polls', 'events', 'documents'] },
    { group: 'account', items: ['emergencies', 'notifications', 'settings'] },
  ],
  security: [
    { group: 'gate', items: ['visitors', 'domestic-help', 'parking', 'emergencies'] },
    { group: 'lookup', items: ['society', 'residents', 'move', 'notices'] },
    { group: 'account', items: ['notifications', 'settings'] },
  ],
  staff: [
    { group: 'work', items: ['complaints', 'staff', 'emergencies', 'notices'] },
    { group: 'account', items: ['notifications', 'settings'] },
  ],
  accountant: [
    { group: 'money', items: ['maintenance', 'finance', 'vendors', 'utilities', 'analytics'] },
    { group: 'records', items: ['society', 'residents', 'facilities', 'ev-charging', 'events', 'staff', 'documents', 'activity'] },
    { group: 'account', items: ['emergencies', 'notices', 'notifications', 'settings'] },
  ],
};
