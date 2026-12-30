import { useState, UIEvent } from 'react';
import { Bell, CalendarPlus, ChevronLeft, Loader2, Mail } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import {
  BottomSheet,
  Button,
  CollapsingHeader,
  GroupedList,
  GroupedRow,
  Switch,
  TimeOfDay,
  WheelTimePicker,
  formatTimeOfDay,
} from '../components';
import { downloadAllIdsCalendar } from '../lib/calendar';
import { isFirebaseConfigured } from '../lib/firebase';
import { triggerHaptic } from '../lib/haptics';
import {
  PushPermissionState,
  getPushPermission,
  requestPushNotifications,
} from '../lib/messaging';
import { sendTestReminderEmail } from '../services/idService';
import { ReminderOffsets } from '../types/idDocument';

const TIMING_ITEMS: { key: keyof ReminderOffsets; label: string; subtitle: string }[] = [
  { key: 'oneMonthBefore', label: '1 month before', subtitle: '30 days before expiry' },
  { key: 'twoWeeksBefore', label: '2 weeks before', subtitle: '14 days before expiry' },
  { key: 'fiveDaysBefore', label: '5 days before', subtitle: '5 days before expiry' },
  { key: 'onExpiryDay', label: 'On expiry day', subtitle: 'On the day it expires' },
];

export function ReminderSettingsPage() {
  const {
    authUser,
    documents,
    scheduledReminders,
    reminderSettings,
    updateReminderSettings,
    addSentNotification,
    showToast,
  } = useAppStore();
  const navigate = useNavigate();

  const [scrollTop, setScrollTop] = useState(0);
  const [channelWarning, setChannelWarning] = useState('');

  const [timeSheetOpen, setTimeSheetOpen] = useState(false);
  const [draftTime, setDraftTime] = useState<TimeOfDay>(reminderSettings.timeOfDay);

  const [sendingTest, setSendingTest] = useState(false);
  const [testNotice, setTestNotice] = useState('');

  const [permission, setPermission] = useState<PushPermissionState>(
    getPushPermission
  );
  const [requestingPermission, setRequestingPermission] = useState(false);

  const reminderEmail = authUser?.email || 'chinedu.okafor@example.com';

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  const commitSettings = (next: typeof reminderSettings) => {
    updateReminderSettings(next);
    showToast('Saved');
  };

  const handleRequestPermission = async () => {
    triggerHaptic(8);
    if (permission === 'unsupported') return;

    setRequestingPermission(true);
    try {
      const result = await requestPushNotifications(authUser?.uid);
      setPermission(result.permission);
      if (result.permission === 'granted') {
        showToast('Push alerts enabled');
      }
    } finally {
      setRequestingPermission(false);
    }
  };

  const handleToggleChannel = async (
    channel: 'phoneEnabled' | 'emailEnabled',
    checked: boolean
  ) => {
    setChannelWarning('');
    const otherChannel =
      channel === 'phoneEnabled' ? 'emailEnabled' : 'phoneEnabled';

    if (!checked && !reminderSettings[otherChannel]) {
      triggerHaptic(12);
      setChannelWarning('Keep at least one reminder method on.');
      return;
    }

    commitSettings({
      ...reminderSettings,
      [channel]: checked,
    });

    // Politely request web push permission when the user turns Phone alerts on
    if (channel === 'phoneEnabled' && checked && permission === 'default') {
      await handleRequestPermission();
    }
  };

  const handleToggleOffset = (key: keyof ReminderOffsets, checked: boolean) => {
    commitSettings({
      ...reminderSettings,
      offsets: {
        ...reminderSettings.offsets,
        [key]: checked,
      },
    });
  };

  const handleSaveTime = () => {
    triggerHaptic(6);
    commitSettings({
      ...reminderSettings,
      timeOfDay: draftTime,
    });
    setTimeSheetOpen(false);
  };

  const handleSendTestEmail = async () => {
    triggerHaptic(6);
    setTestNotice('');
    setSendingTest(true);

    try {
      if (isFirebaseConfigured() && authUser?.uid) {
        await sendTestReminderEmail(reminderEmail);
        addSentNotification({
          id: `test-email-${Date.now()}`,
          idDocumentId: documents[0]?.id ?? 'id-passport',
          message: `Test reminder email sent to ${reminderEmail}.`,
          date: new Date().toISOString().slice(0, 10),
          kind: 'past',
          severity: 'info',
          read: false,
        });
        setTestNotice(`Test email sent to ${reminderEmail}.`);
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 600));
        setTestNotice(
          `Connect Firebase and deploy Cloud Functions to send live emails to ${reminderEmail}.`
        );
      }
    } catch {
      setTestNotice(
        `Instant test emails aren’t connected on the free plan. You can send a test email to ${reminderEmail} anytime from GitHub Actions (Daily ID Reminders → Run workflow).`
      );
    } finally {
      setSendingTest(false);
    }
  };

  const handleDownloadCalendar = () => {
    triggerHaptic(8);
    const downloaded = downloadAllIdsCalendar(
      documents,
      reminderSettings.timeOfDay
    );
    if (downloaded) {
      showToast('Calendar file downloaded');
    } else {
      showToast('Add an ID first to export dates.');
    }
  };

  const permissionLabel =
    permission === 'granted'
      ? 'Allowed'
      : permission === 'denied'
      ? 'Blocked'
      : permission === 'unsupported'
      ? 'Not supported'
      : 'Not allowed yet';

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
          title="Reminder Settings"
          scrollTop={scrollTop}
          leftAction={
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                navigate(ROUTES.profile);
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
              <span>Profile</span>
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
          {/* Section 1: How should we remind you */}
          <GroupedList
            header="How should we remind you"
            footer={channelWarning || 'Changes save automatically.'}
          >
            <GroupedRow
              title="Phone alarm"
              subtitle="Sent as a push notification"
              trailing={
                <Switch
                  checked={reminderSettings.phoneEnabled}
                  ariaLabel="Phone alarm reminders"
                  onChange={(checked) => {
                    void handleToggleChannel('phoneEnabled', checked);
                  }}
                />
              }
            />
            <GroupedRow
              title="Email"
              subtitle="Daily check sent to your inbox"
              isLast
              trailing={
                <Switch
                  checked={reminderSettings.emailEnabled}
                  ariaLabel="Email reminders"
                  onChange={(checked) => {
                    void handleToggleChannel('emailEnabled', checked);
                  }}
                />
              }
            />
          </GroupedList>

          {/* Section 2: When */}
          <GroupedList
            header="When"
            footer={`${scheduledReminders.length} future ${scheduledReminders.length === 1 ? 'reminder' : 'reminders'} scheduled. Past dates are skipped automatically.`}
          >
            {TIMING_ITEMS.map((item) => (
              <GroupedRow
                key={item.key}
                title={item.label}
                subtitle={item.subtitle}
                trailing={
                  <Switch
                    checked={reminderSettings.offsets[item.key]}
                    ariaLabel={item.label}
                    onChange={(checked) => handleToggleOffset(item.key, checked)}
                  />
                }
              />
            ))}
            <GroupedRow
              title="Time of day"
              value={formatTimeOfDay(reminderSettings.timeOfDay)}
              showChevron
              isLast
              onClick={() => {
                triggerHaptic(6);
                setDraftTime(reminderSettings.timeOfDay);
                setTimeSheetOpen(true);
              }}
            />
          </GroupedList>

          {/* Section 3: Email */}
          <GroupedList header="Email" footer={testNotice || undefined}>
            <GroupedRow
              title="Reminder email"
              subtitle={reminderEmail}
              leading={<Mail size={18} strokeWidth={1.5} color="var(--color-blue)" />}
            />
            <GroupedRow
              title={sendingTest ? 'Sending test email…' : 'Send test email'}
              isLast
              showChevron={!sendingTest}
              trailing={
                sendingTest ? (
                  <Loader2
                    size={18}
                    strokeWidth={1.5}
                    className="spinner"
                    color="var(--color-blue)"
                  />
                ) : undefined
              }
              onClick={sendingTest ? undefined : handleSendTestEmail}
            />
          </GroupedList>

          {/* Section 4: Phone alarm & Calendar */}
          <GroupedList
            header="Phone alarm"
            footer={
              permission === 'denied'
                ? 'A web app cannot set your phone’s real alarm clock, so phone alerts arrive as push notifications. Notifications are blocked right now — allow them in your browser site settings, or add expiry dates to your calendar below.'
                : permission === 'unsupported'
                ? 'A web app cannot set your phone’s real alarm clock, and this browser does not support push notifications. Use Add to Calendar below for device alerts.'
                : 'A web app cannot set your phone’s real alarm clock, so phone alerts arrive as push notifications. For a loud device alarm, use Add to Calendar below.'
            }
          >
            <GroupedRow
              title="Push notification permission"
              value={permissionLabel}
              leading={<Bell size={18} strokeWidth={1.5} color="var(--color-blue)" />}
            />

            {permission === 'default' && (
              <div
                style={{
                  padding: 'var(--space-16)',
                  borderBottom: '1px solid var(--color-divider)',
                }}
              >
                <Button
                  onClick={handleRequestPermission}
                  disabled={requestingPermission}
                >
                  {requestingPermission
                    ? 'Requesting…'
                    : 'Allow push notifications'}
                </Button>
              </div>
            )}

            {permission === 'denied' && (
              <div
                style={{
                  padding: 'var(--space-16)',
                  borderBottom: '1px solid var(--color-divider)',
                }}
              >
                <Button
                  variant="secondary"
                  onClick={() => setPermission(getPushPermission())}
                >
                  Check status again
                </Button>
              </div>
            )}

            <GroupedRow
              title="Add to Calendar"
              subtitle={`Download .ics file with alerts for ${documents.length} ${documents.length === 1 ? 'ID' : 'IDs'}`}
              leading={
                <CalendarPlus
                  size={18}
                  strokeWidth={1.5}
                  color="var(--color-blue)"
                />
              }
              showChevron
              isLast
              onClick={handleDownloadCalendar}
            />
          </GroupedList>
        </div>
      </div>

      {/* iOS Wheel Time Picker Bottom Sheet */}
      <BottomSheet
        open={timeSheetOpen}
        onClose={() => setTimeSheetOpen(false)}
        title="Time of day"
        subtitle="Choose what time your reminders should arrive."
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-24)',
          }}
        >
          <WheelTimePicker value={draftTime} onChange={setDraftTime} />
          <Button onClick={handleSaveTime}>Save time</Button>
        </div>
      </BottomSheet>
    </>
  );
}
