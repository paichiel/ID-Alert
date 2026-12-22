import { ExpiryStatus } from '../types/idDocument';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDaysIso(base: Date, days: number): string {
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return toIsoDate(next);
}

export function daysUntil(isoDate: string): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = parseIsoDate(isoDate);
  return Math.round((target.getTime() - today.getTime()) / MS_PER_DAY);
}

export function getExpiryStatus(isoDate: string): ExpiryStatus {
  const days = daysUntil(isoDate);
  if (days <= 5) return 'expired';
  if (days <= 30) return 'expiring-soon';
  return 'valid';
}

export interface ExpiryBadgeInfo {
  status: ExpiryStatus;
  label: string;
  textColor: string;
  bgColor: string;
}

/**
 * Badge thresholds:
 * - more than 30 days: green (#34C759)
 * - 30 days or less (6–30): orange (#FF9500)
 * - 5 days or less or expired: red (#FF3B30)
 */
export function getExpiryBadge(isoDate: string): ExpiryBadgeInfo {
  const days = daysUntil(isoDate);

  if (days < 0) {
    const ago = Math.abs(days);
    return {
      status: 'expired',
      label: `Expired ${ago}d ago`,
      textColor: 'var(--color-status-expired)',
      bgColor: 'rgba(255, 59, 48, 0.12)',
    };
  }
  if (days === 0) {
    return {
      status: 'expired',
      label: 'Today',
      textColor: 'var(--color-status-expired)',
      bgColor: 'rgba(255, 59, 48, 0.12)',
    };
  }
  if (days <= 5) {
    return {
      status: 'expired',
      label: `${days} ${days === 1 ? 'day' : 'days'} left`,
      textColor: 'var(--color-status-expired)',
      bgColor: 'rgba(255, 59, 48, 0.12)',
    };
  }
  if (days <= 30) {
    return {
      status: 'expiring-soon',
      label: `${days} days left`,
      textColor: 'var(--color-status-soon)',
      bgColor: 'rgba(255, 149, 0, 0.12)',
    };
  }
  return {
    status: 'valid',
    label: `${days} days left`,
    textColor: 'var(--color-status-valid)',
    bgColor: 'rgba(52, 199, 89, 0.12)',
  };
}

export function formatShortDate(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatCardExpiry(isoDate: string): string {
  const date = parseIsoDate(isoDate);
  return date.toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
  });
}

export function describeExpirySentence(label: string, isoDate: string): string {
  const days = daysUntil(isoDate);
  const lower = label.toLowerCase();

  if (days < 0) {
    const ago = Math.abs(days);
    return `Your ${lower} expired ${ago} ${ago === 1 ? 'day' : 'days'} ago.`;
  }
  if (days === 0) {
    return `Your ${lower} expires today.`;
  }
  if (days === 1) {
    return `Your ${lower} expires tomorrow.`;
  }
  return `Your ${lower} expires in ${days} days.`;
}

export function describeExpiryShort(isoDate: string): string {
  const days = daysUntil(isoDate);
  if (days < 0) {
    const ago = Math.abs(days);
    return `Expired ${ago} ${ago === 1 ? 'day' : 'days'} ago`;
  }
  if (days === 0) return 'Expires today';
  if (days === 1) return 'Expires tomorrow';
  if (days <= 60) return `Expires in ${days} days`;
  const months = Math.round(days / 30);
  if (months < 18) return `Expires in ${months} months`;
  const years = Math.round(days / 365);
  return `Expires in ${years} years`;
}

export function maskIdNumber(value: string): string {
  const visible = value.slice(-4);
  const maskedCount = Math.max(4, value.length - 4);
  const dots = '•'.repeat(Math.min(maskedCount, 6));
  return `${dots} ${visible}`;
}
