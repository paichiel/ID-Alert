import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import { AppLogo } from '../components';

/**
 * Calm Splash route (only shown if someone navigates directly to /splash).
 * Opening / goes straight to Home or Login without a splash delay.
 */
export function SplashPage() {
  const { isAuthenticated, authLoading } = useAppStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (authLoading) return;
    const timer = window.setTimeout(() => {
      navigate(isAuthenticated ? ROUTES.home : ROUTES.login, { replace: true });
    }, 1550);
    return () => window.clearTimeout(timer);
  }, [authLoading, isAuthenticated, navigate]);

  return (
    <div
      aria-label="ID Alerts"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-24)',
        backgroundColor: 'var(--color-bg)',
        padding: 'var(--page-margin)',
        zIndex: 40,
      }}
    >
      <AppLogo size={104} ringBell ringDelay={0.2} interactive showLabel />
      {authLoading && (
        <Loader2
          size={18}
          strokeWidth={1.5}
          className="spinner"
          color="var(--color-text-secondary)"
        />
      )}
    </div>
  );
}
