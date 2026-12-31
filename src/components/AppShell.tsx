import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Home, Moon, Plus, Sun, User, Wallet, WifiOff } from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES, TAB_ROUTE_MAP } from '../app/routePaths';
import { triggerHaptic } from '../lib/haptics';
import { subscribeToForegroundPush } from '../lib/messaging';
import { AppLockOverlay } from './AppLockOverlay';
import { AppLogo } from './AppLogo';
import { TabBar, TabKey } from './TabBar';
import { Toast } from './Toast';

const NAV_ITEMS: { key: TabKey; label: string; route: string; icon: typeof Home }[] = [
  { key: 'home', label: 'Home', route: ROUTES.home, icon: Home },
  { key: 'my-ids', label: 'My IDs', route: ROUTES.myIds, icon: Wallet },
  {
    key: 'notifications',
    label: 'Notifications',
    route: ROUTES.notifications,
    icon: Bell,
  },
  { key: 'profile', label: 'Profile', route: ROUTES.profile, icon: User },
];

/**
 * Responsive shell:
 * - Mobile (< 768px): edge-to-edge iPhone-style app with bottom tab bar.
 * - Desktop (>= 768px): full-width web app with left sidebar navigation and spacious content area.
 */
export function AppShell() {
  const {
    theme,
    toggleTheme,
    isOnline,
    dataError,
    authUser,
    appLockConfig,
    isAppLocked,
    unlockApp,
    setSelectedWalletId,
    toastMessage,
    showToast,
    clearToast,
    unreadCount,
    documents,
    addSentNotification,
  } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();

  const documentsRef = useRef(documents);
  documentsRef.current = documents;

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void subscribeToForegroundPush((_title, body) => {
      showToast(body);
      addSentNotification({
        id: `push-${Date.now()}`,
        idDocumentId: documentsRef.current[0]?.id ?? 'id-passport',
        message: body,
        date: new Date().toISOString().slice(0, 10),
        kind: 'past',
        severity: 'soon',
        read: false,
      });
    }).then((unsub) => {
      cleanup = unsub;
    });
    return () => {
      cleanup?.();
    };
  }, [addSentNotification, showToast]);

  const activeTab: TabKey | null = TAB_ROUTE_MAP[location.pathname] ?? null;
  const isAuthPage =
    location.pathname === ROUTES.login || location.pathname === ROUTES.splash;

  const sidebarActiveKey: TabKey | null =
    activeTab ??
    (location.pathname.startsWith('/ids/') || location.pathname === ROUTES.addId
      ? 'my-ids'
      : location.pathname === ROUTES.reminderSettings
      ? 'profile'
      : null);

  const handleSelectTab = (tab: TabKey) => {
    if (tab !== 'my-ids') setSelectedWalletId(null);
    const target =
      tab === 'home'
        ? ROUTES.home
        : tab === 'my-ids'
        ? ROUTES.myIds
        : tab === 'notifications'
        ? ROUTES.notifications
        : ROUTES.profile;
    navigate(target);
  };

  const bannerText = !isOnline
    ? 'Offline · Showing saved IDs'
    : dataError
    ? dataError
    : null;

  return (
    <div className="app-shell">
      {/* Desktop sidebar navigation (hidden on mobile and on Login/Splash) */}
      {!isAuthPage && (
        <aside className="desktop-sidebar" aria-label="Primary navigation">
          <div className="sidebar-brand">
            <AppLogo size={32} showLabel={false} interactive />
            <span
              style={{
                fontSize: 'var(--text-section)',
                fontWeight: 'var(--weight-strong)',
                letterSpacing: '-0.02em',
                color: 'var(--color-text)',
              }}
            >
              ID <span style={{ color: 'var(--color-blue)' }}>Alerts</span>
            </span>
          </div>

          <button
            type="button"
            className="sidebar-add-btn"
            onClick={() => {
              triggerHaptic(6);
              navigate(ROUTES.addId);
            }}
          >
            <Plus size={18} strokeWidth={1.5} />
            <span>Add New ID</span>
          </button>

          <nav className="sidebar-nav" aria-label="Main menu">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = sidebarActiveKey === item.key;
              const showBadge = item.key === 'notifications' && unreadCount > 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  className={`sidebar-nav-item${isActive ? ' is-active' : ''}`}
                  onClick={() => handleSelectTab(item.key)}
                >
                  <Icon size={20} strokeWidth={1.5} />
                  <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
                  {showBadge && (
                    <span className="sidebar-badge tabular-nums">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="sidebar-footer">
            {authUser && (
              <div className="sidebar-user">
                <span className="sidebar-user-name">
                  {authUser.displayName || 'ID Alerts User'}
                </span>
                {authUser.email && (
                  <span className="sidebar-user-email">{authUser.email}</span>
                )}
              </div>
            )}

            <button
              type="button"
              className="sidebar-theme-btn"
              onClick={() => {
                triggerHaptic(6);
                toggleTheme();
              }}
            >
              {theme === 'light' ? (
                <>
                  <Moon size={16} strokeWidth={1.5} />
                  <span>Dark mode</span>
                </>
              ) : (
                <>
                  <Sun size={16} strokeWidth={1.5} />
                  <span>Light mode</span>
                </>
              )}
            </button>
          </div>
        </aside>
      )}

      {/* Main application viewport */}
      <main className="app-frame" aria-label="ID Alerts app">
        <Toast message={toastMessage} onDismiss={clearToast} />

        {/* Subtle offline / sync error banner */}
        <AnimatePresence>
          {bannerText && (
            <motion.div
              role="status"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              style={{
                backgroundColor: 'var(--color-bg-secondary)',
                borderBottom: '1px solid var(--color-divider)',
                padding: '6px var(--page-margin)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 'var(--space-8)',
                fontSize: 'var(--text-caption)',
                color: 'var(--color-text-secondary)',
                flexShrink: 0,
                overflow: 'hidden',
                zIndex: 35,
              }}
            >
              {!isOnline && <WifiOff size={14} strokeWidth={1.5} />}
              <span>{bannerText}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Smooth enter transition without mode="wait" so React Router redirects never stall blank */}
        <div
          style={{
            position: 'relative',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0.92, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              width: '100%',
            }}
          >
            <Outlet />
          </motion.div>
        </div>

        {/* Mobile bottom tab bar (hidden on desktop via CSS) */}
        {activeTab && (
          <TabBar
            activeTab={activeTab}
            onSelect={handleSelectTab}
            unreadCount={unreadCount}
          />
        )}

        {/* Optional App Lock screen (Face ID / PIN) */}
        <AnimatePresence>
          {isAppLocked && (
            <AppLockOverlay config={appLockConfig} onUnlock={unlockApp} />
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
