import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Crown, History, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import {
  getBallColorClass,
  getBallColorLabel,
  type HistoryStatsSummary,
  type SettledRoundEntry,
} from '../engine/settlement';
import { Ball3D } from './Ball3D';

interface HistoryTabProps {
  entries: SettledRoundEntry[];
  stats: HistoryStatsSummary;
  isClearing?: boolean;
  onResetStats: () => void;
  onSelectRound: (entry: SettledRoundEntry) => void;
}

type HistoryFilter = 'all' | 'win' | 'jackpot' | 'loss' | 'skipped';

export const HistoryTab: React.FC<HistoryTabProps> = ({
  entries,
  stats,
  isClearing = false,
  onResetStats,
  onSelectRound,
}) => {
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const winShare = stats.total > 0 ? (stats.normalWins / stats.total) * 100 : 0;
  const jackpotShare = stats.total > 0 ? (stats.jackpots / stats.total) * 100 : 0;
  const lossShare = stats.total > 0 ? (stats.losses / stats.total) * 100 : 0;

  const filtered = entries.filter((item) => {
    const isSkippedItem = item.outcome === 'skipped' || Boolean(item.skipped);
    const isExactItem =
      !isSkippedItem &&
      item.officialVerified !== false &&
      (Boolean(item.exactNumberMatch) ||
        item.predNum === item.actualNum ||
        item.predNum2 === item.actualNum);
    const isJackpotItem =
      !isSkippedItem && ((item.outcome === 'jackpot' && item.jackpot) || isExactItem);

    if (filter === 'all') return true;
    if (filter === 'skipped') return isSkippedItem;
    if (isSkippedItem) return false;
    if (filter === 'jackpot') return isJackpotItem;
    if (filter === 'win') return !isJackpotItem && item.outcome === 'win';
    return !isJackpotItem && item.outcome === 'loss';
  });

  return (
    <div className="space-y-3.5" id="tabHistory">
      <section className="hist-summary-card">
        <div className="hist-header-row">
          <div>
            <div className="hist-title">
              <History className="w-[17px] h-[17px] text-[#67e8f9]" />
              <span>Results History</span>
            </div>
            <div className="hist-sub">1M Mode · {stats.skipped} Skipped</div>
          </div>
          <button
            type="button"
            className="hist-reset-btn disabled:opacity-55"
            onClick={onResetStats}
            disabled={isClearing}
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isClearing ? 'animate-spin' : ''}`} />
            <span>{isClearing ? 'Clearing...' : 'Clear'}</span>
          </button>
        </div>

        <div className="hist-kpi-grid">
          <div className="hist-kpi win">
            <div className="hk-val">{stats.normalWins}</div>
            <div className="hk-lbl">Wins</div>
          </div>
          <div className="hist-kpi jackpot">
            <div className="hk-val">{stats.jackpots}</div>
            <div className="hk-lbl">Jackpot</div>
          </div>
          <div className="hist-kpi loss">
            <div className="hk-val">{stats.losses}</div>
            <div className="hk-lbl">Loss</div>
          </div>
          <div className="hist-kpi rate">
            <div className="hk-val">{stats.winRatePct}%</div>
            <div className="hk-lbl">Rate</div>
          </div>
        </div>

        <div className="hist-dist-track">
          <div className="hist-dist-win" style={{ width: `${winShare}%` }} />
          <div className="hist-dist-jackpot" style={{ width: `${jackpotShare}%` }} />
          <div className="hist-dist-loss" style={{ width: `${lossShare}%` }} />
        </div>
      </section>

      {/* Filter Bar */}
      <div className="hist-filter-bar" role="tablist" aria-label="Filter results history">
        <button
          type="button"
          className={`hist-filter-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All ({entries.length})
        </button>
        <button
          type="button"
          className={`hist-filter-btn ${filter === 'win' ? 'active' : ''}`}
          onClick={() => setFilter('win')}
        >
          Win ({stats.normalWins})
        </button>
        <button
          type="button"
          className={`hist-filter-btn ${filter === 'jackpot' ? 'active' : ''}`}
          onClick={() => setFilter('jackpot')}
        >
          Jackpot ({stats.jackpots})
        </button>
        <button
          type="button"
          className={`hist-filter-btn ${filter === 'loss' ? 'active' : ''}`}
          onClick={() => setFilter('loss')}
        >
          Loss ({stats.losses})
        </button>
        <button
          type="button"
          className={`hist-filter-btn ${filter === 'skipped' ? 'active' : ''}`}
          onClick={() => setFilter('skipped')}
        >
          Skip ({stats.skipped})
        </button>
      </div>

      {/* Round Cards */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="hist-empty-box">
            <div className="hist-empty-icon">
              <History className="w-5 h-5" />
            </div>
            <div className="font-display text-sm font-black text-cyan-100">
              No settled rounds yet
            </div>
            <p className="font-mono text-[10px] text-slate-400 mt-1">
              Live WinGo 1M rounds settle automatically here as draws complete.
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isSkippedItem = item.outcome === 'skipped' || Boolean(item.skipped);
            const isOfficial = item.officialVerified !== false;
            const matched1 =
              !isSkippedItem &&
              isOfficial &&
              (typeof item.matchedPred1 === 'boolean'
                ? item.matchedPred1
                : item.predNum === item.actualNum);
            const matched2 =
              !isSkippedItem &&
              isOfficial &&
              (typeof item.matchedPred2 === 'boolean'
                ? item.matchedPred2
                : item.predNum2 === item.actualNum);
            const isExactDigit = matched1 || matched2;
            const isVerifiedJackpot =
              !isSkippedItem && ((item.outcome === 'jackpot' && item.jackpot) || isExactDigit);
            const effectiveOutcome = isSkippedItem
              ? 'skipped'
              : isVerifiedJackpot
                ? 'jackpot'
                : item.outcome === 'win'
                  ? 'win'
                  : 'loss';
            const cardTone = isSkippedItem
              ? 'skipped'
              : isVerifiedJackpot
                ? 'win-jackpot'
                : effectiveOutcome === 'win'
                  ? 'win-normal'
                  : 'loss';

            return (
              <button
                key={item.issueNumber}
                type="button"
                onClick={() => onSelectRound(item)}
                className={`hist-card ${cardTone} cursor-pointer hover:brightness-105 transition-all`}
              >
                <div className="hist-card-top">
                  <div className="hist-card-meta">
                    <span className="hist-card-period">#{item.period3}</span>
                    <span className="hist-card-time">{item.settledTimeLabel}</span>
                    {!isSkippedItem && item.streakAtSettle > 0 && (
                      <span
                        className={`font-mono text-[9.5px] font-extrabold ${
                          isVerifiedJackpot ? 'text-yellow-200' : 'text-cyan-200'
                        }`}
                      >
                        · {item.streakAtSettle}x
                      </span>
                    )}
                    {isExactDigit && (
                      <span className="px-1.5 py-0.5 rounded bg-yellow-400/20 border border-yellow-300/60 font-mono text-[8.5px] font-black text-yellow-200 shadow-[0_0_10px_rgba(250,204,21,0.45)]">
                        ★ EXACT #{item.actualNum}
                      </span>
                    )}
                    {isSkippedItem && (
                      <span className="font-mono text-[9px] font-extrabold text-violet-300">
                        · NO BET
                      </span>
                    )}
                  </div>

                  <span className={`hist-outcome-pill ${effectiveOutcome}`}>
                    {isSkippedItem ? (
                      <ShieldAlert className="w-3 h-3" />
                    ) : isVerifiedJackpot ? (
                      <Crown className="w-3.5 h-3.5 text-yellow-200 drop-shadow-[0_0_6px_rgba(253,224,71,0.95)]" />
                    ) : effectiveOutcome === 'win' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <XCircle className="w-3 h-3" />
                    )}
                    <span>
                      {isSkippedItem
                        ? 'SKIPPED'
                        : isVerifiedJackpot
                          ? 'JACKPOT'
                          : effectiveOutcome.toUpperCase()}
                    </span>
                  </span>
                </div>

                <div className="hist-card-body">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className="hist-side-lbl">Predicted</span>
                    {isSkippedItem ? (
                      <>
                        <div className="flex items-center gap-1.5">
                          <div className="ball-hist rounded-full border border-dashed border-violet-400/55 bg-violet-950/45 flex items-center justify-center font-display font-black text-violet-200">
                            --
                          </div>
                          <div className="ball-hist rounded-full border border-dashed border-violet-400/55 bg-violet-950/45 flex items-center justify-center font-display font-black text-violet-200">
                            --
                          </div>
                        </div>
                        <span className="hist-size-tag px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/40">
                          SKIPPED
                        </span>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5">
                          <Ball3D
                            num={item.predNum}
                            size="hist"
                            matched={matched1}
                          />
                          <Ball3D
                            num={item.predNum2}
                            size="hist"
                            matched={matched2}
                          />
                        </div>
                        {item.marketType === 'COLOR' && item.colorPrediction ? (
                          <span
                            className={`hist-size-tag px-1.5 py-0.5 rounded border ${
                              item.colorPrediction === 'GREEN'
                                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                                : 'bg-rose-500/20 text-rose-200 border-rose-400/40'
                            }`}
                          >
                            COLOR · {item.colorPrediction}
                          </span>
                        ) : (
                          <span
                            className={`hist-size-tag ${
                              item.prediction === 'BIG' ? 'big' : 'small'
                            }`}
                          >
                            {item.prediction}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <div className="hist-flow-arrow">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <span className="hist-side-lbl">Actual</span>
                    <Ball3D num={item.actualNum} size="hist" matched={isExactDigit} />
                    <div className="flex flex-col items-center leading-tight">
                      <span
                        className={`hist-size-tag ${
                          item.actualFamily === 'BIG' ? 'big' : 'small'
                        }`}
                      >
                        {item.actualFamily}
                      </span>
                      <span
                        className={`hist-color-sub ${getBallColorClass(item.actualNum)}`}
                      >
                        {getBallColorLabel(item.actualNum)}
                      </span>
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
