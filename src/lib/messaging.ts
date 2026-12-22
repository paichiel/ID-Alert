import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { getFirebaseApp, getFirebaseDb, isFirebaseConfigured } from './firebase';

export type PushPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getPushPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function registerMessagingServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
      scope: '/',
    });
  } catch {
    return null;
  }
}

export interface RequestPushResult {
  permission: PushPermissionState;
  token: string | null;
}

/**
 * Registers the service worker, asks politely via the browser permission prompt,
 * and saves the FCM token under users/{uid}/fcmTokens/{token} when configured.
 */
export async function requestPushNotifications(
  uid?: string | null
): Promise<RequestPushResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { permission: 'unsupported', token: null };
  }

  const registration = await registerMessagingServiceWorker();
  const permission = await Notification.requestPermission();

  if (permission !== 'granted') {
    return { permission, token: null };
  }

  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
  const app = getFirebaseApp();
  if (!app || !isFirebaseConfigured() || !vapidKey) {
    return { permission, token: null };
  }

  try {
    const supported = await isSupported();
    if (!supported) {
      return { permission, token: null };
    }

    const messaging = getMessaging(app);
    const token = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration ?? undefined,
    });

    if (token && uid) {
      const db = getFirebaseDb();
      if (db) {
        const tokenId = token.slice(-32).replace(/[^a-zA-Z0-9_-]/g, '_');
        await setDoc(
          doc(db, 'users', uid, 'fcmTokens', tokenId),
          {
            token,
            platform: 'web',
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    }

    return { permission, token: token || null };
  } catch {
    return { permission, token: null };
  }
}

/**
 * Listens for foreground FCM messages while the app tab is open.
 */
export async function subscribeToForegroundPush(
  callback: (title: string, body: string) => void
): Promise<() => void> {
  const app = getFirebaseApp();
  if (!app || !isFirebaseConfigured()) {
    return () => undefined;
  }

  try {
    const supported = await isSupported();
    if (!supported) return () => undefined;
    const messaging = getMessaging(app);
    return onMessage(messaging, (payload) => {
      const title = payload.notification?.title ?? 'ID Alerts';
      const body = payload.notification?.body ?? 'You have an upcoming ID expiry.';
      callback(title, body);
    });
  } catch {
    return () => undefined;
  }
}
