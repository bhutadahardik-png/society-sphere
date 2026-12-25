import { penaltyDue } from './bills';
import { day } from './format';
import { accessFor } from '../routes/permissions';
import type { Database, Role, Row, User } from '../types';

/**
 * Denied visitors on the watchman's home list: they collect up to 10, and the next one
 * starts a fresh list. All of them stay in the visitor history.
 */
export function deniedToShow(visitors: Row[], today: string): Row[] {
  const denied = visitors
    .filter((v) => v.status === 'rejected' && v.date === today)
    .sort((a, b) => (a.answeredAt ?? 0) - (b.answeredAt ?? 0));
  return denied.length ? denied.slice(-(((denied.length - 1) % 10) + 1)) : [];
}

/** True when someone else's complaint is about this user (their role, or their flat). */
export const isAboutUser = (c: Row, user: Pick<User, 'role' | 'flatId'>) =>
  user.role === 'resident'
    ? c.category === 'resident' && c.aboutFlat === user.flatId
    : c.category === user.role && c.raisedBy !== user.role;

/** The secretary gets a copy of every resident's complaint that is addressed to someone else. */
export const isCcSecretary = (c: Row) => c.raisedBy === 'resident' && !!c.to && c.to !== 'secretary';

/** A complaint is private: the flat that sent it, or the sender and the person it is addressed to. */
export const canSeeComplaint = (c: Row, user: Pick<User, 'role' | 'flatId'>) =>
  user.role === 'resident'
    ? c.flatId === user.flatId
    : (c.to ?? 'committee') === user.role || (user.role === 'secretary' && isCcSecretary(c)) || c.raisedBy === user.role || c.forwardedBy === user.role;

const HOUR = 60 * 60 * 1000;
/** Pending work and payment nudges come back after this long; open complaints after longer. */
export const REMIND_EVERY = 4 * HOUR;
export const COMPLAINT_EVERY = 10 * HOUR;

export interface Reminder {
  key: string;
  module: string;
  title?: Row['title'];
  count?: number;
  date?: string;
  /** How often it pops up again. Without it, the item pops up a single time. */
  every?: number;
}

export function reminders(db: Database, user: User, seen: string[]): Reminder[] {
  const role = user.role;
  const notices: Reminder[] = db.notices.map((n) => ({ key: n.id, module: 'notices', title: n.title, date: n.date }));
  const complaints: Reminder[] = db.complaints
    .filter((c) => c.status !== 'closed' && !isAboutUser(c, user) && canSeeComplaint(c, user))
    // The status is part of the key, so a change of status is announced again.
    .map((c) => ({ key: `${c.id}:${c.status}`, module: 'complaints', title: c.title, ...(['open', 'in_progress'].includes(c.status) && { every: COMPLAINT_EVERY }) }));

  const aboutMe: Reminder[] = db.complaints
    .filter((c) => isAboutUser(c, user) && ['open', 'in_progress'].includes(c.status))
    .map((c) => ({
      key: `about:${c.id}`, module: 'complaints', every: COMPLAINT_EVERY,
      title: { en: 'A complaint has been raised about you', hi: 'आपके बारे में एक शिकायत दर्ज हुई है', mr: 'तुमच्याबद्दल एक तक्रार नोंदवली गेली आहे' },
    }));

  const documents: Reminder[] = ['resident', 'treasurer', 'committee'].includes(role)
    ? db.documents.filter((d) => d.status === 'approved' && d.releasedOn).map((d) => ({ key: `doc:${d.id}`, module: 'documents', title: d.title }))
    : [];

  const task = (module: string, count: number): Reminder[] =>
    (count && accessFor(role, module) ? [{ key: `task:${module}:${count}`, module, count, every: REMIND_EVERY }] : []);
  const tasks = {
    secretary: [...task('residents', db.users.filter((u) => u.status === 'pending').length), ...task('finance', db.expenses.filter((e) => e.status === 'pending').length), ...task('bookings', db.bookings.filter((b) => b.status === 'pending' && b.date >= day()).length), ...task('documents', db.documents.filter((d) => d.status === 'pending').length)],
    treasurer: task('maintenance', db.payments.filter((p) => p.status === 'submitted').length),
    resident: task('maintenance', db.bills.filter((b) => b.flatId === user.flatId && ['pending', 'overdue'].includes(b.status)).length),
    watchman: task('visitors', db.visitors.filter((v) => ['waiting', 'approved'].includes(v.status)).length),
    committee: [],
  }[role];

  // A reminder from the treasurer pops up afresh, and stays until the money is settled.
  const nudged = role === 'resident'
    ? db.bills.filter((b) => b.flatId === user.flatId && b.remindedAt && (['pending', 'overdue'].includes(b.status) || penaltyDue(b, db.payments, day())))
    : [];
  const nudge: Reminder[] = nudged.length ? [{
    key: `nudge:${Math.max(...nudged.map((b) => b.remindedAt))}`,
    module: 'maintenance',
    title: { en: 'The treasurer asks you to pay your maintenance dues', hi: 'कोषाध्यक्ष ने आपसे बकाया मेंटेनेंस भरने को कहा है', mr: 'खजिनदारांनी तुम्हाला थकीत देखभाल शुल्क भरण्यास सांगितले आहे' },
    every: REMIND_EVERY,
  }] : [];

  return [...nudge, ...[...aboutMe, ...documents, ...notices, ...complaints].filter((r) => r.every || !seen.includes(r.key)), ...tasks];
}

/** Who is told the moment a complaint is sent. */
export function complaintRecipients(row: Row) {
  return {
    // The person it is addressed to, plus a copy to the secretary for a resident's complaint.
    roles: [...new Set([row.to ?? 'secretary', ...(isCcSecretary(row) ? ['secretary'] : [])])] as Role[],
    aboutRole: ['watchman', 'secretary', 'committee', 'treasurer'].includes(row.category) && row.category !== row.raisedBy ? (row.category as Role) : null,
    aboutFlat: row.category === 'resident' && row.aboutFlat ? String(row.aboutFlat) : null,
  };
}
