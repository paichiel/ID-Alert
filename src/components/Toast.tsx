import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { IOS_SPRING } from '../lib/haptics';

interface ToastProps {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
}

/**
 * Small, crisp iOS-style confirmation banner (solid fill, no blur, no glow).
 * Wrapped in a full-width flex container so Framer Motion transforms never break centering.
 */
export function Toast({ message, onDismiss, durationMs = 2800 }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, onDismiss, durationMs]);

  return (
    <div
      style={{
        position: 'absolute',
        top: 'calc(var(--space-16) + env(safe-area-inset-top, 0px))',
        left: 'var(--page-margin)',
        right: 'var(--page-margin)',
        zIndex: 70,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
      }}
    >
      <AnimatePresence>
        {message && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={IOS_SPRING}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-8)',
              maxWidth: '100%',
              padding: '10px 16px',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--color-text)',
              color: 'var(--color-bg)',
              fontSize: 'var(--text-caption)',
              fontWeight: 'var(--weight-strong)',
              boxShadow: 'var(--shadow-card)',
              textAlign: 'center',
            }}
          >
            <Check size={15} strokeWidth={1.5} style={{ flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {message}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
