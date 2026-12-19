import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Database,
  Eye,
  KeyRound,
  Lock,
  PlusCircle,
  QrCode,
  Search,
  Trash2,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import type { SettledRoundEntry } from '../engine/settlement';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  buildUpiPaymentUri,
  computeEffectiveSubscriptionState,
  DEFAULT_PAYEE_NAME,
  DEFAULT_UPI_ID,
  formatDurationMinutes,
  formatRemainingDuration,
  isOwnerEmail,
  SUBSCRIPTION_PLANS,
  type SubscriptionPlanId,
} from '../engine/subscription';
import { DynamicUpiQr } from './DynamicUpiQr';
import type {
  AdminRecordDoc,
  KeyRedemptionDoc,
  LicenseKeyDoc,
  PaymentConfigDoc,
  SubscriptionRequestDoc,
  UserProfileDoc,
} from '../services/firestoreService';

interface AdminTabProps {
  adminEmail: string;
  isOwner: boolean;
  users: UserProfileDoc[];
  requests: SubscriptionRequestDoc[];
  licenseKeys: LicenseKeyDoc[];
  admins: AdminRecordDoc[];
  paymentConfig: PaymentConfigDoc | null;
  nowMs: number;
  onActivateSubscription: (params: {
    targetUid: string;
    planId: SubscriptionPlanId;
    durationMs: number;
  }) => Promise<void>;
  onRevokeSubscription: (targetUid: string) => Promise<void>;
  onToggleSuspend: (targetUid: string, nextSuspended: boolean) => Promise<void>;
  onToggleAdminRole?: (params: {
    targetUid: string;
    targetEmail: string;
    makeAdmin: boolean;
  }) => Promise<void>;
  onReviewRequest: (params: {
    requestId: string;
    targetUid: string;
    planId: '1h_129' | '1d_259';
    decision: 'approved' | 'rejected';
    adminNote?: string;
  }) => Promise<void>;
  onLoadUserRounds: (targetUid: string) => Promise<SettledRoundEntry[]>;
  onSavePaymentConfig: (params: {
    upiId: string;
    payeeName: string;
    qrImageUrl: string;
    instructions: string;
  }) => Promise<void>;
  onCreateLicenseKey: (params: {
    customKeyCode?: string;
    label: string;
    durationMinutes: number;
    maxDevices: number;
  }) => Promise<LicenseKeyDoc>;
  onToggleKeyRevoked: (keyCode: string, nextRevoked: boolean) => Promise<void>;
  onLoadKeyRedemptions: (keyCode: string) => Promise<KeyRedemptionDoc[]>;
  onDeleteLicenseKey: (keyCode: string) => Promise<void>;
  onShowToast: (msg: string) => void;
}

type AdminSubTab = 'users' | 'keys' | 'requests' | 'database';
type UserFilter = 'all' | 'active' | 'locked';

function formatTimestamp(ms: number): string {
  if (!ms) return 'Never';
  try {
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return String(ms);
  }
}

export const AdminTab: React.FC<AdminTabProps> = ({
  adminEmail,
  isOwner,
  users,
  requests,
  licenseKeys,
  admins,
  paymentConfig,
  nowMs,
  onActivateSubscription,
  onRevokeSubscription,
  onToggleSuspend,
  onToggleAdminRole,
  onReviewRequest,
  onLoadUserRounds,
  onSavePaymentConfig,
  onCreateLicenseKey,
  onToggleKeyRevoked,
  onLoadKeyRedemptions,
  onDeleteLicenseKey,
  onShowToast,
}) => {
  const [subTab, setSubTab] = useState<AdminSubTab>('users');
  const [userSearch, setUserSearch] = useState('');
  const [userFilter, setUserFilter] = useState<UserFilter>('all');
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [customHoursMap, setCustomHoursMap] = useState<Record<string, string>>({});

  // Expanded User Database Inspector
  const [inspectedUid, setInspectedUid] = useState<string | null>(null);
  const [inspectedRounds, setInspectedRounds] = useState<SettledRoundEntry[]>([]);
  const [loadingRounds, setLoadingRounds] = useState(false);

  // License Key Generator & Inspector State
  const [keyMaxDevices, setKeyMaxDevices] = useState<number>(1);
  const [keyDurationMinutes, setKeyDurationMinutes] = useState<number>(60);
  const [keyCustomDurationVal, setKeyCustomDurationVal] = useState<string>('1');
  const [keyCustomDurationUnit, setKeyCustomDurationUnit] = useState<'mins' | 'hrs' | 'days'>('hrs');
  const [keyLabel, setKeyLabel] = useState<string>('');
  const [customKeyCode, setCustomKeyCode] = useState<string>('');
  const [creatingKey, setCreatingKey] = useState(false);
  const [lastCreatedKey, setLastCreatedKey] = useState<LicenseKeyDoc | null>(null);
  const [busyKeyCode, setBusyKeyCode] = useState<string | null>(null);
  const [inspectedKeyCode, setInspectedKeyCode] = useState<string | null>(null);
  const [inspectedKeyRedemptions, setInspectedKeyRedemptions] = useState<KeyRedemptionDoc[]>([]);
  const [loadingKeyRedemptions, setLoadingKeyRedemptions] = useState(false);

  // Payment / UPI Scanner Config Form
  const [upiId, setUpiId] = useState(paymentConfig?.upiId || DEFAULT_UPI_ID);
  const [payeeName, setPayeeName] = useState(paymentConfig?.payeeName || DEFAULT_PAYEE_NAME);
  const [qrImageUrl, setQrImageUrl] = useState(paymentConfig?.qrImageUrl ?? '');
  const [instructions, setInstructions] = useState(paymentConfig?.instructions ?? '');
  const [savingPayment, setSavingPayment] = useState(false);
  const [previewAmount, setPreviewAmount] = useState<number>(129);

  // Collection selector inside Database tab
  const [dbCollectionView, setDbCollectionView] = useState<
    'users' | 'keys' | 'requests' | 'admins' | 'payment'
  >('users');

  useEffect(() => {
    if (!paymentConfig) return;
    setUpiId(paymentConfig.upiId || DEFAULT_UPI_ID);
    setPayeeName(paymentConfig.payeeName || DEFAULT_PAYEE_NAME);
    setQrImageUrl(paymentConfig.qrImageUrl);
    setInstructions(paymentConfig.instructions);
  }, [paymentConfig]);

  const adminUidSet = useMemo(() => new Set(admins.map((a) => a.uid)), [admins]);

  const kpis = useMemo(() => {
    let activeCount = 0;
    let lockedCount = 0;
    for (const u of users) {
      const userIsOwnerOrAdmin = isOwnerEmail(u.email) || adminUidSet.has(u.uid);
      const eff = computeEffectiveSubscriptionState(u, nowMs);
      if (userIsOwnerOrAdmin || eff === 'ACTIVE') activeCount++;
      else lockedCount++;
    }
    const pendingReqCount = requests.filter((r) => r.status === 'pending').length;
    return {
      totalUsers: users.length,
      activeCount,
      lockedCount,
      pendingReqCount,
    };
  }, [users, requests, nowMs, adminUidSet]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const userIsOwnerOrAdmin = isOwnerEmail(u.email) || adminUidSet.has(u.uid);
      const eff = computeEffectiveSubscriptionState(u, nowMs);
      const isEffectiveActive = userIsOwnerOrAdmin || eff === 'ACTIVE';
      if (userFilter === 'active' && !isEffectiveActive) return false;
      if (userFilter === 'locked' && isEffectiveActive) return false;
      if (!q) return true;
      return (
        u.email.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.deviceId.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userFilter, nowMs, adminUidSet]);

  const handleCopyText = async (value: string, tag: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(tag);
      onShowToast(`COPIED ${value}`);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      onShowToast('COPY FAILED');
    }
  };

  const handleToggleInspectRounds = async (targetUid: string) => {
    if (inspectedUid === targetUid) {
      setInspectedUid(null);
      setInspectedRounds([]);
      return;
    }
    setInspectedUid(targetUid);
    setLoadingRounds(true);
    try {
      const rounds = await onLoadUserRounds(targetUid);
      setInspectedRounds(rounds);
    } catch {
      setInspectedRounds([]);
      onShowToast('FAILED TO LOAD USER ROUNDS');
    } finally {
      setLoadingRounds(false);
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPayment(true);
    try {
      await onSavePaymentConfig({
        upiId: upiId.trim() || DEFAULT_UPI_ID,
        payeeName: payeeName.trim() || DEFAULT_PAYEE_NAME,
        qrImageUrl,
        instructions,
      });
      onShowToast('UPI & SCANNER SETTINGS SAVED');
    } catch {
      onShowToast('FAILED TO SAVE PAYMENT SETTINGS');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleApplyCustomDuration = (rawVal: string, unit: 'mins' | 'hrs' | 'days') => {
    setKeyCustomDurationVal(rawVal);
    setKeyCustomDurationUnit(unit);
    const num = Math.max(1, Math.trunc(Number(rawVal) || 1));
    const mult = unit === 'days' ? 1440 : unit === 'hrs' ? 60 : 1;
    setKeyDurationMinutes(Math.min(432000, Math.max(1, num * mult)));
  };

  const handleCreateKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingKey(true);
    try {
      const created = await onCreateLicenseKey({
        customKeyCode: customKeyCode.trim() || undefined,
        label: keyLabel.trim(),
        durationMinutes: keyDurationMinutes,
        maxDevices: keyMaxDevices,
      });
      setLastCreatedKey(created);
      setCustomKeyCode('');
      setKeyLabel('');
      onShowToast(`KEY CREATED: ${created.keyCode}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'FAILED TO CREATE LICENSE KEY');
    } finally {
      setCreatingKey(false);
    }
  };

  const handleToggleInspectKeyRedemptions = async (keyCode: string) => {
    if (inspectedKeyCode === keyCode) {
      setInspectedKeyCode(null);
      setInspectedKeyRedemptions([]);
      return;
    }
    setInspectedKeyCode(keyCode);
    setLoadingKeyRedemptions(true);
    try {
      const list = await onLoadKeyRedemptions(keyCode);
      setInspectedKeyRedemptions(list);
    } catch {
      setInspectedKeyRedemptions([]);
      onShowToast('FAILED TO LOAD KEY REDEMPTIONS');
    } finally {
      setLoadingKeyRedemptions(false);
    }
  };

  return (
    <div className="space-y-3.5" id="tabAdmin" data-testid="admin-panel">
      {/* Admin Header Banner */}
      <section className="relative overflow-hidden rounded-[24px] border border-amber-400/45 bg-[radial-gradient(ellipse_at_50%_0%,rgba(245,158,11,0.22),transparent_60%),linear-gradient(155deg,#091b2c,#030b16)] p-4 shadow-[0_16px_42px_rgba(0,0,0,0.6)]">
        <div className="pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent via-amber-300 to-transparent opacity-80" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl border border-amber-300/60 bg-amber-400/20 flex items-center justify-center text-amber-200 shrink-0 shadow-[0_0_16px_rgba(245,158,11,0.3)]">
              <Crown className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-mono text-[9px] font-black tracking-[1.8px] text-amber-300 uppercase">
                {isOwner ? 'OWNER MASTER ACCESS · FULL CONTROL' : 'AERIX AI · ADMIN COMMAND CENTER'}
              </div>
              <div className="font-display text-sm sm:text-base font-black text-white">
                Users, Device IDs &amp; DB
              </div>
            </div>
          </div>
          <span
            className="shrink-0 px-2.5 py-1 rounded-xl border border-amber-300/50 bg-amber-400/15 font-mono text-[8.5px] font-black text-amber-200 truncate max-w-[165px]"
            title={adminEmail}
          >
            {isOwner ? `OWNER · ${adminEmail}` : adminEmail.split('@')[0]}
          </span>
        </div>

        {/* Live Admin KPIs */}
        <div className="grid grid-cols-4 gap-2 mt-3.5">
          <div className="rounded-xl border border-cyan-400/35 bg-[#04101d]/85 p-2 text-center">
            <div className="font-display text-lg font-black text-cyan-300 tabular-nums">
              {kpis.totalUsers}
            </div>
            <div className="font-mono text-[8px] font-bold text-slate-400 uppercase">Users</div>
          </div>
          <div className="rounded-xl border border-emerald-400/35 bg-[#04101d]/85 p-2 text-center">
            <div className="font-display text-lg font-black text-emerald-300 tabular-nums">
              {kpis.activeCount}
            </div>
            <div className="font-mono text-[8px] font-bold text-slate-400 uppercase">Active</div>
          </div>
          <div className="rounded-xl border border-rose-400/35 bg-[#04101d]/85 p-2 text-center">
            <div className="font-display text-lg font-black text-rose-300 tabular-nums">
              {kpis.lockedCount}
            </div>
            <div className="font-mono text-[8px] font-bold text-slate-400 uppercase">Locked</div>
          </div>
          <div className="rounded-xl border border-amber-400/35 bg-[#04101d]/85 p-2 text-center">
            <div className="font-display text-lg font-black text-amber-300 tabular-nums">
              {kpis.pendingReqCount}
            </div>
            <div className="font-mono text-[8px] font-bold text-slate-400 uppercase">Requests</div>
          </div>
        </div>
      </section>

      {/* Sub-Navigation */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#04101d] border border-sky-300/25">
        <button
          type="button"
          onClick={() => setSubTab('users')}
          className={`min-h-[40px] px-1 rounded-xl font-mono text-[9px] font-black tracking-wide uppercase flex items-center justify-center gap-1 cursor-pointer transition-all ${
            subTab === 'users'
              ? 'bg-cyan-500/20 border border-cyan-300/55 text-cyan-100'
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          <Users className="w-3.5 h-3.5 shrink-0" />
          <span>USERS ({users.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('keys')}
          className={`min-h-[40px] px-1 rounded-xl font-mono text-[9px] font-black tracking-wide uppercase flex items-center justify-center gap-1 cursor-pointer transition-all ${
            subTab === 'keys'
              ? 'bg-fuchsia-500/20 border border-fuchsia-300/55 text-fuchsia-100'
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5 shrink-0" />
          <span>KEYS ({licenseKeys.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('requests')}
          className={`min-h-[40px] px-1 rounded-xl font-mono text-[9px] font-black tracking-wide uppercase flex items-center justify-center gap-1 cursor-pointer transition-all ${
            subTab === 'requests'
              ? 'bg-amber-500/20 border border-amber-300/55 text-amber-100'
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>REQS ({kpis.pendingReqCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('database')}
          className={`min-h-[40px] px-1 rounded-xl font-mono text-[9px] font-black tracking-wide uppercase flex items-center justify-center gap-1 cursor-pointer transition-all ${
            subTab === 'database'
              ? 'bg-emerald-500/20 border border-emerald-300/55 text-emerald-100'
              : 'text-slate-400 hover:text-white border border-transparent'
          }`}
        >
          <Database className="w-3.5 h-3.5 shrink-0" />
          <span>DB &amp; UPI</span>
        </button>
      </div>

      {/* TAB 1: USERS & SUBSCRIPTION CONTROL */}
      {subTab === 'users' && (
        <div className="space-y-3">
          {/* Search + Status Filter */}
          <div className="rounded-2xl border border-sky-300/25 bg-[#04101d]/90 p-3 space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-cyan-400/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="admin-user-search" className="sr-only">
                Search Gmail or AERIX Device ID
              </label>
              <input
                id="admin-user-search"
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search Gmail, Name, or AERIX-XXXX-XXXX Device ID..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-cyan-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {(['all', 'active', 'locked'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setUserFilter(f)}
                  className={`min-h-[34px] rounded-xl font-mono text-[9.5px] font-black uppercase border cursor-pointer transition-all ${
                    userFilter === f
                      ? 'bg-cyan-500/20 border-cyan-300/55 text-cyan-100'
                      : 'bg-[#030b16] border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {f === 'all'
                    ? `All (${users.length})`
                    : f === 'active'
                      ? `Active (${kpis.activeCount})`
                      : `Locked (${kpis.lockedCount})`}
                </button>
              ))}
            </div>
          </div>

          {/* Users List */}
          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#04101d]/80 p-6 text-center font-mono text-xs text-slate-400">
              No matching user accounts found in database.
            </div>
          ) : (
            filteredUsers.map((u) => {
              const effState = computeEffectiveSubscriptionState(u, nowMs);
              const userIsOwner = isOwnerEmail(u.email);
              const userIsCoAdmin = !userIsOwner && adminUidSet.has(u.uid);
              const displayBadge = userIsOwner ? 'OWNER' : userIsCoAdmin ? 'ADMIN' : effState;
              const isBusy = busyUid === u.uid;
              const isExpanded = inspectedUid === u.uid;
              const customHrs = customHoursMap[u.uid] ?? '12';

              return (
                <article
                  key={u.uid}
                  className={`rounded-2xl border p-3.5 space-y-3 shadow-[0_10px_28px_rgba(0,0,0,0.45)] ${
                    userIsOwner
                      ? 'border-amber-400/55 bg-gradient-to-br from-[#1b1606] via-[#071826] to-[#030b16]'
                      : effState === 'ACTIVE'
                        ? 'border-emerald-400/40 bg-gradient-to-br from-[#061c28] to-[#030b16]'
                        : u.isSuspended
                          ? 'border-rose-500/50 bg-gradient-to-br from-[#1f0a13] to-[#030b16]'
                          : 'border-sky-300/25 bg-[#04101d]/95'
                  }`}
                >
                  {/* Top Row: Gmail + Status */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-sm font-black text-white truncate">
                          {u.displayName}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/10 font-mono text-[8px] font-bold text-cyan-200 uppercase">
                          {u.authProvider}
                        </span>
                      </div>
                      <div className="font-mono text-[10.5px] text-cyan-200 truncate select-all">
                        {u.email}
                      </div>
                      <div className="font-mono text-[9px] text-slate-400 mt-0.5">
                        Last Login: {formatTimestamp(u.lastLoginAtMs)}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-xl border font-mono text-[9px] font-black uppercase ${
                        userIsOwner || userIsCoAdmin
                          ? 'border-amber-300/60 bg-amber-400/20 text-amber-200'
                          : effState === 'ACTIVE'
                            ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-200'
                            : effState === 'SUSPENDED'
                              ? 'border-rose-400/60 bg-rose-500/25 text-rose-200'
                              : 'border-amber-400/45 bg-amber-500/15 text-amber-200'
                      }`}
                    >
                      {displayBadge}
                    </span>
                  </div>

                  {/* User ID (UID) + Permanent Device ID + Countdown Row */}
                  <div className="space-y-2">
                    <div className="rounded-xl border border-indigo-400/25 bg-[#030b16] px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-[8px] text-slate-400 uppercase">
                          USER ID (UID)
                        </div>
                        <div className="font-mono text-[11px] font-bold tracking-wide text-indigo-100 select-all truncate">
                          {u.uid}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Copy User ID for ${u.email}`}
                        onClick={() => void handleCopyText(u.uid, `uid_${u.uid}`)}
                        className="shrink-0 h-8 px-2.5 rounded-lg bg-indigo-500/15 border border-indigo-400/30 inline-flex items-center gap-1 font-mono text-[9px] font-black text-indigo-200 uppercase cursor-pointer"
                      >
                        {copiedId === `uid_${u.uid}` ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === `uid_${u.uid}` ? 'COPIED' : 'COPY UID'}</span>
                      </button>
                    </div>

                    <div className="rounded-xl border border-cyan-400/25 bg-[#030b16] px-3 py-2 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-[8px] text-slate-400 uppercase">
                          PERMANENT DEVICE ID
                        </div>
                        <div className="font-mono text-xs font-black tracking-wider text-cyan-100 select-all">
                          {u.deviceId}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label={`Copy Device ID for ${u.email}`}
                        onClick={() => void handleCopyText(u.deviceId, u.uid)}
                        className="shrink-0 h-8 px-2.5 rounded-lg bg-cyan-500/15 border border-cyan-400/30 inline-flex items-center gap-1 font-mono text-[9px] font-black text-cyan-200 uppercase cursor-pointer"
                      >
                        {copiedId === u.uid ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === u.uid ? 'COPIED' : 'COPY'}</span>
                      </button>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#030b16] px-3 py-2 flex items-center justify-between gap-2">
                      <span className="font-mono text-[8.5px] text-slate-400 uppercase">
                        SUBSCRIPTION ACCESS
                      </span>
                      <span className="font-mono text-[11px] font-black text-white tabular-nums">
                        {userIsOwner
                          ? 'OWNER · FULL ACCESS'
                          : userIsCoAdmin
                            ? 'ADMIN · FULL ACCESS'
                            : effState === 'ACTIVE'
                              ? formatRemainingDuration(u.subscriptionExpiresAtMs, nowMs)
                              : u.subscriptionPlan === '1h_129'
                                ? '1H Plan · Inactive'
                                : u.subscriptionPlan === '1d_259'
                                  ? '1D Plan · Inactive'
                                  : 'No Active Plan'}
                      </span>
                    </div>
                  </div>

                  {/* Primary Admin Grant / Lock Controls */}
                  {!userIsOwner && (
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyUid(u.uid);
                          try {
                            await onActivateSubscription({
                              targetUid: u.uid,
                              planId: '1h_129',
                              durationMs: SUBSCRIPTION_PLANS['1h_129'].durationMs,
                            });
                            onShowToast(`ACTIVATED 1H PASS FOR ${u.deviceId}`);
                          } catch (err) {
                            onShowToast(
                              err instanceof Error ? err.message : 'FAILED TO ACTIVATE 1H PASS',
                            );
                          } finally {
                            setBusyUid(null);
                          }
                        }}
                        className="min-h-[38px] px-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-300/50 text-cyan-100 font-mono text-[9.5px] font-black uppercase cursor-pointer disabled:opacity-50"
                      >
                        1H · ₹129
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyUid(u.uid);
                          try {
                            await onActivateSubscription({
                              targetUid: u.uid,
                              planId: '1d_259',
                              durationMs: SUBSCRIPTION_PLANS['1d_259'].durationMs,
                            });
                            onShowToast(`ACTIVATED 1D PASS FOR ${u.deviceId}`);
                          } catch (err) {
                            onShowToast(
                              err instanceof Error ? err.message : 'FAILED TO ACTIVATE 1D PASS',
                            );
                          } finally {
                            setBusyUid(null);
                          }
                        }}
                        className="min-h-[38px] px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-300/50 text-emerald-100 font-mono text-[9.5px] font-black uppercase cursor-pointer disabled:opacity-50"
                      >
                        1D · ₹259
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyUid(u.uid);
                          try {
                            await onRevokeSubscription(u.uid);
                            onShowToast(`LOCKED PREDICTOR FOR ${u.deviceId}`);
                          } catch (err) {
                            onShowToast(
                              err instanceof Error ? err.message : 'FAILED TO LOCK PREDICTOR',
                            );
                          } finally {
                            setBusyUid(null);
                          }
                        }}
                        className="min-h-[38px] px-2 rounded-xl bg-rose-500/18 hover:bg-rose-500/30 border border-rose-400/45 text-rose-100 font-mono text-[9.5px] font-black uppercase flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Lock className="w-3 h-3" />
                        <span>LOCK</span>
                      </button>
                    </div>
                  )}

                  {/* Custom Hours + Suspend + Co-Admin + Inspect Rounds DB */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                    {!userIsOwner && (
                      <>
                        <div className="flex items-center gap-1 flex-1 min-w-[140px]">
                          <input
                            type="number"
                            min={1}
                            max={720}
                            aria-label={`Custom hours for ${u.email}`}
                            value={customHrs}
                            onChange={(e) =>
                              setCustomHoursMap((prev) => ({ ...prev, [u.uid]: e.target.value }))
                            }
                            className="w-16 min-h-[34px] px-2 rounded-lg bg-[#030b16] border border-sky-400/30 font-mono text-[10px] text-cyan-100 text-center"
                          />
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              const hrs = Math.max(1, Math.min(720, Number(customHrs) || 1));
                              setBusyUid(u.uid);
                              try {
                                await onActivateSubscription({
                                  targetUid: u.uid,
                                  planId: 'custom',
                                  durationMs: hrs * 3600_000,
                                });
                                onShowToast(`GRANTED ${hrs}H CUSTOM ACCESS`);
                              } catch (err) {
                                onShowToast(
                                  err instanceof Error ? err.message : 'CUSTOM GRANT FAILED',
                                );
                              } finally {
                                setBusyUid(null);
                              }
                            }}
                            className="min-h-[34px] px-2.5 rounded-lg bg-amber-500/20 border border-amber-300/45 text-amber-100 font-mono text-[9px] font-black uppercase cursor-pointer"
                          >
                            +HRS GRANT
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={async () => {
                            setBusyUid(u.uid);
                            try {
                              await onToggleSuspend(u.uid, !u.isSuspended);
                              onShowToast(u.isSuspended ? 'USER UNBLOCKED' : 'USER SUSPENDED');
                            } catch (err) {
                              onShowToast(
                                err instanceof Error ? err.message : 'SUSPEND ACTION FAILED',
                              );
                            } finally {
                              setBusyUid(null);
                            }
                          }}
                          className={`min-h-[34px] px-2.5 rounded-lg border font-mono text-[9px] font-black uppercase inline-flex items-center gap-1 cursor-pointer ${
                            u.isSuspended
                              ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                          }`}
                        >
                          {u.isSuspended ? <Unlock className="w-3 h-3" /> : <Ban className="w-3 h-3" />}
                          <span>{u.isSuspended ? 'UNBLOCK' : 'SUSPEND'}</span>
                        </button>

                        {isOwner && onToggleAdminRole && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={async () => {
                              setBusyUid(u.uid);
                              try {
                                await onToggleAdminRole({
                                  targetUid: u.uid,
                                  targetEmail: u.email,
                                  makeAdmin: !userIsCoAdmin,
                                });
                                onShowToast(
                                  userIsCoAdmin
                                    ? `REMOVED ADMIN FROM ${u.email}`
                                    : `PROMOTED ${u.email} TO ADMIN`,
                                );
                              } catch (err) {
                                onShowToast(
                                  err instanceof Error ? err.message : 'ADMIN ROLE UPDATE FAILED',
                                );
                              } finally {
                                setBusyUid(null);
                              }
                            }}
                            className={`min-h-[34px] px-2.5 rounded-lg border font-mono text-[9px] font-black uppercase inline-flex items-center gap-1 cursor-pointer ${
                              userIsCoAdmin
                                ? 'bg-amber-500/25 border-amber-300/60 text-amber-100'
                                : 'bg-white/5 border-white/15 text-slate-300 hover:text-amber-200'
                            }`}
                          >
                            <Crown className="w-3 h-3" />
                            <span>{userIsCoAdmin ? 'REMOVE ADMIN' : 'MAKE ADMIN'}</span>
                          </button>
                        )}
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleToggleInspectRounds(u.uid)}
                      className="min-h-[34px] px-2.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-cyan-200 font-mono text-[9px] font-black uppercase cursor-pointer"
                    >
                      {isExpanded ? 'HIDE DB' : 'VIEW ROUNDS'}
                    </button>
                  </div>

                  {/* Expanded User Rounds Database */}
                  {isExpanded && (
                    <div className="rounded-xl border border-cyan-400/25 bg-[#030b16] p-2.5 space-y-1.5">
                      <div className="font-mono text-[9px] font-black text-cyan-300 uppercase">
                        FIRESTORE ROUNDS LEDGER ({inspectedRounds.length})
                      </div>
                      {loadingRounds ? (
                        <div className="font-mono text-[10px] text-slate-400 py-2">
                          Loading user database records…
                        </div>
                      ) : inspectedRounds.length === 0 ? (
                        <div className="font-mono text-[10px] text-slate-400 py-1">
                          No settled rounds stored for this user yet.
                        </div>
                      ) : (
                        <div className="max-h-48 overflow-y-auto space-y-1 pr-1">
                          {inspectedRounds.slice(0, 25).map((r) => {
                            const isSkippedRound = r.outcome === 'skipped' || Boolean(r.skipped);
                            return (
                              <div
                                key={r.issueNumber}
                                className="flex items-center justify-between text-[9.5px] font-mono px-2 py-1 rounded bg-white/5"
                              >
                                <span className="text-slate-200">
                                  {isSkippedRound
                                    ? `#${r.period3} · SKIPPED (NO BET) → ${r.actualNum} ${r.actualFamily}`
                                    : `#${r.period3} · ${r.prediction} (${r.predNum},${r.predNum2}) → ${r.actualNum} ${r.actualFamily}`}
                                </span>
                                <span
                                  className={
                                    isSkippedRound
                                      ? 'text-violet-300 font-black'
                                      : r.outcome === 'jackpot'
                                        ? 'text-amber-300 font-black'
                                        : r.outcome === 'win'
                                          ? 'text-emerald-300 font-black'
                                          : 'text-rose-300 font-black'
                                  }
                                >
                                  {isSkippedRound ? 'SKIPPED' : r.outcome.toUpperCase()}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: ADMIN LICENSE KEYS GENERATOR & MANAGER */}
      {subTab === 'keys' && (
        <div className="space-y-3" data-testid="admin-keys-tab">
          <section className="rounded-2xl border border-fuchsia-400/35 bg-[#04101d]/95 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] font-black tracking-wider text-fuchsia-200 uppercase">
                <KeyRound className="w-4 h-4 text-fuchsia-300" />
                <span>CREATE MULTI-DEVICE ACCESS KEY</span>
              </div>
              <span className="font-mono text-[8.5px] text-slate-400 uppercase">
                INSTANT BYPASS · NO PAYMENT
              </span>
            </div>

            <form onSubmit={handleCreateKeySubmit} className="space-y-3">
              {/* Device Limit Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-slate-300 uppercase">
                    HOW MANY DEVICES CAN USE THIS KEY?
                  </span>
                  <span className="font-mono text-[10px] font-black text-cyan-200">
                    {keyMaxDevices} {keyMaxDevices === 1 ? 'DEVICE' : 'DEVICES'}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {[1, 2, 5, 10, 25].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setKeyMaxDevices(d)}
                      className={`min-h-[34px] rounded-lg border font-mono text-[9.5px] font-black cursor-pointer ${
                        keyMaxDevices === d
                          ? 'border-cyan-300/65 bg-cyan-500/25 text-cyan-100'
                          : 'border-white/10 bg-[#030b16] text-slate-300 hover:border-cyan-400/35'
                      }`}
                    >
                      {d}D
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={500}
                    aria-label="Custom max devices"
                    value={keyMaxDevices}
                    onChange={(e) =>
                      setKeyMaxDevices(Math.max(1, Math.min(500, Math.trunc(Number(e.target.value) || 1))))
                    }
                    className="min-h-[34px] px-1.5 rounded-lg bg-[#030b16] border border-sky-400/30 font-mono text-[10px] text-cyan-100 text-center"
                  />
                </div>
              </div>

              {/* Duration Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-slate-300 uppercase">
                    ACCESS DURATION PER DEVICE
                  </span>
                  <span className="font-mono text-[10px] font-black text-amber-200">
                    {formatDurationMinutes(keyDurationMinutes)}
                  </span>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {(
                    [
                      { label: '30m', mins: 30 },
                      { label: '1h', mins: 60 },
                      { label: '6h', mins: 360 },
                      { label: '12h', mins: 720 },
                      { label: '1d', mins: 1440 },
                      { label: '7d', mins: 10080 },
                      { label: '30d', mins: 43200 },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setKeyDurationMinutes(preset.mins)}
                      className={`min-h-[34px] rounded-lg border font-mono text-[9.5px] font-black uppercase cursor-pointer ${
                        keyDurationMinutes === preset.mins
                          ? 'border-amber-300/65 bg-amber-500/25 text-amber-100'
                          : 'border-white/10 bg-[#030b16] text-slate-300 hover:border-amber-400/35'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 pt-0.5">
                  <label htmlFor="admin-key-custom-dur" className="font-mono text-[8.5px] text-slate-400 uppercase shrink-0">
                    CUSTOM:
                  </label>
                  <input
                    id="admin-key-custom-dur"
                    type="number"
                    min={1}
                    max={999}
                    value={keyCustomDurationVal}
                    onChange={(e) => handleApplyCustomDuration(e.target.value, keyCustomDurationUnit)}
                    className="w-20 min-h-[34px] px-2 rounded-lg bg-[#030b16] border border-sky-400/30 font-mono text-[10px] text-cyan-100 text-center"
                  />
                  <select
                    aria-label="Custom duration unit"
                    value={keyCustomDurationUnit}
                    onChange={(e) =>
                      handleApplyCustomDuration(
                        keyCustomDurationVal,
                        e.target.value as 'mins' | 'hrs' | 'days',
                      )
                    }
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#030b16] border border-sky-400/30 font-mono text-[10px] text-cyan-100"
                  >
                    <option value="mins">Minutes</option>
                    <option value="hrs">Hours</option>
                    <option value="days">Days</option>
                  </select>
                </div>
              </div>

              {/* Optional Key Label & Custom Code */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label htmlFor="admin-key-label" className="sr-only">
                    Key Note or Label
                  </label>
                  <input
                    id="admin-key-label"
                    type="text"
                    maxLength={80}
                    value={keyLabel}
                    onChange={(e) => setKeyLabel(e.target.value)}
                    placeholder="Note / Batch Label (optional)"
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-fuchsia-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500"
                  />
                </div>
                <div>
                  <label htmlFor="admin-key-custom-code" className="sr-only">
                    Custom Key Code
                  </label>
                  <input
                    id="admin-key-custom-code"
                    type="text"
                    maxLength={40}
                    value={customKeyCode}
                    onChange={(e) => setCustomKeyCode(e.target.value.toUpperCase())}
                    placeholder="Custom Code (auto if blank)"
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-fuchsia-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500 uppercase"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingKey}
                className="w-full min-h-[44px] px-4 rounded-xl border border-fuchsia-300/60 bg-fuchsia-500/25 hover:bg-fuchsia-500/35 text-fuchsia-50 font-mono text-[10px] font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {creatingKey
                    ? 'SAVING KEY TO FIRESTORE...'
                    : `GENERATE KEY (${keyMaxDevices}D · ${formatDurationMinutes(keyDurationMinutes)})`}
                </span>
              </button>
            </form>

            {lastCreatedKey && (
              <div className="rounded-xl border border-emerald-400/45 bg-emerald-500/12 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono text-[8.5px] font-bold text-emerald-300 uppercase">
                    NEW KEY STORED IN DATABASE
                  </div>
                  <div className="font-mono text-sm font-black text-white select-all truncate">
                    {lastCreatedKey.keyCode}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopyText(lastCreatedKey.keyCode, `new_${lastCreatedKey.keyCode}`)}
                  className="shrink-0 min-h-[34px] px-3 rounded-lg bg-emerald-500/25 border border-emerald-300/50 font-mono text-[9px] font-black text-emerald-100 uppercase cursor-pointer"
                >
                  COPY KEY
                </button>
              </div>
            )}
          </section>

          {/* Existing License Keys List */}
          <div className="space-y-2.5">
            {licenseKeys.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-[#04101d]/85 p-6 text-center font-mono text-xs text-slate-400">
                No license keys generated yet. Create one above so users can activate without payment.
              </div>
            ) : (
              licenseKeys.map((k) => {
                const isExhausted = k.usedCount >= k.maxDevices;
                const isExpanded = inspectedKeyCode === k.keyCode;
                const isBusy = busyKeyCode === k.keyCode;

                return (
                  <article
                    key={k.keyCode}
                    className={`rounded-2xl border p-3.5 space-y-2.5 ${
                      k.isRevoked
                        ? 'border-rose-500/45 bg-[#180710]/90'
                        : isExhausted
                          ? 'border-amber-400/40 bg-[#04101d]/95'
                          : 'border-fuchsia-400/35 bg-[#04101d]/95'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-mono text-sm font-black text-white tracking-wider select-all truncate">
                          {k.keyCode}
                        </div>
                        <div className="font-mono text-[9.5px] text-cyan-200 mt-0.5">
                          {formatDurationMinutes(k.durationMinutes)} · Used{' '}
                          <strong className="text-white">
                            {k.usedCount}/{k.maxDevices}
                          </strong>{' '}
                          devices
                        </div>
                        {k.label && (
                          <div className="font-mono text-[9px] text-slate-300 truncate mt-0.5">
                            Note: {k.label}
                          </div>
                        )}
                        <div className="font-mono text-[8.5px] text-slate-400 mt-0.5">
                          Created: {formatTimestamp(k.createdAtMs)}
                        </div>
                      </div>

                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-xl border font-mono text-[8.5px] font-black uppercase ${
                          k.isRevoked
                            ? 'border-rose-400/55 bg-rose-500/20 text-rose-200'
                            : isExhausted
                              ? 'border-amber-400/55 bg-amber-500/20 text-amber-200'
                              : 'border-emerald-400/55 bg-emerald-500/20 text-emerald-200'
                        }`}
                      >
                        {k.isRevoked ? 'REVOKED' : isExhausted ? 'FULL' : 'ACTIVE'}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 pt-1 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => void handleCopyText(k.keyCode, `key_${k.keyCode}`)}
                        className="min-h-[34px] px-2 rounded-lg bg-cyan-500/15 border border-cyan-400/35 text-cyan-100 font-mono text-[9px] font-black uppercase inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        {copiedId === `key_${k.keyCode}` ? (
                          <Check className="w-3 h-3" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedId === `key_${k.keyCode}` ? 'COPIED' : 'COPY'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleInspectKeyRedemptions(k.keyCode)}
                        className="min-h-[34px] px-2 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-100 font-mono text-[9px] font-black uppercase inline-flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>DEVICES</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyKeyCode(k.keyCode);
                          try {
                            await onToggleKeyRevoked(k.keyCode, !k.isRevoked);
                            onShowToast(
                              k.isRevoked ? `RESTORED KEY ${k.keyCode}` : `REVOKED KEY ${k.keyCode}`,
                            );
                          } catch (err) {
                            onShowToast(err instanceof Error ? err.message : 'KEY UPDATE FAILED');
                          } finally {
                            setBusyKeyCode(null);
                          }
                        }}
                        className={`min-h-[34px] px-2 rounded-lg border font-mono text-[9px] font-black uppercase inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50 ${
                          k.isRevoked
                            ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-100'
                            : 'bg-amber-500/18 border-amber-400/45 text-amber-100'
                        }`}
                      >
                        <span>{k.isRevoked ? 'RESTORE' : 'REVOKE'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        aria-label={`Delete key ${k.keyCode}`}
                        onClick={async () => {
                          setBusyKeyCode(k.keyCode);
                          try {
                            await onDeleteLicenseKey(k.keyCode);
                            onShowToast(`DELETED KEY ${k.keyCode}`);
                          } catch (err) {
                            onShowToast(err instanceof Error ? err.message : 'DELETE FAILED');
                          } finally {
                            setBusyKeyCode(null);
                          }
                        }}
                        className="min-h-[34px] px-2 rounded-lg bg-rose-500/15 border border-rose-400/40 text-rose-200 font-mono text-[9px] font-black uppercase inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>DEL</span>
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="rounded-xl border border-cyan-400/25 bg-[#030b16] p-2.5 space-y-1.5">
                        <div className="font-mono text-[9px] font-black text-cyan-300 uppercase">
                          REDEEMED DEVICES ({inspectedKeyRedemptions.length})
                        </div>
                        {loadingKeyRedemptions ? (
                          <div className="font-mono text-[10px] text-slate-400 py-1">
                            Loading device redemptions…
                          </div>
                        ) : inspectedKeyRedemptions.length === 0 ? (
                          <div className="font-mono text-[10px] text-slate-400 py-1">
                            No devices have redeemed this key yet.
                          </div>
                        ) : (
                          <div className="max-h-40 overflow-y-auto space-y-1">
                            {inspectedKeyRedemptions.map((red) => (
                              <div
                                key={red.deviceId}
                                className="flex items-center justify-between text-[9.5px] font-mono px-2 py-1 rounded bg-white/5 gap-2"
                              >
                                <span className="text-cyan-100 truncate">
                                  {red.deviceId} · {red.email}
                                </span>
                                <span className="text-slate-400 shrink-0">
                                  Exp {formatTimestamp(red.expiresAtMs)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: SUBSCRIPTION ACTIVATION REQUESTS */}
      {subTab === 'requests' && (
        <div className="space-y-2.5">
          {requests.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#04101d]/85 p-6 text-center font-mono text-xs text-slate-400">
              No subscription requests submitted yet.
            </div>
          ) : (
            requests.map((req) => {
              const isBusy = busyReqId === req.requestId;
              return (
                <article
                  key={req.requestId}
                  className="rounded-2xl border border-sky-300/25 bg-[#04101d]/95 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-display text-sm font-black text-white truncate">
                        {req.planId === '1d_259'
                          ? '1 Day Quantum Pass · ₹259'
                          : '1 Hour Quantum Pass · ₹129'}
                      </div>
                      <div className="font-mono text-[10px] text-cyan-200 truncate">
                        {req.email} ({req.displayName})
                      </div>
                      <div className="font-mono text-[9.5px] text-slate-300 mt-0.5">
                        Device ID: <strong className="text-cyan-100">{req.deviceId}</strong>
                      </div>
                      {req.paymentRef && (
                        <div className="font-mono text-[9.5px] text-amber-200 mt-0.5">
                          Payment Ref / UTR: {req.paymentRef}
                        </div>
                      )}
                      <div className="font-mono text-[8.5px] text-slate-400 mt-0.5">
                        Requested: {formatTimestamp(req.createdAtMs)}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-xl border font-mono text-[9px] font-black uppercase ${
                        req.status === 'approved'
                          ? 'border-emerald-400/55 bg-emerald-500/20 text-emerald-200'
                          : req.status === 'rejected'
                            ? 'border-rose-400/55 bg-rose-500/20 text-rose-200'
                            : 'border-amber-400/55 bg-amber-500/20 text-amber-200'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>

                  {req.status === 'pending' && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyReqId(req.requestId);
                          try {
                            await onReviewRequest({
                              requestId: req.requestId,
                              targetUid: req.uid,
                              planId: req.planId,
                              decision: 'approved',
                              adminNote: 'Activated via Admin Panel',
                            });
                            onShowToast(`APPROVED & ACTIVATED ${req.deviceId}`);
                          } catch (err) {
                            onShowToast(
                              err instanceof Error ? err.message : 'APPROVAL FAILED',
                            );
                          } finally {
                            setBusyReqId(null);
                          }
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-emerald-500/25 hover:bg-emerald-500/35 border border-emerald-400/55 text-emerald-100 font-mono text-[10px] font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>APPROVE &amp; ACTIVATE</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setBusyReqId(req.requestId);
                          try {
                            await onReviewRequest({
                              requestId: req.requestId,
                              targetUid: req.uid,
                              planId: req.planId,
                              decision: 'rejected',
                              adminNote: 'Rejected by Admin',
                            });
                            onShowToast('REQUEST REJECTED');
                          } catch (err) {
                            onShowToast(
                              err instanceof Error ? err.message : 'REJECTION FAILED',
                            );
                          } finally {
                            setBusyReqId(null);
                          }
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-100 font-mono text-[10px] font-black uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>REJECT</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: FULL DATABASE EXPLORER & UPI / QR SCANNER SETTINGS */}
      {subTab === 'database' && (
        <div className="space-y-3">
          {/* UPI ID & QR Scanner Payment Config */}
          <section className="rounded-2xl border border-cyan-400/35 bg-[#04101d]/95 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] font-black tracking-wider text-cyan-200 uppercase">
                <QrCode className="w-4 h-4 text-cyan-300" />
                <span>UPI PAYMENT &amp; DYNAMIC QR CONFIG</span>
              </div>
              <span className="font-mono text-[8.5px] text-slate-400 uppercase">
                appConfig/payment
              </span>
            </div>

            <p className="font-mono text-[9.5px] text-slate-300 leading-snug">
              Exact-amount QR codes (₹129 for 1 Hour &amp; ₹259 for 1 Day) generate automatically using your UPI ID and Bank / Payee Name below.
            </p>

            {/* Live QR Generator Preview Component */}
            <div className="rounded-2xl border border-cyan-400/40 bg-[#030b16] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] font-black tracking-wider text-cyan-300 uppercase">
                  LIVE DYNAMIC QR PREVIEW
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPreviewAmount(129)}
                    className={`min-h-[30px] px-2.5 rounded-lg border font-mono text-[9px] font-black cursor-pointer ${
                      previewAmount === 129
                        ? 'bg-cyan-500/30 border-cyan-300 text-cyan-100 shadow-[0_0_10px_rgba(56,217,255,0.25)]'
                        : 'bg-black/40 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    ₹129 (1H)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewAmount(259)}
                    className={`min-h-[30px] px-2.5 rounded-lg border font-mono text-[9px] font-black cursor-pointer ${
                      previewAmount === 259
                        ? 'bg-cyan-500/30 border-cyan-300 text-cyan-100 shadow-[0_0_10px_rgba(56,217,255,0.25)]'
                        : 'bg-black/40 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    ₹259 (1D)
                  </button>
                </div>
              </div>
              <div className="py-1 flex justify-center">
                <DynamicUpiQr
                  upiUri={buildUpiPaymentUri({
                    upiId: upiId.trim() || DEFAULT_UPI_ID,
                    payeeName: payeeName.trim() || DEFAULT_PAYEE_NAME,
                    amountInr: previewAmount,
                    transactionNote: `AERIX Pass ₹${previewAmount}`,
                  })}
                  upiId={upiId.trim() || DEFAULT_UPI_ID}
                  payeeName={payeeName.trim() || DEFAULT_PAYEE_NAME}
                  amountInr={previewAmount}
                  customQrImageUrl={qrImageUrl}
                />
              </div>
            </div>

            <form onSubmit={handleSavePayment} className="space-y-2">
              <div>
                <label htmlFor="admin-upi-id" className="block font-mono text-[8.5px] font-bold text-cyan-200/80 uppercase mb-1">
                  UPI ID (Default: {DEFAULT_UPI_ID})
                </label>
                <input
                  id="admin-upi-id"
                  type="text"
                  maxLength={120}
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder={`UPI ID (e.g. ${DEFAULT_UPI_ID})`}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-cyan-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500"
                />
              </div>
              <div>
                <label htmlFor="admin-payee-name" className="block font-mono text-[8.5px] font-bold text-cyan-200/80 uppercase mb-1">
                  Bank / Payee Name (Displayed on QR Scanner)
                </label>
                <input
                  id="admin-payee-name"
                  type="text"
                  maxLength={80}
                  value={payeeName}
                  onChange={(e) => setPayeeName(e.target.value)}
                  placeholder="Enter Your Exact Bank / Account Holder Name"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-cyan-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500"
                />
              </div>
              <div>
                <label htmlFor="admin-qr-url" className="block font-mono text-[8.5px] font-bold text-slate-400 uppercase mb-1">
                  Optional Static QR Image URL (Leave blank for auto ₹129/₹259 QR)
                </label>
                <input
                  id="admin-qr-url"
                  type="url"
                  maxLength={500}
                  value={qrImageUrl}
                  onChange={(e) => setQrImageUrl(e.target.value)}
                  placeholder="Optional custom QR image URL (https://...)"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-cyan-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500"
                />
              </div>
              <div>
                <label htmlFor="admin-pay-instructions" className="block font-mono text-[8.5px] font-bold text-slate-400 uppercase mb-1">
                  Payment Instructions
                </label>
                <input
                  id="admin-pay-instructions"
                  type="text"
                  maxLength={300}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Payment instructions (e.g. Scan ₹129/₹259 QR and submit UTR)"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#030b16] border border-sky-400/30 focus:border-cyan-300 focus:outline-none text-xs font-mono text-cyan-50 placeholder:text-slate-500"
                />
              </div>
              <button
                type="submit"
                disabled={savingPayment}
                className="w-full min-h-[42px] px-4 rounded-xl border border-cyan-300/50 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-100 font-mono text-[10px] font-black uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                {savingPayment ? 'SAVING PAYMENT CONFIG...' : 'SAVE UPI & BANK NAME'}
              </button>
            </form>
          </section>

          {/* Complete Firestore Database Explorer */}
          <section className="rounded-2xl border border-sky-300/25 bg-[#04101d]/95 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] font-black tracking-wider text-emerald-200 uppercase">
                <Database className="w-4 h-4 text-emerald-300" />
                <span>ALL FIRESTORE DATABASE COLLECTIONS</span>
              </div>
              <span className="font-mono text-[8.5px] text-slate-400">LIVE SYNC</span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-5 gap-1">
              {(
                [
                  { id: 'users', label: `users (${users.length})` },
                  { id: 'keys', label: `keys (${licenseKeys.length})` },
                  { id: 'requests', label: `reqs (${requests.length})` },
                  { id: 'admins', label: `admins (${admins.length + 1})` },
                  { id: 'payment', label: 'payment' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setDbCollectionView(c.id)}
                  className={`min-h-[32px] px-1.5 rounded-lg font-mono text-[8.5px] font-black uppercase border cursor-pointer ${
                    dbCollectionView === c.id
                      ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-100'
                      : 'bg-[#030b16] border-white/10 text-slate-400'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-[#030b16] p-3 max-h-80 overflow-auto">
              <pre className="font-mono text-[9.5px] text-cyan-100/90 leading-relaxed whitespace-pre-wrap break-all">
                {dbCollectionView === 'users' &&
                  JSON.stringify(
                    users.map((u) => ({
                      uid: u.uid,
                      email: u.email,
                      displayName: u.displayName,
                      deviceId: u.deviceId,
                      authProvider: u.authProvider,
                      subscriptionPlan: u.subscriptionPlan,
                      subscriptionStatus: computeEffectiveSubscriptionState(u, nowMs),
                      expiresAt: formatTimestamp(u.subscriptionExpiresAtMs),
                      activatedBy: u.activatedBy,
                      isSuspended: u.isSuspended,
                      lastLoginAt: formatTimestamp(u.lastLoginAtMs),
                    })),
                    null,
                    2,
                  )}
                {dbCollectionView === 'keys' && JSON.stringify(licenseKeys, null, 2)}
                {dbCollectionView === 'requests' && JSON.stringify(requests, null, 2)}
                {dbCollectionView === 'admins' &&
                  JSON.stringify(
                    [
                      {
                        role: 'bootstrapped_owner',
                        email: ADMIN_BOOTSTRAP_EMAIL,
                      },
                      ...admins,
                    ],
                    null,
                    2,
                  )}
                {dbCollectionView === 'payment' &&
                  JSON.stringify(
                    paymentConfig || {
                      configId: 'payment',
                      upiId: DEFAULT_UPI_ID,
                      payeeName: DEFAULT_PAYEE_NAME,
                      status: 'Default UPI active — customize Bank Name above',
                    },
                    null,
                    2,
                  )}
              </pre>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
