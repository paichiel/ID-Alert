import { TimeOfDay } from '../components/WheelTimePicker';
import { formatShortDate, parseIsoDate } from './dates';
import { IdDocument } from '../types/idDocument';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function to24Hour(time: TimeOfDay): { hour: number; minute: number } {
  let hour = time.hour % 12;
  if (time.period === 'PM') hour += 12;
  return { hour, minute: time.minute };
}

function formatIcsLocalDateTime(date: Date, hour: number, minute: number): string {
  return (
    `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}` +
    `T${pad(hour)}${pad(minute)}00`
  );
}

function formatIcsUtcStamp(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function buildEventBlock(
  doc: IdDocument,
  timeOfDay: TimeOfDay,
  nowStamp: string
): string {
  const expiry = parseIsoDate(doc.expiryDate);
  const { hour, minute } = to24Hour(timeOfDay);
  const dtStart = formatIcsLocalDateTime(expiry, hour, minute);

  const endDate = new Date(
    expiry.getFullYear(),
    expiry.getMonth(),
    expiry.getDate(),
    hour,
    minute + 30
  );
  const dtEnd = formatIcsLocalDateTime(endDate, endDate.getHours(), endDate.getMinutes());

  const summary = escapeIcsText(`${doc.label} expires`);
  const description = escapeIcsText(
    `Holder: ${doc.holderName}\nIssued by: ${doc.issuer}\nExpiry date: ${formatShortDate(doc.expiryDate)}\n\nRenew early to avoid delays.`
  );

  // Add standard VALARM alerts: 30 days, 14 days, 5 days before, and at event time
  const alarmTriggers = [
    { trigger: '-P30D', desc: `Your ${doc.label} expires in 1 month.` },
    { trigger: '-P14D', desc: `Your ${doc.label} expires in 2 weeks.` },
    { trigger: '-P5D', desc: `Your ${doc.label} expires in 5 days.` },
    { trigger: 'PT0S', desc: `Your ${doc.label} expires today.` },
  ];

  const alarms = alarmTriggers
    .map(
      (alarm) =>
        [
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          `DESCRIPTION:${escapeIcsText(alarm.desc)}`,
          `TRIGGER:${alarm.trigger}`,
          'END:VALARM',
        ].join('\r\n')
    )
    .join('\r\n');

  return [
    'BEGIN:VEVENT',
    `UID:${doc.id}@idalerts.app`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    alarms,
    'END:VEVENT',
  ].join('\r\n');
}

/**
 * Generates an RFC 5545 .ics calendar file containing expiry events and alerts.
 */
export function generateExpiryIcs(
  documents: IdDocument[],
  timeOfDay: TimeOfDay
): string {
  const nowStamp = formatIcsUtcStamp(new Date());
  const events = documents
    .map((doc) => buildEventBlock(doc, timeOfDay, nowStamp))
    .join('\r\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ID Alerts//Expiry Reminders//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:ID Alerts Expiries',
    events,
    'END:VCALENDAR',
    '',
  ].join('\r\n');
}

function triggerDownload(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Downloads a single .ics file with expiry alerts for all saved IDs.
 */
export function downloadAllIdsCalendar(
  documents: IdDocument[],
  timeOfDay: TimeOfDay
): boolean {
  if (documents.length === 0) return false;
  const ics = generateExpiryIcs(documents, timeOfDay);
  triggerDownload(ics, 'id-alerts-expiries.ics');
  return true;
}

/**
 * Downloads an .ics file with expiry alerts for one specific ID.
 */
export function downloadSingleIdCalendar(
  doc: IdDocument,
  timeOfDay: TimeOfDay
): void {
  const ics = generateExpiryIcs([doc], timeOfDay);
  const slug = doc.label.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(ics, `${slug}-expiry.ics`);
}
