import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../../components/common/ui';
import { FieldShell, PasswordInput } from '../../components/forms/FormBuilder';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useLang } from '../../hooks/useLang';
import AuthLayout from '../../layouts/AuthLayout';
import { DEMO_PASSWORD, demoAccounts } from '../../mock-data/seed';
import { roleSlug } from '../../routes/permissions';
import { getDb } from '../../services/store';

const schema = z.object({ id: z.string().trim().min(1, 'errors.required'), password: z.string().min(1, 'errors.required'), remember: z.boolean() });
type Values = z.infer<typeof schema>;

export default function Login() {
  const { t, v } = useLang();
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;
  const [failure, setFailure] = useState('');
  const { register, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { id: '', password: '', remember: true } });

  if (user) return <Navigate to={from?.startsWith(`/${roleSlug[user.role]}`) ? from : `/${roleSlug[user.role]}`} replace />;

  const signIn = async ({ id, password, remember }: Values) => {
    setFailure('');
    try {
      const u = await login(id, password, remember);
      toast(t('auth.welcome', { name: u.name }));
      navigate(from?.startsWith(`/${roleSlug[u.role]}`) ? from : `/${roleSlug[u.role]}`, { replace: true });
    } catch (error) {
      setFailure(`errors.${(error as Error).message}`);
    }
  };

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold">{t('auth.signIn')}</h1>
      <p className="mt-1 mb-5 text-muted">{t('auth.signInHint')}</p>
      <form noValidate onSubmit={handleSubmit(signIn)} className="space-y-4">
        {failure && <p role="alert" className="rounded-lg bg-danger/12 p-3 text-sm font-semibold text-danger">{t(failure)}</p>}
        <FieldShell id="id" label={t('auth.identifier')} error={errors.id?.message}>
          <input id="id" autoComplete="username" aria-invalid={!!errors.id} {...register('id')} className="input" />
        </FieldShell>
        <FieldShell id="password" label={t('f.password')} error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password')} />
        </FieldShell>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" {...register('remember')} className="size-4 accent-[var(--primary)]" />{t('auth.remember')}</label>
          <Link to="/forgot-password" className="font-semibold text-primary hover:underline">{t('auth.forgot')}</Link>
        </div>
        <Button type="submit" loading={isSubmitting} className="w-full">{t('auth.login')}</Button>
      </form>
      <p className="mt-4 text-center text-sm">{t('auth.noAccount')} <Link to="/register" className="font-semibold text-primary hover:underline">{t('auth.register')}</Link></p>

      <section className="card mt-6 p-4">
        <h2 className="font-bold">{t('auth.demoTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('auth.demoNotice')}</p>
        <p className="mt-1 text-sm">{t('f.password')}: <code className="rounded bg-raised px-1.5 py-0.5 font-bold">{DEMO_PASSWORD}</code></p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {demoAccounts.map((a) => (
            <button key={a.role} type="button" disabled={isSubmitting}
              onClick={() => {
                const password = String(getDb().users.find((x) => x.email === a.email)?.password ?? DEMO_PASSWORD);
                setValue('id', a.email); setValue('password', password); void signIn({ id: a.email, password, remember: true });
              }}
              className="min-h-14 rounded-lg border border-line px-3 py-2 text-left transition hover:border-primary hover:bg-raised">
              <span className="block text-sm font-semibold">{v(a.role)}</span>
              <span className="block truncate text-xs text-muted">{a.email}</span>
            </button>
          ))}
        </div>
      </section>
    </AuthLayout>
  );
}
