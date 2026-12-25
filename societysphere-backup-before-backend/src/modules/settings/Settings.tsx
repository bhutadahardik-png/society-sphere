import { useState } from 'react';
import { Button } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { ConfirmDialog } from '../../components/modals/Modal';
import { LanguageSelect, ThemeToggle } from '../../components/navigation/Preferences';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import { resetDb } from '../../services/store';
import { useCtx, useRun } from '../shared/Resource';

export default function Settings() {
  const { user } = useCtx('settings');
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

      {resetting && <ConfirmDialog danger message={t('settings.confirmReset')} onClose={() => setResetting(false)} onConfirm={() => { setResetting(false); resetDb(); void run(() => {}, 'done.reset'); }} />}
    </div>
  );
}
