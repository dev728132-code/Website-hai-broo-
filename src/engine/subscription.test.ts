import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpiPaymentUri,
  computeEffectiveSubscriptionState,
  DEFAULT_UPI_ID,
  formatDurationMinutes,
  formatRemainingDuration,
  generatePermanentDeviceId,
  generateRandomLicenseKey,
  hasActivePredictionAccess,
  isOwnerEmail,
  isUserAdmin,
  isValidAerixDeviceId,
  isValidLicenseKeyCode,
  normalizeLicenseKeyCode,
  SUBSCRIPTION_PLANS,
} from './subscription';

test('generatePermanentDeviceId creates unique permanent AERIX-prefixed IDs per Gmail/UID and never GOJO', () => {
  const idA1 = generatePermanentDeviceId('uid_alpha_1', 'alice@gmail.com');
  const idA2 = generatePermanentDeviceId('uid_alpha_1', 'ALICE@gmail.com');
  const idB = generatePermanentDeviceId('uid_beta_2', 'bob@gmail.com');

  assert.equal(idA1, idA2, 'Same user UID + email must produce same permanent ID');
  assert.notEqual(idA1, idB, 'Different Gmail accounts must get unique Device IDs');
  assert.equal(idA1.startsWith('AERIX-'), true);
  assert.equal(idA1.startsWith('GOJO-'), false);
  assert.equal(isValidAerixDeviceId(idA1), true);
  assert.equal(isValidAerixDeviceId(idB), true);
  assert.equal(isValidAerixDeviceId('GOJO-ABCD-EFGH'), false);
});

test('Official subscription plans match exact pricing and durations (1h=129, 1d=259)', () => {
  assert.equal(SUBSCRIPTION_PLANS['1h_129'].priceInr, 129);
  assert.equal(SUBSCRIPTION_PLANS['1h_129'].durationMs, 3_600_000);
  assert.equal(SUBSCRIPTION_PLANS['1d_259'].priceInr, 259);
  assert.equal(SUBSCRIPTION_PLANS['1d_259'].durationMs, 86_400_000);
});

test('buildUpiPaymentUri generates exact amount NPCI UPI URI with 7563075001@ybl default and Bank Name', () => {
  assert.equal(DEFAULT_UPI_ID, '7563075001@ybl');

  const uri1h = buildUpiPaymentUri({
    upiId: DEFAULT_UPI_ID,
    payeeName: 'HDFC BANK',
    amountInr: 129,
    transactionNote: 'AERIX-1234 1H',
  });
  assert.equal(uri1h.startsWith('upi://pay?'), true);
  const params1h = new URLSearchParams(uri1h.replace('upi://pay?', ''));
  assert.equal(params1h.get('pa'), '7563075001@ybl');
  assert.equal(params1h.get('pn'), 'HDFC BANK');
  assert.equal(params1h.get('am'), '129.00');
  assert.equal(params1h.get('cu'), 'INR');

  const uri1d = buildUpiPaymentUri({
    upiId: '',
    payeeName: '',
    amountInr: 259,
  });
  const params1d = new URLSearchParams(uri1d.replace('upi://pay?', ''));
  assert.equal(params1d.get('pa'), '7563075001@ybl');
  assert.equal(params1d.get('am'), '259.00');
});

test('License key generator, normalizer, validator, and duration labels work cleanly', () => {
  const key = generateRandomLicenseKey();
  assert.equal(key.startsWith('AERIX-KEY-'), true);
  assert.equal(isValidLicenseKeyCode(key), true);
  assert.equal(normalizeLicenseKeyCode('  aerix-key-ab12-cd34 '), 'AERIX-KEY-AB12-CD34');
  assert.equal(isValidLicenseKeyCode('bad!@#'), false);
  assert.equal(formatDurationMinutes(60), '1 Hour');
  assert.equal(formatDurationMinutes(1440), '1 Day (24h)');
  assert.equal(formatDurationMinutes(90), '90 Mins');
});

test('Prediction access is strictly locked unless user has active unexpired subscription or is verified admin', () => {
  const now = 1_700_000_000_000;

  assert.equal(hasActivePredictionAccess(null, now, false), false);
  assert.equal(
    hasActivePredictionAccess(
      { subscriptionStatus: 'inactive', subscriptionExpiresAtMs: 0, isSuspended: false },
      now,
      false,
    ),
    false,
  );
  assert.equal(
    hasActivePredictionAccess(
      { subscriptionStatus: 'active', subscriptionExpiresAtMs: now - 1000, isSuspended: false },
      now,
      false,
    ),
    false,
  );
  assert.equal(
    hasActivePredictionAccess(
      { subscriptionStatus: 'active', subscriptionExpiresAtMs: now + 60_000, isSuspended: true },
      now,
      false,
    ),
    false,
  );
  assert.equal(
    hasActivePredictionAccess(
      { subscriptionStatus: 'revoked', subscriptionExpiresAtMs: now + 60_000, isSuspended: false },
      now,
      false,
    ),
    false,
  );
  assert.equal(
    hasActivePredictionAccess(
      { subscriptionStatus: 'active', subscriptionExpiresAtMs: now + 60_000, isSuspended: false },
      now,
      false,
    ),
    true,
  );
  assert.equal(hasActivePredictionAccess(null, now, true), true);
});

test('Admin verification requires emailVerified and owner email check is case-insensitive', () => {
  assert.equal(isOwnerEmail('dev728132@gmail.com'), true);
  assert.equal(isOwnerEmail('  Dev728132@GMAIL.com '), true);
  assert.equal(isOwnerEmail('other@gmail.com'), false);

  assert.equal(isUserAdmin('dev728132@gmail.com', false), false);
  assert.equal(isUserAdmin('dev728132@gmail.com', true), true);
  assert.equal(isUserAdmin('Dev728132@gmail.com', true), true);
  assert.equal(isUserAdmin('other@gmail.com', true), false);
  assert.equal(isUserAdmin('other@gmail.com', true, true), true);

  const now = 1_700_000_000_000;
  assert.equal(formatRemainingDuration(now + 3_665_000, now), '1h 01m 05s');
  assert.equal(formatRemainingDuration(now - 5, now), 'EXPIRED');
  assert.equal(
    computeEffectiveSubscriptionState(
      { subscriptionStatus: 'active', subscriptionExpiresAtMs: now - 500, isSuspended: false },
      now,
    ),
    'EXPIRED',
  );
});
