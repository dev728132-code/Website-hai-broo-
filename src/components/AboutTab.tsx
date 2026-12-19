import React, { useState } from 'react';
import {
  Check,
  Copy,
  Cpu,
  Crown,
  Layers,
  Lock,
  Palette,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { formatRemainingDuration } from '../engine/subscription';

interface AboutTabProps {
  deviceId: string;
  userEmail: string;
  userDisplayName: string;
  emailVerified: boolean;
  isAdmin: boolean;
  hasPredictionAccess: boolean;
  subscriptionPlanLabel: string;
  subscriptionExpiresAtMs: number;
  nowMs: number;
  soundEnabled: boolean;
  onCopyDeviceId: () => void;
  onToggleSound: () => void;
  onResetStats: () => void;
  onLogout: () => void;
  onOpenAdmin?: () => void;
}

export const AboutTab: React.FC<AboutTabProps> = ({
  deviceId,
  userEmail,
  userDisplayName,
  emailVerified,
  isAdmin,
  hasPredictionAccess,
  subscriptionPlanLabel,
  subscriptionExpiresAtMs,
  nowMs,
  soundEnabled,
  onCopyDeviceId,
  onToggleSound,
  onResetStats,
  onLogout,
  onOpenAdmin,
}) => {
  const [copiedDevice, setCopiedDevice] = useState(false);

  const handleCopyDevice = () => {
    onCopyDeviceId();
    setCopiedDevice(true);
    window.setTimeout(() => setCopiedDevice(false), 1800);
  };

  return (
    <div className="space-y-3.5" id="tabAbout">
      <section className="relative overflow-hidden rounded-[24px] border border-sky-400/40 bg-[radial-gradient(ellipse_at_50%_0%,rgba(56,217,255,0.22),transparent_62%),linear-gradient(155deg,#071a2b,#030b16)] p-5 text-center shadow-[0_16px_42px_rgba(0,0,0,0.55)]">
        <div className="pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent via-cyan-300 to-transparent opacity-80" />
        <div className="mx-auto mb-3 w-14 h-14 rounded-2xl border border-cyan-400/45 bg-gradient-to-br from-cyan-400/20 to-sky-500/10 flex items-center justify-center text-cyan-300 shadow-[0_0_24px_rgba(56,217,255,0.28)]">
          <Cpu className="w-7 h-7" />
        </div>
        <h2 className="font-display text-2xl font-black tracking-wider gold-text-chrome">
          AERIX AI
        </h2>
        <p className="mt-1 font-mono text-[10px] font-bold tracking-[2.2px] text-cyan-300 uppercase">
          QUANTUM TERMINAL · 10,000-MODEL MATRIX
        </p>

        {/* Active Subscription / Account Pill */}
        <div className="mt-4 rounded-2xl border border-cyan-400/35 bg-[#04101d]/85 p-3 text-left flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-mono text-[9px] font-extrabold text-cyan-300 uppercase tracking-wider">
              {isAdmin ? 'ADMIN MASTER ACCESS' : 'SUBSCRIPTION LICENSE'}
            </div>
            <div className="font-display text-sm font-black text-white truncate mt-0.5">
              {isAdmin
                ? 'Full Control · Admin Bypass'
                : hasPredictionAccess
                  ? `${subscriptionPlanLabel} · ${formatRemainingDuration(subscriptionExpiresAtMs, nowMs)} left`
                  : 'Locked · No Active Plan'}
            </div>
          </div>
          <span
            className={`shrink-0 px-2.5 py-1 rounded-xl border font-mono text-[9.5px] font-black uppercase inline-flex items-center gap-1 ${
              isAdmin
                ? 'border-amber-300/60 bg-amber-500/20 text-amber-200'
                : hasPredictionAccess
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-rose-400/50 bg-rose-500/20 text-rose-200'
            }`}
          >
            {isAdmin ? (
              <Crown className="w-3 h-3" />
            ) : hasPredictionAccess ? (
              <ShieldCheck className="w-3 h-3" />
            ) : (
              <Lock className="w-3 h-3" />
            )}
            <span>{isAdmin ? 'ADMIN' : hasPredictionAccess ? 'ACTIVE' : 'LOCKED'}</span>
          </span>
        </div>

        {isAdmin && onOpenAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="mt-2.5 w-full min-h-[42px] rounded-xl border border-amber-300/60 bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 font-mono text-[10px] font-black tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
          >
            <Crown className="w-4 h-4" />
            <span>OPEN ADMIN COMMAND CENTER</span>
          </button>
        )}

        <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-400/30 font-mono text-[10px] font-bold text-cyan-200 max-w-full truncate">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span className="truncate">
            {userDisplayName} ({userEmail}) · {emailVerified ? 'VERIFIED' : 'VERIFY PENDING'}
          </span>
        </div>
      </section>

      <section className="rounded-2xl border border-sky-300/25 bg-[#04101d]/90 p-3.5 shadow-[0_10px_28px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between mb-2.5 px-0.5">
          <span className="font-mono text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
            10,000-Model Ensemble Core
          </span>
          <span className="font-mono text-[9px] font-bold text-slate-400 uppercase">
            6 AI FAMILIES
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl border border-white/10 bg-[#071625]/85 p-3 flex flex-col gap-1.5">
            <div className="w-7 h-7 rounded-lg border text-cyan-300 bg-cyan-500/15 border-cyan-400/30 flex items-center justify-center">
              <Layers className="w-3.5 h-3.5" />
            </div>
            <div className="font-display text-xs font-black text-slate-100 leading-tight">
              6-Family Consensus
            </div>
            <div className="font-mono text-[9.5px] text-slate-400 leading-snug">
              Markov, Bayesian, Streak, Momentum, Autocorr &amp; N-Gram
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#071625]/85 p-3 flex flex-col gap-1.5">
            <div className="w-7 h-7 rounded-lg border text-amber-300 bg-amber-500/15 border-amber-400/30 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <div className="font-display text-xs font-black text-slate-100 leading-tight">
              Overdue Double AI
            </div>
            <div className="font-mono text-[9.5px] text-slate-400 leading-snug">
              Primary most overdue digit &amp; Opposite-side target digit
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#071625]/85 p-3 flex flex-col gap-1.5">
            <div className="w-7 h-7 rounded-lg border text-emerald-300 bg-emerald-500/15 border-emerald-400/30 flex items-center justify-center">
              <Palette className="w-3.5 h-3.5" />
            </div>
            <div className="font-display text-xs font-black text-slate-100 leading-tight">
              10+ Jackpot Rule
            </div>
            <div className="font-mono text-[9.5px] text-slate-400 leading-snug">
              Gold Jackpot only on 10+ consecutive wins; 1–9 show Win modal
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#071625]/85 p-3 flex flex-col gap-1.5">
            <div className="w-7 h-7 rounded-lg border text-sky-300 bg-sky-500/15 border-sky-400/30 flex items-center justify-center">
              <Zap className="w-3.5 h-3.5" />
            </div>
            <div className="font-display text-xs font-black text-slate-100 leading-tight">
              Real Live Feed Only
            </div>
            <div className="font-mono text-[9.5px] text-slate-400 leading-snug">
              Direct API + Proxy fallbacks; explicit OFFLINE mode if down
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-sky-300/25 bg-[#04101d]/90 p-4 shadow-[0_10px_28px_rgba(0,0,0,0.4)]">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="font-mono text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
            Permanent Bound Device ID
          </span>
          <span className="font-mono text-[9px] font-bold text-slate-400 uppercase tracking-wider">
            UNIQUE PER ACCOUNT
          </span>
        </div>
        <div className="rounded-xl border border-sky-300/25 bg-[#030b16] px-3 py-3 text-center">
          <span className="font-mono text-base sm:text-lg font-extrabold tracking-[1.5px] text-cyan-100 select-all">
            {deviceId}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopyDevice}
          className="mt-2.5 w-full min-h-[44px] rounded-xl border border-cyan-400/30 bg-cyan-500/10 hover:bg-cyan-500/18 text-cyan-200 font-mono text-[11px] font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
        >
          {copiedDevice ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copiedDevice ? 'DEVICE ID COPIED' : 'COPY DEVICE ID'}</span>
        </button>
      </section>

      <section className="rounded-2xl border border-sky-300/25 bg-[#04101d]/90 p-3 space-y-2 shadow-[0_10px_28px_rgba(0,0,0,0.4)]">
        <button
          type="button"
          onClick={onToggleSound}
          className="w-full min-h-[46px] px-4 rounded-xl bg-[#071625] border border-sky-300/20 flex items-center justify-between text-xs font-display font-bold tracking-wider text-slate-200 cursor-pointer"
        >
          <span>SOUND ALERTS</span>
          <span
            className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full border ${
              soundEnabled
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45'
                : 'bg-slate-800 text-slate-400 border-white/10'
            }`}
          >
            {soundEnabled ? 'ON' : 'OFF'}
          </span>
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onResetStats}
            className="min-h-[46px] px-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-rose-200 font-display text-xs font-bold tracking-wider uppercase flex items-center justify-center cursor-pointer hover:bg-rose-500/20"
          >
            RESET STATS
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[46px] px-3 rounded-xl bg-cyan-500/12 border border-cyan-400/35 text-cyan-200 font-display text-xs font-bold tracking-wider uppercase flex items-center justify-center cursor-pointer hover:bg-cyan-500/20"
          >
            LOGOUT
          </button>
        </div>
      </section>
    </div>
  );
};
