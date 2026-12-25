/** Configuration for the table-based modules. Each entry drives ResourceTabs. */
import type { Field } from '../../components/forms/FormBuilder';
import * as api from '../../services/api';
import { DEMO_PASSWORD } from '../../mock-data/seed';
import { clock, day, month } from '../../utils/format';
import type { Row } from '../../types';
import type { Action, Ctx, Resource } from './Resource';

type T = (key: string) => string;

export function buildResources(t: T, ctx: Ctx): Record<string, Resource[]> {
  const opts = (values: string[], ns = 'v') => values.map((value) => ({ value, label: t(`${ns}.${value}`) }));
  const select = (k: string, values: string[]): Field => ({ k, type: 'select', options: opts(values) });
  const flat: Field = { k: 'flatId', type: 'select', options: ctx.db.flats.map((f) => ({ value: f.id, label: f.id })) };
  const vendor: Field = { k: 'vendor', type: 'select', options: ctx.db.vendors.map((v) => ({ value: v.name, label: v.name })) };
  const worker: Field = { k: 'assignedTo', type: 'select', options: ctx.db.staff.filter((s) => s.status === 'active').map((s) => ({ value: s.name, label: s.name })) };
  const f = (k: string, type: Field['type'] = 'text', optional = false): Field => ({ k, type, optional });

  const manage = (c: Ctx) => c.access === 'M';
  const rowManage = (_: Row, c: Ctx) => c.access === 'M';
  const owner = (c: Ctx) => c.user.role === 'resident';
  const ownFlat = (r: Row, c: Ctx) => c.user.role !== 'resident' || r.flatId === c.user.flatId;
  const ownWork = (r: Row, c: Ctx) => c.user.role !== 'staff' || (r.assignedTo ?? r.staffName ?? r.name) === c.user.name;
  const count = (rows: Row[], status: string) => rows.filter((r) => r.status === status).length;
  const sum = (rows: Row[], k: string) => rows.reduce((a, r) => a + Number(r[k] || 0), 0);
  const total = (rows: Row[]) => ({ label: 's.total', value: rows.length });

  const setStatus = (coll: Resource['coll'], id: string, status: string, show: Action['show'], danger = false): Action =>
    ({ id, show, danger, confirm: true, run: (r) => api.update(coll, r.id, { status }) });
  const approval = (coll: Resource['coll'], who: (c: Ctx) => boolean): Action[] => [
    setStatus(coll, 'approve', 'approved', (r, c) => r.status === 'pending' && who(c)),
    setStatus(coll, 'reject', 'rejected', (r, c) => r.status === 'pending' && who(c), true),
  ];

  const userActions: Action[] = [
    { id: 'approve', show: (r) => r.status === 'pending', confirm: true, run: (r) => api.reviewUser(r, true) },
    { id: 'reject', show: (r) => r.status === 'pending', confirm: true, danger: true, run: (r) => api.reviewUser(r, false) },
    setStatus('users', 'deactivate', 'inactive', (r, c) => r.status === 'active' && r.id !== c.user.id, true),
    setStatus('users', 'activate', 'active', (r) => r.status === 'inactive'),
  ];

  return {
    societies: [{
      id: 'societies', coll: 'societies', cols: ['name', 'city', 'flats', 'adminName', 'registered', 'status'],
      fields: [f('name'), f('city'), f('flats', 'number'), f('adminName')],
      filter: { k: 'status', values: ['active', 'inactive', 'pending'] },
      add: manage, edit: rowManage, defaults: () => ({ status: 'pending', registered: day() }),
      stats: (rows) => [total(rows), { label: 's.active', value: count(rows, 'active') }, { label: 's.inactive', value: count(rows, 'inactive') }, { label: 's.pending', value: count(rows, 'pending') }],
      actions: [
        setStatus('societies', 'approve', 'active', (r) => r.status === 'pending'),
        setStatus('societies', 'reject', 'rejected', (r) => r.status === 'pending', true),
        setStatus('societies', 'deactivate', 'inactive', (r) => r.status === 'active', true),
        setStatus('societies', 'activate', 'active', (r) => r.status === 'inactive'),
      ],
    }],
    users: [{
      id: 'users', coll: 'users', cols: ['name', 'email', 'role', 'status'],
      fields: [f('name'), f('email', 'email'), f('phone', 'tel'), select('role', ['superAdmin', 'admin', 'resident', 'security', 'staff', 'accountant'])],
      filter: { k: 'role', values: ['superAdmin', 'admin', 'resident', 'security', 'staff', 'accountant'] },
      add: manage, edit: rowManage, defaults: () => ({ status: 'active', password: DEMO_PASSWORD }),
      stats: (rows) => [total(rows), { label: 's.active', value: count(rows, 'active') }, { label: 's.pending', value: count(rows, 'pending') }],
      actions: userActions,
    }],
    residents: [
      {
        id: 'residents', coll: 'residents', cols: ['name', 'flatId', 'residentType', 'phone', 'moveInDate'],
        fields: [f('name'), flat, select('residentType', ['owner', 'tenant']), f('phone', 'tel'), f('email', 'email', true), f('moveInDate', 'date')],
        filter: { k: 'residentType', values: ['owner', 'tenant'] },
        scope: ownFlat, add: manage, edit: rowManage, del: rowManage,
        stats: (rows) => [total(rows), { label: 's.owners', value: rows.filter((r) => r.residentType === 'owner').length }, { label: 's.tenants', value: rows.filter((r) => r.residentType === 'tenant').length }],
      },
      {
        id: 'family', coll: 'family', cols: ['name', 'flatId', 'relation', 'phone'],
        fields: [f('name'), ...(owner(ctx) ? [] : [flat]), select('relation', ['spouse', 'child', 'parent', 'sibling', 'other']), f('phone', 'tel', true)],
        visible: (c) => c.user.role !== 'security', scope: ownFlat,
        add: (c) => manage(c) || owner(c), edit: (_, c) => manage(c) || owner(c), del: (_, c) => manage(c) || owner(c),
        defaults: (c) => ({ flatId: c.user.flatId ?? '' }),
      },
      {
        id: 'requests', coll: 'users', cols: ['name', 'email', 'role', 'flatId', 'status'],
        visible: (c) => c.user.role === 'admin', scope: (r) => r.status === 'pending', actions: userActions.slice(0, 2),
      },
    ],
    finance: [
      {
        id: 'expenses', coll: 'expenses', cols: ['title', 'category', 'amount', 'date', 'status'],
        fields: [f('title'), select('category', ['security', 'electrical', 'cleaning', 'lift', 'water', 'other']), f('amount', 'number'), f('date', 'date')],
        filter: { k: 'category', values: ['security', 'electrical', 'cleaning', 'lift', 'water', 'other'] },
        scope: (r, c) => c.access !== 'V' || r.status === 'approved',
        add: manage, edit: (r, c) => manage(c) && r.status === 'pending', defaults: () => ({ status: 'pending' }),
        stats: (rows) => [{ label: 's.approvedSpend', value: sum(rows.filter((r) => r.status === 'approved'), 'amount'), money: true }, { label: 's.pending', value: count(rows, 'pending') }],
        actions: approval('expenses', (c) => c.user.role === 'admin'),
      },
      {
        id: 'invoices', coll: 'invoices', cols: ['vendor', 'amount', 'date', 'status'],
        fields: [vendor, f('amount', 'number'), f('date', 'date')],
        filter: { k: 'status', values: ['pending', 'approved', 'paid', 'rejected'] },
        visible: manage, add: manage, defaults: () => ({ status: 'pending' }),
        actions: [...approval('invoices', (c) => c.user.role === 'admin'), setStatus('invoices', 'markPaid', 'paid', (r, c) => r.status === 'approved' && c.user.role === 'accountant')],
      },
      {
        id: 'budgets', coll: 'budgets', cols: ['category', 'allocated', 'spent', 'remaining'],
        fields: [select('category', ['security', 'electrical', 'cleaning', 'lift', 'water', 'other']), f('allocated', 'number')],
        add: manage, edit: rowManage,
        derive: (r, c) => {
          const spent = sum(c.db.expenses.filter((e) => e.category === r.category && e.status === 'approved'), 'amount');
          return { ...r, spent, remaining: r.allocated - spent };
        },
        stats: (rows) => [{ label: 's.allocated', value: sum(rows, 'allocated'), money: true }, { label: 's.spent', value: sum(rows, 'spent'), money: true }],
      },
    ],
    staff: [
      {
        id: 'directory', coll: 'staff', cols: ['name', 'job', 'phone', 'shift', 'salary', 'status'],
        fields: [f('name'), select('job', ['maintenance', 'security', 'housekeeping', 'gardener']), f('phone', 'tel'), select('shift', ['morning', 'evening', 'night']), f('salary', 'number'), select('status', ['active', 'inactive'])],
        visible: (c) => c.access !== 'O', add: manage, edit: rowManage, del: rowManage,
        stats: (rows) => [total(rows), { label: 's.active', value: count(rows, 'active') }],
      },
      {
        id: 'tasks', coll: 'tasks', cols: ['title', 'assignedTo', 'date', 'time', 'priority', 'status'],
        fields: [f('title'), worker, f('date', 'date'), f('time'), select('priority', ['low', 'medium', 'high'])],
        filter: { k: 'status', values: ['pending', 'in_progress', 'completed'] },
        scope: ownWork, add: manage, edit: (r, c) => manage(c) && r.status !== 'completed', defaults: () => ({ status: 'pending', date: day() }),
        stats: (rows) => [{ label: 's.pending', value: rows.length - count(rows, 'completed') }, { label: 's.highPriority', value: rows.filter((r) => r.priority === 'high' && r.status !== 'completed').length }, { label: 's.completed', value: count(rows, 'completed') }],
        actions: [
          { id: 'start', show: (r, c) => c.access === 'O' && r.status === 'pending', run: (r) => api.update('tasks', r.id, { status: 'in_progress' }) },
          { id: 'complete', show: (r, c) => c.access === 'O' && r.status === 'in_progress', form: [f('workNote', 'textarea'), f('materials', 'text', true), f('beforePhoto', 'photo', true), f('afterPhoto', 'photo', true)], run: (r, _, v) => api.update('tasks', r.id, { ...v, status: 'completed' }) },
        ],
      },
      {
        id: 'attendance', coll: 'attendance', cols: ['staffName', 'date', 'checkIn', 'checkOut', 'status'],
        scope: ownWork, filter: { k: 'status', values: ['present', 'absent', 'leave'] },
        actions: [{ id: 'checkOut', show: (r, c) => c.access === 'O' && r.date === day() && !r.checkOut, run: (r) => api.update('attendance', r.id, { checkOut: clock() }) }],
      },
      {
        id: 'leaves', coll: 'leaves', cols: ['staffName', 'from', 'to', 'reason', 'status'],
        fields: [f('from', 'date'), f('to', 'date'), f('reason', 'textarea')],
        scope: ownWork, add: (c) => c.access === 'O', defaults: (c) => ({ staffName: c.user.name, status: 'pending' }),
        actions: approval('leaves', manage),
      },
    ],
    vendors: [{
      id: 'vendors', coll: 'vendors', cols: ['name', 'service', 'phone', 'rating', 'status'],
      fields: [f('name'), select('service', ['water', 'lift', 'cleaning', 'electrical', 'other']), f('phone', 'tel'), f('rating', 'number'), select('status', ['active', 'inactive'])],
      filter: { k: 'service', values: ['water', 'lift', 'cleaning', 'electrical', 'other'] },
      add: manage, edit: rowManage, del: rowManage,
      stats: (rows) => [total(rows), { label: 's.active', value: count(rows, 'active') }],
    }],
    notices: [{
      id: 'notices', coll: 'notices', cols: ['title', 'category', 'date'],
      fields: [f('title'), select('category', ['general', 'meeting', 'maintenance', 'payment']), f('body', 'textarea')],
      filter: { k: 'category', values: ['general', 'meeting', 'maintenance', 'payment'] },
      add: manage, edit: rowManage, del: rowManage, defaults: () => ({ date: day() }),
    }],
    documents: [{
      id: 'documents', coll: 'documents', cols: ['title', 'category', 'date', 'access'],
      fields: [f('title'), select('category', ['legal', 'finance', 'minutes', 'other']), select('access', ['all', 'committee']), f('note', 'textarea')],
      filter: { k: 'category', values: ['legal', 'finance', 'minutes', 'other'] },
      scope: (r, c) => c.access === 'M' || r.access === 'all',
      add: manage, edit: rowManage, del: rowManage, defaults: () => ({ date: day() }),
    }],
    emergencies: [
      {
        id: 'alerts', coll: 'alerts', cols: ['title', 'severity', 'date', 'status'],
        fields: [f('title'), select('severity', ['low', 'medium', 'high']), f('message', 'textarea')],
        add: manage, edit: rowManage, defaults: () => ({ status: 'active', date: day() }),
        actions: [setStatus('alerts', 'resolve', 'resolved', (r, c) => r.status === 'active' && manage(c))],
      },
      {
        id: 'contacts', coll: 'contacts', cols: ['name', 'kind', 'phone'],
        fields: [f('name'), select('kind', ['police', 'fire', 'medical', 'security', 'other']), f('phone')],
        add: manage, edit: rowManage, del: rowManage,
      },
    ],
    'domestic-help': [
      {
        id: 'helpers', coll: 'helpers', cols: ['name', 'job', 'phone', 'flats', 'verification'],
        fields: [f('name'), select('job', ['maid', 'cook', 'driver']), f('phone', 'tel'), ...(owner(ctx) ? [] : [f('flats')])],
        filter: { k: 'job', values: ['maid', 'cook', 'driver'] },
        scope: (r, c) => c.user.role !== 'resident' || String(r.flats).split(', ').includes(c.user.flatId ?? ''),
        add: () => true, edit: rowManage, defaults: (c) => ({ flats: c.user.flatId ?? '', verification: 'pending' }),
        stats: (rows) => [total(rows), { label: 's.verified', value: rows.filter((r) => r.verification === 'verified').length }],
        actions: [
          { id: 'verify', show: (r, c) => c.user.role === 'admin' && r.verification === 'pending', confirm: true, run: (r) => api.update('helpers', r.id, { verification: 'verified' }) },
          ...(['entry', 'exit'] as const).map((direction): Action => ({
            id: direction,
            show: (r, c) => c.user.role === 'security' && r.verification === 'verified' && (c.db.helpLogs.find((l) => l.name === r.name)?.direction === 'entry') === (direction === 'exit'),
            run: (r) => api.create('helpLogs', { name: r.name, direction, date: day(), time: clock() }),
          })),
        ],
      },
      {
        id: 'helpLogs', coll: 'helpLogs', cols: ['name', 'direction', 'date', 'time'],
        scope: (r, c) => c.user.role !== 'resident' || c.db.helpers.some((h) => h.name === r.name && String(h.flats).split(', ').includes(c.user.flatId ?? '')),
      },
    ],
    utilities: [
      {
        id: 'utilities', coll: 'utilities', cols: ['kind', 'month', 'units', 'cost'],
        fields: [select('kind', ['water', 'electricity']), { k: 'month', type: 'select', options: [0, -1, -2].map((o) => ({ value: month(o), label: month(o) })) }, f('units', 'number'), f('cost', 'number')],
        filter: { k: 'kind', values: ['water', 'electricity'] }, add: manage, edit: rowManage,
        stats: (rows) => (['water', 'electricity'] as const).map((k) => ({ label: `s.${k}Month`, value: sum(rows.filter((r) => r.kind === k && r.month === month()), 'cost'), money: true })),
      },
      {
        id: 'tankers', coll: 'tankers', cols: ['vendor', 'date', 'litres', 'cost', 'status'],
        fields: [vendor, f('date', 'date'), f('litres', 'number'), f('cost', 'number')],
        add: manage, edit: rowManage, defaults: () => ({ status: 'scheduled' }),
        actions: [setStatus('tankers', 'markReceived', 'received', (r, c) => r.status === 'scheduled' && manage(c))],
      },
    ],
    move: [{
      id: 'moves', coll: 'moves', cols: ['name', 'flatId', 'direction', 'date', 'idProof', 'agreement', 'noc', 'status'],
      fields: [f('name'), ...(owner(ctx) ? [] : [flat]), select('direction', ['move_in', 'move_out']), select('residentType', ['owner', 'tenant']), f('date', 'date'), select('idProof', ['yes', 'no']), select('agreement', ['yes', 'no']), select('noc', ['yes', 'no'])],
      filter: { k: 'status', values: ['pending', 'approved', 'rejected'] },
      scope: ownFlat, add: (c) => manage(c) || owner(c), edit: (r, c) => r.status === 'pending' && (manage(c) || owner(c)),
      defaults: (c) => ({ status: 'pending', flatId: c.user.flatId ?? '' }),
      actions: [
        { id: 'approve', show: (r, c) => manage(c) && r.status === 'pending', confirm: true, run: (r) => {
          if ([r.idProof, r.agreement, r.noc].includes('no')) throw new Error('checklist');
          return api.reviewMove(r, true);
        } },
        { id: 'reject', show: (r, c) => manage(c) && r.status === 'pending', confirm: true, danger: true, run: (r) => api.reviewMove(r, false) },
      ],
    }],
    events: [{
      id: 'events', coll: 'events', cols: ['title', 'category', 'date', 'venue', 'budget', 'participants'],
      fields: [f('title'), select('category', ['festival', 'meeting', 'community']), f('date', 'date'), f('venue'), f('budget', 'number'), f('description', 'textarea')],
      filter: { k: 'category', values: ['festival', 'meeting', 'community'] },
      add: manage, edit: rowManage, del: rowManage, defaults: () => ({ registrations: [] }),
      derive: (r) => ({ ...r, participants: (r.registrations ?? []).length }),
      actions: [
        { id: 'register', show: (r, c) => owner(c) && r.date >= day() && !r.registrations?.includes(c.user.id), run: (r, c) => api.update('events', r.id, { registrations: [...(r.registrations ?? []), c.user.id] }) },
        { id: 'unregister', show: (r, c) => owner(c) && r.date >= day() && r.registrations?.includes(c.user.id), confirm: true, run: (r, c) => api.update('events', r.id, { registrations: r.registrations.filter((x: string) => x !== c.user.id) }) },
        { id: 'announce', show: (_, c) => manage(c), confirm: true, run: (r) => api.create('notices', { title: r.title, body: r.description, category: 'general', date: day() }) },
      ],
    }],
    'ev-charging': [
      {
        id: 'chargers', coll: 'chargers', cols: ['id', 'power', 'rate', 'status'],
        fields: [f('power', 'number'), f('rate', 'number'), select('status', ['available', 'in_use', 'maintenance'])],
        add: manage, edit: rowManage,
        stats: (rows) => [total(rows), { label: 's.available', value: count(rows, 'available') }],
        actions: [{
          id: 'reserve', show: (r, c) => owner(c) && r.status !== 'maintenance',
          form: [f('date', 'date'), select('slot', ['morning', 'afternoon', 'evening'])],
          run: (r, c, v) => {
            if (v.date < day()) throw new Error('pastDate');
            if (c.db.charging.some((s) => s.chargerId === r.id && s.date === v.date && s.slot === v.slot && s.status === 'reserved')) throw new Error('slotTaken');
            return api.create('charging', { ...v, chargerId: r.id, flatId: c.user.flatId, units: 0, amount: 0, status: 'reserved' });
          },
        }],
      },
      {
        id: 'sessions', coll: 'charging', cols: ['chargerId', 'flatId', 'date', 'slot', 'units', 'amount', 'status'],
        scope: ownFlat,
        stats: (rows) => [{ label: 's.charges', value: sum(rows, 'amount'), money: true }],
        actions: [
          { id: 'complete', show: (r, c) => manage(c) && r.status === 'reserved', form: [f('units', 'number')], run: (r, c, v) => api.update('charging', r.id, { units: v.units, amount: v.units * (c.db.chargers.find((x) => x.id === r.chargerId)?.rate ?? 0), status: 'completed' }) },
          { id: 'cancel', show: (r, c) => r.status === 'reserved' && (manage(c) || owner(c)), confirm: true, danger: true, run: (r) => api.update('charging', r.id, { status: 'cancelled' }) },
        ],
      },
    ],
    activity: [{ id: 'activity', coll: 'activity', cols: ['actor', 'role', 'verb', 'module', 'target', 'date', 'time'] }],
  };
}
