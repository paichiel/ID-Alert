import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '../lib/firebase';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

function toAuthUser(user: User): AuthUser {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
  };
}

export function isAuthReady(): boolean {
  return isFirebaseConfigured();
}

export function mapAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/wrong-password':
      return 'Wrong password. Please try again.';
    case 'auth/user-not-found':
      return 'No account found for that email.';
    case 'auth/invalid-credential':
      return 'Wrong email or password. If you signed up with Google on the web, tap Forgot password? to set a password.';
    case 'auth/email-already-in-use':
      return 'An account already exists with this email.';
    case 'auth/weak-password':
      return 'Use at least 6 characters for your password.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a minute and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google popup. Allow popups or sign in with email and password.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'Google sign-in isn’t supported in this app window. Use email and password instead.';
    case 'auth/web-storage-unsupported':
      return 'Storage is disabled in this browser. Enable cookies/storage and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain isn’t allowed in Firebase yet. Add localhost under Authorized domains.';
    case 'auth/network-request-failed':
      return 'No internet connection. Check your network and try again.';
    case 'auth/internal-error':
      return 'Authentication service had a temporary hiccup. Check your connection and try again.';
    default:
      if (error instanceof Error && error.message === 'FIREBASE_NOT_CONFIGURED') {
        return 'Firebase isn’t connected yet. Add your project keys to .env.local to sign in.';
      }
      if (code) {
        return `Could not sign you in (${code}). Please try again.`;
      }
      return 'Could not sign you in right now. Please try again.';
  }
}

function requireAuth() {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  return auth;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthUser> {
  const auth = requireAuth();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return toAuthUser(credential.user);
}

export async function signUpWithEmail(
  fullName: string,
  email: string,
  password: string
): Promise<AuthUser> {
  const auth = requireAuth();
  const credential = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );
  if (fullName.trim()) {
    await updateProfile(credential.user, { displayName: fullName.trim() });
  }
  return toAuthUser({
    ...credential.user,
    displayName: fullName.trim() || credential.user.displayName,
  } as User);
}

export async function signInWithGoogle(): Promise<AuthUser> {
  const auth = requireAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth, provider);
  return toAuthUser(credential.user);
}

export async function sendResetEmail(email: string): Promise<void> {
  const auth = requireAuth();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export function subscribeToAuthState(
  callback: (user: AuthUser | null) => void
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(auth, (user) => {
    callback(user ? toAuthUser(user) : null);
  });
}
