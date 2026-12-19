import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { type RoundOutcome, type SettledRoundEntry } from '../engine/settlement';
import { compareIssueAsc } from '../engine/settlement';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  generatePermanentDeviceId,
  generateRandomLicenseKey,
  isOwnerEmail,
  isValidAerixDeviceId,
  isValidLicenseKeyCode,
  normalizeLicenseKeyCode,
  SUBSCRIPTION_PLANS,
  type SubscriptionPlanId,
  type SubscriptionStatus,
} from '../engine/subscription';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';

export const USER_DEVICE_KEY_PREFIX = 'aerix_ai_device_id_';

export interface UserProfileDoc {
  uid: string;
  email: string;
  displayName: string;
  authProvider: 'google' | 'password';
  deviceId: string;
  soundEnabled: boolean;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionStatus: SubscriptionStatus;
  subscriptionActivatedAtMs: number;
  subscriptionExpiresAtMs: number;
  activatedBy: string;
  isSuspended: boolean;
  lastLoginAtMs: number;
  createdAtMs: number;
}

export interface SubscriptionRequestDoc {
  requestId: string;
  uid: string;
  email: string;
  displayName: string;
  deviceId: string;
  planId: '1h_129' | '1d_259';
  amountInr: 129 | 259;
  paymentRef: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  reviewedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PaymentConfigDoc {
  configId: 'payment';
  upiId: string;
  payeeName: string;
  qrImageUrl: string;
  instructions: string;
  updatedBy: string;
}

export interface AdminRecordDoc {
  uid: string;
  email: string;
  createdAtMs: number;
}

export interface LicenseKeyDoc {
  keyCode: string;
  label: string;
  durationMinutes: number;
  maxDevices: number;
  usedCount: number;
  isRevoked: boolean;
  createdBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface KeyRedemptionDoc {
  keyCode: string;
  uid: string;
  email: string;
  deviceId: string;
  activatedAtMs: number;
  expiresAtMs: number;
  createdAtMs: number;
}

function toEpochMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (
    typeof val === 'object' &&
    val !== null &&
    'toMillis' in val &&
    typeof (val as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return 0;
}

function sanitizeDisplayName(name: string | null | undefined, email: string): string {
  const raw = (name && name.trim()) || email.split('@')[0] || 'AERIX Operator';
  return raw.slice(0, 80);
}

function sanitizeEmail(email: string | null | undefined): string {
  const clean = (email ?? '').trim().slice(0, 254);
  return clean.length >= 3 ? clean : 'user@aerix.local';
}

export function getOrCreatePermanentDeviceIdForUser(
  uid: string,
  email: string | null | undefined,
): string {
  const storageKey = `${USER_DEVICE_KEY_PREFIX}${uid}`;
  try {
    const existing = localStorage.getItem(storageKey);
    if (existing && isValidAerixDeviceId(existing)) {
      return existing;
    }
  } catch {
    // ignore storage read error
  }

  const permanentId = generatePermanentDeviceId(uid, email);
  try {
    localStorage.setItem(storageKey, permanentId);
  } catch {
    // ignore storage write error
  }
  return permanentId;
}

function mapSnapshotToUserProfile(
  d: Record<string, unknown>,
  fallbackUid: string,
): UserProfileDoc {
  const email = sanitizeEmail(typeof d.email === 'string' ? d.email : undefined);
  const uid = typeof d.uid === 'string' && d.uid ? d.uid : fallbackUid;
  const deviceId =
    typeof d.deviceId === 'string' && isValidAerixDeviceId(d.deviceId)
      ? d.deviceId
      : generatePermanentDeviceId(uid, email);

  const planRaw = d.subscriptionPlan;
  const subscriptionPlan: SubscriptionPlanId =
    planRaw === '1h_129' || planRaw === '1d_259' || planRaw === 'custom' ? planRaw : 'none';

  const statusRaw = d.subscriptionStatus;
  const subscriptionStatus: SubscriptionStatus =
    statusRaw === 'active' || statusRaw === 'expired' || statusRaw === 'revoked'
      ? statusRaw
      : 'inactive';

  return {
    uid,
    email,
    displayName: sanitizeDisplayName(
      typeof d.displayName === 'string' ? d.displayName : undefined,
      email,
    ),
    authProvider: d.authProvider === 'password' ? 'password' : 'google',
    deviceId,
    soundEnabled: typeof d.soundEnabled === 'boolean' ? d.soundEnabled : true,
    subscriptionPlan,
    subscriptionStatus,
    subscriptionActivatedAtMs: Math.max(0, Math.trunc(Number(d.subscriptionActivatedAtMs ?? 0))),
    subscriptionExpiresAtMs: Math.max(0, Math.trunc(Number(d.subscriptionExpiresAtMs ?? 0))),
    activatedBy: typeof d.activatedBy === 'string' ? d.activatedBy : '',
    isSuspended: Boolean(d.isSuspended),
    lastLoginAtMs: toEpochMs(d.lastLoginAt),
    createdAtMs: toEpochMs(d.createdAt),
  };
}

function hasCompleteUserProfileSchema(raw: Record<string, unknown>, expectedUid: string): boolean {
  return (
    typeof raw.uid === 'string' &&
    raw.uid === expectedUid &&
    typeof raw.email === 'string' &&
    raw.email.length >= 3 &&
    typeof raw.displayName === 'string' &&
    raw.displayName.length >= 1 &&
    (raw.authProvider === 'google' || raw.authProvider === 'password') &&
    typeof raw.deviceId === 'string' &&
    isValidAerixDeviceId(raw.deviceId) &&
    typeof raw.soundEnabled === 'boolean' &&
    (raw.subscriptionPlan === 'none' ||
      raw.subscriptionPlan === '1h_129' ||
      raw.subscriptionPlan === '1d_259' ||
      raw.subscriptionPlan === 'custom') &&
    (raw.subscriptionStatus === 'inactive' ||
      raw.subscriptionStatus === 'active' ||
      raw.subscriptionStatus === 'expired' ||
      raw.subscriptionStatus === 'revoked') &&
    typeof raw.subscriptionActivatedAtMs === 'number' &&
    Number.isInteger(raw.subscriptionActivatedAtMs) &&
    raw.subscriptionActivatedAtMs >= 0 &&
    typeof raw.subscriptionExpiresAtMs === 'number' &&
    Number.isInteger(raw.subscriptionExpiresAtMs) &&
    raw.subscriptionExpiresAtMs >= 0 &&
    typeof raw.activatedBy === 'string' &&
    typeof raw.isSuspended === 'boolean' &&
    Boolean(raw.lastLoginAt) &&
    Boolean(raw.createdAt) &&
    Boolean(raw.updatedAt)
  );
}

export async function syncUserProfile(params: {
  uid: string;
  email: string | null;
  displayName: string | null;
  authProvider: 'google' | 'password';
  emailVerified: boolean;
}): Promise<UserProfileDoc> {
  const safeEmail = sanitizeEmail(params.email);
  const safeName = sanitizeDisplayName(params.displayName, safeEmail);
  const permanentDeviceId = getOrCreatePermanentDeviceIdForUser(params.uid, safeEmail);

  const defaultProfile: UserProfileDoc = {
    uid: params.uid,
    email: safeEmail,
    displayName: safeName,
    authProvider: params.authProvider,
    deviceId: permanentDeviceId,
    soundEnabled: true,
    subscriptionPlan: 'none',
    subscriptionStatus: 'inactive',
    subscriptionActivatedAtMs: 0,
    subscriptionExpiresAtMs: 0,
    activatedBy: '',
    isSuspended: false,
    lastLoginAtMs: Date.now(),
    createdAtMs: Date.now(),
  };

  const userPath = `users/${params.uid}`;
  const userRef = doc(db, 'users', params.uid);

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: params.uid,
        email: safeEmail,
        displayName: safeName,
        authProvider: params.authProvider,
        deviceId: permanentDeviceId,
        soundEnabled: true,
        subscriptionPlan: 'none',
        subscriptionStatus: 'inactive',
        subscriptionActivatedAtMs: 0,
        subscriptionExpiresAtMs: 0,
        activatedBy: '',
        isSuspended: false,
        lastLoginAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return defaultProfile;
    }

    const raw = snap.data() as Record<string, unknown>;
    const existingDeviceValid =
      typeof raw.deviceId === 'string' && isValidAerixDeviceId(raw.deviceId);
    const resolvedDeviceId = existingDeviceValid
      ? (raw.deviceId as string)
      : permanentDeviceId;

    try {
      localStorage.setItem(`${USER_DEVICE_KEY_PREFIX}${params.uid}`, resolvedDeviceId);
    } catch {
      // ignore
    }

    if (!hasCompleteUserProfileSchema(raw, params.uid)) {
      const repairPayload: Record<string, unknown> = {
        uid: params.uid,
        email: typeof raw.email === 'string' && raw.email.length >= 3 ? raw.email : safeEmail,
        displayName: safeName,
        authProvider:
          raw.authProvider === 'google' || raw.authProvider === 'password'
            ? raw.authProvider
            : params.authProvider,
        deviceId: resolvedDeviceId,
        soundEnabled: typeof raw.soundEnabled === 'boolean' ? raw.soundEnabled : true,
        subscriptionPlan:
          raw.subscriptionPlan === 'none' ||
          raw.subscriptionPlan === '1h_129' ||
          raw.subscriptionPlan === '1d_259' ||
          raw.subscriptionPlan === 'custom'
            ? raw.subscriptionPlan
            : 'none',
        subscriptionStatus:
          raw.subscriptionStatus === 'inactive' ||
          raw.subscriptionStatus === 'active' ||
          raw.subscriptionStatus === 'expired' ||
          raw.subscriptionStatus === 'revoked'
            ? raw.subscriptionStatus
            : 'inactive',
        subscriptionActivatedAtMs:
          typeof raw.subscriptionActivatedAtMs === 'number' &&
          Number.isInteger(raw.subscriptionActivatedAtMs) &&
          raw.subscriptionActivatedAtMs >= 0
            ? raw.subscriptionActivatedAtMs
            : 0,
        subscriptionExpiresAtMs:
          typeof raw.subscriptionExpiresAtMs === 'number' &&
          Number.isInteger(raw.subscriptionExpiresAtMs) &&
          raw.subscriptionExpiresAtMs >= 0
            ? raw.subscriptionExpiresAtMs
            : 0,
        activatedBy: typeof raw.activatedBy === 'string' ? raw.activatedBy.slice(0, 254) : '',
        isSuspended: typeof raw.isSuspended === 'boolean' ? raw.isSuspended : false,
        lastLoginAt: serverTimestamp(),
        createdAt: raw.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(userRef, repairPayload);
    } else if (raw.email !== safeEmail || raw.authProvider !== params.authProvider) {
      await updateDoc(userRef, {
        email: safeEmail,
        displayName: safeName,
        authProvider: params.authProvider,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName: safeName,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const updatedSnap = await getDoc(userRef);
    return mapSnapshotToUserProfile(
      (updatedSnap.data() as Record<string, unknown>) || raw,
      params.uid,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export function subscribeToUserProfile(
  uid: string,
  _emailVerified: boolean,
  onData: (profile: UserProfileDoc) => void,
): Unsubscribe {
  if (!uid) return () => {};
  const userPath = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) return;
      const mapped = mapSnapshotToUserProfile(snap.data() as Record<string, unknown>, uid);
      try {
        localStorage.setItem(`${USER_DEVICE_KEY_PREFIX}${uid}`, mapped.deviceId);
      } catch {
        // ignore
      }
      onData(mapped);
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, userPath);
    },
  );
}

export async function updateUserSoundPreference(
  uid: string,
  soundEnabled: boolean,
  emailVerified: boolean,
): Promise<void> {
  if (!emailVerified) return;
  const userPath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      soundEnabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function fetchUserSettledRounds(
  uid: string,
  emailVerified: boolean,
): Promise<SettledRoundEntry[]> {
  if (!emailVerified) return [];
  const roundsPath = `users/${uid}/rounds`;
  try {
    const q = query(
      collection(db, 'users', uid, 'rounds'),
      where('uid', '==', uid),
      orderBy('issueNumber', 'desc'),
      limit(120),
    );
    const snap = await getDocs(q);
    const entries: SettledRoundEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const predNum = Number(d.predNum);
      const predNum2 = Number(d.predNum2);
      const actualNum = Number(d.actualNum);
      const matchedPred1 = d.outcome !== 'skipped' && predNum === actualNum;
      const matchedPred2 = d.outcome !== 'skipped' && predNum2 === actualNum;
      const isExactMatch = matchedPred1 || matchedPred2;
      const mappedOutcome: RoundOutcome =
        d.outcome === 'skipped'
          ? 'skipped'
          : d.outcome === 'jackpot' || isExactMatch
            ? 'jackpot'
            : d.outcome === 'win'
              ? 'win'
              : 'loss';
      entries.push({
        issueNumber: String(d.issueNumber),
        period3: String(d.period3),
        prediction: d.prediction === 'SMALL' ? 'SMALL' : 'BIG',
        predNum,
        predNum2,
        actualNum,
        actualFamily: d.actualFamily === 'SMALL' ? 'SMALL' : 'BIG',
        outcome: mappedOutcome,
        win: mappedOutcome === 'win' || mappedOutcome === 'jackpot',
        jackpot: mappedOutcome === 'jackpot',
        jackpotStatus:
          mappedOutcome === 'skipped'
            ? 'none'
            : mappedOutcome === 'jackpot'
              ? 'verified'
              : 'unknown',
        jackpotSource:
          mappedOutcome === 'jackpot'
            ? isExactMatch
              ? matchedPred1
                ? 'exact-primary-digit-match'
                : 'exact-companion-digit-match'
              : 'verified-record'
            : 'unreported-by-wingo-1m-api',
        exactNumberMatch: isExactMatch,
        matchedPred1,
        matchedPred2,
        officialVerified: true,
        skipped: mappedOutcome === 'skipped',
        streakAtSettle: Number(d.streakAtSettle ?? 0),
        confidence: Number(d.confidence ?? 50),
        settledTimeLabel: String(d.settledTimeLabel ?? 'Live Draw'),
      });
      });

    entries.sort((a, b) => compareIssueAsc(b.issueNumber, a.issueNumber));
    return entries;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, roundsPath);
  }
}

export async function persistSettledRound(
  uid: string,
  entry: SettledRoundEntry,
  emailVerified: boolean,
): Promise<void> {
  if (!emailVerified) return;
  const issueDigits = entry.issueNumber.replace(/[^0-9]/g, '');
  if (issueDigits.length < 6 || issueDigits.length > 32) return;

  const roundPath = `users/${uid}/rounds/${issueDigits}`;
  const outcome: RoundOutcome =
    entry.outcome === 'skipped' || entry.skipped
      ? 'skipped'
      : entry.outcome === 'jackpot' && entry.jackpot && entry.jackpotStatus === 'verified'
        ? 'jackpot'
        : entry.win
          ? 'win'
          : 'loss';

  try {
    const roundRef = doc(db, 'users', uid, 'rounds', issueDigits);
    const existing = await getDoc(roundRef);
    if (existing.exists()) return;

    await setDoc(roundRef, {
      roundId: issueDigits,
      uid,
      issueNumber: issueDigits,
      period3: entry.period3.slice(0, 6),
      prediction: entry.prediction,
      predNum: Math.max(0, Math.min(9, Math.trunc(entry.predNum))),
      predNum2: Math.max(0, Math.min(9, Math.trunc(entry.predNum2))),
      actualNum: Math.max(0, Math.min(9, Math.trunc(entry.actualNum))),
      actualFamily: entry.actualFamily,
      outcome,
      streakAtSettle: Math.max(0, Math.min(10000, Math.trunc(entry.streakAtSettle))),
      confidence: Math.max(0, Math.min(100, Number(entry.confidence.toFixed(1)))),
      settledTimeLabel: entry.settledTimeLabel.slice(0, 40) || 'Live Draw',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Gracefully handle offline client network errors without crashing UI or throwing uncaught Firestore exceptions
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('network') || msg.includes('unavailable')) {
      console.warn('[AERIX Firestore] Client offline; round persistence queued or skipped:', roundPath);
      return;
    }
    handleFirestoreError(error, OperationType.CREATE, roundPath);
  }
}

export async function clearUserSettledRounds(
  uid: string,
  emailVerified: boolean,
): Promise<void> {
  if (!emailVerified || !uid) return;
  const roundsPath = `users/${uid}/rounds`;
  try {
    // Loop bounded batches of 350 until every round document is cleared
    for (let pass = 0; pass < 20; pass++) {
      const q = query(
        collection(db, 'users', uid, 'rounds'),
        where('uid', '==', uid),
        limit(350),
      );
      const snap = await getDocs(q);
      if (snap.empty) break;

      const batch = writeBatch(db);
      for (const d of snap.docs) {
        batch.delete(d.ref);
      }
      await batch.commit();
      if (snap.size < 350) break;
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('offline') || msg.includes('network') || msg.includes('unavailable')) {
      console.warn('[AERIX Firestore] Client offline during history clear:', roundsPath);
      return;
    }
    handleFirestoreError(error, OperationType.DELETE, roundsPath);
  }
}

// ---------- Subscription Requests & Payment Config ----------

function mapSnapshotToRequest(d: Record<string, unknown>, id: string): SubscriptionRequestDoc {
  const planId = d.planId === '1d_259' ? '1d_259' : '1h_129';
  return {
    requestId: typeof d.requestId === 'string' ? d.requestId : id,
    uid: String(d.uid ?? ''),
    email: sanitizeEmail(typeof d.email === 'string' ? d.email : ''),
    displayName: String(d.displayName ?? 'Operator'),
    deviceId: String(d.deviceId ?? ''),
    planId,
    amountInr: planId === '1d_259' ? 259 : 129,
    paymentRef: typeof d.paymentRef === 'string' ? d.paymentRef : '',
    status: d.status === 'approved' ? 'approved' : d.status === 'rejected' ? 'rejected' : 'pending',
    adminNote: typeof d.adminNote === 'string' ? d.adminNote : '',
    reviewedBy: typeof d.reviewedBy === 'string' ? d.reviewedBy : '',
    createdAtMs: toEpochMs(d.createdAt),
    updatedAtMs: toEpochMs(d.updatedAt),
  };
}

export async function submitSubscriptionRequest(params: {
  uid: string;
  email: string;
  displayName: string;
  deviceId: string;
  planId: '1h_129' | '1d_259';
  paymentRef: string;
  emailVerified: boolean;
}): Promise<void> {
  if (!params.emailVerified) {
    throw new Error('Verify your email first before submitting a subscription request.');
  }
  const cleanRef = (params.paymentRef ?? '').trim();
  if (!cleanRef) {
    throw new Error('Please enter the 12-digit UPI UTR / Transaction Reference number before submitting.');
  }
  const safeDeviceId = isValidAerixDeviceId(params.deviceId)
    ? params.deviceId
    : getOrCreatePermanentDeviceIdForUser(params.uid, params.email);
  const plan = SUBSCRIPTION_PLANS[params.planId];
  const reqId = `req_${params.uid.slice(0, 12)}_${Date.now()}`;
  const path = `subscriptionRequests/${reqId}`;

  try {
    await setDoc(doc(db, 'subscriptionRequests', reqId), {
      requestId: reqId,
      uid: params.uid,
      email: sanitizeEmail(params.email),
      displayName: sanitizeDisplayName(params.displayName, params.email),
      deviceId: safeDeviceId,
      planId: plan.id,
      amountInr: plan.priceInr,
      paymentRef: params.paymentRef.trim().slice(0, 80),
      status: 'pending',
      adminNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToUserSubscriptionRequests(
  uid: string,
  emailVerified: boolean,
  onData: (items: SubscriptionRequestDoc[]) => void,
): Unsubscribe {
  if (!emailVerified) return () => {};
  const q = query(
    collection(db, 'subscriptionRequests'),
    where('uid', '==', uid),
    limit(25),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((docSnap) =>
        mapSnapshotToRequest(docSnap.data() as Record<string, unknown>, docSnap.id),
      );
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'subscriptionRequests');
    },
  );
}

export function subscribeToPaymentConfig(
  _emailVerified: boolean,
  onData: (cfg: PaymentConfigDoc | null) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, 'appConfig', 'payment'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data() as Record<string, unknown>;
      onData({
        configId: 'payment',
        upiId: typeof d.upiId === 'string' ? d.upiId : '',
        payeeName: typeof d.payeeName === 'string' ? d.payeeName : '',
        qrImageUrl: typeof d.qrImageUrl === 'string' ? d.qrImageUrl : '',
        instructions: typeof d.instructions === 'string' ? d.instructions : '',
        updatedBy: typeof d.updatedBy === 'string' ? d.updatedBy : '',
      });
    },
    () => {
      // Ignore if payment config doc does not exist yet
      onData(null);
    },
  );
}

// ---------- Admin Control Operations ----------

export async function checkUserAdminRecord(
  uid: string,
  emailVerified: boolean,
): Promise<boolean> {
  if (!emailVerified) return false;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function ensureOwnerAdminRecord(params: {
  uid: string;
  email: string | null | undefined;
  emailVerified: boolean;
}): Promise<boolean> {
  if (!params.emailVerified || !isOwnerEmail(params.email)) return false;
  const path = `admins/${params.uid}`;
  try {
    const ref = doc(db, 'admins', params.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: params.uid,
        email: sanitizeEmail(params.email).toLowerCase(),
        createdAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ownerSetUserAdminRole(params: {
  targetUid: string;
  targetEmail: string;
  makeAdmin: boolean;
}): Promise<void> {
  const path = `admins/${params.targetUid}`;
  try {
    const ref = doc(db, 'admins', params.targetUid);
    if (params.makeAdmin) {
      await setDoc(ref, {
        uid: params.targetUid,
        email: sanitizeEmail(params.targetEmail).toLowerCase(),
        createdAt: serverTimestamp(),
      });
    } else {
      await deleteDoc(ref);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToAllUsersAdmin(
  onData: (users: UserProfileDoc[]) => void,
): Unsubscribe {
  // Query without orderBy('lastLoginAt') so legacy/partial docs missing lastLoginAt are never silently omitted
  const q = query(collection(db, 'users'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((docSnap) =>
        mapSnapshotToUserProfile(docSnap.data() as Record<string, unknown>, docSnap.id),
      );
      list.sort(
        (a, b) =>
          (b.lastLoginAtMs || b.createdAtMs || 0) - (a.lastLoginAtMs || a.createdAtMs || 0),
      );
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'users');
    },
  );
}

export function subscribeToAllRequestsAdmin(
  onData: (items: SubscriptionRequestDoc[]) => void,
): Unsubscribe {
  const q = query(
    collection(db, 'subscriptionRequests'),
    orderBy('createdAt', 'desc'),
    limit(200),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((docSnap) =>
        mapSnapshotToRequest(docSnap.data() as Record<string, unknown>, docSnap.id),
      );
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'subscriptionRequests');
    },
  );
}

export function subscribeToAdminsList(
  onData: (items: AdminRecordDoc[]) => void,
): Unsubscribe {
  return onSnapshot(
    collection(db, 'admins'),
    (snap) => {
      const list = snap.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          uid: docSnap.id,
          email: String(d.email ?? ''),
          createdAtMs: toEpochMs(d.createdAt),
        };
      });
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'admins');
    },
  );
}

export async function adminActivateUserSubscription(params: {
  targetUid: string;
  planId: SubscriptionPlanId;
  durationMs: number;
  adminEmail: string;
}): Promise<void> {
  const now = Date.now();
  const expiresAt = now + Math.max(60_000, Math.trunc(params.durationMs));
  const path = `users/${params.targetUid}`;
  try {
    await updateDoc(doc(db, 'users', params.targetUid), {
      subscriptionPlan: params.planId,
      subscriptionStatus: 'active',
      subscriptionActivatedAtMs: now,
      subscriptionExpiresAtMs: expiresAt,
      activatedBy: sanitizeEmail(params.adminEmail),
      isSuspended: false,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminRevokeUserSubscription(params: {
  targetUid: string;
  adminEmail: string;
}): Promise<void> {
  const path = `users/${params.targetUid}`;
  try {
    await updateDoc(doc(db, 'users', params.targetUid), {
      subscriptionStatus: 'revoked',
      subscriptionExpiresAtMs: 0,
      activatedBy: sanitizeEmail(params.adminEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetUserSuspended(params: {
  targetUid: string;
  isSuspended: boolean;
  adminEmail: string;
}): Promise<void> {
  const path = `users/${params.targetUid}`;
  try {
    await updateDoc(doc(db, 'users', params.targetUid), {
      isSuspended: params.isSuspended,
      activatedBy: sanitizeEmail(params.adminEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminReviewSubscriptionRequest(params: {
  requestId: string;
  targetUid: string;
  planId: '1h_129' | '1d_259';
  decision: 'approved' | 'rejected';
  adminEmail: string;
  adminNote?: string;
}): Promise<void> {
  const reqPath = `subscriptionRequests/${params.requestId}`;
  const cleanAdmin = sanitizeEmail(params.adminEmail);
  const note = (params.adminNote ?? '').trim().slice(0, 200);

  try {
    if (params.decision === 'approved') {
      const plan = SUBSCRIPTION_PLANS[params.planId];
      await adminActivateUserSubscription({
        targetUid: params.targetUid,
        planId: plan.id,
        durationMs: plan.durationMs,
        adminEmail: cleanAdmin,
      });
    }

    await updateDoc(doc(db, 'subscriptionRequests', params.requestId), {
      status: params.decision,
      adminNote: note,
      reviewedBy: cleanAdmin,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, reqPath);
  }
}

export async function adminFetchUserRounds(targetUid: string): Promise<SettledRoundEntry[]> {
  const roundsPath = `users/${targetUid}/rounds`;
  try {
    const q = query(
      collection(db, 'users', targetUid, 'rounds'),
      orderBy('issueNumber', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const predNum = Number(d.predNum);
      const predNum2 = Number(d.predNum2);
      const actualNum = Number(d.actualNum);
      const matchedPred1 = d.outcome !== 'skipped' && predNum === actualNum;
      const matchedPred2 = d.outcome !== 'skipped' && predNum2 === actualNum;
      const isExactMatch = matchedPred1 || matchedPred2;
      const mappedOutcome: RoundOutcome =
        d.outcome === 'skipped'
          ? 'skipped'
          : d.outcome === 'jackpot' || isExactMatch
            ? 'jackpot'
            : d.outcome === 'win'
              ? 'win'
              : 'loss';
      return {
        issueNumber: String(d.issueNumber),
        period3: String(d.period3),
        prediction: d.prediction === 'SMALL' ? 'SMALL' : 'BIG',
        predNum,
        predNum2,
        actualNum,
        actualFamily: d.actualFamily === 'SMALL' ? 'SMALL' : 'BIG',
        outcome: mappedOutcome,
        win: mappedOutcome === 'win' || mappedOutcome === 'jackpot',
        jackpot: mappedOutcome === 'jackpot',
        jackpotStatus:
          mappedOutcome === 'skipped'
            ? 'none'
            : mappedOutcome === 'jackpot'
              ? 'verified'
              : 'unknown',
        jackpotSource:
          mappedOutcome === 'jackpot'
            ? isExactMatch
              ? matchedPred1
                ? 'exact-primary-digit-match'
                : 'exact-companion-digit-match'
              : 'verified-record'
            : 'unreported-by-wingo-1m-api',
        exactNumberMatch: isExactMatch,
        matchedPred1,
        matchedPred2,
        officialVerified: true,
        skipped: mappedOutcome === 'skipped',
        streakAtSettle: Number(d.streakAtSettle ?? 0),
        confidence: Number(d.confidence ?? 50),
        settledTimeLabel: String(d.settledTimeLabel ?? 'Live Draw'),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, roundsPath);
  }
}

export async function adminSavePaymentConfig(params: {
  upiId: string;
  payeeName: string;
  qrImageUrl: string;
  instructions: string;
  adminEmail: string;
}): Promise<void> {
  const path = 'appConfig/payment';
  try {
    await setDoc(doc(db, 'appConfig', 'payment'), {
      configId: 'payment',
      upiId: params.upiId.trim().slice(0, 120),
      payeeName: params.payeeName.trim().slice(0, 80),
      qrImageUrl: params.qrImageUrl.trim().slice(0, 500),
      instructions: params.instructions.trim().slice(0, 300),
      updatedBy: sanitizeEmail(params.adminEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------- License Key Generation & Instant User Redemption ----------

function mapSnapshotToLicenseKey(d: Record<string, unknown>, id: string): LicenseKeyDoc {
  return {
    keyCode: typeof d.keyCode === 'string' ? d.keyCode : id,
    label: typeof d.label === 'string' ? d.label : '',
    durationMinutes: Math.max(1, Math.trunc(Number(d.durationMinutes ?? 60))),
    maxDevices: Math.max(1, Math.trunc(Number(d.maxDevices ?? 1))),
    usedCount: Math.max(0, Math.trunc(Number(d.usedCount ?? 0))),
    isRevoked: Boolean(d.isRevoked),
    createdBy: typeof d.createdBy === 'string' ? d.createdBy : '',
    createdAtMs: toEpochMs(d.createdAt),
    updatedAtMs: toEpochMs(d.updatedAt),
  };
}

export function subscribeToLicenseKeysAdmin(
  onData: (keys: LicenseKeyDoc[]) => void,
): Unsubscribe {
  const q = query(collection(db, 'licenseKeys'), orderBy('createdAt', 'desc'), limit(500));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((docSnap) =>
        mapSnapshotToLicenseKey(docSnap.data() as Record<string, unknown>, docSnap.id),
      );
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'licenseKeys');
    },
  );
}

export async function adminCreateLicenseKey(params: {
  customKeyCode?: string;
  label: string;
  durationMinutes: number;
  maxDevices: number;
  adminEmail: string;
}): Promise<LicenseKeyDoc> {
  const keyCode = params.customKeyCode?.trim()
    ? normalizeLicenseKeyCode(params.customKeyCode)
    : generateRandomLicenseKey();

  if (!isValidLicenseKeyCode(keyCode)) {
    throw new Error('Key code must be 8-40 chars (A-Z, 0-9, hyphens only).');
  }

  const durationMinutes = Math.max(1, Math.min(432000, Math.trunc(params.durationMinutes)));
  const maxDevices = Math.max(1, Math.min(500, Math.trunc(params.maxDevices)));
  const label = params.label.trim().slice(0, 80);
  const createdBy = sanitizeEmail(params.adminEmail);
  const path = `licenseKeys/${keyCode}`;

  try {
    const ref = doc(db, 'licenseKeys', keyCode);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      throw new Error(`Key ${keyCode} already exists. Please use a different key code.`);
    }

    await setDoc(ref, {
      keyCode,
      label,
      durationMinutes,
      maxDevices,
      usedCount: 0,
      isRevoked: false,
      createdBy,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = Date.now();
    return {
      keyCode,
      label,
      durationMinutes,
      maxDevices,
      usedCount: 0,
      isRevoked: false,
      createdBy,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function adminSetLicenseKeyRevoked(params: {
  keyCode: string;
  isRevoked: boolean;
}): Promise<void> {
  const path = `licenseKeys/${params.keyCode}`;
  try {
    await updateDoc(doc(db, 'licenseKeys', params.keyCode), {
      isRevoked: params.isRevoked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminFetchKeyRedemptions(keyCode: string): Promise<KeyRedemptionDoc[]> {
  const path = `licenseKeys/${keyCode}/redemptions`;
  try {
    const q = query(
      collection(db, 'licenseKeys', keyCode, 'redemptions'),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        keyCode: String(d.keyCode ?? keyCode),
        uid: String(d.uid ?? ''),
        email: String(d.email ?? ''),
        deviceId: String(d.deviceId ?? docSnap.id),
        activatedAtMs: Number(d.activatedAtMs ?? 0),
        expiresAtMs: Number(d.expiresAtMs ?? 0),
        createdAtMs: toEpochMs(d.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminDeleteLicenseKey(keyCode: string): Promise<void> {
  const path = `licenseKeys/${keyCode}`;
  try {
    const redemptionsSnap = await getDocs(collection(db, 'licenseKeys', keyCode, 'redemptions'));
    for (const d of redemptionsSnap.docs) {
      await deleteDoc(d.ref);
    }
    await deleteDoc(doc(db, 'licenseKeys', keyCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function redeemLicenseKeyForUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  authProvider?: 'google' | 'password';
  rawKeyCode: string;
  emailVerified: boolean;
}): Promise<{
  keyCode: string;
  durationMinutes: number;
  expiresAtMs: number;
  reactivated: boolean;
  updatedProfile: UserProfileDoc;
}> {
  const currentUser = auth.currentUser;
  if (currentUser && currentUser.uid === params.uid) {
    try {
      await currentUser.reload();
    } catch {
      // ignore offline/transient reload errors
    }
    try {
      await currentUser.getIdToken(true);
    } catch {
      // ignore transient token refresh errors
    }
  }

  const keyCode = normalizeLicenseKeyCode(params.rawKeyCode);
  if (!isValidLicenseKeyCode(keyCode)) {
    throw new Error('Enter a valid License Key (8-40 chars, e.g. AERIX-KEY-XXXX-XXXX).');
  }

  const safeEmail = sanitizeEmail(params.email || ADMIN_BOOTSTRAP_EMAIL);
  const keyPath = `licenseKeys/${keyCode}`;
  const userPath = `users/${params.uid}`;
  const keyRef = doc(db, 'licenseKeys', keyCode);
  const userRef = doc(db, 'users', params.uid);

  let keySnap;
  try {
    keySnap = await getDoc(keyRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, keyPath);
  }

  if (!keySnap.exists()) {
    throw new Error('License Key not found. Check the key code and try again.');
  }

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  const resolvedAuthProvider: 'google' | 'password' =
    params.authProvider ??
    (currentUser?.providerData[0]?.providerId === 'password' ? 'password' : 'google');
  const resolvedDisplayName = params.displayName ?? currentUser?.displayName ?? null;
  const effectiveVerified =
    currentUser && currentUser.uid === params.uid
      ? currentUser.emailVerified
      : params.emailVerified;

  let userData: UserProfileDoc;
  if (!userSnap.exists()) {
    userData = await syncUserProfile({
      uid: params.uid,
      email: safeEmail,
      displayName: resolvedDisplayName,
      authProvider: resolvedAuthProvider,
      emailVerified: effectiveVerified,
    });
  } else {
    const rawUser = userSnap.data() as Record<string, unknown>;
    if (!hasCompleteUserProfileSchema(rawUser, params.uid)) {
      userData = await syncUserProfile({
        uid: params.uid,
        email: safeEmail,
        displayName: resolvedDisplayName,
        authProvider: resolvedAuthProvider,
        emailVerified: effectiveVerified,
      });
    } else {
      userData = mapSnapshotToUserProfile(rawUser, params.uid);
    }
  }

  const keyData = mapSnapshotToLicenseKey(keySnap.data() as Record<string, unknown>, keyCode);

  if (userData.isSuspended) {
    throw new Error('Your account is suspended by Admin.');
  }
  if (keyData.isRevoked) {
    throw new Error('This License Key has been disabled by Admin.');
  }

  const redemptionPath = `licenseKeys/${keyCode}/redemptions/${userData.deviceId}`;
  const redemptionRef = doc(db, 'licenseKeys', keyCode, 'redemptions', userData.deviceId);

  let existingRedemption;
  try {
    existingRedemption = await getDoc(redemptionRef);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      throw new Error('This License Key is already linked to a different account on this device.');
    }
    handleFirestoreError(error, OperationType.GET, redemptionPath);
  }

  const alreadyRedeemedThisDevice = existingRedemption.exists();
  if (alreadyRedeemedThisDevice) {
    const existingData = existingRedemption.data() as Record<string, unknown>;
    if (typeof existingData.uid === 'string' && existingData.uid && existingData.uid !== params.uid) {
      throw new Error('This License Key is already linked to a different account on this device.');
    }
  } else if (keyData.usedCount >= keyData.maxDevices) {
    throw new Error(`Device limit reached (${keyData.usedCount}/${keyData.maxDevices} devices used).`);
  }

  const now = Date.now();
  const expiresAtMs = now + keyData.durationMinutes * 60_000;

  try {
    const batch = writeBatch(db);
    if (alreadyRedeemedThisDevice) {
      batch.update(redemptionRef, {
        email: safeEmail,
        activatedAtMs: now,
        expiresAtMs,
      });
    } else {
      batch.set(redemptionRef, {
        keyCode,
        uid: params.uid,
        email: safeEmail,
        deviceId: userData.deviceId,
        activatedAtMs: now,
        expiresAtMs,
        createdAt: serverTimestamp(),
      });
      batch.update(keyRef, {
        usedCount: keyData.usedCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(userRef, {
      subscriptionPlan: 'custom',
      subscriptionStatus: 'active',
      subscriptionActivatedAtMs: now,
      subscriptionExpiresAtMs: expiresAtMs,
      activatedBy: `KEY:${keyCode}`,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();

    const updatedProfile: UserProfileDoc = {
      ...userData,
      subscriptionPlan: 'custom',
      subscriptionStatus: 'active',
      subscriptionActivatedAtMs: now,
      subscriptionExpiresAtMs: expiresAtMs,
      activatedBy: `KEY:${keyCode}`,
    };

    return {
      keyCode,
      durationMinutes: keyData.durationMinutes,
      expiresAtMs,
      reactivated: alreadyRedeemedThisDevice,
      updatedProfile,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, keyPath);
  }
}
