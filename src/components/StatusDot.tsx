import { ExpiryStatus } from '../types/idDocument';

interface StatusDotProps {
  status: ExpiryStatus;
  label?: string;
}

const STATUS_COLOR: Record<ExpiryStatus, string> = {
  valid: 'var(--color-status-valid)',
  'expiring-soon': 'var(--color-status-soon)',
  expired: 'var(--color-status-expired)',
};

const DEFAULT_LABEL: Record<ExpiryStatus, string> = {
  valid: 'Valid',
  'expiring-soon': 'Expiring soon',
  expired: 'Expired',
};

export function StatusDot({ status, label }: StatusDotProps) {
  const color = STATUS_COLOR[status];

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 'var(--space-8)',
        fontSize: 'var(--text-caption)',
        fontWeight: 'var(--weight-regular)',
        color: 'var(--color-text-secondary)',
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 8,
          height: 8,
          borderRadius: '50%',
          backgroundColor: color,
          flexShrink: 0,
        }}
      />
      <span>{label ?? DEFAULT_LABEL[status]}</span>
    </span>
  );
}

export function getStatusColor(status: ExpiryStatus): string {
  return STATUS_COLOR[status];
}
