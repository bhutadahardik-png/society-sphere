import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { PageHeader, Skeleton } from '../components/common/ui';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../hooks/useLang';
import DashboardLayout from '../layouts/DashboardLayout';
import ForgotPassword from '../pages/auth/ForgotPassword';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';
import { ErrorPage } from '../pages/errors/ErrorPages';
import { buildResources } from '../modules/shared/resources';
import { ResourceTabs, useCtx } from '../modules/shared/Resource';
import type { Role } from '../types';
import { accessFor, roles, roleSlug } from './permissions';

const DASHBOARDS: Record<Role, React.ComponentType> = {
  superAdmin: lazy(() => import('../pages/super-admin/Dashboard')),
  admin: lazy(() => import('../pages/society-admin/Dashboard')),
  resident: lazy(() => import('../pages/resident/Dashboard')),
  security: lazy(() => import('../pages/security/Dashboard')),
  staff: lazy(() => import('../pages/staff/Dashboard')),
  accountant: lazy(() => import('../pages/accountant/Dashboard')),
};

/** Modules with their own screens. All others are driven by modules/shared/resources.ts. */
const CUSTOM: Record<string, React.ComponentType> = {
  society: lazy(() => import('../modules/society/Society')),
  maintenance: lazy(() => import('../modules/maintenance/Maintenance')),
  complaints: lazy(() => import('../modules/complaints/Complaints')),
  visitors: lazy(() => import('../modules/visitors/Visitors')),
  parking: lazy(() => import('../modules/parking/Parking')),
  facilities: lazy(() => import('../modules/facilities/Facilities')),
  polls: lazy(() => import('../modules/polls/Polls')),
  analytics: lazy(() => import('../modules/analytics/Analytics')),
  notifications: lazy(() => import('../modules/notifications/Notifications')),
  settings: lazy(() => import('../modules/settings/Settings')),
};

function Tables({ module }: { module: string }) {
  const ctx = useCtx(module);
  const { t } = useLang();
  return <ResourceTabs module={module} resources={buildResources(t, ctx)[module]} />;
}

function ModulePage({ role }: { role: Role }) {
  const { module = '' } = useParams();
  const { t } = useLang();
  if (!accessFor(role, module)) return <ErrorPage kind="unauthorized" />;
  const Custom = CUSTOM[module];
  return (
    <div key={module}>
      <PageHeader title={t(`nav.${module}`)} description={t(`desc.${module}`)} />
      <Suspense fallback={<Skeleton className="h-96" />}>{Custom ? <Custom /> : <Tables module={module} />}</Suspense>
    </div>
  );
}

function Protected({ role }: { role: Role }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: pathname }} />;
  if (user.role !== role) return <ErrorPage kind="unauthorized" />;
  return <DashboardLayout />;
}

export default function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/" element={<Navigate to={user ? `/${roleSlug[user.role]}` : '/login'} replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/unauthorized" element={<ErrorPage kind="unauthorized" />} />
      {roles.map((role) => {
        const Dashboard = DASHBOARDS[role];
        return (
          <Route key={role} path={`/${roleSlug[role]}`} element={<Protected role={role} />}>
            <Route index element={<Suspense fallback={<Skeleton className="h-96" />}><Dashboard /></Suspense>} />
            <Route path=":module" element={<ModulePage role={role} />} />
            <Route path=":module/:id" element={<ModulePage role={role} />} />
          </Route>
        );
      })}
      <Route path="*" element={<ErrorPage kind="notFound" />} />
    </Routes>
  );
}
