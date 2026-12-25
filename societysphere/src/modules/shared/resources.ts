/** Configuration for the table-based modules. Each entry drives ResourceTabs. */
import type { Field } from '../../components/forms/FormBuilder';
import * as api from '../../services/api';
import { day } from '../../utils/format';
import type { Row } from '../../types';
import type { Action, Ctx, Resource } from './Resource';

type T = (key: string) => string;

export function buildResources(t: T, ctx: Ctx): Record<string, Resource[]> {
  const opts = (values: string[], ns = 'v') => values.map((value) => ({ value, label: t(`${ns}.${value}`) }));
  const select = (k: string, values: string[]): Field => ({ k, type: 'select', options: opts(values) });
  const f = (k: string, type: Field['type'] = 'text', optional = false): Field => ({ k, type, optional });

  const manage = (c: Ctx) => c.access === 'M';
  const rowManage = (_: Row, c: Ctx) => c.access === 'M';
  const count = (rows: Row[], status: string) => rows.filter((r) => r.status === status).length;
  const sum = (rows: Row[], k: string) => rows.reduce((a, r) => a + Number(r[k] || 0), 0);
  const total = (rows: Row[]) => ({ label: 's.total', value: rows.length });
  const treasurer = (c: Ctx) => c.user.role === 'treasurer';
  const secretary = (c: Ctx) => c.user.role === 'secretary';

  const remark: Field[] = [f('remark', 'textarea', true)];

  const userActions: Action[] = [
    { id: 'approve', show: (r) => r.status === 'pending', form: remark, run: (r, _, x) => api.reviewUser(r, true, x.remark) },
    { id: 'reject', show: (r) => r.status === 'pending', form: remark, danger: true, run: (r, _, x) => api.reviewUser(r, false, x.remark) },
  ];

  return {
    residents: [
      {
        id: 'requests', coll: 'users', cols: ['name', 'email', 'role', 'flatId', 'status'],
        visible: (c) => c.user.role === 'secretary', scope: (r) => r.status === 'pending', actions: userActions.slice(0, 2),
      },
      {
        id: 'accounts', coll: 'users', cols: ['name', 'email', 'role', 'flatId', 'status'],
        visible: (c) => c.user.role === 'secretary', scope: (r) => r.status !== 'pending' && r.role !== 'secretary',
        actions: [{ id: 'resetPassword', show: () => true, form: [f('newPassword', 'password')], run: (r, _, x) => api.resetPassword(r.id, x.newPassword) }],
      },
    ],
    finance: [{
      id: 'expenses', coll: 'expenses', cols: ['title', 'category', 'amount', 'date', 'status'],
      fields: [f('title'), select('category', ['security', 'electrical', 'cleaning', 'lift', 'water', 'other']), f('amount', 'number'), f('date', 'date')],
      filter: { k: 'category', values: ['security', 'electrical', 'cleaning', 'lift', 'water', 'other'] },
      scope: (r, c) => c.access !== 'V' || r.status === 'approved',
      extraFilter: (c) => (c.access === 'V' ? undefined : { k: 'status', values: ['approved', 'pending', 'rejected'] }),
      add: treasurer, edit: (r, c) => treasurer(c) && r.status === 'pending', defaults: () => ({ status: 'pending' }),
      stats: (rows, c) => [{ label: 's.approvedSpend', value: sum(rows.filter((r) => r.status === 'approved'), 'amount'), money: true }, { label: 's.pending', value: count(rows, 'pending') },
        ...(c.access === 'V' ? [] : [{ label: 's.rejectedSpend', value: sum(rows.filter((r) => r.status === 'rejected'), 'amount'), money: true }])],
      // The treasurer records an expense and the secretary approves it.
      actions: (['approved', 'rejected'] as const).map((status): Action => ({
        id: status === 'approved' ? 'approve' : 'reject', danger: status === 'rejected', form: remark,
        show: (r, c) => r.status === 'pending' && secretary(c), run: (r, _, x) => api.update('expenses', r.id, { status, remark: x.remark }),
      })),
    }, {
      id: 'rejected', coll: 'expenses', cols: ['title', 'category', 'amount', 'date', 'status'],
      filter: { k: 'category', values: ['security', 'electrical', 'cleaning', 'lift', 'water', 'other'] },
      visible: (c) => c.access !== 'V', scope: (r) => r.status === 'rejected',
      stats: (rows) => [{ label: 's.rejectedSpend', value: sum(rows, 'amount'), money: true }, total(rows)],
    }],
    bookings: [{
      id: 'bookings', coll: 'bookings', cols: ['facility', 'date', 'slot', 'occasion', 'flatId', 'status'],
      fields: [select('facility', ['hall', 'clubhouse', 'terrace']), f('date', 'date'), select('slot', ['morning', 'afternoon', 'evening']), select('occasion', ['wedding', 'birthday', 'family', 'meeting', 'festival', 'other']),
        { k: 'occasionOther', type: 'text', showIf: { k: 'occasion', value: 'other' } }],
      filter: { k: 'facility', values: ['hall', 'clubhouse', 'terrace'] },
      scope: (r, c) => c.access !== 'O' || r.flatId === c.user.flatId,
      add: (c) => c.user.role === 'resident',
      // A resident can cancel a booking that has not happened yet.
      del: (r, c) => c.user.role === 'resident' && r.flatId === c.user.flatId && r.date >= day(),
      defaults: (c) => ({ flatId: c.user.flatId, status: 'pending' }),
      actions: (['approve', 'reject'] as const).map((id): Action => ({
        id, danger: id === 'reject', form: remark,
        show: (r, c) => r.status === 'pending' && secretary(c), run: (r, _, x) => api.reviewBooking(r, id === 'approve', x.remark),
      })),
    }],
    parking: [{
      id: 'parking', coll: 'parking', cols: ['parkingSlot', 'flatId', 'vehicleType', 'vehicleNo'],
      fields: [f('parkingSlot'), { k: 'flatId', type: 'select', options: ctx.db.flats.filter((x) => x.status === 'occupied').map((x) => ({ value: x.id, label: x.id })) }, select('vehicleType', ['car', 'bike']), f('vehicleNo')],
      filter: { k: 'vehicleType', values: ['car', 'bike'] },
      scope: (r, c) => c.access !== 'O' || r.flatId === c.user.flatId,
      add: manage, edit: rowManage, del: rowManage,
    }],
    documents: [{
      id: 'documents', coll: 'documents', cols: ['title', 'category', 'writtenBy', 'date', 'status'],
      fields: [f('title'), select('category', ['rules', 'minutes', 'accounts', 'other']), f('body', 'textarea')],
      filter: { k: 'category', values: ['rules', 'minutes', 'accounts', 'other'] },
      // Others see a document only after the secretary approves it.
      scope: (r, c) => r.status === 'approved' || secretary(c) || r.writtenBy === c.user.role,
      add: manage,
      edit: (r, c) => secretary(c) || (r.writtenBy === c.user.role && r.status !== 'approved'),
      del: (r, c) => secretary(c) || (r.writtenBy === c.user.role && r.status !== 'approved'),
      defaults: (c) => ({ date: day(), writtenBy: c.user.role, status: secretary(c) ? 'approved' : 'pending' }),
      actions: (['approve', 'reject'] as const).map((id): Action => ({
        id, danger: id === 'reject', form: remark,
        show: (r, c) => r.status === 'pending' && secretary(c), run: (r, _, x) => api.reviewDocument(r, id === 'approve', x.remark),
      })),
    }],
    notices: [{
      id: 'notices', coll: 'notices', cols: ['title', 'category', 'date'],
      fields: [f('title'), select('category', ['general', 'meeting', 'maintenance', 'payment']), f('date', 'date'), f('body', 'textarea')],
      filter: { k: 'category', values: ['general', 'meeting', 'maintenance', 'payment'] },
      add: manage, edit: rowManage, del: rowManage, defaults: () => ({ date: day() }),
    }],
  };
}
