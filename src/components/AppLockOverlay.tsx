import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Delete, ScanFace } from 'lucide-react';
import {
  AppLockConfig,
  promptBiometricUnlock,
  verifyPin,
} from '../lib/appLock';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import { AppLogo } from './AppLogo';

interface AppLockOverlayProps {
  config: AppLockConfig;
  onUnlock: () => void;
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;
const LOCKOUT_STORAGE_KEY = 'id_alerts_pin_lockout_v1';

function loadLockoutState(): { attempts: number; lockedUntil: number } {
  try {
    const raw = localStorage.getItem(LOCKOUT_STORAGE_KEY);
    if (!raw) return { attempts: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as { attempts?: number; lockedUntil?: number };
    return {
      attempts: Number(parsed.attempts) || 0,
      lockedUntil: Number(parsed.lockedUntil) || 0,
    };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
}

function saveLockoutState(attempts: number, lockedUntil: number): void {
  try {
    localStorage.setItem(
      LOCKOUT_STORAGE_KEY,
      JSON.stringify({ attempts, lockedUntil })
    );
  } catch {
    // Ignore storage errors
  }
}

/**
 * Full-screen iPhone-style App Lock overlay supporting 4-digit PIN
 * and optional Face ID / platform biometric unlock.
 */
export function AppLockOverlay({ config, onUnlock }: AppLockOverlayProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shaking, setShaking] = useState(false);
  const [checkingBio, setCheckingBio] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(
    () => loadLockoutState().attempts
  );
  const [lockedUntil, setLockedUntil] = useState(
    () => loadLockoutState().lockedUntil
  );
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lockoutRemainingSec = Math.max(
    0,
    Math.ceil((lockedUntil - nowMs) / 1000)
  );
  const isLockedOut = lockoutRemainingSec > 0;

  useEffect(() => {
    if (!isLockedOut) return;
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockedUntil) {
        setFailedAttempts(0);
        setLockedUntil(0);
        saveLockoutState(0, 0);
        setError('');
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [isLockedOut, lockedUntil]);

  const canUseBiometric = Boolean(
    config.biometricEnabled && config.credentialId
  );

  const handleBiometric = async () => {
    if (!config.credentialId || checkingBio) return;
    setError('');
    setCheckingBio(true);
    try {
      const ok = await promptBiometricUnlock(config.credentialId);
      if (ok) {
        triggerHaptic(8);
        onUnlock();
      } else {
        setError('Could not verify Face ID. Enter your PIN instead.');
      }
    } finally {
      setCheckingBio(false);
    }
  };

  useEffect(() => {
    if (canUseBiometric) {
      void handleBiometric();
    }
    // Run only once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDigit = async (digit: string) => {
    if (pin.length >= 4 || isLockedOut) return;
    triggerHaptic(6);
    setError('');
    const next = pin + digit;
    setPin(next);

    if (next.length === 4) {
      const valid = await verifyPin(next, config);
      if (valid) {
        triggerHaptic(10);
        setFailedAttempts(0);
        setLockedUntil(0);
        saveLockoutState(0, 0);
        onUnlock();
      } else {
        triggerHaptic(24);
        setShaking(true);
        const nextAttempts = failedAttempts + 1;
        if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
          const until = Date.now() + LOCKOUT_MS;
          setFailedAttempts(nextAttempts);
          setLockedUntil(until);
          setNowMs(Date.now());
          saveLockoutState(nextAttempts, until);
          setError(`Too many tries. Wait ${LOCKOUT_MS / 1000} seconds.`);
        } else {
          const left = MAX_FAILED_ATTEMPTS - nextAttempts;
          setFailedAttempts(nextAttempts);
          saveLockoutState(nextAttempts, 0);
          setError(
            `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left before pause.`
          );
        }
        window.setTimeout(() => {
          setShaking(false);
          setPin('');
        }, 380);
      }
    }
  };

  const handleBackspace = () => {
    if (pin.length === 0) return;
    triggerHaptic(4);
    setError('');
    setPin((prev) => prev.slice(0, -1));
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="ID Alerts locked"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      style={{
        position: 'absolute',
        inset: 0,
        zIndex: 100,
        backgroundColor: 'var(--color-bg)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding:
          'calc(var(--space-32) + env(safe-area-inset-top, 0px)) var(--page-margin) calc(var(--space-32) + env(safe-area-inset-bottom, 0px))',
      }}
    >
      {/* Top logo & status */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 'var(--space-16)',
          marginTop: 'var(--space-16)',
        }}
      >
        <AppLogo size={56} showLabel={false} />
        <div style={{ textAlign: 'center' }}>
          <h1 className="text-section">ID Alerts is locked</h1>
          <p className="text-caption" style={{ marginTop: 4 }}>
            Enter your 4-digit PIN to continue.
          </p>
        </div>

        {/* PIN dots */}
        <motion.div
          animate={shaking ? { x: [0, -10, 10, -8, 8, 0] } : { x: 0 }}
          transition={{ duration: 0.32 }}
          style={{
            display: 'flex',
            gap: 'var(--space-16)',
            marginTop: 'var(--space-8)',
          }}
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: '50%',
                  backgroundColor: filled
                    ? 'var(--color-blue)'
                    : 'transparent',
                  border: `1.5px solid ${
                    filled ? 'var(--color-blue)' : 'var(--color-divider-strong)'
                  }`,
                  transition: 'background-color 120ms ease',
                }}
              />
            );
          })}
        </motion.div>

        <p
          role="alert"
          style={{
            minHeight: 18,
            fontSize: 'var(--text-caption)',
            color: 'var(--color-status-expired)',
            textAlign: 'center',
          }}
        >
          {isLockedOut
            ? `Too many tries. Wait ${lockoutRemainingSec}s to try again.`
            : error}
        </p>
      </div>

      {/* Numeric keypad */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 72px)',
          gap: 'var(--space-16)',
          justifyContent: 'center',
        }}
      >
        {KEYPAD.map((digit) => (
          <motion.button
            key={digit}
            type="button"
            disabled={isLockedOut}
            whileTap={isLockedOut ? undefined : { scale: 0.92 }}
            transition={IOS_SPRING}
            onClick={() => void handleDigit(digit)}
            className="tabular-nums"
            style={{
              width: 72,
              height: 72,
              borderRadius: '50%',
              backgroundColor: 'var(--color-bg-secondary)',
              color: 'var(--color-text)',
              fontSize: '26px',
              fontWeight: 'var(--weight-regular)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: isLockedOut ? 0.45 : 1,
            }}
          >
            {digit}
          </motion.button>
        ))}

        {/* Bottom-left: Biometric button if enabled */}
        <div
          style={{
            width: 72,
            height: 72,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {canUseBiometric && (
            <motion.button
              type="button"
              aria-label="Unlock with Face ID"
              whileTap={{ scale: 0.92 }}
              transition={IOS_SPRING}
              disabled={checkingBio}
              onClick={() => void handleBiometric()}
              style={{
                width: 72,
                height: 72,
                borderRadius: '50%',
                color: 'var(--color-blue)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <ScanFace size={26} strokeWidth={1.5} />
            </motion.button>
          )}
        </div>

        <motion.button
          type="button"
          disabled={isLockedOut}
          whileTap={isLockedOut ? undefined : { scale: 0.92 }}
          transition={IOS_SPRING}
          onClick={() => void handleDigit('0')}
          className="tabular-nums"
          style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            backgroundColor: 'var(--color-bg-secondary)',
            color: 'var(--color-text)',
            fontSize: '26px',
            fontWeight: 'var(--weight-regular)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: isLockedOut ? 0.45 : 1,
          }}
        >
          0
        </motion.button>

        <motion.button
          type="button"
          aria-label="Delete digit"
          whileTap={{ scale: 0.92 }}
          transition={IOS_SPRING}
          onClick={handleBackspace}
          style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            color: 'var(--color-text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Delete size={24} strokeWidth={1.5} />
        </motion.button>
      </div>

      <div />
    </motion.div>
  );
}
