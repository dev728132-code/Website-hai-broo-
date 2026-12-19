import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  Check,
  Clock,
  Copy,
  Cpu,
  Crown,
  ExternalLink,
  KeyRound,
  Layers,
  Lock,
  Orbit,
  QrCode,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import type { Ensemble900Result } from '../engine/ensemble900';
import type { PatternIntelligenceReport } from '../engine/patternIntelligence';
import {
  getBallClass,
  getBallColorClass,
  getBallColorLabel,
  getLast3Digits,
} from '../engine/settlement';
import {
  buildUpiPaymentUri,
  DEFAULT_PAYEE_NAME,
  DEFAULT_UPI_ID,
  formatDurationMinutes,
  formatRemainingDuration,
  SUBSCRIPTION_PLANS,
  type SubscriptionPlanId,
} from '../engine/subscription';
import type { PaymentConfigDoc, SubscriptionRequestDoc } from '../services/firestoreService';
import type { GeminiAnalysisState } from '../services/geminiService';
import type { FeedSource } from '../services/lotteryApi';
import { Ball3D } from './Ball3D';
import { DynamicUpiQr } from './DynamicUpiQr';
import { TargetModeCalculator } from './TargetModeCalculator';

interface PredictionTerminalProps {
  hasPredictionAccess: boolean;
  isAdmin: boolean;
  isSuspended: boolean;
  emailVerified: boolean;
  userEmail: string;
  deviceId: string;
  subscriptionPlan: SubscriptionPlanId;
  subscriptionExpiresAtMs: number;
  nowMs: number;
  userRequests: SubscriptionRequestDoc[];
  paymentConfig: PaymentConfigDoc | null;
  feedStatus: 'ONLINE' | 'OFFLINE' | 'CONNECTING';
  feedSource: FeedSource;
  feedError: string | null;
  targetIssue: string;
  countdownSec: number;
  ensemble: Ensemble900Result | null;
  patternIntelReport?: PatternIntelligenceReport;
  geminiState?: GeminiAnalysisState | null;
  deepAnalyzing?: boolean;
  deepScanProgressPct?: number;
  deepScanRemainingSec?: number;
  currentStreak: number;
  onCopyDeviceId: () => void;
  onCopyPrediction: () => void;
  onSubmitSubscriptionRequest: (params: {
    planId: '1h_129' | '1d_259';
    paymentRef: string;
  }) => Promise<void>;
  onRedeemLicenseKey: (rawKeyCode: string) => Promise<{
    keyCode: string;
    durationMinutes: number;
    reactivated?: boolean;
  }>;
  onRetryFeed: () => void;
  onSwitchToGame: () => void;
  onOpenStats?: () => void;
  onOpenAdmin?: () => void;
  isTargetActive: boolean;
  targetConfig: { bankroll: number; targetProfit: number; marketType: string; stakes: number[] } | null;
  walletBalance: number;
  netProfitLoss: number;
  onStartTargetMode: (config: { bankroll: number; targetProfit: number; marketType: string; stakes: number[] }) => void;
  onStopTargetMode: () => void;
}

const TIMER_CIRCUMFERENCE = 2 * Math.PI * 42; // 263.89

export const PredictionTerminal: React.FC<PredictionTerminalProps> = ({
  hasPredictionAccess,
  isAdmin,
  isSuspended,
  emailVerified,
  userEmail,
  deviceId,
  subscriptionPlan,
  subscriptionExpiresAtMs,
  nowMs,
  userRequests,
  paymentConfig,
  feedStatus,
  feedSource,
  feedError,
  targetIssue,
  countdownSec,
  ensemble,
  patternIntelReport,
  geminiState,
  deepAnalyzing = false,
  deepScanProgressPct = 0,
  deepScanRemainingSec = 0,
  currentStreak,
  isTargetActive,
  targetConfig,
  walletBalance,
  netProfitLoss,
  onStartTargetMode,
  onStopTargetMode,
  onCopyDeviceId,
  onCopyPrediction,
  onSubmitSubscriptionRequest,
  onRedeemLicenseKey,
  onRetryFeed,
  onSwitchToGame,
  onOpenStats,
  onOpenAdmin,
}) => {
  const [copiedPred, setCopiedPred] = useState(false);
  const [copiedDevId, setCopiedDevId] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'1h_129' | '1d_259'>('1h_129');
  const [paymentRef, setPaymentRef] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<string | null>(null);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const [licenseKeyInput, setLicenseKeyInput] = useState('');
  const [redeemingKey, setRedeemingKey] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<string | null>(null);
  const [showTargetMode, setShowTargetMode] = useState(false);

  const isExpired = !isSuspended && subscriptionExpiresAtMs > 0 && subscriptionExpiresAtMs <= nowMs;

  useEffect(() => {
    if (!hasPredictionAccess && isExpired) {
      setShowKeyBox(true);
    }
  }, [hasPredictionAccess, isExpired]);

  const isOffline = feedStatus === 'OFFLINE';
  const period3 = getLast3Digits(targetIssue);
  const progressRatio = Math.max(0, Math.min(1, countdownSec / 60));
  const strokeDashoffset = TIMER_CIRCUMFERENCE * (1 - progressRatio);
  const isDangerTime = countdownSec <= 5;
  const effectiveUpiId = paymentConfig?.upiId?.trim() || DEFAULT_UPI_ID;
  const effectivePayeeName = paymentConfig?.payeeName?.trim() || DEFAULT_PAYEE_NAME;

  const handleCopyClick = () => {
    onCopyPrediction();
    setCopiedPred(true);
    window.setTimeout(() => setCopiedPred(false), 1800);
  };

  const handleCopyDeviceClick = () => {
    onCopyDeviceId();
    setCopiedDevId(true);
    window.setTimeout(() => setCopiedDevId(false), 1800);
  };

  const handleCopyUpi = async () => {
    try {
      await navigator.clipboard.writeText(effectiveUpiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRef = paymentRef.trim();
    if (!cleanRef) {
      setReqFeedback('Please enter the 12-digit UPI UTR / Transaction Reference number before submitting.');
      return;
    }
    setReqFeedback(null);
    setSubmittingReq(true);
    try {
      await onSubmitSubscriptionRequest({
        planId: selectedPlan,
        paymentRef: cleanRef,
      });
      setPaymentRef('');
      setReqFeedback('Request sent to Admin! Terminal unlocks automatically once approved.');
    } catch (err) {
      setReqFeedback(
        err instanceof Error ? err.message : 'Unable to send request. Verify email first.',
      );
    } finally {
      setSubmittingReq(false);
    }
  };

  const formatKeyActivationError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : 'Unable to activate key. Check code and try again.';
    if (raw.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(raw) as { error?: string };
        if (parsed?.error) {
          if (parsed.error.toLowerCase().includes('missing or insufficient permissions')) {
            return 'Key verification rejected for this key or account state. Check the key code or contact Admin.';
          }
          return parsed.error;
        }
      } catch {
        // fall through to raw string
      }
    }
    return raw;
  };

  const handleRedeemKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setKeyFeedback(null);
    setRedeemingKey(true);
    try {
      const res = await onRedeemLicenseKey(licenseKeyInput);
      setLicenseKeyInput('');
      setKeyFeedback(
        res.reactivated
          ? `Re-verified ${res.keyCode} (${formatDurationMinutes(res.durationMinutes)})! Unlocking terminal…`
          : `Activated ${res.keyCode} (${formatDurationMinutes(res.durationMinutes)})! Unlocking terminal…`,
      );
    } catch (err) {
      setKeyFeedback(formatKeyActivationError(err));
    } finally {
      setRedeemingKey(false);
    }
  };

  const activePlanName =
    subscriptionPlan === '1h_129'
      ? '1 HOUR PASS (₹129)'
      : subscriptionPlan === '1d_259'
        ? '1 DAY PASS (₹259)'
        : subscriptionPlan === 'custom'
          ? 'CUSTOM ADMIN PASS'
          : 'ACTIVE PASS';


  // STRICT SUBSCRIPTION GATE: When user does NOT have an active subscription, do NOT show any predictions!
  if (!hasPredictionAccess) {
    const activePlanSpec = SUBSCRIPTION_PLANS[selectedPlan];
    const dynamicUpiUri = buildUpiPaymentUri({
      upiId: effectiveUpiId,
      payeeName: effectivePayeeName,
      amountInr: activePlanSpec.priceInr,
      transactionNote: `AERIX ${deviceId} ${activePlanSpec.shortLabel}`,
    });

    return (
      <div className="space-y-3" id="tabHome">
        {/* Top Mode Banner */}
        <div className="liquid-glass p-2 rounded-2xl">
          <div className="mode-banner">
            <span
              className="mb-dot"
              style={{ background: '#fb7185', boxShadow: '0 0 9px #fb7185' }}
            />
            <span className="mb-label">
              {isSuspended
                ? 'AERIX AI · ACCOUNT SUSPENDED'
                : isExpired
                  ? 'AERIX AI · SUBSCRIPTION EXPIRED — RE-ENTER KEY OR RENEW'
                  : 'AERIX AI · SUBSCRIPTION REQUIRED TO PREDICT'}
            </span>
          </div>
        </div>

        {/* Locked Hero Card */}
        <section
          className="relative overflow-hidden rounded-[24px] border border-cyan-400/40 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,217,255,0.18),transparent_60%),linear-gradient(155deg,#071a2b,#030b16)] p-4 shadow-[0_18px_45px_rgba(0,0,0,0.65)]"
          data-testid="predictor-locked-card"
        >
          <div className="pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-300 to-transparent opacity-80" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl border border-rose-400/50 bg-rose-500/15 flex items-center justify-center text-rose-300 shrink-0 shadow-[0_0_20px_rgba(244,63,94,0.28)]">
                {isSuspended ? <ShieldAlert className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[9px] font-black tracking-[1.8px] text-rose-300 uppercase">
                  {isSuspended
                    ? 'ACCESS SUSPENDED BY ADMIN'
                    : isExpired
                      ? 'SUBSCRIPTION EXPIRED — ENTER KEY OR RENEW'
                      : 'PREDICTION ENGINE LOCKED'}
                </div>
                <h2 className="font-display text-lg font-black text-white leading-tight mt-0.5">
                  {isExpired ? 'Renew AERIX AI Access' : 'Activate AERIX AI Subscription'}
                </h2>
                <p className="font-mono text-[10px] text-slate-300/80 truncate">{userEmail}</p>
              </div>
            </div>
            <span className="shrink-0 px-2.5 py-1 rounded-xl border border-rose-400/45 bg-rose-500/15 font-mono text-[9px] font-black text-rose-200 uppercase">
              {isExpired ? 'EXPIRED' : 'LOCKED'}
            </span>
          </div>

          {/* Permanent Unique Device ID Box */}
          <div className="mt-3.5 rounded-2xl border border-cyan-400/35 bg-[#030b16]/90 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] font-bold tracking-wider text-cyan-300 uppercase">
                YOUR PERMANENT DEVICE ID
              </span>
              <span className="font-mono text-[8.5px] font-bold text-slate-400 uppercase">
                UNIQUE TO THIS GMAIL
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="font-mono text-sm sm:text-base font-extrabold tracking-[1.6px] text-cyan-100 select-all">
                {deviceId}
              </span>
              <button
                type="button"
                onClick={handleCopyDeviceClick}
                className="shrink-0 min-h-[34px] px-3 rounded-xl border border-cyan-400/40 bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-100 font-mono text-[9.5px] font-black uppercase inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedDevId ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedDevId ? 'COPIED' : 'COPY ID'}</span>
              </button>
            </div>
          </div>

          {/* Official Plans Selection: 1 Hour ₹129 & 1 Day ₹259 */}
          {!isSuspended && (
            <>
              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono text-[9.5px] font-extrabold tracking-[1.6px] text-cyan-200 uppercase">
                    SELECT SUBSCRIPTION PLAN
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowKeyBox((v) => !v)}
                    className={`px-2.5 py-1 rounded-xl border font-mono text-[8.5px] font-black uppercase inline-flex items-center gap-1 cursor-pointer transition-all ${
                      showKeyBox
                        ? 'border-amber-300/70 bg-amber-400/25 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.28)]'
                        : 'border-amber-400/45 bg-amber-500/12 text-amber-200 hover:bg-amber-500/20'
                    }`}
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>{showKeyBox ? 'HIDE KEY' : 'INSERT KEY'}</span>
                  </button>
                </div>

                {/* Compact Instant License Key Redemption Box (bypasses payment when Admin Key is valid) */}
                {showKeyBox && (
                  <form
                    onSubmit={handleRedeemKeySubmit}
                    className="mb-3 rounded-2xl border border-amber-400/45 bg-gradient-to-br from-[#191506] to-[#04101d] p-3 space-y-2 shadow-[0_10px_28px_rgba(0,0,0,0.45)]"
                    data-testid="insert-key-panel"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[9px] font-black tracking-wider text-amber-200 uppercase inline-flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                        <span>INSTANT ACTIVATION KEY</span>
                      </span>
                      <span className="font-mono text-[8px] text-amber-200/75 uppercase">
                        NO PAYMENT NEEDED
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <label htmlFor="aerix-license-key" className="sr-only">
                        Enter Activation Key
                      </label>
                      <input
                        id="aerix-license-key"
                        type="text"
                        maxLength={40}
                        value={licenseKeyInput}
                        onChange={(e) => setLicenseKeyInput(e.target.value.toUpperCase())}
                        placeholder="AERIX-KEY-XXXX-XXXX"
                        className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl bg-[#030b16] border border-amber-400/35 focus:border-amber-300 focus:outline-none text-xs font-mono font-bold tracking-wider text-amber-100 placeholder:text-slate-500 uppercase"
                      />
                      <button
                        type="submit"
                        disabled={redeemingKey || !licenseKeyInput.trim()}
                        className="shrink-0 min-h-[40px] px-3.5 rounded-xl border border-amber-300/60 bg-amber-400/25 hover:bg-amber-400/35 text-amber-100 font-mono text-[9.5px] font-black uppercase cursor-pointer disabled:opacity-50"
                      >
                        {redeemingKey ? 'VERIFYING...' : 'ACTIVATE'}
                      </button>
                    </div>
                    {keyFeedback && (
                      <div className="rounded-xl border border-amber-400/35 bg-amber-500/12 px-3 py-2 font-mono text-[9.5px] text-amber-100">
                        {keyFeedback}
                      </div>
                    )}
                  </form>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  {(['1h_129', '1d_259'] as const).map((planKey) => {
                    const spec = SUBSCRIPTION_PLANS[planKey];
                    const active = selectedPlan === planKey;
                    return (
                      <button
                        key={spec.id}
                        type="button"
                        onClick={() => setSelectedPlan(spec.id)}
                        className={`text-left rounded-2xl p-3 border transition-all cursor-pointer relative overflow-hidden ${
                          active
                            ? 'border-cyan-300/75 bg-gradient-to-br from-cyan-500/25 via-sky-500/15 to-[#04101d] shadow-[0_0_24px_rgba(56,217,255,0.22)]'
                            : 'border-white/15 bg-[#04101d]/85 hover:border-cyan-400/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[9.5px] font-black tracking-wider text-cyan-300 uppercase">
                            {spec.shortLabel}
                          </span>
                          {planKey === '1d_259' && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/45 font-mono text-[7.5px] font-black text-amber-200 uppercase">
                              BEST VALUE
                            </span>
                          )}
                        </div>
                        <div className="font-display text-2xl font-black text-white mt-1 tabular-nums">
                          ₹{spec.priceInr}
                        </div>
                        <div className="font-mono text-[9px] text-slate-300 mt-0.5">
                          {spec.durationLabel} Full Access
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Plan Features */}
              <div className="mt-3 rounded-xl border border-white/10 bg-[#04101d]/75 p-2.5 space-y-1">
                {activePlanSpec.perks.map((perk) => (
                  <div
                    key={perk}
                    className="flex items-center gap-2 font-mono text-[9.5px] text-slate-200"
                  >
                    <Sparkles className="w-3 h-3 text-cyan-300 shrink-0" />
                    <span>{perk}</span>
                  </div>
                ))}
              </div>

              {/* Dynamic Amount UPI Scanner + Compact Insert Key Shortcut */}
              <div className="mt-3 rounded-2xl border border-sky-400/30 bg-[#04101d]/90 p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9.5px] font-black tracking-wider text-cyan-200 uppercase inline-flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-cyan-300" />
                    <span>SCAN &amp; PAY · ₹{activePlanSpec.priceInr}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowKeyBox((v) => !v)}
                    className="px-2 py-0.5 rounded-lg border border-amber-400/40 bg-amber-500/10 font-mono text-[8.5px] font-black text-amber-200 uppercase inline-flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-2.5 h-2.5" />
                    <span>HAVE A KEY?</span>
                  </button>
                </div>

                {/* Auto-Generated Exact Amount QR Scanner */}
                <div className="py-1">
                  <DynamicUpiQr
                    upiUri={dynamicUpiUri}
                    upiId={effectiveUpiId}
                    payeeName={effectivePayeeName}
                    amountInr={activePlanSpec.priceInr}
                    customQrImageUrl={paymentConfig?.qrImageUrl}
                  />
                </div>

                {/* Official UPI ID & Bank/Payee Row */}
                <div className="rounded-xl border border-cyan-400/25 bg-[#030b16] px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[8.5px] text-slate-400 uppercase truncate">
                      BANK / PAYEE: <strong className="text-cyan-200">{effectivePayeeName}</strong>
                    </div>
                    <div className="font-mono text-xs font-black text-cyan-100 truncate select-all">
                      {effectiveUpiId}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyUpi()}
                      className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-300/40 font-mono text-[9px] font-black text-cyan-100 uppercase cursor-pointer"
                    >
                      {copiedUpi ? 'COPIED' : 'COPY UPI'}
                    </button>
                    <a
                      href={dynamicUpiUri}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/45 font-mono text-[9px] font-black text-emerald-100 uppercase inline-flex items-center gap-1"
                    >
                      <span>PAY</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>

                <p className="font-mono text-[9px] text-slate-300 leading-snug text-center">
                  {paymentConfig?.instructions?.trim() ||
                    `Scan QR with any UPI app to pay ₹${activePlanSpec.priceInr} (${activePlanSpec.shortLabel}) to ${effectivePayeeName}, then submit your 12-digit UTR below.`}
                </p>

                {/* Request Form */}
                <form onSubmit={handleRequestSubmit} className="space-y-2 pt-1">
                  <label htmlFor="sub-payment-ref" className="sr-only">
                    UTR / Transaction Reference
                  </label>
                  <input
                    id="sub-payment-ref"
                    type="text"
                    maxLength={80}
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder={`Enter UTR / Ref after paying ₹${activePlanSpec.priceInr}`}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-cyan-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500"
                  />
                  <button
                    type="submit"
                    disabled={submittingReq || !emailVerified || !paymentRef.trim()}
                    className="glow-btn-emerald w-full min-h-[46px] px-4 rounded-xl font-display text-xs font-black tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>
                      {submittingReq
                        ? 'SENDING REQUEST...'
                        : !paymentRef.trim()
                          ? 'ENTER UTR TO SUBMIT REQUEST'
                          : `SUBMIT ₹${activePlanSpec.priceInr} (${activePlanSpec.shortLabel}) REQUEST`}
                    </span>
                  </button>
                  {!emailVerified ? (
                    <p className="font-mono text-[9.5px] text-amber-300 text-center">
                      Verify your email link to submit a UPI payment request — or activate immediately with an Admin License Key above.
                    </p>
                  ) : !paymentRef.trim() ? (
                    <p className="font-mono text-[9.5px] text-rose-300 text-center">
                      Please enter your 12-digit UPI UTR / Transaction Reference number after paying.
                    </p>
                  ) : null}
                  {reqFeedback && (
                    <div className="rounded-xl border border-cyan-400/35 bg-cyan-500/12 px-3 py-2 font-mono text-[10px] text-cyan-100 text-center">
                      {reqFeedback}
                    </div>
                  )}
                </form>
              </div>
            </>
          )}

          {/* User's Submitted Requests History */}
          {userRequests.length > 0 && (
            <div className="mt-3 rounded-2xl border border-white/10 bg-[#04101d]/80 p-3 space-y-2">
              <div className="font-mono text-[9px] font-black tracking-wider text-cyan-200 uppercase">
                YOUR ACTIVATION REQUESTS
              </div>
              {userRequests.slice(0, 4).map((req) => (
                <div
                  key={req.requestId}
                  className="rounded-xl border border-white/10 bg-[#030b16] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-black text-white">
                      {req.planId === '1d_259' ? '1 Day Pass · ₹259' : '1 Hour Pass · ₹129'}
                    </div>
                    <div className="font-mono text-[9px] text-slate-400 truncate">
                      {req.paymentRef ? `Ref: ${req.paymentRef}` : `Device: ${req.deviceId}`}
                      {req.adminNote ? ` · ${req.adminNote}` : ''}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded-full font-mono text-[8.5px] font-black uppercase border ${
                      req.status === 'approved'
                        ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                        : req.status === 'rejected'
                          ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                          : 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Live Period Timer Preview (Zero Prediction Exposed) */}
        <div className="liquid-glass p-3.5 rounded-2xl flex items-center justify-between gap-3">
          <div>
            <div className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-wider">
              WINGO 1M PERIOD · PREDICTION HIDDEN
            </div>
            <div className="font-display text-lg font-black text-white tabular-nums">
              #{period3} <span className="text-xs font-mono text-cyan-300">· {String(countdownSec).padStart(2, '0')}s</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onSwitchToGame}
            className="min-h-[40px] px-4 rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-100 font-display text-xs font-black uppercase tracking-wider cursor-pointer"
          >
            OPEN GAME
          </button>
        </div>
      </div>
    );
  }

  // CALCULATING STATE: When user has active subscription but ensemble is still computing / loading
  if (!ensemble) {
    return (
      <div className="space-y-3" id="tabHome">
        <div className="liquid-glass p-2 rounded-2xl">
          <div className="mode-banner">
            <span
              className="mb-dot"
              style={{ background: '#38d9ff', boxShadow: '0 0 9px #38d9ff' }}
            />
            <span className="mb-label">AERIX AI · QUANTUM MATRIX COMPUTING</span>
          </div>
        </div>
        <section className="relative overflow-hidden rounded-[24px] border border-cyan-400/40 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,217,255,0.18),transparent_60%),linear-gradient(155deg,#071a2b,#030b16)] p-8 text-center space-y-4 shadow-[0_18px_45px_rgba(0,0,0,0.65)]">
          <div className="w-12 h-12 mx-auto rounded-2xl border border-cyan-400/50 bg-cyan-500/15 flex items-center justify-center text-cyan-300 animate-spin shadow-[0_0_20px_rgba(56,217,255,0.35)]">
            <Cpu className="w-6 h-6" />
          </div>
          <div className="font-mono text-xs font-black tracking-[2px] text-cyan-300 uppercase">
            CALCULATING 10,000-MODEL ENSEMBLE...
          </div>
          <h2 className="font-display text-xl font-black text-white">
            Analyzing WinGo 1M Real Data Tape
          </h2>
          <p className="font-mono text-xs text-slate-300/80 max-w-sm mx-auto">
            Please wait while the 10,000-model quantum matrix synchronizes and evaluates chronological draws.
          </p>
        </section>
      </div>
    );
  }

  const isScanning = deepAnalyzing && !isOffline;
  const isColorFallback =
    !isOffline &&
    ensemble.marketTarget === 'COLOR' &&
    Boolean(ensemble.colorEngine?.colorHasClearEdge);
  const isFullSkip = !isOffline && Boolean(ensemble.skipSystem?.shouldSkip) && !isColorFallback;
  const energyFillClass =
    ensemble.energy >= 82 ? 'hot' : ensemble.energy >= 68 ? 'warn' : '';

  const energyNoteText = isOffline
    ? 'Live WinGo 1M endpoint unreachable — awaiting real draw stream.'
    : isScanning
      ? `Deep Quantum Scan running (${deepScanRemainingSec}s) — Master Arbiter analyzing 10,000+90 models & 1.5M Color Matrix...`
      : isColorFallback && ensemble.colorEngine
        ? `BIG/SMALL guarded (Vol ${ensemble.volatility?.volatilityIndex ?? 68}%) — 1.5M Color Matrix locked ${ensemble.colorEngine.colorPrediction} (${ensemble.colorEngine.colorConfidencePct}% conf) · Balls #${ensemble.colorEngine.colorDigit1}, #${ensemble.colorEngine.colorDigit2}`
        : isFullSkip
          ? `Volatility ${ensemble.volatility?.volatilityIndex ?? ensemble.skipSystem.riskScore}% & Color perplexity elevated — trade skipped to protect capital.`
          : ensemble.activeModels > 0
            ? ensemble.recovery?.mode === 'REVERSE_ENGINE'
              ? `${ensemble.recovery.reason} • Primary overdue #${ensemble.predNum}, Opposite overdue #${ensemble.predNum2}`
              : `${Math.max(ensemble.bigVotes, ensemble.smallVotes).toLocaleString()} of ${ensemble.totalModels.toLocaleString()} models agree on ${ensemble.prediction} (LVL ${ensemble.recovery?.level ?? 1}) • Primary overdue #${ensemble.predNum}, Opposite overdue #${ensemble.predNum2}`
            : 'Synchronizing real WinGo 1M draw history…';

  return (
    <div className="space-y-3" id="tabHome">
      {/* Top Mode & Active Subscription Status Banner */}
      <div className="liquid-glass p-2 rounded-2xl flex items-center justify-between gap-2">
        <div className="mode-banner flex-1 min-w-0">
          <span
            className="mb-dot"
            style={
              isOffline
                ? { background: '#fb7185', boxShadow: '0 0 9px #fb7185' }
                : undefined
            }
          />
          <span className="mb-label truncate">
            {isOffline
              ? '1M MODE · WINGO · OFFLINE'
              : '1M MODE · WINGO · 10,000-MODEL ENSEMBLE'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowTargetMode((v) => !v)}
            className={`px-2.5 py-1 rounded-xl border font-mono text-[8.5px] font-black uppercase inline-flex items-center gap-1 cursor-pointer transition ${
              showTargetMode
                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
            }`}
            title="Open Target Mode & Martingale Level 1-4 Calculator"
          >
            <Target className="w-3 h-3" />
            <span>TARGET MODE</span>
          </button>
          {isAdmin && onOpenAdmin ? (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-2.5 py-1 rounded-xl border border-amber-300/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-mono text-[8.5px] font-black uppercase inline-flex items-center gap-1 tabular-nums cursor-pointer"
              title="Open Owner Admin Command Center"
            >
              <Crown className="w-3 h-3" />
              <span>ADMIN PANEL</span>
            </button>
          ) : (
            <span
              className={`px-2.5 py-1 rounded-xl border font-mono text-[8.5px] font-black uppercase inline-flex items-center gap-1 tabular-nums ${
                isAdmin
                  ? 'border-amber-300/60 bg-amber-500/20 text-amber-200'
                  : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
              }`}
              title={isAdmin ? 'Admin Master License' : activePlanName}
            >
              {isAdmin ? <Crown className="w-3 h-3" /> : <ShieldCheck className="w-3 h-3" />}
              <span>
                {isAdmin
                  ? 'ADMIN'
                  : formatRemainingDuration(subscriptionExpiresAtMs, nowMs)}
              </span>
            </span>
          )}
        </div>
      </div>

      {showTargetMode && (
        <TargetModeCalculator
          initialBankroll={targetConfig?.bankroll ?? 100}
          initialTargetProfit={targetConfig?.targetProfit ?? 200}
          isTargetActive={isTargetActive}
          currentBalance={walletBalance}
          netProfitLoss={netProfitLoss}
          onStartTargetMode={onStartTargetMode}
          onStopTargetMode={onStopTargetMode}
          onClose={() => setShowTargetMode(false)}
        />
      )}

      {isTargetActive && (
        <div className="bg-gradient-to-r from-emerald-950/90 via-slate-900 to-emerald-950/90 border border-emerald-500/50 rounded-2xl p-3.5 px-4 flex items-center justify-between shadow-[0_0_20px_rgba(16,185,129,0.2)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/45 flex items-center justify-center text-emerald-300 font-bold">
              ₹
            </div>
            <div>
              <div className="font-mono text-[9px] font-black uppercase text-emerald-400 tracking-wider">
                TARGET MODE WALLET BALANCE
              </div>
              <div className="font-display text-lg font-black text-white tabular-nums">
                ₹{walletBalance.toLocaleString()}
              </div>
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-[9px] font-black uppercase text-slate-400 tracking-wider">
              TOTAL PROFIT / LOSS
            </div>
            <div className={`font-mono text-sm sm:text-base font-black tabular-nums ${netProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {netProfitLoss >= 0 ? `+₹${netProfitLoss}` : `-₹${Math.abs(netProfitLoss)}`}
            </div>
          </div>
        </div>
      )}

      {/* Explicit Real-Data-Only OFFLINE Alert */}
      {isOffline && (
        <div
          role="status"
          className="rounded-2xl border border-rose-400/55 bg-gradient-to-r from-rose-950/75 via-[#180610] to-rose-950/75 p-3.5 shadow-[0_0_24px_rgba(244,63,94,0.2)] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/45 flex items-center justify-center text-rose-300 shrink-0">
              <WifiOff className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-xs font-black tracking-wider text-rose-200 uppercase">
                OFFLINE · LIVE API UNREACHABLE
              </div>
              <p className="font-mono text-[10px] text-rose-200/75 truncate">
                {feedError || 'No fake/demo draws used. Verify internet connectivity.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryFeed}
            className="shrink-0 min-h-[38px] px-3 rounded-xl bg-rose-500/25 border border-rose-300/50 text-rose-100 font-mono text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-rose-500/35 active:scale-95 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>RETRY</span>
          </button>
        </div>
      )}

      {/* Prediction Hero Card */}
      <section className="pred-hero" id="predictionCard">
        <div className="scan-line" style={{ zIndex: 1 }} />

        <div className="pred-top-row">
          <div className="pred-title">
            <Cpu className="w-3.5 h-3.5 text-[#38d9ff] shrink-0" />
            <span className="whitespace-nowrap">AERIX AI · 1B BRAIN QUANTUM</span>
          </div>
          <div className="flex items-center gap-1.5">
            {ensemble.recovery && !isOffline && (
              <div
                className={`px-2 py-0.5 rounded-full border font-mono text-[8px] font-black uppercase tabular-nums ${
                  ensemble.recovery.mode === 'REVERSE_ENGINE'
                    ? 'bg-amber-500/20 border-amber-400/45 text-amber-200'
                    : ensemble.recovery.mode === 'CAPITAL_SHIELD_SKIP'
                      ? 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                      : ensemble.recovery.mode === 'TREND_LOCK'
                        ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                        : 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
                }`}
                title={ensemble.recovery.reason}
              >
                {ensemble.recovery.mode === 'REVERSE_ENGINE'
                  ? `LVL ${ensemble.recovery.level} · REVERSE`
                  : ensemble.recovery.mode === 'CAPITAL_SHIELD_SKIP'
                    ? `LVL ${ensemble.recovery.level} · SHIELD`
                    : ensemble.recovery.mode === 'TREND_LOCK'
                      ? `LVL ${ensemble.recovery.level} · STRAIGHT`
                      : `LVL ${ensemble.recovery.level} · AI`}
              </div>
            )}
            {isColorFallback && ensemble.colorEngine ? (
              <div
                className={`px-2 py-0.5 rounded-full border font-mono text-[8px] font-black uppercase flex items-center gap-1 tabular-nums ${
                  ensemble.colorEngine.colorPrediction === 'GREEN'
                    ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                    : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                }`}
              >
                <Sparkles className="w-2.5 h-2.5" />
                <span>COLOR · {ensemble.colorEngine.colorPrediction}</span>
              </div>
            ) : ensemble.skipSystem?.shouldSkip ? (
              <div className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-200 font-mono text-[8px] font-black uppercase flex items-center gap-1 tabular-nums">
                <ShieldAlert className="w-2.5 h-2.5 text-rose-400" />
                <span>
                  SKIP · VOL {ensemble.volatility?.volatilityIndex ?? ensemble.skipSystem.riskScore}%
                </span>
              </div>
            ) : (
              <div className="energy-chip">
                <Lock className="w-3 h-3 text-[#38d9ff]" />
                <span>ENERGY {ensemble.energy}/100</span>
              </div>
            )}
          </div>
        </div>

        {/* Countdown Ring + Target Period */}
        <div className="pred-main">
          <div className="timer-orb">
            <div className="orb-bg" />
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle className="bg" cx="50" cy="50" fill="none" r="42" strokeWidth="5" />
              <circle
                className="fg"
                cx="50"
                cy="50"
                fill="none"
                r="42"
                strokeDasharray={TIMER_CIRCUMFERENCE.toFixed(2)}
                strokeDashoffset={strokeDashoffset.toFixed(2)}
                strokeLinecap="round"
                strokeWidth="5"
                style={isDangerTime ? { stroke: '#fb7185' } : undefined}
              />
            </svg>
            <div className="orb-content">
              <div className={`countdown-num ${isDangerTime ? 'danger' : ''}`}>
                {String(countdownSec).padStart(2, '0')}
              </div>
              <div className="countdown-lbl">SEC</div>
            </div>
          </div>

          <div className="target-info min-w-0">
            <div className="label-row">
              <ShieldCheck className="w-3 h-3 text-cyan-300" />
              <span>WINGO 1M · {isOffline ? 'OFFLINE' : feedSource}</span>
            </div>
            <div className="period-line flex-wrap">
              <span className="pl-label">PERIOD</span>
              <span className="pl-value">#{period3}</span>
            </div>
            <div className="font-mono text-[10px] font-bold text-cyan-200/80 tabular-nums truncate mb-1">
              {targetIssue || 'Awaiting Period'}
            </div>
            <div className="round-badge">
              <span
                className="dot"
                style={
                  isOffline
                    ? { background: '#fb7185', boxShadow: '0 0 7px #fb7185' }
                    : undefined
                }
              />
              <span>{isOffline ? 'OFFLINE STREAM' : '1 MIN LIVE ROUND'}</span>
            </div>
          </div>
        </div>

        {/* Capital Defense OR Dual-Market Quantum Color Fallback Banner */}
        <AnimatePresence mode="wait">
          {!isScanning && isColorFallback && ensemble.colorEngine && (
            <motion.div
              key={`color-pivot-${targetIssue}-${ensemble.colorEngine.colorPrediction}`}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2.5 rounded-xl border border-emerald-400/45 bg-gradient-to-r from-emerald-950/65 via-[#071a2b] to-rose-950/55 p-2.5 shadow-[0_0_20px_rgba(16,185,129,0.16)] flex items-start gap-2.5"
              data-testid="color-fallback-banner"
            >
              <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/45 flex items-center justify-center text-emerald-300 shrink-0 mt-0.5">
                <Orbit className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[9px] font-black text-emerald-200 tracking-wider uppercase">
                    QUANTUM COLOR PIVOT · {ensemble.colorEngine.quantumWave?.collapseState.replace('_', ' ') ?? '1.5M WAVE'}
                  </span>
                  <span className="font-mono text-[8px] font-extrabold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/30">
                    {ensemble.colorEngine.colorConfidencePct}% EDGE
                  </span>
                </div>
                <p className="font-mono text-[9px] text-slate-300 mt-0.5 leading-snug">
                  BIG/SMALL unclear (Vol {ensemble.volatility?.volatilityIndex ?? 68}%) — switched automatically to {ensemble.colorEngine.colorPrediction} ({ensemble.colorEngine.colorPatternName}
                  {ensemble.colorEngine.quantumWave?.available
                    ? ` · Coh ${ensemble.colorEngine.quantumWave.coherencePct}% · Int ${ensemble.colorEngine.quantumWave.interferencePct}%`
                    : ''}
                  ).
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {!isScanning && isFullSkip && (
          <div className="mt-2.5 rounded-xl border border-rose-400/50 bg-gradient-to-r from-rose-950/80 via-amber-950/40 to-rose-950/80 p-2.5 shadow-[0_0_20px_rgba(244,63,94,0.2)] flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-300 shrink-0 mt-0.5">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <span className="font-mono text-[9px] font-black text-rose-300 tracking-wider uppercase">
                  CAPITAL DEFENSE · SKIP RECOMMENDED
                </span>
                <span className="font-mono text-[8px] font-extrabold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/30">
                  {ensemble.skipSystem.riskTier}
                </span>
              </div>
              <p className="font-mono text-[9px] text-slate-300 mt-0.5 leading-snug">
                {ensemble.skipSystem.defenseRecommendation}
              </p>
              {ensemble.skipSystem.contributingFactors.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1 text-[7.5px] font-mono text-rose-200/80">
                  {ensemble.skipSystem.contributingFactors.slice(0, 2).map((factor, idx) => (
                    <span key={idx} className="px-1.5 py-0.5 rounded bg-black/40 border border-rose-400/20">
                      • {factor}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Dedicated 10-Second Deep Analysis Overlay OR Final Verdict + Double 3D Balls */}
        {isScanning ? (
          <div
            className="mt-3 rounded-2xl border border-cyan-400/45 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,217,255,0.2),transparent_70%),linear-gradient(155deg,#071d31,#030b16)] p-4 space-y-3 shadow-[0_0_28px_rgba(56,217,255,0.16)] relative z-10"
            data-testid="deep-analysis-phase"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-xl border border-cyan-300/60 bg-cyan-500/20 flex items-center justify-center text-cyan-200 shrink-0 animate-spin">
                  <Cpu className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[9.5px] font-black tracking-[1.5px] text-cyan-200 uppercase truncate">
                    DEEP ANALYSIS IN PROGRESS
                  </div>
                  <div className="font-mono text-[8.5px] text-slate-300/85 truncate">
                    1B AI Brain · 1M Real Trend · Master Arbiter
                  </div>
                </div>
              </div>
              <span className="shrink-0 px-2.5 py-1 rounded-xl border border-cyan-300/50 bg-cyan-500/20 font-mono text-[10px] font-black text-cyan-100 tabular-nums">
                {deepScanRemainingSec}s
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[8.5px] font-bold text-cyan-200 tabular-nums">
                <span>SCANNING #{period3} REAL DRAW TAPE</span>
                <span>{deepScanProgressPct}%</span>
              </div>
              <div className="h-2.5 rounded-full bg-black/70 border border-cyan-400/30 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-sky-300 to-emerald-400 transition-all duration-100"
                  style={{ width: `${Math.max(4, Math.min(100, deepScanProgressPct))}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5 font-mono text-[8px] text-center">
              <div className="rounded-lg border border-white/10 bg-[#030b16]/80 px-2 py-1.5 text-cyan-200">
                1B AI BRAIN
              </div>
              <div className="rounded-lg border border-white/10 bg-[#030b16]/80 px-2 py-1.5 text-amber-200 tabular-nums">
                PERPLEXITY {ensemble.volatility?.trendPerplexity?.toFixed(2) ?? '1.50'}
              </div>
              <div className="rounded-lg border border-white/10 bg-[#030b16]/80 px-2 py-1.5 text-emerald-200">
                ARBITER LOCKING
              </div>
            </div>
          </div>
        ) : (
          <>
            {(() => {
              const cEng = ensemble.colorEngine;
              const suppressNumbers =
                isOffline ||
                ensemble.signalTier === 'OFFLINE' ||
                (!isColorFallback &&
                  (Boolean(ensemble.skipSystem?.shouldSkip) ||
                    ensemble.displayPredNum === null ||
                    ensemble.displayPredNum2 === null));
              const num1 = isColorFallback && cEng ? cEng.colorDigit1 : (ensemble.displayPredNum ?? ensemble.predNum);
              const num2 = isColorFallback && cEng ? cEng.colorDigit2 : (ensemble.displayPredNum2 ?? ensemble.predNum2);

              return (
                <motion.div
                  key={`verdict-${targetIssue}-${isColorFallback ? `C-${cEng?.colorPrediction}` : isFullSkip ? 'SKIP' : ensemble.prediction}`}
                  initial={{ opacity: 0.6, y: 6, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
                  className="pred-result-grid"
                >
                  <div className="pred-cell">
                    <div className="cell-label">
                      {isColorFallback
                        ? 'TARGET COLOR'
                        : ensemble.skipSystem?.shouldSkip && !isOffline
                          ? 'CAPITAL DEFENSE'
                          : 'TARGET SIZE'}
                    </div>
                    {isColorFallback && cEng ? (
                      <div className="my-0.5">
                        <div
                          className={`font-display text-3xl font-black tracking-wider ${
                            cEng.colorPrediction === 'GREEN'
                              ? 'text-emerald-400 drop-shadow-[0_0_14px_rgba(52,211,153,0.45)]'
                              : 'text-rose-400 drop-shadow-[0_0_14px_rgba(251,113,133,0.45)]'
                          }`}
                        >
                          {cEng.colorPrediction}
                        </div>
                        <div className="font-mono text-[8.5px] font-bold text-slate-300 mt-0.5 uppercase">
                          1.5M MATRIX · {cEng.colorConfidencePct}% EDGE
                        </div>
                      </div>
                    ) : ensemble.skipSystem?.shouldSkip && !isOffline ? (
                      <div className="my-0.5">
                        <div className="font-display text-2xl font-black text-rose-400 tracking-wider">
                          SKIP
                        </div>
                        <div className="font-mono text-[9px] font-bold text-rose-200/80 mt-0.5 uppercase">
                          HOLD · WAIT NEXT ROUND
                        </div>
                      </div>
                    ) : (
                      <div className="big-result big-mode">
                        {isOffline ? 'OFFLINE' : ensemble.prediction}
                      </div>
                    )}
                    <div className="big-result-sub">
                      {isOffline
                        ? 'NO LIVE FEED'
                        : isColorFallback && cEng
                          ? `${cEng.greenPct}% GREEN / ${cEng.redPct}% RED · PERP ${cEng.colorPerplexity.toFixed(2)}`
                          : ensemble.skipSystem?.shouldSkip
                            ? `VOL ${ensemble.volatility?.volatilityIndex ?? ensemble.skipSystem.riskScore}% · ${ensemble.skipSystem.riskTier}`
                            : `${ensemble.bigVotes.toLocaleString()}B / ${ensemble.smallVotes.toLocaleString()}S · ${ensemble.totalModels.toLocaleString()} MODELS`}
                    </div>
                  </div>

                  <div className="pred-cell">
                    <div className="cell-label">
                      {suppressNumbers
                        ? 'CANDIDATE NUMBERS'
                        : isColorFallback
                          ? 'COLOR BALLS'
                          : 'DOUBLE NUMBERS'}
                    </div>
                    {suppressNumbers ? (
                      <>
                        <div className="ball-stack">
                          <div className="ball-num-col">
                            <div
                              className="ball-hero rounded-full border border-dashed border-rose-400/50 bg-rose-950/45 flex items-center justify-center font-display font-black text-rose-300 shadow-[inset_0_0_12px_rgba(244,63,94,0.22)]"
                              aria-label={isOffline ? 'Offline' : 'Number skipped due to high volatility'}
                            >
                              --
                            </div>
                            <span className="ball-num-clr text-rose-300">
                              {isOffline ? 'OFF' : 'SKIP'}
                            </span>
                            <span className="font-mono text-[7.5px] font-extrabold text-rose-300/80 uppercase">
                              HELD
                            </span>
                          </div>
                          <div className="ball-num-col">
                            <div
                              className="ball-hero rounded-full border border-dashed border-rose-400/50 bg-rose-950/45 flex items-center justify-center font-display font-black text-rose-300 shadow-[inset_0_0_12px_rgba(244,63,94,0.22)]"
                              aria-label={isOffline ? 'Offline' : 'Number skipped due to high volatility'}
                            >
                              --
                            </div>
                            <span className="ball-num-clr text-rose-300">
                              {isOffline ? 'OFF' : 'SKIP'}
                            </span>
                            <span className="font-mono text-[7.5px] font-extrabold text-rose-300/80 uppercase">
                              HELD
                            </span>
                          </div>
                        </div>
                        <div
                          className="pred-family-chip"
                          style={{
                            background: 'rgba(244, 63, 94, 0.16)',
                            borderColor: 'rgba(251, 113, 133, 0.42)',
                            color: '#fecdd3',
                          }}
                        >
                          {isOffline ? 'AWAITING FEED' : 'NUMBERS SKIPPED'}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="ball-stack">
                          <div className="ball-num-col">
                            <Ball3D num={num1} size="hero" />
                            <span className={`ball-num-clr ${getBallColorClass(num1)}`}>
                              {getBallColorLabel(num1)}
                            </span>
                            <span className="font-mono text-[7.5px] font-extrabold text-amber-300 uppercase">
                              {isColorFallback ? 'PRIMARY' : 'OVERDUE'}
                            </span>
                          </div>
                          <div className="ball-num-col">
                            <Ball3D num={num2} size="hero" />
                            <span className={`ball-num-clr ${getBallColorClass(num2)}`}>
                              {getBallColorLabel(num2)}
                            </span>
                            <span className="font-mono text-[7.5px] font-extrabold text-cyan-300 uppercase">
                              {isColorFallback ? 'COMPANION' : 'OPPOSITE'}
                            </span>
                          </div>
                        </div>
                        <div
                          className={`pred-family-chip ${
                            isColorFallback && cEng
                              ? cEng.colorPrediction === 'GREEN'
                                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                                : 'bg-rose-500/20 border-rose-400/45 text-rose-200'
                              : 'big'
                          }`}
                        >
                          {isColorFallback && cEng
                            ? `COLOR FALLBACK · ${cEng.colorPrediction}`
                            : ensemble.recovery?.mode === 'REVERSE_ENGINE'
                              ? `REVERSE · ${ensemble.prediction}`
                              : ensemble.recovery?.mode === 'TREND_LOCK'
                                ? `STRAIGHT · ${ensemble.prediction}`
                                : `AI · ${ensemble.prediction}`}
                        </div>
                      </>
                    )}
                  </div>
                </motion.div>
              );
            })()}

            {/* Copy Prediction Action Button */}
            <div className="mt-3 relative z-10">
              <button
                type="button"
                disabled={isOffline || !targetIssue}
                onClick={handleCopyClick}
                className="w-full min-h-[44px] px-4 rounded-xl border border-cyan-300/45 bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-45 text-cyan-100 font-mono text-[11px] font-black tracking-[1.4px] uppercase flex items-center justify-center gap-2 transition-all active:scale-[0.985] cursor-pointer shadow-[0_0_18px_rgba(56,217,255,0.16)]"
              >
                {copiedPred ? (
                  <Check className="w-4 h-4 text-emerald-300" />
                ) : (
                  <Copy className="w-4 h-4 text-cyan-300" />
                )}
                <span>
                  {copiedPred
                    ? 'COPIED TO CLIPBOARD'
                    : isColorFallback
                      ? 'COPY COLOR PREDICTION'
                      : ensemble.skipSystem?.shouldSkip
                        ? 'COPY SKIP NOTICE'
                        : 'COPY PREDICTION'}
                </span>
              </button>
            </div>
          </>
        )}

        {/* Pattern & Signal Tier */}
        <div className="pred-stats-strip">
          <div className="pred-stat-pill">
            <span className="psl">PATTERN</span>
            <span className="psv">{ensemble.patternName}</span>
          </div>
          <div className="pred-stat-pill">
            <span className="psl">SIGNAL TIER</span>
            <span className="psv">{ensemble.signalTier}</span>
          </div>
        </div>

        {/* Confidence Energy Bar */}
        <div className="energy-section">
          <div className="energy-hdr">
            <span className="eh-lbl">TREND STRENGTH</span>
            <span className="eh-val">{ensemble.signalTier}</span>
          </div>
          <div className="energy-track">
            <div
              className={`energy-fill ${energyFillClass}`}
              style={{ width: `${isOffline ? 0 : ensemble.energy}%` }}
            />
          </div>
          <div className="energy-note">{energyNoteText}</div>
        </div>

        {/* 6-Family 10,000-Model Breakdown */}
        <div className="layers-section">
          <div className="layers-hdr">
            <div className="flex items-center gap-1.5">
              <BarChart3 className="w-3 h-3 text-[#38d9ff]" />
              <span>10,000-MODEL ENSEMBLE MATRIX</span>
            </div>
            <span className="text-[#67e8f9] tabular-nums">
              {ensemble.activeModels.toLocaleString()}/{ensemble.totalModels.toLocaleString()} ACTIVE
            </span>
          </div>
          <div className="layer-grid">
            {ensemble.familyBreakdown.map((fam) => {
              const isBigBias = fam.verdict === 'BIG';
              const weightMul = fam.learnedWeight ?? 1;
              return (
                <div
                  key={fam.name}
                  className={`layer-chip ${isBigBias ? 'pos' : 'neg'} flex-col items-stretch gap-1`}
                  title={`${fam.name} (${fam.modelCount} models · ${weightMul.toFixed(2)}x learned weight): ${fam.bigVotes} BIG vs ${fam.smallVotes} SMALL`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="text-[9px] font-black tracking-wide truncate">
                      {fam.name}
                    </span>
                    <span className="text-[8px] opacity-80 tabular-nums shrink-0">
                      {fam.modelCount}M · {weightMul.toFixed(2)}x
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 w-full text-[8.5px] tabular-nums">
                    <span className="font-black">
                      {isOffline ? 'OFFLINE' : `${fam.verdict} ${fam.agreementPct}%`}
                    </span>
                    <span className="opacity-75">
                      {isOffline ? '--' : `${fam.bigVotes}B/${fam.smallVotes}S`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {ensemble.learningSummary && ensemble.learningSummary.learningEpochs > 0 && !isOffline && (
            <div className="mt-1.5 px-2.5 py-1.5 rounded-xl bg-[#04101d]/80 border border-cyan-400/20 font-mono text-[8px] text-slate-300 space-y-0.5">
              <div className="flex flex-wrap items-center justify-between gap-1 tabular-nums">
                <span className="text-cyan-200 font-black">
                  SELF-LEARNING · {ensemble.learningSummary.learningEpochs} EPOCHS
                </span>
                <span className="text-slate-300">
                  {ensemble.learningSummary.winLessons}W · {ensemble.learningSummary.lossLessons}L ·{' '}
                  {ensemble.learningSummary.jackpotLessons}J · LEAD: {ensemble.learningSummary.topFamily}
                </span>
              </div>
              <div className="text-slate-400 truncate">
                {ensemble.learningSummary.recentAdaptationNote}
              </div>
            </div>
          )}
          {ensemble.masterArbiter && !isOffline && !isScanning && (
            <div
              className="mt-2 rounded-xl border border-amber-400/30 bg-gradient-to-br from-[#121928]/90 to-[#04101d]/95 px-2.5 py-2 font-mono text-[8px] space-y-1.5"
              data-testid="master-arbiter-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-amber-200 font-black uppercase inline-flex items-center gap-1">
                  <Crown className="w-3 h-3 text-amber-300" />
                  <span>MASTER ARBITER · {ensemble.masterArbiter.selectedStrategy.replace('_', ' ')}</span>
                </span>
                <span className="text-cyan-200 font-bold tabular-nums">
                  PERPLEXITY {ensemble.masterArbiter.perplexity.toFixed(2)} · EDGE {ensemble.masterArbiter.perplexityEdgePct}%
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 text-center tabular-nums">
                <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-slate-200">
                  PATTERN {ensemble.masterArbiter.patternAccPct}%
                </div>
                <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-slate-200">
                  STRAIGHT {ensemble.masterArbiter.straightAccPct}%
                </div>
                <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-slate-200">
                  REVERT {ensemble.masterArbiter.reversionAccPct}%
                </div>
                <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-slate-200">
                  REVERSE {ensemble.masterArbiter.reverseAccPct}%
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-slate-300 tabular-nums">
                <span>
                  BIG {ensemble.masterArbiter.bigEdgePct}% · SMALL {ensemble.masterArbiter.smallEdgePct}%
                </span>
                <span className="text-slate-400 truncate">{ensemble.masterArbiter.rationale}</span>
              </div>
            </div>
          )}
          {ensemble.architectureTelemetry && !isOffline && !isScanning && (
            <div
              className="mt-2 rounded-xl border border-cyan-400/25 bg-[#04101d]/85 px-2.5 py-2 font-mono text-[8px] space-y-1 tabular-nums"
              data-testid="billion-brain-panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span className="text-cyan-200 font-black uppercase">
                  REAL AI BRAIN · {ensemble.architectureTelemetry.tierCounts.independentTrainedAi} ML EXPERTS
                </span>
                <span className="text-emerald-300 font-bold">
                  {ensemble.architectureTelemetry.configBatch.evaluatedCount.toLocaleString()} / 1B CONFIGS EXPLORED
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-slate-300">
                <span>
                  BRAIN P(BIG) {Math.round(ensemble.architectureTelemetry.trainedAiCombinedProbBig * 100)}% · LEAD{' '}
                  <strong className="text-cyan-200">
                    {ensemble.architectureTelemetry.aiBrainSummary?.activeExpert ?? 'AI-BRAIN-ATTN'}
                  </strong>{' '}
                  ({ensemble.architectureTelemetry.aiBrainSummary?.bestAccPct ?? 50}% ACC)
                </span>
                <span className="text-slate-400">
                  1B COHORT {ensemble.architectureTelemetry.configBatch.bigVotes}B/{ensemble.architectureTelemetry.configBatch.smallVotes}S ·{' '}
                  {ensemble.architectureTelemetry.configBatch.winningConfigsCount ?? 0} ELITE
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 6-Pillar 90-Model Analytical Framework Summary (Connected to Stats Audit) */}
        {ensemble.framework90Summary && (
          <div className="layers-section pt-2 border-t border-white/10">
            <div className="layers-hdr">
              <div className="flex items-center gap-1.5 min-w-0">
                <Layers className="w-3 h-3 text-[#67e8f9] shrink-0" />
                <span className="truncate">90-MODEL ANALYTICAL SOLVER · 6 PILLARS</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-[#67e8f9] tabular-nums">
                  {ensemble.framework90Summary.activeModels ?? 90}/
                  {ensemble.framework90Summary.totalModels ?? 90} ACTIVE
                </span>
                {onOpenStats && (
                  <button
                    type="button"
                    onClick={onOpenStats}
                    className="px-1.5 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/35 text-[8px] font-mono font-black text-cyan-200 hover:bg-cyan-500/25 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>AUDIT</span>
                    <ArrowUpRight className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1.5 px-2 py-1 rounded-lg bg-[#04101d]/70 border border-white/10 font-mono text-[8px] text-slate-300 tabular-nums">
              <span>
                QUALITY:{' '}
                <strong className="text-cyan-200">
                  {ensemble.framework90Summary.dataQualityTier || 'AUDIT'}
                </strong>{' '}
                (N={ensemble.framework90Summary.sampleSize ?? 0})
              </span>
              <span>
                ENTROPY:{' '}
                <strong className="text-slate-100">
                  {ensemble.framework90Summary.entropyBits.toFixed(2)}b
                </strong>{' '}
                · {ensemble.framework90Summary.uncertaintyLevel}
              </span>
              <span>
                VOTE:{' '}
                <strong className="text-cyan-200">
                  {ensemble.framework90Summary.bigVotes ?? 0}B/
                  {ensemble.framework90Summary.smallVotes ?? 0}S/
                  {ensemble.framework90Summary.neutralVotes ?? 0}N
                </strong>
                {ensemble.framework90Summary.topLearnedModelIds &&
                ensemble.framework90Summary.topLearnedModelIds.length > 0
                  ? ` · TOP ${ensemble.framework90Summary.topLearnedModelIds.slice(0, 2).join(',')}`
                  : ''}
              </span>
            </div>

            {ensemble.framework90Summary.categorySummaries &&
              ensemble.framework90Summary.categorySummaries.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {ensemble.framework90Summary.categorySummaries.map((cat) => {
                    const shortTitle = cat.category
                      .replace(' Analysis', '')
                      .replace(' Evaluation', '')
                      .replace(' Solver', '');
                    const isNeutral = cat.dominantDirection === 'NEUTRAL';
                    const isBig = cat.dominantDirection === 'BIG';
                    return (
                      <div
                        key={cat.category}
                        className={`px-2 py-1.5 rounded-lg border font-mono text-[8px] ${
                          isNeutral
                            ? 'bg-slate-900/55 border-slate-700/60 text-slate-300'
                            : isBig
                              ? 'bg-cyan-500/10 border-cyan-400/30 text-cyan-200'
                              : 'bg-amber-500/10 border-amber-400/30 text-amber-200'
                        }`}
                        title={`${cat.category} (${cat.modelCount} models): ${cat.bigVotes} BIG / ${cat.smallVotes} SMALL / ${cat.neutralVotes} NEUTRAL`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold truncate">{shortTitle}</span>
                          <span className="opacity-70 shrink-0">{cat.modelCount}M</span>
                        </div>
                        <div className="flex items-center justify-between gap-1 mt-0.5 tabular-nums">
                          <span className="font-black">
                            {isOffline
                              ? 'OFFLINE'
                              : `${cat.dominantDirection} ${cat.agreementPct}%`}
                          </span>
                          <span className="opacity-75">
                            {cat.bigVotes}B/{cat.smallVotes}S
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
          </div>
        )}

        {/* Historical Pattern Intelligence Strip (10 Analytical Groups · 1M Capacity Index) */}
        {(patternIntelReport ?? ensemble?.patternIntelligence) && (() => {
          const patReport = (patternIntelReport ?? ensemble?.patternIntelligence)!;
          return (
            <div
              className="layers-section pt-2 border-t border-white/10"
              data-testid="pattern-intel-panel"
            >
              <div className="layers-hdr">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Activity className="w-3 h-3 text-cyan-300 shrink-0" />
                  <span className="truncate">1M REAL TREND KNOWLEDGE · 10 GROUPS</span>
                </div>
                <span className="font-mono text-[7.5px] font-black uppercase px-1.5 py-0.5 rounded border border-cyan-400/35 bg-cyan-500/15 text-cyan-200 shrink-0 tabular-nums">
                  {patReport.totalIndexedPatterns.toLocaleString()} / 1M REAL · {patReport.sourceMode}
                </span>
              </div>

              <div className="rounded-xl bg-[#04101d]/80 border border-cyan-400/20 px-2.5 py-2 space-y-1 font-mono text-[8px] text-slate-300 tabular-nums">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span>
                    VERDICT:{' '}
                    <strong
                      className={
                        patReport.verdict === 'BIG'
                          ? 'text-cyan-200'
                          : patReport.verdict === 'SMALL'
                            ? 'text-amber-300'
                            : 'text-slate-300'
                      }
                    >
                      {patReport.verdict} ({Math.round(patReport.probBig * 100)}%B)
                    </strong>{' '}
                    · {patReport.calibratedConfidencePct}% CAL
                  </span>
                  <span>
                    DRIFT:{' '}
                    <strong
                      className={
                        patReport.drift.status === 'STABLE'
                          ? 'text-emerald-300'
                          : patReport.drift.status === 'MODERATE_DRIFT'
                            ? 'text-amber-300'
                            : 'text-rose-300'
                      }
                    >
                      {patReport.drift.status}
                    </strong>{' '}
                    (PSI {patReport.drift.psiScore.toFixed(2)})
                  </span>
                </div>
                {patReport.trendKnowledgeSummary && (
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-cyan-200/90">
                    <span>
                      TREND: {patReport.trendKnowledgeSummary.dominantTrendRegime.replace(/_/g, ' ')}
                    </span>
                    <span>
                      {Math.round(patReport.trendKnowledgeSummary.trendEdgeProbBig * 100)}%B ·{' '}
                      {patReport.trendKnowledgeSummary.trendReliabilityPct}% REL
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-slate-400">
                  <span>
                    SIM {(patReport.avgSimilarityScore * 100).toFixed(0)}% · NOVEL{' '}
                    {patReport.noveltyRatioPct}% · N_eff {patReport.effectiveIndependentSources}
                  </span>
                  <span>
                    AGREE {patReport.patternAgreementPct}% · DISAGREE {patReport.modelDisagreementPct}%
                  </span>
                </div>
                {patReport.insufficientEvidence && (
                  <div className="text-amber-300">
                    Notice: {patReport.insufficientReason}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* 32-Detector Global World-Trend Analyzer (Trend-First Engine) */}
        {ensemble.globalTrendSummary?.available && !isOffline && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="layers-section pt-2 border-t border-white/10"
            data-testid="global-trend-panel"
          >
            <div className="layers-hdr">
              <div className="flex items-center gap-1.5 min-w-0">
                <TrendingUp className="w-3 h-3 text-cyan-300 shrink-0" />
                <span className="truncate">
                  GLOBAL TREND ENGINE · {ensemble.globalTrendSummary.dominantTrendLabel.toUpperCase()}
                </span>
              </div>
              <span className="font-mono text-[7.5px] font-black uppercase px-1.5 py-0.5 rounded border border-cyan-400/35 bg-cyan-500/15 text-cyan-200 shrink-0 tabular-nums">
                {ensemble.globalTrendSummary.activeDetectors}/{ensemble.globalTrendSummary.totalDetectors} TRENDS
              </span>
            </div>

            <div className="rounded-xl bg-[#04101d]/85 border border-cyan-400/25 px-2.5 py-2 space-y-1.5 font-mono text-[8px] text-slate-300 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span>
                  TREND CALL:{' '}
                  <strong
                    className={
                      ensemble.globalTrendSummary.direction === 'BIG'
                        ? 'text-cyan-200'
                        : 'text-amber-300'
                    }
                  >
                    {ensemble.globalTrendSummary.direction} ({ensemble.globalTrendSummary.confidencePct}%)
                  </strong>{' '}
                  · {ensemble.globalTrendSummary.regimeTag.replace('_', ' ')}
                </span>
                <span>
                  {ensemble.globalTrendSummary.posDetectors}B / {ensemble.globalTrendSummary.negDetectors}S · CLARITY{' '}
                  {ensemble.globalTrendSummary.clarityPct}%
                </span>
              </div>
              {ensemble.globalTrendSummary.topTrends.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {ensemble.globalTrendSummary.topTrends.slice(0, 4).map((tr) => (
                    <span
                      key={tr.id}
                      className={`px-1.5 py-0.5 rounded border text-[7.5px] font-bold ${
                        tr.direction === 'POS'
                          ? 'border-cyan-400/30 bg-cyan-500/10 text-cyan-200'
                          : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                      }`}
                    >
                      {tr.label} → {tr.sideLabel} ({tr.hitRatePct}%)
                    </span>
                  ))}
                </div>
              )}
              <div className="flex items-center justify-between text-slate-400">
                <span className="truncate">
                  ADAPTIVE LEADER: <strong className="text-slate-200">{ensemble.globalTrendSummary.adaptiveLeaderLabel}</strong> ({ensemble.globalTrendSummary.adaptiveLeaderHitPct}%)
                </span>
                <span>EDGE {ensemble.globalTrendSummary.edgePct}%</span>
              </div>
            </div>
          </motion.div>
        )}

        {/* AERIX PATTERN ENGINE v9.0 Live Strip (45 Trend, Cycle, Markov 1-7 & Harmonic Detectors) */}
        {ensemble.patternV9Summary?.available && !isOffline && (
          <div
            className="layers-section pt-2 border-t border-white/10"
            data-testid="pattern-v9-panel"
          >
            <div className="layers-hdr">
              <div className="flex items-center gap-1.5 min-w-0">
                <Cpu className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="truncate">PATTERN ENGINE v9.0 · {ensemble.patternV9Summary.dominantTrendLabel}</span>
              </div>
              <span className="font-mono text-[7.5px] font-black uppercase px-1.5 py-0.5 rounded border border-amber-400/35 bg-amber-500/15 text-amber-200 shrink-0 tabular-nums">
                {ensemble.patternV9Summary.activeDetectors}/{ensemble.patternV9Summary.totalDetectors} DETECTORS
              </span>
            </div>

            <div className="rounded-xl bg-[#04101d]/80 border border-amber-400/20 px-2.5 py-2 space-y-1 font-mono text-[8px] text-slate-300 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span>
                  SIGNAL:{' '}
                  <strong
                    className={
                      ensemble.patternV9Summary.size === 'BIG' ? 'text-cyan-200' : 'text-amber-300'
                    }
                  >
                    {ensemble.patternV9Summary.size} ({Math.round(ensemble.patternV9Summary.probBig * 100)}%B)
                  </strong>{' '}
                  · {ensemble.patternV9Summary.confidence}% CONF
                </span>
                <span>
                  {ensemble.patternV9Summary.bigDetectors}B / {ensemble.patternV9Summary.smallDetectors}S · CLARITY{' '}
                  {Math.round(ensemble.patternV9Summary.clarity * 100)}%
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-slate-400">
                <span className="truncate">
                  TOP:{' '}
                  <strong className="text-slate-200">
                    {ensemble.patternV9Summary.topDetectorTags.length > 0
                      ? ensemble.patternV9Summary.topDetectorTags.slice(0, 3).join(', ')
                      : '--'}
                  </strong>
                </span>
                <span>
                  MARKOV #{ensemble.patternV9Summary.markovTopDigits.join(', #')}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Live RED / GREEN Color Matrix Strip (1,500,000 Config Catalog + Online ML) */}
        {ensemble.colorEngine && !isOffline && (
          <div
            className="layers-section pt-2 border-t border-white/10"
            data-testid="color-matrix-strip"
          >
            <div className="layers-hdr">
              <div className="flex items-center gap-1.5 min-w-0">
                <Sparkles className="w-3 h-3 text-emerald-300 shrink-0" />
                <span className="truncate">RED / GREEN COLOR MATRIX · 1.5M SOLVERS</span>
              </div>
              <span className="font-mono text-[7.5px] font-black uppercase px-1.5 py-0.5 rounded border border-emerald-400/35 bg-emerald-500/15 text-emerald-200 shrink-0 tabular-nums">
                {ensemble.colorEngine.executedCoreSolvers + ensemble.colorEngine.executedBatchSolvers} /{' '}
                1.5M
              </span>
            </div>

            <div className="rounded-xl bg-[#04101d]/80 border border-emerald-400/20 px-2.5 py-2 space-y-1.5 font-mono text-[8px] text-slate-300 tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <span>
                  COLOR CALL:{' '}
                  <strong
                    className={
                      ensemble.colorEngine.colorPrediction === 'GREEN'
                        ? 'text-emerald-300'
                        : 'text-rose-300'
                    }
                  >
                    {ensemble.colorEngine.colorPrediction} ({ensemble.colorEngine.colorConfidencePct}%)
                  </strong>{' '}
                  · BALLS #{ensemble.colorEngine.colorDigit1}, #{ensemble.colorEngine.colorDigit2}
                </span>
                <span>
                  {ensemble.colorEngine.greenPct}%G / {ensemble.colorEngine.redPct}%R · PERP{' '}
                  {ensemble.colorEngine.colorPerplexity.toFixed(2)}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-black/60 border border-white/10 overflow-hidden flex">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-500"
                  style={{ width: `${ensemble.colorEngine.greenPct}%` }}
                />
                <div
                  className="h-full bg-gradient-to-r from-rose-400 to-rose-600 transition-all duration-500"
                  style={{ width: `${ensemble.colorEngine.redPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-slate-400">
                <span className="truncate">{ensemble.colorEngine.colorPatternName}</span>
                <span>
                  ML {ensemble.colorEngine.mlAccuracyPct}% · VOL {ensemble.colorEngine.colorVolatilityIndex}%
                </span>
              </div>
              {ensemble.colorEngine.quantumWave?.available && (
                <div className="pt-1.5 border-t border-white/10 grid grid-cols-4 gap-1 text-center text-[7.5px]">
                  <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-cyan-200">
                    COH {ensemble.colorEngine.quantumWave.coherencePct}%
                  </div>
                  <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-emerald-200">
                    INT {ensemble.colorEngine.quantumWave.interferencePct}%
                  </div>
                  <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-amber-200">
                    ENT {ensemble.colorEngine.quantumWave.entanglementPct >= 0 ? '+' : ''}
                    {ensemble.colorEngine.quantumWave.entanglementPct}%
                  </div>
                  <div className="rounded bg-black/35 border border-white/10 px-1 py-1 text-slate-200">
                    {ensemble.colorEngine.quantumWave.greenPhasorCount}G/{ensemble.colorEngine.quantumWave.redPhasorCount}R
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Gemini H4 Hydrogen (gemini-4-hydrogen) Live Verification Strip */}
        <div
          className="layers-section pt-2 border-t border-white/10"
          data-testid="gemini-h4-panel"
        >
          <div className="layers-hdr">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3 h-3 text-cyan-300 shrink-0" />
              <span>GEMINI H4 HYDROGEN · LIVE AI</span>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded font-mono text-[7.5px] font-black uppercase border ${
                isOffline
                  ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                  : geminiState?.status === 'READY'
                    ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200'
                    : geminiState?.status === 'LOADING'
                      ? 'border-cyan-400/45 bg-cyan-500/15 text-cyan-200'
                      : 'border-slate-600/50 bg-slate-800/70 text-slate-300'
              }`}
            >
              {isOffline
                ? 'OFFLINE'
                : geminiState?.status === 'READY'
                  ? 'ACTIVE'
                  : geminiState?.status === 'LOADING'
                    ? 'ANALYZING'
                    : geminiState?.status === 'ERROR'
                      ? 'RETRY'
                      : 'STANDBY'}
            </span>
          </div>

          <div className="rounded-xl bg-[#04101d]/80 border border-cyan-400/20 px-2.5 py-2 font-mono text-[8.5px] leading-snug">
            {isOffline ? (
              <div className="text-slate-400">
                Awaiting live WinGo 1M data stream before running gemini-4-hydrogen analysis.
              </div>
            ) : isScanning ? (
              <div className="text-cyan-200">
                Deep scan locked ({deepScanRemainingSec}s remaining) — holding gemini-4-hydrogen verdict until 10,000-model consensus completes.
              </div>
            ) : geminiState?.status === 'LOADING' ? (
              <div className="text-cyan-200">
                Evaluating period #{period3} sequence with gemini-4-hydrogen…
              </div>
            ) : geminiState?.status === 'READY' ? (
              ensemble.skipSystem?.shouldSkip ? (
                <div className="text-violet-200">
                  <strong className="text-violet-300">PERIOD #{period3} SKIPPED:</strong>{' '}
                  High risk guard active — AI numbers &amp; direction withheld for this period.
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-cyan-200 font-black">
                      AI VERDICT: {geminiState.direction ?? '--'}
                      {geminiState.direction !== 'SKIP' &&
                      typeof geminiState.primaryDigit === 'number' &&
                      typeof geminiState.secondaryDigit === 'number'
                        ? ` · DIGITS ${geminiState.primaryDigit}, ${geminiState.secondaryDigit}`
                        : ''}
                    </span>
                    {typeof geminiState.confidence === 'number' && (
                      <span className="text-emerald-300 font-bold tabular-nums">
                        {geminiState.confidence}% CONF
                      </span>
                    )}
                  </div>
                  {geminiState.reasoning && (
                    <div className="text-slate-300">{geminiState.reasoning}</div>
                  )}
                </div>
              )
            ) : geminiState?.status === 'UNCONFIGURED' ? (
              <div className="text-slate-300">
                Model <strong className="text-cyan-200">gemini-4-hydrogen</strong> is wired in standby — configure server{' '}
                <code className="text-cyan-200">GEMINI_API_KEY</code> environment secret to stream AI verification (10,000+90 mathematical engines remain active).
              </div>
            ) : geminiState?.status === 'ERROR' ? (
              <div className="text-amber-300">
                gemini-4-hydrogen unavailable: {geminiState.error || 'Request error'}
              </div>
            ) : (
              <div className="text-slate-400">
                Model gemini-4-hydrogen synchronized for live period verification.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Live Pattern Radar Card */}
      <section className="liquid-glass rounded-2xl p-3.5 border border-cyan-400/25 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[9.5px] font-black tracking-[1.6px] text-cyan-200 uppercase">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#38d9ff]" />
            <span>LIVE PATTERN RADAR</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-cyan-400/15 border border-cyan-400/35 font-mono text-[8.5px] font-black text-cyan-200 uppercase">
              {ensemble.analysis.regime}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-slate-800/80 border border-white/10 font-mono text-[8.5px] font-bold text-slate-300 tabular-nums">
              VOL {ensemble.volatility?.volatilityIndex ?? ensemble.skipSystem.riskScore}%
            </span>
          </div>
        </div>

        {/* AI Probability Meter */}
        <div className="rounded-xl bg-[#04101d]/80 border border-sky-300/15 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[8.5px] font-black tabular-nums">
            <span className="text-amber-300">AI BIG {ensemble.bigProbability}%</span>
            <span className={ensemble.skipSystem?.shouldSkip ? 'text-rose-300' : 'text-cyan-200'}>
              {ensemble.skipSystem?.shouldSkip
                ? 'SKIP · HOLD'
                : `${ensemble.analysis.predColor} · ${ensemble.analysis.predParity}`}
            </span>
            <span className="text-cyan-300">AI SMALL {ensemble.smallProbability}%</span>
          </div>
          <div className="h-2 rounded-full bg-black/60 border border-white/10 overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-500"
              style={{ width: `${ensemble.bigProbability}%` }}
            />
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-sky-500 transition-all duration-500"
              style={{ width: `${ensemble.smallProbability}%` }}
            />
          </div>
        </div>

        {/* Last 10 Real Draws */}
        <div>
          <div className="flex items-center justify-between text-[8px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5">
            <span>LAST 10 DRAWS (NEWEST → OLDEST)</span>
            <span className="text-cyan-300 tabular-nums">
              STREAK {ensemble.analysis.streakLen}x {ensemble.analysis.streakSide}
            </span>
          </div>
          {ensemble.analysis.recentDraws.length === 0 ? (
            <div className="text-[10px] font-mono text-slate-400 py-2 text-center border border-white/5 rounded-xl bg-black/25">
              {isOffline ? 'OFFLINE — NO REAL DRAWS AVAILABLE' : 'Loading official draw tape…'}
            </div>
          ) : (
            <div className="grid grid-cols-10 gap-1">
              {ensemble.analysis.recentDraws.map((digit, idx) => (
                <div key={`${idx}-${digit}`} className="flex flex-col items-center gap-0.5">
                  <div className={`w-7 h-7 sm:w-8 sm:h-8 text-xs ball-3d ${getBallClass(digit)}`}>
                    <span>{digit}</span>
                  </div>
                  <span className="font-mono text-[7px] font-bold text-slate-400">
                    {digit >= 5 ? 'B' : 'S'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 20-Draw Dominance Bar */}
        <div>
          <div className="flex items-center justify-between font-mono text-[8.5px] font-black mb-1 tabular-nums">
            <span className="text-amber-300">BIG {ensemble.analysis.bigPct}%</span>
            <span className="text-slate-400 text-[7.5px] uppercase tracking-wider">
              20-DRAW DOMINANCE
            </span>
            <span className="text-cyan-300">SMALL {ensemble.analysis.smallPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-black/60 border border-white/10 overflow-hidden flex">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-500"
              style={{ width: `${ensemble.analysis.bigPct}%` }}
            />
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-sky-500 transition-all duration-500"
              style={{ width: `${ensemble.analysis.smallPct}%` }}
            />
          </div>
        </div>

        {/* Hot & Overdue Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
          <div className="flex items-center gap-2 font-mono text-[8.5px] font-bold">
            <span className="text-slate-400">HOT:</span>
            <span className="text-emerald-300">
              {ensemble.analysis.hotNums.length > 0 ? ensemble.analysis.hotNums.join(' · ') : '--'}
            </span>
            <span className="text-slate-400 ml-1">DUE:</span>
            <span className="text-amber-300">
              {ensemble.analysis.coldNums.length > 0 ? ensemble.analysis.coldNums.join(' · ') : '--'}
            </span>
          </div>
          <span className="font-mono text-[8.5px] font-bold text-cyan-200/90 truncate">
            {ensemble.analysis.verdict}
          </span>
        </div>
      </section>

      {/* Active Streak & Engine Status Strip */}
      <div className="px-2 flex items-center justify-between text-xs font-mono font-black">
        <div className="flex items-center gap-2">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              isOffline
                ? 'bg-rose-400 shadow-[0_0_10px_#fb7185]'
                : 'bg-cyan-400 shadow-[0_0_10px_#38d9ff]'
            }`}
          />
          <span className="text-slate-100 uppercase tracking-widest">
            {isOffline ? 'TERMINAL OFFLINE' : 'QUANTUM PATTERN ACTIVE'}
          </span>
        </div>
        <span className="px-3 py-1 rounded-full liquid-glass text-[10px] text-slate-300 font-mono font-black tabular-nums">
          STREAK {currentStreak}x
        </span>
      </div>

      {/* Server & Mode Cards */}
      <div className="grid grid-cols-2 gap-3">
        <div className="liquid-glass p-3.5 rounded-2xl">
          <div className="text-[10px] font-mono font-black text-slate-400 uppercase tracking-widest">
            SERVER
          </div>
          <div className="font-display font-black text-sm text-white mt-1 flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${isOffline ? 'bg-rose-400' : 'bg-cyan-400'}`}
            />
            <span>{isOffline ? 'OFFLINE' : 'SR1 · LIVE'}</span>
          </div>
        </div>
        <div className="liquid-glass p-3.5 rounded-2xl">
          <div className="text-[10px] font-mono font-black text-slate-400 uppercase tracking-widest">
            ENGINE
          </div>
          <div className="font-display font-black text-sm text-white mt-1 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-cyan-400" />
            <span>1B AI · 1M TREND</span>
          </div>
        </div>
      </div>

      {/* Play Game CTA */}
      <div className="liquid-glass p-2.5 rounded-3xl">
        <button
          type="button"
          onClick={onSwitchToGame}
          className="glow-btn-emerald w-full min-h-[48px] py-3.5 px-4 rounded-2xl font-display text-xs tracking-wider flex items-center justify-center gap-2 uppercase cursor-pointer"
        >
          <Clock className="w-4 h-4 stroke-[2.5]" />
          <span>PLAY GAME</span>
        </button>
      </div>
    </div>
  );
};
