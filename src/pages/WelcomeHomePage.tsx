import { useMemo, useState, UIEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Car,
  Globe,
  IdCard as IdCardIcon,
  Loader2,
  Plus,
  ShieldCheck,
  Vote,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import { Button } from '../components';
import {
  daysUntil,
  formatShortDate,
  getExpiryBadge,
} from '../lib/dates';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import { ID_TYPE_META, IdType } from '../types/idDocument';

const TYPE_ICONS: Record<IdType, typeof IdCardIcon> = {
  'national-id': ShieldCheck,
  passport: Globe,
  'drivers-licence': Car,
  'voters-card': Vote,
  others: IdCardIcon,
};

function getDisplayNames(
  fullName: string | null | undefined,
  email: string | null | undefined
): {
  greeting: string;
  initials: string;
} {
  const emailPrefix = email?.split('@')[0]?.trim();
  const safeName = fullName?.trim() || emailPrefix || '';
  if (!safeName) {
    return { greeting: 'Welcome', initials: 'ID' };
  }
  const parts = safeName.split(/\s+/);
  const firstName = parts[0];
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : firstName.slice(0, 2).toUpperCase();
  return { greeting: `Welcome, ${firstName}`, initials };
}

function EmptyIdsIllustration() {
  return (
    <svg
      width="112"
      height="78"
      viewBox="0 0 112 78"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <rect
        x="2"
        y="2"
        width="108"
        height="74"
        rx="16"
        stroke="var(--color-divider-strong)"
        strokeWidth="2"
        strokeDasharray="6 5"
        fill="var(--color-bg-secondary)"
      />
      <circle cx="30" cy="34" r="9" fill="var(--color-divider-strong)" />
      <path
        d="M17 57C17 50.3726 22.3726 45 29 45H31C37.6274 45 43 50.3726 43 57V58H17V57Z"
        fill="var(--color-divider-strong)"
      />
      <rect
        x="54"
        y="29"
        width="38"
        height="6"
        rx="3"
        fill="var(--color-divider-strong)"
      />
      <rect
        x="54"
        y="41"
        width="26"
        height="5"
        rx="2.5"
        fill="var(--color-divider-strong)"
        fillOpacity="0.6"
      />
      <rect
        x="54"
        y="52"
        width="18"
        height="5"
        rx="2.5"
        fill="var(--color-divider-strong)"
        fillOpacity="0.4"
      />
    </svg>
  );
}

export function WelcomeHomePage() {
  const { authUser, dataLoading, documents } = useAppStore();
  const navigate = useNavigate();
  const [scrollTop, setScrollTop] = useState(0);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const { greeting, initials } = getDisplayNames(
    authUser?.displayName,
    authUser?.email
  );

  const stats = useMemo(() => {
    let expiringSoon = 0;
    let expired = 0;
    for (const doc of documents) {
      const days = daysUntil(doc.expiryDate);
      if (days < 0) expired += 1;
      else if (days <= 30) expiringSoon += 1;
    }
    return { total: documents.length, expiringSoon, expired };
  }, [documents]);

  const upcomingThree = useMemo(() => {
    return [...documents]
      .sort((a, b) => daysUntil(a.expiryDate) - daysUntil(b.expiryDate))
      .slice(0, 3);
  }, [documents]);

  const collapsed = scrollTop > 36;

  return (
    <div className="screen-scroll" onScroll={handleScroll}>
      {/* Sticky compact bar when scrolled */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 20,
          height: 'calc(var(--nav-height) + env(safe-area-inset-top, 0px))',
          paddingTop: 'env(safe-area-inset-top, 0px)',
          backgroundColor: 'var(--color-bg)',
          borderBottom: collapsed
            ? '1px solid var(--color-divider)'
            : '1px solid transparent',
          transition: 'border-color 180ms ease',
        }}
      >
        <div
          className="screen-header-inner"
          style={{
            height: '100%',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
            gap: 8,
            alignItems: 'center',
          }}
        >
          <div />
          <span
            style={{
              fontSize: 'var(--text-body)',
              fontWeight: 'var(--weight-strong)',
              color: 'var(--color-text)',
              opacity: collapsed ? 1 : 0,
              transition: 'opacity 180ms ease',
              whiteSpace: 'nowrap',
            }}
          >
            {greeting}
          </span>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            {collapsed && (
              <button
                type="button"
                aria-label="Open profile"
                onClick={() => {
                  triggerHaptic(6);
                  navigate(ROUTES.profile);
                }}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  overflow: 'hidden',
                  backgroundColor: 'var(--color-blue)',
                  color: 'var(--color-white)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '12px',
                  fontWeight: 'var(--weight-strong)',
                }}
              >
                {authUser?.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={greeting}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  initials
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      <div
        className="screen-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-24)',
          paddingTop: 'var(--space-8)',
        }}
      >
        {/* Top greeting with circular profile picture on the right */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-16)',
          }}
        >
          <h1 className="text-title" style={{ minWidth: 0 }}>
            {greeting}
          </h1>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={IOS_SPRING}
            aria-label="Open profile"
            onClick={() => {
              triggerHaptic(6);
              navigate(ROUTES.profile);
            }}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              overflow: 'hidden',
              flexShrink: 0,
              backgroundColor: 'var(--color-blue)',
              color: 'var(--color-white)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 'var(--text-caption)',
              fontWeight: 'var(--weight-strong)',
              letterSpacing: '0.02em',
            }}
          >
            {authUser?.photoURL ? (
              <img
                src={authUser.photoURL}
                alt={greeting}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              initials
            )}
          </motion.button>
        </div>

        {dataLoading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-8)',
              padding: 'var(--space-32) 0',
              color: 'var(--color-text-secondary)',
            }}
          >
            <Loader2 size={18} strokeWidth={1.5} className="spinner" />
            <span className="text-caption">Loading your IDs…</span>
          </div>
        ) : documents.length === 0 ? (
          /* Friendly empty state */
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-24)',
              padding: 'var(--space-32) var(--space-16)',
              textAlign: 'center',
              marginTop: 'var(--space-16)',
            }}
          >
            <EmptyIdsIllustration />
            <p className="text-body" style={{ color: 'var(--color-text-secondary)' }}>
              No IDs yet. Scan your first one.
            </p>
          </div>
        ) : (
          <>
            {/* Summary card with three numbers */}
            <section
              aria-label="ID summary"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                backgroundColor: 'var(--color-bg-secondary)',
                borderRadius: 'var(--radius-group)',
                padding: 'var(--space-16) 0',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  borderRight: '1px solid var(--color-divider)',
                  padding: '0 var(--space-8)',
                }}
              >
                <span
                  className="text-section tabular-nums"
                  style={{ color: 'var(--color-text)' }}
                >
                  {stats.total}
                </span>
                <span className="text-caption">Total IDs</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  borderRight: '1px solid var(--color-divider)',
                  padding: '0 var(--space-8)',
                }}
              >
                <span
                  className="text-section tabular-nums"
                  style={{
                    color:
                      stats.expiringSoon > 0
                        ? 'var(--color-status-soon)'
                        : 'var(--color-text)',
                  }}
                >
                  {stats.expiringSoon}
                </span>
                <span className="text-caption">Expiring soon</span>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  padding: '0 var(--space-8)',
                }}
              >
                <span
                  className="text-section tabular-nums"
                  style={{
                    color:
                      stats.expired > 0
                        ? 'var(--color-status-expired)'
                        : 'var(--color-text)',
                  }}
                >
                  {stats.expired}
                </span>
                <span className="text-caption">Expired</span>
              </div>
            </section>

            {/* Upcoming Expiries section */}
            <section
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-16)',
              }}
            >
              <h2 className="text-section">Upcoming Expiries</h2>

              <div className="upcoming-grid">
                {upcomingThree.map((doc) => {
                  const Icon = TYPE_ICONS[doc.type];
                  const meta = ID_TYPE_META[doc.type];
                  const badge = getExpiryBadge(doc.expiryDate);
                  const isUrgent = badge.status === 'expired';
                  const hasRenewalProgress =
                    doc.renewalStatus && doc.renewalStatus !== 'none';
                  const targetUrl =
                    isUrgent && !hasRenewalProgress
                      ? `${ROUTES.idDetail(doc.id)}?action=renew`
                      : ROUTES.idDetail(doc.id);

                  return (
                    <motion.button
                      key={doc.id}
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      transition={IOS_SPRING}
                      onClick={() => {
                        triggerHaptic(6);
                        navigate(targetUrl);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 'var(--space-16)',
                        width: '100%',
                        padding: 'var(--space-16)',
                        borderRadius: 'var(--radius-group)',
                        backgroundColor: 'var(--color-bg-secondary)',
                        textAlign: 'left',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--space-16)',
                          minWidth: 0,
                          flex: 1,
                        }}
                      >
                        <div
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 12,
                            backgroundColor: meta.colorVar,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Icon size={20} strokeWidth={1.5} color="#FFFFFF" />
                        </div>

                        <div style={{ minWidth: 0 }}>
                          <div
                            className="text-body"
                            style={{
                              fontWeight: 'var(--weight-strong)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {doc.label}
                          </div>
                          <div className="text-caption tabular-nums" style={{ marginTop: 2 }}>
                            {formatShortDate(doc.expiryDate)}
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-end',
                          gap: 4,
                          flexShrink: 0,
                        }}
                      >
                        <span
                          className="tabular-nums"
                          style={{
                            padding: '6px 10px',
                            borderRadius: 'var(--radius-pill)',
                            backgroundColor: badge.bgColor,
                            color: badge.textColor,
                            fontSize: 'var(--text-caption)',
                            fontWeight: 'var(--weight-strong)',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {badge.label}
                        </span>
                        {isUrgent && !hasRenewalProgress && (
                          <span
                            style={{
                              fontSize: 'var(--text-caption)',
                              fontWeight: 'var(--weight-strong)',
                              color: 'var(--color-blue)',
                              paddingRight: 2,
                            }}
                          >
                            Renew now
                          </span>
                        )}
                        {hasRenewalProgress && (
                          <span
                            style={{
                              fontSize: 'var(--text-caption)',
                              fontWeight: 'var(--weight-strong)',
                              color: 'var(--color-blue)',
                              paddingRight: 2,
                            }}
                          >
                            In progress
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {/* Primary Add New ID button */}
        <div className="home-action-row" style={{ paddingTop: 'var(--space-8)' }}>
          <Button onClick={() => navigate(ROUTES.addId)}>
            <Plus size={20} strokeWidth={1.5} />
            <span>Add New ID</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
