import { FormEvent, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import { AppLogo, Button, TextField } from '../components';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import {
  isAuthReady,
  mapAuthError,
  sendResetEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/authService';

type AuthMode = 'login' | 'signup';
type LoadingTarget = 'google' | 'email' | 'reset' | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M21.8 12.23c0-.72-.06-1.42-.18-2.09H12v3.96h5.5a4.71 4.71 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.52Z"
        fill="#FFFFFF"
      />
      <path
        d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.91-1.8-5.72-4.21H2.87v2.64A10 10 0 0 0 12 22Z"
        fill="#FFFFFF"
        fillOpacity="0.88"
      />
      <path
        d="M6.28 13.73a5.98 5.98 0 0 1 0-3.46V7.63H2.87a10 10 0 0 0 0 8.74l3.41-2.64Z"
        fill="#FFFFFF"
        fillOpacity="0.78"
      />
      <path
        d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.99 14.76 2 12 2a10 10 0 0 0-9.13 5.63l3.41 2.64C7.09 7.86 9.34 6.06 12 6.06Z"
        fill="#FFFFFF"
        fillOpacity="0.95"
      />
    </svg>
  );
}

export function LoginPage() {
  const { setAuthUser } = useAppStore();
  const navigate = useNavigate();

  const isNativeApp = Capacitor.isNativePlatform();

  const [mode, setMode] = useState<AuthMode>('login');
  const [showPasswordSection, setShowPasswordSection] = useState(isNativeApp);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [loading, setLoading] = useState<LoadingTarget>(null);
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{
    fullName?: string;
    email?: string;
    password?: string;
    confirmPassword?: string;
  }>({});

  const clearFeedback = () => {
    setFormError('');
    setFormNotice('');
    setFieldErrors({});
  };

  const switchMode = (next: AuthMode) => {
    triggerHaptic(6);
    clearFeedback();
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setMode(next);
  };

  const validateEmailOnly = (): boolean => {
    const trimmed = email.trim();
    if (!trimmed) {
      setFieldErrors((prev) => ({ ...prev, email: 'Enter your email address.' }));
      return false;
    }
    if (!EMAIL_PATTERN.test(trimmed)) {
      setFieldErrors((prev) => ({ ...prev, email: 'Enter a valid email address.' }));
      return false;
    }
    return true;
  };

  const handleGoogleSignIn = async () => {
    clearFeedback();
    setLoading('google');
    try {
      const user = await signInWithGoogle();
      setAuthUser(user);
      navigate(ROUTES.home, { replace: true });
    } catch (error) {
      setFormError(mapAuthError(error));
    } finally {
      setLoading(null);
    }
  };

  const handleRevealPassword = () => {
    triggerHaptic(6);
    clearFeedback();
    setShowPasswordSection(true);
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const emailOk = validateEmailOnly();
    const nextErrors: typeof fieldErrors = {};
    if (!emailOk) {
      nextErrors.email = !email.trim()
        ? 'Enter your email address.'
        : 'Enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Enter your password.';
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setLoading('email');
    try {
      const user = await signInWithEmail(email, password);
      setAuthUser(user);
      navigate(ROUTES.home, { replace: true });
    } catch (error) {
      setFormError(mapAuthError(error));
    } finally {
      setLoading(null);
    }
  };

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    clearFeedback();

    const nextErrors: typeof fieldErrors = {};
    if (!fullName.trim()) {
      nextErrors.fullName = 'Enter your full name.';
    }
    if (!email.trim()) {
      nextErrors.email = 'Enter your email address.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Create a password.';
    } else if (password.length < 6) {
      nextErrors.password = 'Use at least 6 characters.';
    }
    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Confirm your password.';
    } else if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords don’t match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setLoading('email');
    try {
      const user = await signUpWithEmail(fullName, email, password);
      setAuthUser(user);
      navigate(ROUTES.home, { replace: true });
    } catch (error) {
      setFormError(mapAuthError(error));
    } finally {
      setLoading(null);
    }
  };

  const handleForgotPassword = async () => {
    clearFeedback();
    if (!validateEmailOnly()) return;

    setLoading('reset');
    try {
      await sendResetEmail(email);
      setFormNotice(`We sent a reset link to ${email.trim()}.`);
    } catch (error) {
      setFormError(mapAuthError(error));
    } finally {
      setLoading(null);
    }
  };

  const firebaseMissing = !isAuthReady();

  return (
    <div className="screen-scroll" style={{ paddingBottom: 'var(--space-32)' }}>
      <div className="auth-container">
        <div
          className="auth-card"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-32)',
          }}
        >
        {/* Top logo and short line */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 'var(--space-8)',
            paddingTop: 'var(--space-16)',
            textAlign: 'center',
          }}
        >
          <AppLogo size={76} ringBell ringDelay={0.25} interactive showLabel />
          <p
            className="text-body"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            Never miss an ID expiry again.
          </p>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          {mode === 'login' ? (
            <motion.div
              key="login-mode"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={IOS_SPRING}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-24)',
              }}
            >
              {/* Email field first */}
              <TextField
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="chinedu@example.com"
                value={email}
                error={fieldErrors.email}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !showPasswordSection) {
                    e.preventDefault();
                    handleRevealPassword();
                  }
                }}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                  if (formError) setFormError('');
                }}
              />

              {/* Web browser: Google Sign-In first (Recommended) */}
              {!isNativeApp && (
                <>
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 'var(--space-8)',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0 4px',
                      }}
                    >
                      <span className="text-caption">Fastest way to sign in</span>
                      <span
                        style={{
                          fontSize: 'var(--text-caption)',
                          fontWeight: 'var(--weight-strong)',
                          color: 'var(--color-blue)',
                        }}
                      >
                        Recommended
                      </span>
                    </div>

                    <Button
                      onClick={handleGoogleSignIn}
                      disabled={loading !== null}
                      ariaLabel="Continue with Google (Recommended)"
                    >
                      {loading === 'google' ? (
                        <Loader2 size={18} strokeWidth={1.5} className="spinner" />
                      ) : (
                        <GoogleMark />
                      )}
                      <span>
                        {loading === 'google'
                          ? 'Signing in…'
                          : 'Continue with Google'}
                      </span>
                    </Button>
                  </div>

                  {/* Divider */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-16)',
                    }}
                  >
                    <span
                      style={{
                        flex: 1,
                        height: 1,
                        backgroundColor: 'var(--color-divider)',
                      }}
                    />
                    <span className="text-caption">or</span>
                    <span
                      style={{
                        flex: 1,
                        height: 1,
                        backgroundColor: 'var(--color-divider)',
                      }}
                    />
                  </div>
                </>
              )}

              {/* Smaller email & password option */}
              {!showPasswordSection ? (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <Button
                    variant="plain"
                    fullWidth={false}
                    onClick={handleRevealPassword}
                  >
                    <span
                      style={{
                        fontSize: 'var(--text-body)',
                        fontWeight: 'var(--weight-regular)',
                      }}
                    >
                      Log in with email and password
                    </span>
                  </Button>
                </div>
              ) : (
                <motion.form
                  onSubmit={handleEmailLogin}
                  noValidate
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={IOS_SPRING}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-16)',
                  }}
                >
                  <TextField
                    label="Password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    error={fieldErrors.password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          password: undefined,
                        }));
                      }
                      if (formError) setFormError('');
                    }}
                    trailing={
                      <button
                        type="button"
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
                        onClick={() => {
                          triggerHaptic(6);
                          setShowPassword((prev) => !prev);
                        }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: 4,
                          color: 'var(--color-text-secondary)',
                        }}
                      >
                        {showPassword ? (
                          <EyeOff size={18} strokeWidth={1.5} />
                        ) : (
                          <Eye size={18} strokeWidth={1.5} />
                        )}
                      </button>
                    }
                  />

                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      disabled={loading !== null}
                      onClick={handleForgotPassword}
                      style={{
                        fontSize: 'var(--text-caption)',
                        fontWeight: 'var(--weight-strong)',
                        color: 'var(--color-blue)',
                        padding: '4px 0',
                      }}
                    >
                      {loading === 'reset'
                        ? 'Sending link…'
                        : 'Forgot password?'}
                    </button>
                  </div>

                  <Button
                    type="submit"
                    variant={isNativeApp ? 'primary' : 'secondary'}
                    disabled={loading !== null}
                  >
                    {loading === 'email' && (
                      <Loader2
                        size={18}
                        strokeWidth={1.5}
                        className="spinner"
                      />
                    )}
                    <span>{loading === 'email' ? 'Logging in…' : 'Log in'}</span>
                  </Button>

                  {isNativeApp && (
                    <p
                      className="text-caption"
                      style={{ textAlign: 'center', lineHeight: 1.45 }}
                    >
                      Signed up with Google on the web? Enter your email and tap Forgot password? once to create a password for the Android app.
                    </p>
                  )}
                </motion.form>
              )}

              {/* Friendly inline messages */}
              {formError && (
                <p
                  role="alert"
                  style={{
                    fontSize: 'var(--text-caption)',
                    color: 'var(--color-status-expired)',
                    textAlign: 'center',
                  }}
                >
                  {formError}
                </p>
              )}

              {formNotice && (
                <p
                  role="status"
                  style={{
                    fontSize: 'var(--text-caption)',
                    color: 'var(--color-blue)',
                    textAlign: 'center',
                  }}
                >
                  {formNotice}
                </p>
              )}

              {firebaseMissing && !formError && (
                <p
                  className="text-caption"
                  style={{ textAlign: 'center' }}
                >
                  Connect Firebase in .env.local to enable live sign-in.
                </p>
              )}

              {/* Create account link */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 'var(--space-8)',
                  paddingTop: 'var(--space-8)',
                }}
              >
                <span className="text-caption">New to ID Alerts?</span>
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  style={{
                    fontSize: 'var(--text-caption)',
                    fontWeight: 'var(--weight-strong)',
                    color: 'var(--color-blue)',
                  }}
                >
                  Create account
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.form
              key="signup-mode"
              onSubmit={handleCreateAccount}
              noValidate
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={IOS_SPRING}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-16)',
              }}
            >
              <h1 className="text-section" style={{ marginBottom: 'var(--space-8)' }}>
                Create account
              </h1>

              <TextField
                label="Full name"
                type="text"
                autoComplete="name"
                placeholder="Chinedu Okafor"
                value={fullName}
                error={fieldErrors.fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (fieldErrors.fullName) {
                    setFieldErrors((prev) => ({ ...prev, fullName: undefined }));
                  }
                }}
              />

              <TextField
                label="Email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder="chinedu@example.com"
                value={email}
                error={fieldErrors.email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
              />

              <TextField
                label="Password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={password}
                error={fieldErrors.password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                trailing={
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => {
                      triggerHaptic(6);
                      setShowPassword((prev) => !prev);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: 4,
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    {showPassword ? (
                      <EyeOff size={18} strokeWidth={1.5} />
                    ) : (
                      <Eye size={18} strokeWidth={1.5} />
                    )}
                  </button>
                }
              />

              <TextField
                label="Confirm password"
                type={showConfirmPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                value={confirmPassword}
                error={fieldErrors.confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: undefined,
                    }));
                  }
                }}
                trailing={
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    onClick={() => {
                      triggerHaptic(6);
                      setShowConfirmPassword((prev) => !prev);
                    }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: 4,
                      color: 'var(--color-text-secondary)',
                    }}
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={18} strokeWidth={1.5} />
                    ) : (
                      <Eye size={18} strokeWidth={1.5} />
                    )}
                  </button>
                }
              />

              {formError && (
                <p
                  role="alert"
                  style={{
                    fontSize: 'var(--text-caption)',
                    color: 'var(--color-status-expired)',
                    textAlign: 'center',
                  }}
                >
                  {formError}
                </p>
              )}

              <div style={{ paddingTop: 'var(--space-8)' }}>
                <Button type="submit" disabled={loading !== null}>
                  {loading === 'email' && (
                    <Loader2 size={18} strokeWidth={1.5} className="spinner" />
                  )}
                  <span>
                    {loading === 'email' ? 'Creating account…' : 'Create account'}
                  </span>
                </Button>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 'var(--space-8)',
                  paddingTop: 'var(--space-8)',
                }}
              >
                <span className="text-caption">Already have an account?</span>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  style={{
                    fontSize: 'var(--text-caption)',
                    fontWeight: 'var(--weight-strong)',
                    color: 'var(--color-blue)',
                  }}
                >
                  Log in
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
