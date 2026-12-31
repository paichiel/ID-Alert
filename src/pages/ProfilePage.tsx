import { useEffect, useState, UIEvent } from 'react';
import {
  Bell,
  Lock,
  LogOut,
  Moon,
  ScanFace,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import {
  BottomSheet,
  Button,
  CollapsingHeader,
  GroupedList,
  GroupedRow,
  Switch,
} from '../components';
import {
  hashPin,
  isBiometricAvailable,
  registerBiometricCredential,
} from '../lib/appLock';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import { signOutUser } from '../services/authService';

function getDisplayInfo(name?: string | null, email?: string | null) {
  const displayEmail = email?.trim() || '';
  const emailPrefix = displayEmail.split('@')[0]?.trim();
  const fullName = name?.trim() || emailPrefix || 'ID Alerts User';
  const parts = fullName.split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : fullName.slice(0, 2).toUpperCase();
  return { fullName, displayEmail, initials };
}

export function ProfilePage() {
  const {
    theme,
    toggleTheme,
    authUser,
    setAuthUser,
    appLockConfig,
    updateAppLockConfig,
    lockApp,
    documents,
    showToast,
  } = useAppStore();
  const navigate = useNavigate();

  const [scrollTop, setScrollTop] = useState(0);
  const [bioAvailable, setBioAvailable] = useState(false);

  const [pinSheetOpen, setPinSheetOpen] = useState(false);
  const [pinValue, setPinValue] = useState('');
  const [confirmPinValue, setConfirmPinValue] = useState('');
  const [pinError, setPinError] = useState('');
  const [savingPin, setSavingPin] = useState(false);

  const [signOutSheetOpen, setSignOutSheetOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    void isBiometricAvailable().then(setBioAvailable);
  }, []);

  const { fullName, displayEmail, initials } = getDisplayInfo(
    authUser?.displayName,
    authUser?.email
  );

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const handleToggleAppLock = (checked: boolean) => {
    if (checked) {
      setPinValue('');
      setConfirmPinValue('');
      setPinError('');
      setPinSheetOpen(true);
    } else {
      updateAppLockConfig({
        enabled: false,
        pinHash: null,
        pinSalt: null,
        biometricEnabled: false,
        credentialId: null,
      });
      showToast('App lock turned off');
    }
  };

  const handleSavePin = async () => {
    setPinError('');
    if (!/^\d{4}$/.test(pinValue)) {
      setPinError('Enter a 4-digit PIN.');
      return;
    }
    if (pinValue !== confirmPinValue) {
      setPinError('PINs don’t match.');
      return;
    }

    setSavingPin(true);
    try {
      const { pinHash, pinSalt } = await hashPin(pinValue);
      updateAppLockConfig({
        ...appLockConfig,
        enabled: true,
        pinHash,
        pinSalt,
      });
      setPinSheetOpen(false);
      showToast('App lock enabled');
    } finally {
      setSavingPin(false);
    }
  };

  const handleToggleBiometric = async (checked: boolean) => {
    if (!appLockConfig.enabled) return;

    if (!checked) {
      updateAppLockConfig({
        ...appLockConfig,
        biometricEnabled: false,
        credentialId: null,
      });
      showToast('Face ID unlock turned off');
      return;
    }

    const credentialId = await registerBiometricCredential(displayEmail);
    if (credentialId) {
      updateAppLockConfig({
        ...appLockConfig,
        biometricEnabled: true,
        credentialId,
      });
      showToast('Face ID unlock enabled');
    } else {
      showToast('Could not enable Face ID on this browser.');
    }
  };

  const handleSignOut = async () => {
    triggerHaptic(8);
    setSigningOut(true);
    try {
      await signOutUser();
      setAuthUser(null);
      setSignOutSheetOpen(false);
      navigate(ROUTES.login, { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      <div className="screen-scroll" onScroll={handleScroll}>
        <CollapsingHeader title="Profile" scrollTop={scrollTop} />

        <div
          className="screen-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-24)',
          }}
        >
          {/* User identity header card */}
          <section
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-16)',
              padding: 'var(--space-16)',
              backgroundColor: 'var(--color-bg-secondary)',
              borderRadius: 'var(--radius-group)',
            }}
          >
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: '50%',
                overflow: 'hidden',
                flexShrink: 0,
                backgroundColor: 'var(--color-blue)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 'var(--text-section)',
                fontWeight: 'var(--weight-strong)',
              }}
            >
              {authUser?.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt={fullName}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                initials
              )}
            </div>

            <div style={{ minWidth: 0, flex: 1 }}>
              <p
                className="text-body"
                style={{
                  fontWeight: 'var(--weight-strong)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {fullName}
              </p>
              {displayEmail && (
                <p
                  className="text-caption"
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginTop: 2,
                  }}
                >
                  {displayEmail}
                </p>
              )}
              <p className="text-caption tabular-nums" style={{ marginTop: 2 }}>
                {documents.length} saved {documents.length === 1 ? 'ID' : 'IDs'}
              </p>
            </div>
          </section>

          {/* Preferences */}
          <GroupedList header="Preferences">
            <GroupedRow
              title="Reminder Settings"
              subtitle="Timing, email, and push alerts"
              leading={
                <Bell size={18} strokeWidth={1.5} color="var(--color-blue)" />
              }
              showChevron
              onClick={() => navigate(ROUTES.reminderSettings)}
            />
            <GroupedRow
              title="Dark mode"
              subtitle={theme === 'dark' ? 'On' : 'Off'}
              leading={
                <Moon size={18} strokeWidth={1.5} color="var(--color-blue)" />
              }
              isLast
              trailing={
                <Switch
                  checked={theme === 'dark'}
                  ariaLabel="Toggle dark mode"
                  onChange={() => toggleTheme()}
                />
              }
            />
          </GroupedList>

          {/* Security / App Lock */}
          <GroupedList
            header="Security"
            footer="Your IDs and scans are stored privately under your account only. App lock keeps this device protected when opened."
          >
            <GroupedRow
              title="App lock"
              subtitle="Require a 4-digit PIN to open"
              leading={
                <Lock size={18} strokeWidth={1.5} color="var(--color-blue)" />
              }
              isLast={!appLockConfig.enabled}
              trailing={
                <Switch
                  checked={appLockConfig.enabled}
                  ariaLabel="Enable app lock"
                  onChange={handleToggleAppLock}
                />
              }
            />

            {appLockConfig.enabled && (
              <>
                {bioAvailable && (
                  <GroupedRow
                    title="Face ID / Biometrics"
                    subtitle="Unlock with your device sensor"
                    leading={
                      <ScanFace
                        size={18}
                        strokeWidth={1.5}
                        color="var(--color-blue)"
                      />
                    }
                    trailing={
                      <Switch
                        checked={appLockConfig.biometricEnabled}
                        ariaLabel="Enable Face ID unlock"
                        onChange={(checked) => void handleToggleBiometric(checked)}
                      />
                    }
                  />
                )}

                <GroupedRow
                  title="Change PIN"
                  leading={
                    <ShieldCheck
                      size={18}
                      strokeWidth={1.5}
                      color="var(--color-blue)"
                    />
                  }
                  showChevron
                  onClick={() => {
                    setPinValue('');
                    setConfirmPinValue('');
                    setPinError('');
                    setPinSheetOpen(true);
                  }}
                />

                <GroupedRow
                  title="Lock app now"
                  isLast
                  showChevron
                  onClick={() => {
                    triggerHaptic(8);
                    lockApp();
                  }}
                />
              </>
            )}
          </GroupedList>

          {/* Account */}
          <GroupedList>
            <GroupedRow
              title="Sign out"
              leading={
                <LogOut
                  size={18}
                  strokeWidth={1.5}
                  color="var(--color-status-expired)"
                />
              }
              isLast
              onClick={() => {
                triggerHaptic(6);
                setSignOutSheetOpen(true);
              }}
            />
          </GroupedList>
        </div>
      </div>

      {/* Set / Change 4-digit PIN sheet */}
      <BottomSheet
        open={pinSheetOpen}
        onClose={() => {
          if (!savingPin) setPinSheetOpen(false);
        }}
        title={appLockConfig.enabled ? 'Change PIN' : 'Set a 4-digit PIN'}
        subtitle="Your PIN is hashed locally and never stored in plain text."
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-16)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
            <label htmlFor="pin-new" className="text-caption" style={{ paddingLeft: 4 }}>
              New PIN
            </label>
            <input
              id="pin-new"
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              value={pinValue}
              onChange={(e) => {
                setPinValue(e.target.value.replace(/\D/g, '').slice(0, 4));
                setPinError('');
              }}
              className="tabular-nums"
              style={{
                height: 50,
                padding: '0 var(--space-16)',
                borderRadius: 14,
                border: '1px solid var(--color-divider)',
                backgroundColor: 'var(--color-bg-secondary)',
                color: 'var(--color-text)',
                fontSize: '20px',
                letterSpacing: '0.4em',
                textAlign: 'center',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
            <label htmlFor="pin-confirm" className="text-caption" style={{ paddingLeft: 4 }}>
              Confirm PIN
            </label>
            <input
              id="pin-confirm"
              type="password"
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              value={confirmPinValue}
              onChange={(e) => {
                setConfirmPinValue(e.target.value.replace(/\D/g, '').slice(0, 4));
                setPinError('');
              }}
              className="tabular-nums"
              style={{
                height: 50,
                padding: '0 var(--space-16)',
                borderRadius: 14,
                border: '1px solid var(--color-divider)',
                backgroundColor: 'var(--color-bg-secondary)',
                color: 'var(--color-text)',
                fontSize: '20px',
                letterSpacing: '0.4em',
                textAlign: 'center',
                outline: 'none',
              }}
            />
          </div>

          {pinError && (
            <p
              role="alert"
              style={{
                fontSize: 'var(--text-caption)',
                color: 'var(--color-status-expired)',
                textAlign: 'center',
              }}
            >
              {pinError}
            </p>
          )}

          <div style={{ paddingTop: 'var(--space-8)' }}>
            <Button onClick={handleSavePin} disabled={savingPin}>
              {savingPin ? 'Saving…' : 'Save PIN'}
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Sign out confirmation sheet */}
      <BottomSheet
        open={signOutSheetOpen}
        onClose={() => {
          if (!signingOut) setSignOutSheetOpen(false);
        }}
        title="Sign out?"
        subtitle="You can sign back in anytime with Google or your email and password."
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-16)',
          }}
        >
          <motion.button
            type="button"
            disabled={signingOut}
            whileTap={signingOut ? undefined : { scale: 0.975 }}
            transition={IOS_SPRING}
            onClick={handleSignOut}
            style={{
              width: '100%',
              height: 'var(--button-height)',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--color-status-expired)',
              color: '#FFFFFF',
              fontSize: 'var(--text-body)',
              fontWeight: 'var(--weight-strong)',
              opacity: signingOut ? 0.5 : 1,
            }}
          >
            {signingOut ? 'Signing out…' : 'Sign out'}
          </motion.button>
          <Button
            variant="secondary"
            disabled={signingOut}
            onClick={() => setSignOutSheetOpen(false)}
          >
            Cancel
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
