export type IdType =
  | 'national-id'
  | 'passport'
  | 'drivers-licence'
  | 'voters-card'
  | 'others';

export type ExpiryStatus = 'valid' | 'expiring-soon' | 'expired';

export type ReminderChannel = 'phone' | 'email' | 'both';

export type RenewalProgress =
  | 'none'
  | 'in_progress'
  | 'submitted'
  | 'ready_for_pickup';

export type RenewalRegion = 'domestic' | 'diaspora';

export interface ReminderOffsets {
  oneMonthBefore: boolean;
  twoWeeksBefore: boolean;
  fiveDaysBefore: boolean;
  onExpiryDay: boolean;
}

export interface ScheduledReminder {
  id: string;
  idDocumentId: string;
  idLabel: string;
  offsetKey: keyof ReminderOffsets;
  offsetLabel: string;
  daysBefore: number;
  scheduledFor: string; // ISO YYYY-MM-DD
  scheduledTime: string; // 24h HH:mm
  scheduledAt: string; // Full ISO timestamp
  timezone: string;
  subject: string; // e.g. "Your Passport expires in 2 weeks"
  expiryDate: string; // ISO YYYY-MM-DD
  recipientEmail?: string | null;
  channel: ReminderChannel;
  sent: boolean;
  sentAt?: string | null;
}

export interface IdDocument {
  id: string;
  type: IdType;
  label: string;
  holderName: string;
  issuer: string;
  idNumber: string;
  dateOfBirth?: string; // ISO YYYY-MM-DD
  issuedDate: string; // ISO YYYY-MM-DD
  expiryDate: string; // ISO YYYY-MM-DD
  reminderDate: string; // ISO YYYY-MM-DD
  reminderEnabled: boolean;
  reminders?: ReminderOffsets;
  reminderChannel?: ReminderChannel;
  frontImage?: string | null;
  backImage?: string | null;
  notes?: string;
  renewalUrl?: string | null;
  renewalRegion?: RenewalRegion | null;
  renewalStatus?: RenewalProgress;
  renewalReference?: string | null;
  renewalStartedAt?: string | null;
}

export const RENEWAL_STATUS_LABELS: Record<RenewalProgress, string> = {
  none: 'Not started',
  in_progress: 'In progress',
  submitted: 'Submitted',
  ready_for_pickup: 'Ready for pickup',
};

export const DEFAULT_REMINDERS: ReminderOffsets = {
  oneMonthBefore: true,
  twoWeeksBefore: true,
  fiveDaysBefore: true,
  onExpiryDay: true,
};

export const ID_TYPE_META: Record<
  IdType,
  { name: string; colorVar: string; hex: string }
> = {
  'national-id': {
    name: 'National ID',
    colorVar: 'var(--card-national-id)',
    hex: '#1F5FE0',
  },
  passport: {
    name: 'Passport',
    colorVar: 'var(--card-passport)',
    hex: '#0B3D91',
  },
  'drivers-licence': {
    name: 'Driver’s Licence',
    colorVar: 'var(--card-drivers-licence)',
    hex: '#3B82F6',
  },
  'voters-card': {
    name: 'Voter’s Card',
    colorVar: 'var(--card-voters-card)',
    hex: '#0F4C81',
  },
  others: {
    name: 'Other ID',
    colorVar: 'var(--card-others)',
    hex: '#5B7FA8',
  },
};
