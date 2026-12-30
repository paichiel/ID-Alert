import * as admin from 'firebase-admin';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { defineSecret, defineString } from 'firebase-functions/params';

admin.initializeApp();
const db = admin.firestore();

/**
 * Secrets & parameters — never hardcode API keys in source code.
 * Set with: firebase functions:secrets:set RESEND_API_KEY
 */
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
const RESEND_FROM_EMAIL = defineString('RESEND_FROM_EMAIL', {
  default: 'ID Alerts <onboarding@resend.dev>',
});
const APP_URL = defineString('APP_URL', {
  default: 'https://id-alerts.web.app',
});

interface ReminderDoc {
  id: string;
  idDocumentId: string;
  idLabel: string;
  ownerId: string;
  offsetLabel: string;
  daysBefore: number;
  scheduledFor: string; // YYYY-MM-DD
  scheduledTime?: string; // HH:mm
  subject?: string;
  expiryDate?: string;
  recipientEmail?: string | null;
  channel: 'phone' | 'email' | 'both';
  sent: boolean;
}

function getTodayIso(timeZone = 'Africa/Lagos'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

function formatReadableDate(isoDate?: string): string {
  if (!isoDate) return 'soon';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function getRenewTip(idLabel: string): string {
  const lower = idLabel.toLowerCase();
  if (lower.includes('passport')) {
    return 'Renew now: book your appointment early and bring your current passport and NIN slip.';
  }
  if (lower.includes('licence') || lower.includes('license')) {
    return 'Renew now: start your renewal on the FRSC portal before lines build up.';
  }
  if (lower.includes('national') || lower.includes('nin')) {
    return 'Renew now: double-check your details with NIMC to keep your card up to date.';
  }
  if (lower.includes('voter')) {
    return 'Renew now: confirm your polling details and card status on the INEC portal.';
  }
  return `Renew now: reach out to the issuing office early so your ${idLabel} stays valid.`;
}

function buildSubject(idLabel: string, daysBefore: number): string {
  if (daysBefore === 30) return `Your ${idLabel} expires in 1 month`;
  if (daysBefore === 14) return `Your ${idLabel} expires in 2 weeks`;
  if (daysBefore === 5) return `Your ${idLabel} expires in 5 days`;
  if (daysBefore === 0) return `Your ${idLabel} expires today`;
  return `Your ${idLabel} expires in ${daysBefore} days`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailHtml(params: {
  subject: string;
  idLabel: string;
  expiryReadable: string;
  tip: string;
  appLink: string;
}): string {
  const safeSubject = escapeHtml(params.subject);
  const safeIdLabel = escapeHtml(params.idLabel);
  const safeExpiry = escapeHtml(params.expiryReadable);
  const safeTip = escapeHtml(params.tip);
  const safeLink = escapeHtml(params.appLink);

  return `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#F2F2F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#000000;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background-color:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #E5E5EA;">
      <tr>
        <td style="padding:28px 24px 12px 24px;">
          <p style="margin:0 0 8px 0;font-size:13px;font-weight:600;color:#1F5FE0;letter-spacing:0.04em;text-transform:uppercase;">
            ID Alerts
          </p>
          <h1 style="margin:0;font-size:24px;line-height:1.25;font-weight:600;color:#000000;">
            ${safeSubject}
          </h1>
        </td>
      </tr>
      <tr>
        <td style="padding:12px 24px 24px 24px;font-size:16px;line-height:1.5;color:#000000;">
          <p style="margin:0 0 12px 0;">
            <strong>ID:</strong> ${safeIdLabel}<br/>
            <strong>Expiry date:</strong> ${safeExpiry}
          </p>
          <p style="margin:0 0 24px 0;color:#3A3A3C;">
            ${safeTip}
          </p>
          <a href="${safeLink}" style="display:inline-block;padding:14px 28px;background-color:#1F5FE0;color:#FFFFFF;text-decoration:none;border-radius:9999px;font-size:16px;font-weight:600;">
            Open ID Alerts
          </a>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 24px 24px 24px;border-top:1px solid #E5E5EA;font-size:13px;color:#8E8E93;">
          You are receiving this email because reminders are turned on for this ID in ID Alerts.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendResendEmail(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Resend API error ${response.status}: ${errorText}`);
  }
}

async function sendPushToUser(params: {
  uid: string;
  title: string;
  body: string;
  reminderId: string;
  idDocumentId: string;
}): Promise<void> {
  const tokenSnap = await db
    .collection('users')
    .doc(params.uid)
    .collection('fcmTokens')
    .get();

  const tokens = tokenSnap.docs
    .map((d) => d.data().token as string | undefined)
    .filter((t): t is string => Boolean(t));

  if (tokens.length === 0) return;

  const result = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: {
      title: params.title,
      body: params.body,
    },
    data: {
      reminderId: params.reminderId,
      url: `/ids/${params.idDocumentId}`,
    },
  });

  // Clean up invalid or expired FCM tokens
  await Promise.all(
    result.responses.map(async (res, idx) => {
      if (res.success) return;
      const code = res.error?.code;
      if (
        code === 'messaging/invalid-registration-token' ||
        code === 'messaging/registration-token-not-registered'
      ) {
        await tokenSnap.docs[idx].ref.delete();
      }
    })
  );
}

/**
 * Daily scheduled Cloud Function.
 * Runs every day at 09:00 Africa/Lagos, finds reminders due today,
 * sends emails via Resend and push alerts via FCM, and records each sent
 * reminder in users/{uid}/notifications.
 */
export const sendDailyIdReminders = onSchedule(
  {
    schedule: 'every day 09:00',
    timeZone: 'Africa/Lagos',
    secrets: [RESEND_API_KEY],
  },
  async () => {
    const todayIso = getTodayIso('Africa/Lagos');
    const apiKey = RESEND_API_KEY.value();
    const fromEmail = RESEND_FROM_EMAIL.value();
    const appBaseUrl = APP_URL.value().replace(/\/$/, '');

    const dueSnap = await db
      .collectionGroup('reminders')
      .where('scheduledFor', '==', todayIso)
      .where('sent', '==', false)
      .get();

    if (dueSnap.empty) {
      console.log(`No reminders due on ${todayIso}.`);
      return;
    }

    for (const reminderDoc of dueSnap.docs) {
      const reminder = reminderDoc.data() as ReminderDoc;
      const uid = reminder.ownerId;
      if (!uid) continue;

      const userSnap = await db.collection('users').doc(uid).get();
      const userData = userSnap.data() || {};
      const recipientEmail =
        reminder.recipientEmail || (userData.email as string | undefined) || null;

      const subject =
        reminder.subject || buildSubject(reminder.idLabel, reminder.daysBefore);
      const expiryReadable = formatReadableDate(reminder.expiryDate);
      const tip = getRenewTip(reminder.idLabel);
      const appLink = `${appBaseUrl}/ids/${reminder.idDocumentId}`;

      const wantsEmail =
        reminder.channel === 'email' || reminder.channel === 'both';
      const wantsPush =
        reminder.channel === 'phone' || reminder.channel === 'both';

      const deliveryErrors: unknown[] = [];

      if (wantsEmail && recipientEmail && apiKey) {
        try {
          await sendResendEmail({
            apiKey,
            from: fromEmail,
            to: recipientEmail,
            subject,
            html: buildEmailHtml({
              subject,
              idLabel: reminder.idLabel,
              expiryReadable,
              tip,
              appLink,
            }),
            text: `${subject}\n\nID: ${reminder.idLabel}\nExpiry date: ${expiryReadable}\n${tip}\n\nOpen ID Alerts: ${appLink}`,
          });
        } catch (err) {
          deliveryErrors.push(err);
          console.error(`Failed to send email for reminder ${reminderDoc.id}:`, err);
        }
      }

      if (wantsPush) {
        try {
          await sendPushToUser({
            uid,
            title: 'ID Alerts',
            body: `${subject}. Expiry date: ${expiryReadable}.`,
            reminderId: reminder.id,
            idDocumentId: reminder.idDocumentId,
          });
        } catch (err) {
          deliveryErrors.push(err);
          console.error(`Failed to send push for reminder ${reminderDoc.id}:`, err);
        }
      }

      if (deliveryErrors.length > 0) {
        continue;
      }

      try {
        // Mark reminder as sent
        await reminderDoc.ref.update({
          sent: true,
          sentAt: admin.firestore.FieldValue.serverTimestamp(),
        });

        // Add every sent reminder to the user's Notifications feed
        await db
          .collection('users')
          .doc(uid)
          .collection('notifications')
          .doc(`sent-${reminder.id}-${todayIso}`)
          .set({
            id: `sent-${reminder.id}-${todayIso}`,
            idDocumentId: reminder.idDocumentId,
            message: `${subject}.`,
            date: todayIso,
            kind: 'past',
            severity:
              reminder.daysBefore <= 5
                ? 'expired'
                : reminder.daysBefore <= 14
                ? 'soon'
                : 'info',
            read: false,
            ownerId: uid,
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
          });
      } catch (err) {
        console.error(`Failed to finalize reminder ${reminderDoc.id}:`, err);
      }
    }
  }
);

/**
 * HTTPS Callable function powering the "Send test email" button in Reminder Settings.
 */
export const sendTestReminderEmail = onCall(
  { secrets: [RESEND_API_KEY] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Please sign in first.');
    }

    const email =
      (request.data?.email as string | undefined)?.trim() ||
      request.auth.token.email;

    if (!email) {
      throw new HttpsError('invalid-argument', 'No email address provided.');
    }

    const apiKey = RESEND_API_KEY.value();
    if (!apiKey) {
      throw new HttpsError(
        'failed-precondition',
        'RESEND_API_KEY secret is not configured.'
      );
    }

    const appBaseUrl = APP_URL.value().replace(/\/$/, '');
    const subject = 'Your Passport expires in 2 weeks (Test)';

    await sendResendEmail({
      apiKey,
      from: RESEND_FROM_EMAIL.value(),
      to: email,
      subject,
      html: buildEmailHtml({
        subject,
        idLabel: 'Passport',
        expiryReadable: formatReadableDate(getTodayIso('Africa/Lagos')),
        tip: 'This is a test reminder email from ID Alerts. Everything is working.',
        appLink: `${appBaseUrl}/notifications`,
      }),
      text: `${subject}\n\nThis is a test reminder email from ID Alerts.\nOpen app: ${appBaseUrl}/notifications`,
    });

    return { ok: true };
  }
);
