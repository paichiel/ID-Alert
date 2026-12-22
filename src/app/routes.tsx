import { Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAppStore } from './IdStoreContext';
import { AppShell, TabKey } from '../components';
import { SplashPage } from '../pages/SplashPage';
import { LoginPage } from '../pages/LoginPage';
import { WelcomeHomePage } from '../pages/WelcomeHomePage';
import { MyIdsPage } from '../pages/MyIdsPage';
import { AddIdScanPage } from '../pages/AddIdScanPage';
import { EditIdDetailsPage } from '../pages/EditIdDetailsPage';
import { IdDetailPage } from '../pages/IdDetailPage';
import { NotificationsPage } from '../pages/NotificationsPage';
import { ReminderSettingsPage } from '../pages/ReminderSettingsPage';
import { ProfilePage } from '../pages/ProfilePage';

export const ROUTES = {
  splash: '/splash',
  login: '/login',
  home: '/home',
  myIds: '/my-ids',
  addId: '/add-id',
  idDetail: (id: string) => `/ids/${id}`,
  editId: (id: string) => `/ids/${id}/edit`,
  notifications: '/notifications',
  reminderSettings: '/reminder-settings',
  profile: '/profile',
} as const;

/**
 * Only top-level tab routes show the bottom tab bar on mobile.
 */
export const TAB_ROUTE_MAP: Record<string, TabKey> = {
  [ROUTES.home]: 'home',
  [ROUTES.myIds]: 'my-ids',
  [ROUTES.notifications]: 'notifications',
  [ROUTES.profile]: 'profile',
};

function EntryRedirect() {
  const { isAuthenticated, authLoading } = useAppStore();
  if (authLoading) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'var(--color-bg)',
        }}
      >
        <Loader2
          size={22}
          strokeWidth={1.5}
          className="spinner"
          color="var(--color-text-secondary)"
        />
      </div>
    );
  }
  return <Navigate to={isAuthenticated ? ROUTES.home : ROUTES.login} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<EntryRedirect />} />

        {/* Onboarding & authentication */}
        <Route path={ROUTES.splash} element={<SplashPage />} />
        <Route path={ROUTES.login} element={<LoginPage />} />

        {/* Primary 4 tabs */}
        <Route path={ROUTES.home} element={<WelcomeHomePage />} />
        <Route path={ROUTES.myIds} element={<MyIdsPage />} />
        <Route path={ROUTES.notifications} element={<NotificationsPage />} />
        <Route path={ROUTES.profile} element={<ProfilePage />} />

        {/* Sub-pages (no bottom tab bar) */}
        <Route path={ROUTES.addId} element={<AddIdScanPage />} />
        <Route path="/ids/:id" element={<IdDetailPage />} />
        <Route path="/ids/:id/edit" element={<EditIdDetailsPage />} />
        <Route
          path={ROUTES.reminderSettings}
          element={<ReminderSettingsPage />}
        />

        <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
      </Route>
    </Routes>
  );
}
