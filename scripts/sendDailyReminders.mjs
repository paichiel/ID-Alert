import { createRequire } from 'node:module';

// Reuse firebase-admin from functions/node_modules so the web/APK bundle stays lightweight.
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const admin = require('firebase-admin');

const TIME_ZONE = process.env.TIME_ZONE || 'Africa/Lagos';
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const RESEND_FROM_EMAIL =
  (process.env.RESEND_FROM_EMAIL || '').trim() ||
  'ID Alerts <onboarding@resend.dev>';
const APP_URL = (
  (process.env.APP_URL || '').trim() || 'https://id-alerts.web.app'
).replace(/\/$/, '');
const TEST_EMAIL = (process.env.TEST_EMAIL || '').trim();
const DRY_RUN = process.env.DRY_RUN === 'true';

function getTodayIso(timeZone = TIME_ZONE) {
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

function formatReadableDate(isoDate) {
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

function getOfficialPortalHost(idLabel) {
  const lower = (idLabel || '').toLowerCase();
  if (lower.includes('passport')) return 'passport.immigration.gov.ng';
  if (lower.includes('licence') || lower.includes('license')) return 'nigeriadriverslicence.frsc.gov.ng';
  if (lower.includes('national') || lower.includes('nin')) return 'selfservicemodification.nimc.gov.ng';
  if (lower.includes('voter')) return 'cvr.inecnigeria.org';
  if (lower.includes('tax') || /\btin\b/.test(lower)) return 'taxid.nrs.gov.ng';
  return null;
}

function getRenewTip(idLabel) {
  const lower = (idLabel || '').toLowerCase();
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

function buildSubject(idLabel, daysBefore) {
  if (daysBefore === 30) return `Your ${idLabel} expires in 1 month`;
  if (daysBefore === 14) return `Your ${idLabel} expires in 2 weeks`;
  if (daysBefore === 5) return `Your ${idLabel} expires in 5 days`;
  if (daysBefore === 0) return `Your ${idLabel} expires today`;
  return `Your ${idLabel} expires in ${daysBefore} days`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailHtml({ subject, idLabel, expiryReadable, tip, appLink }) {
  const safeSubject = escapeHtml(subject);
  const safeIdLabel = escapeHtml(idLabel);
  const safeExpiry = escapeHtml(expiryReadable);
  const safeTip = escapeHtml(tip);
  const safeLink = escapeHtml(appLink);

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
            Renew on official portal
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

async function sendResendEmail({ to, subject, html, text }) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: RESEND_FROM_EMAIL,
      to: [to],
      subject,
      html,
      text,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Resend API error ${response.status}: ${errorText}`);
  }
}

async function sendPushToUser(db, { uid, title, body, reminderId, idDocumentId }) {
  const tokenSnap = await db
    .collection('users')
    .doc(uid)
    .collection('fcmTokens')
    .get();

  const tokens = tokenSnap.docs
    .map((d) => d.data().token)
    .filter((t) => typeof t === 'string' && t.length > 0);

  if (tokens.length === 0) return;

  const result = await admin.messaging().sendEachForMulticast({
    tokens,
    notification: { title, body },
    data: {
      reminderId,
      url: `/ids/${idDocumentId}`,
    },
  });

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

function initFirebaseAdmin() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
  if (!raw) {
    throw new Error(
      'Missing FIREBASE_SERVICE_ACCOUNT secret. Add it in GitHub repo Settings > Secrets and variables > Actions.'
    );
  }

  let serviceAccount;
  try {
    serviceAccount = JSON.parse(raw);
  } catch {
    throw new Error(
      'FIREBASE_SERVICE_ACCOUNT is not valid JSON. Copy the entire contents of your downloaded Firebase service account .json file.'
    );
  }

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
  }

  return admin.firestore();
}

async function runTestEmail() {
  if (!RESEND_API_KEY) {
    throw new Error(
      'Missing RESEND_API_KEY secret. Add it in GitHub repo Settings > Secrets and variables > Actions.'
    );
  }

  const todayIso = getTodayIso();
  const subject = 'Your Passport expires in 2 weeks (Test)';
  const expiryReadable = formatReadableDate(todayIso);
  const appLink = `${APP_URL}/notifications`;

  if (DRY_RUN) {
    console.log(`[DRY RUN] Would send test email to ${TEST_EMAIL}`);
    return;
  }

  await sendResendEmail({
    to: TEST_EMAIL,
    subject,
    html: buildEmailHtml({
      subject,
      idLabel: 'Passport',
      expiryReadable,
      tip: 'This is a test reminder email from ID Alerts running on GitHub Actions. Everything is working.',
      appLink,
    }),
    text: `${subject}\n\nThis is a test reminder email from ID Alerts.\nOpen app: ${appLink}`,
  });

  console.log(`Test email sent to ${TEST_EMAIL}.`);
}

async function runDailyReminders() {
  const db = initFirebaseAdmin();
  const todayIso = getTodayIso();
  console.log(`Checking ID Alerts reminders due on ${todayIso} (${TIME_ZONE})...`);

  const dueSnap = await db
    .collectionGroup('reminders')
    .where('scheduledFor', '==', todayIso)
    .where('sent', '==', false)
    .get();

  if (dueSnap.empty) {
    console.log(`No reminders due on ${todayIso}.`);
    return;
  }

  console.log(`Found ${dueSnap.size} reminder(s) due on ${todayIso}.`);
  let failedCount = 0;

  for (const reminderDoc of dueSnap.docs) {
    const reminder = reminderDoc.data();
    const uid = reminder.ownerId;
    if (!uid) continue;

    const userSnap = await db.collection('users').doc(uid).get();
    const userData = userSnap.data() || {};
    const recipientEmail = reminder.recipientEmail || userData.email || null;

    const idDocSnap = await db
      .collection('users')
      .doc(uid)
      .collection('ids')
      .doc(reminder.idDocumentId)
      .get();
    const idDocData = idDocSnap.data() || {};
    const renewalStatus = idDocData.renewalStatus || 'none';

    const subject =
      reminder.subject || buildSubject(reminder.idLabel, reminder.daysBefore);
    const expiryReadable = formatReadableDate(reminder.expiryDate);
    const portalHost = getOfficialPortalHost(reminder.idLabel);
    let tip;
    if (renewalStatus === 'submitted' || renewalStatus === 'ready_for_pickup') {
      tip = `Your renewal is currently marked as ${renewalStatus.replace(/_/g, ' ')}. Once your new ${reminder.idLabel} arrives, open ID Alerts and tap Mark as renewed to update your dates.`;
    } else {
      const baseTip = getRenewTip(reminder.idLabel);
      tip = portalHost ? `${baseTip} Official portal: ${portalHost}` : baseTip;
    }
    const appLink = `${APP_URL}/ids/${reminder.idDocumentId}?action=renew`;

    const wantsEmail =
      reminder.channel === 'email' || reminder.channel === 'both';
    const wantsPush =
      reminder.channel === 'phone' || reminder.channel === 'both';

    if (DRY_RUN) {
      console.log(
        `[DRY RUN] Would process ${reminderDoc.id} (email=${wantsEmail}, push=${wantsPush}, subject="${subject}")`
      );
      continue;
    }

    let hadError = false;

    if (wantsEmail && recipientEmail) {
      if (!RESEND_API_KEY) {
        hadError = true;
        console.error(
          `Cannot send email for reminder ${reminderDoc.id}: RESEND_API_KEY secret is missing.`
        );
      } else {
        try {
          await sendResendEmail({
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
          console.log(`Email sent for reminder ${reminderDoc.id}.`);
        } catch (err) {
          hadError = true;
          console.error(`Failed to send email for reminder ${reminderDoc.id}:`, err);
        }
      }
    }

    if (wantsPush) {
      try {
        await sendPushToUser(db, {
          uid,
          title: 'ID Alerts',
          body: `${subject}. Expiry date: ${expiryReadable}.`,
          reminderId: reminder.id,
          idDocumentId: reminder.idDocumentId,
        });
        console.log(`Push checked/sent for reminder ${reminderDoc.id}.`);
      } catch (err) {
        hadError = true;
        console.error(`Failed to send push for reminder ${reminderDoc.id}:`, err);
      }
    }

    if (hadError) {
      failedCount += 1;
      continue;
    }

    try {
      await reminderDoc.ref.update({
        sent: true,
        sentAt: admin.firestore.FieldValue.serverTimestamp(),
      });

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
      failedCount += 1;
      console.error(`Failed to finalize reminder ${reminderDoc.id}:`, err);
    }
  }

  if (failedCount > 0) {
    throw new Error(`${failedCount} reminder(s) failed to deliver.`);
  }

  console.log('All due reminders processed successfully.');
}

async function main() {
  if (TEST_EMAIL) {
    await runTestEmail();
    return;
  }
  await runDailyReminders();
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
