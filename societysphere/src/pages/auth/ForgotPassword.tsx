import { Link } from 'react-router-dom';
import { useLang } from '../../hooks/useLang';
import AuthLayout from '../../layouts/AuthLayout';

/** No email service is connected, so the Secretary sets a new password. */
export default function ForgotPassword() {
  const { t } = useLang();
  return (
    <AuthLayout>
      <h1 className="text-2xl font-bold">{t('auth.resetTitle')}</h1>
      <p className="mt-2 mb-4 text-muted">{t('auth.resetHint')}</p>
      <Link to="/login" className="block text-center font-semibold text-primary hover:underline">{t('auth.backToLogin')}</Link>
    </AuthLayout>
  );
}
