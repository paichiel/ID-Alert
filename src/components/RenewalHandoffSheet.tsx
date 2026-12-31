import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import {
  RenewalPortalInfo,
  openOfficialPortal,
  resolvePortalEndpoint,
} from '../data/renewalPortals';
import { maskIdNumber } from '../lib/dates';
import { triggerHaptic } from '../lib/haptics';
import { IdDocument, RenewalRegion } from '../types/idDocument';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';

interface RenewalHandoffSheetProps {
  open: boolean;
  onClose: () => void;
  document: IdDocument;
  portal: RenewalPortalInfo | null;
  isOnline: boolean;
  onRegionChange?: (region: RenewalRegion) => void;
  onMarkStarted: (region: RenewalRegion) => void;
  onEditLink?: () => void;
}

export function RenewalHandoffSheet({
  open,
  onClose,
  document: doc,
  portal,
  isOnline,
  onRegionChange,
  onMarkStarted,
  onEditLink,
}: RenewalHandoffSheetProps) {
  const [region, setRegion] = useState<RenewalRegion>(
    doc.renewalRegion ?? 'domestic'
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setRegion(doc.renewalRegion ?? 'domestic');
      setCopied(false);
    }
  }, [open, doc.renewalRegion]);

  const hasValidNumber =
    Boolean(doc.idNumber) &&
    doc.idNumber.trim().toLowerCase() !== 'not provided';

  const endpoint = portal ? resolvePortalEndpoint(portal, region) : null;

  const handleCopyNumber = async () => {
    if (!hasValidNumber) return;
    triggerHaptic(6);
    try {
      await navigator.clipboard.writeText(doc.idNumber.trim());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked on older WebViews
    }
  };

  const handleOpenPortal = async () => {
    if (!endpoint || !isOnline) return;
    triggerHaptic(8);
    await openOfficialPortal(endpoint.url);
  };

  const handleSelectRegion = (next: RenewalRegion) => {
    triggerHaptic(6);
    setRegion(next);
    onRegionChange?.(next);
  };

  const primaryToggleLabel =
    doc.type === 'passport' ? 'In Nigeria' : 'Main portal';
  const secondaryToggleLabel = portal?.alternateLabel ?? 'Alternate';

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={`Renew ${doc.label}`}
      subtitle={
        portal
          ? `${portal.agencyName}`
          : 'No official portal linked for this ID yet.'
      }
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-24)',
        }}
      >
        {portal && endpoint ? (
          <>
            {/* Verified domain trust card */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: 'var(--space-16)',
                borderRadius: 'var(--radius-group)',
                backgroundColor: 'var(--color-bg-secondary)',
              }}
            >
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: 'rgba(31, 95, 224, 0.12)',
                  color: 'var(--color-blue)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ShieldCheck size={18} strokeWidth={1.5} />
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p
                  className="text-body"
                  style={{
                    fontWeight: 'var(--weight-strong)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {endpoint.host}
                </p>
                <p className="text-caption" style={{ marginTop: 2 }}>
                  {portal.isCustom
                    ? 'Custom HTTPS link you added · opens safely'
                    : 'Official government portal · opens safely'}
                </p>
              </div>
            </div>

            {/* Optional switcher (Passport domestic/diaspora or NRS/TaxPro Max) */}
            {portal.alternateUrl && (
              <div
                role="radiogroup"
                aria-label="Portal option"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  backgroundColor: 'var(--color-bg-secondary)',
                  borderRadius: 12,
                  padding: 4,
                  gap: 4,
                }}
              >
                {(
                  [
                    { key: 'domestic' as const, label: primaryToggleLabel },
                    { key: 'diaspora' as const, label: secondaryToggleLabel },
                  ]
                ).map((opt) => {
                  const selected = region === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => handleSelectRegion(opt.key)}
                      style={{
                        height: 36,
                        borderRadius: 9,
                        backgroundColor: selected
                          ? 'var(--color-bg)'
                          : 'transparent',
                        color: selected
                          ? 'var(--color-text)'
                          : 'var(--color-text-secondary)',
                        fontSize: 'var(--text-caption)',
                        fontWeight: selected
                          ? 'var(--weight-strong)'
                          : 'var(--weight-regular)',
                        boxShadow: selected
                          ? '0 1px 4px rgba(0, 0, 0, 0.08)'
                          : 'none',
                        transition: 'background-color 160ms ease, color 160ms ease',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick-copy ID number row */}
            {hasValidNumber && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--space-16)',
                  padding: '12px var(--space-16)',
                  borderRadius: 'var(--radius-group)',
                  border: '1px solid var(--color-divider)',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <p className="text-caption">ID number</p>
                  <p
                    className="text-body tabular-nums"
                    style={{
                      fontWeight: 'var(--weight-strong)',
                      letterSpacing: '0.03em',
                      marginTop: 2,
                    }}
                  >
                    {maskIdNumber(doc.idNumber)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void handleCopyNumber();
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    height: 34,
                    padding: '0 14px',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: 'var(--color-bg-secondary)',
                    color: copied ? 'var(--color-status-valid)' : 'var(--color-blue)',
                    fontSize: 'var(--text-caption)',
                    fontWeight: 'var(--weight-strong)',
                    flexShrink: 0,
                  }}
                >
                  {copied ? (
                    <>
                      <Check size={14} strokeWidth={1.5} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} strokeWidth={1.5} />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Before you start checklist */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
              <p className="text-caption" style={{ paddingLeft: 4 }}>
                Before you continue
              </p>
              <div
                style={{
                  borderRadius: 'var(--radius-group)',
                  backgroundColor: 'var(--color-bg-secondary)',
                  padding: 'var(--space-16)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {portal.checklist.map((item) => (
                  <div
                    key={item}
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                    }}
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        backgroundColor: 'var(--color-blue)',
                        marginTop: 7,
                        flexShrink: 0,
                      }}
                    />
                    <p
                      className="text-caption"
                      style={{ color: 'var(--color-text)', lineHeight: 1.45 }}
                    >
                      {item}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {!isOnline && (
              <div
                role="status"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  color: 'var(--color-text-secondary)',
                  fontSize: 'var(--text-caption)',
                }}
              >
                <WifiOff size={14} strokeWidth={1.5} />
                <span>Connect to the internet to open this portal.</span>
              </div>
            )}

            {/* Actions */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-16)',
              }}
            >
              <Button
                onClick={() => {
                  void handleOpenPortal();
                }}
                disabled={!isOnline}
              >
                <span>{portal.actionLabel}</span>
                <ExternalLink size={17} strokeWidth={1.5} />
              </Button>

              {(!doc.renewalStatus || doc.renewalStatus === 'none') && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    triggerHaptic(6);
                    onMarkStarted(region);
                  }}
                >
                  I’ve started this renewal
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="text-body" style={{ color: 'var(--color-text-secondary)' }}>
              Contact {doc.issuer || 'the issuing office'} to renew your{' '}
              {doc.label.toLowerCase()}, or add an HTTPS renewal link in Edit ID.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16)' }}>
              {onEditLink && (
                <Button
                  onClick={() => {
                    triggerHaptic(6);
                    onEditLink();
                  }}
                >
                  Add renewal link
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  triggerHaptic(6);
                  onMarkStarted(region);
                }}
              >
                Track renewal as in progress
              </Button>
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
