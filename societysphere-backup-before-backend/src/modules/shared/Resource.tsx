import { ExpenseChart } from './ExpenseChart';
import { Download, Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, StatCard, Tabs } from '../../components/common/ui';
import { FormBuilder, type Field } from '../../components/forms/FormBuilder';
import { ConfirmDialog, Modal } from '../../components/modals/Modal';
import { DataTable } from '../../components/tables/DataTable';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLang } from '../../hooks/useLang';
import { accessFor, roleSlug, type Access } from '../../routes/permissions';
import * as api from '../../services/api';
import { useDb } from '../../services/store';
import type { Collection, Database, Row, User } from '../../types';
import { downloadCsv } from '../../utils/format';
import { useColumns } from './cells';

export interface Ctx { user: User; access: Access; db: Database }

export interface Action {
  id: string;
  show: (row: Row, ctx: Ctx) => boolean;
  run: (row: Row, ctx: Ctx, values: Record<string, any>) => unknown;
  form?: Field[];
  confirm?: boolean;
  danger?: boolean;
}

export interface Resource {
  id: string;
  coll: Collection;
  cols: string[];
  fields?: Field[];
  filter?: { k: string; values: string[] };
  extraFilter?: (ctx: Ctx) => { k: string; values: string[] } | undefined;
  visible?: (ctx: Ctx) => boolean;
  scope?: (row: Row, ctx: Ctx) => boolean;
  add?: (ctx: Ctx) => boolean;
  edit?: (row: Row, ctx: Ctx) => boolean;
  del?: (row: Row, ctx: Ctx) => boolean;
  defaults?: (ctx: Ctx) => Record<string, unknown>;
  derive?: (row: Row, ctx: Ctx) => Row;
  stats?: (rows: Row[], ctx: Ctx) => { label: string; value: number; money?: boolean }[];
  actions?: Action[];
}

export function useCtx(module: string): Ctx {
  const user = useAuth().user!;
  return { user, access: accessFor(user.role, module)!, db: useDb() };
}

/** Runs a service call and shows the success or error message. */
export function useRun() {
  const toast = useToast();
  const { t } = useLang();
  return async (work: () => unknown, message = 'common.saved') => {
    try {
      await work();
      toast(t(message));
      return true;
    } catch (error) {
      toast(t(`errors.${(error as Error).message}`, { defaultValue: t('errors.generic') }), 'error');
      return false;
    }
  };
}

function ResourceView({ module, res }: { module: string; res: Resource }) {
  const ctx = useCtx(module);
  const { t } = useLang();
  const run = useRun();
  const navigate = useNavigate();
  const { id } = useParams();
  const { columns, format } = useColumns();
  const [form, setForm] = useState<{ row?: Row } | null>(null);
  const [view, setView] = useState<string | null>(null);
  const [pending, setPending] = useState<{ action: Action | 'delete'; row: Row } | null>(null);
  const [busy, setBusy] = useState(false);

  const rows = ctx.db[res.coll].filter((r) => !res.scope || res.scope(r, ctx)).map((r) => (res.derive ? res.derive(r, ctx) : r))
    // Records waiting for approval come first, so the secretary sees them.
    .sort((a, b) => (['expenses', 'bookings', 'documents'].includes(res.id) ? Number(b.status === 'pending') - Number(a.status === 'pending') : 0));
  const cols = columns(res.cols);
  const viewing = rows.find((r) => r.id === (view ?? id));
  const canAdd = !!res.fields && !!res.add?.(ctx);
  const closeView = () => { setView(null); if (id) navigate(`/${roleSlug[ctx.user.role]}/${module}`); };

  const perform = async (action: Action, row: Row, values: Record<string, any> = {}) => {
    setBusy(true);
    const ok = await run(() => action.run(row, ctx, values), `done.${action.id}`);
    setBusy(false);
    if (ok) setPending(null);
  };

  const extra = res.extraFilter?.(ctx);
  const addButton = canAdd && (
    <Button onClick={() => setForm({})}><Plus className="size-4" />{t(`add.${res.id}`)}</Button>
  );

  return (
    <>
      {res.stats && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {res.stats(rows, ctx).map((s, i) => <StatCard key={s.label} index={i} label={t(s.label)} value={s.value} money={s.money} />)}
        </div>
      )}
      {res.id === 'expenses' && <ExpenseChart rows={rows} />}
      {addButton && <div className="mb-3 flex justify-end">{addButton}</div>}
      <DataTable
        rows={rows}
        columns={cols}
        emptyAction={addButton || undefined}
        filter={res.filter && { k: res.filter.k, options: res.filter.values.map((value) => ({ value, label: format(res.filter!.k, value) })) }}
        extraFilter={extra && { k: extra.k, options: extra.values.map((value) => ({ value, label: format(extra.k, value) })) }}
        toolbar={
          <Button small variant="secondary" disabled={!rows.length} onClick={() => downloadCsv(`${module}-${res.id}`, [cols.map((c) => t(`f.${c.k}`)), ...rows.map((r) => cols.map((c) => c.text(r)))])}>
            <Download className="size-4" />CSV
          </Button>
        }
        actions={(row) => (
          <>
            {res.actions?.filter((a) => a.show(row, ctx)).map((a) => (
              <Button key={a.id} small variant={a.danger ? 'danger' : 'secondary'}
                onClick={() => (a.confirm || a.form ? setPending({ action: a, row }) : perform(a, row))}>
                {t(`a.${a.id}`)}
              </Button>
            ))}
            <Button small variant="ghost" onClick={() => setView(row.id)} aria-label={t('common.view')} title={t('common.view')}><Eye className="size-4" /></Button>
            {res.fields && res.edit?.(row, ctx) && <Button small variant="ghost" onClick={() => setForm({ row })} aria-label={t('common.edit')} title={t('common.edit')}><Pencil className="size-4" /></Button>}
            {res.del?.(row, ctx) && <Button small variant="ghost" onClick={() => setPending({ action: 'delete', row })} aria-label={t('common.delete')} title={t('common.delete')}><Trash2 className="size-4 text-danger" /></Button>}
          </>
        )}
      />

      {form && res.fields && (
        <Modal wide title={t(form.row ? 'common.editRecord' : `add.${res.id}`)} onClose={() => setForm(null)}>
          <FormBuilder fields={res.fields} initial={form.row ?? res.defaults?.(ctx)} onCancel={() => setForm(null)}
            onSubmit={async (values) => {
              const ok = await run(() => (form.row ? api.update(res.coll, form.row.id, values) : api.create(res.coll, { ...res.defaults?.(ctx), ...values })));
              if (ok) setForm(null);
            }} />
        </Modal>
      )}

      {viewing && (
        <Modal title={`${t('common.details')} – ${viewing.id}`} onClose={closeView}>
          <dl className="divide-y divide-line">
            {[...new Set([...res.cols, ...(res.fields?.map((f) => f.k) ?? []), ...(viewing.remark ? ['remark'] : [])])].map((k) => {
              const value = viewing[k];
              return (
                <div key={k} className="grid grid-cols-[minmax(110px,35%)_1fr] gap-3 py-2 text-sm">
                  <dt className="text-muted">{t(`f.${k}`)}</dt>
                  <dd className="font-medium break-words">
                    {typeof value === 'string' && value.startsWith('data:image') ? <img src={value} alt={t(`f.${k}`)} className="max-h-48 rounded-lg" /> : k === 'password' ? '••••••' : format(k, value)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </Modal>
      )}

      {pending && pending.action !== 'delete' && pending.action.form && (
        <Modal title={t(`a.${pending.action.id}`)} onClose={() => setPending(null)}>
          <FormBuilder fields={pending.action.form} submitLabel={t('common.confirm')} onCancel={() => setPending(null)}
            onSubmit={(values) => perform(pending.action as Action, pending.row, values)} />
        </Modal>
      )}
      {pending && (pending.action === 'delete' || !pending.action.form) && (
        <ConfirmDialog
          danger={pending.action === 'delete' || pending.action.danger}
          busy={busy}
          message={pending.action === 'delete' ? t('common.confirmDelete', { id: pending.row.id }) : t('common.confirmAction', { action: t(`a.${pending.action.id}`), id: pending.row.id })}
          onClose={() => setPending(null)}
          onConfirm={async () => {
            if (pending.action !== 'delete') { await perform(pending.action, pending.row); return; }
            setBusy(true);
            const ok = await run(() => api.remove(res.coll, pending.row.id), 'common.deleted');
            setBusy(false);
            if (ok) setPending(null);
          }}
        />
      )}
    </>
  );
}

export function ResourceTabs({ module, resources }: { module: string; resources: Resource[] }) {
  const ctx = useCtx(module);
  const { t } = useLang();
  const list = resources.filter((r) => !r.visible || r.visible(ctx));
  const [tab, setTab] = useState(list[0]?.id);
  const current = list.find((r) => r.id === tab) ?? list[0];
  if (!current) return null;
  return (
    <>
      {list.length > 1 && <Tabs value={current.id} onChange={setTab} tabs={list.map((r) => ({ id: r.id, label: t(`tab.${r.id}`) }))} />}
      <ResourceView key={current.id} module={module} res={current} />
    </>
  );
}
