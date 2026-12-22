import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sun, WifiOff } from 'lucide-react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES, TAB_ROUTE_MAP } from '../app/routes';
import { triggerHaptic } from '../lib/haptics';
import { subscribeToForegroundPush } from '../lib/messaging';
import { AppLockOverlay } from './AppLockOverlay';
import { TabBar, TabKey } from './TabBar';
import { Toast } from './Toast';

/**
 * Shared mobile-first shell: desktop iPhone-width frame with Light/Dark preview toggle,
 * offline banner, smooth page transitions, App Lock overlay, and 4-tab bottom bar.
 */
export function AppShell() {
  const {
    theme,
    toggleTheme,
    isOnline,
    dataError,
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

  useEffect(() => {
    let cleanup: (() => void) | undefined;
    void subscribeToForegroundPush((_title, body) => {
      showToast(body);
      addSentNotification({
        id: `push-${Date.now()}`,
        idDocumentId: documents[0]?.id ?? 'id-passport',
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
  }, [addSentNotification, documents, showToast]);

  const activeTab: TabKey | null = TAB_ROUTE_MAP[location.pathname] ?? null;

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
    <div className="preview-stage">
      {/* Desktop-only preview bar outside the phone frame */}
      <div className="preview-toolbar">
        <span className="preview-label">ID Alerts · Mobile preview</span>
        <button
          type="button"
          className="theme-toggle"
          onClick={() => {
            triggerHaptic(6);
            toggleTheme();
          }}
        >
          {theme === 'light' ? (
            <>
              <Moon size={14} strokeWidth={1.5} />
              <span>Dark</span>
            </>
          ) : (
            <>
              <Sun size={14} strokeWidth={1.5} />
              <span>Light</span>
            </>
          )}
        </button>
      </div>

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

        {/* Smooth iOS-style route transition container */}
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
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0.85, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.85, y: -4 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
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
          </AnimatePresence>
        </div>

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
