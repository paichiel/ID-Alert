/**
 * App Lock helper:
 * - Stores a SHA-256 salted hash of the user's 4-digit PIN (never plain text).
 * - Optionally checks device biometric support (Face ID / Touch ID / Windows Hello)
 *   using WebAuthn platform authenticators.
 */

const LOCK_SETTINGS_KEY = 'id_alerts_app_lock_v1';

export interface AppLockConfig {
  enabled: boolean;
  pinHash: string | null;
  pinSalt: string | null;
  biometricEnabled: boolean;
  credentialId: string | null;
}

const DEFAULT_LOCK_CONFIG: AppLockConfig = {
  enabled: false,
  pinHash: null,
  pinSalt: null,
  biometricEnabled: false,
  credentialId: null,
};

export function loadAppLockConfig(): AppLockConfig {
  try {
    const raw = localStorage.getItem(LOCK_SETTINGS_KEY);
    if (!raw) return DEFAULT_LOCK_CONFIG;
    return { ...DEFAULT_LOCK_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_LOCK_CONFIG;
  }
}

export function saveAppLockConfig(config: AppLockConfig): void {
  try {
    localStorage.setItem(LOCK_SETTINGS_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

function bytesToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes.buffer);
}

export async function hashPin(pin: string, salt?: string): Promise<{
  pinHash: string;
  pinSalt: string;
}> {
  const pinSalt = salt ?? generateSalt();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(`${pinSalt}:${pin}`);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return { pinHash: bytesToHex(digest), pinSalt };
  }
  // Fallback for non-secure contexts
  let hash = 0;
  const input = `${pinSalt}:${pin}`;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return { pinHash: `fb-${Math.abs(hash).toString(16)}`, pinSalt };
}

export async function verifyPin(
  pin: string,
  config: AppLockConfig
): Promise<boolean> {
  if (!config.pinHash || !config.pinSalt) return false;
  const { pinHash } = await hashPin(pin, config.pinSalt);
  return pinHash === config.pinHash;
}

export async function isBiometricAvailable(): Promise<boolean> {
  try {
    if (
      typeof window === 'undefined' ||
      !('PublicKeyCredential' in window) ||
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable !==
        'function'
    ) {
      return false;
    }
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

function bufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Registers a local WebAuthn platform credential for Face ID / Touch ID unlock.
 */
export async function registerBiometricCredential(
  userLabel: string
): Promise<string | null> {
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'ID Alerts' },
        user: {
          id: userId,
          name: userLabel,
          displayName: userLabel,
        },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential?.rawId) return null;
    return bufferToBase64(credential.rawId);
  } catch {
    return null;
  }
}

/**
 * Prompts the device biometric sensor (Face ID / Touch ID / Hello) to unlock.
 */
export async function promptBiometricUnlock(
  credentialId: string
): Promise<boolean> {
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);

    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [
          {
            id: base64ToBytes(credentialId),
            type: 'public-key',
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    });

    return Boolean(assertion);
  } catch {
    return false;
  }
}
