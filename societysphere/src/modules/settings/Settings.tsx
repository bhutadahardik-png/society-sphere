import { useState } from 'react';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { LanguageSelect, ThemeToggle } from '../../components/navigation/Preferences';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import { useCtx, useRun } from '../shared/Resource';
import ProfilePhoto from './ProfilePhoto';

export default function Settings() {
  const { user } = useCtx('settings');
  const { t, v } = useLang();
  const run = useRun();
  const [saved, setSaved] = useState(0);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-bold">{t('settings.profile')}</h2>
          <ProfilePhoto user={user} />
          <p className="mb-3 text-sm text-muted">{user.email} · {v(user.role)}{user.flatId ? ` · ${user.flatId}` : ''}</p>
          <FormBuilder initial={{ ...user }} fields={[{ k: 'name' }, { k: 'phone', type: 'tel' }]} onSubmit={(values) => run(() => api.update('users', user.id, values))} />
        </section>
        <section className="card space-y-4 p-5">
          <h2 className="font-bold">{t('settings.preferences')}</h2>
          <div className="flex flex-wrap items-center gap-3"><LanguageSelect /><ThemeToggle /></div>
          <hr className="border-line" />
          <h2 className="font-bold">{t('settings.password')}</h2>
          <FormBuilder key={saved} fields={[{ k: 'password', type: 'password' }, { k: 'newPassword', type: 'password' }]}
            onSubmit={async ({ password, newPassword }) => { if (await run(() => api.changePassword(password, newPassword))) setSaved((n) => n + 1); }} />
        </section>
      </div>

    </div>
  );
}
