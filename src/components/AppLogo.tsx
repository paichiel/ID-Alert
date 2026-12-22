import { useId } from 'react';

interface AppLogoProps {
  /** Icon size in pixels */
  size?: number;
  /** Kept for compatibility; logo renders cleanly without distracting split animations */
  ringBell?: boolean;
  /** Kept for compatibility */
  ringDelay?: number;
  /** Show the "ID Alerts" wordmark underneath */
  showLabel?: boolean;
}

const BELL_BODY_PATH =
  'M60 20C39 20 27 33 25.5 54C24.2 71 21 80.5 14 88.2C10.8 91.7 13.3 97.5 18.2 97.5H101.8C106.7 97.5 109.2 91.7 106 88.2C99 80.5 95.8 71 94.5 54C93 33 81 20 60 20Z';

const CLAPPER_PATH =
  'M49 102.5H71C70.4 109.5 65.8 114.2 60 114.2C54.2 114.2 49.6 109.5 49 102.5Z';

/**
 * Official ID Alerts logo:
 * Bold bell silhouette with a person cutout inside and clapper underneath.
 * Adapts automatically: #1F5FE0 blue in light mode, white in dark mode.
 */
export function AppLogo({
  size = 88,
  showLabel = true,
}: AppLogoProps) {
  const rawId = useId();
  const maskId = `id-alerts-mask-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: showLabel ? 'var(--space-16)' : 0,
        userSelect: 'none',
      }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 120 120"
        fill="none"
        role="img"
        aria-label="ID Alerts logo"
        style={{ display: 'block' }}
      >
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="120" height="120" fill="#FFFFFF" />
            <circle cx="60" cy="51" r="15" fill="#000000" />
            <path
              d="M34 99C34 81.5 45.6 70.5 60 70.5C74.4 70.5 86 81.5 86 99V101H34V99Z"
              fill="#000000"
            />
          </mask>
        </defs>
        <g mask={`url(#${maskId})`} className="brand-logo-fill">
          <circle cx="60" cy="17.5" r="8" />
          <path d={BELL_BODY_PATH} />
        </g>
        <path d={CLAPPER_PATH} className="brand-logo-fill" />
      </svg>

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
