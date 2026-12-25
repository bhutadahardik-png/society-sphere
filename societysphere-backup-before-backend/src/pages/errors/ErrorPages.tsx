import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import { roleSlug } from '../../routes/permissions';

export function ErrorPage({ kind }: { kind: 'unauthorized' | 'notFound' }) {
  const { user } = useAuth();
  const { t } = useLang();
  return (
    <main className="grid min-h-[70vh] place-items-center p-6 text-center">
      <div>
        <p className="text-6xl font-bold text-primary">{kind === 'notFound' ? '404' : '403'}</p>
        <h1 className="mt-3 text-2xl font-bold">{t(`error.${kind}`)}</h1>
        <p className="mt-1 text-muted">{t(`error.${kind}Hint`)}</p>
        <Link to={user ? `/${roleSlug[user.role]}` : '/login'} className="mt-5 inline-block rounded-lg bg-primary px-5 py-3 font-semibold text-on-primary">{t('error.goHome')}</Link>
      </div>
    </main>
  );
}
