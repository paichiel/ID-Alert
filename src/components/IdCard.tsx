import { ShieldCheck, Globe, Car, Vote, IdCard as IdCardIcon } from 'lucide-react';
import { formatCardExpiry, maskIdNumber } from '../lib/dates';
import { ID_TYPE_META, IdDocument, IdType } from '../types/idDocument';

interface IdCardProps {
  document: IdDocument;
  /** Compact mode for tucked cards in the Wallet stack */
  compact?: boolean;
  /** Whether to show full unmasked ID number */
  revealNumber?: boolean;
  onClick?: () => void;
  className?: string;
}

const TYPE_ICONS: Record<IdType, typeof IdCardIcon> = {
  'national-id': ShieldCheck,
  passport: Globe,
  'drivers-licence': Car,
  'voters-card': Vote,
  others: IdCardIcon,
};

export function IdCard({
  document,
  compact = false,
  revealNumber = false,
  onClick,
  className = '',
}: IdCardProps) {
  const meta = ID_TYPE_META[document.type];
  const Icon = TYPE_ICONS[document.type];
  const displayedNumber = revealNumber
    ? document.idNumber
    : maskIdNumber(document.idNumber);

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={className}
      aria-label={onClick ? `${document.label} for ${document.holderName}` : undefined}
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        width: '100%',
        aspectRatio: '16 / 10',
        borderRadius: 'var(--radius-card)',
        backgroundColor: meta.colorVar,
        color: 'var(--color-white)',
        padding: 'var(--space-24)',
        boxShadow: 'var(--shadow-card)',
        textAlign: 'left',
        position: 'relative',
        overflow: 'hidden',
        border: '1px solid rgba(255, 255, 255, 0.14)',
        cursor: onClick ? 'pointer' : 'default',
        userSelect: 'none',
      }}
    >
      {/* Top strip: ID type in small capitals on the left, thin line icon on the right */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-16)',
          width: '100%',
        }}
      >
        <span
          className="small-caps"
          style={{
            fontSize: 'var(--text-caption)',
            fontWeight: 'var(--weight-strong)',
            lineHeight: 1.2,
            color: 'rgba(255, 255, 255, 0.92)',
          }}
        >
          {document.label}
        </span>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-8)',
            flexShrink: 0,
          }}
        >
          {compact && (
            <span
              className="tabular-nums"
              style={{
                fontSize: 'var(--text-caption)',
                fontWeight: 'var(--weight-regular)',
                color: 'rgba(255, 255, 255, 0.8)',
              }}
            >
              {formatCardExpiry(document.expiryDate)}
            </span>
          )}
          <Icon size={18} strokeWidth={1.5} color="rgba(255, 255, 255, 0.88)" />
        </div>
      </div>

      {/* Middle: holder name and masked number */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-8)',
        }}
      >
        <div
          style={{
            fontSize: 'var(--text-section)',
            fontWeight: 'var(--weight-strong)',
            lineHeight: 1.2,
            letterSpacing: '-0.015em',
            color: 'var(--color-white)',
          }}
        >
          {document.holderName}
        </div>
        <div
          className="tabular-nums"
          style={{
            fontSize: 'var(--text-caption)',
            fontWeight: 'var(--weight-regular)',
            letterSpacing: '0.06em',
            color: 'rgba(255, 255, 255, 0.82)',
          }}
        >
          {displayedNumber}
        </div>
      </div>

      {/* Bottom strip: issuer and expiry date */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'space-between',
          gap: 'var(--space-16)',
          width: '100%',
        }}
      >
        <span
          style={{
            fontSize: 'var(--text-caption)',
            fontWeight: 'var(--weight-regular)',
            color: 'rgba(255, 255, 255, 0.78)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {document.issuer}
        </span>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            flexShrink: 0,
          }}
        >
          <span
            className="small-caps"
            style={{
              fontSize: '11px',
              fontWeight: 'var(--weight-regular)',
              color: 'rgba(255, 255, 255, 0.72)',
              lineHeight: 1.2,
            }}
          >
            Expires
          </span>
          <span
            className="tabular-nums"
            style={{
              fontSize: 'var(--text-caption)',
              fontWeight: 'var(--weight-strong)',
              color: 'var(--color-white)',
              lineHeight: 1.3,
            }}
          >
            {formatCardExpiry(document.expiryDate)}
          </span>
        </div>
      </div>
    </Tag>
  );
}
