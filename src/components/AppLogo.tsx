import { useId } from 'react';
import { motion } from 'framer-motion';

interface AppLogoProps {
  /** Icon size in pixels */
  size?: number;
  /** Play the welcoming bell ring/shake animation on mount */
  ringBell?: boolean;
  /** Optional delay before the bell starts shaking (seconds) */
  ringDelay?: number;
  /** Show the "ID Alerts" wordmark underneath */
  showLabel?: boolean;
}

/**
 * Official ID Alerts logo:
 * Bold bell silhouette with a person cutout inside and a swinging clapper underneath.
 * Uses an SVG mask so the cutout stays crisp on light, dark, and coloured backgrounds.
 */
export function AppLogo({
  size = 104,
  ringBell = false,
  ringDelay = 0.45,
  showLabel = true,
}: AppLogoProps) {
  const rawId = useId();
  const maskId = `id-alerts-bell-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 'var(--space-16)',
        userSelect: 'none',
      }}
    >
      <motion.div
        style={{
          width: size,
          height: size,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transformOrigin: '50% 10%',
        }}
        initial={{ rotate: 0 }}
        animate={
          ringBell
            ? {
                rotate: [0, -14, 13, -10, 8, -4, 2, 0],
              }
            : { rotate: 0 }
        }
        transition={
          ringBell
            ? {
                duration: 1.05,
                delay: ringDelay,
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
              {/* Person head cutout */}
              <circle cx="60" cy="51" r="15" fill="#000000" />
              {/* Person shoulders / torso arch cutout */}
              <path
                d="M34 99C34 81.5 45.6 70.5 60 70.5C74.4 70.5 86 81.5 86 99V101H34V99Z"
                fill="#000000"
              />
            </mask>
          </defs>

          {/* Main bell silhouette with person cutout */}
          <g mask={`url(#${maskId})`} className="brand-logo-fill">
            {/* Top knob */}
            <circle cx="60" cy="17.5" r="8" />
            {/* Bell dome + flared skirt */}
            <path d="M60 20C39 20 27 33 25.5 54C24.2 71 21 80.5 14 88.2C10.8 91.7 13.3 97.5 18.2 97.5H101.8C106.7 97.5 109.2 91.7 106 88.2C99 80.5 95.8 71 94.5 54C93 33 81 20 60 20Z" />
          </g>

          {/* Clapper swings slightly out of phase for natural bell motion */}
          <motion.path
            d="M49 102.5H71C70.4 109.5 65.8 114.2 60 114.2C54.2 114.2 49.6 109.5 49 102.5Z"
            className="brand-logo-fill"
            style={{ transformOrigin: '60px 88px' }}
            initial={{ rotate: 0 }}
            animate={
              ringBell
                ? {
                    rotate: [0, 10, -10, 7, -5, 3, -1, 0],
                  }
                : { rotate: 0 }
            }
            transition={
              ringBell
                ? {
                    duration: 1.15,
                    delay: ringDelay + 0.06,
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
          ID Alerts
        </span>
      )}
    </div>
  );
}
