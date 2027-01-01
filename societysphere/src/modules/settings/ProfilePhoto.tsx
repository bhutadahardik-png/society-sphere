import { ImagePlus, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Avatar } from '../../components/common/Avatar';
import { Button } from '../../components/common/ui';
import { readPhoto } from '../../components/forms/FormBuilder';
import { useToast } from '../../context/ToastContext';
import { useLang } from '../../hooks/useLang';
import * as api from '../../services/api';
import type { User } from '../../types';
import { useRun } from '../shared/Resource';

export default function ProfilePhoto({ user }: { user: User }) {
  const { t } = useLang();
  const toast = useToast();
  const run = useRun();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const save = async (photo: string) => {
    await run(() => api.update('users', user.id, { photo }));
    setBusy(false);
  };
  const choose = async (file: File) => {
    setBusy(true);
    const photo = await readPhoto(file, 256).catch(() => '');
    if (photo) return save(photo);
    toast(t('errors.badImage'), 'error');
    setBusy(false);
  };

  return (
    <div className="mb-4 flex flex-wrap items-center gap-4">
      <Avatar user={user} className="size-20 text-2xl" />
      <input ref={input} type="file" accept="image/*" hidden aria-label={t('settings.photo')} onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) choose(file);
      }} />
      <div className="flex flex-wrap gap-2">
        <Button small loading={busy} onClick={() => input.current?.click()}><ImagePlus className="size-4" />{t(user.photo ? 'settings.changePhoto' : 'settings.addPhoto')}</Button>
        {user.photo && <Button small variant="secondary" disabled={busy} onClick={() => { setBusy(true); save(''); }}><Trash2 className="size-4" />{t('settings.removePhoto')}</Button>}
      </div>
    </div>
  );
}
