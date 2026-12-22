export type NotificationKind = 'upcoming' | 'past';
export type NotificationSeverity = 'info' | 'soon' | 'expired';

export interface AppNotification {
  id: string;
  idDocumentId: string;
  message: string;
  date: string; // ISO YYYY-MM-DD (sent date or scheduled date)
  kind: NotificationKind;
  severity: NotificationSeverity;
  read: boolean;
}
