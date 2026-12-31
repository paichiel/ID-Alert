import { useEffect, useMemo, useRef, useState, UIEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ExternalLink,
  Eye,
  EyeOff,
  Pencil,
  RefreshCw,
  Share,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import {
  BottomSheet,
  Button,
  CollapsingHeader,
  GroupedList,
  GroupedRow,
  IdCard,
  RenewalHandoffSheet,
  TimeOfDay,
  WheelDatePicker,
  formatTimeOfDay,
} from '../components';
import { getRenewalPortal, resolvePortalEndpoint } from '../data/renewalPortals';
import {
  addDaysIso,
  daysUntil,
  formatShortDate,
  getExpiryBadge,
  maskIdNumber,
  parseIsoDate,
  toIsoDate,
} from '../lib/dates';
import { isFirebaseConfigured } from '../lib/firebase';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import {
  buildScheduledReminders,
  deleteIdFromFirebase,
  mapSaveError,
  saveIdToFirebase,
  to24HourTime,
} from '../services/idService';
import {
  DEFAULT_REMINDERS,
  ID_TYPE_META,
  IdDocument,
  RENEWAL_STATUS_LABELS,
  ReminderOffsets,
  RenewalProgress,
  RenewalRegion,
} from '../types/idDocument';

const RENEWAL_PROGRESS_OPTIONS: RenewalProgress[] = [
  'none',
  'in_progress',
  'submitted',
  'ready_for_pickup',
];

const REMINDER_LABELS: {
  key: keyof ReminderOffsets;
  label: string;
  daysBefore: number;
}[] = [
  { key: 'oneMonthBefore', label: '1 month before', daysBefore: 30 },
  { key: 'twoWeeksBefore', label: '2 weeks before', daysBefore: 14 },
  { key: 'fiveDaysBefore', label: '5 days before', daysBefore: 5 },
  { key: 'onExpiryDay', label: 'on expiry day', daysBefore: 0 },
];

function getNextReminderText(doc: IdDocument, timeOfDay: TimeOfDay): string {
  if (!doc.reminderEnabled) return 'Reminders are turned off.';
  const offsets = doc.reminders ?? DEFAULT_REMINDERS;
  const expiry = parseIsoDate(doc.expiryDate);
  const { hour24, minute } = to24HourTime(timeOfDay);
  const now = Date.now();

  const candidates = REMINDER_LABELS.filter((r) => offsets[r.key])
    .map((r) => {
      const dateIso = addDaysIso(expiry, -r.daysBefore);
      const dt = parseIsoDate(dateIso);
      dt.setHours(hour24, minute, 0, 0);
      return { ...r, dateIso, timestamp: dt.getTime() };
    })
    .filter((r) => r.timestamp > now)
    .sort((a, b) => a.timestamp - b.timestamp);

  if (candidates.length === 0) {
    return 'No upcoming reminders left.';
  }

  const next = candidates[0];
  const dayMonth = parseIsoDate(next.dateIso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
  });
  return `Next reminder: ${next.label}, on ${dayMonth} at ${formatTimeOfDay(timeOfDay)}.`;
}

function getCountdownText(isoDate: string): string {
  const days = daysUntil(isoDate);
  if (days < 0) {
    const ago = Math.abs(days);
    return `Expired ${ago} ${ago === 1 ? 'day' : 'days'} ago`;
  }
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function IdDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    authUser,
    isOnline,
    documents,
    reminderSettings,
    saveDocument,
    deleteDocument,
    showToast,
  } = useAppStore();

  const doc = useMemo(
    () => documents.find((d) => d.id === id) ?? null,
    [documents, id]
  );

  const [scrollTop, setScrollTop] = useState(0);
  const [activeSlide, setActiveSlide] = useState<0 | 1>(0);
  const [revealNumber, setRevealNumber] = useState(false);

  const [zoomState, setZoomState] = useState<{
    open: boolean;
    side: 'front' | 'back';
    zoomed: boolean;
  }>({ open: false, side: 'front', zoomed: false });

  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [renewSheetOpen, setRenewSheetOpen] = useState(false);
  const [renewStep, setRenewStep] = useState<'issue' | 'expiry'>('issue');
  const [newIssueDate, setNewIssueDate] = useState('');
  const [newExpiryDate, setNewExpiryDate] = useState('');
  const [renewError, setRenewError] = useState('');
  const [renewing, setRenewing] = useState(false);

  const [portalSheetOpen, setPortalSheetOpen] = useState(false);
  const [statusSheetOpen, setStatusSheetOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<RenewalProgress>('none');
  const [draftReference, setDraftReference] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [revealRef, setRevealRef] = useState(false);

  const carouselRef = useRef<HTMLDivElement | null>(null);

  const renewalPortal = useMemo(
    () => (doc ? getRenewalPortal(doc) : null),
    [doc]
  );

  // Deep link: /ids/:id?action=renew opens the Official Portal Handoff Sheet immediately
  useEffect(() => {
    if (doc && searchParams.get('action') === 'renew') {
      setPortalSheetOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    }
  }, [doc, searchParams, setSearchParams]);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    setActiveSlide(idx >= 1 ? 1 : 0);
  };

  const handleShare = async () => {
    if (!doc) return;
    triggerHaptic(6);
    const summary = `${doc.label}\nName: ${doc.holderName}\nID Number: ${doc.idNumber}\nIssued by: ${doc.issuer}\nExpiry date: ${formatShortDate(doc.expiryDate)}`;

    try {
      if (navigator.share) {
        await navigator.share({ title: doc.label, text: summary });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summary);
        showToast('ID details copied');
      } else {
        showToast('Share isn’t supported on this browser.');
      }
    } catch {
      // User cancelled share sheet
    }
  };

  const handleConfirmDelete = async () => {
    if (!doc) return;
    triggerHaptic(10);
    setDeleting(true);
    try {
      if (isFirebaseConfigured() && authUser?.uid) {
        await deleteIdFromFirebase(authUser.uid, doc.id);
      }
      deleteDocument(doc.id);
      showToast(`${doc.label} deleted`);
      navigate(ROUTES.myIds, { replace: true });
    } catch {
      showToast('Could not delete this ID.');
    } finally {
      setDeleting(false);
    }
  };

  const openRenewSheet = () => {
    if (!doc) return;
    triggerHaptic(6);
    const todayIso = toIsoDate(new Date());
    setNewIssueDate(todayIso);
    setNewExpiryDate(addDaysIso(new Date(), 365 * 5));
    setRenewStep('issue');
    setRenewError('');
    setRenewSheetOpen(true);
  };

  const handleSaveRenewal = async () => {
    if (!doc) return;
    setRenewError('');

    if (parseIsoDate(newExpiryDate).getTime() <= parseIsoDate(newIssueDate).getTime()) {
      setRenewError('New expiry date must be after the new issue date.');
      return;
    }

    triggerHaptic(8);
    setRenewing(true);

    const resetReminders: ReminderOffsets = { ...DEFAULT_REMINDERS };
    const channel = doc.reminderChannel ?? 'both';

    const updatedDoc: IdDocument = {
      ...doc,
      issuedDate: newIssueDate,
      expiryDate: newExpiryDate,
      reminderEnabled: true,
      reminders: resetReminders,
      reminderDate: addDaysIso(parseIsoDate(newExpiryDate), -30),
      renewalStatus: 'none',
      renewalReference: null,
      renewalStartedAt: null,
    };

    const scheduled = buildScheduledReminders(updatedDoc, resetReminders, channel, {
      timeOfDay: reminderSettings.timeOfDay,
      recipientEmail: authUser?.email ?? null,
    });

    try {
      let persisted = updatedDoc;
      let imagesSkipped = false;
      if (isFirebaseConfigured() && authUser?.uid) {
        const result = await saveIdToFirebase(authUser.uid, updatedDoc, scheduled);
        persisted = result.savedDoc;
        imagesSkipped = result.imagesSkipped;
      }
      saveDocument(persisted, scheduled);
      setRenewSheetOpen(false);
      showToast(
        imagesSkipped
          ? 'ID renewed (photos skipped). Reminders reset.'
          : 'ID renewed. Reminders reset.'
      );
    } catch (err) {
      console.error('Failed to renew ID:', err);
      setRenewError(mapSaveError(err));
    } finally {
      setRenewing(false);
    }
  };

  const persistRenewalPatch = async (
    patch: Partial<IdDocument>,
    toastMsg?: string
  ) => {
    if (!doc) return;
    const updatedDoc: IdDocument = { ...doc, ...patch };
    const channel = updatedDoc.reminderChannel ?? 'both';
    const offsets = updatedDoc.reminders ?? DEFAULT_REMINDERS;
    const scheduled = buildScheduledReminders(updatedDoc, offsets, channel, {
      timeOfDay: reminderSettings.timeOfDay,
      recipientEmail: authUser?.email ?? null,
    });
    if (isFirebaseConfigured() && authUser?.uid) {
      await saveIdToFirebase(authUser.uid, updatedDoc, scheduled);
    }
    saveDocument(updatedDoc, scheduled);
    if (toastMsg) showToast(toastMsg);
  };

  const handleMarkRenewalStarted = async (region: RenewalRegion) => {
    try {
      await persistRenewalPatch(
        {
          renewalRegion: region,
          renewalStatus: 'in_progress',
          renewalStartedAt: doc?.renewalStartedAt || toIsoDate(new Date()),
        },
        'Renewal marked in progress'
      );
      setPortalSheetOpen(false);
    } catch (err) {
      showToast(mapSaveError(err));
    }
  };

  const handleRegionChange = (region: RenewalRegion) => {
    void persistRenewalPatch({ renewalRegion: region }).catch(() => undefined);
  };

  const openStatusSheet = () => {
    if (!doc) return;
    triggerHaptic(6);
    setDraftStatus(doc.renewalStatus ?? 'none');
    setDraftReference(doc.renewalReference ?? '');
    setStatusSheetOpen(true);
  };

  const handleSaveRenewalStatus = async () => {
    if (!doc) return;
    triggerHaptic(8);
    setSavingStatus(true);
    try {
      await persistRenewalPatch(
        {
          renewalStatus: draftStatus,
          renewalReference:
            draftStatus === 'none' ? null : draftReference.trim() || null,
          renewalStartedAt:
            draftStatus === 'none'
              ? null
              : doc.renewalStartedAt || toIsoDate(new Date()),
        },
        'Renewal status updated'
      );
      setStatusSheetOpen(false);
    } catch (err) {
      showToast(mapSaveError(err));
    } finally {
      setSavingStatus(false);
    }
  };

  if (!doc) {
    return (
      <div className="screen-scroll">
        <CollapsingHeader
          title="ID Detail"
          scrollTop={0}
          leftAction={
            <button
              type="button"
              onClick={() => navigate(ROUTES.myIds)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                color: 'var(--color-blue)',
                fontSize: 'var(--text-body)',
                marginLeft: -6,
              }}
            >
              <ChevronLeft size={22} strokeWidth={1.5} />
              <span>My IDs</span>
            </button>
          }
        />
        <div
          className="screen-body"
          style={{
            paddingTop: 'var(--space-32)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-16)',
          }}
        >
          <p className="text-body">We couldn’t find that ID.</p>
          <Button onClick={() => navigate(ROUTES.myIds)}>Back to My IDs</Button>
        </div>
      </div>
    );
  }

  const badge = getExpiryBadge(doc.expiryDate);
  const meta = ID_TYPE_META[doc.type];
  const nextReminderText = getNextReminderText(doc, reminderSettings.timeOfDay);
  const currentYear = new Date().getFullYear();
  const renewalStatus: RenewalProgress = doc.renewalStatus ?? 'none';
  const hasRenewalProgress = renewalStatus !== 'none';
  const portalEndpoint = renewalPortal
    ? resolvePortalEndpoint(renewalPortal, doc.renewalRegion ?? 'domestic')
    : null;
  const needsUrgentRenewal =
    badge.status === 'expired' || badge.status === 'expiring-soon';

  return (
    <>
      <div
        className="screen-scroll"
        onScroll={handleScroll}
        style={{
          paddingBottom: 'calc(var(--space-32) + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <CollapsingHeader
          title={doc.label}
          scrollTop={scrollTop}
          leftAction={
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigate(ROUTES.myIds);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
                color: 'var(--color-blue)',
                fontSize: 'var(--text-body)',
                marginLeft: -6,
              }}
            >
              <ChevronLeft size={22} strokeWidth={1.5} />
              <span>My IDs</span>
            </button>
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
          {/* Big countdown card */}
          <section
            aria-label="Expiry countdown"
            style={{
              backgroundColor: 'var(--color-bg-secondary)',
              borderRadius: 'var(--radius-card)',
              padding: 'var(--space-24)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-8)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-16)',
              }}
            >
              <span
                className="small-caps text-caption"
                style={{ fontWeight: 'var(--weight-strong)' }}
              >
                Time remaining
              </span>
              <span
                aria-hidden="true"
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: badge.textColor,
                }}
              />
            </div>

            <p
              className="text-title tabular-nums"
              style={{ color: badge.textColor }}
            >
              {getCountdownText(doc.expiryDate)}
            </p>

            <p className="text-caption" style={{ color: 'var(--color-text-secondary)' }}>
              {hasRenewalProgress
                ? `Renewal ${RENEWAL_STATUS_LABELS[renewalStatus].toLowerCase()}${doc.renewalStartedAt ? ` · started ${formatShortDate(doc.renewalStartedAt)}` : ''}.`
                : nextReminderText}
            </p>

            {needsUrgentRenewal && !hasRenewalProgress && (
              <div style={{ paddingTop: 'var(--space-8)' }}>
                <Button
                  onClick={() => {
                    triggerHaptic(8);
                    setPortalSheetOpen(true);
                  }}
                >
                  <span>
                    {renewalPortal
                      ? badge.status === 'expired'
                        ? 'Renew on official portal'
                        : 'Renew online'
                      : 'Start renewal'}
                  </span>
                  {renewalPortal && <ExternalLink size={17} strokeWidth={1.5} />}
                </Button>
              </div>
            )}
          </section>

          {/* Renewal tracking card when in progress */}
          {hasRenewalProgress && (
            <GroupedList header="Renewal tracking">
              <GroupedRow
                title="Status"
                value={
                  <span style={{ color: 'var(--color-blue)', fontWeight: 'var(--weight-strong)' }}>
                    {RENEWAL_STATUS_LABELS[renewalStatus]}
                  </span>
                }
                showChevron
                onClick={openStatusSheet}
              />
              {doc.renewalReference && (
                <GroupedRow
                  title="Reference"
                  value={
                    revealRef
                      ? doc.renewalReference
                      : maskIdNumber(doc.renewalReference)
                  }
                  trailing={
                    <button
                      type="button"
                      aria-label={revealRef ? 'Hide reference' : 'Show reference'}
                      onClick={() => {
                        triggerHaptic(6);
                        setRevealRef((prev) => !prev);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: 4,
                        color: 'var(--color-blue)',
                      }}
                    >
                      {revealRef ? (
                        <EyeOff size={18} strokeWidth={1.5} />
                      ) : (
                        <Eye size={18} strokeWidth={1.5} />
                      )}
                    </button>
                  }
                />
              )}
              {renewalPortal && portalEndpoint && (
                <GroupedRow
                  title="Official portal"
                  subtitle={portalEndpoint.host}
                  leading={
                    <ShieldCheck size={18} strokeWidth={1.5} color="var(--color-blue)" />
                  }
                  showChevron
                  isLast
                  onClick={() => {
                    triggerHaptic(6);
                    setPortalSheetOpen(true);
                  }}
                />
              )}
            </GroupedList>
          )}

          {/* Swipeable Front & Back scans */}
          <section
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-8)',
            }}
          >
            <div
              ref={carouselRef}
              onScroll={handleCarouselScroll}
              className="wheel-column"
              style={{
                display: 'flex',
                overflowX: 'auto',
                scrollSnapType: 'x mandatory',
                gap: 'var(--space-16)',
              }}
            >
              {/* Front slide */}
              <div
                style={{
                  minWidth: '100%',
                  scrollSnapAlign: 'center',
                }}
              >
                {doc.frontImage ? (
                  <button
                    type="button"
                    aria-label="Zoom front scan"
                    onClick={() => {
                      triggerHaptic(6);
                      setZoomState({ open: true, side: 'front', zoomed: false });
                    }}
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 10',
                      borderRadius: 'var(--radius-card)',
                      overflow: 'hidden',
                      border: '1px solid var(--color-divider)',
                      boxShadow: 'var(--shadow-card)',
                      display: 'block',
                      padding: 0,
                    }}
                  >
                    <img
                      src={doc.frontImage}
                      alt={`${doc.label} front`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>
                ) : (
                  <IdCard
                    document={doc}
                    revealNumber={revealNumber}
                    onClick={() => {
                      triggerHaptic(6);
                      setZoomState({ open: true, side: 'front', zoomed: false });
                    }}
                  />
                )}
              </div>

              {/* Back slide */}
              <div
                style={{
                  minWidth: '100%',
                  scrollSnapAlign: 'center',
                }}
              >
                {doc.backImage ? (
                  <button
                    type="button"
                    aria-label="Zoom back scan"
                    onClick={() => {
                      triggerHaptic(6);
                      setZoomState({ open: true, side: 'back', zoomed: false });
                    }}
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 10',
                      borderRadius: 'var(--radius-card)',
                      overflow: 'hidden',
                      border: '1px solid var(--color-divider)',
                      boxShadow: 'var(--shadow-card)',
                      display: 'block',
                      padding: 0,
                    }}
                  >
                    <img
                      src={doc.backImage}
                      alt={`${doc.label} back`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      setZoomState({ open: true, side: 'back', zoomed: false });
                    }}
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 10',
                      borderRadius: 'var(--radius-card)',
                      backgroundColor: meta.colorVar,
                      color: '#FFFFFF',
                      padding: 'var(--space-24)',
                      boxShadow: 'var(--shadow-card)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      textAlign: 'left',
                    }}
                  >
                    <span
                      className="small-caps text-caption"
                      style={{ color: 'rgba(255, 255, 255, 0.88)', fontWeight: 'var(--weight-strong)' }}
                    >
                      {doc.label} · Back
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span
                        style={{
                          fontSize: 'var(--text-caption)',
                          color: 'rgba(255, 255, 255, 0.78)',
                        }}
                      >
                        No back image uploaded yet.
                      </span>
                      <span
                        style={{
                          fontSize: 'var(--text-caption)',
                          color: 'rgba(255, 255, 255, 0.92)',
                        }}
                      >
                        {doc.issuer}
                      </span>
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* Carousel pagination dots & hint */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0 4px',
              }}
            >
              <span className="text-caption">
                {activeSlide === 0 ? 'Front' : 'Back'} · Tap card to zoom
              </span>
              <div style={{ display: 'flex', gap: 6 }}>
                {[0, 1].map((idx) => (
                  <span
                    key={idx}
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      backgroundColor:
                        activeSlide === idx
                          ? 'var(--color-blue)'
                          : 'var(--color-divider-strong)',
                    }}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Action buttons: Edit, Share, Delete */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 'var(--space-16)',
            }}
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => {
                triggerHaptic(6);
                navigate(ROUTES.editId(doc.id));
              }}
              style={{
                height: 64,
                borderRadius: 'var(--radius-group)',
                backgroundColor: 'var(--color-bg-secondary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                color: 'var(--color-blue)',
                fontSize: 'var(--text-caption)',
                fontWeight: 'var(--weight-strong)',
              }}
            >
              <Pencil size={18} strokeWidth={1.5} />
              <span>Edit</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={handleShare}
              style={{
                height: 64,
                borderRadius: 'var(--radius-group)',
                backgroundColor: 'var(--color-bg-secondary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                color: 'var(--color-blue)',
                fontSize: 'var(--text-caption)',
                fontWeight: 'var(--weight-strong)',
              }}
            >
              <Share size={18} strokeWidth={1.5} />
              <span>Share</span>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => {
                triggerHaptic(8);
                setDeleteSheetOpen(true);
              }}
              style={{
                height: 64,
                borderRadius: 'var(--radius-group)',
                backgroundColor: 'var(--color-bg-secondary)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                color: 'var(--color-status-expired)',
                fontSize: 'var(--text-caption)',
                fontWeight: 'var(--weight-strong)',
              }}
            >
              <Trash2 size={18} strokeWidth={1.5} />
              <span>Delete</span>
            </motion.button>
          </div>

          {/* Saved information grouped list */}
          <GroupedList header="Details">
            <GroupedRow title="ID type" value={doc.label} />
            <GroupedRow title="Name" value={doc.holderName} />
            <GroupedRow
              title="ID number"
              value={revealNumber ? doc.idNumber : maskIdNumber(doc.idNumber)}
              trailing={
                <button
                  type="button"
                  aria-label={revealNumber ? 'Hide ID number' : 'Show ID number'}
                  onClick={() => {
                    triggerHaptic(6);
                    setRevealNumber((prev) => !prev);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: 4,
                    color: 'var(--color-blue)',
                  }}
                >
                  {revealNumber ? (
                    <EyeOff size={18} strokeWidth={1.5} />
                  ) : (
                    <Eye size={18} strokeWidth={1.5} />
                  )}
                </button>
              }
            />
            <GroupedRow
              title="Date of birth"
              value={
                doc.dateOfBirth ? formatShortDate(doc.dateOfBirth) : 'Not added'
              }
            />
            <GroupedRow
              title="Issue date"
              value={formatShortDate(doc.issuedDate)}
            />
            <GroupedRow
              title="Expiry date"
              value={formatShortDate(doc.expiryDate)}
            />
            <GroupedRow title="Issuing authority" value={doc.issuer} />
            <GroupedRow
              title="Notes"
              subtitle={doc.notes || 'No notes added.'}
              isLast={!(!hasRenewalProgress && renewalPortal)}
            />
            {!hasRenewalProgress && renewalPortal && portalEndpoint && (
              <GroupedRow
                title="Renewal portal"
                subtitle={portalEndpoint.host}
                leading={
                  <ShieldCheck size={18} strokeWidth={1.5} color="var(--color-blue)" />
                }
                showChevron
                isLast
                onClick={() => {
                  triggerHaptic(6);
                  setPortalSheetOpen(true);
                }}
              />
            )}
          </GroupedList>

          {/* Renewed button */}
          <Button
            variant={needsUrgentRenewal && !hasRenewalProgress ? 'secondary' : 'primary'}
            onClick={openRenewSheet}
          >
            <RefreshCw size={18} strokeWidth={1.5} />
            <span>{hasRenewalProgress ? 'Mark as renewed' : 'Renewed'}</span>
          </Button>
        </div>
      </div>

      {/* Official Renewal Portal Handoff Sheet */}
      <RenewalHandoffSheet
        open={portalSheetOpen}
        onClose={() => setPortalSheetOpen(false)}
        document={doc}
        portal={renewalPortal}
        isOnline={isOnline}
        onRegionChange={handleRegionChange}
        onMarkStarted={(region) => {
          void handleMarkRenewalStarted(region);
        }}
        onEditLink={() => {
          setPortalSheetOpen(false);
          navigate(ROUTES.editId(doc.id));
        }}
      />

      {/* Renewal Status Tracker Sheet */}
      <BottomSheet
        open={statusSheetOpen}
        onClose={() => {
          if (!savingStatus) setStatusSheetOpen(false);
        }}
        title="Update renewal status"
        subtitle="Track where your renewal stands until the new ID arrives."
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-16)',
          }}
        >
          <GroupedList>
            {RENEWAL_PROGRESS_OPTIONS.map((opt, idx) => {
              const selected = draftStatus === opt;
              return (
                <GroupedRow
                  key={opt}
                  title={RENEWAL_STATUS_LABELS[opt]}
                  isLast={idx === RENEWAL_PROGRESS_OPTIONS.length - 1}
                  trailing={
                    selected ? (
                      <span
                        style={{
                          width: 10,
                          height: 10,
                          borderRadius: '50%',
                          backgroundColor: 'var(--color-blue)',
                        }}
                      />
                    ) : undefined
                  }
                  onClick={() => {
                    triggerHaptic(6);
                    setDraftStatus(opt);
                  }}
                />
              );
            })}
          </GroupedList>

          {draftStatus !== 'none' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
              <label
                htmlFor="renewal-reference"
                className="text-caption"
                style={{ paddingLeft: 4 }}
              >
                Application or tracking reference (optional)
              </label>
              <input
                id="renewal-reference"
                type="text"
                maxLength={80}
                placeholder="For example, NIS-2026-4812"
                value={draftReference}
                onChange={(e) => setDraftReference(e.target.value)}
                style={{
                  height: 50,
                  padding: '0 var(--space-16)',
                  borderRadius: 14,
                  border: '1px solid var(--color-divider)',
                  backgroundColor: 'var(--color-bg-secondary)',
                  color: 'var(--color-text)',
                  fontSize: 'var(--text-body)',
                  outline: 'none',
                }}
              />
            </div>
          )}

          <div style={{ paddingTop: 'var(--space-8)' }}>
            <Button
              onClick={() => {
                void handleSaveRenewalStatus();
              }}
              disabled={savingStatus}
            >
              {savingStatus ? 'Saving…' : 'Save status'}
            </Button>
          </div>
        </div>
      </BottomSheet>

      {/* Renewed bottom sheet */}
      <BottomSheet
        open={renewSheetOpen}
        onClose={() => {
          if (!renewing) setRenewSheetOpen(false);
        }}
        title={renewStep === 'issue' ? 'New issue date' : 'New expiry date'}
        subtitle={
          renewStep === 'issue'
            ? `Step 1 of 2 · When was your renewed ${doc.label.toLowerCase()} issued?`
            : 'Step 2 of 2 · All four reminders will be reset automatically.'
        }
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-24)',
          }}
        >
          <WheelDatePicker
            value={renewStep === 'issue' ? newIssueDate : newExpiryDate}
            onChange={(val) => {
              setRenewError('');
              if (renewStep === 'issue') setNewIssueDate(val);
              else setNewExpiryDate(val);
            }}
            minYear={currentYear - 5}
            maxYear={currentYear + 25}
          />

          {renewError && (
            <p
              role="alert"
              style={{
                fontSize: 'var(--text-caption)',
                color: 'var(--color-status-expired)',
                textAlign: 'center',
              }}
            >
              {renewError}
            </p>
          )}

          {renewStep === 'issue' ? (
            <Button onClick={() => setRenewStep('expiry')}>
              Next: New expiry date
            </Button>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16)' }}>
              <Button onClick={handleSaveRenewal} disabled={renewing}>
                {renewing ? 'Updating…' : 'Update ID & reset reminders'}
              </Button>
              <Button
                variant="secondary"
                disabled={renewing}
                onClick={() => setRenewStep('issue')}
              >
                Back to issue date
              </Button>
            </div>
          )}
        </div>
      </BottomSheet>

      {/* Delete confirmation bottom sheet */}
      <BottomSheet
        open={deleteSheetOpen}
        onClose={() => {
          if (!deleting) setDeleteSheetOpen(false);
        }}
        title={`Delete ${doc.label}?`}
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
            onClick={() => setDeleteSheetOpen(false)}
          >
            Cancel
          </Button>
        </div>
      </BottomSheet>

      {/* Tap-to-zoom full-screen card viewer */}
      <AnimatePresence>
        {zoomState.open && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${doc.label} ${zoomState.side} zoom view`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 80,
              backgroundColor: '#000000',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding:
                'calc(var(--space-16) + env(safe-area-inset-top, 0px)) var(--page-margin) calc(var(--space-32) + env(safe-area-inset-bottom, 0px))',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span
                className="small-caps"
                style={{
                  fontSize: 'var(--text-caption)',
                  fontWeight: 'var(--weight-strong)',
                  color: '#FFFFFF',
                }}
              >
                {doc.label} · {zoomState.side}
              </span>

              <div style={{ display: 'flex', gap: 'var(--space-8)' }}>
                <button
                  type="button"
                  aria-label={zoomState.zoomed ? 'Zoom out' : 'Zoom in'}
                  onClick={() => {
                    triggerHaptic(6);
                    setZoomState((prev) => ({ ...prev, zoomed: !prev.zoomed }));
                  }}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFFFFF',
                  }}
                >
                  {zoomState.zoomed ? (
                    <ZoomOut size={18} strokeWidth={1.5} />
                  ) : (
                    <ZoomIn size={18} strokeWidth={1.5} />
                  )}
                </button>

                <button
                  type="button"
                  aria-label="Close zoom preview"
                  onClick={() => setZoomState((prev) => ({ ...prev, open: false }))}
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FFFFFF',
                  }}
                >
                  <X size={20} strokeWidth={1.5} />
                </button>
              </div>
            </div>

            <div
              style={{
                flex: 1,
                overflow: 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <motion.div
                animate={{ scale: zoomState.zoomed ? 1.6 : 1 }}
                transition={IOS_SPRING}
                onClick={() =>
                  setZoomState((prev) => ({ ...prev, zoomed: !prev.zoomed }))
                }
                style={{ width: '100%', cursor: 'zoom-in' }}
              >
                {zoomState.side === 'front' && doc.frontImage ? (
                  <img
                    src={doc.frontImage}
                    alt={`${doc.label} front`}
                    style={{ width: '100%', borderRadius: 16, display: 'block' }}
                  />
                ) : zoomState.side === 'back' && doc.backImage ? (
                  <img
                    src={doc.backImage}
                    alt={`${doc.label} back`}
                    style={{ width: '100%', borderRadius: 16, display: 'block' }}
                  />
                ) : (
                  <IdCard document={doc} revealNumber />
                )}
              </motion.div>
            </div>

            <p
              style={{
                fontSize: 'var(--text-caption)',
                color: 'rgba(255, 255, 255, 0.7)',
                textAlign: 'center',
              }}
            >
              Tap the card to zoom {zoomState.zoomed ? 'out' : 'in'}.
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
