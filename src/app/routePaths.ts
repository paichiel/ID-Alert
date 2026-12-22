import type { TabKey } from '../components/TabBar';

export const ROUTES = {
  splash: '/splash',
  login: '/login',
  home: '/home',
  myIds: '/my-ids',
  addId: '/add-id',
  idDetail: (id: string) => `/ids/${id}`,
  editId: (id: string) => `/ids/${id}/edit`,
  notifications: '/notifications',
  reminderSettings: '/reminder-settings',
  profile: '/profile',
} as const;

/**
 * Only top-level tab routes show the bottom tab bar on mobile.
 */
export const TAB_ROUTE_MAP: Record<string, TabKey> = {
  [ROUTES.home]: 'home',
  [ROUTES.myIds]: 'my-ids',
  [ROUTES.notifications]: 'notifications',
  [ROUTES.profile]: 'profile',
};
