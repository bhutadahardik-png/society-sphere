import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { Button, SuccessTick } from '../../components/common/ui';
import { FieldShell, PasswordInput } from '../../components/forms/FormBuilder';
import { useAuth } from '../../context/AuthContext';
import { useLang } from '../../hooks/useLang';
import AuthLayout from '../../layouts/AuthLayout';
import { register as registerUser, registrationStatus } from '../../services/auth';
import { roleSlug } from '../../routes/permissions';
import { registerSchema, type RegisterValues } from '../../utils/validation';


export default function Register() {
  const { t, v } = useLang();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [failure, setFailure] = useState('');
  const { register, handleSubmit, trigger, watch, getValues, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirm: '', role: 'resident', society: '', wing: '', flat: '', residentType: 'owner', terms: false },
  });
  const resident = watch('role') === 'resident';

  // While this page stays open, watch for the Secretary's answer and sign the new member in.
  const { login } = useAuth();
  const navigate = useNavigate();
  const [request, setRequest] = useState<{ status: string; remark?: string }>();
  const status = request?.status;
  useEffect(() => {
    if (step !== 3 || (status && status !== 'pending')) return;
    const { email, password } = getValues();
    const timer = setInterval(() => void registrationStatus(email, password).then(setRequest).catch(() => {}), 4000);
    return () => clearInterval(timer);
  }, [step, status, getValues]);
  useEffect(() => {
    if (status !== 'active') return;
    const { email, password } = getValues();
    void login(email, password, false).then((u) => navigate(`/${roleSlug[u.role]}`, { replace: true }));
    // Runs once, when the request is approved.
  }, [status]); // eslint-disable-line react-hooks/exhaustive-deps

  const field = (name: keyof RegisterValues, label: string, type = 'text') => (
    <FieldShell id={name} label={label} error={errors[name]?.message}>
      {type === 'password'
        ? <PasswordInput id={name} autoComplete="new-password" aria-invalid={!!errors[name]} {...register(name)} />
        : <input id={name} type={type} aria-invalid={!!errors[name]} {...register(name)} className="input" />}
    </FieldShell>
  );
  const choose = (name: keyof RegisterValues, label: string, options: [string, string][]) => (
    <FieldShell id={name} label={label} error={errors[name]?.message}>
      <select id={name} aria-invalid={!!errors[name]} {...register(name)} className="input">
        <option value="">{t('common.select')}</option>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </FieldShell>
  );

  const submit = handleSubmit(async (d) => {
    setFailure('');
    try {
      await registerUser({
        society: d.society, name: d.name, email: d.email, phone: d.phone, password: d.password, role: d.role,
        ...(d.role === 'resident' ? { flatId: `${d.wing}-${d.flat}`, residentType: d.residentType } : {}),
      });
      setStep(3);
    } catch (error) {
      setFailure(`errors.${(error as Error).message}`);
    }
  });

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold">{t('auth.createAccount')}</h1>
      <p className="mt-1 mb-4 rounded-lg bg-warning/12 p-3 text-sm text-warning">{t('auth.registerNotice')}</p>
      {step === 3 ? (
        <>
          {status === 'inactive'
            ? <p role="alert" className="mb-4 rounded-lg bg-danger/12 p-3 text-center font-semibold text-danger">{t('auth.requestRejected')}</p>
            : <><SuccessTick message={t('auth.registered')} /><p role="status" className="mb-4 text-center text-sm text-muted">{t('auth.waitingApproval')}</p></>}
          {request?.remark && <p className="mb-4 text-center text-sm">{t('f.remark')}: {request.remark}</p>}
          <Link to="/login" className="block text-center font-semibold text-primary hover:underline">{t('auth.backToLogin')}</Link>
        </>
      ) : (
        <form noValidate className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          if (step === 2) { void submit(); return; }
          void trigger(['name', 'email', 'phone', 'password', 'confirm']).then((ok) => ok && setStep(2));
        }}>
          <p className="text-sm font-semibold text-muted">{t('common.step', { n: step, total: 2 })}</p>
          {failure && <p role="alert" className="rounded-lg bg-danger/12 p-3 text-sm font-semibold text-danger">{t(failure)}</p>}
          {step === 1 ? (
            <>
              {field('name', t('f.name'))}
              {field('email', t('f.email'), 'email')}
              {field('phone', t('f.phone'), 'tel')}
              {field('password', t('f.password'), 'password')}
              {field('confirm', t('auth.confirmPassword'), 'password')}
              <Button type="submit" className="w-full">{t('common.continue')}</Button>
            </>
          ) : (
            <>
              {choose('role', t('auth.accountType'), ['resident', 'treasurer', 'committee', 'watchman'].map((r) => [r, v(r)]))}
              {field('society', t('auth.societyCode'))}
              <p className="!mt-1 text-sm text-muted">{t('auth.societyHint')}</p>
              {resident && (
                <div className="grid grid-cols-2 gap-3">
                  {choose('wing', t('f.wing'), ['A', 'B', 'C'].map((w) => [w, w]))}
                  {field('flat', t('auth.flatNumber'))}
                  <div className="col-span-2">{choose('residentType', t('f.residentType'), [['owner', v('owner')], ['tenant', v('tenant')]])}</div>
                </div>
              )}
              <div>
                <label className="flex items-start gap-2 text-sm"><input type="checkbox" {...register('terms')} className="mt-1 size-4 accent-[var(--primary)]" />{t('auth.terms')}</label>
                <details className="mt-1 text-sm text-muted"><summary className="cursor-pointer text-primary">{t('auth.readTerms')}</summary><p className="mt-1">{t('auth.termsText')}</p></details>
                {errors.terms && <p role="alert" className="text-sm text-danger">{t('errors.terms')}</p>}
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setStep(1)}>{t('common.back')}</Button>
                <Button type="submit" loading={isSubmitting} className="grow">{t('auth.register')}</Button>
              </div>
            </>
          )}
          <p className="text-center text-sm">{t('auth.haveAccount')} <Link to="/login" className="font-semibold text-primary hover:underline">{t('auth.login')}</Link></p>
        </form>
      )}
    </AuthLayout>
  );
}
