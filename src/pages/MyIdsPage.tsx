import { useMemo, useState, UIEvent } from 'react';
import { AnimatePresence, motion, PanInfo } from 'framer-motion';
import {
  Car,
  Eye,
  EyeOff,
  Globe,
  IdCard as IdCardIcon,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Vote,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import { BottomSheet, Button, CollapsingHeader } from '../components';
import { formatShortDate, getExpiryBadge, maskIdNumber } from '../lib/dates';
import { isFirebaseConfigured } from '../lib/firebase';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import { deleteIdFromFirebase } from '../services/idService';
import {
  ExpiryStatus,
  ID_TYPE_META,
  IdDocument,
  IdType,
  RENEWAL_STATUS_LABELS,
} from '../types/idDocument';

type FilterKey = 'all' | ExpiryStatus;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'valid', label: 'Valid' },
  { key: 'expiring-soon', label: 'Expiring Soon' },
  { key: 'expired', label: 'Expired' },
];

const TYPE_ICONS: Record<IdType, typeof IdCardIcon> = {
  'national-id': ShieldCheck,
  passport: Globe,
  'drivers-licence': Car,
  'voters-card': Vote,
  others: IdCardIcon,
};

const SWIPE_OPEN_X = -148;

interface SwipeableIdCardProps {
  doc: IdDocument;
  isOpen: boolean;
  isNumberRevealed: boolean;
  onToggleReveal: () => void;
  onOpenChange: (open: boolean) => void;
  onOpenDetail: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function SwipeableIdCard({
  doc,
  isOpen,
  isNumberRevealed,
  onToggleReveal,
  onOpenChange,
  onOpenDetail,
  onEdit,
  onDelete,
}: SwipeableIdCardProps) {
  const Icon = TYPE_ICONS[doc.type];
  const meta = ID_TYPE_META[doc.type];
  const badge = getExpiryBadge(doc.expiryDate);

  const badgeLabel = badge.status === 'valid' ? 'Valid' : badge.label;
  const hasRenewalProgress = Boolean(
    doc.renewalStatus && doc.renewalStatus !== 'none'
  );

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.x < -56 || info.velocity.x < -300) {
      triggerHaptic(6);
      onOpenChange(true);
    } else if (info.offset.x > 30 || info.velocity.x > 250) {
      onOpenChange(false);
    } else {
      onOpenChange(isOpen);
    }
  };

  return (
    <div
      style={{
        position: 'relative',
        borderRadius: 'var(--radius-card)',
        overflow: 'hidden',
        backgroundColor: 'var(--color-bg-secondary)',
      }}
    >
      {/* Revealed Edit & Delete actions on the right */}
      <div
        aria-hidden={!isOpen}
        style={{
          position: 'absolute',
          top: 0,
          right: 0,
          bottom: 0,
          width: Math.abs(SWIPE_OPEN_X),
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
        }}
      >
        <button
          type="button"
          tabIndex={isOpen ? 0 : -1}
          aria-label={`Edit ${doc.label}`}
          onClick={() => {
            triggerHaptic(6);
            onOpenChange(false);
            onEdit();
          }}
          style={{
            backgroundColor: 'var(--color-blue)',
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
          <Pencil size={18} strokeWidth={1.5} />
          <span>Edit</span>
        </button>

        <button
          type="button"
          tabIndex={isOpen ? 0 : -1}
          aria-label={`Delete ${doc.label}`}
          onClick={() => {
            triggerHaptic(8);
            onDelete();
          }}
          style={{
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
      </div>

      {/* Foreground draggable card */}
      <motion.div
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: SWIPE_OPEN_X - 12, right: 0 }}
        dragElastic={{ left: 0.12, right: 0.04 }}
        animate={{ x: isOpen ? SWIPE_OPEN_X : 0 }}
        transition={IOS_SPRING}
        onDragEnd={handleDragEnd}
        style={{
          position: 'relative',
          zIndex: 2,
          backgroundColor: 'var(--color-bg)',
          borderRadius: 'var(--radius-card)',
          border: '1px solid var(--color-divider)',
          boxShadow: 'var(--shadow-card)',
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
            onOpenDetail();
          }}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-16)',
            width: '100%',
            padding: 'var(--space-16)',
            textAlign: 'left',
          }}
        >
          {/* Top row: icon, ID name + holder name, status badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: 'var(--space-16)',
              width: '100%',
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
                  width: 44,
                  height: 44,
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
                <div
                  className="text-caption"
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginTop: 2,
                  }}
                >
                  {doc.holderName}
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
                  padding: '5px 10px',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: badge.bgColor,
                  color: badge.textColor,
                  fontSize: 'var(--text-caption)',
                  fontWeight: 'var(--weight-strong)',
                  whiteSpace: 'nowrap',
                }}
              >
                {badgeLabel}
              </span>
              {hasRenewalProgress ? (
                <span
                  style={{
                    fontSize: 'var(--text-caption)',
                    fontWeight: 'var(--weight-strong)',
                    color: 'var(--color-blue)',
                    paddingRight: 2,
                  }}
                >
                  {RENEWAL_STATUS_LABELS[doc.renewalStatus!]}
                </span>
              ) : badge.status === 'expired' ? (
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
              ) : null}
            </div>
          </div>

          {/* Bottom row: masked ID number with tap-to-reveal & expiry date */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-8)',
              width: '100%',
              paddingTop: 'var(--space-8)',
              borderTop: '1px solid var(--color-divider)',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                minWidth: 0,
              }}
            >
              <span
                className="text-caption tabular-nums"
                style={{
                  letterSpacing: '0.04em',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {isNumberRevealed ? doc.idNumber : maskIdNumber(doc.idNumber)}
              </span>
              <span
                role="button"
                tabIndex={0}
                aria-label={
                  isNumberRevealed
                    ? `Hide ${doc.label} number`
                    : `Show ${doc.label} number`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic(6);
                  onToggleReveal();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    triggerHaptic(6);
                    onToggleReveal();
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: 4,
                  color: 'var(--color-blue)',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {isNumberRevealed ? (
                  <EyeOff size={15} strokeWidth={1.5} />
                ) : (
                  <Eye size={15} strokeWidth={1.5} />
                )}
              </span>
            </div>
            <span
              className="text-caption tabular-nums"
              style={{
                color: 'var(--color-text)',
                fontWeight: 'var(--weight-strong)',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              Expires {formatShortDate(doc.expiryDate)}
            </span>
          </div>
        </button>
      </motion.div>
    </div>
  );
}

function EmptyCardsIllustration() {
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
    </svg>
  );
}

export function MyIdsPage() {
  const { authUser, dataLoading, documents, deleteDocument, showToast } =
    useAppStore();
  const navigate = useNavigate();

  const [scrollTop, setScrollTop] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [swipedId, setSwipedId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [deleteTarget, setDeleteTarget] = useState<IdDocument | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return documents.filter((doc) => {
      const badge = getExpiryBadge(doc.expiryDate);
      if (activeFilter !== 'all' && badge.status !== activeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        doc.label.toLowerCase().includes(q) ||
        doc.holderName.toLowerCase().includes(q) ||
        doc.issuer.toLowerCase().includes(q) ||
        doc.idNumber.toLowerCase().includes(q)
      );
    });
  }, [documents, searchQuery, activeFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    triggerHaptic(10);
    setDeleting(true);
    try {
      if (isFirebaseConfigured() && authUser?.uid) {
        await deleteIdFromFirebase(authUser.uid, deleteTarget.id);
      }
      deleteDocument(deleteTarget.id);
      showToast(`${deleteTarget.label} deleted`);
      setDeleteTarget(null);
      setSwipedId(null);
    } catch {
      showToast('Could not delete this ID.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div
        className="screen-scroll"
        onScroll={handleScroll}
        style={{
          paddingBottom:
            'calc(var(--tabbar-height) + env(safe-area-inset-bottom, 0px) + 96px)',
        }}
      >
        <CollapsingHeader title="My IDs" scrollTop={scrollTop} />

        <div
          className="screen-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-16)',
          }}
        >
          {/* Search bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-8)',
              height: 44,
              padding: '0 14px',
              borderRadius: 12,
              backgroundColor: 'var(--color-bg-secondary)',
            }}
          >
            <Search size={18} strokeWidth={1.5} color="var(--color-text-secondary)" />
            <input
              type="search"
              aria-label="Search IDs"
              placeholder="Search name, ID type, or number"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSwipedId(null);
              }}
              style={{
                flex: 1,
                minWidth: 0,
                border: 'none',
                outline: 'none',
                backgroundColor: 'transparent',
                color: 'var(--color-text)',
                fontSize: 'var(--text-body)',
                fontWeight: 'var(--weight-regular)',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  triggerHaptic(4);
                  setSearchQuery('');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  color: 'var(--color-text-secondary)',
                }}
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            )}
          </div>

          {/* Filter chips row */}
          <div
            role="tablist"
            aria-label="Filter IDs by status"
            className="wheel-column"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-8)',
              overflowX: 'auto',
              paddingBottom: 2,
            }}
          >
            {FILTERS.map((filter) => {
              const selected = activeFilter === filter.key;
              return (
                <button
                  key={filter.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    triggerHaptic(6);
                    setActiveFilter(filter.key);
                    setSwipedId(null);
                  }}
                  style={{
                    height: 36,
                    padding: '0 16px',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: selected
                      ? 'var(--color-blue)'
                      : 'var(--color-bg-secondary)',
                    color: selected ? '#FFFFFF' : 'var(--color-text)',
                    fontSize: 'var(--text-caption)',
                    fontWeight: selected
                      ? 'var(--weight-strong)'
                      : 'var(--weight-regular)',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    transition: 'background-color 160ms ease, color 160ms ease',
                  }}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          {/* Subtle hint caption */}
          {filteredDocs.length > 0 && (
            <p className="text-caption" style={{ paddingLeft: 4 }}>
              Swipe left on a card to edit or delete.
            </p>
          )}

          {/* Cards list or empty / loading states */}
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
              <EmptyCardsIllustration />
              <p
                className="text-body"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                No IDs yet. Scan your first one.
              </p>
            </div>
          ) : filteredDocs.length === 0 ? (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 'var(--space-16)',
                padding: 'var(--space-32) var(--space-16)',
                marginTop: 'var(--space-16)',
                textAlign: 'center',
              }}
            >
              <p
                className="text-body"
                style={{ color: 'var(--color-text-secondary)' }}
              >
                No IDs match your search.
              </p>
              <Button
                variant="plain"
                fullWidth={false}
                onClick={() => {
                  setSearchQuery('');
                  setActiveFilter('all');
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="cards-grid">
              <AnimatePresence initial={false}>
                {filteredDocs.map((doc) => (
                  <motion.div
                    key={doc.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                    transition={IOS_SPRING}
                  >
                    <SwipeableIdCard
                      doc={doc}
                      isOpen={swipedId === doc.id}
                      isNumberRevealed={Boolean(revealedIds[doc.id])}
                      onToggleReveal={() =>
                        setRevealedIds((prev) => ({
                          ...prev,
                          [doc.id]: !prev[doc.id],
                        }))
                      }
                      onOpenChange={(open) => setSwipedId(open ? doc.id : null)}
                      onOpenDetail={() => {
                        const isUrgent =
                          getExpiryBadge(doc.expiryDate).status === 'expired';
                        const hasProgress =
                          doc.renewalStatus && doc.renewalStatus !== 'none';
                        navigate(
                          isUrgent && !hasProgress
                            ? `${ROUTES.idDetail(doc.id)}?action=renew`
                            : ROUTES.idDetail(doc.id)
                        );
                      }}
                      onEdit={() => navigate(ROUTES.editId(doc.id))}
                      onDelete={() => setDeleteTarget(doc)}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>
      </div>

      {/* Floating plus button */}
      <motion.button
        type="button"
        className="fab-add-id"
        aria-label="Add new ID"
        whileTap={{ scale: 0.92 }}
        transition={IOS_SPRING}
        onClick={() => {
          triggerHaptic(8);
          navigate(ROUTES.addId);
        }}
        style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          backgroundColor: 'var(--color-blue)',
          color: '#FFFFFF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: 'var(--shadow-card)',
        }}
      >
        <Plus size={24} strokeWidth={1.5} />
      </motion.button>

      {/* Delete confirmation bottom sheet */}
      <BottomSheet
        open={deleteTarget !== null}
        onClose={() => {
          if (!deleting) setDeleteTarget(null);
        }}
        title={deleteTarget ? `Delete ${deleteTarget.label}?` : 'Delete ID?'}
        subtitle="This removes the saved card and its reminders from ID Alerts."
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-16)',
          }}
        >
          <motion.button
            type="button"
            disabled={deleting}
            whileTap={deleting ? undefined : { scale: 0.975 }}
            transition={IOS_SPRING}
            onClick={handleConfirmDelete}
            style={{
              width: '100%',
              height: 'var(--button-height)',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--color-status-expired)',
              color: '#FFFFFF',
              fontSize: 'var(--text-body)',
              fontWeight: 'var(--weight-strong)',
              opacity: deleting ? 0.5 : 1,
            }}
          >
            {deleting ? 'Deleting…' : 'Delete ID'}
          </motion.button>

          <Button
            variant="secondary"
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
