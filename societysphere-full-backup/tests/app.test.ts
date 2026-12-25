import { beforeEach, describe, expect, it } from 'vitest';
import en from '../src/i18n/locales/en/translation.json';
import hi from '../src/i18n/locales/hi/translation.json';
import mr from '../src/i18n/locales/mr/translation.json';
import { createSeed } from '../src/mock-data/seed';
import { navigation } from '../src/routes/navigation';
import { accessFor, matrix, roles } from '../src/routes/permissions';
import * as api from '../src/services/api';
import { getDb, resetDb } from '../src/services/store';
import { billTotals } from '../src/utils/bills';
import { flatState } from '../src/utils/flats';
import { registerSchema } from '../src/utils/validation';

const flatten = (o: object, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? flatten(v, `${prefix}${k}.`) : [`${prefix}${k}`]));

describe('translations', () => {
  it('has the same keys in all three languages', () => {
    expect(flatten(hi)).toEqual(flatten(en));
    expect(flatten(mr)).toEqual(flatten(en));
  });
  it('has every key that the source code asks for', () => {
    const files = import.meta.glob('../src/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    const keys = new Set(flatten(en));
    const used = Object.values(files).flatMap((code) => [...code.matchAll(/(?:\bt\(|errors\.|label: )['"`]?((?:[a-z]+)\.[A-Za-z0-9_-]+)['"`]/g)].map((m) => m[1]));
    expect(used.filter((k) => /^(common|auth|f|v|nav|s|a|bill|visitor|flat|parking|poll|chart|report|settings|notify|dash|error|facility|complaint|onboard)\./.test(k) && !keys.has(k))).toEqual([]);
    for (const m of Object.keys(matrix)) expect(keys.has(`nav.${m}`), m).toBe(true);
  });
});

describe('permissions', () => {
  it('only shows sidebar items the role may open', () => {
    for (const role of roles) {
      for (const item of navigation[role].flatMap((s) => s.items)) expect(accessFor(role, item), `${role}:${item}`).toBeDefined();
    }
  });
  it('keeps residents out of admin-only modules', () => {
    expect(accessFor('resident', 'vendors')).toBeUndefined();
    expect(accessFor('security', 'finance')).toBeUndefined();
  });
});

describe('workflows', () => {
  beforeEach(() => resetDb());

  it('moves a bill from pending to paid through demo payment and verification', async () => {
    const bill = getDb().bills.find((b) => b.status === 'pending')!;
    await api.submitPayment(bill, 'upi', 'T1');
    expect(getDb().bills.find((b) => b.id === bill.id)!.status).toBe('submitted');
    await expect(api.submitPayment(bill, 'upi', 'T2')).rejects.toThrow('alreadySubmitted');
    const payment = getDb().payments.find((p) => p.reference === 'T1')!;
    await api.reviewPayment(payment, true);
    expect(getDb().bills.find((b) => b.id === bill.id)!.status).toBe('paid');
  });

  it('does not create duplicate bills', async () => {
    expect(await api.generateBills()).toBe(0);
  });

  it('detects a facility booking clash', () => {
    const booking = getDb().bookings.find((b) => b.status === 'approved')!;
    expect(api.hasBookingClash(booking.facility, booking.date, booking.slot)).toBe(true);
    expect(api.hasBookingClash(booking.facility, booking.date, 'night')).toBe(false);
  });

  it('marks the flat occupied and adds the resident on move-in approval', async () => {
    const move = getDb().moves.find((m) => m.direction === 'move_in')!;
    await api.reviewMove(move, true);
    expect(getDb().flats.find((f) => f.id === move.flatId)!.status).toBe('occupied');
    expect(getDb().residents.some((r) => r.name === move.name)).toBe(true);
  });

  it('calculates totals and flat colours', () => {
    const bills = [{ id: '1', flatId: 'A-101', status: 'paid', amount: 100 }, { id: '2', flatId: 'A-101', status: 'overdue', amount: 50 }];
    expect(billTotals(bills)).toEqual({ paid: 100, due: 50, overdue: 1 });
    expect(flatState({ id: 'A-101', status: 'occupied' }, bills)).toBe('duesPending');
    expect(flatState({ id: 'A-101', status: 'occupied', attention: true }, bills)).toBe('attention');
  });

  it('creates 96 flats', () => expect(createSeed().flats).toHaveLength(96));
});

describe('registration form', () => {
  const good = { name: 'Test User', email: 'test@example.com', phone: '9876543210', password: 'Secret123', confirm: 'Secret123', role: 'resident', society: 'gvr2026', wing: 'A', flat: '302', residentType: 'owner', terms: true };
  it('accepts valid data', () => expect(registerSchema.safeParse(good).success).toBe(true));
  it('rejects a wrong flat and a mismatched password', () => {
    const result = registerSchema.safeParse({ ...good, flat: '999', confirm: 'x' });
    expect(result.error?.issues.map((i) => i.message)).toEqual(expect.arrayContaining(['errors.flat', 'errors.mismatch']));
  });
});
