import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { deleteObject, getDownloadURL, ref, uploadString } from 'firebase/storage';
import { TimeOfDay } from '../components/WheelTimePicker';
import { addDaysIso, parseIsoDate } from '../lib/dates';
import { getFirebaseApp, getFirebaseDb, getFirebaseStorage } from '../lib/firebase';
import {
  IdDocument,
  ReminderChannel,
  ReminderOffsets,
  ScheduledReminder,
} from '../types/idDocument';
import { AppNotification } from '../types/notification';

export const REMINDER_RULES: {
  key: keyof ReminderOffsets;
  label: string;
  daysBefore: number;
}[] = [
  { key: 'oneMonthBefore', label: '1 month before', daysBefore: 30 },
  { key: 'twoWeeksBefore', label: '2 weeks before', daysBefore: 14 },
  { key: 'fiveDaysBefore', label: '5 days before', daysBefore: 5 },
  { key: 'onExpiryDay', label: 'On expiry day', daysBefore: 0 },
];

export const DEFAULT_TIME_OF_DAY: TimeOfDay = {
  hour: 9,
  minute: 0,
  period: 'AM',
};

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function to24HourTime(time: TimeOfDay): {
  hour24: number;
  minute: number;
  hhmm: string;
} {
  let hour24 = time.hour % 12;
  if (time.period === 'PM') hour24 += 12;
  return {
    hour24,
    minute: time.minute,
    hhmm: `${pad(hour24)}:${pad(time.minute)}`,
  };
}

export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Lagos';
  } catch {
    return 'Africa/Lagos';
  }
}

export function getReminderSubject(idLabel: string, daysBefore: number): string {
  if (daysBefore === 30) return `Your ${idLabel} expires in 1 month`;
  if (daysBefore === 14) return `Your ${idLabel} expires in 2 weeks`;
  if (daysBefore === 5) return `Your ${idLabel} expires in 5 days`;
  if (daysBefore === 0) return `Your ${idLabel} expires today`;
  return `Your ${idLabel} expires in ${daysBefore} days`;
}

export interface BuildRemindersOptions {
  timeOfDay?: TimeOfDay;
  recipientEmail?: string | null;
  now?: Date;
}

/**
 * Builds up to four reminders for an ID at the user's chosen time of day:
 * 30 days before, 14 days before, 5 days before, and on the expiry day.
 * Any reminder date + time already in the past is skipped.
 */
export function buildScheduledReminders(
  idDoc: IdDocument,
  offsets: ReminderOffsets,
  channel: ReminderChannel,
  options: BuildRemindersOptions = {}
): ScheduledReminder[] {
  const expiry = parseIsoDate(idDoc.expiryDate);
  const timeOfDay = options.timeOfDay ?? DEFAULT_TIME_OF_DAY;
  const { hour24, minute, hhmm } = to24HourTime(timeOfDay);
  const now = options.now ?? new Date();
  const timezone = getBrowserTimezone();

  const reminders: ScheduledReminder[] = [];

  for (const rule of REMINDER_RULES) {
    if (!offsets[rule.key]) continue;

    const scheduledFor = addDaysIso(expiry, -rule.daysBefore);
    const scheduledLocal = parseIsoDate(scheduledFor);
    scheduledLocal.setHours(hour24, minute, 0, 0);

    // Skip any reminder date/time that is already in the past
    if (scheduledLocal.getTime() <= now.getTime()) {
      continue;
    }

    reminders.push({
      id: `${idDoc.id}-${rule.key}`,
      idDocumentId: idDoc.id,
      idLabel: idDoc.label,
      offsetKey: rule.key,
      offsetLabel: rule.label,
      daysBefore: rule.daysBefore,
      scheduledFor,
      scheduledTime: hhmm,
      scheduledAt: scheduledLocal.toISOString(),
      timezone,
      subject: getReminderSubject(idDoc.label, rule.daysBefore),
      expiryDate: idDoc.expiryDate,
      recipientEmail: options.recipientEmail?.trim() || null,
      channel,
      sent: false,
      sentAt: null,
    });
  }

  return reminders;
}

/**
 * Converts scheduled future reminders into Upcoming entries for the Notifications page.
 */
export function remindersToUpcomingNotifications(
  reminders: ScheduledReminder[]
): AppNotification[] {
  return reminders
    .filter((r) => !r.sent)
    .map((r) => ({
      id: `upcoming-${r.id}`,
      idDocumentId: r.idDocumentId,
      message: `${r.subject}.`,
      date: r.scheduledFor,
      kind: 'upcoming' as const,
      severity:
        r.daysBefore <= 5 ? 'expired' : r.daysBefore <= 14 ? 'soon' : 'info',
      read: true,
    }));
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) {
      result[key as keyof T] = val as T[keyof T];
    }
  }
  return result;
}

async function uploadImageIfDataUrl(
  uid: string,
  idDocId: string,
  side: 'front' | 'back',
  value?: string | null
): Promise<{ url: string | null; skipped: boolean }> {
  if (!value) return { url: null, skipped: false };
  if (!value.startsWith('data:')) return { url: value, skipped: false };

  const storage = getFirebaseStorage();
  if (!storage) return { url: null, skipped: true };

  // Set short retry timeout so a missing/unconfigured Storage bucket never hangs saving
  try {
    storage.maxUploadRetryTime = 4000;
    const imageRef = ref(storage, `users/${uid}/ids/${idDocId}/${side}.jpg`);
    const uploadPromise = uploadString(imageRef, value, 'data_url').then(() =>
      getDownloadURL(imageRef)
    );
    const timeoutPromise = new Promise<never>((_, reject) => {
      window.setTimeout(() => reject(new Error('STORAGE_TIMEOUT')), 5000);
    });
    const url = await Promise.race([uploadPromise, timeoutPromise]);
    return { url, skipped: false };
  } catch (err) {
    console.warn(`Skipped uploading ${side} ID image:`, err);
    return { url: null, skipped: true };
  }
}

export function mapSaveError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'permission-denied':
      return 'Permission denied (permission-denied). Sign out, sign back in, and try again.';
    case 'unavailable':
      return 'You appear to be offline or the database is unreachable (unavailable).';
    case 'failed-precondition':
      return 'Database is not ready yet (failed-precondition). Please try again in a moment.';
    case 'unauthenticated':
      return 'Your session expired. Please sign in again.';
    case 'invalid-argument':
      return 'Some ID details are invalid (invalid-argument). Please check your dates and fields.';
    default:
      if (error instanceof Error && error.message.toLowerCase().includes('offline')) {
        return 'You appear to be offline. Check your connection and try again.';
      }
      if (code) {
        return `Could not save this ID (${code}). Please try again.`;
      }
      return 'Could not save this ID right now. Please try again.';
  }
}

export interface SaveIdResult {
  savedDoc: IdDocument;
  imagesSkipped: boolean;
}

/**
 * Persists an ID document, its optional front/back scans (Firebase Storage),
 * and replaces its unsent scheduled reminders under users/{uid}/...
 * If Firebase Storage is unavailable or not enabled yet, details & reminders still save.
 */
export async function saveIdToFirebase(
  uid: string,
  idDoc: IdDocument,
  reminders: ScheduledReminder[]
): Promise<SaveIdResult> {
  const db = getFirebaseDb();
  if (!db) return { savedDoc: idDoc, imagesSkipped: false };

  const [frontResult, backResult] = await Promise.all([
    uploadImageIfDataUrl(uid, idDoc.id, 'front', idDoc.frontImage),
    uploadImageIfDataUrl(uid, idDoc.id, 'back', idDoc.backImage),
  ]);

  const savedDoc: IdDocument = {
    ...idDoc,
    frontImage: frontResult.url,
    backImage: backResult.url,
  };

  await setDoc(
    doc(db, 'users', uid, 'ids', idDoc.id),
    stripUndefined({
      ...savedDoc,
      ownerId: uid,
      updatedAt: serverTimestamp(),
    }),
    { merge: true }
  );

  // Sync reminders for this ID (best-effort so a reminder query hiccup never hides a saved ID)
  try {
    const remindersRef = collection(db, 'users', uid, 'reminders');
    const existing = await getDocs(
      query(remindersRef, where('idDocumentId', '==', idDoc.id))
    );
    await Promise.all(
      existing.docs
        .filter((item) => item.data().sent !== true)
        .map((item) => deleteDoc(item.ref))
    );

    await Promise.all(
      reminders.map((reminder) =>
        setDoc(doc(db, 'users', uid, 'reminders', reminder.id), {
          ...reminder,
          ownerId: uid,
          updatedAt: serverTimestamp(),
        })
      )
    );
  } catch (reminderErr) {
    console.warn('ID saved, but reminder sync failed:', reminderErr);
  }

  return {
    savedDoc,
    imagesSkipped: frontResult.skipped || backResult.skipped,
  };
}

/**
 * Replaces all unsent reminders across every ID after global settings change.
 */
export async function syncAllRemindersToFirebase(
  uid: string,
  reminders: ScheduledReminder[]
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const remindersRef = collection(db, 'users', uid, 'reminders');
  const existing = await getDocs(
    query(remindersRef, where('sent', '==', false))
  );
  await Promise.all(existing.docs.map((item) => deleteDoc(item.ref)));

  await Promise.all(
    reminders.map((reminder) =>
      setDoc(doc(db, 'users', uid, 'reminders', reminder.id), {
        ...reminder,
        ownerId: uid,
        updatedAt: serverTimestamp(),
      })
    )
  );
}

/**
 * Persists global reminder preferences on users/{uid} so the backend job can read them.
 */
export async function saveReminderPreferencesToFirebase(
  uid: string,
  email: string | null,
  preferences: {
    phoneEnabled: boolean;
    emailEnabled: boolean;
    offsets: ReminderOffsets;
    timeOfDay: TimeOfDay;
  }
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const { hhmm } = to24HourTime(preferences.timeOfDay);
  await setDoc(
    doc(db, 'users', uid),
    {
      email,
      reminderSettings: {
        ...preferences,
        scheduledTime: hhmm,
        timezone: getBrowserTimezone(),
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Deletes an ID document, its scheduled reminders, related notifications, and scans.
 */
export async function deleteIdFromFirebase(
  uid: string,
  idDocId: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  await deleteDoc(doc(db, 'users', uid, 'ids', idDocId));

  const remindersRef = collection(db, 'users', uid, 'reminders');
  const existingReminders = await getDocs(
    query(remindersRef, where('idDocumentId', '==', idDocId))
  );
  await Promise.all(existingReminders.docs.map((item) => deleteDoc(item.ref)));

  const notificationsRef = collection(db, 'users', uid, 'notifications');
  const existingNotifications = await getDocs(
    query(notificationsRef, where('idDocumentId', '==', idDocId))
  );
  await Promise.all(existingNotifications.docs.map((item) => deleteDoc(item.ref)));

  const storage = getFirebaseStorage();
  if (storage) {
    await Promise.allSettled([
      deleteObject(ref(storage, `users/${uid}/ids/${idDocId}/front.jpg`)),
      deleteObject(ref(storage, `users/${uid}/ids/${idDocId}/back.jpg`)),
    ]);
  }
}

const MAX_IDS_FETCH = 100;
const MAX_REMINDERS_FETCH = 400;
const MAX_NOTIFICATIONS_FETCH = 100;

/**
 * Loads the signed-in user's saved IDs, reminders, and recent notifications from Firestore.
 * Queries are bounded to protect read quotas and keep initial load fast as history grows.
 */
export async function fetchUserDataFromFirebase(uid: string): Promise<{
  ids: IdDocument[];
  reminders: ScheduledReminder[];
  notifications: AppNotification[];
}> {
  const db = getFirebaseDb();
  if (!db) return { ids: [], reminders: [], notifications: [] };

  const [idsSnap, remindersSnap, notificationsSnap] = await Promise.all([
    getDocs(query(collection(db, 'users', uid, 'ids'), limit(MAX_IDS_FETCH))),
    getDocs(
      query(
        collection(db, 'users', uid, 'reminders'),
        limit(MAX_REMINDERS_FETCH)
      )
    ),
    getDocs(
      query(
        collection(db, 'users', uid, 'notifications'),
        orderBy('date', 'desc'),
        limit(MAX_NOTIFICATIONS_FETCH)
      )
    ),
  ]);

  const ids = idsSnap.docs.map((d) => d.data() as IdDocument);
  const reminders = remindersSnap.docs.map((d) => d.data() as ScheduledReminder);
  const notifications = notificationsSnap.docs.map(
    (d) => d.data() as AppNotification
  );

  return { ids, reminders, notifications };
}

/**
 * Marks a persisted notification as read in Firestore.
 */
export async function markNotificationReadInFirebase(
  uid: string,
  notificationId: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || notificationId.startsWith('upcoming-')) return;
  await updateDoc(doc(db, 'users', uid, 'notifications', notificationId), {
    read: true,
  });
}

/**
 * Marks all persisted unread notifications as read in Firestore using atomic batches.
 */
export async function markAllNotificationsReadInFirebase(
  uid: string,
  notificationIds: string[]
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const persistedIds = notificationIds.filter(
    (nid) => !nid.startsWith('upcoming-')
  );
  const CHUNK_SIZE = 400;
  for (let i = 0; i < persistedIds.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    for (const nid of persistedIds.slice(i, i + CHUNK_SIZE)) {
      batch.update(doc(db, 'users', uid, 'notifications', nid), { read: true });
    }
    await batch.commit();
  }
}

/**
 * Deletes a persisted notification from Firestore.
 */
export async function deleteNotificationFromFirebase(
  uid: string,
  notificationId: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db || notificationId.startsWith('upcoming-')) return;
  await deleteDoc(doc(db, 'users', uid, 'notifications', notificationId));
}

/**
 * Calls the deployed Firebase HTTPS Callable function sendTestReminderEmail.
 */
export async function sendTestReminderEmail(recipientEmail: string): Promise<void> {
  const app = getFirebaseApp();
  if (!app) {
    throw new Error('FIREBASE_NOT_CONFIGURED');
  }
  const functions = getFunctions(app);
  const fn = httpsCallable<{ email: string }, { ok: boolean }>(
    functions,
    'sendTestReminderEmail'
  );
  await fn({ email: recipientEmail });
}
