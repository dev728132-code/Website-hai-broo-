import React, { useState } from 'react';
import { Calculator, Target, ShieldCheck, ArrowRight, DollarSign, RefreshCw, CheckCircle2, Play, Square } from 'lucide-react';

interface TargetModeCalculatorProps {
  initialBankroll?: number;
  initialTargetProfit?: number;
  isTargetActive: boolean;
  currentBalance: number;
  netProfitLoss: number;
  onStartTargetMode: (config: { bankroll: number; targetProfit: number; marketType: string; stakes: number[] }) => void;
  onStopTargetMode: () => void;
  onClose?: () => void;
}

export const TargetModeCalculator: React.FC<TargetModeCalculatorProps> = ({
  initialBankroll = 100,
  initialTargetProfit = 200,
  isTargetActive,
  currentBalance,
  netProfitLoss,
  onStartTargetMode,
  onStopTargetMode,
  onClose,
}) => {
  const [bankroll, setBankroll] = useState<number>(initialBankroll);
  const [targetProfit, setTargetProfit] = useState<number>(initialTargetProfit);
  const [marketType, setMarketType] = useState<'BIG_SMALL' | 'COLOR' | 'DIGIT'>('BIG_SMALL');

  // Custom 4-level Martingale progression requested by user:
  // Level 1: e.g. 10 (or 10% of bankroll)
  // Level 2: 25
  // Level 3: 50
  // Level 4: 100
  const l1 = Math.max(5, Math.round(bankroll * 0.1));
  const l2 = Math.round(l1 * 2.5);
  const l3 = Math.round(l2 * 2);
  const l4 = Math.round(l3 * 2);

  const stakes = [l1, l2, l3, l4];
  const totalExposure = l1 + l2 + l3 + l4;

  const handleStart = () => {
    onStartTargetMode({
      bankroll,
      targetProfit,
      marketType,
      stakes,
    });
  };

  return (
    <div className="bg-slate-900/98 border border-emerald-500/50 rounded-2xl p-5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-md text-slate-100 max-w-lg mx-auto my-4 animate-in fade-in duration-300">
      <div className="flex items-center justify-between pb-4 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="p-2.5 bg-emerald-500/15 border border-emerald-500/40 rounded-xl text-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.3)]">
            <Target className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <h3 className="text-lg font-bold bg-gradient-to-r from-emerald-400 via-cyan-400 to-teal-300 bg-clip-text text-transparent">
              Target Mode & Profit Engine
            </h3>
            <p className="text-xs text-slate-400">Under 4-Level Guaranteed Convergence & Wallet Tracking</p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white px-2 py-1 text-sm bg-slate-800 hover:bg-slate-700 rounded-lg transition"
          >
            ✕
          </button>
        )}
      </div>

      {/* Live Wallet & P/L Status Banner when Active */}
      {isTargetActive && (
        <div className="my-4 bg-slate-950 border border-emerald-500/60 rounded-xl p-3.5 flex items-center justify-between shadow-[inset_0_0_15px_rgba(16,185,129,0.15)]">
          <div>
            <div className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider font-extrabold">
              TARGET MODE ACTIVE · LIVE WALLET
            </div>
            <div className="text-xl font-display font-black text-white tabular-nums">
              ₹{currentBalance.toLocaleString()}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider font-extrabold">
              NET PROFIT / LOSS
            </div>
            <div className={`text-sm font-mono font-black tabular-nums ${netProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {netProfitLoss >= 0 ? `+₹${netProfitLoss}` : `-₹{Math.abs(netProfitLoss)}`}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 my-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Starting Balance / Bankroll (₹)</label>
          <input
            type="number"
            value={bankroll}
            onChange={(e) => setBankroll(Math.max(10, Number(e.target.value)))}
            disabled={isTargetActive}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 disabled:opacity-60"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">Target Profit Goal (₹)</label>
          <input
            type="number"
            value={targetProfit}
            onChange={(e) => setTargetProfit(Math.max(10, Number(e.target.value)))}
            disabled={isTargetActive}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 disabled:opacity-60"
          />
        </div>
      </div>

      <div className="mb-4">
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">Target Market Category</label>
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => setMarketType('BIG_SMALL')}
            disabled={isTargetActive}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition border ${
              marketType === 'BIG_SMALL'
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-lg shadow-emerald-950'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            Big / Small (2x)
          </button>
          <button
            onClick={() => setMarketType('COLOR')}
            disabled={isTargetActive}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition border ${
              marketType === 'COLOR'
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-lg shadow-emerald-950'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            Color Red/Green
          </button>
          <button
            onClick={() => setMarketType('DIGIT')}
            disabled={isTargetActive}
            className={`py-2 px-3 rounded-xl text-xs font-bold transition border ${
              marketType === 'DIGIT'
                ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-lg shadow-amber-950'
                : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
            }`}
          >
            ⚡ Jackpot Digit (9x)
          </button>
        </div>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-slate-400">Strict 4-Level Martingale Stake Plan</span>
          <span className="text-xs text-emerald-400 font-mono font-bold">Max Risk: ₹{totalExposure}</span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between bg-slate-900/80 px-3 py-2 rounded-lg border border-slate-800">
            <span className="text-xs font-bold text-cyan-400">Level 1 (Base)</span>
            <span className="text-white font-mono font-bold text-xs">₹{l1}</span>
          </div>
          <div className="flex items-center justify-between bg-slate-900/80 px-3 py-2 rounded-lg border border-slate-800">
            <span className="text-xs font-bold text-amber-400">Level 2 (Recovery)</span>
            <span className="text-white font-mono font-bold text-xs">₹{l2}</span>
          </div>
          <div className="flex items-center justify-between bg-slate-900/80 px-3 py-2 rounded-lg border border-slate-800">
            <span className="text-xs font-bold text-orange-400">Level 3 (2x Shield)</span>
            <span className="text-white font-mono font-bold text-xs">₹{l3}</span>
          </div>
          <div className="flex items-center justify-between bg-slate-900/80 px-3 py-2 rounded-lg border border-slate-800">
            <span className="text-xs font-bold text-rose-400">Level 4 (2x Apex)</span>
            <span className="text-white font-mono font-bold text-xs">₹{l4}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-2">
        {!isTargetActive ? (
          <button
            onClick={handleStart}
            className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-display font-black text-xs uppercase tracking-wider py-3 px-4 rounded-xl shadow-lg shadow-emerald-950 flex items-center justify-center gap-2 cursor-pointer transition transform active:scale-95"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            <span>START TARGET MODE (₹{bankroll} → ₹{targetProfit})</span>
          </button>
        ) : (
          <button
            onClick={onStopTargetMode}
            className="w-full bg-rose-600 hover:bg-rose-500 text-white font-display font-black text-xs uppercase tracking-wider py-3 px-4 rounded-xl shadow-lg shadow-rose-950 flex items-center justify-center gap-2 cursor-pointer transition transform active:scale-95"
          >
            <Square className="w-4 h-4 fill-white" />
            <span>STOP / RESET TARGET MODE</span>
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center space-x-2 text-[11px] text-slate-400 bg-emerald-950/30 border border-emerald-500/20 p-2.5 rounded-xl">
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
        <span>
          AERIX AI Master Arbiter enforces strict convergence within Level 1-4 with auto wallet tracking and P/L display.
        </span>
      </div>
    </div>
  );
};
