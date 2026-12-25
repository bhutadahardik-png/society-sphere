import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog } from '../../components/modals/Modal';
import { LanguageSelect, ThemeToggle } from '../../components/navigation/Preferences';
import { useLang } from '../../hooks/useLang';
import { matrix, modulesFor, roles } from '../../routes/permissions';
import * as api from '../../services/api';
import { resetDb } from '../../services/store';
import { useCtx, useRun } from '../shared/Resource';

export default function Settings() {
  const { user, access } = useCtx('settings');
  const { t, v } = useLang();
  const run = useRun();
  const [resetting, setResetting] = useState(false);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">{t('settings.profile')}</h2>
          <p className="mb-3 text-sm text-muted">{user.email} · {v(user.role)}{user.flatId ? ` · ${user.flatId}` : ''}</p>
          <FormBuilder initial={{ ...user }} fields={[{ k: 'name' }, { k: 'phone', type: 'tel' }]} onSubmit={(values) => run(() => api.update('users', user.id, values))} />
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="font-bold">{t('settings.preferences')}</h2>
          <div className="flex flex-wrap items-center gap-3"><LanguageSelect /><ThemeToggle /></div>
          <hr className="border-line" />
          <p className="text-sm text-muted">{t('settings.resetHint')}</p>
          <Button variant="danger" onClick={() => setResetting(true)}>{t('settings.reset')}</Button>
        </section>
      </div>

      {access === 'M' && (
        <section className="card overflow-x-auto">
          <h2 className="p-4 font-bold">{t('settings.permissions')}</h2>
          <table className="w-full text-sm">
            <thead className="bg-raised"><tr><th className="px-3 py-2 text-left">{t('f.module')}</th>{roles.map((r) => <th key={r} className="px-3 py-2">{v(r)}</th>)}</tr></thead>
            <tbody>
              {modulesFor(user.role).map((m) => (
                <tr key={m} className="border-t border-line">
                  <th scope="row" className="px-3 py-2 text-left font-medium">{t(`nav.${m}`)}</th>
                  {roles.map((r) => {
                    const a = matrix[m][r];
                    return <td key={r} className="px-3 py-2 text-center">{a ? <span className="inline-flex items-center gap-1"><Check className="size-4 text-success" />{t(`access.${a}`)}</span> : <Minus className="mx-auto size-4 text-muted" />}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {resetting && <ConfirmDialog danger message={t('settings.confirmReset')} onClose={() => setResetting(false)} onConfirm={() => { setResetting(false); resetDb(); void run(() => {}, 'done.reset'); }} />}
    </div>
  );
}
