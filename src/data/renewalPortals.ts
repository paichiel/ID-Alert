import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { IdDocument, RenewalRegion } from '../types/idDocument';

export interface RenewalPortalInfo {
  id: string;
  agencyName: string;
  url: string;
  host: string;
  alternateLabel?: string;
  alternateUrl?: string;
  alternateHost?: string;
  checklist: string[];
  actionLabel: string;
  isCustom?: boolean;
}

const VERIFIED_PORTALS: Record<string, RenewalPortalInfo> = {
  passport: {
    id: 'passport',
    agencyName: 'Nigeria Immigration Service',
    url: 'https://passport.immigration.gov.ng',
    host: 'passport.immigration.gov.ng',
    alternateLabel: 'Diaspora',
    alternateUrl: 'https://passportintl.immigration.gov.ng',
    alternateHost: 'passportintl.immigration.gov.ng',
    actionLabel: 'Open official portal',
    checklist: [
      'Have your NIN slip and current passport details ready.',
      'Select Renewal / Re-issue, not a fresh application.',
      'Save your payment receipt and appointment slip.',
    ],
  },
  'drivers-licence': {
    id: 'drivers-licence',
    agencyName: 'Federal Road Safety Corps',
    url: 'https://nigeriadriverslicence.frsc.gov.ng',
    host: 'nigeriadriverslicence.frsc.gov.ng',
    actionLabel: 'Open official portal',
    checklist: [
      'Open DL Application and choose Renewal of Driver’s Licence.',
      'Keep your old licence number and payment receipt handy.',
      'Book your FRSC centre visit for biometric capture if prompted.',
    ],
  },
  'national-id': {
    id: 'national-id',
    agencyName: 'NIMC Self-Service Portal',
    url: 'https://selfservicemodification.nimc.gov.ng',
    host: 'selfservicemodification.nimc.gov.ng',
    actionLabel: 'Open official portal',
    checklist: [
      'Have your 11-digit NIN ready before signing in.',
      'Check that your name, date of birth, and phone match.',
      'Keep your tracking ID after submitting any update.',
    ],
  },
  'voters-card': {
    id: 'voters-card',
    agencyName: 'INEC Voter Services',
    url: 'https://cvr.inecnigeria.org',
    host: 'cvr.inecnigeria.org',
    actionLabel: 'Open official portal',
    checklist: [
      'Confirm your polling unit and voter status first.',
      'Choose transfer, update, or replacement if needed.',
      'Save your registration slip for collection day.',
    ],
  },
  'tax-id': {
    id: 'tax-id',
    agencyName: 'Nigeria Revenue Service (NRS)',
    url: 'https://taxid.nrs.gov.ng',
    host: 'taxid.nrs.gov.ng',
    alternateLabel: 'TaxPro Max',
    alternateUrl: 'https://taxpromax.firs.gov.ng',
    alternateHost: 'taxpromax.firs.gov.ng',
    actionLabel: 'Open official portal',
    checklist: [
      'Have your NIN or BVN ready to verify or retrieve your Tax ID.',
      'Double-check your registered email and phone number.',
      'Use TaxPro Max if you need to manage tax filings.',
    ],
  },
};

/**
 * Safely parses an HTTPS-only URL and returns its normalized href and hostname.
 * Rejects http:, javascript:, data:, or malformed strings.
 */
export function parseSafeHttpsUrl(
  raw?: string | null
): { href: string; host: string } | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null;
    return { href: parsed.href, host: parsed.hostname };
  } catch {
    return null;
  }
}

/**
 * Resolves the verified official renewal portal (or a safe user-supplied custom HTTPS link)
 * for any saved ID document without modifying stored data.
 */
export function getRenewalPortal(doc: IdDocument): RenewalPortalInfo | null {
  if (doc.type === 'passport') return VERIFIED_PORTALS.passport;
  if (doc.type === 'drivers-licence') return VERIFIED_PORTALS['drivers-licence'];
  if (doc.type === 'national-id') return VERIFIED_PORTALS['national-id'];
  if (doc.type === 'voters-card') return VERIFIED_PORTALS['voters-card'];

  const lowerLabel = (doc.label || '').toLowerCase();
  if (
    lowerLabel.includes('tax id') ||
    lowerLabel.includes('tax identification') ||
    /\btin\b/.test(lowerLabel)
  ) {
    return VERIFIED_PORTALS['tax-id'];
  }

  const custom = parseSafeHttpsUrl(doc.renewalUrl);
  if (custom) {
    return {
      id: 'custom',
      agencyName: doc.issuer || 'Issuing organization',
      url: custom.href,
      host: custom.host,
      actionLabel: 'Open renewal link',
      isCustom: true,
      checklist: [
        'Check the web address carefully before entering any personal details.',
        'Have your ID number ready to copy below.',
        'Come back here after applying to save your new expiry date.',
      ],
    };
  }

  return null;
}

export function resolvePortalEndpoint(
  portal: RenewalPortalInfo,
  region: RenewalRegion = 'domestic'
): { url: string; host: string } {
  if (region === 'diaspora' && portal.alternateUrl && portal.alternateHost) {
    return { url: portal.alternateUrl, host: portal.alternateHost };
  }
  return { url: portal.url, host: portal.host };
}

/**
 * Opens an official portal securely:
 * - On Android / iOS native (Capacitor): opens Chrome Custom Tabs / Safari View Controller
 *   so users stay visually inside ID Alerts while seeing the real HTTPS padlock & URL bar.
 * - On web browsers: opens a new tab with noopener,noreferrer.
 */
export async function openOfficialPortal(url: string): Promise<void> {
  const safe = parseSafeHttpsUrl(url);
  if (!safe) return;

  if (Capacitor.isNativePlatform()) {
    await Browser.open({
      url: safe.href,
      toolbarColor: '#FFFFFF',
      presentationStyle: 'popover',
    });
    return;
  }

  window.open(safe.href, '_blank', 'noopener,noreferrer');
}
