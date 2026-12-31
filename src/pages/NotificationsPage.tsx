import { useMemo, useState, UIEvent } from 'react';
import { AnimatePresence, motion, PanInfo } from 'framer-motion';
import { AlertCircle, Bell, Clock, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import { CollapsingHeader } from '../components';
import { formatShortDate, getExpiryBadge, parseIsoDate } from '../lib/dates';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import { AppNotification } from '../types/notification';

const SWIPE_DELETE_X = -88;

interface NotificationRowProps {
  item: AppNotification;
  isLast: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onTap: () => void;
  onDelete: () => void;
}

function NotificationRow({
  item,
  isLast,
  isOpen,
  onOpenChange,
  onTap,
  onDelete,
}: NotificationRowProps) {
  const Icon =
    item.severity === 'expired'
      ? AlertCircle
      : item.kind === 'upcoming'
      ? Clock
      : Bell;

  const iconColor =
    item.severity === 'expired'
      ? 'var(--color-status-expired)'
      : item.severity === 'soon'
      ? 'var(--color-status-soon)'
      : 'var(--color-blue)';

  const iconBg =
    item.severity === 'expired'
      ? 'rgba(255, 59, 48, 0.12)'
      : item.severity === 'soon'
      ? 'rgba(255, 149, 0, 0.12)'
      : 'rgba(31, 95, 224, 0.12)';

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -42 || info.velocity.x < -280) {
      triggerHaptic(6);
      onOpenChange(true);
    } else if (info.offset.x > 24 || info.velocity.x > 220) {
      onOpenChange(false);
    } else {
      onOpenChange(isOpen);
    }
  };

  return (
    <div style={{ position: 'relative', overflow: 'hidden' }}>
      {/* Revealed Delete action */}
      <button
        type="button"
        tabIndex={isOpen ? 0 : -1}
        aria-label="Delete notification"
        onClick={() => {
          triggerHaptic(8);
          onDelete();
        }}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          width: Math.abs(SWIPE_DELETE_X),
          backgroundColor: 'var(--color-status-expired)',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          fontSize: 'var(--text-caption)',
          fontWeight: 'var(--weight-strong)',
        }}
      >
        <Trash2 size={18} strokeWidth={1.5} />
        <span>Delete</span>
      </button>

      {/* Draggable row foreground */}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: SWIPE_DELETE_X - 8, right: 0 }}
        dragElastic={{ left: 0.12, right: 0.04 }}
        animate={{ x: isOpen ? SWIPE_DELETE_X : 0 }}
        transition={IOS_SPRING}
        onDragEnd={handleDragEnd}
        style={{
          position: 'relative',
          zIndex: 2,
          backgroundColor: 'var(--color-bg-secondary)',
        }}
      >
        <button
          type="button"
          onClick={() => {
            if (isOpen) {
              onOpenChange(false);
              return;
            }
            triggerHaptic(6);
            onTap();
          }}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-16)',
            width: '100%',
            padding: '14px var(--space-16)',
            textAlign: 'left',
          }}
        >
          {/* Icon badge */}
          <span
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: iconBg,
              color: iconColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Icon size={18} strokeWidth={1.5} />
          </span>

          {/* Message + date */}
          <div style={{ minWidth: 0, flex: 1 }}>
            <p
              className="text-body"
              style={{
                fontWeight: item.read
                  ? 'var(--weight-regular)'
                  : 'var(--weight-strong)',
                lineHeight: 1.35,
              }}
            >
              {item.message}
            </p>
            <p className="text-caption tabular-nums" style={{ marginTop: 2 }}>
              {item.kind === 'upcoming'
                ? `Scheduled for ${formatShortDate(item.date)}`
                : `Sent ${formatShortDate(item.date)}`}
            </p>
          </div>

          {/* Unread blue dot */}
          {!item.read && (
            <span
              aria-label="Unread"
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                backgroundColor: 'var(--color-blue)',
                flexShrink: 0,
              }}
            />
          )}

          {!isLast && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: 68,
                right: 0,
                bottom: 0,
                height: 1,
                backgroundColor: 'var(--color-divider)',
              }}
            />
          )}
        </button>
      </motion.div>
    </div>
  );
}

function EmptyNotificationsIllustration() {
  return (
    <svg
      width="88"
      height="88"
      viewBox="0 0 88 88"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <circle
        cx="44"
        cy="44"
        r="40"
        fill="var(--color-bg-secondary)"
        stroke="var(--color-divider-strong)"
        strokeWidth="1.5"
        strokeDasharray="5 5"
      />
      <path
        d="M54 38C54 32.4772 49.5228 28 44 28C38.4772 28 34 32.4772 34 38C34 49 29 52 29 52H59C59 52 54 49 54 38Z"
        stroke="var(--color-text-secondary)"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M41.2 57.5C41.8 58.9 42.8 59.8 44 59.8C45.2 59.8 46.2 58.9 46.8 57.5"
        stroke="var(--color-text-secondary)"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function NotificationsPage() {
  const {
    documents,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = useAppStore();
  const navigate = useNavigate();

  const [scrollTop, setScrollTop] = useState(0);
  const [swipedId, setSwipedId] = useState<string | null>(null);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const { upcoming, past } = useMemo(() => {
    const byNewest = (a: AppNotification, b: AppNotification) =>
      parseIsoDate(b.date).getTime() - parseIsoDate(a.date).getTime();

    const bySoonest = (a: AppNotification, b: AppNotification) =>
      parseIsoDate(a.date).getTime() - parseIsoDate(b.date).getTime();

    return {
      upcoming: notifications
        .filter((n) => n.kind === 'upcoming')
        .sort(bySoonest),
      past: notifications.filter((n) => n.kind === 'past').sort(byNewest),
    };
  }, [notifications]);

  const handleOpenNotification = (item: AppNotification) => {
    markNotificationRead(item.id);
    const linkedDoc = documents.find((d) => d.id === item.idDocumentId);
    const isUrgent = linkedDoc
      ? getExpiryBadge(linkedDoc.expiryDate).status === 'expired'
      : false;
    const hasProgress =
      linkedDoc?.renewalStatus && linkedDoc.renewalStatus !== 'none';
    navigate(
      isUrgent && !hasProgress
        ? `${ROUTES.idDetail(item.idDocumentId)}?action=renew`
        : ROUTES.idDetail(item.idDocumentId)
    );
  };

  return (
    <div className="screen-scroll" onScroll={handleScroll}>
      <CollapsingHeader
        title="Notifications"
        scrollTop={scrollTop}
        rightAction={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                markAllNotificationsRead();
              }}
              style={{
                fontSize: 'var(--text-caption)',
                fontWeight: 'var(--weight-strong)',
                color: 'var(--color-blue)',
                whiteSpace: 'nowrap',
                padding: '4px 0',
              }}
            >
              Mark all read
            </button>
          ) : undefined
        }
      />

      <div
        className="screen-body"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-24)',
        }}
      >
        {notifications.length === 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 'var(--space-16)',
              padding: 'var(--space-32) var(--space-16)',
              marginTop: 'var(--space-24)',
              textAlign: 'center',
            }}
          >
            <EmptyNotificationsIllustration />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <p className="text-body">No notifications yet.</p>
              <p className="text-caption">
                Reminders will appear here as your ID expiry dates get closer.
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="text-caption" style={{ paddingLeft: 4 }}>
              Swipe left on an alert to delete it.
            </p>

            {upcoming.length > 0 && (
              <section
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-8)',
                }}
              >
                <h2 className="text-section" style={{ paddingLeft: 4 }}>
                  Upcoming
                </h2>
                <div
                  style={{
                    backgroundColor: 'var(--color-bg-secondary)',
                    borderRadius: 'var(--radius-group)',
                    overflow: 'hidden',
                  }}
                >
                  <AnimatePresence initial={false}>
                    {upcoming.map((item, idx) => (
                      <motion.div
                        key={item.id}
                        layout
                        exit={{ opacity: 0, height: 0 }}
                        transition={IOS_SPRING}
                      >
                        <NotificationRow
                          item={item}
                          isLast={idx === upcoming.length - 1}
                          isOpen={swipedId === item.id}
                          onOpenChange={(open) =>
                            setSwipedId(open ? item.id : null)
                          }
                          onTap={() => handleOpenNotification(item)}
                          onDelete={() => {
                            deleteNotification(item.id);
                            setSwipedId(null);
                          }}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            )}

            {past.length > 0 && (
              <section
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-8)',
                }}
              >
                <h2 className="text-section" style={{ paddingLeft: 4 }}>
                  Past
                </h2>
                <div
                  style={{
                    backgroundColor: 'var(--color-bg-secondary)',
                    borderRadius: 'var(--radius-group)',
                    overflow: 'hidden',
                  }}
                >
                  <AnimatePresence initial={false}>
                    {past.map((item, idx) => (
                      <motion.div
                        key={item.id}
                        layout
                        exit={{ opacity: 0, height: 0 }}
                        transition={IOS_SPRING}
                      >
                        <NotificationRow
                          item={item}
                          isLast={idx === past.length - 1}
                          isOpen={swipedId === item.id}
                          onOpenChange={(open) =>
                            setSwipedId(open ? item.id : null)
                          }
                          onTap={() => handleOpenNotification(item)}
                          onDelete={() => {
                            deleteNotification(item.id);
                            setSwipedId(null);
                          }}
                        />
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
