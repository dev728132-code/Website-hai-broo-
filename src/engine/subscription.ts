export type SubscriptionPlanId = 'none' | '1h_129' | '1d_259' | 'custom';
export type SubscriptionStatus = 'inactive' | 'active' | 'expired' | 'revoked';

export interface SubscriptionPlanSpec {
  id: '1h_129' | '1d_259';
  name: string;
  shortLabel: string;
  priceInr: number;
  durationMs: number;
  durationLabel: string;
  perks: string[];
}

export const SUBSCRIPTION_PLANS: Record<'1h_129' | '1d_259', SubscriptionPlanSpec> = {
  '1h_129': {
    id: '1h_129',
    name: '1 Hour Quantum Pass',
    shortLabel: '1 HOUR',
    priceInr: 129,
    durationMs: 60 * 60 * 1000,
    durationLabel: '60 Minutes',
    perks: [
      'Full 10,000-Model Ensemble Verdict (BIG/SMALL)',
      'Overdue + Opposite Double Target Numbers',
      'Live WinGo 1M Radar & One-Tap Copy',
    ],
  },
  '1d_259': {
    id: '1d_259',
    name: '1 Day Quantum Pass',
    shortLabel: '1 DAY',
    priceInr: 259,
    durationMs: 24 * 60 * 60 * 1000,
    durationLabel: '24 Hours',
    perks: [
      '24-Hour Continuous 10,000-Model Predictions',
      'Priority Overdue + Opposite Target Numbers',
      'Unlimited Round Tracking & Win/Jackpot Sync',
    ],
  },
};

export const ADMIN_BOOTSTRAP_EMAIL = 'dev728132@gmail.com';

const DEVICE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const AERIX_DEVICE_ID_REGEX = /^AERIX-[A-Z0-9]{4}-[A-Z0-9]{4}$/;

export function isValidAerixDeviceId(id: string | null | undefined): boolean {
  return typeof id === 'string' && AERIX_DEVICE_ID_REGEX.test(id.trim());
}

/**
 * Generates a permanent, collision-resistant AERIX-XXXX-XXXX Device ID
 * uniquely tied to a specific user UID + normalized email address.
 * Never begins with GOJO.
 */
export function generatePermanentDeviceId(uid: string, email?: string | null): string {
  const normalizedEmail = (email ?? '').trim().toLowerCase();
  const seedInput = `${uid.trim()}|${normalizedEmail}|AERIX_AI_PERM_V1`;

  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seedInput.length; i++) {
    const ch = seedInput.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 = (Math.imul(h2 ^ ch, 0x85ebca6b) + ((i + 1) * 0x27d4eb2d)) >>> 0;
  }

  // Final avalanche mix across both 32-bit lanes
  h1 ^= h1 >>> 16;
  h1 = Math.imul(h1, 0x7feb352d) >>> 0;
  h1 ^= h1 >>> 15;

  h2 ^= h2 >>> 16;
  h2 = Math.imul(h2, 0xc2b2ae35) >>> 0;
  h2 ^= h2 >>> 16;

  let block1 = '';
  let block2 = '';
  const base = DEVICE_ALPHABET.length; // 32

  for (let i = 0; i < 4; i++) {
    block1 += DEVICE_ALPHABET[(h1 >>> (i * 5)) % base];
    block2 += DEVICE_ALPHABET[(h2 >>> (i * 5)) % base];
  }

  return `AERIX-${block1}-${block2}`;
}

export function isOwnerEmail(email?: string | null): boolean {
  return (email ?? '').trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL;
}

export function isUserAdmin(
  email?: string | null,
  emailVerified?: boolean,
  hasAdminRecord?: boolean,
): boolean {
  if (!emailVerified) return false;
  if (hasAdminRecord) return true;
  return isOwnerEmail(email);
}

export interface SubscriptionCheckSubject {
  subscriptionPlan?: SubscriptionPlanId;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionExpiresAtMs?: number;
  isSuspended?: boolean;
}

export function hasActivePredictionAccess(
  subject: SubscriptionCheckSubject | null | undefined,
  nowMs: number,
  isAdmin: boolean,
): boolean {
  if (isAdmin) return true;
  if (!subject) return false;
  if (subject.isSuspended) return false;
  if (subject.subscriptionStatus !== 'active') return false;
  const expiresAt = Number(subject.subscriptionExpiresAtMs ?? 0);
  return Number.isFinite(expiresAt) && expiresAt > nowMs;
}

export function computeEffectiveSubscriptionState(
  subject: SubscriptionCheckSubject | null | undefined,
  nowMs: number,
): 'ACTIVE' | 'EXPIRED' | 'REVOKED' | 'SUSPENDED' | 'LOCKED' {
  if (!subject) return 'LOCKED';
  if (subject.isSuspended) return 'SUSPENDED';
  if (subject.subscriptionStatus === 'revoked') return 'REVOKED';
  const expiresAt = Number(subject.subscriptionExpiresAtMs ?? 0);
  if (subject.subscriptionStatus === 'active' && expiresAt > nowMs) return 'ACTIVE';
  if (subject.subscriptionStatus === 'active' && expiresAt > 0 && expiresAt <= nowMs) {
    return 'EXPIRED';
  }
  if (subject.subscriptionStatus === 'expired') return 'EXPIRED';
  return 'LOCKED';
}

export const DEFAULT_UPI_ID = '7563075001@ybl';
export const DEFAULT_PAYEE_NAME = 'AERIX AI';
export const LICENSE_KEY_REGEX = /^[A-Z0-9\-]{8,40}$/;

export function buildUpiPaymentUri(params: {
  upiId?: string | null;
  payeeName?: string | null;
  amountInr: number;
  transactionNote?: string;
}): string {
  const pa = (params.upiId ?? '').trim() || DEFAULT_UPI_ID;
  const pn = (params.payeeName ?? '').trim() || DEFAULT_PAYEE_NAME;
  const amount = Math.max(1, Math.round(params.amountInr));
  const tn = (params.transactionNote ?? 'AERIX AI Subscription').trim().slice(0, 60);

  const search = new URLSearchParams({
    pa,
    pn,
    am: amount.toFixed(2),
    cu: 'INR',
    tn,
  });
  return `upi://pay?${search.toString()}`;
}

export function normalizeLicenseKeyCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

export function isValidLicenseKeyCode(raw: string): boolean {
  return LICENSE_KEY_REGEX.test(normalizeLicenseKeyCode(raw));
}

export function generateRandomLicenseKey(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 8; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const base = DEVICE_ALPHABET.length;
  let b1 = '';
  let b2 = '';
  for (let i = 0; i < 4; i++) {
    b1 += DEVICE_ALPHABET[bytes[i] % base];
    b2 += DEVICE_ALPHABET[bytes[i + 4] % base];
  }
  return `AERIX-KEY-${b1}-${b2}`;
}

export function formatDurationMinutes(durationMinutes: number): string {
  const mins = Math.max(1, Math.round(durationMinutes));
  if (mins % 1440 === 0) {
    const days = mins / 1440;
    return days === 1 ? '1 Day (24h)' : `${days} Days`;
  }
  if (mins % 60 === 0) {
    const hrs = mins / 60;
    return hrs === 1 ? '1 Hour' : `${hrs} Hours`;
  }
  return `${mins} Mins`;
}

export function formatRemainingDuration(expiresAtMs: number, nowMs: number): string {
  const diff = Math.max(0, expiresAtMs - nowMs);
  if (diff <= 0) return 'EXPIRED';
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) {
    return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
  }
  if (hours > 0) {
    return `${hours}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}
