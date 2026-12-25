import type { Role } from '../types';

/** Sidebar items per role. Every entry must also be allowed in permissions.ts. */
export const navigation: Record<Role, string[]> = {
  secretary: ['residents', 'society', 'complaints', 'notices', 'finance', 'maintenance', 'visitors', 'bookings', 'polls', 'parking', 'documents', 'championship', 'emergency', 'settings'],
  treasurer: ['maintenance', 'finance', 'complaints', 'residents', 'notices', 'polls', 'documents', 'parking', 'championship', 'emergency', 'settings'],
  committee: ['complaints', 'notices', 'visitors', 'maintenance', 'finance', 'residents', 'society', 'bookings', 'polls', 'parking', 'documents', 'championship', 'emergency', 'settings'],
  watchman: ['visitors', 'complaints', 'residents', 'parking', 'polls', 'championship', 'emergency', 'settings'],
  resident: ['visitors', 'maintenance', 'complaints', 'notices', 'finance', 'residents', 'bookings', 'polls', 'documents', 'championship', 'emergency', 'settings'],
};
