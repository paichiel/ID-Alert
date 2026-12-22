import { ReactNode, useEffect } from 'react';
import { AnimatePresence, motion, PanInfo } from 'framer-motion';
import { IOS_SHEET_SPRING, triggerHaptic } from '../lib/haptics';

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 500) {
      triggerHaptic(6);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 60,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
          }}
        >
          {/* Solid tinted scrim (no blur) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'var(--color-scrim)',
            }}
          />

          {/* Draggable sheet */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={IOS_SHEET_SPRING}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={handleDragEnd}
            style={{
              position: 'relative',
              backgroundColor: 'var(--color-bg)',
              borderTopLeftRadius: 'var(--radius-sheet)',
              borderTopRightRadius: 'var(--radius-sheet)',
              boxShadow: 'var(--shadow-sheet)',
              borderTop: '1px solid var(--color-divider)',
              padding: 'var(--space-8) var(--page-margin) calc(var(--space-24) + env(safe-area-inset-bottom, 0px))',
              maxHeight: '85%',
              overflowY: 'auto',
              touchAction: 'none',
            }}
          >
            {/* Grabber handle */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                paddingBottom: 'var(--space-16)',
                cursor: 'grab',
              }}
            >
              <span
                style={{
                  width: 36,
                  height: 5,
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-divider-strong)',
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 'var(--space-16)',
                marginBottom: 'var(--space-24)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <h2 className="text-section">{title}</h2>
                {subtitle && (
                  <p className="text-caption" style={{ marginTop: 4 }}>
                    {subtitle}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  onClose();
                }}
                style={{
                  fontSize: 'var(--text-body)',
                  fontWeight: 'var(--weight-strong)',
                  color: 'var(--color-blue)',
                  padding: '2px 0',
                  flexShrink: 0,
                }}
              >
                Cancel
              </button>
            </div>

            <div style={{ touchAction: 'pan-y' }}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
