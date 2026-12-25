import { useState } from 'react';
import { Link } from 'react-router-dom';
import { SuccessTick } from '../../components/common/ui';
import { FormBuilder } from '../../components/forms/FormBuilder';
import { useLang } from '../../hooks/useLang';
import AuthLayout from '../../layouts/AuthLayout';
import { newOtp, update } from '../../services/api';
import { getDb } from '../../services/store';

/** Demonstration only: no email or SMS is sent, so the code is shown on screen. */
export default function ForgotPassword() {
  const { t } = useLang();
  const [state, setState] = useState<{ step: 1 | 2 | 3; userId?: string; code?: string }>({ step: 1 });
  const [failure, setFailure] = useState('');

  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold">{t('auth.resetTitle')}</h1>
      <p className="mt-1 mb-4 text-muted">{t('auth.resetHint')}</p>
      {failure && <p role="alert" className="mb-3 rounded-lg bg-danger/12 p-3 text-sm font-semibold text-danger">{t(failure)}</p>}
      {state.step === 1 && (
        <FormBuilder key="1" fields={[{ k: 'email', type: 'email' }]} submitLabel={t('common.continue')}
          onSubmit={({ email }) => {
            const user = getDb().users.find((u) => u.email.toLowerCase() === email.toLowerCase());
            setFailure(user ? '' : 'errors.noAccount');
            if (user) setState({ step: 2, userId: user.id, code: newOtp() });
          }} />
      )}
      {state.step === 2 && (
        <>
          <p className="mb-4 rounded-lg bg-warning/12 p-3 text-sm text-warning">{t('visitor.demoCode', { code: state.code })}</p>
          <FormBuilder key="2" fields={[{ k: 'code' }, { k: 'newPassword', type: 'password' }]} submitLabel={t('auth.reset')}
            onSubmit={async ({ code, newPassword }) => {
              if (code !== state.code) return setFailure('errors.wrongCode');
              if (newPassword.length < 8 || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) return setFailure('errors.password');
              setFailure('');
              await update('users', state.userId!, { password: newPassword });
              setState({ step: 3 });
            }} />
        </>
      )}
      {state.step === 3 && <SuccessTick message={t('auth.resetDone')} />}
      <Link to="/login" className="mt-4 block text-center font-semibold text-primary hover:underline">{t('auth.backToLogin')}</Link>
    </AuthLayout>
  );
}
