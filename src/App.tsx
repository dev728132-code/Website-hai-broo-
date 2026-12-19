import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Cpu, Crown, MailCheck, RefreshCw, Volume2, VolumeX } from 'lucide-react';
import { AboutTab } from './components/AboutTab';
import { AdminTab } from './components/AdminTab';
import { AuthTerminal3D } from './components/AuthTerminal3D';
import { BottomNav, type TerminalTab } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameTab } from './components/GameTab';
import { HistoryTab } from './components/HistoryTab';
import { PredictionTerminal } from './components/PredictionTerminal';
import { ResultModal } from './components/ResultModal';
import { StatsTab } from './components/StatsTab';
import { formatCopyPrediction, getMemoizedEnsemblePrediction } from './engine/ensemble900';
import { createOnlineLearnerState } from './engine/onlineLearner';
import {
  compareIssueAsc,
  computeHistoryStats,
  getCountdown1mSeconds,
  getFallbackWingo1mPeriod,
  getLast3Digits,
  settleChronologicalRounds,
  type OfficialDrawItem,
  type SettledRoundEntry,
} from './engine/settlement';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  formatDurationMinutes,
  generatePermanentDeviceId,
  generateRandomLicenseKey,
  hasActivePredictionAccess,
  isOwnerEmail,
  isUserAdmin,
  isValidAerixDeviceId,
  isValidLicenseKeyCode,
  normalizeLicenseKeyCode,
  type SubscriptionPlanId,
} from './engine/subscription';
import { auth, googleProvider } from './firebase';
import {
  adminActivateUserSubscription,
  adminCreateLicenseKey,
  adminDeleteLicenseKey,
  adminFetchKeyRedemptions,
  adminFetchUserRounds,
  adminReviewSubscriptionRequest,
  adminRevokeUserSubscription,
  adminSavePaymentConfig,
  adminSetLicenseKeyRevoked,
  adminSetUserSuspended,
  checkUserAdminRecord,
  clearUserSettledRounds,
  ensureOwnerAdminRecord,
  fetchUserSettledRounds,
  getOrCreatePermanentDeviceIdForUser,
  ownerSetUserAdminRole,
  persistSettledRound,
  redeemLicenseKeyForUser,
  submitSubscriptionRequest,
  subscribeToAdminsList,
  subscribeToAllRequestsAdmin,
  subscribeToAllUsersAdmin,
  subscribeToLicenseKeysAdmin,
  subscribeToPaymentConfig,
  subscribeToUserProfile,
  subscribeToUserSubscriptionRequests,
  syncUserProfile,
  updateUserSoundPreference,
  type AdminRecordDoc,
  type LicenseKeyDoc,
  type PaymentConfigDoc,
  type SubscriptionRequestDoc,
  type UserProfileDoc,
} from './services/firestoreService';
import {
  analyzeRoundWithGemini,
  getCachedGeminiAnalysis,
  type GeminiAnalysisState,
} from './services/geminiService';
import { fetchRealWingo1mHistory, type FeedSource } from './services/lotteryApi';
import { PatternWorkerClient } from './services/patternWorkerClient';
import type { PatternIntelligenceReport } from './engine/patternIntelligence';

const LAST_REMEMBERED_DEVICE_KEY = 'aerix_ai_last_device_id';

function readRememberedDeviceId(): string | null {
  try {
    const val = localStorage.getItem(LAST_REMEMBERED_DEVICE_KEY);
    return isValidAerixDeviceId(val) ? val : null;
  } catch {
    return null;
  }
}

function playToneChime(kind: 'win' | 'loss' | 'jackpot' | 'skipped'): void {
  if (kind === 'skipped') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      kind === 'jackpot'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : kind === 'win'
          ? [523.25, 659.25, 783.99]
          : [311.13, 246.94];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'loss' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.26);
    });
  } catch {
    // ignore Web Audio errors on autoplay-restricted contexts
  }
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.focus();
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code)
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing login.';
    case 'auth/popup-blocked':
      return 'Sign-in popup was blocked by browser settings. Please allow popups and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console. Use Continue with Google or enable Email/Password provider in Firebase Authentication.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Sign In instead.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please verify and try again.';
    case 'auth/weak-password':
      return 'Password is too weak. Choose at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/network-request-failed':
      return 'Network connection error while contacting authentication server.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

interface QaParams {
  active: boolean;
  view: string | null;
  tab: TerminalTab;
  modal: 'win' | 'loss' | 'jackpot' | 'skipped' | null;
  subState: 'active' | 'locked';
  qaAdmin: boolean;
  seedHistory: boolean;
}

function readLocalhostQaParams(): QaParams {
  if (typeof window === 'undefined') {
    return {
      active: false,
      view: null,
      tab: 'home',
      modal: null,
      subState: 'active',
      qaAdmin: false,
      seedHistory: false,
    };
  }
  const host = window.location.hostname;
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  if (!isLocal) {
    return {
      active: false,
      view: null,
      tab: 'home',
      modal: null,
      subState: 'active',
      qaAdmin: false,
      seedHistory: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const view = params.get('qa_view');
  const tabRaw = params.get('qa_tab');
  const modalRaw = params.get('qa_modal');
  const subRaw = params.get('qa_sub');
  const qaAdmin = params.get('qa_admin') === '1' || tabRaw === 'admin';
  const seedHistory = params.get('qa_seed_history') === '1';
  const tab: TerminalTab =
    tabRaw === 'game' ||
    tabRaw === 'history' ||
    tabRaw === 'stats' ||
    tabRaw === 'admin' ||
    tabRaw === 'about'
      ? tabRaw
      : 'home';
  const modal =
    modalRaw === 'win' || modalRaw === 'loss' || modalRaw === 'jackpot' || modalRaw === 'skipped'
      ? modalRaw
      : null;
  return {
    active: Boolean(view),
    view,
    tab,
    modal,
    subState: subRaw === 'locked' ? 'locked' : 'active',
    qaAdmin,
    seedHistory,
  };
}

function buildQaPreviewEntry(kind: 'win' | 'loss' | 'jackpot' | 'skipped'): SettledRoundEntry {
  const isSkipped = kind === 'skipped';
  const predNum: number = 7;
  const predNum2: number = 2;
  const actualNum: number = kind === 'loss' ? 3 : kind === 'jackpot' ? 7 : 8;
  const matchedPred1 = !isSkipped && predNum === actualNum;
  const matchedPred2 = !isSkipped && predNum2 === actualNum;
  return {
    issueNumber:
      kind === 'skipped'
        ? '20261121100001889'
        : kind === 'jackpot'
          ? '20261121100001888'
          : kind === 'win'
            ? '20261121100001887'
            : '20261121100001886',
    period3:
      kind === 'skipped' ? '889' : kind === 'jackpot' ? '888' : kind === 'win' ? '887' : '886',
    prediction: 'BIG',
    predNum,
    predNum2,
    actualNum,
    actualFamily: kind === 'loss' ? 'SMALL' : 'BIG',
    outcome: kind,
    win: kind === 'win' || kind === 'jackpot',
    jackpot: kind === 'jackpot',
    jackpotStatus: isSkipped ? 'none' : kind === 'jackpot' ? 'verified' : 'unknown',
    jackpotSource:
      isSkipped
        ? 'round-skipped'
        : kind === 'jackpot'
          ? 'qa-authoritative-jackpot-verified'
          : 'unreported-by-wingo-1m-api',
    exactNumberMatch: matchedPred1 || matchedPred2,
    matchedPred1,
    matchedPred2,
    officialVerified: true,
    skipped: isSkipped,
    streakAtSettle: kind === 'win' ? 3 : kind === 'jackpot' ? 1 : 0,
    confidence: 86,
    settledTimeLabel: '12:34:00',
  };
}

function buildQaMockUsers(now: number): UserProfileDoc[] {
  return [
    {
      uid: 'qa_admin_1',
      email: ADMIN_BOOTSTRAP_EMAIL,
      displayName: 'AERIX Owner',
      authProvider: 'google',
      deviceId: generatePermanentDeviceId('qa_admin_1', ADMIN_BOOTSTRAP_EMAIL),
      soundEnabled: true,
      subscriptionPlan: 'custom',
      subscriptionStatus: 'active',
      subscriptionActivatedAtMs: now - 300_000,
      subscriptionExpiresAtMs: now + 86_000_000,
      activatedBy: ADMIN_BOOTSTRAP_EMAIL,
      isSuspended: false,
      lastLoginAtMs: now - 5_000,
      createdAtMs: now - 86_400_000,
    },
    {
      uid: 'qa_user_1',
      email: 'arjun.trader@gmail.com',
      displayName: 'Arjun',
      authProvider: 'google',
      deviceId: generatePermanentDeviceId('qa_user_1', 'arjun.trader@gmail.com'),
      soundEnabled: true,
      subscriptionPlan: '1d_259',
      subscriptionStatus: 'active',
      subscriptionActivatedAtMs: now - 600_000,
      subscriptionExpiresAtMs: now + 85_800_000,
      activatedBy: ADMIN_BOOTSTRAP_EMAIL,
      isSuspended: false,
      lastLoginAtMs: now - 120_000,
      createdAtMs: now - 3_600_000,
    },
    {
      uid: 'qa_user_2',
      email: 'rohan.play@gmail.com',
      displayName: 'Rohan',
      authProvider: 'password',
      deviceId: generatePermanentDeviceId('qa_user_2', 'rohan.play@gmail.com'),
      soundEnabled: true,
      subscriptionPlan: 'none',
      subscriptionStatus: 'inactive',
      subscriptionActivatedAtMs: 0,
      subscriptionExpiresAtMs: 0,
      activatedBy: '',
      isSuspended: false,
      lastLoginAtMs: now - 30_000,
      createdAtMs: now - 1_800_000,
    },
  ];
}

function buildQaMockRequests(now: number): SubscriptionRequestDoc[] {
  return [
    {
      requestId: 'qa_req_1',
      uid: 'qa_user_2',
      email: 'rohan.play@gmail.com',
      displayName: 'Rohan',
      deviceId: generatePermanentDeviceId('qa_user_2', 'rohan.play@gmail.com'),
      planId: '1h_129',
      amountInr: 129,
      paymentRef: 'UTR4290184910',
      status: 'pending',
      adminNote: '',
      reviewedBy: '',
      createdAtMs: now - 45_000,
      updatedAtMs: now - 45_000,
    },
  ];
}

function buildQaMockKeys(now: number): LicenseKeyDoc[] {
  return [
    {
      keyCode: 'AERIX-KEY-VIP1-2026',
      label: 'VIP 5-Device 24H Promo',
      durationMinutes: 1440,
      maxDevices: 5,
      usedCount: 1,
      isRevoked: false,
      createdBy: ADMIN_BOOTSTRAP_EMAIL,
      createdAtMs: now - 120_000,
      updatedAtMs: now - 60_000,
    },
    {
      keyCode: 'AERIX-KEY-TEST-1HR1',
      label: 'Demo 1-Hour Single Device',
      durationMinutes: 60,
      maxDevices: 1,
      usedCount: 0,
      isRevoked: false,
      createdBy: ADMIN_BOOTSTRAP_EMAIL,
      createdAtMs: now - 30_000,
      updatedAtMs: now - 30_000,
    },
  ];
}

function TerminalApp() {
  const qa = useMemo(() => readLocalhostQaParams(), []);

  const [rememberedDeviceId, setRememberedDeviceId] = useState<string | null>(() =>
    readRememberedDeviceId(),
  );
  const [user, setUser] = useState<User | null>(null);
  const [authSyncTick, setAuthSyncTick] = useState(0);
  const [authReady, setAuthReady] = useState<boolean>(qa.active);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfileDoc | null>(null);
  const [hasAdminRecord, setHasAdminRecord] = useState<boolean>(false);
  const [userRequests, setUserRequests] = useState<SubscriptionRequestDoc[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigDoc | null>(null);

  // Admin Live State
  const [adminUsers, setAdminUsers] = useState<UserProfileDoc[]>(() =>
    qa.active && qa.qaAdmin ? buildQaMockUsers(Date.now()) : [],
  );
  const [adminRequests, setAdminRequests] = useState<SubscriptionRequestDoc[]>(() =>
    qa.active && qa.qaAdmin ? buildQaMockRequests(Date.now()) : [],
  );
  const [licenseKeys, setLicenseKeys] = useState<LicenseKeyDoc[]>(() =>
    qa.active ? buildQaMockKeys(Date.now()) : [],
  );
  const [adminsList, setAdminsList] = useState<AdminRecordDoc[]>([]);

  const [activeTab, setActiveTab] = useState<TerminalTab>(qa.tab);
  const [qaKeyExpiresAtMs, setQaKeyExpiresAtMs] = useState<number>(0);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Target Mode & Live Wallet State
  const [isTargetActive, setIsTargetActive] = useState<boolean>(false);
  const [targetConfig, setTargetConfig] = useState<{
    bankroll: number;
    targetProfit: number;
    marketType: string;
    stakes: number[];
  } | null>(null);
  const [walletBalance, setWalletBalance] = useState<number>(100);
  const [netProfitLoss, setNetProfitLoss] = useState<number>(0);

  const handleStartTargetMode = useCallback((config: { bankroll: number; targetProfit: number; marketType: string; stakes: number[] }) => {
    setIsTargetActive(true);
    setTargetConfig(config);
    setWalletBalance(config.bankroll);
    setNetProfitLoss(0);
    showToast(`TARGET MODE ACTIVE · Bankroll ₹${config.bankroll} · Target ₹${config.targetProfit}`);
  }, []);

  const handleStopTargetMode = useCallback(() => {
    setIsTargetActive(false);
    setTargetConfig(null);
    showToast('TARGET MODE STOPPED & RESET');
  }, []);

  // Live Real WinGo 1M Data State (NO fake/demo data)
  const [feedStatus, setFeedStatus] = useState<'ONLINE' | 'OFFLINE' | 'CONNECTING'>('CONNECTING');
  const [feedSource, setFeedSource] = useState<FeedSource>('OFFLINE');
  const [feedError, setFeedError] = useState<string | null>(null);
  const [rawDrawsDesc, setRawDrawsDesc] = useState<OfficialDrawItem[]>([]);
  const [countdownSec, setCountdownSec] = useState<number>(() => getCountdown1mSeconds());

  // User Session Cutoff & History State
  const [sessionStartIssue, setSessionStartIssue] = useState<string>('');
  const [resetCutoffIssue, setResetCutoffIssue] = useState<string>('');
  const [isClearingHistory, setIsClearingHistory] = useState<boolean>(false);
  const [cloudEntries, setCloudEntries] = useState<SettledRoundEntry[]>(() =>
    qa.active && qa.seedHistory
      ? [
          buildQaPreviewEntry('skipped'),
          buildQaPreviewEntry('jackpot'),
          buildQaPreviewEntry('win'),
          buildQaPreviewEntry('loss'),
        ]
      : [],
  );
  const [geminiState, setGeminiState] = useState<GeminiAnalysisState | null>(null);
  const [deepAnalyzing, setDeepAnalyzing] = useState<boolean>(false);
  const [deepScanProgressPct, setDeepScanProgressPct] = useState<number>(0);
  const [deepScanRemainingSec, setDeepScanRemainingSec] = useState<number>(0);
  const [activeModalEntry, setActiveModalEntry] = useState<SettledRoundEntry | null>(() =>
    qa.active && qa.modal ? buildQaPreviewEntry(qa.modal) : null,
  );
  const handleCloseModal = useCallback(() => {
    setActiveModalEntry(null);
  }, []);

  const initialHydrationDoneRef = useRef<boolean>(false);
  const historyClearEpochRef = useRef<number>(0);
  const lastAnnouncedIssueRef = useRef<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const lastMinuteRollRef = useRef<number>(-1);
  const serverOffsetMsRef = useRef<number>(0);
  const pollInFlightRef = useRef<boolean>(false);
  const lastDrawsSignatureRef = useRef<string>('');
  const analyzedPeriodsRef = useRef<Set<string> | null>(null);
  if (analyzedPeriodsRef.current === null) {
    const initialSet = new Set<string>();
    try {
      const saved = sessionStorage.getItem('aerix_deep_analyzed_periods_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          for (const item of parsed) {
            if (typeof item === 'string' && item) initialSet.add(item);
          }
        }
      }
    } catch {
      // ignore storage read error
    }
    analyzedPeriodsRef.current = initialSet;
  }

  const showToast = useCallback((message: string) => {
    setToastMsg(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2400);
  }, []);

  const isAdmin = useMemo(() => {
    if (qa.active) return qa.qaAdmin;
    return isUserAdmin(user?.email, Boolean(user?.emailVerified), hasAdminRecord);
  }, [qa.active, qa.qaAdmin, user?.email, user?.emailVerified, hasAdminRecord]);

  const activeDeviceId = useMemo(() => {
    if (qa.active) return generatePermanentDeviceId('qa_uid_demo', 'operator@aerix.ai');
    if (userProfile?.deviceId && isValidAerixDeviceId(userProfile.deviceId)) {
      return userProfile.deviceId;
    }
    if (user) {
      return getOrCreatePermanentDeviceIdForUser(user.uid, user.email);
    }
    return rememberedDeviceId || 'AERIX-AUTO-SYNC';
  }, [qa.active, userProfile?.deviceId, user, rememberedDeviceId]);

  const hasPredictionAccess = useMemo(() => {
    if (qa.active) {
      return qa.subState === 'active' || qa.qaAdmin || qaKeyExpiresAtMs > nowMs;
    }
    return hasActivePredictionAccess(userProfile, nowMs, isAdmin);
  }, [qa.active, qa.subState, qa.qaAdmin, qaKeyExpiresAtMs, nowMs, userProfile, isAdmin]);

  // Body game-mode class toggling for fullscreen iframe tab
  useEffect(() => {
    const isTerminal = Boolean(user) || (qa.active && qa.view === 'terminal');
    if (isTerminal && activeTab === 'game') {
      document.body.classList.add('game-mode');
    } else {
      document.body.classList.remove('game-mode');
    }
    return () => document.body.classList.remove('game-mode');
  }, [activeTab, user, qa.active, qa.view]);

  // 1-second timer to keep subscription countdown and auto-lock accurate
  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Listen to Firebase Auth State (with safety timeout so splash never stalls)
  useEffect(() => {
    if (qa.active) return undefined;
    const fallbackTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 2500);
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      window.clearTimeout(fallbackTimer);
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        setUserProfile(null);
        setHasAdminRecord(false);
        setUserRequests([]);
        setPaymentConfig(null);
        setAdminUsers([]);
        setAdminRequests([]);
        setLicenseKeys([]);
        setAdminsList([]);
        setCloudEntries([]);
        setSessionStartIssue('');
        setResetCutoffIssue('');
        initialHydrationDoneRef.current = false;
        lastAnnouncedIssueRef.current = '';
        return;
      }

      const startKey = `aerix_session_start_${nextUser.uid}`;
      const resetKey = `aerix_reset_cutoff_${nextUser.uid}`;
      const soundKey = `aerix_sound_${nextUser.uid}`;

      try {
        setSessionStartIssue(localStorage.getItem(startKey) || '');
        setResetCutoffIssue(localStorage.getItem(resetKey) || '');
        const storedSound = localStorage.getItem(soundKey);
        if (storedSound !== null) setSoundEnabled(storedSound !== 'false');
      } catch {
        // ignore storage errors
      }

      if (nextUser.emailVerified) {
        try {
          const tokenRes = await nextUser.getIdTokenResult();
          if (!tokenRes.claims?.email_verified) {
            await nextUser.getIdToken(true);
          }
        } catch {
          // ignore transient token check error
        }
      }

      const providerId = nextUser.providerData[0]?.providerId === 'password' ? 'password' : 'google';
      try {
        const profile = await syncUserProfile({
          uid: nextUser.uid,
          email: nextUser.email,
          displayName: nextUser.displayName,
          authProvider: providerId,
          emailVerified: nextUser.emailVerified,
        });
        setUserProfile(profile);
        setSoundEnabled(profile.soundEnabled);
        if (isValidAerixDeviceId(profile.deviceId)) {
          setRememberedDeviceId(profile.deviceId);
          try {
            localStorage.setItem(LAST_REMEMBERED_DEVICE_KEY, profile.deviceId);
          } catch {
            // ignore
          }
        }

        if (nextUser.emailVerified) {
          const loadEpoch = historyClearEpochRef.current;
          const [loaded, adminDocFlag] = await Promise.all([
            fetchUserSettledRounds(nextUser.uid, true),
            isOwnerEmail(nextUser.email)
              ? ensureOwnerAdminRecord({
                  uid: nextUser.uid,
                  email: nextUser.email,
                  emailVerified: true,
                }).catch(() => true)
              : checkUserAdminRecord(nextUser.uid, true),
          ]);
          if (loadEpoch === historyClearEpochRef.current) {
            let storedCutoff = '';
            try {
              storedCutoff = localStorage.getItem(resetKey) || '';
            } catch {
              // ignore
            }
            const visibleLoaded = storedCutoff
              ? loaded.filter((c) => compareIssueAsc(c.issueNumber, storedCutoff) > 0)
              : loaded;
            setCloudEntries(visibleLoaded);
          }
          setHasAdminRecord(adminDocFlag);
        }
      } catch (err) {
        console.warn('Profile/round sync warning:', err);
      }
    });

    return () => {
      window.clearTimeout(fallbackTimer);
      unsub();
    };
  }, [qa.active]);

  // Real-time User Profile, Subscription Requests & Payment Config Listeners
  useEffect(() => {
    if (qa.active || !user) return undefined;

    const unsubProfile = subscribeToUserProfile(user.uid, Boolean(user.emailVerified), (nextProfile) => {
      setUserProfile(nextProfile);
      setSoundEnabled(nextProfile.soundEnabled);
      if (isValidAerixDeviceId(nextProfile.deviceId)) {
        setRememberedDeviceId(nextProfile.deviceId);
      }
    });

    const unsubReqs = user.emailVerified
      ? subscribeToUserSubscriptionRequests(user.uid, true, (reqs) => {
          setUserRequests(reqs);
        })
      : () => {};

    const unsubPayment = subscribeToPaymentConfig(Boolean(user.emailVerified), (cfg) => {
      setPaymentConfig(cfg);
    });

    return () => {
      unsubProfile();
      unsubReqs();
      unsubPayment();
    };
  }, [qa.active, user, authSyncTick]);

  // Background auto-sync for unverified email signups so verification applies automatically
  useEffect(() => {
    if (qa.active || !user || user.emailVerified) return undefined;
    let checking = false;

    const trySyncVerification = async () => {
      if (checking) return;
      checking = true;
      try {
        await user.reload();
        const refreshed = auth.currentUser;
        if (refreshed?.emailVerified) {
          await refreshed.getIdToken(true);
          setUser(refreshed);
          setAuthSyncTick((t) => t + 1);
          const profile = await syncUserProfile({
            uid: refreshed.uid,
            email: refreshed.email,
            displayName: refreshed.displayName,
            authProvider: refreshed.providerData[0]?.providerId === 'password' ? 'password' : 'google',
            emailVerified: true,
          });
          setUserProfile(profile);
          const loadEpoch = historyClearEpochRef.current;
          const [loaded, adminDocFlag] = await Promise.all([
            fetchUserSettledRounds(refreshed.uid, true),
            isOwnerEmail(refreshed.email)
              ? ensureOwnerAdminRecord({
                  uid: refreshed.uid,
                  email: refreshed.email,
                  emailVerified: true,
                }).catch(() => true)
              : checkUserAdminRecord(refreshed.uid, true),
          ]);
          if (loadEpoch === historyClearEpochRef.current) {
            let storedCutoff = '';
            try {
              storedCutoff = localStorage.getItem(`aerix_reset_cutoff_${refreshed.uid}`) || '';
            } catch {
              // ignore
            }
            const visibleLoaded = storedCutoff
              ? loaded.filter((c) => compareIssueAsc(c.issueNumber, storedCutoff) > 0)
              : loaded;
            setCloudEntries(visibleLoaded);
          }
          setHasAdminRecord(adminDocFlag);
          showToast('EMAIL VERIFIED · CLOUD SYNC ACTIVE');
        }
      } catch {
        // ignore transient polling failure
      } finally {
        checking = false;
      }
    };

    const pollTimer = window.setInterval(() => {
      void trySyncVerification();
    }, 6000);
    const onFocus = () => {
      void trySyncVerification();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(pollTimer);
      window.removeEventListener('focus', onFocus);
    };
  }, [qa.active, user, showToast]);

  // Real-time Admin Database Listeners (ONLY when verified Admin)
  useEffect(() => {
    if (qa.active || !user || !user.emailVerified || !isAdmin) return undefined;

    const unsubUsers = subscribeToAllUsersAdmin(setAdminUsers);
    const unsubReqs = subscribeToAllRequestsAdmin(setAdminRequests);
    const unsubKeys = subscribeToLicenseKeysAdmin(setLicenseKeys);
    const unsubAdmins = subscribeToAdminsList(setAdminsList);

    return () => {
      unsubUsers();
      unsubReqs();
      unsubKeys();
      unsubAdmins();
    };
  }, [qa.active, user, isAdmin, authSyncTick]);

  // Ensure non-admins cannot stay on Admin tab
  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('home');
    }
  }, [isAdmin, activeTab]);

  // Live API Fetcher (Real Data Only) — updates draw state strictly when a new round or new draw arrives
  const pollRealFeed = useCallback(async () => {
    if (pollInFlightRef.current) return;
    pollInFlightRef.current = true;
    try {
      const res = await fetchRealWingo1mHistory();
      if (res.status === 'OFFLINE' || res.history.length === 0) {
        setFeedStatus((prev) => (prev === 'OFFLINE' ? prev : 'OFFLINE'));
        setFeedSource((prev) => (prev === 'OFFLINE' ? prev : 'OFFLINE'));
        const errMsg = res.error || 'Real WinGo 1M endpoints unreachable';
        setFeedError((prev) => (prev === errMsg ? prev : errMsg));
        return;
      }

      if (typeof res.serverNow === 'number') {
        serverOffsetMsRef.current = res.serverNow - Date.now();
      }

      setFeedStatus((prev) => (prev === 'ONLINE' ? prev : 'ONLINE'));
      setFeedSource((prev) => (prev === res.source ? prev : res.source));
      setFeedError((prev) => (prev === null ? prev : null));

      const first = res.history[0];
      const last = res.history[res.history.length - 1];
      const nextSignature = `${res.history.length}|${first?.issueNumber ?? ''}:${first?.number ?? ''}|${last?.issueNumber ?? ''}:${last?.number ?? ''}`;

      if (nextSignature !== lastDrawsSignatureRef.current) {
        lastDrawsSignatureRef.current = nextSignature;
        setRawDrawsDesc(res.history);
      }

      const newestIssue = res.history[0]?.issueNumber;
      if (newestIssue && user) {
        const startKey = `aerix_session_start_${user.uid}`;
        setSessionStartIssue((prev) => {
          if (prev) return prev;
          try {
            localStorage.setItem(startKey, newestIssue);
          } catch {
            // ignore
          }
          return newestIssue;
        });
      }
    } finally {
      pollInFlightRef.current = false;
    }
  }, [user]);

  // Poll loop + 1M Timer Tick (stable interval lifecycle without serverOffsetMs dependency churn)
  useEffect(() => {
    const isTerminalVisible = Boolean(user) || (qa.active && qa.view === 'terminal');
    if (!isTerminalVisible) return undefined;

    void pollRealFeed();
    const apiInterval = window.setInterval(() => {
      void pollRealFeed();
    }, 3500);

    const tickInterval = window.setInterval(() => {
      const alignedNow = Date.now() + serverOffsetMsRef.current;
      const secsLeft = getCountdown1mSeconds(alignedNow);
      setCountdownSec((prev) => (prev === secsLeft ? prev : secsLeft));
      const currentMinuteBucket = Math.floor(alignedNow / 60000);
      if (lastMinuteRollRef.current !== -1 && lastMinuteRollRef.current !== currentMinuteBucket) {
        void pollRealFeed();
      }
      lastMinuteRollRef.current = currentMinuteBucket;
    }, 300);

    return () => {
      window.clearInterval(apiInterval);
      window.clearInterval(tickInterval);
    };
  }, [user, qa.active, qa.view, pollRealFeed]);

  // Compute trailing skip/loss/win streaks strictly from cloudEntries older than the current live draw window
  // so reloading after a SKIP round never resets runningSkipStreak to 0 and stacks consecutive skips.
  const cloudRecoverySeedKey = useMemo(() => {
    if (!hasPredictionAccess || cloudEntries.length === 0) return '0:0:0';
    const effectiveCutoff =
      resetCutoffIssue && compareIssueAsc(resetCutoffIssue, sessionStartIssue) > 0
        ? resetCutoffIssue
        : sessionStartIssue;
    let earliestLiveSettled = '';
    for (const d of rawDrawsDesc) {
      if (!effectiveCutoff || compareIssueAsc(d.issueNumber, effectiveCutoff) > 0) {
        if (!earliestLiveSettled || compareIssueAsc(d.issueNumber, earliestLiveSettled) < 0) {
          earliestLiveSettled = d.issueNumber;
        }
      }
    }
    const olderCloud = cloudEntries
      .filter((c) => {
        if (effectiveCutoff && compareIssueAsc(c.issueNumber, effectiveCutoff) <= 0) return false;
        if (earliestLiveSettled && compareIssueAsc(c.issueNumber, earliestLiveSettled) >= 0) return false;
        return true;
      })
      .sort((a, b) => compareIssueAsc(b.issueNumber, a.issueNumber));

    if (olderCloud.length === 0) return '0:0:0';

    let skips = 0;
    for (const c of olderCloud) {
      if (c.outcome === 'skipped' || c.skipped) skips++;
      else break;
    }
    let wins = 0;
    let losses = 0;
    for (const c of olderCloud) {
      if (c.outcome === 'skipped' || c.skipped) continue;
      if (c.win || c.jackpot || c.outcome === 'win' || c.outcome === 'jackpot') {
        if (losses > 0) break;
        wins++;
      } else {
        if (wins > 0) break;
        losses++;
      }
    }
    return `${skips}:${losses}:${wins}`;
  }, [hasPredictionAccess, cloudEntries, rawDrawsDesc, sessionStartIssue, resetCutoffIssue]);

  // STRICT SUBSCRIPTION GATE: Only evaluate 900-model prediction & settle rounds when subscription is ACTIVE!
  const settlement = useMemo(() => {
    if (!hasPredictionAccess) {
      return {
        entriesNewestFirst: [],
        chronologicalHistoryNums: [],
        newestIssue: rawDrawsDesc[0]?.issueNumber ?? '',
        nextRecoveryContext: {
          consecutiveLosses: 0,
          consecutiveWins: 0,
          recentStraightHits: 0,
          recentReverseHits: 0,
          consecutiveSkips: 0,
        },
        nextLearnerState: createOnlineLearnerState(),
      };
    }
    const [seedSkips, seedLosses, seedWins] = cloudRecoverySeedKey.split(':').map(Number);
    return settleChronologicalRounds(
      rawDrawsDesc,
      sessionStartIssue,
      resetCutoffIssue,
      (hist, issueId, recCtx, lState) =>
        getMemoizedEnsemblePrediction(issueId || '', hist, recCtx, lState),
      {
        consecutiveSkips: seedSkips || 0,
        consecutiveLosses: seedLosses || 0,
        consecutiveWins: seedWins || 0,
      },
    );
  }, [hasPredictionAccess, rawDrawsDesc, sessionStartIssue, resetCutoffIssue, cloudRecoverySeedKey]);

  const targetIssue = useMemo(() => {
    const baseIssue = settlement.newestIssue || rawDrawsDesc[0]?.issueNumber || '';
    if (!baseIssue) return '';
    try {
      return (BigInt(baseIssue) + 1n).toString();
    } catch {
      return '';
    }
  }, [settlement.newestIssue, rawDrawsDesc]);

  // Auto-lock notification & state reset immediately when subscription expires
  const prevPredictionAccessRef = useRef<boolean>(hasPredictionAccess);
  useEffect(() => {
    if (prevPredictionAccessRef.current && !hasPredictionAccess && !isAdmin) {
      setGeminiState(null);
      setDeepAnalyzing(false);
      setDeepScanProgressPct(0);
      setDeepScanRemainingSec(0);
      showToast('SUBSCRIPTION EXPIRED — ENTER KEY OR RENEW TO PREDICT');
    }
    prevPredictionAccessRef.current = hasPredictionAccess;
  }, [hasPredictionAccess, isAdmin, showToast]);

  // Strictly period-locked prediction: only updates when a new game round begins (no 1-second timer ticks!)
  const activeRoundIssue = targetIssue || settlement.newestIssue;
  const ensemble = useMemo(() => {
    if (!hasPredictionAccess) return null;
    if (!activeRoundIssue || settlement.chronologicalHistoryNums.length === 0) {
      return getMemoizedEnsemblePrediction('', []);
    }
    return getMemoizedEnsemblePrediction(
      activeRoundIssue,
      settlement.chronologicalHistoryNums,
      settlement.nextRecoveryContext,
      settlement.nextLearnerState,
    );
  }, [
    hasPredictionAccess,
    activeRoundIssue,
    settlement.chronologicalHistoryNums,
    settlement.nextRecoveryContext,
    settlement.nextLearnerState,
  ]);

  // Dedicated ~10-second Deep Analysis Phase before revealing prediction on each new round
  const countdownSecRef = useRef<number>(countdownSec);
  countdownSecRef.current = countdownSec;
  useEffect(() => {
    if (
      qa.active ||
      !hasPredictionAccess ||
      feedStatus !== 'ONLINE' ||
      !activeRoundIssue ||
      !ensemble ||
      ensemble.activeModels === 0
    ) {
      setDeepAnalyzing(false);
      setDeepScanProgressPct(0);
      setDeepScanRemainingSec(0);
      return undefined;
    }

    const analyzedSet = analyzedPeriodsRef.current!;
    if (analyzedSet.has(activeRoundIssue)) {
      setDeepAnalyzing(false);
      setDeepScanProgressPct(100);
      setDeepScanRemainingSec(0);
      return undefined;
    }

    const secsAtEntry = countdownSecRef.current;
    const totalDurationMs =
      secsAtEntry <= 12 ? 0 : Math.min(10_000, Math.max(0, (secsAtEntry - 3) * 1000));

    const markPeriodScanned = () => {
      analyzedSet.add(activeRoundIssue);
      try {
        const recent = Array.from(analyzedSet).slice(-40);
        sessionStorage.setItem('aerix_deep_analyzed_periods_v1', JSON.stringify(recent));
      } catch {
        // ignore storage write error
      }
      setDeepAnalyzing(false);
      setDeepScanProgressPct(100);
      setDeepScanRemainingSec(0);
    };

    if (totalDurationMs < 1500) {
      markPeriodScanned();
      return undefined;
    }

    const startedAt = Date.now();
    setDeepAnalyzing(true);
    setDeepScanProgressPct(4);
    setDeepScanRemainingSec(Math.ceil(totalDurationMs / 1000));

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= totalDurationMs || countdownSecRef.current <= 3) {
        window.clearInterval(timer);
        markPeriodScanned();
        return;
      }
      const pct = Math.min(99, Math.max(4, Math.round((elapsed / totalDurationMs) * 100)));
      const remSec = Math.max(1, Math.ceil((totalDurationMs - elapsed) / 1000));
      setDeepScanProgressPct(pct);
      setDeepScanRemainingSec(remSec);
    }, 100);

    return () => {
      window.clearInterval(timer);
    };
  }, [qa.active, hasPredictionAccess, feedStatus, activeRoundIssue, ensemble]);

  // Period-locked Gemini H4 Hydrogen analysis: fires strictly once per new round issue
  useEffect(() => {
    if (
      !hasPredictionAccess ||
      feedStatus !== 'ONLINE' ||
      !activeRoundIssue ||
      !ensemble ||
      ensemble.activeModels === 0
    ) {
      return undefined;
    }

    const cached = getCachedGeminiAnalysis(activeRoundIssue);
    if (cached) {
      setGeminiState(cached);
      return undefined;
    }

    let cancelled = false;
    setGeminiState({
      status: 'LOADING',
      model: 'gemini-4-hydrogen',
      periodId: activeRoundIssue,
    });

    void analyzeRoundWithGemini({
      periodId: activeRoundIssue,
      recentDraws: ensemble.analysis.recentDraws,
      ensembleSummary: {
        prediction: ensemble.prediction,
        bigVotes: ensemble.bigVotes,
        smallVotes: ensemble.smallVotes,
        energy: ensemble.energy,
        volatilityIndex: ensemble.volatility?.volatilityIndex ?? ensemble.skipSystem.riskScore,
        shouldSkip: Boolean(ensemble.skipSystem?.shouldSkip),
        regime: ensemble.analysis.regime,
        predNum: ensemble.predNum,
        predNum2: ensemble.predNum2,
      },
      recovery: ensemble.recovery
        ? {
            level: ensemble.recovery.level,
            mode: ensemble.recovery.mode,
            trendOrientation: ensemble.recovery.trendOrientation,
            reason: ensemble.recovery.reason,
          }
        : undefined,
      framework90Summary: ensemble.framework90Summary
        ? {
            dominantDirection: ensemble.framework90Summary.dominantDirection,
            agreementPct: ensemble.framework90Summary.agreementPct,
            entropyBits: ensemble.framework90Summary.entropyBits,
            uncertaintyLevel: ensemble.framework90Summary.uncertaintyLevel,
            bigVotes: ensemble.framework90Summary.bigVotes,
            smallVotes: ensemble.framework90Summary.smallVotes,
            neutralVotes: ensemble.framework90Summary.neutralVotes,
          }
        : undefined,
      learningSummary: ensemble.learningSummary
        ? {
            learningEpochs: ensemble.learningSummary.learningEpochs,
            winLessons: ensemble.learningSummary.winLessons,
            jackpotLessons: ensemble.learningSummary.jackpotLessons,
            lossLessons: ensemble.learningSummary.lossLessons,
            topFamily: ensemble.learningSummary.topFamily,
            topFamilyAccuracyPct: ensemble.learningSummary.topFamilyAccuracyPct,
            weakestFamily: ensemble.learningSummary.weakestFamily,
            learnedPatternBias: ensemble.learningSummary.learnedPatternBias,
            topAnalyticalIds: ensemble.learningSummary.topAnalyticalIds,
            recentAdaptationNote: ensemble.learningSummary.recentAdaptationNote,
          }
        : undefined,
    }).then((res) => {
      if (!cancelled) {
        setGeminiState(res);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hasPredictionAccess, feedStatus, activeRoundIssue, ensemble]);

  const statsHistoryNumbers = useMemo(() => {
    if (settlement.chronologicalHistoryNums.length > 0) {
      return settlement.chronologicalHistoryNums;
    }
    return rawDrawsDesc.map((d) => d.number).reverse();
  }, [settlement.chronologicalHistoryNums, rawDrawsDesc]);

  // Dedicated Background Web Worker for 1M-capacity Historical Pattern Indexing & Analysis
  const patternWorkerRef = useRef<PatternWorkerClient | null>(null);
  const [workerPatternReport, setWorkerPatternReport] = useState<PatternIntelligenceReport | null>(
    null,
  );
  useEffect(() => {
    const client = new PatternWorkerClient();
    patternWorkerRef.current = client;
    return () => {
      client.dispose();
      patternWorkerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!hasPredictionAccess || statsHistoryNumbers.length < 2 || !patternWorkerRef.current) {
      return undefined;
    }
    let cancelled = false;
    void patternWorkerRef.current
      .analyzeAsync(statsHistoryNumbers)
      .then((report) => {
        if (!cancelled) {
          setWorkerPatternReport(report);
        }
      })
      .catch(() => {
        // Fallback telemetry from ensemble.patternIntelligence remains available
      });
    return () => {
      cancelled = true;
    };
  }, [hasPredictionAccess, statsHistoryNumbers]);

  // Merge cloud entries + live settled entries deduplicated newest-first
  const mergedEntries = useMemo(() => {
    const map = new Map<string, SettledRoundEntry>();
    for (const c of cloudEntries) {
      if (!resetCutoffIssue || compareIssueAsc(c.issueNumber, resetCutoffIssue) > 0) {
        map.set(c.issueNumber, c);
      }
    }
    for (const live of settlement.entriesNewestFirst) {
      map.set(live.issueNumber, live);
    }
    return Array.from(map.values()).sort((a, b) =>
      compareIssueAsc(b.issueNumber, a.issueNumber),
    );
  }, [cloudEntries, settlement.entriesNewestFirst, resetCutoffIssue]);

  const historyStats = useMemo(() => computeHistoryStats(mergedEntries), [mergedEntries]);

  // Persist newly settled rounds & popup modal strictly when user has active subscription
  useEffect(() => {
    if (
      !user ||
      !hasPredictionAccess ||
      isClearingHistory ||
      settlement.entriesNewestFirst.length === 0
    ) {
      return;
    }

    const latest = settlement.entriesNewestFirst[0];
    const clearEpochAtDispatch = historyClearEpochRef.current;

    if (user.emailVerified) {
      for (const entry of settlement.entriesNewestFirst.slice(0, 6)) {
        if (historyClearEpochRef.current !== clearEpochAtDispatch) break;
        void persistSettledRound(user.uid, entry, true).catch(() => {});
      }
    }

    if (!initialHydrationDoneRef.current) {
      initialHydrationDoneRef.current = true;
      lastAnnouncedIssueRef.current = latest.issueNumber;
      return;
    }

    if (latest.issueNumber !== lastAnnouncedIssueRef.current) {
      lastAnnouncedIssueRef.current = latest.issueNumber;
      setActiveModalEntry(latest);
      if (soundEnabled) {
        playToneChime(latest.outcome);
      }

      if (isTargetActive && targetConfig) {
        const levelIdx = Math.min(3, Math.max(0, historyStats.currentStreak));
        const stake = targetConfig.stakes[levelIdx] || targetConfig.stakes[0];
        if (latest.outcome === 'win' || latest.outcome === 'jackpot') {
          const profit = Math.round(stake * (targetConfig.marketType === 'DIGIT' ? 8.5 : 0.96));
          setWalletBalance((prev) => prev + profit);
          setNetProfitLoss((prev) => prev + profit);
        } else if (latest.outcome === 'loss') {
          setWalletBalance((prev) => Math.max(0, prev - stake));
          setNetProfitLoss((prev) => prev - stake);
        }
      }
    }
  }, [user, hasPredictionAccess, isClearingHistory, settlement.entriesNewestFirst, soundEnabled, isTargetActive, targetConfig, historyStats.currentStreak]);

  // Auth Actions
  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (cred.user.emailVerified && isOwnerEmail(cred.user.email)) {
        showToast('OWNER ADMIN ACCESS UNLOCKED · FULL CONTROL');
      } else {
        showToast('GOOGLE AUTH VERIFIED · PERMANENT DEVICE ID ASSIGNED');
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (params: {
    mode: 'signin' | 'signup';
    email: string;
    password: string;
    displayName: string;
  }) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (params.mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, params.email, params.password);
        await updateProfile(cred.user, { displayName: params.displayName });
        getOrCreatePermanentDeviceIdForUser(cred.user.uid, params.email);
        try {
          await sendEmailVerification(cred.user);
          showToast('ACCOUNT CREATED · VERIFICATION EMAIL SENT');
        } catch {
          showToast('ACCOUNT CREATED · PERMANENT DEVICE ID ASSIGNED');
        }
      } else {
        await signInWithEmailAndPassword(auth, params.email, params.password);
        showToast('AUTHENTICATED · AERIX AI TERMINAL OPENED');
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setActiveTab('home');
      showToast('SESSION CLOSED');
    } catch {
      showToast('LOGOUT FAILED');
    }
  };

  const handleCopyDeviceId = async (specificId?: string) => {
    const val = specificId || activeDeviceId;
    const ok = await copyTextSafe(val);
    showToast(ok ? `COPIED ${val}` : 'COPY FAILED');
  };

  const handleCopyPrediction = async () => {
    if (!hasPredictionAccess || !ensemble || !targetIssue || feedStatus === 'OFFLINE') return;
    const isColorMode = ensemble.marketTarget === 'COLOR' && Boolean(ensemble.colorEngine);
    const text = formatCopyPrediction(
      targetIssue,
      ensemble.prediction,
      ensemble.predNum,
      ensemble.predNum2,
      ensemble.skipSystem,
      ensemble.colorEngine,
      ensemble.marketTarget,
    );
    const ok = await copyTextSafe(text);
    showToast(
      ok
        ? isColorMode && ensemble.colorEngine
          ? `COPIED #${getLast3Digits(targetIssue)} · ${ensemble.colorEngine.colorPrediction} ${ensemble.colorEngine.colorDigit1}, ${ensemble.colorEngine.colorDigit2}`
          : ensemble.skipSystem?.shouldSkip
            ? `COPIED #${getLast3Digits(targetIssue)} · SKIP ADVICE`
            : `COPIED #${getLast3Digits(targetIssue)} · ${ensemble.prediction} ${ensemble.predNum}, ${ensemble.predNum2}`
        : 'CLIPBOARD COPY FAILED',
    );
  };

  const handleToggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    if (user) {
      try {
        localStorage.setItem(`aerix_sound_${user.uid}`, String(next));
      } catch {
        // ignore
      }
      void updateUserSoundPreference(user.uid, next, user.emailVerified).catch(() => {});
    }
    showToast(next ? 'SOUND ALERTS ON' : 'SOUND ALERTS MUTED');
  };

  const handleResetStats = async () => {
    if (isClearingHistory) return;
    historyClearEpochRef.current += 1;
    setIsClearingHistory(true);

    try {
      const candidates = [
        settlement.newestIssue,
        rawDrawsDesc[0]?.issueNumber ?? '',
        mergedEntries[0]?.issueNumber ?? '',
        sessionStartIssue,
        resetCutoffIssue,
        getFallbackWingo1mPeriod(Date.now() + serverOffsetMsRef.current),
      ].filter((v) => typeof v === 'string' && v.trim().length >= 6);

      let cutoff = candidates[0] || getFallbackWingo1mPeriod(Date.now() + serverOffsetMsRef.current);
      for (const c of candidates) {
        if (compareIssueAsc(c, cutoff) > 0) cutoff = c;
      }

      setResetCutoffIssue(cutoff);
      setSessionStartIssue(cutoff);
      setCloudEntries([]);
      setActiveModalEntry(null);
      lastAnnouncedIssueRef.current = cutoff;
      initialHydrationDoneRef.current = true;

      if (user) {
        try {
          localStorage.setItem(`aerix_reset_cutoff_${user.uid}`, cutoff);
          localStorage.setItem(`aerix_session_start_${user.uid}`, cutoff);
        } catch {
          // ignore
        }
        await clearUserSettledRounds(user.uid, user.emailVerified).catch(() => {});
      }
      showToast('HISTORY & STREAK CLEARED');
    } finally {
      setIsClearingHistory(false);
    }
  };

  const handleResendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      showToast('VERIFICATION LINK DISPATCHED');
    } catch {
      showToast('PLEASE WAIT BEFORE RESENDING');
    }
  };

  const handleCheckVerified = async () => {
    if (!user) return;
    try {
      await user.reload();
      const refreshed = auth.currentUser;
      if (refreshed?.emailVerified) {
        await refreshed.getIdToken(true);
        setUser(refreshed);
        setAuthSyncTick((t) => t + 1);
        const profile = await syncUserProfile({
          uid: refreshed.uid,
          email: refreshed.email,
          displayName: refreshed.displayName,
          authProvider: refreshed.providerData[0]?.providerId === 'password' ? 'password' : 'google',
          emailVerified: true,
        });
        setUserProfile(profile);
        setRememberedDeviceId(profile.deviceId);
        const [loaded, adminDocFlag] = await Promise.all([
          fetchUserSettledRounds(refreshed.uid, true),
          checkUserAdminRecord(refreshed.uid, true),
        ]);
        setCloudEntries(loaded);
        setHasAdminRecord(adminDocFlag);
        showToast('EMAIL VERIFIED · DEVICE REGISTERED IN ADMIN DB');
      } else {
        showToast('NOT VERIFIED YET — CHECK YOUR INBOX');
      }
    } catch {
      showToast('COULD NOT REFRESH VERIFICATION STATUS');
    }
  };

  const handleSubmitSubscriptionRequest = async (params: {
    planId: '1h_129' | '1d_259';
    paymentRef: string;
  }) => {
    const cleanRef = (params.paymentRef ?? '').trim();
    if (!cleanRef) {
      showToast('ENTER 12-DIGIT UPI UTR / REF NO');
      throw new Error('Please enter the 12-digit UPI UTR / Transaction Reference number.');
    }
    if (qa.active) {
      showToast('DEMO MODE REQUEST LOGGED');
      return;
    }
    if (!user) return;
    await submitSubscriptionRequest({
      uid: user.uid,
      email: user.email || 'user@aerix.local',
      displayName: user.displayName || 'AERIX Operator',
      deviceId: activeDeviceId,
      planId: params.planId,
      paymentRef: cleanRef,
      emailVerified: user.emailVerified,
    });
    showToast('ACTIVATION REQUEST SENT TO ADMIN');
  };

  const handleRedeemLicenseKey = async (
    rawKeyCode: string,
  ): Promise<{ keyCode: string; durationMinutes: number; reactivated?: boolean }> => {
    if (qa.active) {
      const normalized = normalizeLicenseKeyCode(rawKeyCode);
      if (!isValidLicenseKeyCode(normalized)) {
        throw new Error('Enter a valid License Key (8-40 chars, e.g. AERIX-KEY-VIP1-2026).');
      }
      const match = licenseKeys.find((k) => k.keyCode === normalized);
      if (!match) {
        throw new Error('License Key not found in database.');
      }
      if (match.isRevoked) {
        throw new Error('This License Key has been disabled by Admin.');
      }
      if (match.usedCount >= match.maxDevices) {
        throw new Error(`Device limit reached (${match.usedCount}/${match.maxDevices}).`);
      }
      showToast(`KEY ${match.keyCode} VERIFIED (${formatDurationMinutes(match.durationMinutes)})`);
      setQaKeyExpiresAtMs(Date.now() + match.durationMinutes * 60_000);
      return { keyCode: match.keyCode, durationMinutes: match.durationMinutes, reactivated: false };
    }
    if (!user) {
      throw new Error('Sign in first to redeem a license key.');
    }
    const res = await redeemLicenseKeyForUser({
      uid: user.uid,
      email: user.email || 'user@aerix.local',
      displayName: user.displayName || undefined,
      authProvider: user.providerData[0]?.providerId === 'password' ? 'password' : 'google',
      rawKeyCode,
      emailVerified: Boolean(user.emailVerified),
    });
    setUserProfile(res.updatedProfile);
    showToast(
      res.reactivated
        ? `KEY RE-VERIFIED · ${formatDurationMinutes(res.durationMinutes)} UNLOCKED`
        : `KEY ACTIVATED · ${formatDurationMinutes(res.durationMinutes)} UNLOCKED`,
    );
    return {
      keyCode: res.keyCode,
      durationMinutes: res.durationMinutes,
      reactivated: res.reactivated,
    };
  };

  const showTerminal = Boolean(user) || (qa.active && qa.view === 'terminal');

  const subscriptionPlanLabel =
    userProfile?.subscriptionPlan === '1h_129'
      ? '1 Hour Pass (₹129)'
      : userProfile?.subscriptionPlan === '1d_259'
        ? '1 Day Pass (₹259)'
        : userProfile?.subscriptionPlan === 'custom'
          ? 'Custom Admin Pass'
          : 'No Active Plan';

  const pendingAdminRequestsCount = useMemo(
    () => adminRequests.filter((r) => r.status === 'pending').length,
    [adminRequests],
  );

  return (
    <div className="min-h-screen text-slate-100 flex flex-col font-sans relative overflow-x-hidden">
      {/* SVG Gradient Definition for Accuracy Ring */}
      <svg height="0" width="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <linearGradient id="accGrad" x1="0%" x2="100%" y1="0%" y2="100%">
            <stop offset="0%" stopColor="#38d9ff" />
            <stop offset="50%" stopColor="#a5f3fc" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
        </defs>
      </svg>

      {/* Ambient Cyan Orbs (omitted on WebGL 3D login view to avoid blur compositing overhead) */}
      {(!authReady || showTerminal) && (
        <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
          <div
            className="absolute -top-24 -left-20 rounded-full blur-[120px] transition-all duration-700 bg-cyan-500/25"
            style={{ width: '22rem', height: '22rem' }}
          />
          <div className="absolute top-1/3 -right-24 w-80 h-80 rounded-full bg-sky-500/15 blur-[120px]" />
          <div className="absolute -bottom-20 left-1/3 w-80 h-80 rounded-full bg-blue-500/10 blur-[130px]" />
        </div>
      )}

      {!authReady ? (
        <div className="login-shell flex-1 flex items-center justify-center z-10 px-4">
          <div className="liquid-glass rounded-3xl px-8 py-6 text-center border border-cyan-400/35">
            <div className="font-display text-lg font-black tracking-wider gold-text-chrome">
              AERIX AI
            </div>
            <div className="mt-2 font-mono text-[10px] tracking-[2px] text-cyan-300 uppercase">
              INITIALIZING QUANTUM TERMINAL...
            </div>
          </div>
        </div>
      ) : !showTerminal ? (
        <AuthTerminal3D
          rememberedDeviceId={rememberedDeviceId}
          authMode={authMode}
          onAuthModeChange={setAuthMode}
          onGoogleLogin={handleGoogleLogin}
          onEmailAuth={handleEmailAuth}
          onCopyDeviceId={(id) => void handleCopyDeviceId(id)}
          loading={authLoading}
          errorMsg={authError}
        />
      ) : (
        <div className="terminal-shell flex-1 flex flex-col z-10" id="terminalView">
          {/* Sticky Header */}
          <header className="sticky top-0 z-30 w-full border-b border-sky-300/20 bg-[#030b16]/90 backdrop-blur-2xl">
            <div
              className="mx-auto px-4 h-14 flex items-center justify-between gap-3 w-full max-w-[600px]"
              id="topbarContainer"
            >
              <div className="flex items-center gap-2.5 shrink-0">
                <div className="w-10 h-10 rounded-full border border-cyan-300/60 bg-gradient-to-br from-cyan-500/25 via-sky-500/15 to-[#030b16] flex items-center justify-center text-cyan-200 shadow-[0_0_14px_rgba(56,189,248,0.35)]">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-display font-black text-lg sm:text-xl tracking-wider gold-text-chrome whitespace-nowrap">
                    AERIX AI
                  </div>
                  <div className="text-[9px] font-mono font-extrabold tracking-widest text-cyan-400 uppercase -mt-0.5 whitespace-nowrap">
                    1B AI BRAIN · 1M TREND
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab(activeTab === 'admin' ? 'home' : 'admin')}
                    className={`relative h-10 px-2.5 rounded-xl border font-mono text-[9px] font-black uppercase inline-flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer ${
                      activeTab === 'admin'
                        ? 'border-amber-300 bg-amber-400/25 text-amber-100 shadow-[0_0_16px_rgba(245,158,11,0.35)]'
                        : 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    }`}
                    title="Toggle Owner Admin Command Center"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{activeTab === 'admin' ? 'TERMINAL' : 'ADMIN'}</span>
                    {pendingAdminRequestsCount > 0 && activeTab !== 'admin' && (
                      <span className="min-w-[15px] h-[15px] px-1 rounded-full bg-rose-500 text-white text-[8px] flex items-center justify-center">
                        {pendingAdminRequestsCount > 9 ? '9+' : pendingAdminRequestsCount}
                      </span>
                    )}
                  </button>
                )}

                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border font-mono text-[9px] font-black uppercase ${
                    feedStatus === 'OFFLINE'
                      ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                      : 'border-cyan-400/45 bg-cyan-500/10 text-cyan-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      feedStatus === 'OFFLINE' ? 'bg-rose-400' : 'bg-cyan-300 pulse-dot'
                    }`}
                  />
                  {feedStatus}
                </span>

                <button
                  type="button"
                  aria-label={soundEnabled ? 'Mute sound alerts' : 'Enable sound alerts'}
                  onClick={handleToggleSound}
                  className="w-10 h-10 rounded-xl border flex items-center justify-center transition-all active:scale-95 liquid-glass border-cyan-500/40 text-cyan-300 cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              </div>
            </div>
          </header>

          {/* Main Viewport */}
          <main
            className="flex-1 w-full max-w-[600px] mx-auto z-10 px-4 py-4 pb-28"
            id="mainViewport"
          >
            {/* Non-blocking verification banner for unverified email signups */}
            {user && !user.emailVerified && (
              <div className="mb-3 rounded-2xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <MailCheck className="w-4 h-4 text-amber-300 shrink-0" />
                  <span className="font-mono text-[10px] text-amber-100 leading-tight">
                    Verify your email &amp; click Sync Cloud to register Device ID {activeDeviceId} for subscription activation.
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-400/20 border border-amber-300/40 font-mono text-[9px] font-bold text-amber-100 uppercase cursor-pointer"
                  >
                    Resend
                  </button>
                  <button
                    type="button"
                    onClick={handleCheckVerified}
                    className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-300/45 font-mono text-[9px] font-bold text-cyan-100 uppercase inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Sync Cloud
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'home' && (
              <PredictionTerminal
                hasPredictionAccess={hasPredictionAccess}
                isAdmin={isAdmin}
                isSuspended={Boolean(userProfile?.isSuspended)}
                emailVerified={qa.active ? true : Boolean(user?.emailVerified)}
                userEmail={user?.email || 'operator@aerix.local'}
                deviceId={activeDeviceId}
                subscriptionPlan={userProfile?.subscriptionPlan ?? 'none'}
                subscriptionExpiresAtMs={
                  qa.active
                    ? Math.max(
                        qa.subState === 'active' ? nowMs + 3_540_000 : 0,
                        qaKeyExpiresAtMs,
                      )
                    : userProfile?.subscriptionExpiresAtMs ?? 0
                }
                nowMs={nowMs}
                userRequests={userRequests}
                paymentConfig={paymentConfig}
                feedStatus={feedStatus}
                feedSource={feedSource}
                feedError={feedError}
                targetIssue={targetIssue}
                countdownSec={countdownSec}
                ensemble={ensemble}
                patternIntelReport={workerPatternReport ?? ensemble?.patternIntelligence}
                geminiState={geminiState}
                deepAnalyzing={deepAnalyzing}
                deepScanProgressPct={deepScanProgressPct}
                deepScanRemainingSec={deepScanRemainingSec}
                currentStreak={historyStats.currentStreak}
                isTargetActive={isTargetActive}
                targetConfig={targetConfig}
                walletBalance={walletBalance}
                netProfitLoss={netProfitLoss}
                onStartTargetMode={handleStartTargetMode}
                onStopTargetMode={handleStopTargetMode}
                onCopyDeviceId={() => void handleCopyDeviceId()}
                onCopyPrediction={() => void handleCopyPrediction()}
                onSubmitSubscriptionRequest={handleSubmitSubscriptionRequest}
                onRedeemLicenseKey={handleRedeemLicenseKey}
                onRetryFeed={() => void pollRealFeed()}
                onSwitchToGame={() => setActiveTab('game')}
                onOpenStats={() => setActiveTab('stats')}
                onOpenAdmin={() => setActiveTab('admin')}
              />
            )}

            {activeTab === 'game' && <GameTab />}

            {activeTab === 'history' && (
              <HistoryTab
                entries={mergedEntries}
                stats={historyStats}
                isClearing={isClearingHistory}
                onResetStats={() => void handleResetStats()}
                onSelectRound={(entry) => setActiveModalEntry(entry)}
              />
            )}

            {activeTab === 'stats' && (
              <StatsTab
                stats={historyStats}
                entries={mergedEntries}
                historyNumbers={statsHistoryNumbers}
                targetIssue={targetIssue}
                learnerState={settlement.nextLearnerState}
                learningSummary={ensemble?.learningSummary}
                architectureTelemetry={ensemble?.architectureTelemetry}
                patternIntelReport={workerPatternReport ?? ensemble?.patternIntelligence}
                patternV9Summary={ensemble?.patternV9Summary}
                colorEngine={ensemble?.colorEngine}
                integrityReport={'integrityReport' in settlement ? settlement.integrityReport : undefined}
              />
            )}

            {activeTab === 'admin' && isAdmin && (
              <AdminTab
                adminEmail={user?.email || ADMIN_BOOTSTRAP_EMAIL}
                isOwner={qa.active ? qa.qaAdmin : isOwnerEmail(user?.email)}
                users={adminUsers}
                requests={adminRequests}
                licenseKeys={licenseKeys}
                admins={adminsList}
                paymentConfig={paymentConfig}
                nowMs={nowMs}
                onActivateSubscription={async ({ targetUid, planId, durationMs }) => {
                  if (qa.active) {
                    setAdminUsers((prev) =>
                      prev.map((u) =>
                        u.uid === targetUid
                          ? {
                              ...u,
                              subscriptionPlan: planId as SubscriptionPlanId,
                              subscriptionStatus: 'active',
                              subscriptionActivatedAtMs: Date.now(),
                              subscriptionExpiresAtMs: Date.now() + durationMs,
                              isSuspended: false,
                            }
                          : u,
                      ),
                    );
                    return;
                  }
                  await adminActivateUserSubscription({
                    targetUid,
                    planId,
                    durationMs,
                    adminEmail: user?.email || ADMIN_BOOTSTRAP_EMAIL,
                  });
                }}
                onRevokeSubscription={async (targetUid) => {
                  if (qa.active) {
                    setAdminUsers((prev) =>
                      prev.map((u) =>
                        u.uid === targetUid
                          ? { ...u, subscriptionStatus: 'revoked', subscriptionExpiresAtMs: 0 }
                          : u,
                      ),
                    );
                    return;
                  }
                  await adminRevokeUserSubscription({
                    targetUid,
                    adminEmail: user?.email || ADMIN_BOOTSTRAP_EMAIL,
                  });
                }}
                onToggleSuspend={async (targetUid, nextSuspended) => {
                  if (qa.active) {
                    setAdminUsers((prev) =>
                      prev.map((u) =>
                        u.uid === targetUid ? { ...u, isSuspended: nextSuspended } : u,
                      ),
                    );
                    return;
                  }
                  await adminSetUserSuspended({
                    targetUid,
                    isSuspended: nextSuspended,
                    adminEmail: user?.email || ADMIN_BOOTSTRAP_EMAIL,
                  });
                }}
                onToggleAdminRole={async ({ targetUid, targetEmail, makeAdmin }) => {
                  if (qa.active) {
                    setAdminsList((prev) =>
                      makeAdmin
                        ? [...prev.filter((a) => a.uid !== targetUid), { uid: targetUid, email: targetEmail, createdAtMs: Date.now() }]
                        : prev.filter((a) => a.uid !== targetUid),
                    );
                    return;
                  }
                  await ownerSetUserAdminRole({ targetUid, targetEmail, makeAdmin });
                }}
                onReviewRequest={async (params) => {
                  if (qa.active) {
                    setAdminRequests((prev) =>
                      prev.map((r) =>
                        r.requestId === params.requestId
                          ? { ...r, status: params.decision }
                          : r,
                      ),
                    );
                    return;
                  }
                  await adminReviewSubscriptionRequest({
                    ...params,
                    adminEmail: user?.email || ADMIN_BOOTSTRAP_EMAIL,
                  });
                }}
                onLoadUserRounds={async (targetUid) => {
                  if (qa.active) return [buildQaPreviewEntry('win')];
                  return adminFetchUserRounds(targetUid);
                }}
                onSavePaymentConfig={async (cfg) => {
                  if (qa.active) {
                    setPaymentConfig({
                      configId: 'payment',
                      ...cfg,
                      updatedBy: ADMIN_BOOTSTRAP_EMAIL,
                    });
                    return;
                  }
                  await adminSavePaymentConfig({
                    ...cfg,
                    adminEmail: user?.email || ADMIN_BOOTSTRAP_EMAIL,
                  });
                }}
                onCreateLicenseKey={async (params) => {
                  if (qa.active) {
                    const keyCode = params.customKeyCode
                      ? normalizeLicenseKeyCode(params.customKeyCode)
                      : generateRandomLicenseKey();
                    const created: LicenseKeyDoc = {
                      keyCode,
                      label: params.label,
                      durationMinutes: params.durationMinutes,
                      maxDevices: params.maxDevices,
                      usedCount: 0,
                      isRevoked: false,
                      createdBy: ADMIN_BOOTSTRAP_EMAIL,
                      createdAtMs: Date.now(),
                      updatedAtMs: Date.now(),
                    };
                    setLicenseKeys((prev) => [created, ...prev]);
                    return created;
                  }
                  return adminCreateLicenseKey({
                    ...params,
                    adminEmail: user?.email || ADMIN_BOOTSTRAP_EMAIL,
                  });
                }}
                onToggleKeyRevoked={async (keyCode, nextRevoked) => {
                  if (qa.active) {
                    setLicenseKeys((prev) =>
                      prev.map((k) =>
                        k.keyCode === keyCode ? { ...k, isRevoked: nextRevoked } : k,
                      ),
                    );
                    return;
                  }
                  await adminSetLicenseKeyRevoked({ keyCode, isRevoked: nextRevoked });
                }}
                onLoadKeyRedemptions={async (keyCode) => {
                  if (qa.active) {
                    return [
                      {
                        keyCode,
                        uid: 'qa_user_1',
                        email: 'arjun.trader@gmail.com',
                        deviceId: generatePermanentDeviceId('qa_user_1', 'arjun.trader@gmail.com'),
                        activatedAtMs: Date.now() - 60_000,
                        expiresAtMs: Date.now() + 86_000_000,
                        createdAtMs: Date.now() - 60_000,
                      },
                    ];
                  }
                  return adminFetchKeyRedemptions(keyCode);
                }}
                onDeleteLicenseKey={async (keyCode) => {
                  if (qa.active) {
                    setLicenseKeys((prev) => prev.filter((k) => k.keyCode !== keyCode));
                    return;
                  }
                  await adminDeleteLicenseKey(keyCode);
                }}
                onShowToast={showToast}
              />
            )}

            {activeTab === 'about' && (
              <AboutTab
                deviceId={activeDeviceId}
                userEmail={user?.email || 'operator@aerix.local'}
                userDisplayName={user?.displayName || 'AERIX Operator'}
                emailVerified={Boolean(user?.emailVerified)}
                isAdmin={isAdmin}
                hasPredictionAccess={hasPredictionAccess}
                subscriptionPlanLabel={subscriptionPlanLabel}
                subscriptionExpiresAtMs={
                  qa.active
                    ? Math.max(
                        qa.subState === 'active' ? nowMs + 3_540_000 : 0,
                        qaKeyExpiresAtMs,
                      )
                    : userProfile?.subscriptionExpiresAtMs ?? 0
                }
                nowMs={nowMs}
                soundEnabled={soundEnabled}
                onCopyDeviceId={() => void handleCopyDeviceId()}
                onToggleSound={handleToggleSound}
                onResetStats={() => void handleResetStats()}
                onLogout={() => void handleLogout()}
                onOpenAdmin={() => setActiveTab('admin')}
              />
            )}
          </main>

          <ResultModal
            entry={activeModalEntry}
            onClose={handleCloseModal}
          />

          <BottomNav
            activeTab={activeTab}
            isAdmin={isAdmin}
            pendingRequestsCount={pendingAdminRequestsCount}
            onSelectTab={setActiveTab}
          />
        </div>
      )}

      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl border border-cyan-400/50 bg-[#071b2b] text-white text-xs font-mono font-black shadow-2xl whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <TerminalApp />
    </ErrorBoundary>
  );
}
