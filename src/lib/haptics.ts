/**
 * Light haptic-style feedback on switches and buttons.
 * Uses Vibration API when supported (mobile devices), safely no-ops otherwise.
 */
export function triggerHaptic(durationMs = 8): void {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(durationMs);
    }
  } catch {
    // Ignore on browsers that restrict vibration
  }
}

export const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 34,
  mass: 0.9,
};

export const IOS_SHEET_SPRING = {
  type: 'spring' as const,
  stiffness: 360,
  damping: 36,
  mass: 1,
};
