import { useId } from 'react';
import { motion } from 'framer-motion';

interface AppLogoProps {
  /** Icon size in pixels */
  size?: number;
  /** Play the creative split-together + bell ring animation (used on Splash) */
  ringBell?: boolean;
  /** Optional delay before the animation sequence begins (seconds) */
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
 * Bold bell silhouette with a person cutout inside and a swinging clapper underneath.
 * On the Splash screen (`ringBell`), the two halves split in and glide together,
 * the clapper rises into place, and the assembled bell gives a crisp welcoming ring.
 */
export function AppLogo({
  size = 104,
  ringBell = false,
  ringDelay = 0.08,
  showLabel = true,
}: AppLogoProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const maskId = `id-alerts-mask-${safeId}`;
  const leftClipId = `id-alerts-left-${safeId}`;
  const rightClipId = `id-alerts-right-${safeId}`;

  const ringStart = ringDelay + 0.72;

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
          position: 'relative',
        }}
        initial={{ rotate: 0 }}
        animate={
          ringBell
            ? {
                rotate: [0, -18, 16, -12, 9, -5, 2, 0],
              }
            : { rotate: 0 }
        }
        transition={
          ringBell
            ? {
                duration: 1.15,
                delay: ringStart,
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

            <clipPath id={leftClipId}>
              <rect x="-4" y="0" width="64.5" height="120" />
            </clipPath>
            <clipPath id={rightClipId}>
              <rect x="59.5" y="0" width="64.5" height="120" />
            </clipPath>
          </defs>

          {/* Subtle flat ring wave arcs (no blur, no glow) */}
          {ringBell && (
            <>
              <motion.path
                d="M11 46C6.5 54 6.5 66 11 74"
                className="brand-logo-stroke"
                strokeWidth="3.2"
                strokeLinecap="round"
                initial={{ opacity: 0, x: 4 }}
                animate={{
                  opacity: [0, 0.9, 0, 0.7, 0],
                  x: [4, -4, -9, -4, -9],
                }}
                transition={{
                  duration: 1.05,
                  delay: ringStart + 0.08,
                  ease: 'easeOut',
                }}
              />
              <motion.path
                d="M109 46C113.5 54 113.5 66 109 74"
                className="brand-logo-stroke"
                strokeWidth="3.2"
                strokeLinecap="round"
                initial={{ opacity: 0, x: -4 }}
                animate={{
                  opacity: [0, 0.9, 0, 0.7, 0],
                  x: [-4, 4, 9, 4, 9],
                }}
                transition={{
                  duration: 1.05,
                  delay: ringStart + 0.08,
                  ease: 'easeOut',
                }}
              />
            </>
          )}

          {ringBell ? (
            /* Split halves slide in and come seamlessly together */
            <>
              <motion.g
                clipPath={`url(#${leftClipId})`}
                initial={{ x: -24, rotate: -7, opacity: 0 }}
                animate={{ x: 0, rotate: 0, opacity: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 240,
                  damping: 22,
                  mass: 0.9,
                  delay: ringDelay,
                }}
                style={{ transformOrigin: '60px 60px' }}
              >
                <g mask={`url(#${maskId})`} className="brand-logo-fill">
                  <circle cx="60" cy="17.5" r="8" />
                  <path d={BELL_BODY_PATH} />
                </g>
              </motion.g>

              <motion.g
                clipPath={`url(#${rightClipId})`}
                initial={{ x: 24, rotate: 7, opacity: 0 }}
                animate={{ x: 0, rotate: 0, opacity: 1 }}
                transition={{
                  type: 'spring',
                  stiffness: 240,
                  damping: 22,
                  mass: 0.9,
                  delay: ringDelay,
                }}
                style={{ transformOrigin: '60px 60px' }}
              >
                <g mask={`url(#${maskId})`} className="brand-logo-fill">
                  <circle cx="60" cy="17.5" r="8" />
                  <path d={BELL_BODY_PATH} />
                </g>
              </motion.g>
            </>
          ) : (
            /* Static calm lockup for Login & App Lock */
            <g mask={`url(#${maskId})`} className="brand-logo-fill">
              <circle cx="60" cy="17.5" r="8" />
              <path d={BELL_BODY_PATH} />
            </g>
          )}

          {/* Clapper rises into place and swings out of phase when ringing */}
          <motion.g
            initial={ringBell ? { y: 20, opacity: 0 } : false}
            animate={{ y: 0, opacity: 1 }}
            transition={
              ringBell
                ? {
                    type: 'spring',
                    stiffness: 260,
                    damping: 20,
                    delay: ringDelay + 0.14,
                  }
                : undefined
            }
          >
            <motion.path
              d={CLAPPER_PATH}
              className="brand-logo-fill"
              style={{ transformOrigin: '60px 88px' }}
              initial={{ rotate: 0 }}
              animate={
                ringBell
                  ? {
                      rotate: [0, 14, -14, 10, -7, 4, -2, 0],
                    }
                  : { rotate: 0 }
              }
              transition={
                ringBell
                  ? {
                      duration: 1.2,
                      delay: ringStart + 0.06,
                      ease: 'easeInOut',
                    }
                  : undefined
              }
            />
          </motion.g>
        </svg>
      </motion.div>

      {showLabel && (
        <motion.span
          className="text-title"
          initial={ringBell ? { opacity: 0, y: 12 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={
            ringBell
              ? {
                  duration: 0.45,
                  delay: ringDelay + 0.42,
                  ease: [0.22, 1, 0.36, 1],
                }
              : undefined
          }
          style={{
            fontSize: 'var(--text-title)',
            fontWeight: 'var(--weight-strong)',
            letterSpacing: 'var(--tracking-title)',
            lineHeight: 1.12,
          }}
        >
          ID Alerts
        </motion.span>
      )}
    </div>
  );
}
