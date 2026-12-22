import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routes';
import { AppLogo } from '../components';

const EXIT_START_MS = 2150;
const NAVIGATE_MS = 2500;

export function SplashPage() {
  const { isAuthenticated, authLoading } = useAppStore();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    const readyTimer = window.setTimeout(() => {
      setMinDelayDone(true);
    }, EXIT_START_MS);

    return () => {
      window.clearTimeout(readyTimer);
    };
  }, []);

  useEffect(() => {
    if (!minDelayDone || authLoading) return;

    const targetRoute = isAuthenticated ? ROUTES.home : ROUTES.login;
    setExiting(true);

    const navigateTimer = window.setTimeout(() => {
      navigate(targetRoute, { replace: true });
    }, NAVIGATE_MS - EXIT_START_MS);

    return () => {
      window.clearTimeout(navigateTimer);
    };
  }, [minDelayDone, authLoading, isAuthenticated, navigate]);

  return (
    <motion.div
      aria-label="ID Alerts launch screen"
      initial={{ opacity: 1 }}
      animate={
        exiting
          ? {
              opacity: 0,
              y: prefersReducedMotion ? 0 : -14,
            }
          : { opacity: 1, y: 0 }
      }
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'var(--color-bg)',
        padding: 'var(--page-margin)',
        zIndex: 40,
      }}
    >
      <motion.div
        initial={
          prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88 }
        }
        animate={{ opacity: 1, scale: 1 }}
        transition={{
          opacity: { duration: 0.4, ease: 'easeOut' },
          scale: { type: 'spring', stiffness: 300, damping: 24, mass: 0.85 },
        }}
      >
        <AppLogo
          size={116}
          ringBell={!prefersReducedMotion}
          ringDelay={0.45}
          showLabel
        />
      </motion.div>
    </motion.div>
  );
}
