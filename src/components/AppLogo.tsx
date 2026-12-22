import { motion } from 'framer-motion';

interface AppLogoProps {
  /** Icon width in pixels */
  size?: number;
  /** Play the subtle bell ring wiggle on mount */
  ringBell?: boolean;
  /** Optional delay before the bell starts ringing (seconds) */
  ringDelay?: number;
  /** Show the "ID Alerts" wordmark underneath */
  showLabel?: boolean;
}

/**
 * Simple, flat ID Alerts mark: a 16:10 blue ID card with a small bell on its top-right corner.
 * Strictly flat colours (no gradients, no glow, no blur).
 */
export function AppLogo({
  size = 96,
  ringBell = false,
  ringDelay = 0.55,
  showLabel = true,
}: AppLogoProps) {
  const height = Math.round(size * 0.72);
  const bellBadgeSize = Math.round(size * 0.36);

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
      <div
        style={{
          position: 'relative',
          width: size,
          height,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Flat rounded ID card body */}
        <svg
          width={size}
          height={height}
          viewBox="0 0 96 68"
          fill="none"
          aria-hidden="true"
          style={{
            display: 'block',
            boxShadow: 'var(--shadow-card)',
            borderRadius: 16,
          }}
        >
          <rect x="0" y="0" width="96" height="68" rx="16" fill="#1F5FE0" />
          {/* Simple portrait silhouette */}
          <circle cx="26" cy="29" r="7.5" fill="#FFFFFF" />
          <path
            d="M15 49C15 42.9249 19.9249 38 26 38C32.0751 38 37 42.9249 37 49V50H15V49Z"
            fill="#FFFFFF"
          />
          {/* Minimal card text lines */}
          <rect
            x="46"
            y="25"
            width="34"
            height="5"
            rx="2.5"
            fill="#FFFFFF"
            fillOpacity="0.95"
          />
          <rect
            x="46"
            y="36"
            width="24"
            height="4"
            rx="2"
            fill="#FFFFFF"
            fillOpacity="0.72"
          />
          <rect
            x="46"
            y="45"
            width="16"
            height="4"
            rx="2"
            fill="#FFFFFF"
            fillOpacity="0.52"
          />
        </svg>

        {/* Small bell badge on the top-right corner */}
        <div
          style={{
            position: 'absolute',
            top: -Math.round(bellBadgeSize * 0.28),
            right: -Math.round(bellBadgeSize * 0.24),
            width: bellBadgeSize + 6,
            height: bellBadgeSize + 6,
            borderRadius: '50%',
            backgroundColor: 'var(--color-bg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 3,
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              borderRadius: '50%',
              backgroundColor: 'var(--color-blue)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <motion.svg
              width={Math.round(bellBadgeSize * 0.56)}
              height={Math.round(bellBadgeSize * 0.56)}
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              style={{ transformOrigin: '12px 3px' }}
              initial={{ rotate: 0 }}
              animate={
                ringBell
                  ? { rotate: [0, -15, 13, -10, 7, -3, 0] }
                  : { rotate: 0 }
              }
              transition={
                ringBell
                  ? {
                      duration: 0.75,
                      delay: ringDelay,
                      ease: 'easeInOut',
                    }
                  : undefined
              }
            >
              <path
                d="M18 8.5C18 5.18629 15.3137 2.5 12 2.5C8.68629 2.5 6 5.18629 6 8.5C6 15.5 3.5 17 3.5 17H20.5C20.5 17 18 15.5 18 8.5Z"
                fill="#FFFFFF"
              />
              <path
                d="M10.2 19.2C10.5 20.1 11.2 20.7 12 20.7C12.8 20.7 13.5 20.1 13.8 19.2"
                stroke="#FFFFFF"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </motion.svg>
          </div>
        </div>
      </div>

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
