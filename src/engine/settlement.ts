import {
  validateAndInspectDrawFeed,
  type DataIntegrityReport,
  type JackpotVerificationStatus,
} from './dataIntegrity';
import {
  evaluateEnsemble900,
  getEnsembleLearnerTelemetry,
  type Ensemble900Result,
  type RecoveryContext,
  type SideVerdict,
} from './ensemble900';
import {
  createOnlineLearnerState,
  updateOnlineLearner,
  type OnlineLearnerState,
} from './onlineLearner';
import { getColorSide, type ColorSide } from './colorEngine';

export interface OfficialDrawItem {
  issueNumber: string;
  number: number; // 0..9
  /** Optional authoritative jackpot flag from an official documented result feed. NEVER inferred from streaks. */
  jackpotVerified?: boolean | null;
  /** Authoritative source description when available. */
  jackpotSource?: string;
  /** Whether this draw came from a verified official result record. Defaults to true for official API items. */
  verifiedOfficial?: boolean;
}

export type RoundOutcome = 'win' | 'loss' | 'jackpot' | 'skipped';

export interface SettledRoundEntry {
  issueNumber: string;
  period3: string;
  prediction: SideVerdict;
  predNum: number;
  predNum2: number;
  actualNum: number;
  actualFamily: SideVerdict;
  outcome: RoundOutcome;
  win: boolean;
  jackpot: boolean;
  jackpotStatus: JackpotVerificationStatus;
  jackpotSource: string;
  exactNumberMatch: boolean;
  matchedPred1: boolean;
  matchedPred2: boolean;
  officialVerified: boolean;
  streakAtSettle: number;
  confidence: number;
  settledTimeLabel: string;
  skipped?: boolean;
  marketType?: 'BIG_SMALL' | 'COLOR';
  colorPrediction?: ColorSide;
  actualColor?: ColorSide;
}

export interface HistoryStatsSummary {
  total: number;
  wins: number;
  normalWins: number;
  jackpots: number;
  losses: number;
  skipped: number;
  exactNumberMatches: number;
  unknownJackpotRounds: number;
  winRatePct: number;
  currentStreak: number;
  bestStreak: number;
}

export function getLast3Digits(issueNumber: string): string {
  const clean = String(issueNumber ?? '').trim();
  return clean.length >= 3 ? clean.slice(-3) : clean || '000';
}

export function getBallClass(num: number): string {
  if (num === 0) return 'ball-split-red-violet';
  if (num === 5) return 'ball-split-green-violet';
  return [1, 3, 7, 9].includes(num) ? 'ball-green' : 'ball-red';
}

export function getBallColorLabel(num: number): string {
  if (num === 0) return 'Red · Violet';
  if (num === 5) return 'Green · Violet';
  return [1, 3, 7, 9].includes(num) ? 'Green' : 'Red';
}

export function getBallColorClass(num: number): string {
  if (num === 0 || num === 5) return 'ball-clr-violet';
  return [1, 3, 7, 9].includes(num) ? 'ball-clr-green' : 'ball-clr-red';
}

export function compareIssueAsc(a: string, b: string): number {
  try {
    const ba = BigInt(a);
    const bb = BigInt(b);
    return ba < bb ? -1 : ba > bb ? 1 : 0;
  } catch {
    return String(a).localeCompare(String(b));
  }
}

export function isIssueGreaterThan(a: string, b: string): boolean {
  if (!b) return true;
  return compareIssueAsc(a, b) > 0;
}

export function getFallbackWingo1mPeriod(nowMs: number = Date.now()): string {
  const date = new Date(nowMs);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const minuteOfDay = date.getUTCHours() * 60 + date.getUTCMinutes() + 1;
  return `${y}${m}${d}1000${String(minuteOfDay).padStart(5, '0')}`;
}

export function getCountdown1mSeconds(nowMs: number = Date.now()): number {
  const sec = Math.floor(nowMs / 1000) % 60;
  const left = 60 - sec;
  return left === 0 ? 60 : left;
}

/**
 * Classifies an individual round deterministically with strict separation of:
 * - 'skipped': no bet placed
 * - 'jackpot': ONLY when the round is a verified non-skipped win AND either:
 *     (a) backed by an explicit authoritative jackpotVerified===true source, OR
 *     (b) an exact predicted digit matched the official drawn number (exactNumberMatch === true, unless jackpotVerified === false)
 * - 'win': normal win (including 3+, 5+, 10+ consecutive side/color win streaks; streak alone NEVER triggers jackpot)
 * - 'loss': lost round
 *
 * Also computes strict exact-number-match flags against verified official digits only.
 */
export function classifySettledRound(params: {
  prediction: SideVerdict;
  predNum: number;
  predNum2: number;
  actualNum: number;
  skipped?: boolean;
  marketType?: 'BIG_SMALL' | 'COLOR';
  colorPrediction?: ColorSide;
  jackpotVerified?: boolean | null;
  jackpotSource?: string;
  officialVerified?: boolean;
  prevWinStreak?: number;
  prevLossStreak?: number;
}): {
  outcome: RoundOutcome;
  win: boolean;
  jackpot: boolean;
  jackpotStatus: JackpotVerificationStatus;
  jackpotSource: string;
  exactNumberMatch: boolean;
  matchedPred1: boolean;
  matchedPred2: boolean;
  officialVerified: boolean;
  nextWinStreak: number;
  nextLossStreak: number;
} {
  const {
    prediction,
    predNum,
    predNum2,
    actualNum,
    skipped = false,
    marketType = 'BIG_SMALL',
    colorPrediction,
    jackpotVerified = null,
    jackpotSource = 'unreported-by-wingo-1m-api',
    officialVerified = true,
    prevWinStreak = 0,
    prevLossStreak = 0,
  } = params;

  const isValidActual = Number.isInteger(actualNum) && actualNum >= 0 && actualNum <= 9;
  const isOfficialValid = Boolean(officialVerified) && isValidActual;
  const actualFamily: SideVerdict = actualNum >= 5 ? 'BIG' : 'SMALL';
  const actualColor: ColorSide = isValidActual ? getColorSide(actualNum) : 'GREEN';

  if (skipped || !isValidActual) {
    return {
      outcome: 'skipped',
      win: false,
      jackpot: false,
      jackpotStatus: skipped ? 'none' : 'pending',
      jackpotSource: skipped ? 'round-skipped' : 'awaiting-official-result',
      exactNumberMatch: false,
      matchedPred1: false,
      matchedPred2: false,
      officialVerified: isOfficialValid,
      nextWinStreak: prevWinStreak,
      nextLossStreak: prevLossStreak,
    };
  }

  // Exact digit matching strictly requires non-skipped verified official result
  const matchedPred1 = isOfficialValid && predNum === actualNum;
  const matchedPred2 = isOfficialValid && predNum2 === actualNum;
  const exactNumberMatch = matchedPred1 || matchedPred2;
  const isWin =
    marketType === 'COLOR' && colorPrediction
      ? actualColor === colorPrediction || exactNumberMatch
      : actualFamily === prediction || exactNumberMatch;

  const nextWinStreak = isWin ? prevWinStreak + 1 : 0;
  const nextLossStreak = isWin ? 0 : prevLossStreak + 1;

  // Never classify Jackpot from win streaks. Classify Jackpot ONLY when:
  // 1) Official result is verified AND round won AND authoritative jackpotVerified === true, OR
  // 2) Official result is verified AND round won AND an exact predicted number matched (exactNumberMatch === true)
  //    unless an authoritative feed explicitly set jackpotVerified === false.
  let jackpotStatus: JackpotVerificationStatus;
  let isJackpot = false;
  let effectiveJackpotSource = jackpotSource;

  if (!isOfficialValid) {
    jackpotStatus = 'pending';
  } else if (jackpotVerified === true) {
    jackpotStatus = 'verified';
    isJackpot = isWin;
  } else if (jackpotVerified === false) {
    jackpotStatus = 'none';
  } else if (exactNumberMatch && isWin) {
    jackpotStatus = 'verified';
    isJackpot = true;
    effectiveJackpotSource =
      matchedPred1 && matchedPred2
        ? 'exact-digit-match'
        : matchedPred1
          ? 'exact-primary-digit-match'
          : 'exact-companion-digit-match';
  } else {
    // Upstream feed does not publish an authoritative jackpot flag and no exact digit matched
    jackpotStatus = 'unknown';
  }

  const outcome: RoundOutcome = isJackpot ? 'jackpot' : isWin ? 'win' : 'loss';

  return {
    outcome,
    win: isWin,
    jackpot: isJackpot,
    jackpotStatus,
    jackpotSource: effectiveJackpotSource,
    exactNumberMatch,
    matchedPred1,
    matchedPred2,
    officialVerified: isOfficialValid,
    nextWinStreak,
    nextLossStreak,
  };
}

/**
 * Settles draws strictly chronologically while validating feed integrity, deduplicating
 * issues, tracking missing period gaps, separating Jackpot classification from streaks,
 * and continuously training all AI/statistical/matrix/parameterized models.
 */
export function settleChronologicalRounds(
  drawsNewestFirst: OfficialDrawItem[],
  sessionStartIssue: string,
  resetCutoffIssue: string,
  predictor: (
    chronologicalNums: number[],
    periodId?: string,
    recoveryContext?: RecoveryContext,
    learnerState?: OnlineLearnerState,
  ) => Ensemble900Result = evaluateEnsemble900,
  initialRecovery?: {
    consecutiveLosses?: number;
    consecutiveWins?: number;
    consecutiveSkips?: number;
  },
): {
  entriesNewestFirst: SettledRoundEntry[];
  chronologicalHistoryNums: number[];
  newestIssue: string;
  nextRecoveryContext: RecoveryContext;
  nextLearnerState: OnlineLearnerState;
  integrityReport: DataIntegrityReport;
} {
  const { recordsAsc: allValidAsc, report: integrityReport } = validateAndInspectDrawFeed(
    drawsNewestFirst,
  );

  if (allValidAsc.length === 0) {
    return {
      entriesNewestFirst: [],
      chronologicalHistoryNums: [],
      newestIssue: '',
      nextRecoveryContext: {
        consecutiveLosses: 0,
        consecutiveWins: 0,
        recentStraightHits: 0,
        recentReverseHits: 0,
        consecutiveSkips: 0,
      },
      nextLearnerState: createOnlineLearnerState(),
      integrityReport,
    };
  }

  const sortedAsc = allValidAsc.slice(-240);
  const chronologicalHistoryNums: number[] = [];
  const settledAsc: SettledRoundEntry[] = [];
  let runningWinStreak = Math.max(0, initialRecovery?.consecutiveWins ?? 0);
  let runningLossStreak = Math.max(0, initialRecovery?.consecutiveLosses ?? 0);
  let runningSkipStreak = Math.max(0, initialRecovery?.consecutiveSkips ?? 0);
  let lastIssuedPred: SideVerdict | undefined;
  let lastActualSide: SideVerdict | undefined;
  const straightHitWindow: boolean[] = [];
  const reverseHitWindow: boolean[] = [];
  let learnerState = createOnlineLearnerState();

  const effectiveCutoff =
    resetCutoffIssue && compareIssueAsc(resetCutoffIssue, sessionStartIssue) > 0
      ? resetCutoffIssue
      : sessionStartIssue;

  const firstSettledIdx = effectiveCutoff
    ? sortedAsc.findIndex((rec) => isIssueGreaterThan(rec.issueNumber, effectiveCutoff))
    : sortedAsc.length;
  const preCutoffWarmupStart =
    firstSettledIdx === -1
      ? Math.max(6, sortedAsc.length - 18)
      : Math.max(6, firstSettledIdx - 18);

  for (let i = 0; i < sortedAsc.length; i++) {
    const rec = sortedAsc[i];
    const issueNumber = rec.issueNumber;
    const actualNum = rec.number;
    const shouldSettle = effectiveCutoff ? isIssueGreaterThan(issueNumber, effectiveCutoff) : false;

    if (shouldSettle) {
      const recoveryCtx: RecoveryContext = {
        consecutiveLosses: runningLossStreak,
        consecutiveWins: runningWinStreak,
        recentStraightHits: straightHitWindow.filter(Boolean).length,
        recentReverseHits: reverseHitWindow.filter(Boolean).length,
        lastPrediction: lastIssuedPred,
        lastActual: lastActualSide,
        consecutiveSkips: runningSkipStreak,
      };
      const algo = predictor(chronologicalHistoryNums, issueNumber, recoveryCtx, learnerState);
      const telemetry =
        getEnsembleLearnerTelemetry(algo) ??
        (algo.familyBreakdown.length === 6 && chronologicalHistoryNums.length >= 5
          ? getEnsembleLearnerTelemetry(
              evaluateEnsemble900(chronologicalHistoryNums, issueNumber, recoveryCtx, learnerState),
            )
          : undefined);

      const actualFamily: SideVerdict = actualNum >= 5 ? 'BIG' : 'SMALL';
      const actualColor = getColorSide(actualNum);
      const isColorFallback =
        algo.marketTarget === 'COLOR' &&
        Boolean(algo.colorEngine?.colorHasClearEdge);
      const isSkipped = Boolean(algo.skipSystem?.shouldSkip) && !isColorFallback;
      const effectivePredNum = isColorFallback ? algo.colorEngine!.colorDigit1 : algo.predNum;
      const effectivePredNum2 = isColorFallback ? algo.colorEngine!.colorDigit2 : algo.predNum2;
      const effectiveConfidence = isColorFallback ? algo.colorEngine!.colorConfidencePct : algo.energy;
      const effectiveMarketType: 'BIG_SMALL' | 'COLOR' = isColorFallback ? 'COLOR' : 'BIG_SMALL';
      const effectiveColorPred = isColorFallback ? algo.colorEngine!.colorPrediction : undefined;

      const timeLabel =
        i === sortedAsc.length - 1
          ? new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          : 'Live Draw';

      const basePred = algo.basePrediction ?? algo.prediction;
      straightHitWindow.push(basePred === actualFamily);
      reverseHitWindow.push(basePred !== actualFamily);
      if (straightHitWindow.length > 8) straightHitWindow.shift();
      if (reverseHitWindow.length > 8) reverseHitWindow.shift();

      const classified = classifySettledRound({
        prediction: algo.prediction,
        predNum: effectivePredNum,
        predNum2: effectivePredNum2,
        actualNum,
        skipped: isSkipped,
        marketType: effectiveMarketType,
        colorPrediction: effectiveColorPred,
        jackpotVerified: rec.jackpotVerified,
        jackpotSource: rec.jackpotSource,
        officialVerified: rec.officialVerified,
        prevWinStreak: runningWinStreak,
        prevLossStreak: runningLossStreak,
      });

      runningWinStreak = classified.nextWinStreak;
      runningLossStreak = classified.nextLossStreak;
      runningSkipStreak = isSkipped ? runningSkipStreak + 1 : 0;

      if (!isSkipped && effectiveMarketType === 'BIG_SMALL') {
        lastIssuedPred = algo.prediction;
        lastActualSide = actualFamily;
      }

      settledAsc.push({
        issueNumber,
        period3: getLast3Digits(issueNumber),
        prediction: algo.prediction,
        predNum: effectivePredNum,
        predNum2: effectivePredNum2,
        actualNum,
        actualFamily,
        outcome: classified.outcome,
        win: classified.win,
        jackpot: classified.jackpot,
        jackpotStatus: classified.jackpotStatus,
        jackpotSource: classified.jackpotSource,
        exactNumberMatch: classified.exactNumberMatch,
        matchedPred1: classified.matchedPred1,
        matchedPred2: classified.matchedPred2,
        officialVerified: classified.officialVerified,
        streakAtSettle: runningWinStreak,
        confidence: effectiveConfidence,
        skipped: isSkipped,
        marketType: effectiveMarketType,
        colorPrediction: effectiveColorPred,
        actualColor,
        settledTimeLabel: timeLabel,
      });

      // Teach all AI/statistical/parameterized models from EVERY settled outcome
      learnerState = updateOnlineLearner(learnerState, {
        chronologicalBefore: chronologicalHistoryNums,
        actualNum,
        outcome: classified.outcome,
        predictedSide: algo.prediction,
        modelVotes900: telemetry?.modelVotes900,
        modelDirections90: telemetry?.modelDirections90,
        familyBreakdown: algo.familyBreakdown.map((f) => ({
          name: f.name,
          verdict: f.verdict,
          netScore: f.score / 100,
        })),
        digitChannelLeaders: telemetry?.digitChannelLeaders,
        patternV9Votes: telemetry?.patternV9Votes,
        predictedNum: effectivePredNum,
        patternV9Size: telemetry?.patternV9Size ?? algo.prediction,
      });
    } else if (i >= preCutoffWarmupStart && chronologicalHistoryNums.length >= 6) {
      // Shadow pre-session calibration on recent historical draws so round #1 opens already adapted
      const shadowAlgo = predictor(chronologicalHistoryNums, issueNumber, undefined, learnerState);
      const shadowTelemetry =
        getEnsembleLearnerTelemetry(shadowAlgo) ??
        (shadowAlgo.familyBreakdown.length === 6
          ? getEnsembleLearnerTelemetry(
              evaluateEnsemble900(chronologicalHistoryNums, issueNumber, undefined, learnerState),
            )
          : undefined);

      learnerState = updateOnlineLearner(learnerState, {
        chronologicalBefore: chronologicalHistoryNums,
        actualNum,
        outcome: 'shadow',
        predictedSide: shadowAlgo.prediction,
        modelVotes900: shadowTelemetry?.modelVotes900,
        modelDirections90: shadowTelemetry?.modelDirections90,
        familyBreakdown: shadowAlgo.familyBreakdown.map((f) => ({
          name: f.name,
          verdict: f.verdict,
          netScore: f.score / 100,
        })),
        digitChannelLeaders: shadowTelemetry?.digitChannelLeaders,
        patternV9Votes: shadowTelemetry?.patternV9Votes,
        predictedNum: shadowAlgo.predNum,
        patternV9Size: shadowTelemetry?.patternV9Size ?? shadowAlgo.prediction,
      });
    }

    chronologicalHistoryNums.push(actualNum);
  }

  const newestIssue = sortedAsc[sortedAsc.length - 1].issueNumber;
  return {
    entriesNewestFirst: settledAsc.slice().reverse(),
    chronologicalHistoryNums,
    newestIssue,
    nextRecoveryContext: {
      consecutiveLosses: runningLossStreak,
      consecutiveWins: runningWinStreak,
      recentStraightHits: straightHitWindow.filter(Boolean).length,
      recentReverseHits: reverseHitWindow.filter(Boolean).length,
      lastPrediction: lastIssuedPred,
      lastActual: lastActualSide,
      consecutiveSkips: runningSkipStreak,
    },
    nextLearnerState: learnerState,
    integrityReport,
  };
}

export function computeHistoryStats(entriesNewestFirst: SettledRoundEntry[]): HistoryStatsSummary {
  let wins = 0;
  let jackpots = 0;
  let losses = 0;
  let skipped = 0;
  let exactNumberMatches = 0;
  let unknownJackpotRounds = 0;

  for (const h of entriesNewestFirst) {
    if (h.outcome === 'skipped' || h.skipped) {
      skipped++;
      continue;
    }

    const isExact =
      typeof h.exactNumberMatch === 'boolean'
        ? h.exactNumberMatch
        : h.officialVerified !== false &&
          (h.predNum === h.actualNum || h.predNum2 === h.actualNum);
    if (isExact) exactNumberMatches++;

    if (h.jackpotStatus === 'unknown' || h.jackpotStatus === 'pending') {
      unknownJackpotRounds++;
    }

    if (h.outcome === 'jackpot' || h.jackpot) {
      wins++;
      jackpots++;
    } else if (h.outcome === 'win' || h.win) {
      wins++;
    } else {
      losses++;
    }
  }

  const normalWins = Math.max(0, wins - jackpots);
  const total = wins + losses;
  const winRatePct = total > 0 ? Math.round((wins / total) * 100) : 0;

  let currentStreak = 0;
  for (let i = 0; i < entriesNewestFirst.length; i++) {
    const entry = entriesNewestFirst[i];
    if (entry.outcome === 'skipped' || entry.skipped) continue;
    if (entry.win || entry.jackpot) currentStreak++;
    else break;
  }

  let bestStreak = 0;
  let run = 0;
  for (let i = entriesNewestFirst.length - 1; i >= 0; i--) {
    const entry = entriesNewestFirst[i];
    if (entry.outcome === 'skipped' || entry.skipped) continue;
    if (entry.win || entry.jackpot) {
      run++;
      if (run > bestStreak) bestStreak = run;
    } else {
      run = 0;
    }
  }

  return {
    total,
    wins,
    normalWins,
    jackpots,
    losses,
    skipped,
    exactNumberMatches,
    unknownJackpotRounds,
    winRatePct,
    currentStreak,
    bestStreak,
  };
}
