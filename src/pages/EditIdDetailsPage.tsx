import { FormEvent, useMemo, useState, UIEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import {
  BottomSheet,
  Button,
  CollapsingHeader,
  GroupedList,
  GroupedRow,
  Switch,
  WheelDatePicker,
} from '../components';
import { getRenewalPortal, parseSafeHttpsUrl } from '../data/renewalPortals';
import {
  addDaysIso,
  formatShortDate,
  parseIsoDate,
  toIsoDate,
} from '../lib/dates';
import { isFirebaseConfigured } from '../lib/firebase';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import {
  buildScheduledReminders,
  mapSaveError,
  saveIdToFirebase,
} from '../services/idService';
import {
  DEFAULT_REMINDERS,
  IdDocument,
  ReminderChannel,
  ReminderOffsets,
} from '../types/idDocument';

type DateFieldKey = 'dateOfBirth' | 'issuedDate' | 'expiryDate';

const REMINDER_ITEMS: { key: keyof ReminderOffsets; label: string; subtitle: string }[] = [
  { key: 'oneMonthBefore', label: '1 month before', subtitle: '30 days before expiry' },
  { key: 'twoWeeksBefore', label: '2 weeks before', subtitle: '14 days before expiry' },
  { key: 'fiveDaysBefore', label: '5 days before', subtitle: '5 days before expiry' },
  { key: 'onExpiryDay', label: 'On expiry day', subtitle: 'Morning of the expiry date' },
];

const CHANNEL_OPTIONS: { key: ReminderChannel; label: string }[] = [
  { key: 'phone', label: 'Phone alarm' },
  { key: 'email', label: 'Email' },
  { key: 'both', label: 'Both' },
];

function isValidIsoDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

const ROW_INPUT_STYLE = {
  width: '100%',
  border: 'none',
  outline: 'none',
  backgroundColor: 'transparent',
  color: 'var(--color-text)',
  fontSize: 'var(--text-body)',
  fontWeight: 'var(--weight-regular)',
  textAlign: 'right' as const,
  padding: 0,
};

export function EditIdDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    authUser,
    documents,
    reminderSettings,
    pendingDraft,
    setPendingDraft,
    saveDocument,
    setSelectedWalletId,
    showToast,
  } = useAppStore();

  const isCreating = !id || id === 'new';
  const existingDoc = useMemo(
    () => (isCreating ? null : documents.find((d) => d.id === id) ?? null),
    [isCreating, documents, id]
  );

  const initialLabel = existingDoc?.label ?? pendingDraft?.label ?? 'National ID';
  const initialType = existingDoc?.type ?? pendingDraft?.type ?? 'national-id';
  const frontImage = existingDoc?.frontImage ?? pendingDraft?.frontImage ?? null;
  const backImage = existingDoc?.backImage ?? pendingDraft?.backImage ?? null;

  const [scrollTop, setScrollTop] = useState(0);
  const [fullName, setFullName] = useState(
    existingDoc?.holderName ?? authUser?.displayName ?? ''
  );
  const [idNumber, setIdNumber] = useState(existingDoc?.idNumber ?? '');
  const [dateOfBirth, setDateOfBirth] = useState(existingDoc?.dateOfBirth ?? '');
  const [issuedDate, setIssuedDate] = useState(existingDoc?.issuedDate ?? '');
  const [expiryDate, setExpiryDate] = useState(existingDoc?.expiryDate ?? '');
  const [issuer, setIssuer] = useState(existingDoc?.issuer ?? '');
  const [renewalUrl, setRenewalUrl] = useState(existingDoc?.renewalUrl ?? '');
  const [notes, setNotes] = useState(existingDoc?.notes ?? '');

  const [reminders, setReminders] = useState<ReminderOffsets>(
    existingDoc?.reminders ?? { ...DEFAULT_REMINDERS }
  );
  const [channel, setChannel] = useState<ReminderChannel>(
    existingDoc?.reminderChannel ?? 'both'
  );

  const [activeDateField, setActiveDateField] = useState<DateFieldKey | null>(null);
  const [draftPickerDate, setDraftPickerDate] = useState('');
  const [fullscreenImage, setFullscreenImage] = useState<{
    src: string;
    label: string;
  } | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [errors, setErrors] = useState<{
    expiryDate?: string;
    issuedDate?: string;
    renewalUrl?: string;
  }>({});

  const builtInPortal = useMemo(() => {
    const probe: IdDocument = {
      id: 'probe',
      type: initialType,
      label: initialLabel,
      holderName: '',
      issuer: '',
      idNumber: '',
      issuedDate: '',
      expiryDate: '',
      reminderDate: '',
      reminderEnabled: false,
    };
    const found = getRenewalPortal(probe);
    return found && !found.isCustom ? found : null;
  }, [initialType, initialLabel]);

  const currentYear = new Date().getFullYear();

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const openDatePicker = (field: DateFieldKey) => {
    triggerHaptic(6);
    const fallback =
      field === 'dateOfBirth'
        ? `${currentYear - 28}-05-14`
        : field === 'issuedDate'
        ? toIsoDate(new Date())
        : addDaysIso(new Date(), 365);

    const existing =
      field === 'dateOfBirth'
        ? dateOfBirth
        : field === 'issuedDate'
        ? issuedDate
        : expiryDate;

    setDraftPickerDate(existing || fallback);
    setActiveDateField(field);
  };

  const confirmDatePicker = () => {
    triggerHaptic(6);
    if (activeDateField === 'dateOfBirth') setDateOfBirth(draftPickerDate);
    if (activeDateField === 'issuedDate') {
      setIssuedDate(draftPickerDate);
      setErrors((prev) => ({ ...prev, issuedDate: undefined, expiryDate: undefined }));
    }
    if (activeDateField === 'expiryDate') {
      setExpiryDate(draftPickerDate);
      setErrors((prev) => ({ ...prev, expiryDate: undefined }));
    }
    setActiveDateField(null);
  };

  const handleToggleReminder = (key: keyof ReminderOffsets, checked: boolean) => {
    setReminders((prev) => ({ ...prev, [key]: checked }));
  };

  const validate = (): boolean => {
    const nextErrors: typeof errors = {};

    if (!expiryDate) {
      nextErrors.expiryDate = 'Expiry date is required.';
    } else if (!isValidIsoDate(expiryDate)) {
      nextErrors.expiryDate = 'Enter a valid expiry date.';
    }

    if (issuedDate && !isValidIsoDate(issuedDate)) {
      nextErrors.issuedDate = 'Enter a valid issue date.';
    }

    if (
      expiryDate &&
      issuedDate &&
      isValidIsoDate(expiryDate) &&
      isValidIsoDate(issuedDate)
    ) {
      if (parseIsoDate(expiryDate).getTime() <= parseIsoDate(issuedDate).getTime()) {
        nextErrors.expiryDate = 'Expiry date must be after the issue date.';
      }
    }

    if (renewalUrl.trim() && !parseSafeHttpsUrl(renewalUrl)) {
      nextErrors.renewalUrl = 'Enter a valid link starting with https://';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError('');
    if (!validate()) return;

    triggerHaptic(8);
    setSaving(true);

    const docId = existingDoc?.id ?? `id-${Date.now()}`;
    const anyReminderOn = Object.values(reminders).some(Boolean);
    const primaryDaysBefore = reminders.oneMonthBefore
      ? 30
      : reminders.twoWeeksBefore
      ? 14
      : reminders.fiveDaysBefore
      ? 5
      : 0;

    const draftDoc: IdDocument = {
      id: docId,
      type: initialType,
      label: initialLabel,
      holderName: fullName.trim() || authUser?.displayName?.trim() || 'Not provided',
      issuer: issuer.trim() || 'Not specified',
      idNumber: idNumber.trim() || 'Not provided',
      dateOfBirth: dateOfBirth || undefined,
      issuedDate: issuedDate || toIsoDate(new Date()),
      expiryDate,
      reminderDate: addDaysIso(parseIsoDate(expiryDate), -primaryDaysBefore),
      reminderEnabled: anyReminderOn,
      reminders,
      reminderChannel: channel,
      frontImage,
      backImage,
      notes: notes.trim() || undefined,
      renewalUrl: renewalUrl.trim() || existingDoc?.renewalUrl || null,
      renewalRegion: existingDoc?.renewalRegion ?? null,
      renewalStatus: existingDoc?.renewalStatus ?? 'none',
      renewalReference: existingDoc?.renewalReference ?? null,
      renewalStartedAt: existingDoc?.renewalStartedAt ?? null,
    };

    const scheduled = buildScheduledReminders(draftDoc, reminders, channel, {
      timeOfDay: reminderSettings.timeOfDay,
      recipientEmail: authUser?.email ?? null,
    });

    try {
      let persisted = draftDoc;
      let imagesSkipped = false;
      if (isFirebaseConfigured() && authUser?.uid) {
        const result = await saveIdToFirebase(authUser.uid, draftDoc, scheduled);
        persisted = result.savedDoc;
        imagesSkipped = result.imagesSkipped;
      }

      saveDocument(persisted, scheduled);
      setPendingDraft(null);
      setSelectedWalletId(null);
      showToast(
        imagesSkipped
          ? `${initialLabel} saved (photos skipped for now)`
          : isCreating
          ? `${initialLabel} saved`
          : 'Changes saved'
      );
      navigate(ROUTES.myIds, { replace: true });
    } catch (err) {
      console.error('Failed to save ID:', err);
      setSaveError(mapSaveError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    triggerHaptic(6);
    if (isCreating) {
      navigate(ROUTES.myIds);
    } else {
      navigate(-1);
    }
  };

  const pickerTitle =
    activeDateField === 'dateOfBirth'
      ? 'Date of birth'
      : activeDateField === 'issuedDate'
      ? 'Issue date'
      : 'Expiry date';

  const pickerBounds =
    activeDateField === 'dateOfBirth'
      ? { minYear: 1925, maxYear: currentYear }
      : activeDateField === 'issuedDate'
      ? { minYear: 1990, maxYear: currentYear + 1 }
      : { minYear: currentYear - 10, maxYear: currentYear + 25 };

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
          title={isCreating ? 'ID Details' : 'Edit ID'}
          subtitle="Type in the details exactly as shown on your ID."
          scrollTop={scrollTop}
          leftAction={
            <button
              type="button"
              onClick={handleCancel}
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
              <span>Back</span>
            </button>
          }
        />

        <form
          onSubmit={handleSubmit}
          noValidate
          className="screen-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-24)',
          }}
        >
          {/* Front and Back scan thumbnails (optional) */}
          {frontImage || backImage ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 'var(--space-16)',
              }}
            >
              {[
                { label: 'Front', src: frontImage },
                { label: 'Back', src: backImage },
              ].map((scan) => (
                <div
                  key={scan.label}
                  style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}
                >
                  {scan.src ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      transition={IOS_SPRING}
                      onClick={() => {
                        triggerHaptic(6);
                        setFullscreenImage({ src: scan.src!, label: scan.label });
                      }}
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 10',
                        borderRadius: 14,
                        overflow: 'hidden',
                        border: '1px solid var(--color-divider)',
                        backgroundColor: 'var(--color-bg-secondary)',
                        padding: 0,
                      }}
                    >
                      <img
                        src={scan.src}
                        alt={`${initialLabel} ${scan.label}`}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </motion.button>
                  ) : (
                    <div
                      style={{
                        width: '100%',
                        aspectRatio: '16 / 10',
                        borderRadius: 14,
                        border: '1px dashed var(--color-divider-strong)',
                        backgroundColor: 'var(--color-bg-secondary)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        color: 'var(--color-text-secondary)',
                      }}
                    >
                      <ImageIcon size={18} strokeWidth={1.5} />
                      <span className="text-caption">No {scan.label.toLowerCase()}</span>
                    </div>
                  )}
                  <span className="text-caption" style={{ paddingLeft: 4 }}>
                    {scan.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-16)',
                padding: '12px var(--space-16)',
                borderRadius: 'var(--radius-group)',
                backgroundColor: 'var(--color-bg-secondary)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <ImageIcon size={18} strokeWidth={1.5} color="var(--color-text-secondary)" />
                <span className="text-caption">No photos added (optional)</span>
              </div>
              {isCreating && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    navigate(ROUTES.addId);
                  }}
                  style={{
                    fontSize: 'var(--text-caption)',
                    fontWeight: 'var(--weight-strong)',
                    color: 'var(--color-blue)',
                    flexShrink: 0,
                  }}
                >
                  Add photo
                </button>
              )}
            </div>
          )}

          {/* Grouped details form */}
          <GroupedList header="Details">
            <GroupedRow title="ID type" value={initialLabel} />

            {/* Full name */}
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-16)',
                minHeight: 56,
                padding: '0 var(--space-16)',
              }}
            >
              <label htmlFor="full-name" className="text-body" style={{ flexShrink: 0 }}>
                Full name
              </label>
              <input
                id="full-name"
                type="text"
                maxLength={120}
                placeholder="Chinedu Okafor"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                style={ROW_INPUT_STYLE}
              />
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 'var(--space-16)',
                  right: 0,
                  bottom: 0,
                  height: 1,
                  backgroundColor: 'var(--color-divider)',
                }}
              />
            </div>

            {/* ID number */}
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-16)',
                minHeight: 56,
                padding: '0 var(--space-16)',
              }}
            >
              <label htmlFor="id-number" className="text-body" style={{ flexShrink: 0 }}>
                ID number
              </label>
              <input
                id="id-number"
                type="text"
                maxLength={80}
                placeholder="A09482716"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                className="tabular-nums"
                style={ROW_INPUT_STYLE}
              />
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 'var(--space-16)',
                  right: 0,
                  bottom: 0,
                  height: 1,
                  backgroundColor: 'var(--color-divider)',
                }}
              />
            </div>

            {/* Date of birth */}
            <GroupedRow
              title="Date of birth"
              value={dateOfBirth ? formatShortDate(dateOfBirth) : 'Add date'}
              showChevron
              onClick={() => openDatePicker('dateOfBirth')}
            />

            {/* Issue date */}
            <GroupedRow
              title="Issue date"
              value={issuedDate ? formatShortDate(issuedDate) : 'Add date'}
              showChevron
              onClick={() => openDatePicker('issuedDate')}
            />

            {/* Expiry date (Required) */}
            <GroupedRow
              title="Expiry date"
              subtitle="Required"
              value={
                <span
                  style={{
                    color: expiryDate
                      ? 'var(--color-text)'
                      : 'var(--color-blue)',
                  }}
                >
                  {expiryDate ? formatShortDate(expiryDate) : 'Select date'}
                </span>
              }
              showChevron
              onClick={() => openDatePicker('expiryDate')}
            />

            {/* Issuing authority or country */}
            <div
              style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 'var(--space-16)',
                minHeight: 56,
                padding: '0 var(--space-16)',
              }}
            >
              <label htmlFor="issuer" className="text-body" style={{ flexShrink: 0 }}>
                Issued by
              </label>
              <input
                id="issuer"
                type="text"
                maxLength={120}
                placeholder="Authority or country"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                style={ROW_INPUT_STYLE}
              />
              <span
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 'var(--space-16)',
                  right: 0,
                  bottom: 0,
                  height: 1,
                  backgroundColor: 'var(--color-divider)',
                }}
              />
            </div>

            {/* Optional custom HTTPS renewal link for Other IDs without a built-in portal */}
            {!builtInPortal && (
              <div
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 'var(--space-16)',
                  minHeight: 56,
                  padding: '0 var(--space-16)',
                }}
              >
                <label htmlFor="renewal-url" className="text-body" style={{ flexShrink: 0 }}>
                  Renewal link
                </label>
                <input
                  id="renewal-url"
                  type="url"
                  inputMode="url"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={2048}
                  placeholder="https://... (optional)"
                  value={renewalUrl}
                  onChange={(e) => {
                    setRenewalUrl(e.target.value);
                    if (errors.renewalUrl) {
                      setErrors((prev) => ({ ...prev, renewalUrl: undefined }));
                    }
                  }}
                  style={ROW_INPUT_STYLE}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: 'var(--space-16)',
                    right: 0,
                    bottom: 0,
                    height: 1,
                    backgroundColor: 'var(--color-divider)',
                  }}
                />
              </div>
            )}

            {/* Notes box */}
            <div style={{ padding: 'var(--space-16)' }}>
              <label
                htmlFor="notes"
                className="text-caption"
                style={{ display: 'block', marginBottom: 'var(--space-8)' }}
              >
                Notes
              </label>
              <textarea
                id="notes"
                rows={3}
                maxLength={1000}
                placeholder="Optional note, for example renewal office"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{
                  width: '100%',
                  border: 'none',
                  outline: 'none',
                  resize: 'none',
                  backgroundColor: 'transparent',
                  color: 'var(--color-text)',
                  fontSize: 'var(--text-body)',
                  fontWeight: 'var(--weight-regular)',
                  lineHeight: 1.4,
                  padding: 0,
                }}
              />
            </div>
          </GroupedList>

          {/* Inline validation errors */}
          {(errors.expiryDate || errors.issuedDate || errors.renewalUrl) && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingLeft: 4 }}>
              {errors.issuedDate && (
                <p
                  role="alert"
                  style={{
                    fontSize: 'var(--text-caption)',
                    color: 'var(--color-status-expired)',
                  }}
                >
                  {errors.issuedDate}
                </p>
              )}
              {errors.expiryDate && (
                <p
                  role="alert"
                  style={{
                    fontSize: 'var(--text-caption)',
                    color: 'var(--color-status-expired)',
                  }}
                >
                  {errors.expiryDate}
                </p>
              )}
              {errors.renewalUrl && (
                <p
                  role="alert"
                  style={{
                    fontSize: 'var(--text-caption)',
                    color: 'var(--color-status-expired)',
                  }}
                >
                  {errors.renewalUrl}
                </p>
              )}
            </div>
          )}

          {/* Reminders section (4 switches all on by default) */}
          <GroupedList header="Reminders">
            {REMINDER_ITEMS.map((item, idx) => (
              <GroupedRow
                key={item.key}
                title={item.label}
                subtitle={item.subtitle}
                isLast={idx === REMINDER_ITEMS.length - 1}
                trailing={
                  <Switch
                    checked={reminders[item.key]}
                    ariaLabel={item.label}
                    onChange={(checked) => handleToggleReminder(item.key, checked)}
                  />
                }
              />
            ))}
          </GroupedList>

          {/* Reminder delivery channel */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
            <span className="text-caption" style={{ paddingLeft: 4 }}>
              How should we remind you?
            </span>
            <div
              role="radiogroup"
              aria-label="Reminder method"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                backgroundColor: 'var(--color-bg-secondary)',
                borderRadius: 12,
                padding: 4,
                gap: 4,
              }}
            >
              {CHANNEL_OPTIONS.map((opt) => {
                const selected = channel === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      triggerHaptic(6);
                      setChannel(opt.key);
                    }}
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
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {saveError && (
            <p
              role="alert"
              style={{
                fontSize: 'var(--text-caption)',
                color: 'var(--color-status-expired)',
                textAlign: 'center',
              }}
            >
              {saveError}
            </p>
          )}

          {/* Save & Cancel buttons */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-16)',
              paddingTop: 'var(--space-8)',
            }}
          >
            <Button type="submit" disabled={saving}>
              {saving && (
                <Loader2 size={18} strokeWidth={1.5} className="spinner" />
              )}
              <span>{saving ? 'Saving…' : 'Save ID'}</span>
            </Button>

            <Button variant="secondary" onClick={handleCancel} disabled={saving}>
              Cancel
            </Button>
          </div>
        </form>
      </div>

      {/* iOS Wheel Date Picker Bottom Sheet */}
      <BottomSheet
        open={activeDateField !== null}
        onClose={() => setActiveDateField(null)}
        title={pickerTitle}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-24)',
          }}
        >
          <WheelDatePicker
            value={draftPickerDate || toIsoDate(new Date())}
            onChange={setDraftPickerDate}
            minYear={pickerBounds.minYear}
            maxYear={pickerBounds.maxYear}
          />
          <Button onClick={confirmDatePicker}>Done</Button>
        </div>
      </BottomSheet>

      {/* Full-screen scan image viewer */}
      <AnimatePresence>
        {fullscreenImage && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={`${fullscreenImage.label} scan preview`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setFullscreenImage(null)}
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
                {fullscreenImage.label}
              </span>
              <button
                type="button"
                aria-label="Close preview"
                onClick={() => setFullscreenImage(null)}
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

            <img
              src={fullscreenImage.src}
              alt={`${initialLabel} ${fullscreenImage.label}`}
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxHeight: '72%',
                objectFit: 'contain',
                borderRadius: 12,
              }}
            />

            <div />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
