import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { TimeOfDay } from '../components/WheelTimePicker';
import { SAMPLE_IDS } from '../data/sampleIds';
import { SAMPLE_NOTIFICATIONS } from '../data/sampleNotifications';
import {
  AppLockConfig,
  loadAppLockConfig,
  saveAppLockConfig,
} from '../lib/appLock';
import { isFirebaseConfigured } from '../lib/firebase';
import { AuthUser, subscribeToAuthState } from '../services/authService';
import {
  buildScheduledReminders,
  deleteNotificationFromFirebase,
  fetchUserDataFromFirebase,
  markAllNotificationsReadInFirebase,
  markNotificationReadInFirebase,
  remindersToUpcomingNotifications,
  saveReminderPreferencesToFirebase,
  syncAllRemindersToFirebase,
} from '../services/idService';
import {
  DEFAULT_REMINDERS,
  IdDocument,
  IdType,
  ReminderChannel,
  ReminderOffsets,
  ScheduledReminder,
} from '../types/idDocument';
import { AppNotification } from '../types/notification';

export type ThemeMode = 'light' | 'dark';

export interface PendingIdDraft {
  type: IdType;
  label: string;
  frontImage: string | null;
  backImage: string | null;
}

export interface GlobalReminderSettings {
  phoneEnabled: boolean;
  emailEnabled: boolean;
  offsets: ReminderOffsets;
  timeOfDay: TimeOfDay;
}

const DEFAULT_REMINDER_SETTINGS: GlobalReminderSettings = {
  phoneEnabled: true,
  emailEnabled: true,
  offsets: { ...DEFAULT_REMINDERS },
  timeOfDay: { hour: 9, minute: 0, period: 'AM' },
};

const SETTINGS_STORAGE_KEY = 'id_alerts_reminder_settings';
const LOCAL_IDS_STORAGE_KEY = 'id_alerts_documents_cache';

function loadReminderSettings(): GlobalReminderSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_REMINDER_SETTINGS;
    return { ...DEFAULT_REMINDER_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_REMINDER_SETTINGS;
  }
}

function loadCachedDocuments(): IdDocument[] {
  if (isFirebaseConfigured()) return [];
  try {
    const raw = localStorage.getItem(LOCAL_IDS_STORAGE_KEY);
    if (!raw) return SAMPLE_IDS;
    const parsed = JSON.parse(raw) as IdDocument[];
    return Array.isArray(parsed) ? parsed : SAMPLE_IDS;
  } catch {
    return SAMPLE_IDS;
  }
}

function resolveChannelFromSettings(
  settings: GlobalReminderSettings
): ReminderChannel {
  if (settings.phoneEnabled && settings.emailEnabled) return 'both';
  if (settings.emailEnabled) return 'email';
  return 'phone';
}

function buildRemindersForAllDocs(
  docs: IdDocument[],
  settings: GlobalReminderSettings,
  email: string | null
): ScheduledReminder[] {
  const defaultChannel = resolveChannelFromSettings(settings);
  return docs.flatMap((doc) => {
    if (!doc.reminderEnabled) return [];
    const offsets = doc.reminders ?? settings.offsets;
    const channel = doc.reminderChannel ?? defaultChannel;
    return buildScheduledReminders(doc, offsets, channel, {
      timeOfDay: settings.timeOfDay,
      recipientEmail: email,
    });
  });
}

function syncUpcomingNotifications(
  currentNotifications: AppNotification[],
  reminders: ScheduledReminder[]
): AppNotification[] {
  const pastItems = currentNotifications.filter((n) => n.kind === 'past');
  const upcomingItems = remindersToUpcomingNotifications(reminders);
  return [...upcomingItems, ...pastItems];
}

interface AppStoreValue {
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  isOnline: boolean;
  authUser: AuthUser | null;
  authLoading: boolean;
  dataLoading: boolean;
  dataError: string | null;
  setAuthUser: (user: AuthUser | null) => void;
  isAuthenticated: boolean;
  setIsAuthenticated: (authenticated: boolean) => void;
  appLockConfig: AppLockConfig;
  isAppLocked: boolean;
  updateAppLockConfig: (next: AppLockConfig) => void;
  unlockApp: () => void;
  lockApp: () => void;
  documents: IdDocument[];
  scheduledReminders: ScheduledReminder[];
  saveDocument: (doc: IdDocument, reminders: ScheduledReminder[]) => void;
  deleteDocument: (id: string) => void;
  notifications: AppNotification[];
  unreadCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  addSentNotification: (notification: AppNotification) => void;
  deleteNotification: (id: string) => void;
  reminderSettings: GlobalReminderSettings;
  updateReminderSettings: (next: GlobalReminderSettings) => void;
  selectedWalletId: string | null;
  setSelectedWalletId: (id: string | null) => void;
  toggleReminder: (id: string, enabled: boolean) => void;
  updateReminderDate: (id: string, isoDate: string) => void;
  pendingDraft: PendingIdDraft | null;
  setPendingDraft: (draft: PendingIdDraft | null) => void;
  toastMessage: string | null;
  showToast: (message: string) => void;
  clearToast: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = localStorage.getItem('id_alerts_theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [appLockConfig, setAppLockConfig] = useState<AppLockConfig>(
    loadAppLockConfig
  );
  const [isAppLocked, setIsAppLocked] = useState<boolean>(() => {
    const initial = loadAppLockConfig();
    return Boolean(initial.enabled && initial.pinHash);
  });

  const [reminderSettings, setReminderSettings] =
    useState<GlobalReminderSettings>(loadReminderSettings);
  const [documents, setDocuments] = useState<IdDocument[]>(loadCachedDocuments);

  const [scheduledReminders, setScheduledReminders] = useState<
    ScheduledReminder[]
  >(() =>
    buildRemindersForAllDocs(loadCachedDocuments(), loadReminderSettings(), null)
  );

  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    if (isFirebaseConfigured()) return [];
    const initialReminders = buildRemindersForAllDocs(
      loadCachedDocuments(),
      loadReminderSettings(),
      null
    );
    return syncUpcomingNotifications(SAMPLE_NOTIFICATIONS, initialReminders);
  });

  const [selectedWalletId, setSelectedWalletId] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<PendingIdDraft | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('id_alerts_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(reminderSettings)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [reminderSettings]);

  // Cache local preview documents safely when Firebase isn't configured
  useEffect(() => {
    if (isFirebaseConfigured()) return;
    try {
      localStorage.setItem(LOCAL_IDS_STORAGE_KEY, JSON.stringify(documents));
    } catch {
      // Ignore quota errors (e.g. very large base64 images)
    }
  }, [documents]);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState((user) => {
      setAuthUser(user);
      setAuthLoading(false);

      if (!isFirebaseConfigured()) return;

      if (!user) {
        setDocuments([]);
        setScheduledReminders([]);
        setNotifications([]);
        setDataError(null);
        return;
      }

      setDataLoading(true);
      setDataError(null);
      void fetchUserDataFromFirebase(user.uid)
        .then(({ ids, reminders, notifications: loadedNotifications }) => {
          setDocuments(ids);
          setScheduledReminders(reminders);
          setNotifications(
            syncUpcomingNotifications(loadedNotifications, reminders)
          );
        })
        .catch(() => {
          setDataError(
            'Couldn’t sync your saved IDs right now. Showing offline data.'
          );
        })
        .finally(() => {
          setDataLoading(false);
        });
    });
    return unsubscribe;
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const clearToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const addSentNotification = useCallback((notification: AppNotification) => {
    setNotifications((prev) => [notification, ...prev]);
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const value = useMemo<AppStoreValue>(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light')),
      isOnline,
      authUser,
      authLoading,
      dataLoading,
      dataError,
      setAuthUser,
      isAuthenticated: Boolean(authUser),
      setIsAuthenticated: (authenticated) => {
        if (!authenticated) setAuthUser(null);
      },
      appLockConfig,
      isAppLocked,
      updateAppLockConfig: (next) => {
        setAppLockConfig(next);
        saveAppLockConfig(next);
        if (!next.enabled) setIsAppLocked(false);
      },
      unlockApp: () => setIsAppLocked(false),
      lockApp: () => {
        if (appLockConfig.enabled && appLockConfig.pinHash) {
          setIsAppLocked(true);
        }
      },
      documents,
      scheduledReminders,
      saveDocument: (nextDoc, reminders) => {
        setDocuments((prev) => {
          const exists = prev.some((d) => d.id === nextDoc.id);
          return exists
            ? prev.map((d) => (d.id === nextDoc.id ? nextDoc : d))
            : [nextDoc, ...prev];
        });
        setScheduledReminders((prev) => {
          const nextReminders = [
            ...prev.filter((r) => r.idDocumentId !== nextDoc.id),
            ...reminders,
          ];
          setNotifications((curr) =>
            syncUpcomingNotifications(curr, nextReminders)
          );
          return nextReminders;
        });
      },
      deleteDocument: (id) => {
        setDocuments((prev) => prev.filter((d) => d.id !== id));
        setScheduledReminders((prev) =>
          prev.filter((r) => r.idDocumentId !== id)
        );
        setNotifications((prev) => prev.filter((n) => n.idDocumentId !== id));
      },
      notifications,
      unreadCount,
      markNotificationRead: (id) => {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, read: true } : n))
        );
        if (isFirebaseConfigured() && authUser?.uid && !id.startsWith('upcoming-')) {
          void markNotificationReadInFirebase(authUser.uid, id).catch(() => undefined);
        }
      },
      markAllNotificationsRead: () => {
        const unreadPastIds = notifications
          .filter((n) => !n.read && n.kind === 'past')
          .map((n) => n.id);
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        if (isFirebaseConfigured() && authUser?.uid && unreadPastIds.length > 0) {
          void markAllNotificationsReadInFirebase(
            authUser.uid,
            unreadPastIds
          ).catch(() => undefined);
        }
      },
      addSentNotification,
      deleteNotification: (id) => {
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        if (isFirebaseConfigured() && authUser?.uid && !id.startsWith('upcoming-')) {
          void deleteNotificationFromFirebase(authUser.uid, id).catch(() => undefined);
        }
      },
      reminderSettings,
      updateReminderSettings: (next) => {
        setReminderSettings(next);

        const nextChannel = resolveChannelFromSettings(next);
        const rebuilt = documents.flatMap((doc) => {
          if (!doc.reminderEnabled) return [];
          return buildScheduledReminders(doc, next.offsets, nextChannel, {
            timeOfDay: next.timeOfDay,
            recipientEmail: authUser?.email ?? null,
          });
        });

        setScheduledReminders(rebuilt);
        setNotifications((curr) => syncUpcomingNotifications(curr, rebuilt));

        if (isFirebaseConfigured() && authUser?.uid) {
          void saveReminderPreferencesToFirebase(
            authUser.uid,
            authUser.email,
            next
          ).catch(() => undefined);
          void syncAllRemindersToFirebase(authUser.uid, rebuilt).catch(
            () => undefined
          );
        }
      },
      selectedWalletId,
      setSelectedWalletId,
      toggleReminder: (id, enabled) => {
        setDocuments((prev) =>
          prev.map((doc) =>
            doc.id === id ? { ...doc, reminderEnabled: enabled } : doc
          )
        );
        if (!enabled) {
          setScheduledReminders((prev) => {
            const nextReminders = prev.filter((r) => r.idDocumentId !== id);
            setNotifications((curr) =>
              syncUpcomingNotifications(curr, nextReminders)
            );
            return nextReminders;
          });
        }
      },
      updateReminderDate: (id, isoDate) =>
        setDocuments((prev) =>
          prev.map((doc) =>
            doc.id === id
              ? { ...doc, reminderDate: isoDate, reminderEnabled: true }
              : doc
          )
        ),
      pendingDraft,
      setPendingDraft,
      toastMessage,
      showToast,
      clearToast,
    }),
    [
      theme,
      isOnline,
      authUser,
      authLoading,
      dataLoading,
      dataError,
      appLockConfig,
      isAppLocked,
      documents,
      scheduledReminders,
      notifications,
      unreadCount,
      reminderSettings,
      selectedWalletId,
      pendingDraft,
      toastMessage,
      addSentNotification,
      showToast,
      clearToast,
    ]
  );

  return (
    <AppStoreContext.Provider value={value}>
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
