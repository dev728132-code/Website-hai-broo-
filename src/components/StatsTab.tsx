import React, { useState, useMemo } from 'react';
import type { DataIntegrityReport } from '../engine/dataIntegrity';
import type { Ensemble900Result } from '../engine/ensemble900';
import type { HistoryStatsSummary, SettledRoundEntry } from '../engine/settlement';
import {
  evaluateAnalyticalFramework90,
  type AnalyticalCategory,
  type ModelDirection,
} from '../engine/analyticalFramework90';
import type { OnlineLearnerState, OnlineLearningSummary } from '../engine/onlineLearner';
import type { PatternIntelligenceReport } from '../engine/patternIntelligence';
import type { ColorPredictionSummary } from '../engine/colorEngine';

interface StatsTabProps {
  stats: HistoryStatsSummary;
  entries: SettledRoundEntry[];
  historyNumbers?: number[];
  targetIssue?: string;
  learnerState?: OnlineLearnerState;
  learningSummary?: OnlineLearningSummary;
  architectureTelemetry?: Ensemble900Result['architectureTelemetry'];
  patternIntelReport?: PatternIntelligenceReport;
  patternV9Summary?: Ensemble900Result['patternV9Summary'];
  colorEngine?: ColorPredictionSummary;
  integrityReport?: DataIntegrityReport;
}

const ACC_CIRCUMFERENCE = 2 * Math.PI * 42; // 263.89

const PILLARS: AnalyticalCategory[] = [
  'Matrix Analysis',
  'Trend Analysis',
  'Statistical Solver',
  'Pattern Evaluation',
  'Historical Data Analysis',
  'Model Consensus',
];

export const StatsTab: React.FC<StatsTabProps> = ({
  stats,
  entries,
  historyNumbers,
  targetIssue,
  learnerState,
  learningSummary,
  architectureTelemetry,
  patternIntelReport,
  patternV9Summary,
  colorEngine,
  integrityReport,
}) => {
  const dashOffset = ACC_CIRCUMFERENCE * (1 - stats.winRatePct / 100);
  const winSeg = stats.total > 0 ? (stats.normalWins / stats.total) * 100 : 0;
  const jackpotSeg = stats.total > 0 ? (stats.jackpots / stats.total) * 100 : 0;
  const lossSeg = stats.total > 0 ? (stats.losses / stats.total) * 100 : 0;
  const last20 = entries.slice(0, 20);

  // Filter state for 90-model framework
  const [selectedPillar, setSelectedPillar] = useState<'ALL' | AnalyticalCategory>('ALL');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | ModelDirection>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Run the full 90-Model Analytical Framework calibrated by online learner weights
  const frameworkResult = useMemo(() => {
    let history: number[] = [];
    if (historyNumbers && historyNumbers.length > 0) {
      history = historyNumbers;
    } else {
      history = entries
        .map((e) => e.actualNum)
        .filter((n): n is number => typeof n === 'number' && n >= 0 && n <= 9)
        .reverse();
    }
    return evaluateAnalyticalFramework90(
      history,
      targetIssue,
      learnerState
        ? {
            modelWeights: learnerState.modelWeights90,
            patternTrapRiskBonus: learningSummary?.patternTrapRiskBonus ?? 0,
            learningEpochs: learnerState.learningEpochs,
          }
        : undefined,
    );
  }, [historyNumbers, entries, targetIssue, learnerState, learningSummary?.patternTrapRiskBonus]);

  const {
    totalModels,
    activeModels,
    models,
    categorySummaries,
    overallConsensus,
    dataQuality,
    uncertainty,
    riskEvaluation,
  } = frameworkResult;

  // Filtered models for explorer
  const filteredModels = useMemo(() => {
    return models.filter((m) => {
      if (selectedPillar !== 'ALL' && m.category !== selectedPillar) return false;
      if (directionFilter !== 'ALL' && m.direction !== directionFilter) return false;
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase();
        return (
          m.id.toLowerCase().includes(q) ||
          m.name.toLowerCase().includes(q) ||
          m.metricName.toLowerCase().includes(q) ||
          m.rationale.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [models, selectedPillar, directionFilter, searchQuery]);

  return (
    <div className="space-y-3" id="tabStats">
      {/* ══════════ ORIGINAL STATS HERO (PRESERVED) ══════════ */}
      <div className="stats-hero">
        <div className="stats-hero-grid">
          <div className="accuracy-orb">
            <div className="orb-bg" />
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle className="bg" cx="50" cy="50" fill="none" r="42" strokeWidth="7" />
              <circle
                className="fg"
                cx="50"
                cy="50"
                fill="none"
                r="42"
                strokeDasharray={ACC_CIRCUMFERENCE.toFixed(2)}
                strokeDashoffset={dashOffset.toFixed(2)}
                strokeLinecap="round"
                strokeWidth="7"
              />
            </svg>
            <div className="orb-content">
              <div className="acc-pct">{stats.winRatePct}%</div>
              <div className="acc-lbl">ACCURACY</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="sh-item">
              <span className="sh-lbl">TOTAL</span>
              <span className="sh-val text-cyan-300">{stats.total}</span>
            </div>
            <div className="sh-item">
              <span className="sh-lbl">WINS</span>
              <span className="sh-val text-emerald-400">{stats.normalWins}</span>
            </div>
            <div className="sh-item">
              <span className="sh-lbl">JACKPOTS</span>
              <span className="sh-val text-amber-300">{stats.jackpots}</span>
            </div>
            <div className="sh-item">
              <span className="sh-lbl">LOSSES</span>
              <span className="sh-val text-rose-400">{stats.losses}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ══════════ ORIGINAL 4 STATS METRIC CARDS (PRESERVED) ══════════ */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="p-3.5 rounded-2xl bg-[#04101d] border border-cyan-400/35">
          <div className="font-mono text-[9px] font-bold text-slate-400 uppercase">
            Total Predictions
          </div>
          <div className="font-display text-2xl font-black text-cyan-300 tabular-nums mt-1">
            {stats.total}
          </div>
          <div className="font-mono text-[9px] text-slate-400">Settled rounds</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#04101d] border border-emerald-400/35">
          <div className="font-mono text-[9px] font-bold text-slate-400 uppercase">
            Win Rate
          </div>
          <div className="font-display text-2xl font-black text-emerald-400 tabular-nums mt-1">
            {stats.winRatePct}%
          </div>
          <div className="font-mono text-[9px] text-slate-400">Victory share</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#04101d] border border-amber-400/35">
          <div className="font-mono text-[9px] font-bold text-slate-400 uppercase">
            Best Streak
          </div>
          <div className="font-display text-2xl font-black text-amber-300 tabular-nums mt-1">
            {stats.bestStreak}
          </div>
          <div className="font-mono text-[9px] text-slate-400">Longest win run</div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#04101d] border border-rose-400/35">
          <div className="font-mono text-[9px] font-bold text-slate-400 uppercase">
            Current Streak
          </div>
          <div className="font-display text-2xl font-black text-rose-400 tabular-nums mt-1">
            {stats.currentStreak}
          </div>
          <div className="font-mono text-[9px] text-slate-400">
            Consecutive wins · Exact ★ Hits: {stats.exactNumberMatches}
          </div>
        </div>
      </div>

      {/* ══════════ ORIGINAL PERFORMANCE DISTRIBUTION (PRESERVED) ══════════ */}
      <div className="p-3.5 rounded-2xl bg-[#04101d] border border-sky-300/25">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[9px] font-bold text-cyan-100 uppercase">
            Performance
          </span>
          <span className="font-mono text-[9px] font-bold text-cyan-300 tabular-nums">
            {stats.total} ROUNDS
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-black/50 border border-white/10 overflow-hidden flex">
          <div className="hist-dist-win" style={{ width: `${winSeg}%` }} />
          <div className="hist-dist-jackpot" style={{ width: `${jackpotSeg}%` }} />
          <div className="hist-dist-loss" style={{ width: `${lossSeg}%` }} />
        </div>
        <div className="flex flex-wrap items-center gap-3.5 mt-2.5 text-[9px] font-mono font-bold text-slate-400 tabular-nums">
          <span>
            WINS <strong className="text-cyan-200">{stats.normalWins}</strong>
          </span>
          <span>
            JACKPOT <strong className="text-amber-300">{stats.jackpots}</strong>
          </span>
          <span>
            LOSS <strong className="text-rose-300">{stats.losses}</strong>
          </span>
          <span>
            SKIPPED <strong className="text-violet-300">{stats.skipped}</strong>
          </span>
        </div>
      </div>

      {/* ══════════ ORIGINAL LAST 20 TIMELINE (PRESERVED) ══════════ */}
      <div className="p-3.5 rounded-2xl bg-[#04101d] border border-sky-300/25">
        <div className="flex items-center justify-between mb-2.5">
          <span className="font-mono text-[9px] font-bold text-cyan-100 uppercase">
            Last 20 Timeline
          </span>
          <span className="font-mono text-[9px] font-bold text-cyan-300 tabular-nums">
            {last20.length} / 20
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {last20.length === 0 ? (
            <div className="text-[10px] font-mono text-slate-400">
              No settled rounds yet.
            </div>
          ) : (
            last20.map((item) => {
              const isSkippedItem = item.outcome === 'skipped' || Boolean(item.skipped);
              return (
                <span
                  key={item.issueNumber}
                  title={
                    isSkippedItem
                      ? `#${item.period3} · SKIPPED (NO BET)`
                      : `#${item.period3} · ${item.outcome.toUpperCase()} (${item.streakAtSettle}x)`
                  }
                  className={`tl-dot ${isSkippedItem ? 'skipped' : item.outcome}`}
                />
              );
            })
          )}
        </div>
      </div>

      {/* ══════════ QUANTUM ARCHITECTURE AUDIT & CALIBRATION ══════════ */}
      {architectureTelemetry && (
        <div className="p-3.5 rounded-2xl bg-[#04101d] border border-cyan-400/35 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/20 pb-2">
            <span className="font-display font-black text-xs tracking-wider text-cyan-200 uppercase">
              Quantum Architecture Audit
            </span>
            <span className="font-mono text-[9px] text-cyan-300 tabular-nums">
              {architectureTelemetry.tierCounts.executionTimeMs.toFixed(1)} ms ·{' '}
              {architectureTelemetry.tierCounts.estimatedMemoryKb} KB
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2 rounded-xl bg-slate-900/70 border border-emerald-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Real AI Brain</div>
              <div className="font-display text-base font-black text-emerald-300 tabular-nums">
                {architectureTelemetry.tierCounts.independentTrainedAi} ML
              </div>
              <div className="font-mono text-[8px] text-slate-400 truncate">
                P({Math.round(architectureTelemetry.trainedAiCombinedProbBig * 100)}%B) ·{' '}
                {architectureTelemetry.aiBrainSummary?.bestAccPct ?? 50}% ACC
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-cyan-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">1B AI Config Space</div>
              <div className="font-display text-base font-black text-cyan-300 tabular-nums">
                {architectureTelemetry.configBatch.evaluatedCount.toLocaleString()}{' '}
                <span className="text-[9px] font-mono text-slate-400">/ 1B</span>
              </div>
              <div className="font-mono text-[8px] text-slate-400 truncate">
                {architectureTelemetry.tierCounts.parameterizedExecutableInstances.toLocaleString()} +{' '}
                {architectureTelemetry.tierCounts.independentStatistical} Live
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-amber-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Matrix Solvers</div>
              <div className="font-display text-base font-black text-amber-300 tabular-nums">
                {architectureTelemetry.matrixSolvers.executedCoreSolvers +
                  architectureTelemetry.matrixSolvers.executedBatchSolvers}{' '}
                <span className="text-[9px] font-mono text-slate-400">
                  / {(architectureTelemetry.matrixSolvers.totalConfiguredSolvers / 1000).toFixed(0)}K
                </span>
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                {architectureTelemetry.matrixSolvers.okCount} OK ·{' '}
                {architectureTelemetry.matrixSolvers.degradedCount} DEG
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-sky-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">1M Trend / N_eff</div>
              <div className="font-display text-base font-black text-sky-200 tabular-nums">
                {patternIntelReport ? patternIntelReport.totalIndexedPatterns.toLocaleString() : '0'}{' '}
                <span className="text-[9px] font-mono text-slate-400">/ 1M</span>
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                N_eff {architectureTelemetry.consensusCalibration.effectiveIndependentModels.toFixed(1)} · Brier{' '}
                {architectureTelemetry.consensusCalibration.brierCalibrationScore.toFixed(3)}
              </div>
            </div>
          </div>

          {architectureTelemetry.trainedAiModels.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {architectureTelemetry.trainedAiModels.map((ai) => (
                <div
                  key={ai.modelId}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-900/55 border border-slate-800 font-mono text-[8px] flex items-center justify-between gap-2 tabular-nums"
                >
                  <div className="min-w-0">
                    <span className="text-cyan-200 font-black">{ai.modelId}</span>{' '}
                    <span className="text-slate-400">({ai.family})</span>
                  </div>
                  <div className="shrink-0 text-right">
                    <span
                      className={
                        ai.direction === 'BIG'
                          ? 'text-cyan-300 font-black'
                          : ai.direction === 'SMALL'
                            ? 'text-amber-300 font-black'
                            : 'text-slate-400 font-bold'
                      }
                    >
                      {ai.direction} {Math.round(ai.probBig * 100)}%
                    </span>{' '}
                    <span className="text-slate-400">
                      · {Math.round(ai.accuracyEma * 100)}% ({ai.samples}s)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="rounded-xl bg-slate-900/60 border border-white/10 px-2.5 py-2 space-y-1 font-mono text-[8.5px] text-slate-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                JACKPOT FEED:{' '}
                <strong className="text-amber-300 uppercase">
                  {integrityReport?.jackpotFeedStatus ?? 'unknown'}
                </strong>
              </span>
              <span>
                FEED INTEGRITY:{' '}
                <strong className="text-emerald-300">
                  {integrityReport?.validCount ?? architectureTelemetry.integrity.validCount} VALID ·{' '}
                  {integrityReport?.duplicateCount ?? 0} DUP · {integrityReport?.missingIssueGaps ?? 0} GAPS
                </strong>
              </span>
            </div>
            <div className="text-slate-400">
              {integrityReport?.jackpotFeedDetail ??
                'Jackpot verified only from authoritative result metadata (never inferred from win streaks).'}
            </div>
          </div>
        </div>
      )}

      {/* ══════════ HISTORICAL PATTERN INTELLIGENCE (10 ANALYTICAL GROUPS) ══════════ */}
      {patternIntelReport && (
        <div
          className="p-3.5 rounded-2xl bg-[#04101d] border border-cyan-400/35 space-y-2.5"
          data-testid="stats-pattern-intel"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/20 pb-2">
            <div>
              <span className="font-display font-black text-xs tracking-wider text-cyan-200 uppercase">
                1M Real Trend &amp; Pattern Knowledge
              </span>
              <div className="font-mono text-[8.5px] text-slate-400 mt-0.5">
                {patternIntelReport.realDrawsProcessed} draws indexed ·{' '}
                {patternIntelReport.trendKnowledgeSummary
                  ? `${patternIntelReport.trendKnowledgeSummary.dominantTrendRegime.replace(/_/g, ' ')} (${patternIntelReport.trendKnowledgeSummary.trendReliabilityPct}% REL)`
                  : `${patternIntelReport.sourceMode} mode`}{' '}
                · {patternIntelReport.analysisTimeMs.toFixed(1)} ms
              </div>
            </div>
            <span className="font-mono text-[9px] text-cyan-300 tabular-nums">
              {patternIntelReport.totalIndexedPatterns.toLocaleString()} /{' '}
              {(patternIntelReport.maxCapacity / 1_000_000).toFixed(0)}M REAL ·{' '}
              {patternIntelReport.estimatedMemoryKb} KB
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2 rounded-xl bg-slate-900/70 border border-cyan-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Pattern Verdict</div>
              <div className="font-display text-sm font-black text-cyan-200 tabular-nums">
                {patternIntelReport.verdict} · {patternIntelReport.calibratedConfidencePct}%
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                P(BIG) {(patternIntelReport.probBig * 100).toFixed(1)}%
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-emerald-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Similarity / Novelty</div>
              <div className="font-display text-sm font-black text-emerald-300 tabular-nums">
                {(patternIntelReport.avgSimilarityScore * 100).toFixed(0)}% SIM
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                {patternIntelReport.unseenCombinationsCount} unseen ({patternIntelReport.noveltyRatioPct}%)
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-amber-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Concept Drift</div>
              <div className="font-display text-sm font-black text-amber-300 tabular-nums">
                {patternIntelReport.drift.status.replace('_', ' ')}
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                PSI {patternIntelReport.drift.psiScore.toFixed(3)} · {patternIntelReport.outdatedPatternsDetected} stale
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-sky-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Decorrelated N_eff</div>
              <div className="font-display text-sm font-black text-sky-200 tabular-nums">
                {patternIntelReport.effectiveIndependentSources} / 10
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                Agree {patternIntelReport.patternAgreementPct}% · {patternIntelReport.dataQualityStatus}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {patternIntelReport.groups.map((grp) => (
              <div
                key={grp.groupId}
                className="p-2 rounded-xl bg-slate-900/55 border border-slate-800 font-mono text-[8.5px]"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-slate-200 font-bold truncate">{grp.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[7.5px] font-black ${
                      grp.direction === 'BIG'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : grp.direction === 'SMALL'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-700/40 text-slate-300'
                    }`}
                  >
                    {grp.direction} {(grp.probBig * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-400 mt-1 tabular-nums">
                  <span>
                    {grp.sampleCount} occ · Sim {(grp.similarityScore * 100).toFixed(0)}%
                  </span>
                  <span>
                    Rel {(grp.reliability * 100).toFixed(0)}% · N_eff {grp.effectiveIndependentSamples}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {patternIntelReport.supportingPatterns.length > 0 && (
            <div className="rounded-xl bg-slate-900/60 border border-white/10 px-2.5 py-2 space-y-1 font-mono text-[8px]">
              <div className="text-cyan-300 font-bold uppercase">
                Top Supporting Historical Patterns
              </div>
              {patternIntelReport.supportingPatterns.slice(0, 4).map((pat) => (
                <div
                  key={pat.patternId}
                  className="flex flex-wrap items-center justify-between gap-1 text-slate-300 border-t border-white/5 pt-1"
                >
                  <span className="truncate">
                    <strong className="text-cyan-200">{pat.patternId}</strong> ({pat.sequenceKey})
                  </span>
                  <span className="tabular-nums text-slate-400">
                    {pat.occurrences}x · P(B){(pat.probBig * 100).toFixed(0)}% · Acc{' '}
                    {(pat.historicalAccuracy * 100).toFixed(0)}% · Sim{' '}
                    {(pat.similarityScore * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          )}

          {patternIntelReport.insufficientEvidence && (
            <div className="rounded-xl bg-amber-950/35 border border-amber-400/35 px-2.5 py-1.5 font-mono text-[8.5px] text-amber-200">
              {patternIntelReport.insufficientReason}
            </div>
          )}
        </div>
      )}

      {/* ══════════ AERIX PATTERN ENGINE v9.0 (45 DETECTORS) ══════════ */}
      {patternV9Summary && patternV9Summary.available && (
        <div
          className="p-3.5 rounded-2xl bg-[#04101d] border border-amber-400/35 space-y-2.5"
          data-testid="stats-pattern-v9"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/20 pb-2">
            <div>
              <span className="font-display font-black text-xs tracking-wider text-amber-200 uppercase">
                Pattern Engine v9.0 · 45 Detectors
              </span>
              <div className="font-mono text-[8.5px] text-slate-400 mt-0.5">
                Regime: {patternV9Summary.dominantTrendLabel} · Markov 1-7 + Harmonic + Anti-Repeat
              </div>
            </div>
            <span className="font-mono text-[9px] text-amber-300 tabular-nums">
              {patternV9Summary.activeDetectors} / {patternV9Summary.totalDetectors} ACTIVE
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2 rounded-xl bg-slate-900/70 border border-amber-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">v9 Verdict</div>
              <div className="font-display text-sm font-black text-amber-200 tabular-nums">
                {patternV9Summary.size} · {patternV9Summary.confidence}%
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                P(BIG) {(patternV9Summary.probBig * 100).toFixed(1)}%
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-cyan-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Detector Split</div>
              <div className="font-display text-sm font-black text-cyan-200 tabular-nums">
                {patternV9Summary.bigDetectors}B / {patternV9Summary.smallDetectors}S
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                Margin {Math.round(patternV9Summary.margin * 100)}% · Clarity {Math.round(patternV9Summary.clarity * 100)}%
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-emerald-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Top Detectors</div>
              <div className="font-mono text-xs font-black text-emerald-300 truncate mt-1">
                {patternV9Summary.topDetectorTags.slice(0, 3).join(', ') || '--'}
              </div>
              <div className="font-mono text-[8px] text-slate-400">Weighted adaptive leaders</div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-sky-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Markov Digits</div>
              <div className="font-display text-sm font-black text-sky-200 tabular-nums">
                #{patternV9Summary.suggestedDigit} , #{patternV9Summary.suggestedDigit2}
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                Markov Top: #{patternV9Summary.markovTopDigits.join(', #')}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════ RED / GREEN COLOR MATRIX ENGINE (1,500,000 CONFIGS) ══════════ */}
      {colorEngine && (
        <div
          className="p-3.5 rounded-2xl bg-[#04101d] border border-emerald-400/35 space-y-2.5"
          data-testid="stats-color-matrix"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-400/20 pb-2">
            <div>
              <span className="font-display font-black text-xs tracking-wider text-emerald-200 uppercase">
                RED / GREEN Color Matrix Engine
              </span>
              <div className="font-mono text-[8.5px] text-slate-400 mt-0.5">
                {colorEngine.colorPatternName} · {colorEngine.elapsedMs.toFixed(1)} ms
              </div>
            </div>
            <span className="font-mono text-[9px] text-emerald-300 tabular-nums">
              {colorEngine.executedCoreSolvers + colorEngine.executedBatchSolvers} /{' '}
              {colorEngine.totalColorMatrixConfigs.toLocaleString()} CONFIGS
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="p-2 rounded-xl bg-slate-900/70 border border-emerald-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Color Call</div>
              <div
                className={`font-display text-sm font-black tabular-nums ${
                  colorEngine.colorPrediction === 'GREEN' ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {colorEngine.colorPrediction} · {colorEngine.colorConfidencePct}%
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                {colorEngine.greenPct}%G / {colorEngine.redPct}%R
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-cyan-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Color Digits</div>
              <div className="font-display text-sm font-black text-cyan-200 tabular-nums">
                #{colorEngine.colorDigit1} , #{colorEngine.colorDigit2}
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                Edge {colorEngine.colorHasClearEdge ? 'CLEAR' : 'NEUTRAL'} ({colorEngine.colorEdgePct}%)
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-amber-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Color ML</div>
              <div className="font-display text-sm font-black text-amber-300 tabular-nums">
                {colorEngine.mlAccuracyPct}% ACC
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                Brier {colorEngine.mlBrierScore.toFixed(3)}
              </div>
            </div>

            <div className="p-2 rounded-xl bg-slate-900/70 border border-sky-400/30">
              <div className="font-mono text-[8px] text-slate-400 uppercase">Perplexity / Vol</div>
              <div className="font-display text-sm font-black text-sky-200 tabular-nums">
                {colorEngine.colorPerplexity.toFixed(2)}
              </div>
              <div className="font-mono text-[8px] text-slate-400">
                Vol {colorEngine.colorVolatilityIndex}% · {colorEngine.okCount} OK
              </div>
            </div>
          </div>

          {colorEngine.opsBreakdown.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {colorEngine.opsBreakdown.map((op) => (
                <div
                  key={op.operation}
                  className="p-2 rounded-xl bg-slate-900/55 border border-slate-800 font-mono text-[8px] flex items-center justify-between gap-2"
                >
                  <span className="text-slate-300 font-bold truncate">
                    {op.operation.replace('COLOR_', '')}
                  </span>
                  <span
                    className={`px-1.5 py-0.5 rounded font-black shrink-0 tabular-nums ${
                      op.direction === 'GREEN'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : op.direction === 'RED'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-slate-700/40 text-slate-300'
                    }`}
                  >
                    {op.direction} {(op.probGreen * 100).toFixed(0)}%G
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          90-MODEL ANALYTICAL FRAMEWORK (GENUINE MATHEMATICAL ENGINE)
          6 Pillars: Matrix Analysis, Trend Analysis, Statistical Solver,
          Pattern Evaluation, Historical Data Analysis, Model Consensus
         ══════════════════════════════════════════════════════════════════════ */}
      <div className="p-3.5 rounded-2xl bg-[#04101d] border border-cyan-400/40 shadow-lg space-y-3">
        {/* Framework Header */}
        <div className="flex items-start justify-between border-b border-cyan-400/20 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display font-black text-sm tracking-wider text-cyan-300 uppercase">
                90-Model Analytical Framework
              </span>
              <span className="px-1.5 py-0.5 rounded text-[8px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                {activeModels}/{totalModels} ACTIVE
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-sans mt-0.5">
              Empirical multi-pillar solver with Matrix, Trend, Statistics, Pattern, History & Consensus.
            </p>
          </div>
          {targetIssue && (
            <span className="font-mono text-[9px] text-slate-400 bg-slate-900/80 px-2 py-1 rounded border border-white/10">
              #{targetIssue.slice(-4)}
            </span>
          )}
        </div>

        {/* 1. DATA QUALITY & UNCERTAINTY AUDIT */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Data Quality Tier */}
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/60">
            <div className="text-[8px] font-mono font-bold text-slate-400 uppercase">
              Data Quality Tier
            </div>
            <div
              className={`text-xs font-mono font-black mt-1 ${
                dataQuality.dataQualityTier === 'HIGH QUALITY'
                  ? 'text-emerald-400'
                  : dataQuality.dataQualityTier === 'ADEQUATE'
                    ? 'text-cyan-300'
                    : dataQuality.dataQualityTier === 'MINIMAL SAMPLE'
                      ? 'text-amber-400'
                      : 'text-rose-400'
              }`}
            >
              {dataQuality.dataQualityTier}
            </div>
            <div className="text-[8px] font-mono text-slate-400 mt-0.5">
              N = {dataQuality.sampleSize} verified draws
            </div>
          </div>

          {/* Shannon Information Entropy */}
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/60">
            <div className="text-[8px] font-mono font-bold text-slate-400 uppercase">
              Shannon Entropy
            </div>
            <div className="text-xs font-mono font-black text-cyan-300 mt-1 tabular-nums">
              {dataQuality.entropyBits.toFixed(3)}{' '}
              <span className="text-[9px] font-normal text-slate-400">/ 3.322 bits</span>
            </div>
            <div className="text-[8px] font-mono text-slate-400 mt-0.5">
              {uncertainty.entropyRatioPct}% max dispersion
            </div>
          </div>

          {/* Sample Moments */}
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/60">
            <div className="text-[8px] font-mono font-bold text-slate-400 uppercase">
              Sample Moments
            </div>
            <div className="text-xs font-mono font-black text-slate-200 mt-1 tabular-nums">
              μ = {dataQuality.sampleMean.toFixed(2)}
            </div>
            <div className="text-[8px] font-mono text-slate-400 mt-0.5">
              σ² = {dataQuality.sampleVariance.toFixed(2)} (E[σ²]=8.25)
            </div>
          </div>

          {/* Uncertainty Level */}
          <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/60">
            <div className="text-[8px] font-mono font-bold text-slate-400 uppercase">
              Model Uncertainty
            </div>
            <div
              className={`text-xs font-mono font-black mt-1 ${
                uncertainty.uncertaintyLevel === 'LOW'
                  ? 'text-emerald-400'
                  : uncertainty.uncertaintyLevel === 'MODERATE'
                    ? 'text-cyan-300'
                    : uncertainty.uncertaintyLevel === 'HIGH'
                      ? 'text-amber-400'
                      : 'text-rose-400'
              }`}
            >
              {uncertainty.uncertaintyLevel}
            </div>
            <div className="text-[8px] font-mono text-slate-400 mt-0.5">
              Disagreement: {uncertainty.disagreementIndex}%
            </div>
          </div>
        </div>

        {/* Data Quality Status Banner */}
        <div className="p-2 rounded-xl bg-slate-900/40 border border-slate-800 text-[9px] font-mono text-slate-400 flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              dataQuality.isSufficientForInference ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span>{dataQuality.notes}</span>
        </div>

        {/* Smart Capital Defense / Skip System Evaluation */}
        <div
          className={`p-3 rounded-xl border transition-all ${
            riskEvaluation.shouldSkip
              ? 'bg-rose-950/40 border-rose-400/50 shadow-[0_0_16px_rgba(244,63,94,0.15)]'
              : 'bg-emerald-950/30 border-emerald-400/40'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-lg text-[9px] font-mono font-black uppercase border ${
                  riskEvaluation.shouldSkip
                    ? 'bg-rose-500/25 border-rose-400/40 text-rose-300'
                    : 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                }`}
              >
                {riskEvaluation.action === 'SKIP' ? 'SKIP RECOMMENDED' : 'SAFE TO TRADE'}
              </span>
              <span className="text-[10px] font-mono font-bold text-slate-300">
                Capital Defense: {riskEvaluation.riskTier} ({riskEvaluation.riskScore}% Loss Risk)
              </span>
            </div>
            <span
              className={`text-[8.5px] font-mono font-bold ${
                riskEvaluation.shouldSkip ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {riskEvaluation.shouldSkip ? 'DEFENSE ACTIVE' : 'LOW RISK ADVANTAGE'}
            </span>
          </div>
          <p className="text-[9.5px] font-mono text-slate-300 mt-1.5 leading-snug">
            {riskEvaluation.defenseRecommendation}
          </p>
          {riskEvaluation.contributingFactors.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2 text-[8px] font-mono text-slate-400">
              <span className="text-slate-500 uppercase font-bold">Risk Factors:</span>
              {riskEvaluation.contributingFactors.map((factor, idx) => (
                <span
                  key={idx}
                  className="px-1.5 py-0.5 rounded bg-slate-900/80 border border-white/5 text-slate-300"
                >
                  {factor}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 2. OVERALL CONSENSUS & CANDIDATE SYNTHESIS */}
        <div className="p-3 rounded-xl bg-gradient-to-br from-[#05162a] to-[#030e1c] border border-cyan-400/30">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                Cross-Model Consensus Synthesizer
              </div>
              <div className="flex items-center gap-2 mt-1">
                <span
                  className={`px-2.5 py-1 rounded-lg text-sm font-display font-black tracking-wider ${
                    overallConsensus.netDirection === 'BIG'
                      ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-400/40'
                      : overallConsensus.netDirection === 'SMALL'
                        ? 'bg-amber-500/25 text-amber-300 border border-amber-400/40'
                        : 'bg-slate-700/40 text-slate-300 border border-slate-600/40'
                  }`}
                >
                  {overallConsensus.netDirection === 'NEUTRAL'
                    ? 'NEUTRAL / BALANCED'
                    : `CONSENSUS: ${overallConsensus.netDirection}`}
                </span>
                <span className="text-xs font-mono font-bold text-slate-300 tabular-nums">
                  {overallConsensus.agreementPct}% Agreement
                </span>
              </div>
              <div className="text-[9px] font-mono text-slate-400 mt-1">
                Votes: <span className="text-cyan-300 font-bold">{overallConsensus.bigVotes} BIG</span> ·{' '}
                <span className="text-amber-300 font-bold">{overallConsensus.smallVotes} SMALL</span> ·{' '}
                <span className="text-slate-400 font-bold">{overallConsensus.neutralVotes} NEUTRAL</span>
              </div>
            </div>

            {/* Candidate Numbers (Conditioned on Statistical Support) */}
            <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-white/10 pt-2 sm:pt-0 sm:pl-4">
              <div className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                Candidate Numbers
              </div>
              {riskEvaluation.shouldSkip ? (
                <div className="mt-1 flex items-center sm:justify-end gap-1.5">
                  <span className="px-2 py-1 rounded bg-rose-950/60 text-rose-300 font-mono text-xs border border-rose-400/30">
                    -- (SKIPPED · HIGH RISK)
                  </span>
                </div>
              ) : overallConsensus.isSupportedByData && overallConsensus.candidateDigit !== null ? (
                <div className="flex items-center sm:justify-end gap-2 mt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center font-display font-black text-base text-cyan-200">
                      {overallConsensus.candidateDigit}
                    </span>
                    {overallConsensus.candidateDigit2 !== null && (
                      <span className="w-8 h-8 rounded-lg bg-slate-800/80 border border-slate-600/50 flex items-center justify-center font-display font-bold text-sm text-slate-300">
                        {overallConsensus.candidateDigit2}
                      </span>
                    )}
                  </div>
                  <span className="text-[8px] font-mono font-bold text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20">
                    DATA SUPPORTED
                  </span>
                </div>
              ) : (
                <div className="mt-1 flex items-center sm:justify-end gap-1.5">
                  <span className="px-2 py-1 rounded bg-slate-800/60 text-slate-400 font-mono text-xs border border-white/5">
                    -- (NO STATISTICAL EDGE)
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-white/5 text-[9px] font-mono text-slate-400 space-y-1">
            <div>
              <strong className="text-slate-300">Statistical Audit:</strong>{' '}
              {overallConsensus.candidateSupportReason}
            </div>
            {learningSummary && learningSummary.learningEpochs > 0 && (
              <div className="text-cyan-300/90">
                <strong>Online Learning:</strong> {learningSummary.learningEpochs} epochs (
                {learningSummary.winLessons}W/{learningSummary.lossLessons}L/
                {learningSummary.jackpotLessons}J) · Pattern Bias{' '}
                {learningSummary.learnedPatternBias >= 0 ? '+' : ''}
                {learningSummary.learnedPatternBias}% · Top Leaders:{' '}
                {learningSummary.topAnalyticalIds.join(', ')}
              </div>
            )}
          </div>
        </div>

        {/* 3. SIX PILLARS OVERVIEW CARDS */}
        <div>
          <div className="text-[9px] font-mono font-bold text-slate-400 uppercase mb-2">
            6 Analytical Pillars (15 Models Each)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {categorySummaries.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() =>
                  setSelectedPillar((prev) => (prev === cat.category ? 'ALL' : cat.category))
                }
                className={`p-2.5 rounded-xl text-left transition-all ${
                  selectedPillar === cat.category
                    ? 'bg-cyan-950/60 border border-cyan-400/60 ring-1 ring-cyan-400/30'
                    : 'bg-slate-900/50 border border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] font-bold text-slate-200 truncate">
                    {cat.category}
                  </span>
                  <span
                    className={`text-[8px] font-mono font-bold px-1 py-0.5 rounded ${
                      cat.dominantDirection === 'BIG'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : cat.dominantDirection === 'SMALL'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-700/30 text-slate-400'
                    }`}
                  >
                    {cat.dominantDirection}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[8px] font-mono text-slate-400 mt-1.5 tabular-nums">
                  <span>Agreement: {cat.agreementPct}%</span>
                  <span>
                    {cat.bigVotes}B / {cat.smallVotes}S
                  </span>
                </div>
                <div className="h-1 rounded-full bg-black/40 overflow-hidden mt-1.5 flex">
                  <div
                    className="bg-cyan-400"
                    style={{ width: `${(cat.bigVotes / 15) * 100}%` }}
                  />
                  <div
                    className="bg-amber-400"
                    style={{ width: `${(cat.smallVotes / 15) * 100}%` }}
                  />
                  <div
                    className="bg-slate-600"
                    style={{ width: `${(cat.neutralVotes / 15) * 100}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* 4. MODEL EXPLORER & REAL-TIME AUDIT */}
        <div className="pt-2 border-t border-cyan-400/20 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-[10px] font-mono font-bold text-cyan-300 uppercase">
              Model Explorer ({filteredModels.length} / 90 models)
            </div>

            {/* Direction Filter */}
            <div className="flex items-center gap-1 text-[8px] font-mono">
              <span className="text-slate-400 mr-1">DIRECTION:</span>
              {(['ALL', 'BIG', 'SMALL', 'NEUTRAL'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirectionFilter(dir)}
                  className={`px-2 py-0.5 rounded transition ${
                    directionFilter === dir
                      ? 'bg-cyan-500 text-slate-950 font-black'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          {/* Pillar Filter Tabs */}
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setSelectedPillar('ALL')}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-mono font-bold transition ${
                selectedPillar === 'ALL'
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                  : 'bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200'
              }`}
            >
              ALL PILLARS (90)
            </button>
            {PILLARS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setSelectedPillar(p)}
                className={`px-2 py-1 rounded-lg text-[9px] font-mono font-bold transition ${
                  selectedPillar === p
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40'
                    : 'bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200'
                }`}
              >
                {p} (15)
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search model by ID (e.g. M01), name, or mathematical metric..."
              className="w-full px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700/80 text-[10px] font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400 hover:text-slate-200"
              >
                ✕
              </button>
            )}
          </div>

          {/* Model Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[460px] overflow-y-auto pr-1">
            {filteredModels.map((m) => (
              <div
                key={m.id}
                className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition-colors space-y-1.5"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] font-black text-cyan-400 bg-cyan-950/80 px-1.5 py-0.5 rounded border border-cyan-400/30">
                      {m.id}
                    </span>
                    <span className="font-display font-bold text-[11px] text-slate-200 leading-tight">
                      {m.name}
                    </span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-black shrink-0 ${
                      m.direction === 'BIG'
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/30'
                        : m.direction === 'SMALL'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                          : 'bg-slate-700/30 text-slate-400 border border-slate-600/30'
                    }`}
                  >
                    {m.direction}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[8px] font-mono text-slate-400 pt-0.5">
                  <div>
                    <span className="text-slate-500 uppercase">Metric:</span>{' '}
                    <span className="text-slate-200 font-bold">{m.metricName}</span>
                    <div className="text-cyan-300 font-mono font-bold">{String(m.metricValue)}</div>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 uppercase">Conf / Rel / Wt:</span>
                    <div className="text-slate-200 font-mono font-bold tabular-nums">
                      {m.confidence}% / {m.reliability}% · {(m.learnedWeight ?? 1).toFixed(2)}x
                    </div>
                  </div>
                </div>

                <div className="text-[8px] font-sans text-slate-400 border-t border-white/5 pt-1">
                  {m.rationale}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
