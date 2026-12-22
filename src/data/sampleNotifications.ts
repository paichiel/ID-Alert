import { addDaysIso } from '../lib/dates';
import { AppNotification } from '../types/notification';

const today = new Date();

/**
 * Sample notifications aligned with the Nigerian sample IDs.
 * Dates are computed relative to today so Upcoming and Past stay accurate.
 */
export const SAMPLE_NOTIFICATIONS: AppNotification[] = [
  // Upcoming reminders
  {
    id: 'notif-passport-5d',
    idDocumentId: 'id-passport',
    message: 'Your Passport expires in 5 days.',
    date: addDaysIso(today, 7),
    kind: 'upcoming',
    severity: 'expired',
    read: false,
  },
  {
    id: 'notif-passport-day',
    idDocumentId: 'id-passport',
    message: 'Your Passport expires today.',
    date: addDaysIso(today, 12),
    kind: 'upcoming',
    severity: 'expired',
    read: false,
  },
  {
    id: 'notif-licence-1m',
    idDocumentId: 'id-licence',
    message: 'Your Driver’s Licence expires in 1 month.',
    date: addDaysIso(today, 244),
    kind: 'upcoming',
    severity: 'soon',
    read: true,
  },

  // Past notifications
  {
    id: 'notif-passport-2w',
    idDocumentId: 'id-passport',
    message: 'Your Passport expires in 2 weeks.',
    date: addDaysIso(today, -2),
    kind: 'past',
    severity: 'soon',
    read: false,
  },
  {
    id: 'notif-work-expired',
    idDocumentId: 'id-work',
    message: 'Your Work ID expired 18 days ago.',
    date: addDaysIso(today, -18),
    kind: 'past',
    severity: 'expired',
    read: true,
  },
  {
    id: 'notif-passport-1m',
    idDocumentId: 'id-passport',
    message: 'Your Passport expires in 1 month.',
    date: addDaysIso(today, -18),
    kind: 'past',
    severity: 'info',
    read: true,
  },
];
