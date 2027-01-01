import { useId, useState } from 'react';
import { motion } from 'framer-motion';
import { triggerHaptic } from '../lib/haptics';

interface AppLogoProps {
  /** Icon size in pixels */
  size?: number;
  /** Play the smooth welcoming bell ring animation on mount */
  ringBell?: boolean;
  /** Optional delay before the bell starts ringing (seconds) */
  ringDelay?: number;
  /** Show the "ID Alerts" wordmark underneath */
  showLabel?: boolean;
  /** Allow tapping/clicking the logo to replay the bell ring */
  interactive?: boolean;
}

const BELL_BODY_PATH =
  'M60 20C39 20 27 33 25.5 54C24.2 71 21 80.5 14 88.2C10.8 91.7 13.3 97.5 18.2 97.5H101.8C106.7 97.5 109.2 91.7 106 88.2C99 80.5 95.8 71 94.5 54C93 33 81 20 60 20Z';

const CLAPPER_PATH =
  'M49 102.5H71C70.4 109.5 65.8 114.2 60 114.2C54.2 114.2 49.6 109.5 49 102.5Z';

/**
 * Official ID Alerts logo:
 * Always rendered in brand blue (#1F5FE0) with the person cutout showing the
 * background (black in dark mode, white in light mode), paired with a smooth
 * welcoming bell-ring animation on mount and tap/hover.
 */
export function AppLogo({
  size = 88,
  ringBell = false,
  ringDelay = 0.2,
  showLabel = true,
  interactive = false,
}: AppLogoProps) {
  const rawId = useId();
  const maskId = `id-alerts-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [ringCount, setRingCount] = useState(ringBell ? 1 : 0);

  // Always animate when explicitly requested (mount welcome or user tap),
  // even on Android phones with Battery Saver / reduced-motion toggled on.
  const shouldAnimate = ringCount > 0;
  const activeDelay = ringCount === 1 && ringBell ? ringDelay : 0;

  const triggerRing = () => {
    if (!interactive) return;
    triggerHaptic(8);
    setRingCount((c) => c + 1);
  };

  return (
    <div
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? 'Ring ID Alerts logo bell' : undefined}
      onMouseEnter={interactive ? triggerRing : undefined}
      onClick={interactive ? triggerRing : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                triggerRing();
              }
            }
          : undefined
      }
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: showLabel ? 'var(--space-16)' : 0,
        userSelect: 'none',
        cursor: interactive ? 'pointer' : 'default',
        touchAction: 'manipulation',
      }}
    >
      <motion.div
        key={`bell-${ringCount}`}
        style={{
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transformOrigin: '50% 10%',
          position: 'relative',
        }}
        initial={{ rotate: 0 }}
        animate={
          shouldAnimate
            ? {
                rotate: [0, -14, 12, -9, 6, -3, 1, 0],
              }
            : { rotate: 0 }
        }
        transition={
          shouldAnimate
            ? {
                duration: 1.05,
                delay: activeDelay,
                ease: 'easeInOut',
              }
            : undefined
        }
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 120 120"
          fill="none"
          role="img"
          aria-label="ID Alerts logo"
          style={{ display: 'block', overflow: 'visible' }}
        >
          <defs>
            <mask id={maskId}>
              <rect x="0" y="0" width="120" height="120" fill="#FFFFFF" />
              {/* Person head cutout (shows black in dark mode, white in light mode) */}
              <circle cx="60" cy="51" r="15" fill="#000000" />
              {/* Person shoulders cutout */}
              <path
                d="M34 99C34 81.5 45.6 70.5 60 70.5C74.4 70.5 86 81.5 86 99V101H34V99Z"
                fill="#000000"
              />
            </mask>
          </defs>

          {/* Subtle pulsing blue ring arcs on each side while ringing */}
          {shouldAnimate && (
            <>
              <motion.path
                d="M10 47C5.8 55 5.8 65 10 73"
                className="brand-logo-stroke"
                strokeWidth="3"
                strokeLinecap="round"
                initial={{ opacity: 0, x: 3 }}
                animate={{
                  opacity: [0, 0.85, 0, 0.55, 0],
                  x: [3, -3, -7, -3, -7],
                }}
                transition={{
                  duration: 0.95,
                  delay: activeDelay + 0.08,
                  ease: 'easeOut',
                }}
              />
              <motion.path
                d="M110 47C114.2 55 114.2 65 110 73"
                className="brand-logo-stroke"
                strokeWidth="3"
                strokeLinecap="round"
                initial={{ opacity: 0, x: -3 }}
                animate={{
                  opacity: [0, 0.85, 0, 0.55, 0],
                  x: [-3, 3, 7, 3, 7],
                }}
                transition={{
                  duration: 0.95,
                  delay: activeDelay + 0.08,
                  ease: 'easeOut',
                }}
              />
            </>
          )}

          {/* Main blue bell silhouette with crisp person cutout */}
          <g mask={`url(#${maskId})`} className="brand-logo-fill">
            <circle cx="60" cy="17.5" r="8" />
            <path d={BELL_BODY_PATH} />
          </g>

          {/* Blue clapper swings slightly out of phase for realistic bell motion */}
          <motion.path
            d={CLAPPER_PATH}
            className="brand-logo-fill"
            style={{ transformOrigin: '60px 88px' }}
            initial={{ rotate: 0 }}
            animate={
              shouldAnimate
                ? {
                    rotate: [0, 11, -11, 8, -5, 3, -1, 0],
                  }
                : { rotate: 0 }
            }
            transition={
              shouldAnimate
                ? {
                    duration: 1.12,
                    delay: activeDelay + 0.06,
                    ease: 'easeInOut',
                  }
                : undefined
            }
          />
        </svg>
      </motion.div>

      {showLabel && (
        <span
          className="text-title"
          style={{
            fontSize: 'var(--text-title)',
            fontWeight: 'var(--weight-strong)',
            letterSpacing: 'var(--tracking-title)',
            lineHeight: 1.12,
          }}
        >
          ID <span style={{ color: 'var(--color-blue)' }}>Alerts</span>
        </span>
      )}
    </div>
  );
}
