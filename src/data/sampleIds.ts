import { addDaysIso } from '../lib/dates';
import { IdDocument } from '../types/idDocument';

const today = new Date();

/**
 * Realistic Nigerian sample data for Chinedu Okafor and Adaeze Bello.
 * Dates are relative to today so expiry messages stay accurate on review.
 */
export const SAMPLE_IDS: IdDocument[] = [
  {
    id: 'id-passport',
    type: 'passport',
    label: 'Passport',
    holderName: 'Chinedu Okafor',
    issuer: 'Nigeria Immigration Service',
    idNumber: 'A09482716',
    issuedDate: addDaysIso(today, -1814),
    expiryDate: addDaysIso(today, 12),
    reminderDate: addDaysIso(today, 2),
    reminderEnabled: true,
    notes: 'Renewal appointment booked in Ikoyi.',
  },
  {
    id: 'id-national',
    type: 'national-id',
    label: 'National ID',
    holderName: 'Chinedu Okafor',
    issuer: 'NIMC Nigeria',
    idNumber: '74208153924',
    issuedDate: addDaysIso(today, -620),
    expiryDate: addDaysIso(today, 1460),
    reminderDate: addDaysIso(today, 1430),
    reminderEnabled: true,
  },
  {
    id: 'id-licence',
    type: 'drivers-licence',
    label: 'Driver’s Licence',
    holderName: 'Chinedu Okafor',
    issuer: 'FRSC Nigeria',
    idNumber: 'LAG-39201847',
    issuedDate: addDaysIso(today, -820),
    expiryDate: addDaysIso(today, 274),
    reminderDate: addDaysIso(today, 244),
    reminderEnabled: true,
  },
  {
    id: 'id-voters',
    type: 'voters-card',
    label: 'Voter’s Card',
    holderName: 'Adaeze Bello',
    issuer: 'INEC Nigeria',
    idNumber: '90F5B82C7104',
    issuedDate: addDaysIso(today, -910),
    expiryDate: addDaysIso(today, 1605),
    reminderDate: addDaysIso(today, 1575),
    reminderEnabled: false,
  },
  {
    id: 'id-work',
    type: 'others',
    label: 'Work ID',
    holderName: 'Adaeze Bello',
    issuer: 'Lagos Harbour Health',
    idNumber: 'LHH-04819',
    issuedDate: addDaysIso(today, -748),
    expiryDate: addDaysIso(today, -18),
    reminderDate: addDaysIso(today, -25),
    reminderEnabled: true,
    notes: 'Ask HR in Victoria Island for a replacement card.',
  },
];
