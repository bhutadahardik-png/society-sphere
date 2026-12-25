/**
 * Offline help assistant: matches a question to a topic and answers from the app's data.
 * It is not an AI model. A backend can later replace `reply` with a real one.
 */
import { canSeeComplaint } from './reminders';
import { accessFor } from '../routes/permissions';
import type { Database, Row, Text, User } from '../types';
import { billTotals } from './bills';

export const TOPICS = ['dues', 'visitors', 'complaints', 'notices', 'expenses', 'contacts', 'howComplaint', 'howPay', 'howGuest'] as const;
export type Topic = (typeof TOPICS)[number] | 'greet' | 'unknown';

const HOW = ['how', 'कैसे', 'कसे', 'कशी', 'कसा', 'kaise', 'kase'];
const WORDS = {
  complaints: ['complain', 'problem', 'issue', 'शिकायत', 'समस्या', 'तक्रार', 'अडचण', 'shikayat', 'takrar'],
  visitors: ['visitor', 'guest', 'gate', 'मेहमान', 'आगंतुक', 'पाहुण', 'गेट', 'प्रवेश', 'mehman', 'pahune'],
  expenses: ['expense', 'spent', 'spend', 'खर्च', 'kharch'],
  dues: ['due', 'bill', 'maintenance', 'pay', 'money', 'बकाया', 'बिल', 'मेंटेनेंस', 'भुगतान', 'थकबाकी', 'शुल्क', 'भरणा', 'भरू', 'पैसे', 'paisa'],
  notices: ['notice', 'announcement', 'meeting', 'news', 'सूचना', 'घोषणा', 'बैठक', 'सभा'],
  contacts: ['contact', 'phone', 'number', 'call', 'secretary', 'treasurer', 'watchman', 'संपर्क', 'फोन', 'फ़ोन', 'नंबर', 'क्रमांक', 'सचिव', 'कोषाध्यक्ष', 'खजिनदार', 'चौकीदार', 'वॉचमन'],
};

export function detectTopic(question: string): Topic {
  const q = question.toLowerCase();
  const has = (list: string[]) => list.some((w) => q.includes(w));
  if (has(HOW)) {
    if (has(WORDS.complaints)) return 'howComplaint';
    if (has(WORDS.visitors)) return 'howGuest';
    if (has(WORDS.dues)) return 'howPay';
  }
  const found = (Object.keys(WORDS) as (keyof typeof WORDS)[]).find((k) => has(WORDS[k]));
  if (found) return found;
  return q.split(/\s+/).some((w) => ['hi', 'hello', 'hey', 'नमस्ते', 'नमस्कार'].includes(w.replace(/[!,.?]/g, ''))) ? 'greet' : 'unknown';
}

export interface Tools {
  t: (key: string, values?: Record<string, unknown>) => string;
  money: (n: number) => string;
  v: (code?: string) => string;
  tx: (text?: Text) => string;
  date: (value: string) => string;
}

/** Only tells a role what that role is allowed to see. */
export function reply(topic: Topic, user: User, db: Database, { t, money, v, tx, date }: Tools): { text: string; module?: string } {
  const say = (key: string, values?: Record<string, unknown>) => t(`assistant.${key}`, values);
  const resident = user.role === 'resident';
  const mine = (rows: Row[]) => (resident ? rows.filter((r) => r.flatId === user.flatId) : rows);
  const need = (module: string, make: () => string) => (accessFor(user.role, module) ? { text: make(), module } : { text: say('noAccess') });

  switch (topic) {
    case 'dues':
      return need('maintenance', () => {
        const bills = mine(db.bills);
        const open = bills.filter((b) => b.status === 'pending' || b.status === 'overdue').length;
        if (resident) return open ? say('duesOwn', { amount: money(billTotals(bills).due), count: open }) : say('duesNone');
        return say('duesAll', { amount: money(billTotals(bills).due), verify: db.payments.filter((p) => p.status === 'submitted').length });
      });
    case 'visitors':
      return need('visitors', () => {
        const rows = mine(db.visitors);
        return say('visitors', { waiting: rows.filter((r) => r.status === 'waiting').length, inside: rows.filter((r) => r.status === 'inside').length });
      });
    case 'complaints':
      return need('complaints', () => {
        const open = db.complaints.filter((c) => !['resolved', 'closed'].includes(c.status) && canSeeComplaint(c, user));
        return open.length ? say('complaints', { count: open.length, list: open.slice(0, 3).map((c) => `${tx(c.title)} – ${v(c.status)}`).join('; ') }) : say('complaintsNone');
      });
    case 'notices':
      return need('notices', () => (db.notices.length ? db.notices.slice(0, 2).map((n) => `${tx(n.title)} (${date(n.date)}): ${tx(n.body)}`).join(' ') : say('noticesNone')));
    case 'expenses':
      return need('finance', () => say('expenses', { amount: money(db.expenses.filter((e) => e.status === 'approved').reduce((a, e) => a + e.amount, 0)) }));
    case 'contacts':
      return {
        text: say('contacts', {
          list: db.users.filter((u) => u.status === 'active' && ['secretary', 'treasurer', 'watchman'].includes(u.role)).map((u) => `${v(u.role)}: ${u.name}, ${u.phone}`).join('; '),
        }),
      };
    case 'howComplaint':
      return need('complaints', () => say('howComplaint'));
    case 'howPay':
      return need('maintenance', () => say('howPay'));
    case 'howGuest':
      return need('visitors', () => say(user.role === 'watchman' ? 'howGuestWatchman' : 'howGuest'));
    case 'greet':
      return { text: say('greet', { name: user.name.split(' ')[0] }) };
    default:
      return { text: say('unknown') };
  }
}
