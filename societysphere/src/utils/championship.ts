import type { Row } from '../types';

export const SEASON_START = '2026-12-24';
export const SEASON_END = '2027-06-24';

/**
 * Only complaints about a flat count against it, so reporting a broken lift never lowers a rank.
 * Flats with the same count share a rank.
 */
export function rankFlats(flats: Row[], complaints: Row[]): Row[] {
  const counts = new Map<string, number>();
  for (const c of complaints) {
    if (c.category === 'resident' && c.aboutFlat && c.date >= SEASON_START && c.date <= SEASON_END) counts.set(c.aboutFlat, (counts.get(c.aboutFlat) ?? 0) + 1);
  }
  const rows = flats
    .filter((f) => f.status === 'occupied')
    .map((f) => ({ id: f.id, flatId: f.id, ownerName: f.ownerName, complaintCount: counts.get(f.id) ?? 0 }))
    .sort((a, b) => a.complaintCount - b.complaintCount || a.flatId.localeCompare(b.flatId, 'en', { numeric: true }));
  const scores = [...new Set(rows.map((r) => r.complaintCount))];
  return rows.map((r) => ({ ...r, rank: scores.indexOf(r.complaintCount) + 1 }));
}
