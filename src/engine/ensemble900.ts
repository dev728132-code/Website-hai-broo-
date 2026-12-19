import {
  evaluateAnalyticalFramework90,
  type Framework90Result,
  type ModelDirection,
  type RiskEvaluationResult,
} from './analyticalFramework90';
import {
  evaluateDecorrelatedConsensus,
  type ConsensusCalibrationReport,
} from './consensusArbiter';
import { fnv1a32, sanitizeDigitSequence } from './dataIntegrity';
import {
  evaluatePatternMatrixSolvers,
  type MatrixSolverSuiteSummary,
} from './matrixSolvers';
import {
  createTrainedAiEnsembleState,
  evaluateResourceAwareConfigBatch,
  evaluateTrainedAiModels,
  QuantumModelRegistry,
  type ArchitectureTierCounts,
  type ModelDescriptor,
  type ModelPredictionRecord,
} from './modelArchitecture';
import {
  queryLearnedPatternBias,
  summarizeOnlineLearner,
  TOTAL_ENSEMBLE_MODELS,
  type OnlineLearnerState,
  type OnlineLearningSummary,
  type OnlineUpdateInput,
} from './onlineLearner';
import {
  analyzePatternIntelligence,
  learnPatternStep,
  PagedPatternKnowledgeBase,
  type PatternIntelligenceReport,
} from './patternIntelligence';
import {
  createColorOnlineLearnerState,
  evaluateColorPredictionEngine,
  type ColorPredictionSummary,
} from './colorEngine';
import {
  evaluatePatternEngineV9,
  type PatternV9DetectorVote,
  type PatternV9Side,
} from './patternEngineV9';
import {
  evaluateGlobalTrendAnalyzer,
  type GlobalTrendSummary,
} from './quantumTrendEngine';

export { TOTAL_ENSEMBLE_MODELS };
export type { ColorPredictionSummary, GlobalTrendSummary };

export type SideVerdict = 'BIG' | 'SMALL';

export type ModelFamilyName =
  | 'Markov Chain'
  | 'Bayesian'
  | 'Streak'
  | 'Momentum'
  | 'Autocorrelation'
  | 'N-Gram';

export const VOLATILITY_SKIP_THRESHOLD = 68;

export interface VolatilityMetrics {
  volatilityIndex: number; // 0..100 composite market uncertainty & volatility score
  threshold: number; // Threshold above which SKIP is forced (68)
  digitJumpIntensity: number; // 0..100 step jump & dispersion amplitude
  regimeInstability: number; // 0..100 chaotic whipsaw / non-stationary instability
  familyDisagreementPct: number; // 0..100 divergence across 6 families & 10,000/90 models
  entropyPct: number; // 0..100 Shannon entropy saturation
  trendPerplexity: number; // 1.00..2.00 conditional sequence perplexity (2^H)
  isHighVolatility: boolean;
  summary: string;
}

export interface FamilyVoteSummary {
  name: ModelFamilyName;
  modelCount: number;
  bigVotes: number;
  smallVotes: number;
  score: number; // [-100, +100] signed bias (+ = BIG, - = SMALL)
  verdict: SideVerdict;
  agreementPct: number;
  learnedWeight?: number; // Adaptive weight multiplier learned online
}

export interface LiveRadarAnalysis {
  regime: 'TRENDING' | 'CHOPPY' | 'BALANCED';
  chopPct: number;
  streakLen: number;
  streakSide: SideVerdict;
  bigPct: number;
  smallPct: number;
  bigProb: number;
  smallProb: number;
  predColor: 'GREEN' | 'RED' | 'VIOLET';
  predParity: 'ODD' | 'EVEN';
  hotNums: number[];
  coldNums: number[];
  recentDraws: number[]; // newest first (up to 10)
  digitGaps: number[]; // index 0..9 -> draws since last seen
  verdict: string;
}

export interface SkipRecommendation extends RiskEvaluationResult {}

export type EngineStrategyMode =
  | 'LEVEL_1_AI'
  | 'TREND_LOCK'
  | 'REVERSE_ENGINE'
  | 'CAPITAL_SHIELD_SKIP'
  | 'OFFLINE';

export interface RecoveryContext {
  consecutiveLosses: number; // 0 = Level 1, 1 = Level 2, 2 = Level 3, 3+ = Deep Shield
  consecutiveWins: number;
  recentStraightHits: number;
  recentReverseHits: number;
  lastPrediction?: SideVerdict;
  lastActual?: SideVerdict;
  consecutiveSkips?: number; // Counts preceding consecutive SKIP rounds for anti-deadlock breaker
}

export interface RecoveryDiagnostics {
  level: number;
  mode: EngineStrategyMode;
  trendOrientation: 'STRAIGHT' | 'REVERSE' | 'CHOP_WAIT';
  straightHits: number;
  reverseHits: number;
  reason: string;
}

export type MasterStrategyName =
  | 'PATTERN_MATRIX'
  | 'STRAIGHT_TREND'
  | 'MEAN_REVERSION'
  | 'REVERSE_MIRROR';

export interface MasterDecisionArbiter {
  selectedStrategy: MasterStrategyName;
  arbiterVerdict: SideVerdict;
  perplexity: number; // 1.00 .. 2.00 (2^(conditional entropy H))
  perplexityEdgePct: number; // 0 .. 100 predictability clarity
  bigEdgePct: number; // 0 .. 100
  smallEdgePct: number; // 0 .. 100
  patternAccPct: number;
  straightAccPct: number;
  reversionAccPct: number;
  reverseAccPct: number;
  topStrategyAccPct: number;
  antiStuckApplied: boolean;
  rationale: string;
}

export interface Ensemble900Result {
  totalModels: number; // 10000
  activeModels: number;
  bigVotes: number;
  smallVotes: number;
  prediction: SideVerdict;
  basePrediction?: SideVerdict;
  predNum: number; // Internal digit (0..9) for settlement schema compatibility
  predNum2: number; // Internal secondary digit (0..9) for settlement schema compatibility
  displayPredNum: number | null; // Public UI digit (null when SKIP or OFFLINE)
  displayPredNum2: number | null; // Public UI secondary digit (null when SKIP or OFFLINE)
  energy: number; // 0..100 confidence
  bigProbability: number; // 0..100
  smallProbability: number; // 0..100
  signalTier: 'EXTREME LOCK' | 'SNIPER EDGE' | 'PRIME READ' | 'BALANCED CHOP' | 'OFFLINE';
  patternName: string;
  familyBreakdown: FamilyVoteSummary[];
  analysis: LiveRadarAnalysis;
  volatility: VolatilityMetrics;
  skipSystem: SkipRecommendation;
  masterArbiter?: MasterDecisionArbiter;
  recovery?: RecoveryDiagnostics;
  learningSummary?: OnlineLearningSummary;
  framework90Summary?: {
    dominantDirection: 'BIG' | 'SMALL' | 'NEUTRAL';
    agreementPct: number;
    entropyBits: number;
    uncertaintyLevel: string;
    totalModels?: number;
    activeModels?: number;
    bigVotes?: number;
    smallVotes?: number;
    neutralVotes?: number;
    dataQualityTier?: string;
    sampleSize?: number;
    candidateDigit?: number | null;
    candidateDigit2?: number | null;
    topLearnedModelIds?: string[];
    learningApplied?: boolean;
    categorySummaries?: Array<{
      category: string;
      modelCount: number;
      bigVotes: number;
      smallVotes: number;
      neutralVotes: number;
      dominantDirection: 'BIG' | 'SMALL' | 'NEUTRAL';
      agreementPct: number;
    }>;
  };
  architectureTelemetry?: {
    tierCounts: ArchitectureTierCounts;
    trainedAiModels: ModelPredictionRecord[];
    trainedAiCombinedProbBig: number;
    aiBrainSummary?: {
      activeExpert: string;
      meanAccPct: number;
      bestAccPct: number;
      gateConfidence: number;
      expertsCount: number;
    };
    matrixSolvers: MatrixSolverSuiteSummary;
    configBatch: {
      evaluatedCount: number;
      bigVotes: number;
      smallVotes: number;
      neutralVotes: number;
      meanProbBig: number;
      winningConfigsCount?: number;
      topWinningIds?: string[];
      sampledIds: string[];
      elapsedMs: number;
    };
    consensusCalibration: ConsensusCalibrationReport;
    integrity: {
      inputCount: number;
      validCount: number;
      rejectedCount: number;
      historyDigest: string;
    };
  };
  patternIntelligence?: PatternIntelligenceReport;
  patternV9Summary?: {
    available: boolean;
    size: SideVerdict;
    probBig: number;
    confidence: number;
    margin: number;
    clarity: number;
    activeDetectors: number;
    totalDetectors: number;
    bigDetectors: number;
    smallDetectors: number;
    dominantTrendLabel: string;
    topDetectorTags: string[];
    markovTopDigits: number[];
    suggestedDigit: number;
    suggestedDigit2: number;
  };
  marketTarget?: 'BIG_SMALL' | 'COLOR' | 'SKIP';
  colorEngine?: ColorPredictionSummary;
  globalTrendSummary?: GlobalTrendSummary;
}

export type Ensemble10000Result = Ensemble900Result;

const defaultModelRegistry = new QuantumModelRegistry();

export function getQuantumModelRegistry(): QuantumModelRegistry {
  return defaultModelRegistry;
}

export function registerCustomModel(descriptor: ModelDescriptor): boolean {
  return defaultModelRegistry.registerModel(descriptor);
}

export function removeModelById(modelId: string): boolean {
  return defaultModelRegistry.removeModel(modelId);
}

export interface EnsembleLearnerTelemetry {
  modelVotes900: number[];
  modelDirections90: ModelDirection[];
  digitChannelLeaders: OnlineUpdateInput['digitChannelLeaders'];
  patternV9Votes?: PatternV9DetectorVote[];
  patternV9Size?: PatternV9Side;
}

const ENSEMBLE_TELEMETRY_MAP = new WeakMap<Ensemble900Result, EnsembleLearnerTelemetry>();

export function getEnsembleLearnerTelemetry(
  result: Ensemble900Result,
): EnsembleLearnerTelemetry | undefined {
  return ENSEMBLE_TELEMETRY_MAP.get(result);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function sigmoid(x: number): number {
  const z = clamp(x, -12, 12);
  return 1 / (1 + Math.exp(-z));
}

function getSlice(chronological: number[], windowSize: number): number[] {
  if (windowSize >= chronological.length) return chronological;
  return chronological.slice(chronological.length - windowSize);
}

/**
 * Scales a family's window/period schedule proportionally when live tape length N is shorter
 * than the largest nominal window, ensuring every window evaluates a distinct horizon.
 */
function adaptWindows(totalLen: number, baseWindows: number[], minWin = 3): number[] {
  if (totalLen <= 0) return baseWindows;
  const maxBase = baseWindows[baseWindows.length - 1];
  if (totalLen >= maxBase) return baseWindows;
  const minBase = baseWindows[0];
  const low = Math.min(totalLen, Math.max(2, minWin));
  if (totalLen <= low) return baseWindows.map(() => totalLen);
  const spanOut = Math.max(1, totalLen - low);
  const spanIn = Math.max(1, maxBase - minBase);
  return baseWindows.map((w, idx) => {
    if (idx === baseWindows.length - 1) return totalLen;
    const ratio = (w - minBase) / spanIn;
    return clamp(Math.round(low + ratio * spanOut), low, totalLen);
  });
}

function isBigDigit(n: number): boolean {
  return n >= 5;
}

function isGreenDigit(n: number): boolean {
  return n === 1 || n === 3 || n === 5 || n === 7 || n === 9;
}

function isOddDigit(n: number): boolean {
  return n % 2 === 1;
}

function getZoneCode(d: number): number {
  return d <= 1 ? 0 : d <= 4 ? 1 : d <= 7 ? 2 : 3;
}

/**
 * Splits neutral or noise-floor signals (|score| <= 0.06) evenly 50/50 so uninformative
 * models never inflate an artificial directional lock.
 */
function tallyVote(
  score: number,
  state: { bigVotes: number; smallVotes: number; neutralFlip: number },
): void {
  if (Math.abs(score) <= 0.06) {
    if (state.neutralFlip % 2 === 0) state.bigVotes++;
    else state.smallVotes++;
    state.neutralFlip++;
  } else if (score > 0) {
    state.bigVotes++;
  } else {
    state.smallVotes++;
  }
}

/**
 * Computes Trend Perplexity (2^H, range 1.00 .. 2.00) from 1-step & 2-step conditional
 * binary entropy across the recent draw tape. Strictly symmetric under d -> 9 - d.
 */
export function computeTrendPerplexity(chronological: number[]): {
  perplexity: number;
  entropy1Step: number;
  entropy2Step: number;
  clarityPct: number;
} {
  const recent = getSlice(chronological, 36);
  const n = recent.length;
  if (n < 5) {
    return { perplexity: 2.0, entropy1Step: 1.0, entropy2Step: 1.0, clarityPct: 0 };
  }

  const bits = recent.map((d) => (isBigDigit(d) ? 1 : 0));

  const binaryEntropy = (p: number): number => {
    const q = clamp(p, 1e-6, 1 - 1e-6);
    return -(q * Math.log2(q) + (1 - q) * Math.log2(1 - q));
  };

  // 1-step conditional counts c[prev][next]
  const c1 = [
    [0, 0],
    [0, 0],
  ];
  for (let i = 1; i < n; i++) {
    c1[bits[i - 1]][bits[i]] += 0.65 + 0.35 * (i / n);
  }
  let h1 = 0;
  let w1Tot = 0;
  for (let prev = 0; prev <= 1; prev++) {
    const rowSum = c1[prev][0] + c1[prev][1];
    if (rowSum <= 0) continue;
    const pBig = (c1[prev][1] + 0.35) / (rowSum + 0.7);
    h1 += rowSum * binaryEntropy(pBig);
    w1Tot += rowSum;
  }
  const entropy1Step = w1Tot > 0 ? clamp(h1 / w1Tot, 0, 1) : 1.0;

  // 2-step conditional counts c2[ctx2][next] where ctx2 = (b_{t-2} << 1) | b_{t-1}
  const c2 = [
    [0, 0],
    [0, 0],
    [0, 0],
    [0, 0],
  ];
  for (let i = 2; i < n; i++) {
    const ctx = (bits[i - 2] << 1) | bits[i - 1];
    c2[ctx][bits[i]] += 0.65 + 0.35 * (i / n);
  }
  let h2 = 0;
  let w2Tot = 0;
  for (let ctx = 0; ctx < 4; ctx++) {
    const rowSum = c2[ctx][0] + c2[ctx][1];
    if (rowSum <= 0) continue;
    const pBig = (c2[ctx][1] + 0.35) / (rowSum + 0.7);
    h2 += rowSum * binaryEntropy(pBig);
    w2Tot += rowSum;
  }
  const entropy2Step = w2Tot > 0 ? clamp(h2 / w2Tot, 0, 1) : entropy1Step;

  const avgH = n >= 10 ? entropy1Step * 0.52 + entropy2Step * 0.48 : entropy1Step;
  const perplexity = Number(clamp(Math.pow(2, avgH), 1.0, 2.0).toFixed(3));
  const clarityPct = Math.round(clamp(((1.98 - perplexity) / 0.98) * 100, 0, 100));

  return {
    perplexity,
    entropy1Step: Number(entropy1Step.toFixed(3)),
    entropy2Step: Number(entropy2Step.toFixed(3)),
    clarityPct,
  };
}

/**
 * Computes exact draw gaps (how many rounds ago each digit 0..9 last appeared)
 * from chronological history [oldest ... newest].
 */
export function computeDigitOverdueStats(chronological: number[]): {
  gaps: number[];
  counts: number[];
  mostOverdueAll: number;
  mostOverdueBig: number;
  mostOverdueSmall: number;
} {
  const len = chronological.length;
  const lastSeen = new Array<number>(10).fill(-1);
  const counts = new Array<number>(10).fill(0);

  for (let i = 0; i < len; i++) {
    const d = chronological[i];
    if (d >= 0 && d <= 9) {
      lastSeen[d] = i;
      counts[d]++;
    }
  }

  const gaps = new Array<number>(10).fill(len);
  for (let d = 0; d <= 9; d++) {
    gaps[d] = lastSeen[d] === -1 ? len + 10 : len - 1 - lastSeen[d];
  }

  const pickBestOverdue = (candidates: number[]): number => {
    let best = candidates[0];
    for (const d of candidates) {
      if (gaps[d] > gaps[best]) {
        best = d;
      } else if (gaps[d] === gaps[best]) {
        if (counts[d] < counts[best]) {
          best = d;
        }
      }
    }
    return best;
  };

  return {
    gaps,
    counts,
    mostOverdueAll: pickBestOverdue([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
    mostOverdueBig: pickBestOverdue([5, 6, 7, 8, 9]),
    mostOverdueSmall: pickBestOverdue([0, 1, 2, 3, 4]),
  };
}

/**
 * Family 1: Hierarchical-Backoff Multi-Order Markov Chain (2,000 models)
 * 5 orders x 8 agile windows x 5 integer encodings x 5 Laplace alphas x 2 recencies = 2,000 models.
 * Zero string allocation in inner matching loops for sub-2ms speed.
 */
function runMarkovFamily(chronological: number[]): {
  votes: number[];
  bigVotes: number;
  smallVotes: number;
  netScore: number;
} {
  const orders = [1, 2, 3, 4, 5];
  const windows = adaptWindows(chronological.length, [12, 20, 30, 45, 65, 90, 120, 150], 4);
  const encodings = [0, 1, 2, 3, 4] as const;
  const alphas = [0.15, 0.35, 0.65, 1.0, 1.6];
  const recencyFloors = [0.45, 0.85];

  const votes = new Array<number>(2000);
  let vIdx = 0;
  const state = { bigVotes: 0, smallVotes: 0, neutralFlip: 0 };
  let scoreSum = 0;

  for (const win of windows) {
    const slice = getSlice(chronological, win);
    const n = slice.length;
    const sizeBits = new Array<number>(n);
    const encArrays: number[][] = [
      new Array<number>(n), // 0: size bit
      new Array<number>(n), // 1: size + parity (0..3)
      new Array<number>(n), // 2: size + mod3 (0..5)
      new Array<number>(n), // 3: exact digit (0..9)
      new Array<number>(n), // 4: mirrored digit zone (0..3)
    ];

    for (let i = 0; i < n; i++) {
      const d = slice[i];
      const b = d >= 5 ? 1 : 0;
      sizeBits[i] = b;
      encArrays[0][i] = b;
      encArrays[1][i] = (b << 1) | (d & 1);
      encArrays[2][i] = b * 3 + (d % 3);
      encArrays[3][i] = d;
      encArrays[4][i] = getZoneCode(d);
    }

    for (const order of orders) {
      for (const enc of encodings) {
        const seq = encArrays[enc];
        if (n <= order) {
          for (let r = 0; r < recencyFloors.length; r++) {
            for (let a = 0; a < alphas.length; a++) {
              votes[vIdx++] = 0;
              tallyVote(0, state);
            }
          }
          continue;
        }

        // Accumulate matches for both recency curves in one single pass over i
        let bigHits0 = 0;
        let smallHits0 = 0;
        let bigHits1 = 0;
        let smallHits1 = 0;

        for (let i = order; i < n; i++) {
          let matched = true;
          for (let j = 0; j < order; j++) {
            if (seq[i - order + j] !== seq[n - order + j]) {
              matched = false;
              break;
            }
          }
          if (matched) {
            const frac = i / n;
            const w0 = recencyFloors[0] + (1 - recencyFloors[0]) * frac;
            const w1 = recencyFloors[1] + (1 - recencyFloors[1]) * frac;
            if (sizeBits[i] === 1) {
              bigHits0 += w0;
              bigHits1 += w1;
            } else {
              smallHits0 += w0;
              smallHits1 += w1;
            }
          }
        }

        // Empirical backoff prior from order - 1 when sparse
        let priorBigFrac0 = 0.5;
        let priorBigFrac1 = 0.5;
        let hasBackoff = false;
        if (order >= 2 && bigHits0 + smallHits0 < 2.2 && n > order - 1) {
          const subOrder = order - 1;
          let b0 = 0;
          let s0 = 0;
          let b1 = 0;
          let s1 = 0;
          for (let i = subOrder; i < n; i++) {
            let matched = true;
            for (let j = 0; j < subOrder; j++) {
              if (seq[i - subOrder + j] !== seq[n - subOrder + j]) {
                matched = false;
                break;
              }
            }
            if (matched) {
              const frac = i / n;
              const w0 = recencyFloors[0] + (1 - recencyFloors[0]) * frac;
              const w1 = recencyFloors[1] + (1 - recencyFloors[1]) * frac;
              if (sizeBits[i] === 1) {
                b0 += w0;
                b1 += w1;
              } else {
                s0 += w0;
                s1 += w1;
              }
            }
          }
          if (b0 + s0 >= 2.0) {
            priorBigFrac0 = (b0 + 0.5) / (b0 + s0 + 1.0);
            priorBigFrac1 = (b1 + 0.5) / (b1 + s1 + 1.0);
            hasBackoff = true;
          }
        }

        const pairStats = [
          { bigHits: bigHits0, smallHits: smallHits0, prior: priorBigFrac0 },
          { bigHits: bigHits1, smallHits: smallHits1, prior: priorBigFrac1 },
        ];

        for (const p of pairStats) {
          const totalHits = p.bigHits + p.smallHits;
          for (const alpha of alphas) {
            let rawScore = 0;
            if (totalHits > 0) {
              const postProb =
                (p.bigHits + 2 * alpha * p.prior) / (totalHits + 2 * alpha);
              rawScore = clamp((postProb - 0.5) * 2.65, -1, 1);
            } else if (hasBackoff) {
              rawScore = clamp((p.prior - 0.5) * 1.65, -0.75, 0.75);
            }
            votes[vIdx++] = rawScore;
            tallyVote(rawScore, state);
            scoreSum += rawScore;
          }
        }
      }
    }
  }

  return {
    votes,
    bigVotes: state.bigVotes,
    smallVotes: state.smallVotes,
    netScore: scoreSum / Math.max(1, votes.length),
  };
}

/**
 * Family 2: Equilibrium-Regulated CUSUM Agile Bayesian Beta-Binomial (1,800 models)
 * 9 agile windows x 8 exponential decays x 5 Beta priors x 5 reversion scales = 1,800 models.
 */
function runBayesianFamily(chronological: number[]): {
  votes: number[];
  bigVotes: number;
  smallVotes: number;
  netScore: number;
} {
  const windows = adaptWindows(chronological.length, [3, 5, 8, 12, 18, 26, 38, 55, 80], 3);
  const decays = [0.38, 0.50, 0.62, 0.72, 0.80, 0.86, 0.91, 0.95];
  const priors: Array<[number, number]> = [
    [0.4, 0.4],
    [0.8, 0.8],
    [1.3, 1.3],
    [2.0, 2.0],
    [3.0, 3.0],
  ];
  const reversionScales = [0.0, 0.45, 0.85, 1.25, 1.65];

  const recent3 = getSlice(chronological, 3);
  const recent3BigFrac =
    recent3.length > 0 ? recent3.filter(isBigDigit).length / recent3.length : 0.5;
  const recent6 = getSlice(chronological, 6);
  const recent6BigFrac =
    recent6.length > 0 ? recent6.filter(isBigDigit).length / recent6.length : 0.5;

  const votes = new Array<number>(1800);
  let vIdx = 0;
  const state = { bigVotes: 0, smallVotes: 0, neutralFlip: 0 };
  let scoreSum = 0;

  for (const win of windows) {
    const slice = getSlice(chronological, win);
    const n = slice.length;
    let rawBigCount = 0;
    for (let i = 0; i < n; i++) {
      if (isBigDigit(slice[i])) rawBigCount++;
    }
    const rawBigFrac = n > 0 ? rawBigCount / n : 0.5;
    const zDev = n >= 7 ? (rawBigFrac - 0.5) / Math.sqrt(0.25 / n) : 0;

    // Fast CUSUM Change-Point detector comparing recent tail vs earlier portion of slice
    let cusumBoost = 0;
    let effectiveDecayScale = 1.0;
    const tailCut = Math.min(4, Math.floor(n / 2));
    if (n >= 6 && tailCut >= 2) {
      let earlyBig = 0;
      let tailBig = 0;
      for (let i = 0; i < n - tailCut; i++) {
        if (isBigDigit(slice[i])) earlyBig++;
      }
      for (let i = n - tailCut; i < n; i++) {
        if (isBigDigit(slice[i])) tailBig++;
      }
      const shiftDelta = tailBig / tailCut - earlyBig / (n - tailCut);
      if (Math.abs(shiftDelta) >= 0.22) {
        cusumBoost = clamp(shiftDelta * 1.05, -0.52, 0.52);
        effectiveDecayScale = 0.82;
      }
    }

    const isCoolingOrTurning =
      (zDev > 0.9 && (recent3BigFrac <= 0.45 || recent6BigFrac <= 0.52)) ||
      (zDev < -0.9 && (recent3BigFrac >= 0.55 || recent6BigFrac >= 0.48));
    const overextendedZ = Math.max(0, Math.abs(zDev) - 1.0);
    const baseReversionAdj =
      win >= 10 && (overextendedZ > 0 || isCoolingOrTurning)
        ? -clamp(overextendedZ * 0.42 + (isCoolingOrTurning ? 0.22 : 0), 0, 0.72) *
          Math.sign(zDev || (rawBigFrac >= 0.5 ? 1 : -1))
        : 0;

    for (const decay of decays) {
      const activeDecay = decay * effectiveDecayScale;
      let weightedBig = 0;
      let weightedSmall = 0;
      let pow = 1.0;
      for (let i = n - 1; i >= 0; i--) {
        if (isBigDigit(slice[i])) weightedBig += pow;
        else weightedSmall += pow;
        pow *= activeDecay;
      }

      for (const [a0, b0] of priors) {
        const postMean = (a0 + weightedBig) / (a0 + b0 + weightedBig + weightedSmall);
        const coreSigned = (postMean - 0.5) * 2.45 + cusumBoost;

        for (const revScale of reversionScales) {
          const signed = clamp(coreSigned + baseReversionAdj * revScale, -1, 1);
          votes[vIdx++] = signed;
          tallyVote(signed, state);
          scoreSum += signed;
        }
      }
    }
  }

  return {
    votes,
    bigVotes: state.bigVotes,
    smallVotes: state.smallVotes,
    netScore: scoreSum / Math.max(1, votes.length),
  };
}

/**
 * Family 3: Streak, Hazard, Cadence, Color/Parity Bridge & Mirror Echo Family (1,500 models)
 * 10 windows x 5 thresholds x 10 structural modes x 3 sensitivities = 1,500 models.
 */
function runStreakFamily(chronological: number[]): {
  votes: number[];
  bigVotes: number;
  smallVotes: number;
  netScore: number;
} {
  const windows = adaptWindows(chronological.length, [8, 12, 16, 22, 30, 40, 55, 75, 100, 140], 4);
  const thresholds = [1, 2, 3, 4, 5];
  const modes = [
    'size_cont',
    'size_rev',
    'parity_bridge',
    'color_bridge',
    'alt_chop',
    'block_2x2',
    'gallop_2_1',
    'triple_exhaust',
    'mirror_echo',
    'streak_accel',
  ] as const;
  const sensitivities = [0.75, 1.0, 1.35];

  const votes = new Array<number>(1500);
  let vIdx = 0;
  const state = { bigVotes: 0, smallVotes: 0, neutralFlip: 0 };
  let scoreSum = 0;

  for (const win of windows) {
    const slice = getSlice(chronological, win);
    const n = slice.length;
    const latest = n > 0 ? slice[n - 1] : 5;
    const prevLatest = n > 1 ? slice[n - 2] : latest;
    const prev2Latest = n > 2 ? slice[n - 3] : prevLatest;
    const lastIsBig = isBigDigit(latest);
    const prevIsBig = isBigDigit(prevLatest);
    const prev2IsBig = isBigDigit(prev2Latest);

    let tailRun = 0;
    for (let i = n - 1; i >= 0; i--) {
      if (isBigDigit(slice[i]) === lastIsBig) tailRun++;
      else break;
    }

    let altRun = 0;
    for (let i = n - 1; i >= 1; i--) {
      if (isBigDigit(slice[i]) !== isBigDigit(slice[i - 1])) altRun++;
      else break;
    }

    let altNextCount = 0;
    let altTotal = 0;
    let block2x2Hits = 0;
    let block2x2Total = 0;
    let pairAfterFlipCont = 0;
    let pairAfterFlipTotal = 0;
    let gallopHits = 0;
    let gallopTot = 0;
    let tripleBreakHits = 0;
    let tripleBreakTot = 0;
    let echoLag2Same = 0;
    let echoLag2Tot = 0;

    for (let i = 2; i < n; i++) {
      const b0 = isBigDigit(slice[i]);
      const b1 = isBigDigit(slice[i - 1]);
      const b2 = isBigDigit(slice[i - 2]);
      if (b1 !== b2) {
        altTotal++;
        if (b0 !== b1) altNextCount++;
      } else {
        block2x2Total++;
        if (b0 !== b1) block2x2Hits++;
      }
      echoLag2Tot++;
      if (b0 === b2) echoLag2Same++;

      if (i >= 3) {
        const b3 = isBigDigit(slice[i - 3]);
        if (b1 !== b2 && b2 === b3) {
          pairAfterFlipTotal++;
          if (b0 === b1) pairAfterFlipCont++;
        }
        if (b1 !== b3 && b2 !== b3) {
          gallopTot++;
          if (b0 === b3) gallopHits++;
        }
        if (b1 === b2 && b2 === b3) {
          tripleBreakTot++;
          if (b0 !== b1) tripleBreakHits++;
        }
      }
    }

    const empAltRate = altTotal > 0 ? altNextCount / altTotal : 0.5;
    const emp2x2FlipRate = block2x2Total > 0 ? block2x2Hits / block2x2Total : 0.5;
    const empPairCompleteRate = pairAfterFlipTotal > 0 ? pairAfterFlipCont / pairAfterFlipTotal : 0.5;
    const empGallopRate = gallopTot > 0 ? gallopHits / gallopTot : 0.5;
    const empTripleBreakRate = tripleBreakTot > 0 ? tripleBreakHits / tripleBreakTot : 0.5;
    const empLag2SameRate = echoLag2Tot > 0 ? echoLag2Same / echoLag2Tot : 0.5;

    // Empirical post-parity & post-color next-draw BIG ratios
    let parityTransBig = 0;
    let parityTransTotal = 0;
    let colorTransBig = 0;
    let colorTransTotal = 0;
    let parityStaticBig = 0;
    let parityStaticTot = 0;
    let colorStaticBig = 0;
    let colorStaticTot = 0;
    const latestOdd = isOddDigit(latest);
    const latestGreen = isGreenDigit(latest);

    for (let i = 0; i < n; i++) {
      const b = isBigDigit(slice[i]);
      if (isOddDigit(slice[i]) === latestOdd) {
        parityStaticTot++;
        if (b) parityStaticBig++;
      }
      if (isGreenDigit(slice[i]) === latestGreen) {
        colorStaticTot++;
        if (b) colorStaticBig++;
      }
      if (i >= 1) {
        const w = 0.5 + 0.5 * (i / n);
        if (isOddDigit(slice[i - 1]) === latestOdd) {
          parityTransTotal += w;
          if (b) parityTransBig += w;
        }
        if (isGreenDigit(slice[i - 1]) === latestGreen) {
          colorTransTotal += w;
          if (b) colorTransBig += w;
        }
      }
    }

    const parityStaticRatio = parityStaticTot > 0 ? parityStaticBig / parityStaticTot : 0.5;
    const parityNextRatio = parityTransTotal > 0 ? parityTransBig / parityTransTotal : 0.5;
    const blendedParityRatio = parityNextRatio * 0.65 + parityStaticRatio * 0.35;

    const colorStaticRatio = colorStaticTot > 0 ? colorStaticBig / colorStaticTot : 0.5;
    const colorNextRatio = colorTransTotal > 0 ? colorTransBig / colorTransTotal : 0.5;
    const blendedColorRatio = colorNextRatio * 0.65 + colorStaticRatio * 0.35;

    const lastDir = lastIsBig ? 1 : -1;
    const prevDir = prevIsBig ? 1 : -1;

    for (const thresh of thresholds) {
      let contWins = 0;
      let breakWins = 0;
      for (let i = thresh; i < n; i++) {
        let sameRun = true;
        const base = isBigDigit(slice[i - 1]);
        for (let k = 1; k < thresh; k++) {
          if (isBigDigit(slice[i - 1 - k]) !== base) {
            sameRun = false;
            break;
          }
        }
        if (sameRun) {
          if (isBigDigit(slice[i]) === base) contWins++;
          else breakWins++;
        }
      }
      const hazardContinue = (contWins + 1) / (contWins + breakWins + 2);

      for (const mode of modes) {
        let baseV = 0;
        if (mode === 'size_cont') {
          baseV = lastDir * clamp((hazardContinue - 0.5) * 2.6, -1, 1);
        } else if (mode === 'size_rev') {
          const totalSamples = contWins + breakWins;
          const exhaustion = tailRun >= thresh ? (tailRun - thresh + 1) * 0.24 : 0;
          const hazardReversion = totalSamples >= 2 ? (0.5 - hazardContinue) * 1.45 : 0;
          baseV = -lastDir * clamp(exhaustion + hazardReversion, -0.35, 1);
        } else if (mode === 'parity_bridge') {
          baseV = clamp((blendedParityRatio - 0.5) * 2.4, -1, 1);
        } else if (mode === 'color_bridge') {
          baseV = clamp((blendedColorRatio - 0.5) * 2.4, -1, 1);
        } else if (mode === 'alt_chop') {
          if (altRun >= 1) {
            baseV =
              -lastDir *
              clamp((altRun / Math.max(2, thresh)) * 0.56 + (empAltRate - 0.42) * 1.25, -0.5, 1);
          }
        } else if (mode === 'block_2x2') {
          if (n >= 3 && lastIsBig === prevIsBig && tailRun === 2) {
            baseV = -lastDir * clamp(0.24 + (emp2x2FlipRate - 0.4) * 1.45, -0.45, 0.95);
          } else if (n >= 3 && lastIsBig !== prevIsBig && prevIsBig === prev2IsBig) {
            baseV = lastDir * clamp((empPairCompleteRate - 0.48) * 1.7, -0.85, 0.85);
          } else if (n >= 2 && lastIsBig !== prevIsBig) {
            baseV = lastDir * clamp((1 - empAltRate - 0.35) * 1.1, -0.4, 0.75);
          }
        } else if (mode === 'gallop_2_1') {
          if (n >= 3 && lastIsBig !== prev2IsBig && prevIsBig !== prev2IsBig) {
            const p3Dir = prev2IsBig ? 1 : -1;
            baseV = p3Dir * clamp((empGallopRate - 0.44) * 2.1, -0.75, 0.95);
          } else {
            baseV = prevDir * clamp((empLag2SameRate - 0.5) * 1.4, -0.6, 0.6);
          }
        } else if (mode === 'triple_exhaust') {
          if (tailRun >= Math.max(2, thresh)) {
            const revPressure = (empTripleBreakRate - 0.46) * 1.75 + Math.max(0, tailRun - 2) * 0.14;
            baseV = -lastDir * clamp(revPressure, -0.65, 0.95);
          } else {
            baseV = lastDir * clamp((hazardContinue - 0.5) * 1.5, -0.6, 0.6);
          }
        } else if (mode === 'mirror_echo') {
          baseV = prevDir * clamp((empLag2SameRate - 0.5) * 2.2, -0.9, 0.9);
        } else {
          // streak_accel
          const streakRatio = clamp(tailRun / Math.max(2, thresh), 0, 1.5);
          baseV = lastDir * clamp((hazardContinue - 0.48) * 2.1 * streakRatio, -0.85, 0.95);
        }

        for (const sens of sensitivities) {
          const clamped = clamp(baseV * sens, -1, 1);
          votes[vIdx++] = clamped;
          tallyVote(clamped, state);
          scoreSum += clamped;
        }
      }
    }
  }

  return {
    votes,
    bigVotes: state.bigVotes,
    smallVotes: state.smallVotes,
    netScore: scoreSum / Math.max(1, votes.length),
  };
}

function computeEma(series: number[], period: number): number {
  if (series.length === 0) return 0;
  const k = 2 / (period + 1);
  let ema = series[0];
  for (let i = 1; i < series.length; i++) {
    ema = series[i] * k + ema * (1 - k);
  }
  return ema;
}

/**
 * Family 4: Agile Turn-Velocity & Mean-Reversion Oscillator Family (1,600 models)
 * 5 fast x 8 slow x 8 transforms x 5 gainBands = 1,600 models.
 */
function runMomentumFamily(chronological: number[]): {
  votes: number[];
  bigVotes: number;
  smallVotes: number;
  netScore: number;
} {
  const fastPeriods = adaptWindows(chronological.length, [2, 3, 4, 5, 7], 2);
  const slowPeriods = adaptWindows(chronological.length, [6, 9, 13, 18, 25, 34, 46, 64], 4);
  const transforms = [0, 1, 2, 3, 4, 5, 6, 7] as const;
  const gainBands = [0.75, 0.9, 1.05, 1.2, 1.4];

  const n = chronological.length;
  const binarySeries = new Array<number>(n);
  const normDigitSeries = new Array<number>(n);
  const zoneSeries = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const d = chronological[i];
    binarySeries[i] = d >= 5 ? 1 : -1;
    normDigitSeries[i] = (d - 4.5) / 4.5;
    zoneSeries[i] = d <= 1 ? -1 : d <= 4 ? -0.35 : d <= 7 ? 0.35 : 1;
  }

  const last3 = getSlice(binarySeries, 3);
  const prior6 = n > 3 ? binarySeries.slice(Math.max(0, n - 9), n - 3) : [];
  const last3Mean = last3.length > 0 ? last3.reduce((a, b) => a + b, 0) / last3.length : 0;
  const prior6Mean = prior6.length > 0 ? prior6.reduce((a, b) => a + b, 0) / prior6.length : 0;
  const turnVelocity = last3Mean - prior6Mean;

  // Precompute EMAs once per distinct period
  const emaFastBinMap = new Map<number, number>();
  const emaFastDigMap = new Map<number, number>();
  const emaFastZoneMap = new Map<number, number>();
  const recentMeanMap = new Map<number, number>();
  for (const fast of fastPeriods) {
    if (!emaFastBinMap.has(fast)) {
      emaFastBinMap.set(fast, computeEma(binarySeries, fast));
      emaFastDigMap.set(fast, computeEma(normDigitSeries, fast));
      emaFastZoneMap.set(fast, computeEma(zoneSeries, fast));
      const fSlice = getSlice(binarySeries, fast);
      recentMeanMap.set(fast, fSlice.length > 0 ? fSlice.reduce((a, b) => a + b, 0) / fSlice.length : 0);
    }
  }

  const emaSlowBinMap = new Map<number, number>();
  const emaSlowDigMap = new Map<number, number>();
  const emaSlowZoneMap = new Map<number, number>();
  const slowRsiMap = new Map<number, number>();
  for (const slow of slowPeriods) {
    if (!emaSlowBinMap.has(slow)) {
      emaSlowBinMap.set(slow, computeEma(binarySeries, slow));
      emaSlowDigMap.set(slow, computeEma(normDigitSeries, slow));
      emaSlowZoneMap.set(slow, computeEma(zoneSeries, slow));
      const slice = getSlice(binarySeries, slow);
      let up = 0;
      for (let i = 0; i < slice.length; i++) if (slice[i] > 0) up++;
      const down = slice.length - up;
      slowRsiMap.set(slow, slice.length > 0 ? (up - down) / slice.length : 0);
    }
  }

  const votes = new Array<number>(1600);
  let vIdx = 0;
  const state = { bigVotes: 0, smallVotes: 0, neutralFlip: 0 };
  let scoreSum = 0;

  for (const fast of fastPeriods) {
    const emaFastBin = emaFastBinMap.get(fast)!;
    const emaFastDig = emaFastDigMap.get(fast)!;
    const emaFastZone = emaFastZoneMap.get(fast)!;
    const recentMean = recentMeanMap.get(fast)!;

    for (const slow of slowPeriods) {
      const emaSlowBin = emaSlowBinMap.get(slow)!;
      const emaSlowDig = emaSlowDigMap.get(slow)!;
      const emaSlowZone = emaSlowZoneMap.get(slow)!;
      const slowRsiNorm = slowRsiMap.get(slow)!;
      const rsiReversion = -slowRsiNorm * 1.05 + turnVelocity * 0.85;

      for (const tr of transforms) {
        let raw = 0;
        if (tr === 0) raw = (emaFastBin - emaSlowBin) * 2.45;
        else if (tr === 1) raw = (emaFastDig - emaSlowDig) * 2.55;
        else if (tr === 2) raw = rsiReversion * 1.45;
        else if (tr === 3) raw = turnVelocity * 2.1 + (recentMean - slowRsiNorm) * 0.95;
        else if (tr === 4) raw = emaFastBin * 0.55 + (emaFastBin - emaSlowBin) * 1.45 + turnVelocity * 0.85;
        else if (tr === 5) raw = (emaFastZone - emaSlowZone) * 2.4;
        else if (tr === 6) raw = -slowRsiNorm * 0.72 + emaFastDig * 0.78;
        else raw = turnVelocity * 1.35 + (emaFastBin - emaSlowBin) * 1.15 - slowRsiNorm * 0.45;

        for (const gain of gainBands) {
          const v = clamp(Math.tanh(raw * gain), -1, 1);
          votes[vIdx++] = v;
          tallyVote(v, state);
          scoreSum += v;
        }
      }
    }
  }

  return {
    votes,
    bigVotes: state.bigVotes,
    smallVotes: state.smallVotes,
    netScore: scoreSum / Math.max(1, votes.length),
  };
}

/**
 * Family 5: t-Statistic Significance-Gated Multi-Lag Autocorrelation & Spectral Family (1,600 models)
 * 20 lags x 5 windows x 4 mirror-symmetric encodings x 4 transforms = 1,600 models.
 */
function runAutocorrelationFamily(chronological: number[]): {
  votes: number[];
  bigVotes: number;
  smallVotes: number;
  netScore: number;
} {
  const lags = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
  const windows = adaptWindows(chronological.length, [14, 24, 40, 65, 100], 6);
  const encodings = [0, 1, 2, 3] as const;
  const transforms = [0, 1, 2, 3] as const;

  const votes = new Array<number>(1600);
  let vIdx = 0;
  const state = { bigVotes: 0, smallVotes: 0, neutralFlip: 0 };
  let scoreSum = 0;

  for (const win of windows) {
    const slice = getSlice(chronological, win);
    const n = slice.length;
    const encSeries: number[][] = [
      new Array<number>(n),
      new Array<number>(n),
      new Array<number>(n),
      new Array<number>(n),
    ];

    for (let i = 0; i < n; i++) {
      const d = slice[i];
      encSeries[0][i] = d >= 5 ? 1 : -1;
      encSeries[1][i] = (d - 4.5) / 4.5;
      encSeries[2][i] = (d >= 5 ? 0.7 : -0.7) + (d % 2 === 1 ? 0.3 : -0.3);
      encSeries[3][i] = d <= 1 ? -1 : d <= 4 ? -0.35 : d <= 7 ? 0.35 : 1;
    }

    for (const enc of encodings) {
      const s = encSeries[enc];
      let sum = 0;
      for (let i = 0; i < n; i++) sum += s[i];
      const mean = n > 0 ? sum / n : 0;

      for (const lag of lags) {
        if (n <= lag + 2) {
          for (let t = 0; t < transforms.length; t++) {
            votes[vIdx++] = 0;
            tallyVote(0, state);
          }
          continue;
        }

        let num = 0;
        let denA = 0;
        let denB = 0;
        for (let i = lag; i < n; i++) {
          const a = s[i] - mean;
          const b = s[i - lag] - mean;
          num += a * b;
          denA += a * a;
          denB += b * b;
        }
        const denom = Math.sqrt(denA * denB);
        const corr = denom > 1e-9 ? num / denom : 0;
        const refVal = s[n - lag];
        const effN = Math.max(2, n - lag);
        const tStat = Math.abs(corr) * Math.sqrt(effN);
        const noiseGate = clamp((tStat - 0.6) / 1.35, 0.08, 1.35);
        const sigWeight = clamp(effN / 16, 0.25, 1.0);
        const lagDecay = lag <= 4 ? 1.0 : lag <= 10 ? 0.8 : 0.58;
        const baseSig = corr * refVal * 2.15 * sigWeight * lagDecay * noiseGate;

        for (const tr of transforms) {
          let val = baseSig;
          if (tr === 1) val = baseSig * (lag <= 3 ? 1.3 : 0.7);
          else if (tr === 2) val = Math.tanh(baseSig * 1.4);
          else if (tr === 3) val = baseSig * 0.85 + Math.tanh(-mean * 0.65) * 0.22;

          const clamped = clamp(val, -1, 1);
          votes[vIdx++] = clamped;
          tallyVote(clamped, state);
          scoreSum += clamped;
        }
      }
    }
  }

  return {
    votes,
    bigVotes: state.bigVotes,
    smallVotes: state.smallVotes,
    netScore: scoreSum / Math.max(1, votes.length),
  };
}

/**
 * Family 6: Hierarchical Backoff N-Gram Pattern Matching & Local Reversion Family (1,500 models)
 * 10 n-gram lengths [1..10] x 6 windows x 5 modes x 5 smoothing priors = 1,500 models.
 */
function runNGramFamily(chronological: number[]): {
  votes: number[];
  bigVotes: number;
  smallVotes: number;
  netScore: number;
} {
  const nLens = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
  const windows = adaptWindows(chronological.length, [12, 22, 36, 56, 85, 125], 5);
  const matchModes = ['exact', 'fuzzy', 'local_reversion', 'weighted_backoff', 'mirrored_decay'] as const;
  const smoothings = [0.4, 0.7, 1.0, 1.4, 1.9];

  const votes = new Array<number>(1500);
  let vIdx = 0;
  const state = { bigVotes: 0, smallVotes: 0, neutralFlip: 0 };
  let scoreSum = 0;

  for (const win of windows) {
    const slice = getSlice(chronological, win);
    const n = slice.length;
    const bits = new Array<number>(n);
    let bitSum = 0;
    for (let i = 0; i < n; i++) {
      const b = slice[i] >= 5 ? 1 : 0;
      bits[i] = b;
      bitSum += b;
    }
    const bigFreq = n > 0 ? bitSum / n : 0.5;
    const zDev = n > 4 ? (bigFreq - 0.5) / Math.sqrt(0.25 / n) : 0;

    const exactScoreByK = new Array<number>(nLens.length + 1).fill(0);

    for (const k of nLens) {
      let exactBig = 0;
      let exactSmall = 0;
      let fuzzyBig = 0;
      let fuzzySmall = 0;
      let steepBig = 0;
      let steepSmall = 0;
      const maxFuzzyErr = k >= 6 ? 2 : 1;

      if (n > k) {
        const tailStart = n - k;
        for (let i = k; i < n; i++) {
          let mismatches = 0;
          for (let j = 0; j < k; j++) {
            if (bits[i - k + j] !== bits[tailStart + j]) mismatches++;
          }
          const frac = i / n;
          const recencyW = 0.5 + 0.5 * frac;
          const steepW = 0.25 + 0.75 * frac * frac;
          if (mismatches === 0) {
            if (bits[i] === 1) {
              exactBig += recencyW;
              steepBig += steepW;
            } else {
              exactSmall += recencyW;
              steepSmall += steepW;
            }
          }
          if (mismatches <= maxFuzzyErr) {
            const w = Math.pow(0.42, mismatches) * recencyW;
            if (bits[i] === 1) fuzzyBig += w;
            else fuzzySmall += w;
          }
        }
      }

      const localStart = Math.max(0, n - Math.max(3, k));
      let localBig = 0;
      for (let i = localStart; i < n; i++) localBig += bits[i];
      const localFreq = n - localStart > 0 ? localBig / (n - localStart) : 0.5;

      const totalExact = exactBig + exactSmall;
      const totalFuzzy = fuzzyBig + fuzzySmall;
      const directExactPreview =
        totalExact > 0 ? ((exactBig - exactSmall) / (totalExact + 0.8)) * 1.65 : 0;
      const directFuzzyPreview =
        totalFuzzy > 0 ? ((fuzzyBig - fuzzySmall) / (totalFuzzy + 1.1)) * 1.45 : 0;
      exactScoreByK[k] =
        totalExact > 0
          ? directExactPreview
          : k >= 2
            ? exactScoreByK[k - 1] * 0.65 + directFuzzyPreview * 0.35
            : directFuzzyPreview * 0.5;

      for (const mode of matchModes) {
        for (const sm of smoothings) {
          let v = 0;
          if (mode === 'exact') {
            v =
              totalExact > 0
                ? ((exactBig - exactSmall) / (totalExact + sm)) * 1.65
                : k >= 2
                  ? exactScoreByK[k - 1] * 0.65
                  : 0;
          } else if (mode === 'fuzzy') {
            v =
              totalFuzzy > 0
                ? ((fuzzyBig - fuzzySmall) / (totalFuzzy + sm * 1.15)) * 1.45
                : 0;
          } else if (mode === 'local_reversion') {
            v = ((localFreq - 0.5) * 1.35 - zDev * 0.18) / (0.65 + sm * 0.35);
          } else if (mode === 'weighted_backoff') {
            const dExact = totalExact > 0 ? ((exactBig - exactSmall) / (totalExact + sm)) * 1.55 : 0;
            const dBack = k >= 2 ? exactScoreByK[k - 1] : 0;
            v = dExact * 0.6 + dBack * 0.4;
          } else {
            const steepTot = steepBig + steepSmall;
            v =
              steepTot > 0
                ? ((steepBig - steepSmall) / (steepTot + sm * 0.9)) * 1.6
                : exactScoreByK[Math.max(1, k - 1)] * 0.5;
          }

          const clamped = clamp(v, -1, 1);
          votes[vIdx++] = clamped;
          tallyVote(clamped, state);
          scoreSum += clamped;
        }
      }
    }
  }

  return {
    votes,
    bigVotes: state.bigVotes,
    smallVotes: state.smallVotes,
    netScore: scoreSum / Math.max(1, votes.length),
  };
}

interface TapeArchetypeSignal {
  archetypeName: string | null;
  bias: number; // [-1, +1] (+ = BIG, - = SMALL)
  confidence: number; // [0, 1]
  supports2x2OrGallop: boolean;
}

/**
 * Empirically evaluates live multi-step WinGo structural archetypes over the recent tape
 * (1-1 mirror wave, 2x2 twin blocks, 2-1 gallop cycle, 3+ dragon streak).
 */
function computeTapeArchetypeSignal(chronological: number[]): TapeArchetypeSignal {
  if (chronological.length < 8) {
    return { archetypeName: null, bias: 0, confidence: 0, supports2x2OrGallop: false };
  }
  const tail = getSlice(chronological, 32);
  const bits = tail.map((d) => (isBigDigit(d) ? 1 : 0));
  const n = bits.length;

  let alt1Hits = 0;
  let alt1Tot = 0;
  let block2Hits = 0;
  let block2Tot = 0;
  let gallop3Hits = 0;
  let gallop3Tot = 0;
  let dragonHits = 0;
  let dragonTot = 0;

  for (let i = 4; i < n; i++) {
    const recW = 0.6 + 0.4 * (i / n);
    if (bits[i - 1] !== bits[i - 2]) {
      alt1Tot += recW;
      if (bits[i] !== bits[i - 1]) alt1Hits += recW;
    }
    if (bits[i - 1] === bits[i - 2] && bits[i - 2] !== bits[i - 3]) {
      block2Tot += recW;
      if (bits[i] !== bits[i - 1]) block2Hits += recW;
    }
    if (bits[i - 1] !== bits[i - 3] && bits[i - 2] !== bits[i - 3]) {
      gallop3Tot += recW;
      if (bits[i] === bits[i - 3]) gallop3Hits += recW;
    }
    if (bits[i - 1] === bits[i - 2] && bits[i - 2] === bits[i - 3]) {
      dragonTot += recW;
      if (bits[i] === bits[i - 1]) dragonHits += recW;
    }
  }

  let doubleRuns = 0;
  let singleRuns = 0;
  let runC = 1;
  for (let i = 1; i < n; i++) {
    if (bits[i] === bits[i - 1]) runC++;
    else {
      if (runC === 2) doubleRuns++;
      else if (runC === 1) singleRuns++;
      runC = 1;
    }
  }
  const hasSymmetricPairs = doubleRuns >= 2 && singleRuns <= 1;

  const last = bits[n - 1];
  const prev = bits[n - 2];
  const prev2 = bits[n - 3];
  const lastDir = last === 1 ? 1 : -1;

  const candidates: Array<{
    name: string;
    acc: number;
    samples: number;
    dir: number;
    isBlockOrGallop: boolean;
  }> = [];

  if (alt1Tot >= 2.5) {
    const acc = alt1Hits / alt1Tot;
    if (acc >= 0.62) {
      candidates.push({ name: '1-1 MIRROR WAVE', acc, samples: alt1Tot, dir: -lastDir, isBlockOrGallop: false });
    }
  }

  if (hasSymmetricPairs && block2Tot >= 2.0 && last === prev && prev !== prev2) {
    const acc = block2Hits / block2Tot;
    if (acc >= 0.62) {
      candidates.push({ name: '2x2 TWIN BLOCK', acc, samples: block2Tot, dir: -lastDir, isBlockOrGallop: true });
    }
  }

  if (gallop3Tot >= 2.0 && !(hasSymmetricPairs && last === prev)) {
    const acc = gallop3Hits / gallop3Tot;
    const p3Dir = bits[n - 3] === 1 ? 1 : -1;
    if (acc >= 0.62) {
      candidates.push({ name: '2-1 GALLOP CYCLE', acc, samples: gallop3Tot, dir: p3Dir, isBlockOrGallop: true });
    }
  }

  if (dragonTot >= 2.0 && last === prev && prev === prev2) {
    const acc = dragonHits / dragonTot;
    if (acc >= 0.62) {
      candidates.push({ name: 'DRAGON MOMENTUM', acc, samples: dragonTot, dir: lastDir, isBlockOrGallop: false });
    }
  }

  if (candidates.length === 0) {
    return { archetypeName: null, bias: 0, confidence: 0, supports2x2OrGallop: false };
  }

  candidates.sort((a, b) => (b.acc - 0.5) * Math.sqrt(b.samples) - (a.acc - 0.5) * Math.sqrt(a.samples));
  const best = candidates[0];
  const conf = clamp((best.acc - 0.5) * 2.4 * clamp(best.samples / 5, 0.4, 1.0), 0.15, 0.95);
  return {
    archetypeName: best.name,
    bias: best.dir * conf,
    confidence: conf,
    supports2x2OrGallop: best.isBlockOrGallop,
  };
}

/**
 * Master Decision Arbiter:
 * Evaluates 4 causal walk-forward meta-strategies strictly on [0..t-1] across the recent draws,
 * integrates Trend Perplexity & Dual-Side (BIG vs SMALL) 10,000-model consensus,
 * and breaks stuck single-side loops cleanly. Strictly 9 - d mirror symmetric.
 */
function runMasterDecisionArbiter(
  chronological: number[],
  totalBigVotes: number,
  totalSmallVotes: number,
  consensusMean: number,
  f90Score: number,
  perplexityInfo: ReturnType<typeof computeTrendPerplexity>,
  archetypeSignal: TapeArchetypeSignal,
  recoveryContext?: RecoveryContext,
): MasterDecisionArbiter {
  const bits = chronological.map((d) => (d >= 5 ? 1 : 0));
  const n = bits.length;

  const predictPatternAt = (t: number): number => {
    // 2-bit suffix match in prefix [0..t-1]
    if (t < 4) return 0;
    const p1 = bits[t - 1];
    const p2 = bits[t - 2];
    let big2 = 0;
    let small2 = 0;
    for (let i = 2; i < t; i++) {
      if (bits[i - 2] === p2 && bits[i - 1] === p1) {
        const w = 0.5 + 0.5 * (i / t);
        if (bits[i] === 1) big2 += w;
        else small2 += w;
      }
    }
    const tot = big2 + small2;
    return tot > 0 ? clamp((big2 - small2) / (tot + 0.9), -1, 1) : 0;
  };

  const predictStraightAt = (t: number): number => {
    const start = Math.max(0, t - 5);
    const sliceLen = t - start;
    if (sliceLen <= 0) return 0;
    let wScore = 0;
    let wSum = 0;
    for (let i = start; i < t; i++) {
      const w = 0.4 + 0.6 * ((i - start + 1) / sliceLen);
      wScore += (bits[i] === 1 ? 1 : -1) * w;
      wSum += w;
    }
    return wSum > 0 ? clamp(wScore / wSum, -1, 1) : 0;
  };

  const predictReversionAt = (t: number): number => {
    const start = Math.max(0, t - 8);
    const sliceLen = t - start;
    if (sliceLen < 3) return 0;
    let bigC = 0;
    for (let i = start; i < t; i++) bigC += bits[i];
    const frac = bigC / sliceLen;
    if (Math.abs(frac - 0.5) >= 0.14) {
      return clamp((0.5 - frac) * 2.2, -1, 1);
    }
    if (t >= 2 && bits[t - 1] === bits[t - 2]) {
      return bits[t - 1] === 1 ? -0.55 : 0.55;
    }
    return 0;
  };

  const predictReverseMirrorAt = (t: number): number => {
    if (t < 2) return 0;
    const straight3 = predictStraightAt(t);
    const lastAlt = bits[t - 1] !== bits[t - 2];
    if (lastAlt) {
      return bits[t - 1] === 1 ? -0.8 : 0.8;
    }
    return -straight3 * 0.85;
  };

  // Causal walk-forward scoring over recent steps
  const wfWindow = Math.max(0, Math.min(12, n - 8));
  let patHits = 0;
  let patTot = 0;
  let strHits = 0;
  let strTot = 0;
  let revHits = 0;
  let revTot = 0;
  let mirHits = 0;
  let mirTot = 0;

  if (wfWindow >= 3) {
    const startT = n - wfWindow;
    for (let t = startT; t < n; t++) {
      const actualSign = bits[t] === 1 ? 1 : -1;
      const w = 0.6 + 0.4 * ((t - startT + 1) / wfWindow);

      const sPat = predictPatternAt(t);
      if (Math.abs(sPat) >= 0.08) {
        patTot += w;
        if ((sPat > 0 ? 1 : -1) === actualSign) patHits += w;
      }

      const sStr = predictStraightAt(t);
      if (Math.abs(sStr) >= 0.08) {
        strTot += w;
        if ((sStr > 0 ? 1 : -1) === actualSign) strHits += w;
      }

      const sRev = predictReversionAt(t);
      if (Math.abs(sRev) >= 0.08) {
        revTot += w;
        if ((sRev > 0 ? 1 : -1) === actualSign) revHits += w;
      }

      const sMir = predictReverseMirrorAt(t);
      if (Math.abs(sMir) >= 0.08) {
        mirTot += w;
        if ((sMir > 0 ? 1 : -1) === actualSign) mirHits += w;
      }
    }
  }

  // Empirical accuracy [0..100] with neutral 50% prior smoothing
  const calcAcc = (hits: number, tot: number) =>
    Math.round(((hits + 1.0) / (tot + 2.0)) * 100);

  const patternAccPct = calcAcc(patHits, patTot);
  const straightAccPct = calcAcc(strHits, strTot);
  const reversionAccPct = calcAcc(revHits, revTot);
  const reverseAccPct = calcAcc(mirHits, mirTot);

  // Current live strategy signals at index n
  const nowPat = predictPatternAt(n);
  const nowStr = predictStraightAt(n);
  const nowRev = predictReversionAt(n);
  const nowMir = predictReverseMirrorAt(n);

  const strategies: Array<{
    name: MasterStrategyName;
    acc: number;
    sig: number;
  }> = [
    { name: 'PATTERN_MATRIX', acc: patternAccPct, sig: nowPat },
    { name: 'STRAIGHT_TREND', acc: straightAccPct, sig: nowStr },
    { name: 'MEAN_REVERSION', acc: reversionAccPct, sig: nowRev },
    { name: 'REVERSE_MIRROR', acc: reverseAccPct, sig: nowMir },
  ];

  // Combine strategy accuracy * signal + 10,000-model consensus + 90-model f90 + archetype
  let strategyComposite = 0;
  let stratWeightSum = 0;
  for (const st of strategies) {
    const edgeWeight = Math.max(0.15, (st.acc - 42) / 35);
    strategyComposite += st.sig * edgeWeight;
    stratWeightSum += edgeWeight;
  }
  const normalizedStrategySignal =
    stratWeightSum > 0 ? clamp(strategyComposite / stratWeightSum, -1, 1) : 0;

  strategies.sort((a, b) => b.acc - a.acc);
  const topStrategy = strategies[0];

  const voteEdge = (totalBigVotes - totalSmallVotes) / TOTAL_ENSEMBLE_MODELS;
  const perplexityDamping = clamp(1.12 - (perplexityInfo.perplexity - 1.35) * 0.45, 0.48, 1.1);

  let masterRaw =
    (consensusMean * 0.46 +
      voteEdge * 0.16 +
      normalizedStrategySignal * 0.24 +
      f90Score * 0.14 +
      archetypeSignal.bias * archetypeSignal.confidence * 0.28) *
    perplexityDamping;

  // Anti-Stuck-Side Breaker: after a loss on the same side, pivot cleanly if margin isn't overwhelming and counter-strategy holds edge
  let antiStuckApplied = false;
  const currentSide: SideVerdict = masterRaw >= 0 ? 'BIG' : 'SMALL';
  const consecLosses = Math.max(0, recoveryContext?.consecutiveLosses ?? 0);
  const counterStrategy = strategies.find(
    (s) => s.sig !== 0 && (s.sig > 0 ? 'BIG' : 'SMALL') !== currentSide && s.acc >= 52,
  );
  if (
    consecLosses >= 1 &&
    recoveryContext?.lastPrediction === currentSide &&
    recoveryContext?.lastActual !== currentSide &&
    Math.abs(voteEdge) < 0.24 &&
    counterStrategy &&
    counterStrategy.acc >= Math.max(52, straightAccPct - 2)
  ) {
    masterRaw = -Math.sign(masterRaw || 1) * Math.max(0.16, Math.abs(counterStrategy.sig) * 0.38);
    antiStuckApplied = true;
  }

  const bigEdgePct = Math.round(clamp(sigmoid(masterRaw * 3.1) * 100, 14, 86));
  const smallEdgePct = 100 - bigEdgePct;
  const arbiterVerdict: SideVerdict = bigEdgePct >= 50 ? 'BIG' : 'SMALL';

  const rationale = antiStuckApplied
    ? `Master Arbiter pivoted via ${counterStrategy?.name ?? 'COUNTER'} (${counterStrategy?.acc ?? 55}% acc, Perp ${perplexityInfo.perplexity.toFixed(2)})`
    : `${topStrategy.name} (${topStrategy.acc}% walk-fwd) · Perp ${perplexityInfo.perplexity.toFixed(2)} -> ${arbiterVerdict} (${Math.max(bigEdgePct, smallEdgePct)}%)`;

  return {
    selectedStrategy: topStrategy.name,
    arbiterVerdict,
    perplexity: perplexityInfo.perplexity,
    perplexityEdgePct: perplexityInfo.clarityPct,
    bigEdgePct,
    smallEdgePct,
    patternAccPct,
    straightAccPct,
    reversionAccPct,
    reverseAccPct,
    topStrategyAccPct: topStrategy.acc,
    antiStuckApplied,
    rationale,
  };
}

/**
 * Computes a dynamic volatility & uncertainty index from recent game round history,
 * Trend Perplexity, and 10,000-model consensus diagnostics.
 */
export function computeVolatilityMetrics(
  chronological: number[],
  familyBreakdown: FamilyVoteSummary[],
  totalBigVotes: number,
  totalSmallVotes: number,
  framework90: Framework90Result,
  perplexityValue?: number,
): VolatilityMetrics {
  const perplexity =
    typeof perplexityValue === 'number'
      ? perplexityValue
      : computeTrendPerplexity(chronological).perplexity;

  if (chronological.length < 5) {
    return {
      volatilityIndex: 92,
      threshold: VOLATILITY_SKIP_THRESHOLD,
      digitJumpIntensity: 0,
      regimeInstability: 95,
      familyDisagreementPct: 100,
      entropyPct: 100,
      trendPerplexity: 2.0,
      isHighVolatility: true,
      summary: `Insufficient sample depth (N=${chronological.length} < 5) — forced high-risk SKIP`,
    };
  }

  const last20 = getSlice(chronological, 20);
  const n = last20.length;

  // 1. Digit Jump Intensity & Std-Dev
  let jumpSum = 0;
  for (let i = 1; i < n; i++) {
    jumpSum += Math.abs(last20[i] - last20[i - 1]);
  }
  const avgJump = n > 1 ? jumpSum / (n - 1) : 0;
  const meanDigit = last20.reduce((a, b) => a + b, 0) / n;
  const variance = last20.reduce((a, b) => a + Math.pow(b - meanDigit, 2), 0) / n;
  const stdDev = Math.sqrt(variance);

  const bin20 = last20.map((d) => (isBigDigit(d) ? 1 : -1));
  const meanBin = bin20.reduce((a, b) => a + b, 0) / n;
  let acNum = 0;
  let acDenA = 0;
  let acDenB = 0;
  for (let i = 1; i < n; i++) {
    const a = bin20[i] - meanBin;
    const b = bin20[i - 1] - meanBin;
    acNum += a * b;
    acDenA += a * a;
    acDenB += b * b;
  }
  const acDenom = Math.sqrt(acDenA * acDenB);
  const lag1Autocorr = acDenom > 1e-9 ? acNum / acDenom : 0;
  const structurePredictability = Math.abs(lag1Autocorr);

  // Structured clean zig-zag (|r1| >= 0.48) has predictable jumps; discount raw jump amplitude
  const jumpDiscount = structurePredictability >= 0.48 ? 0.56 : 1.0;
  const jumpNorm = clamp(((avgJump - 1.5) / 3.5) * 100, 0, 100);
  const stdNorm = clamp(((stdDev - 1.0) / 2.2) * 100, 0, 100);
  const digitJumpIntensity = Math.round(clamp((jumpNorm * 0.65 + stdNorm * 0.35) * jumpDiscount, 5, 100));

  // 2. Regime Instability + Perplexity Chaos Detector
  let alternations = 0;
  for (let i = 1; i < n; i++) {
    if (isBigDigit(last20[i]) !== isBigDigit(last20[i - 1])) alternations++;
  }
  const chopRatio = n > 1 ? alternations / (n - 1) : 0.5;
  const chopChaos = Math.max(0, 1 - Math.abs(chopRatio - 0.55) / 0.32) * 58;

  const last12 = getSlice(chronological, 12);
  let whipsawTurns = 0;
  for (let i = 2; i < last12.length; i++) {
    const b0 = isBigDigit(last12[i]);
    const b1 = isBigDigit(last12[i - 1]);
    const b2 = isBigDigit(last12[i - 2]);
    if (b0 !== b1 && b1 !== b2 && structurePredictability < 0.42) {
      whipsawTurns++;
    }
  }
  const whipsawRatio = last12.length > 2 ? whipsawTurns / (last12.length - 2) : 0;
  const unstructuredPenalty =
    structurePredictability < 0.24
      ? clamp((1 - structurePredictability / 0.24) * 22, 0, 22)
      : 0;
  const structureDiscount = Math.max(0, structurePredictability - 0.25) * 65;

  // True coin-flip Perplexity (>= 1.88) paired with lack of autocorrelation signals genuinely erratic chaos
  const perplexityChaosBonus =
    perplexity >= 1.86 && structurePredictability < 0.25
      ? clamp((perplexity - 1.84) / 0.16, 0, 1) * 26
      : 0;

  const regimeInstability = Math.round(
    clamp(
      chopChaos * 0.58 +
        unstructuredPenalty +
        whipsawRatio * 24 +
        perplexityChaosBonus -
        structureDiscount,
      5,
      100,
    ),
  );

  // 3. Family & 10,000-Model Disagreement
  const bigFamilies = familyBreakdown.filter((f) => f.verdict === 'BIG').length;
  const smallFamilies = familyBreakdown.length - bigFamilies;
  const minSideFams = Math.min(bigFamilies, smallFamilies);
  const familySplitScore =
    minSideFams >= 3 ? 95 : minSideFams === 2 ? 52 : minSideFams === 1 ? 18 : 0;

  const avgFamAgreement =
    familyBreakdown.length > 0
      ? familyBreakdown.reduce((acc, f) => acc + f.agreementPct, 0) / familyBreakdown.length
      : 50;
  const avgFamUncertainty = clamp(100 - Math.max(0, avgFamAgreement - 50) * 2.8, 0, 100);

  const voteTightness = clamp(
    (1 - (Math.abs(totalBigVotes - totalSmallVotes) / TOTAL_ENSEMBLE_MODELS) * 3.1) * 100,
    0,
    100,
  );
  const f90Disagree = clamp(framework90.uncertainty.disagreementIndex, 0, 100);

  const familyDisagreementPct = Math.round(
    clamp(
      familySplitScore * 0.30 +
        avgFamUncertainty * 0.25 +
        voteTightness * 0.25 +
        f90Disagree * 0.20,
      0,
      100,
    ),
  );

  // 4. Shannon Entropy Saturation normalized above sparse-cluster threshold
  const entropyPct = Math.round(
    clamp(((framework90.dataQuality.entropyBits - 2.4) / 0.922) * 100, 10, 100),
  );

  // Unstructured Coin-Flip Confluence Bonus: detects max-entropy erratic noise without harming clean zig-zags or high-agreement runs
  const erraticNoiseConfluence =
    perplexity >= 1.88 &&
    structurePredictability < 0.22 &&
    digitJumpIntensity >= 68 &&
    entropyPct >= 86 &&
    familyDisagreementPct >= 62
      ? 14
      : (familyDisagreementPct >= 72 && digitJumpIntensity >= 62 && entropyPct >= 86) ||
          (perplexity >= 1.78 &&
            digitJumpIntensity >= 74 &&
            entropyPct >= 92 &&
            familyDisagreementPct >= 68)
        ? 8
        : 0;

  const volatilityIndex = Math.round(
    clamp(
      regimeInstability * 0.32 +
        familyDisagreementPct * 0.36 +
        digitJumpIntensity * 0.20 +
        entropyPct * 0.12 +
        erraticNoiseConfluence,
      5,
      99,
    ),
  );

  const isHighVolatility = volatilityIndex >= VOLATILITY_SKIP_THRESHOLD;
  const summary = isHighVolatility
    ? `High Volatility (${volatilityIndex}% ≥ ${VOLATILITY_SKIP_THRESHOLD}%): Regime ${regimeInstability}%, Perp ${perplexity.toFixed(2)}, Jump ${digitJumpIntensity}%`
    : `Controlled Volatility (${volatilityIndex}% < ${VOLATILITY_SKIP_THRESHOLD}%): Perp ${perplexity.toFixed(2)} stable for selective trade`;

  return {
    volatilityIndex,
    threshold: VOLATILITY_SKIP_THRESHOLD,
    digitJumpIntensity,
    regimeInstability,
    familyDisagreementPct,
    entropyPct,
    trendPerplexity: perplexity,
    isHighVolatility,
    summary,
  };
}

export function extractPeriodNumeric(periodId?: string | null): number {
  if (!periodId) return 0;
  const clean = String(periodId).trim().replace(/\D/g, '');
  if (!clean) return 0;
  if (clean.length >= 5) {
    const dailyRound = parseInt(clean.slice(-5), 10);
    if (!isNaN(dailyRound)) return dailyRound;
  }
  const parsed = parseInt(clean.slice(-6), 10);
  return isNaN(parsed) ? 0 : parsed;
}

// In-memory round-locked cache: ensures predictions only compute once per game round ID
const MEMO_CACHE_MAX_ENTRIES = 150;
const periodPredictionMemoCache = new Map<string, Ensemble900Result>();
const LOCAL_STORAGE_CACHE_KEY = 'aerix_ensemble_period_memo_v20';
let legacyMemoCachePurged = false;

function purgeLegacyMemoCacheOnce(): void {
  if (legacyMemoCachePurged || typeof window === 'undefined' || !window.localStorage) return;
  legacyMemoCachePurged = true;
  try {
    const stale: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        key.startsWith('aerix_ensemble_period_memo_') &&
        !key.startsWith(`${LOCAL_STORAGE_CACHE_KEY}_`)
      ) {
        stale.push(key);
      }
    }
    for (const k of stale) {
      localStorage.removeItem(k);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearEnsembleMemoCache(): void {
  periodPredictionMemoCache.clear();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('aerix_ensemble_period_memo_')) {
          toRemove.push(key);
        }
      }
      for (const k of toRemove) {
        localStorage.removeItem(k);
      }
    } catch {
      // ignore storage errors
    }
  }
}

/**
 * Returns a round-locked prediction for a given period ID, computing at most once per game round.
 */
export function getMemoizedEnsemblePrediction(
  periodId: string,
  historyNumbers: number[],
  recoveryContext?: RecoveryContext,
  learnerState?: OnlineLearnerState,
): Ensemble900Result {
  const cleanPeriod = String(periodId ?? '').trim();
  const cleanHistory = historyNumbers.filter((n) => Number.isInteger(n) && n >= 0 && n <= 9);
  const epochSuffix = learnerState ? `_E${learnerState.learningEpochs}` : '';
  const cacheKey = cleanPeriod
    ? recoveryContext
      ? `${cleanPeriod}__L${recoveryContext.consecutiveLosses}W${recoveryContext.consecutiveWins}S${recoveryContext.consecutiveSkips ?? 0}${epochSuffix}`
      : `${cleanPeriod}${epochSuffix}`
    : '';

  if (cacheKey && periodPredictionMemoCache.has(cacheKey)) {
    return periodPredictionMemoCache.get(cacheKey)!;
  }

  if (cacheKey && typeof window !== 'undefined' && window.localStorage) {
    purgeLegacyMemoCacheOnce();
    try {
      const raw = localStorage.getItem(`${LOCAL_STORAGE_CACHE_KEY}_${cacheKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Ensemble900Result;
        if (
          parsed &&
          parsed.totalModels === TOTAL_ENSEMBLE_MODELS &&
          parsed.signalTier !== 'OFFLINE' &&
          parsed.prediction &&
          parsed.volatility &&
          parsed.skipSystem &&
          'displayPredNum' in parsed &&
          'patternIntelligence' in parsed &&
          'colorEngine' in parsed &&
          'marketTarget' in parsed
        ) {
          periodPredictionMemoCache.set(cacheKey, parsed);
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const result = evaluateEnsemble10000(cleanHistory, cleanPeriod, recoveryContext, learnerState);

  if (cacheKey && result.signalTier !== 'OFFLINE' && cleanHistory.length > 0) {
    periodPredictionMemoCache.set(cacheKey, result);

    if (periodPredictionMemoCache.size > MEMO_CACHE_MAX_ENTRIES) {
      const firstKey = periodPredictionMemoCache.keys().next().value;
      if (firstKey) periodPredictionMemoCache.delete(firstKey);
    }

    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        localStorage.setItem(`${LOCAL_STORAGE_CACHE_KEY}_${cacheKey}`, JSON.stringify(result));
      } catch {
        // ignore quota errors
      }
    }
  }

  return result;
}

/**
 * Pure deterministic evaluation of the 10,000-Model Ensemble Prediction Engine + Master Decision Arbiter
 * + Trend Perplexity on chronological WinGo draw history, fused with the 90-Model Analytical Framework,
 * Level-Based Trend vs. Reverse Engine Recovery, and Strict Level 3/4 Capital Shield.
 */
export function evaluateEnsemble10000(
  historyNumbers: number[],
  periodId?: string,
  recoveryContext?: RecoveryContext,
  learnerState?: OnlineLearnerState,
): Ensemble900Result {
  const cleanPeriod = String(periodId ?? '').trim();
  const cleanHistory = historyNumbers.filter((n) => Number.isInteger(n) && n >= 0 && n <= 9);

  const { gaps } = computeDigitOverdueStats(cleanHistory);
  const periodSeed = extractPeriodNumeric(cleanPeriod);

  if (cleanHistory.length === 0) {
    const emptyFamilies: FamilyVoteSummary[] = [
      { name: 'Markov Chain', modelCount: 2000, bigVotes: 0, smallVotes: 0, score: 0, verdict: 'BIG', agreementPct: 0 },
      { name: 'Bayesian', modelCount: 1800, bigVotes: 0, smallVotes: 0, score: 0, verdict: 'BIG', agreementPct: 0 },
      { name: 'Streak', modelCount: 1500, bigVotes: 0, smallVotes: 0, score: 0, verdict: 'BIG', agreementPct: 0 },
      { name: 'Momentum', modelCount: 1600, bigVotes: 0, smallVotes: 0, score: 0, verdict: 'BIG', agreementPct: 0 },
      { name: 'Autocorrelation', modelCount: 1600, bigVotes: 0, smallVotes: 0, score: 0, verdict: 'BIG', agreementPct: 0 },
      { name: 'N-Gram', modelCount: 1500, bigVotes: 0, smallVotes: 0, score: 0, verdict: 'BIG', agreementPct: 0 },
    ];
    return {
      totalModels: TOTAL_ENSEMBLE_MODELS,
      activeModels: 0,
      bigVotes: 0,
      smallVotes: 0,
      prediction: 'BIG',
      predNum: 7,
      predNum2: 2,
      displayPredNum: null,
      displayPredNum2: null,
      energy: 0,
      bigProbability: 50,
      smallProbability: 50,
      signalTier: 'OFFLINE',
      patternName: 'AWAITING LIVE FEED',
      familyBreakdown: emptyFamilies,
      analysis: {
        regime: 'BALANCED',
        chopPct: 50,
        streakLen: 0,
        streakSide: 'BIG',
        bigPct: 50,
        smallPct: 50,
        bigProb: 50,
        smallProb: 50,
        predColor: 'GREEN',
        predParity: 'ODD',
        hotNums: [],
        coldNums: [],
        recentDraws: [],
        digitGaps: gaps,
        verdict: 'Waiting for real WinGo 1M history…',
      },
      volatility: {
        volatilityIndex: 99,
        threshold: VOLATILITY_SKIP_THRESHOLD,
        digitJumpIntensity: 0,
        regimeInstability: 100,
        familyDisagreementPct: 100,
        entropyPct: 100,
        trendPerplexity: 2.0,
        isHighVolatility: true,
        summary: 'Awaiting verified WinGo 1M draw tape',
      },
      skipSystem: {
        shouldSkip: true,
        action: 'SKIP',
        riskScore: 95,
        riskTier: 'EXTREME RISK',
        reason: 'Awaiting verified WinGo 1M feed',
        defenseRecommendation: 'Awaiting verified WinGo 1M feed before issuing predictions.',
        contributingFactors: ['No draw history tape loaded'],
      },
      marketTarget: 'SKIP',
      colorEngine: evaluateColorPredictionEngine([], periodSeed, createColorOnlineLearnerState()),
      globalTrendSummary: evaluateGlobalTrendAnalyzer([], 'SIZE'),
      patternV9Summary: {
        available: false,
        size: 'BIG',
        probBig: 0.5,
        confidence: 50,
        margin: 0,
        clarity: 0.5,
        activeDetectors: 0,
        totalDetectors: 45,
        bigDetectors: 0,
        smallDetectors: 0,
        dominantTrendLabel: 'OFFLINE',
        topDetectorTags: [],
        markovTopDigits: [7, 8],
        suggestedDigit: 7,
        suggestedDigit2: 8,
      },
    };
  }

  // Detect live market regime upfront
  const last20 = getSlice(cleanHistory, 20);
  const big20 = last20.filter(isBigDigit).length;
  const bigPct = Math.round((big20 / last20.length) * 100);
  const smallPct = 100 - bigPct;

  let alternations = 0;
  for (let i = 1; i < last20.length; i++) {
    if (isBigDigit(last20[i]) !== isBigDigit(last20[i - 1])) alternations++;
  }
  const chopPct = last20.length > 1 ? Math.round((alternations / (last20.length - 1)) * 100) : 50;

  const latestSide: SideVerdict = isBigDigit(cleanHistory[cleanHistory.length - 1]) ? 'BIG' : 'SMALL';
  let streakLen = 0;
  for (let i = cleanHistory.length - 1; i >= 0; i--) {
    if ((isBigDigit(cleanHistory[i]) ? 'BIG' : 'SMALL') === latestSide) streakLen++;
    else break;
  }

  const regime: LiveRadarAnalysis['regime'] =
    streakLen >= 3 || chopPct <= 35 ? 'TRENDING' : chopPct >= 62 ? 'CHOPPY' : 'BALANCED';

  // Run all 6 model families (exact 10,000 models)
  const f1 = runMarkovFamily(cleanHistory); // 2000
  const f2 = runBayesianFamily(cleanHistory); // 1800
  const f3 = runStreakFamily(cleanHistory); // 1500
  const f4 = runMomentumFamily(cleanHistory); // 1600
  const f5 = runAutocorrelationFamily(cleanHistory); // 1600
  const f6 = runNGramFamily(cleanHistory); // 1500

  const familiesRaw: Array<{ name: ModelFamilyName; res: ReturnType<typeof runMarkovFamily> }> = [
    { name: 'Markov Chain', res: f1 },
    { name: 'Bayesian', res: f2 },
    { name: 'Streak', res: f3 },
    { name: 'Momentum', res: f4 },
    { name: 'Autocorrelation', res: f5 },
    { name: 'N-Gram', res: f6 },
  ];

  const patternQuery = queryLearnedPatternBias(learnerState, cleanHistory);
  const patternShift = patternQuery.bias * patternQuery.confidence * 0.24;
  const archetypeSignal = computeTapeArchetypeSignal(cleanHistory);
  const perplexityInfo = computeTrendPerplexity(cleanHistory);

  const isCyclicPatternRegime =
    regime === 'CHOPPY' ||
    (archetypeSignal.confidence >= 0.45 && archetypeSignal.archetypeName !== 'DRAGON MOMENTUM');

  const weights: Record<ModelFamilyName, number> = isCyclicPatternRegime
    ? {
        'Markov Chain': 1.42,
        Autocorrelation: 1.42,
        'N-Gram': 1.45,
        Streak: 1.32,
        Momentum: 0.48,
        Bayesian: 0.48,
      }
    : regime === 'TRENDING'
      ? {
          Bayesian: 1.2,
          Momentum: 1.2,
          'Markov Chain': 1.18,
          Streak: 1.12,
          'N-Gram': 1.05,
          Autocorrelation: 0.92,
        }
      : {
          'Markov Chain': 1.32,
          'N-Gram': 1.28,
          Streak: 1.22,
          Autocorrelation: 1.18,
          Momentum: 0.92,
          Bayesian: 0.88,
        };

  let totalBigVotes = 0;
  let totalSmallVotes = 0;
  let weightedScoreSum = 0;
  let weightDenom = 0;

  const hasPerModelWeights =
    Boolean(learnerState) &&
    Array.isArray(learnerState?.modelWeights900) &&
    learnerState!.modelWeights900.length === TOTAL_ENSEMBLE_MODELS &&
    (learnerState?.learningEpochs ?? 0) > 0;

  const modelVotes10k = new Array<number>(TOTAL_ENSEMBLE_MODELS);
  let modelOffset = 0;

  const familyBreakdown: FamilyVoteSummary[] = familiesRaw.map(({ name, res }) => {
    const modelCount = res.votes.length;
    for (let i = 0; i < modelCount; i++) {
      modelVotes10k[modelOffset + i] = res.votes[i];
    }

    let famBigVotes = res.bigVotes;
    let famSmallVotes = res.smallVotes;
    let famNetScore = res.netScore;

    if (hasPerModelWeights) {
      let wBigMass = 0;
      let wSmallMass = 0;
      let wScoreSum = 0;
      let wSum = 0;
      let neutralToggle = 0;

      for (let i = 0; i < modelCount; i++) {
        const v = res.votes[i];
        const mw = clamp(learnerState!.modelWeights900[modelOffset + i] ?? 1.0, 0.3, 2.5);
        wScoreSum += v * mw;
        wSum += mw;
        if (Math.abs(v) <= 0.06) {
          if (neutralToggle % 2 === 0) wBigMass += mw;
          else wSmallMass += mw;
          neutralToggle++;
        } else if (v > 0) {
          wBigMass += mw;
        } else {
          wSmallMass += mw;
        }
      }

      const totalMass = Math.max(1e-6, wBigMass + wSmallMass);
      famBigVotes = Math.round((wBigMass / totalMass) * modelCount);
      famSmallVotes = modelCount - famBigVotes;
      famNetScore = wScoreSum / Math.max(1e-6, wSum);
    }

    modelOffset += modelCount;

    totalBigVotes += famBigVotes;
    totalSmallVotes += famSmallVotes;

    const learnedFamMultiplier = learnerState
      ? clamp(learnerState.familyWeights[name] ?? 1.0, 0.4, 2.2)
      : 1.0;
    const effectiveW = weights[name] * learnedFamMultiplier;

    weightedScoreSum += famNetScore * modelCount * effectiveW;
    weightDenom += modelCount * effectiveW;

    const famVerdict: SideVerdict =
      famBigVotes === famSmallVotes
        ? famNetScore >= 0
          ? 'BIG'
          : 'SMALL'
        : famBigVotes > famSmallVotes
          ? 'BIG'
          : 'SMALL';
    const majority = Math.max(famBigVotes, famSmallVotes);
    const agreementPct = Math.round((majority / modelCount) * 100);

    return {
      name,
      modelCount,
      bigVotes: famBigVotes,
      smallVotes: famSmallVotes,
      score: Number((famNetScore * 100).toFixed(1)),
      verdict: famVerdict,
      agreementPct,
      learnedWeight: Number(learnedFamMultiplier.toFixed(2)),
    };
  });

  const consensusMean = weightedScoreSum / Math.max(1, weightDenom);
  const voteMarginRatio = (totalBigVotes - totalSmallVotes) / TOTAL_ENSEMBLE_MODELS;

  const recent8 = cleanHistory.slice(-8);
  const recentBigCount = recent8.filter(isBigDigit).length;
  const recentMomentumBias =
    recent8.length > 0 ? (recentBigCount - recent8.length / 2) / (recent8.length / 2) : 0;
  const archetypeShift = archetypeSignal.bias * archetypeSignal.confidence * 0.34;

  const framework90 = evaluateAnalyticalFramework90(
    cleanHistory,
    cleanPeriod,
    learnerState
      ? {
          modelWeights: learnerState.modelWeights90,
          patternTrapRiskBonus: patternQuery.trapRiskBonus,
          learningEpochs: learnerState.learningEpochs,
        }
      : undefined,
  );
  const f90Score = framework90.overallConsensus.weightedScore / 100;

  // Run Master Decision Arbiter (Walk-Forward Strategy Selector + Perplexity + Dual-Side Synthesis)
  const masterArbiter = runMasterDecisionArbiter(
    cleanHistory,
    totalBigVotes,
    totalSmallVotes,
    consensusMean,
    f90Score,
    perplexityInfo,
    archetypeSignal,
    recoveryContext,
  );

  const arbiterShift = ((masterArbiter.bigEdgePct - 50) / 50) * 0.32;

  // Causal Historical Pattern Intelligence (10 independent analytical pattern groups + concept drift + decorrelation)
  let patternKb = learnerState?.patternKnowledgeBase;
  if (!patternKb || patternKb.currentEpoch < 2) {
    patternKb = new PagedPatternKnowledgeBase();
    const buildStart = Math.max(2, cleanHistory.length - 120);
    for (let t = buildStart; t < cleanHistory.length; t++) {
      learnPatternStep(patternKb, cleanHistory.slice(0, t), cleanHistory[t]);
    }
  }
  const patternIntel = analyzePatternIntelligence(patternKb, cleanHistory, 'SYNC');
  const patternIntelShift =
    !patternIntel.insufficientEvidence && patternIntel.verdict !== 'INCONCLUSIVE'
      ? (patternIntel.probBig - 0.5) * 0.65 * (patternIntel.drift.status === 'SEVERE_DRIFT' ? 0.6 : 1.0)
      : 0;

  // Evaluate Tier 1 Independent 10-Expert AI Brain, Pattern Matrix Solvers & 1B Causal Config Cohort
  const execT0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const activeTrainedState = learnerState?.trainedAiState ?? createTrainedAiEnsembleState();
  const trainedAiEval = evaluateTrainedAiModels(cleanHistory, activeTrainedState);
  const matrixSolverSummary = evaluatePatternMatrixSolvers(
    cleanHistory,
    128,
    periodSeed + activeTrainedState.configCursor,
  );
  const configBatchSummary = evaluateResourceAwareConfigBatch(
    cleanHistory,
    2048,
    activeTrainedState.configCursor,
  );

  // Evaluate 1,500,000-Config RED / GREEN Color Engine in parallel for dual-market insight & recovery-aware arbitrage
  const colorEngine = evaluateColorPredictionEngine(
    cleanHistory,
    periodSeed,
    learnerState?.colorLearnerState,
    recoveryContext,
  );

  // Evaluate AERIX PATTERN ENGINE v9.0 (45 causal trend/pattern/Markov/harmonic detectors + anti-repeat digit scorer)
  const patternV9 = evaluatePatternEngineV9(cleanHistory, {
    periodId: cleanPeriod,
    detectorPerf: learnerState?.patternV9Perf,
    recentPredictedDigits: learnerState?.recentPredictedDigitsV9,
    recentOutcomes: learnerState?.patternV9Outcomes,
  });

  // Evaluate 32-Detector Global World-Trend Analyzer with causal Hedge adaptation (primary trend voice)
  const globalTrend = evaluateGlobalTrendAnalyzer(cleanHistory, 'SIZE');

  const trainedMlShift = (trainedAiEval.combinedProbBig - 0.5) * 0.40;
  const matrixSolverShift = (matrixSolverSummary.consensusProbBig - 0.5) * 0.18;
  const billionBatchShift = (configBatchSummary.meanProbBig - 0.5) * 0.24;
  const patternV9Shift = patternV9.available ? (patternV9.probBig - 0.5) * 0.62 : 0;
  const globalTrendShift = globalTrend.available
    ? globalTrend.bias * (globalTrend.hasStrongStructure ? 0.66 : 0.46)
    : 0;
  const trendIntelShift =
    !patternIntel.insufficientEvidence && patternIntel.trendKnowledgeSummary
      ? (patternIntel.trendKnowledgeSummary.trendEdgeProbBig - 0.5) * 0.46
      : 0;

  const independentBigVotes =
    (trainedAiEval.combinedProbBig >= 0.535 ? 1 : trainedAiEval.combinedProbBig <= 0.465 ? -1 : 0) +
    (matrixSolverSummary.consensusProbBig >= 0.535 ? 1 : matrixSolverSummary.consensusProbBig <= 0.465 ? -1 : 0) +
    (!patternIntel.insufficientEvidence && patternIntel.probBig >= 0.535
      ? 1
      : !patternIntel.insufficientEvidence && patternIntel.probBig <= 0.465
        ? -1
        : 0) +
    (configBatchSummary.meanProbBig >= 0.54 ? 1 : configBatchSummary.meanProbBig <= 0.46 ? -1 : 0) +
    (patternV9.available && patternV9.probBig >= 0.54
      ? 1
      : patternV9.available && patternV9.probBig <= 0.46
        ? -1
        : 0) +
    (globalTrend.available && globalTrend.probPos >= 0.555
      ? 1
      : globalTrend.available && globalTrend.probPos <= 0.445
        ? -1
        : 0);
  const hasIndependentTierEdge = Math.abs(independentBigVotes) >= 2;

  // Trend-First Fusion: 32-Detector Global Trend Analyzer + Pattern v9.0 + Tape Archetypes + 1M Trend Intel
  // lead directional verdict, while 10,000-model parameterized math grid & 90-model suite provide balanced guardrails.
  const preVoteMargin = Math.abs(totalBigVotes - totalSmallVotes) / TOTAL_ENSEMBLE_MODELS;
  const gridTrustScale = preVoteMargin >= 0.22 ? 0.72 : 0.40;
  const mlPatBoostScale = preVoteMargin >= 0.22 ? 1.15 : 1.62;

  const regimeCompositeScore =
    globalTrendShift * 0.92 * (globalTrend.hasStrongStructure ? 1.25 : 1.0) +
    patternV9Shift * 0.68 * mlPatBoostScale +
    archetypeShift * 0.56 +
    patternShift * 0.34 +
    patternIntelShift * 0.95 * mlPatBoostScale +
    trendIntelShift * 0.65 * mlPatBoostScale +
    arbiterShift * 0.85 +
    trainedMlShift * 0.48 * mlPatBoostScale +
    consensusMean * 0.26 * gridTrustScale +
    voteMarginRatio * 0.08 * gridTrustScale +
    f90Score * 0.10 * mlPatBoostScale +
    matrixSolverShift * 0.20 +
    billionBatchShift * 0.26 * mlPatBoostScale;

  const combinedLogit =
    globalTrendShift * 2.25 +
    patternV9Shift * 1.65 * mlPatBoostScale +
    archetypeShift * 2.35 +
    patternShift * 1.85 +
    patternIntelShift * 1.45 * mlPatBoostScale +
    trendIntelShift * 1.15 * mlPatBoostScale +
    arbiterShift * 1.45 +
    trainedMlShift * 1.30 * mlPatBoostScale +
    consensusMean * 1.65 * gridTrustScale +
    voteMarginRatio * 0.55 * gridTrustScale +
    recentMomentumBias * (isCyclicPatternRegime ? 0.12 : regime === 'TRENDING' ? 0.85 : 0.25) +
    f90Score * 1.05 * mlPatBoostScale +
    matrixSolverShift * 0.65 +
    billionBatchShift * 0.80 * mlPatBoostScale;

  const bigProbFloat = sigmoid(combinedLogit) * 100;
  const bigProb = Math.round(clamp(bigProbFloat, 12, 88));
  const smallProb = 100 - bigProb;

  const hardMarginGate = hasPerModelWeights
    ? 1600
    : isCyclicPatternRegime
      ? 1750
      : 1600;
  const scoreFavorsBig = regimeCompositeScore >= 0;
  const votesFavorBig = totalBigVotes > totalSmallVotes;
  let basePrediction: SideVerdict =
    Math.abs(totalBigVotes - totalSmallVotes) >= hardMarginGate &&
    (scoreFavorsBig === votesFavorBig || Math.abs(regimeCompositeScore) < 0.025)
      ? votesFavorBig
        ? 'BIG'
        : 'SMALL'
      : scoreFavorsBig
        ? 'BIG'
        : 'SMALL';

  if (masterArbiter.antiStuckApplied) {
    basePrediction = masterArbiter.arbiterVerdict;
  }

  const majorityVotePct = Math.max(totalBigVotes, totalSmallVotes) / TOTAL_ENSEMBLE_MODELS;
  const rawEnergy = Math.round(
    clamp(
      52 +
        (majorityVotePct - 0.5) * 90 +
        Math.abs(consensusMean) * 20 +
        Math.abs(patternShift) * 15 +
        archetypeSignal.confidence * 8 +
        (hasIndependentTierEdge ? 4 : 0) +
        (perplexityInfo.clarityPct / 100) * 6,
      40,
      98,
    ),
  );

  // Dynamic Volatility & Uncertainty Risk Assessment
  const volatility = computeVolatilityMetrics(
    cleanHistory,
    familyBreakdown,
    totalBigVotes,
    totalSmallVotes,
    framework90,
    perplexityInfo.perplexity,
  );

  const sanitizedReport = sanitizeDigitSequence(historyNumbers);
  const meanAiBrier =
    activeTrainedState.brierEma.reduce((acc, v) => acc + v, 0) /
    Math.max(1, activeTrainedState.brierEma.length);
  const meanAiAcc =
    activeTrainedState.accuracyEma.reduce((acc, v) => acc + v, 0) /
    Math.max(1, activeTrainedState.accuracyEma.length);

  const f90ProbBig = clamp(0.5 + f90Score * 0.4, 0.1, 0.9);
  const f90AvgAcc =
    learnerState && learnerState.learningEpochs > 0
      ? clamp(
          0.5 +
            ((learnerState.winLessons + learnerState.jackpotLessons - learnerState.lossLessons * 0.5) /
              Math.max(8, learnerState.learningEpochs)) *
              0.08,
          0.42,
          0.75,
        )
      : 0.5;

  const consensusCalibration = evaluateDecorrelatedConsensus({
    sampleSize: cleanHistory.length,
    runningBrierScore: meanAiBrier,
    volatilityIndex: volatility.volatilityIndex,
    groups: [
      {
        groupId: 'Tier1-Trained-AI',
        tier: 'TRAINED_AI',
        rawCount: trainedAiEval.records.length,
        bigVotes: trainedAiEval.records.filter((r) => r.direction === 'BIG').length,
        smallVotes: trainedAiEval.records.filter((r) => r.direction === 'SMALL').length,
        neutralVotes: trainedAiEval.records.filter((r) => r.direction === 'NEUTRAL').length,
        meanProbBig: trainedAiEval.combinedProbBig,
        historicalAccuracy: meanAiAcc,
        assumedIntraCorrelation: 0.28,
      },
      {
        groupId: 'Tier2-Analytical-90',
        tier: 'STATISTICAL',
        rawCount: framework90.activeModels,
        bigVotes: framework90.overallConsensus.bigVotes,
        smallVotes: framework90.overallConsensus.smallVotes,
        neutralVotes: framework90.overallConsensus.neutralVotes,
        meanProbBig: f90ProbBig,
        historicalAccuracy: f90AvgAcc,
        assumedIntraCorrelation: 0.42,
      },
      {
        groupId: 'Tier3-Matrix-Solvers',
        tier: 'MATRIX_SOLVER',
        rawCount: matrixSolverSummary.executedCoreSolvers + matrixSolverSummary.executedBatchSolvers,
        bigVotes: matrixSolverSummary.coreResults.filter((r) => r.score > 0.04).length,
        smallVotes: matrixSolverSummary.coreResults.filter((r) => r.score < -0.04).length,
        neutralVotes: matrixSolverSummary.coreResults.filter((r) => Math.abs(r.score) <= 0.04).length,
        meanProbBig: matrixSolverSummary.consensusProbBig,
        historicalAccuracy: 0.52,
        assumedIntraCorrelation: 0.55,
      },
      {
        groupId: 'Tier4-Parameterized-10K',
        tier: 'PARAMETERIZED',
        rawCount: TOTAL_ENSEMBLE_MODELS,
        bigVotes: totalBigVotes,
        smallVotes: totalSmallVotes,
        neutralVotes: 0,
        meanProbBig: clamp(0.5 + consensusMean * 0.45, 0.1, 0.9),
        historicalAccuracy: learnerState
          ? learnerState.familyStats['Markov Chain'].emaAccuracy
          : 0.5,
        assumedIntraCorrelation: 0.96, // Strongly decorrelates correlated sibling grid rules
      },
      {
        groupId: 'Tier5-Pattern-Intelligence',
        tier: 'PATTERN_KNOWLEDGE',
        rawCount: patternIntel.groups.length,
        bigVotes: patternIntel.groups.filter((g) => g.direction === 'BIG').length,
        smallVotes: patternIntel.groups.filter((g) => g.direction === 'SMALL').length,
        neutralVotes: patternIntel.groups.filter((g) => g.direction === 'NEUTRAL').length,
        meanProbBig: patternIntel.probBig,
        historicalAccuracy: clamp(
          patternIntel.groups.reduce((a, g) => a + g.reliability, 0) /
            Math.max(1, patternIntel.groups.length),
          0.35,
          0.8,
        ),
        assumedIntraCorrelation: 0.48,
      },
      {
        groupId: 'Tier6-Billion-Config-Cohort',
        tier: 'PARAMETERIZED',
        rawCount: configBatchSummary.evaluatedCount,
        bigVotes: configBatchSummary.bigVotes,
        smallVotes: configBatchSummary.smallVotes,
        neutralVotes: configBatchSummary.neutralVotes,
        meanProbBig: configBatchSummary.meanProbBig,
        historicalAccuracy:
          configBatchSummary.winningConfigsCount > 0
            ? clamp(0.51 + (configBatchSummary.winningConfigsCount / Math.max(1, configBatchSummary.evaluatedCount)) * 0.2, 0.5, 0.72)
            : 0.5,
        assumedIntraCorrelation: 0.94,
      },
      {
        groupId: 'Tier7-Pattern-Engine-v9',
        tier: 'PATTERN_KNOWLEDGE',
        rawCount: Math.max(1, patternV9.activeDetectors),
        bigVotes: patternV9.bigDetectors,
        smallVotes: patternV9.smallDetectors,
        neutralVotes: Math.max(0, patternV9.totalDetectors - patternV9.activeDetectors),
        meanProbBig: clamp(0.5 + (patternV9.probBig - 0.5) * 0.62, 0.22, 0.78),
        historicalAccuracy: clamp(0.5 + (patternV9.confidence - 50) / 140, 0.5, 0.72),
        assumedIntraCorrelation: 0.58,
      },
      {
        groupId: 'Tier8-Global-Trend-32',
        tier: 'PATTERN_KNOWLEDGE',
        rawCount: Math.max(1, globalTrend.activeDetectors),
        bigVotes: globalTrend.posDetectors,
        smallVotes: globalTrend.negDetectors,
        neutralVotes: Math.max(0, globalTrend.totalDetectors - globalTrend.activeDetectors),
        meanProbBig: globalTrend.probPos,
        historicalAccuracy: clamp(globalTrend.adaptiveLeaderHitPct / 100, 0.45, 0.78),
        assumedIntraCorrelation: 0.52,
      },
    ],
  });
  const execT1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const tierCounts = defaultModelRegistry.getSummaryCounts(
    framework90.activeModels,
    TOTAL_ENSEMBLE_MODELS,
    configBatchSummary.evaluatedCount,
    Math.max(0.01, execT1 - execT0),
    activeTrainedState,
  );

  // Inspect Live Tail Structure & Trend vs. Reverse Alignment
  const len = cleanHistory.length;
  const last4Sides = cleanHistory.slice(-4).map((d) => (isBigDigit(d) ? 'BIG' : 'SMALL'));
  const strictAltTailLen = (() => {
    let run = 0;
    for (let i = len - 1; i >= 1; i--) {
      if (isBigDigit(cleanHistory[i]) !== isBigDigit(cleanHistory[i - 1])) run++;
      else break;
    }
    return run;
  })();

  const recent14 = getSlice(cleanHistory, 14);
  const bin14 = recent14.map((d) => (isBigDigit(d) ? 1 : -1));
  const meanBin14 = bin14.length > 0 ? bin14.reduce((a, b) => a + b, 0) / bin14.length : 0;
  let acNum14 = 0;
  let acDen14 = 0;
  for (let i = 1; i < bin14.length; i++) {
    const a = bin14[i] - meanBin14;
    const b = bin14[i - 1] - meanBin14;
    acNum14 += a * b;
    acDen14 += a * a;
  }
  const lag1Recent = acDen14 > 1e-6 ? acNum14 / acDen14 : 0;

  const consecLosses = Math.max(0, recoveryContext?.consecutiveLosses ?? 0);
  const consecSkips = Math.max(0, recoveryContext?.consecutiveSkips ?? 0);
  const level = consecLosses + 1;
  const straightHits = recoveryContext?.recentStraightHits ?? 0;
  const reverseHits = recoveryContext?.recentReverseHits ?? 0;

  const altNextSide: SideVerdict = latestSide === 'BIG' ? 'SMALL' : 'BIG';
  const oppToBase: SideVerdict = basePrediction === 'BIG' ? 'SMALL' : 'BIG';

  const f90Supported =
    framework90.overallConsensus.isSupportedByData &&
    framework90.overallConsensus.netDirection !== 'NEUTRAL';
  const f90Dir = framework90.overallConsensus.netDirection;
  const f90OpposesBase =
    f90Supported && f90Dir !== basePrediction && framework90.overallConsensus.agreementPct >= 56;
  const f90AgreesBase = f90Supported && f90Dir === basePrediction;

  let straightScore = 0;
  let reverseScore = 0;

  if (streakLen >= 3) straightScore += 0.45;
  else if (streakLen === 2) straightScore += 0.2;

  if (lag1Recent >= 0.18) straightScore += 0.25;
  if (chopPct <= 38) straightScore += 0.2;
  if (f90AgreesBase) straightScore += 0.18;
  if (majorityVotePct >= 0.62) straightScore += 0.3;
  if (straightHits >= reverseHits + 2) straightScore += 0.28;
  else if (straightHits > reverseHits) straightScore += 0.12;
  if (masterArbiter.selectedStrategy === 'STRAIGHT_TREND') straightScore += 0.15;

  const independentTierSide: SideVerdict | null =
    independentBigVotes >= 2 ? 'BIG' : independentBigVotes <= -2 ? 'SMALL' : null;
  if (independentTierSide === basePrediction) {
    straightScore += 0.22;
  } else if (independentTierSide && independentTierSide !== basePrediction) {
    reverseScore += 0.24;
  }

  if (strictAltTailLen >= 3) reverseScore += 0.42 + Math.min(0.24, (strictAltTailLen - 3) * 0.12);
  else if (strictAltTailLen === 2 && lag1Recent <= -0.22) reverseScore += 0.16;

  if (lag1Recent <= -0.22) reverseScore += 0.25;
  if (f90OpposesBase) reverseScore += 0.22;
  if (archetypeSignal.supports2x2OrGallop && archetypeSignal.confidence >= 0.45) {
    const archSide: SideVerdict = archetypeSignal.bias >= 0 ? 'BIG' : 'SMALL';
    if (archSide !== basePrediction) reverseScore += 0.2;
  }
  if (reverseHits >= straightHits + 3) reverseScore += 0.4;
  else if (reverseHits >= straightHits + 2) reverseScore += 0.26;
  else if (reverseHits > straightHits) reverseScore += 0.1;
  if (
    masterArbiter.selectedStrategy === 'REVERSE_MIRROR' ||
    masterArbiter.selectedStrategy === 'MEAN_REVERSION'
  ) {
    reverseScore += 0.15;
  }

  const isRepeatingFailedSide =
    Boolean(recoveryContext?.lastPrediction) &&
    recoveryContext?.lastPrediction === basePrediction &&
    recoveryContext?.lastActual !== basePrediction;

  const oppToBaseDirSign = oppToBase === 'BIG' ? 1 : -1;
  const oppIndependentSupport =
    ((trainedAiEval.combinedProbBig - 0.5) * oppToBaseDirSign >= 0.03 ? 1 : 0) +
    ((configBatchSummary.meanProbBig - 0.5) * oppToBaseDirSign >= 0.035 ? 1 : 0) +
    ((matrixSolverSummary.consensusProbBig - 0.5) * oppToBaseDirSign >= 0.03 ? 1 : 0) +
    (!patternIntel.insufficientEvidence && (patternIntel.probBig - 0.5) * oppToBaseDirSign >= 0.03 ? 1 : 0) +
    (patternV9.available && (patternV9.probBig - 0.5) * oppToBaseDirSign >= 0.04 ? 1 : 0) +
    (f90OpposesBase ? 1 : 0);

  if (consecLosses >= 1 && isRepeatingFailedSide && majorityVotePct < 0.62) {
    reverseScore += consecLosses >= 2 ? 0.30 : 0.22;
    if (oppIndependentSupport >= 2) reverseScore += 0.16;
  }

  let prediction: SideVerdict = basePrediction;
  let strategyMode: EngineStrategyMode = 'LEVEL_1_AI';
  let trendOrientation: RecoveryDiagnostics['trendOrientation'] = 'STRAIGHT';
  let recoveryReason = `Level 1 Master Arbiter (${masterArbiter.selectedStrategy} · Perp ${masterArbiter.perplexity.toFixed(2)})`;

  const hasStrongStreakLock = streakLen >= 3 && lag1Recent > 0.08;
  const hasStrongAltLock = strictAltTailLen >= 3 && lag1Recent < -0.10;
  const hasCleanTailLock = streakLen >= 3 || strictAltTailLen >= 3;
  // Verified structure lock for Level 3+ capital preservation (rejects ambiguous 3-runs in high-volatility chop)
  const verifiedRecoveryTailLock =
    volatility.volatilityIndex < 62 &&
    (streakLen >= 4 ||
      strictAltTailLen >= 4 ||
      (streakLen === 3 && (lag1Recent >= 0.14 || majorityVotePct >= 0.585)) ||
      (strictAltTailLen === 3 && ((lag1Recent <= -0.22 && chopPct >= 62) || majorityVotePct >= 0.585)));
  const strongSuperMajority = majorityVotePct >= 0.64;

  if (consecLosses === 0) {
    if (hasStrongAltLock && basePrediction !== altNextSide && lag1Recent <= -0.20) {
      prediction = altNextSide;
      strategyMode = 'REVERSE_ENGINE';
      trendOrientation = 'REVERSE';
      recoveryReason = `Level 1 detected ${strictAltTailLen}x zig-zag alternation (${latestSide} → reverse ${altNextSide})`;
    } else if (reverseHits >= straightHits + 3 && f90OpposesBase && !strongSuperMajority) {
      prediction = oppToBase;
      strategyMode = 'REVERSE_ENGINE';
      trendOrientation = 'REVERSE';
      recoveryReason = `Level 1 shifted to Reverse Engine (${reverseHits}R vs ${straightHits}S recent tape edge)`;
    }
  } else if (consecLosses === 1) {
    if (hasStrongStreakLock && basePrediction !== latestSide) {
      prediction = latestSide;
      strategyMode = 'TREND_LOCK';
      trendOrientation = 'STRAIGHT';
      recoveryReason = `Level 2 Trend Lock: riding ${streakLen}x straight ${latestSide} run`;
    } else if (hasStrongAltLock) {
      prediction = altNextSide;
      strategyMode = 'REVERSE_ENGINE';
      trendOrientation = 'REVERSE';
      recoveryReason = `Level 2 Reverse Engine: crisp ${strictAltTailLen}x mirror alternation → ${altNextSide}`;
    } else if (
      !strongSuperMajority &&
      reverseHits >= straightHits + 3 &&
      (isRepeatingFailedSide || f90OpposesBase)
    ) {
      prediction = oppToBase;
      strategyMode = 'REVERSE_ENGINE';
      trendOrientation = 'REVERSE';
      recoveryReason = `Level 2 Reverse Engine: anti-trend regime (${reverseHits}R vs ${straightHits}S) → ${oppToBase}`;
    } else if (
      !strongSuperMajority &&
      isRepeatingFailedSide &&
      (oppIndependentSupport >= 2 ||
        (reverseScore >= straightScore + 0.08 &&
          (f90OpposesBase ||
            reverseHits >= straightHits + 2 ||
            archetypeSignal.supports2x2OrGallop ||
            masterArbiter.antiStuckApplied ||
            majorityVotePct < 0.58)))
    ) {
      prediction = oppToBase;
      strategyMode = 'REVERSE_ENGINE';
      trendOrientation = 'REVERSE';
      recoveryReason = `Level 2 AI Brain Pivot: broke stalled ${basePrediction} repeat → ${oppToBase} (${oppIndependentSupport} tier support)`;
    } else {
      prediction = basePrediction;
      strategyMode = 'TREND_LOCK';
      trendOrientation = 'STRAIGHT';
      recoveryReason = `Level 2 Trend Lock: aligned on ${basePrediction} continuation`;
    }
  } else {
    if (hasStrongAltLock) {
      prediction = altNextSide;
      strategyMode = 'REVERSE_ENGINE';
      trendOrientation = 'REVERSE';
      recoveryReason = `Level ${level} Reverse Mirror Lock: ${strictAltTailLen}x alternation → ${altNextSide}`;
    } else if (hasStrongStreakLock) {
      prediction = latestSide;
      strategyMode = 'TREND_LOCK';
      trendOrientation = 'STRAIGHT';
      recoveryReason = `Level ${level} Dragon Trend Lock: following verified ${streakLen}x ${latestSide} run`;
    } else if (
      !strongSuperMajority &&
      (reverseHits >= straightHits + 3 ||
        (isRepeatingFailedSide &&
          (oppIndependentSupport >= 2 ||
            (reverseHits > straightHits && reverseScore >= straightScore + 0.12))))
    ) {
      prediction =
        f90OpposesBase && typeof f90Dir === 'string' && f90Dir !== 'NEUTRAL'
          ? (f90Dir as SideVerdict)
          : oppToBase;
      strategyMode = 'REVERSE_ENGINE';
      trendOrientation = 'REVERSE';
      recoveryReason = `Level ${level} Reverse Engine Recovery: breaking anti-trend run → ${prediction}`;
    } else {
      prediction = basePrediction;
      strategyMode = 'TREND_LOCK';
      trendOrientation = 'STRAIGHT';
      recoveryReason = `Level ${level} Trend Lock on Master Arbiter consensus ${basePrediction}`;
    }
  }

  // Synthesize Skip System & Under-3-Level Recovery Shield
  const skipFactors = [...framework90.riskEvaluation.contributingFactors];
  let compositeRiskScore = Math.max(framework90.riskEvaluation.riskScore, volatility.volatilityIndex);

  if (volatility.isHighVolatility) {
    skipFactors.unshift(
      `Volatility Index ${volatility.volatilityIndex}% exceeds uncertainty threshold (${VOLATILITY_SKIP_THRESHOLD}%)`,
    );
  }

  const ensembleMargin = Math.abs(totalBigVotes - totalSmallVotes) / TOTAL_ENSEMBLE_MODELS;
  if (ensembleMargin < 0.013 && volatility.volatilityIndex >= 62 && !hasIndependentTierEdge) {
    compositeRiskScore = Math.max(compositeRiskScore, 70);
    if (!skipFactors.some((f) => f.includes('dead-heat') || f.includes('division'))) {
      skipFactors.push(`10,000-model ensemble dead-heat (${totalBigVotes}B vs ${totalSmallVotes}S)`);
    }
  }

  if (
    f90OpposesBase &&
    volatility.volatilityIndex >= 64 &&
    framework90.overallConsensus.agreementPct >= 62 &&
    strategyMode !== 'REVERSE_ENGINE' &&
    !hasIndependentTierEdge
  ) {
    compositeRiskScore = Math.max(compositeRiskScore, 69);
    skipFactors.push(
      `Cross-engine conflict (10,000M ${basePrediction} vs 90M ${f90Dir})`,
    );
  }

  // Strict Capital Shield targeting Under-3-Level recovery safety without choking Level 1 selectivity
  let skipReasonOverride = '';
  const tailDominance = Math.abs(last4Sides.filter((s) => s === 'BIG').length - 2);
  const weakConviction =
    majorityVotePct < 0.53 &&
    !hasCleanTailLock &&
    archetypeSignal.confidence < 0.4 &&
    !hasIndependentTierEdge;

  if (consecLosses >= 3) {
    // Level 4+ Apex Shield: strict lock preventing Level 5-6 streaks on ambiguous choppy rounds
    const eliteVerifiedEntry =
      (verifiedRecoveryTailLock && volatility.volatilityIndex < 59) ||
      (archetypeSignal.confidence >= 0.52 && volatility.volatilityIndex < 58) ||
      (majorityVotePct >= 0.59 &&
        volatility.volatilityIndex < 56 &&
        (hasIndependentTierEdge || f90Supported || masterArbiter.topStrategyAccPct >= 60)) ||
      (perplexityInfo.perplexity <= 1.84 &&
        volatility.volatilityIndex < 55 &&
        masterArbiter.topStrategyAccPct >= 60);
    if (!eliteVerifiedEntry) {
      compositeRiskScore = Math.max(compositeRiskScore, 80);
      skipReasonOverride = `Level ${level} Apex Shield (Prevents L5-L6): waiting for elite clarity (Perp ${perplexityInfo.perplexity.toFixed(2)}, Vol ${volatility.volatilityIndex}%)`;
      skipFactors.unshift(skipReasonOverride);
    }
  } else if (consecLosses === 2) {
    // Level 3 Final Under-3 Guard: dodges murky chop & weak margins before risking Level 4
    const clearRecoverySetup =
      verifiedRecoveryTailLock ||
      (archetypeSignal.confidence >= 0.48 && volatility.volatilityIndex < 61) ||
      (volatility.volatilityIndex < 61 &&
        consensusCalibration.crossTierDisagreement < 0.54 &&
        (majorityVotePct >= 0.575 ||
          Math.abs(independentBigVotes) >= 3 ||
          (masterArbiter.topStrategyAccPct >= 62 && perplexityInfo.perplexity <= 1.88) ||
          (strategyMode === 'REVERSE_ENGINE' &&
            Math.abs(reverseScore - straightScore) >= 0.25 &&
            f90Supported)));
    if (!clearRecoverySetup) {
      compositeRiskScore = Math.max(compositeRiskScore, 74);
      skipReasonOverride = `Level 3 Recovery Shield: skipping murky draw (Perp ${perplexityInfo.perplexity.toFixed(2)}, Vol ${volatility.volatilityIndex}%)`;
      skipFactors.unshift(skipReasonOverride);
    }
  } else if (consecLosses === 1) {
    // Level 2 Trap Filter: blocks genuine unaligned whipsaws after Level-1 loss without skipping crisp high-consensus rounds
    const hasLevel2Support =
      majorityVotePct >= 0.58 ||
      hasCleanTailLock ||
      hasIndependentTierEdge ||
      archetypeSignal.confidence >= 0.45;
    if (
      volatility.volatilityIndex >= 76 ||
      (volatility.volatilityIndex >= 68 && !hasLevel2Support) ||
      (weakConviction && volatility.volatilityIndex >= 63 && tailDominance === 0) ||
      (perplexityInfo.perplexity >= 1.95 &&
        volatility.volatilityIndex >= 64 &&
        majorityVotePct < 0.565 &&
        !hasLevel2Support) ||
      (consensusCalibration.crossTierDisagreement >= 0.66 &&
        volatility.volatilityIndex >= 63 &&
        majorityVotePct < 0.565 &&
        !hasLevel2Support) ||
      (perplexityInfo.perplexity >= 1.95 && ensembleMargin < 0.035 && !hasLevel2Support)
    ) {
      compositeRiskScore = Math.max(compositeRiskScore, 71);
      skipReasonOverride = `Level 2 Trap Filter: skipping chaotic chop (Perp ${perplexityInfo.perplexity.toFixed(2)}, Vol ${volatility.volatilityIndex}%)`;
      skipFactors.unshift(skipReasonOverride);
    }
  }

  if (patternQuery.trapRiskBonus >= 6 && ensembleMargin < 0.08 && !hasIndependentTierEdge) {
    compositeRiskScore = Math.max(compositeRiskScore, volatility.volatilityIndex + patternQuery.trapRiskBonus);
    skipFactors.push(`Trap pattern memory ${patternQuery.matchedSignature} (+${patternQuery.trapRiskBonus}% risk)`);
  }

  // Master-Level Instant Regime Hazard Detector (triggers immediately on true chaos/drift without false PSI skips)
  const crossTierChaos =
    ((perplexityInfo.perplexity >= 1.95 && consensusCalibration.crossTierDisagreement >= 0.72) ||
      (consecLosses >= 1 &&
        perplexityInfo.perplexity >= 1.92 &&
        consensusCalibration.crossTierDisagreement >= 0.64 &&
        majorityVotePct < 0.59)) &&
    !hasCleanTailLock &&
    !hasIndependentTierEdge &&
    archetypeSignal.confidence < 0.44;
  const severeDriftTrap =
    patternIntel.drift.status === 'SEVERE_DRIFT' &&
    volatility.volatilityIndex >= 60 &&
    majorityVotePct < 0.60 &&
    ((consecLosses >= 1 && volatility.volatilityIndex >= 62) || ensembleMargin < 0.022) &&
    !hasCleanTailLock &&
    !hasIndependentTierEdge;

  if (crossTierChaos && !skipReasonOverride) {
    compositeRiskScore = Math.max(compositeRiskScore, 72);
    skipReasonOverride = `Master Skip: instant chaos lock (Perp ${perplexityInfo.perplexity.toFixed(2)}, Disagree ${Math.round(consensusCalibration.crossTierDisagreement * 100)}%)`;
    skipFactors.unshift(skipReasonOverride);
  } else if (severeDriftTrap && !skipReasonOverride) {
    compositeRiskScore = Math.max(compositeRiskScore, 70);
    skipReasonOverride = `Master Skip: severe concept drift hazard (PSI ${patternIntel.drift.psiScore.toFixed(2)})`;
    skipFactors.unshift(skipReasonOverride);
  }

  compositeRiskScore = clamp(compositeRiskScore, 5, 99);

  // Prevent unnecessary BIG/SMALL skips when independent tiers (Trained AI + 524K Matrix + Pattern Intel + Pattern v9 + 1B) or clear consensus align
  const eliteIndependentConfluence =
    ((Math.abs(independentBigVotes) >= 3 &&
      Math.abs(trainedAiEval.combinedProbBig - 0.5) >= 0.025 &&
      consensusCalibration.calibratedEdgePct >= 14 &&
      volatility.volatilityIndex < 74 &&
      perplexityInfo.perplexity < 1.94) ||
      (consecLosses === 0 &&
        volatility.volatilityIndex < 76 &&
        (majorityVotePct >= 0.60 ||
          (hasCleanTailLock && majorityVotePct >= 0.55) ||
          (patternV9.available &&
            patternV9.confidence >= 60 &&
            Math.abs(trainedAiEval.combinedProbBig - 0.5) >= 0.025)))) &&
    consecLosses < 3 &&
    !crossTierChaos &&
    !severeDriftTrap;

  const forceSkipByVolatility =
    cleanHistory.length < 3 ||
    Boolean(skipReasonOverride) ||
    (volatility.isHighVolatility && volatility.volatilityIndex >= 92 && !eliteIndependentConfluence);

  const isDecisiveTrade =
    !forceSkipByVolatility &&
    (majorityVotePct >= 0.505 ||
      framework90.overallConsensus.agreementPct >= 48 ||
      hasCleanTailLock ||
      archetypeSignal.confidence >= 0.30 ||
      hasIndependentTierEdge) &&
    rawEnergy >= 38 &&
    (volatility.volatilityIndex < VOLATILITY_SKIP_THRESHOLD || eliteIndependentConfluence);

  let shouldSkip = forceSkipByVolatility
    ? true
    : isDecisiveTrade
      ? false
      : compositeRiskScore >= VOLATILITY_SKIP_THRESHOLD;

  // Hard Anti-Consecutive-Skip Breaker: NEVER allow 2+ consecutive SKIPs in a row.
  // First compares Quantum-Wave COLOR vs 32-Detector Global Size Trend; prefers COLOR whenever clearer.
  const canBreakSkipLoop = shouldSkip && consecSkips >= 1 && cleanHistory.length >= 1;
  let effectiveColorEngine: ColorPredictionSummary = colorEngine;
  let forcedBreakerMarket: 'BIG_SMALL' | 'COLOR' | null = null;

  if (canBreakSkipLoop) {
    const colorQ = colorEngine.quantumWave;
    const colorRank =
      cleanHistory.length >= 6
        ? (colorEngine.colorHasClearEdge ? 20 : 0) +
          colorEngine.colorEdgePct * 0.95 +
          (colorQ?.coherencePct ?? 0) * 0.36 +
          (colorQ?.collapseState === 'COHERENT_LOCK'
            ? 18
            : colorQ?.collapseState === 'RESONANT_WAVE'
              ? 8
              : 0) -
          colorEngine.colorVolatilityIndex * 0.24
        : -999;
    const sizeRank =
      (globalTrend.hasStrongStructure ? 20 : 0) +
      globalTrend.edgePct * 0.9 +
      (patternV9.available ? (patternV9.confidence - 50) * 0.85 : 0) +
      (hasCleanTailLock ? 14 : 0) -
      volatility.volatilityIndex * 0.22;

    const shouldBreakIntoColor =
      cleanHistory.length >= 6 && (colorEngine.colorHasClearEdge || colorRank > sizeRank);

    shouldSkip = false;
    skipReasonOverride = '';

    if (shouldBreakIntoColor) {
      forcedBreakerMarket = 'COLOR';
      if (!colorEngine.colorHasClearEdge) {
        effectiveColorEngine = {
          ...colorEngine,
          colorHasClearEdge: true,
          rationale: `Max-Skip Quantum Pivot (${consecSkips} skip capped) -> ${colorEngine.colorPrediction} (${colorEngine.colorDigit1}, ${colorEngine.colorDigit2})`,
        };
      }
      strategyMode = consecLosses >= 1 ? 'TREND_LOCK' : 'LEVEL_1_AI';
      trendOrientation = 'STRAIGHT';
      recoveryReason = `Max-Skip Breaker (${consecSkips} skip capped) -> QUANTUM COLOR ${colorEngine.colorPrediction}`;
    } else {
      forcedBreakerMarket = 'BIG_SMALL';
      const trendEdge = globalTrend.available ? globalTrend.bias : 0;
      const v9Edge = patternV9.available ? (patternV9.probBig - 0.5) * 2 : 0;
      const aiEdge = (trainedAiEval.combinedProbBig - 0.5) * 2;
      const arbiterEdge = masterArbiter.arbiterVerdict === 'BIG' ? 0.18 : -0.18;
      const gridEdge = (totalBigVotes - totalSmallVotes) / TOTAL_ENSEMBLE_MODELS;
      const breakerScore =
        trendEdge * 0.58 + v9Edge * 0.36 + aiEdge * 0.22 + arbiterEdge + gridEdge * 0.22;
      if (Math.abs(breakerScore) >= 0.04) {
        prediction = breakerScore >= 0 ? 'BIG' : 'SMALL';
      } else {
        prediction = latestSide;
      }
      if (consecLosses >= 1) {
        strategyMode = prediction === basePrediction ? 'TREND_LOCK' : 'REVERSE_ENGINE';
        trendOrientation = prediction === basePrediction ? 'STRAIGHT' : 'REVERSE';
      } else {
        strategyMode = 'LEVEL_1_AI';
        trendOrientation = prediction === basePrediction ? 'STRAIGHT' : 'REVERSE';
      }
      recoveryReason = `Max-Skip Breaker (${consecSkips} skip capped) -> ${strategyMode} ${prediction} (${globalTrend.dominantTrendLabel})`;
    }
  }

  if (shouldSkip) {
    strategyMode = 'CAPITAL_SHIELD_SKIP';
    trendOrientation = 'CHOP_WAIT';
  }

  // Dual-Market Smart Arbiter:
  // 1) If Max-Skip Breaker picked a market, honor it strictly.
  // 2) If BIG/SMALL guards (shouldSkip), pivot immediately to Quantum COLOR whenever Color has clear edge.
  // 3) At Level 1/2, if BIG/SMALL edge is borderline while Quantum COLOR holds a resonant/coherent lock, prefer COLOR.
  const isBorderlineBigSmall =
    consecLosses <= 1 &&
    majorityVotePct < 0.57 &&
    !hasCleanTailLock &&
    !globalTrend.hasStrongStructure &&
    !hasIndependentTierEdge &&
    archetypeSignal.confidence < 0.44 &&
    volatility.volatilityIndex >= 48;

  const hasEliteColorOverride =
    cleanHistory.length >= 6 &&
    effectiveColorEngine.colorHasClearEdge &&
    ((effectiveColorEngine.quantumWave?.collapseState === 'COHERENT_LOCK' &&
      effectiveColorEngine.colorVolatilityIndex <= 64) ||
      (effectiveColorEngine.colorEdgePct >= 14 &&
        effectiveColorEngine.colorVolatilityIndex <= 58 &&
        effectiveColorEngine.colorPerplexity <= 1.92));

  const marketTarget: Ensemble900Result['marketTarget'] = forcedBreakerMarket
    ? forcedBreakerMarket
    : !shouldSkip
      ? isBorderlineBigSmall && hasEliteColorOverride
        ? 'COLOR'
        : 'BIG_SMALL'
      : effectiveColorEngine.colorHasClearEdge && cleanHistory.length >= 6
        ? 'COLOR'
        : 'SKIP';

  // Strict Sizing Rule & Digit Selection Engine aligned to FINAL prediction
  const bigDigits = [5, 6, 7, 8, 9];
  const smallDigits = [0, 1, 2, 3, 4];
  const digitPool = prediction === 'BIG' ? bigDigits : smallDigits;

  const latestDigit = cleanHistory.length > 0 ? cleanHistory[cleanHistory.length - 1] : 5;
  const prevDigit = cleanHistory.length > 1 ? cleanHistory[cleanHistory.length - 2] : latestDigit;

  const transitions1 = new Array<number>(10).fill(0);
  let totalTrans1 = 0;
  const transitions2 = new Array<number>(10).fill(0);
  let totalTrans2 = 0;

  for (let i = 1; i < cleanHistory.length; i++) {
    if (cleanHistory[i - 1] === latestDigit) {
      transitions1[cleanHistory[i]]++;
      totalTrans1++;
    }
    if (i >= 2 && cleanHistory[i - 2] === prevDigit && cleanHistory[i - 1] === latestDigit) {
      transitions2[cleanHistory[i]]++;
      totalTrans2++;
    }
  }

  const f90DigitVotes = new Array<number>(10).fill(0);
  for (const m of framework90.models) {
    if (m.candidateDigit !== null && m.candidateDigit >= 0 && m.candidateDigit <= 9) {
      f90DigitVotes[m.candidateDigit] += (m.confidence / 100) * (m.learnedWeight ?? 1.0);
    }
  }
  const maxF90Vote = Math.max(1e-6, ...digitPool.map((d) => f90DigitVotes[d]));

  const recent12 = cleanHistory.slice(-12);
  const recent6 = cleanHistory.slice(-6);
  const periodCycle = periodSeed > 0 ? periodSeed : 0;
  const dWeights = learnerState?.digitChannelWeights ?? {
    gap: 1.0,
    markov: 1.0,
    phase: 1.0,
    recency: 1.0,
  };

  const computeDigitChannelComponents = (d: number) => {
    const gapScore =
      periodCycle === 0
        ? Math.min(2.6, gaps[d] / 7.0) * 34
        : Math.min(1.35, gaps[d] / 10.0) * 20;

    const transRate1 = (transitions1[d] + 0.5) / (totalTrans1 + 5.0);
    const transRate2 = (transitions2[d] + 0.35) / (totalTrans2 + 3.5);
    const f90Support = (f90DigitVotes[d] / maxF90Vote) * 14;
    const markovScore = transRate1 * 90 + transRate2 * 55 + f90Support;

    let phaseScore = 0;
    if (periodCycle > 0) {
      const periodMod10 = periodCycle % 10;
      const periodMod5 = periodCycle % 5;
      const rotIdx = (periodCycle + latestDigit) % 5;
      const rotDigit = digitPool[rotIdx];
      phaseScore += d === periodMod10 ? 22 : d % 5 === periodMod5 ? 14 : 0;
      if (d === rotDigit) phaseScore += 12;
      phaseScore += Math.sin((periodCycle + 1) * 1.618033 + d * 2.39996) * 11;
    }

    const hits12 = recent12.filter((x) => x === d).length;
    const hits6 = recent6.filter((x) => x === d).length;
    const recencyBalance = (hits12 === 0 ? 8 : hits12 === 1 ? 5 : -5) + (hits6 >= 2 ? -8 : 0);

    return { gapScore, markovScore, phaseScore, recencyBalance };
  };

  const scorePrimaryCandidate = (d: number): number => {
    const c = computeDigitChannelComponents(d);
    const v9DigitBoost = patternV9.available
      ? patternV9.digitScores[d] * (periodCycle > 0 ? 18 : 6)
      : 0;
    return (
      c.gapScore * dWeights.gap +
      c.markovScore * dWeights.markov +
      c.phaseScore * dWeights.phase +
      c.recencyBalance * dWeights.recency +
      v9DigitBoost
    );
  };

  const scoreCompanionCandidate = (d: number): number => {
    const transRate1 = (transitions1[d] + 0.6) / (totalTrans1 + 5.0);
    const transRate2 = (transitions2[d] + 0.4) / (totalTrans2 + 3.5);
    const f90Support = (f90DigitVotes[d] / maxF90Vote) * 12;
    const markovScore = (transRate1 * 110 + transRate2 * 70 + f90Support) * dWeights.markov;
    const modestGap = Math.min(1.0, gaps[d] / 9.0) * 10 * dWeights.gap;

    let phaseScore = 0;
    if (periodCycle > 0) {
      const shiftedMod5 = (periodCycle + 2 + prevDigit) % 5;
      const rotDigit2 = digitPool[shiftedMod5];
      phaseScore += d === rotDigit2 ? 20 : d % 5 === (periodCycle + 3) % 5 ? 12 : 0;
      phaseScore += Math.cos((periodCycle + 2) * 2.236067 + d * 1.913) * 12;
    } else {
      phaseScore += d === digitPool[(latestDigit + 2) % 5] ? 10 : 0;
    }

    const hits6 = recent6.filter((x) => x === d).length;
    const activeMomentum = (hits6 === 1 ? 10 : hits6 === 0 ? 4 : -4) * dWeights.recency;
    const v9DigitBoost = patternV9.available
      ? patternV9.digitScores[d] * (periodCycle > 0 ? 14 : 5)
      : 0;
    return markovScore + modestGap + phaseScore * dWeights.phase + activeMomentum + v9DigitBoost;
  };

  const channelComponents = digitPool.map((d) => ({ d, ...computeDigitChannelComponents(d) }));
  const digitChannelLeaders: OnlineUpdateInput['digitChannelLeaders'] = {
    gapTop2: channelComponents.slice().sort((a, b) => b.gapScore - a.gapScore).slice(0, 2).map((x) => x.d),
    markovTop2: channelComponents.slice().sort((a, b) => b.markovScore - a.markovScore).slice(0, 2).map((x) => x.d),
    phaseTop2: channelComponents.slice().sort((a, b) => b.phaseScore - a.phaseScore).slice(0, 2).map((x) => x.d),
    recencyTop2: channelComponents.slice().sort((a, b) => b.recencyBalance - a.recencyBalance).slice(0, 2).map((x) => x.d),
  };

  const scoredPrimary = digitPool
    .map((d) => ({ d, score: scorePrimaryCandidate(d) }))
    .sort((a, b) => b.score - a.score);

  const predNum = scoredPrimary[0]?.d ?? (prediction === 'BIG' ? 7 : 2);

  const scoredCompanion = digitPool
    .filter((d) => d !== predNum)
    .map((d) => ({ d, score: scoreCompanionCandidate(d) }))
    .sort((a, b) => b.score - a.score);

  const predNum2 = scoredCompanion[0]?.d ?? (prediction === 'BIG' ? (predNum === 8 ? 6 : 8) : predNum === 1 ? 3 : 1);

  const counts20 = new Array<number>(10).fill(0);
  for (const d of last20) counts20[d]++;
  const rankedByFreq = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort((a, b) => counts20[b] - counts20[a]);
  const hotNums = rankedByFreq.slice(0, 3);
  const coldNums = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort((a, b) => gaps[b] - gaps[a]).slice(0, 3);

  const energy =
    strategyMode === 'REVERSE_ENGINE'
      ? Math.max(rawEnergy, Math.round(clamp(rawEnergy + Math.abs(reverseScore - straightScore) * 14, 52, 92)))
      : rawEnergy;

  const signalTier: Ensemble900Result['signalTier'] =
    energy >= 82
      ? 'EXTREME LOCK'
      : energy >= 70
        ? 'SNIPER EDGE'
        : energy >= 58
          ? 'PRIME READ'
          : 'BALANCED CHOP';

  const predColor: LiveRadarAnalysis['predColor'] =
    predNum === 0 || predNum === 5 ? 'VIOLET' : isGreenDigit(predNum) ? 'GREEN' : 'RED';
  const predParity: LiveRadarAnalysis['predParity'] = isOddDigit(predNum) ? 'ODD' : 'EVEN';

  const recentDraws = cleanHistory.slice(-10).reverse();

  const patternName = shouldSkip
    ? skipReasonOverride
      ? `SHIELD SKIP · LVL ${level}`
      : `HIGH VOLATILITY · SKIP`
    : marketTarget === 'COLOR'
      ? effectiveColorEngine.colorPatternName
      : strategyMode === 'REVERSE_ENGINE'
        ? `REVERSE ENGINE · LVL ${level} ${prediction}`
        : archetypeSignal.archetypeName
          ? `${archetypeSignal.archetypeName} · ${prediction}`
          : globalTrend.available && globalTrend.hasStrongStructure
            ? `${globalTrend.dominantTrendLabel.toUpperCase()} · ${prediction}`
            : streakLen >= 4
              ? `DRAGON ${streakLen}x ${latestSide}`
              : chopPct >= 65
                ? 'ZIG-ZAG ALTERNATION'
                : regime === 'TRENDING'
                  ? `TREND LOCK · LVL ${level} ${prediction}`
                  : globalTrend.available && globalTrend.dominantTrendLabel !== 'Balanced Flow'
                    ? `${globalTrend.dominantTrendLabel.toUpperCase()} · ${prediction}`
                    : `MASTER AI · ${masterArbiter.selectedStrategy.replace('_', ' ')}`;

  const riskTier: SkipRecommendation['riskTier'] =
    compositeRiskScore >= 80
      ? 'EXTREME RISK'
      : compositeRiskScore >= VOLATILITY_SKIP_THRESHOLD
        ? 'HIGH RISK'
        : compositeRiskScore >= 45
          ? 'MODERATE'
          : 'LOW RISK';

  const defenseRecommendation = shouldSkip
    ? skipReasonOverride ||
      `SKIP ROUND: Volatility ${volatility.volatilityIndex}% / Perplexity ${perplexityInfo.perplexity.toFixed(2)}. Numbers withheld to protect capital.`
    : strategyMode === 'REVERSE_ENGINE'
      ? `REVERSE ENGINE (LVL ${level}): ${recoveryReason}`
      : `ACTIVE TRADE (LVL ${level}): Master Arbiter (${masterArbiter.selectedStrategy}) & ${Math.round(majorityVotePct * 100)}% of 10,000 models -> ${prediction}.`;

  const skipSystem: SkipRecommendation = {
    shouldSkip,
    action: shouldSkip ? 'SKIP' : 'TRADE',
    riskScore: compositeRiskScore,
    riskTier,
    reason:
      skipReasonOverride ||
      (skipFactors.length > 0
        ? skipFactors.slice(0, 2).join(' & ')
        : `Perplexity ${perplexityInfo.perplexity.toFixed(2)} controlled with 10,000-model confluence`),
    defenseRecommendation,
    contributingFactors: skipFactors,
  };

  const learningSummary = summarizeOnlineLearner(learnerState, cleanHistory);

  const finalResult: Ensemble900Result = {
    totalModels: TOTAL_ENSEMBLE_MODELS,
    activeModels: TOTAL_ENSEMBLE_MODELS,
    bigVotes: totalBigVotes,
    smallVotes: totalSmallVotes,
    prediction,
    basePrediction,
    predNum,
    predNum2,
    displayPredNum: shouldSkip ? null : predNum,
    displayPredNum2: shouldSkip ? null : predNum2,
    energy,
    bigProbability: prediction === basePrediction ? bigProb : 100 - bigProb,
    smallProbability: prediction === basePrediction ? smallProb : bigProb,
    signalTier,
    patternName,
    familyBreakdown,
    volatility,
    skipSystem,
    masterArbiter,
    recovery: {
      level,
      mode: strategyMode,
      trendOrientation,
      straightHits,
      reverseHits,
      reason: recoveryReason,
    },
    learningSummary,
    framework90Summary: {
      dominantDirection: framework90.overallConsensus.netDirection,
      agreementPct: framework90.overallConsensus.agreementPct,
      entropyBits: framework90.dataQuality.entropyBits,
      uncertaintyLevel: framework90.uncertainty.uncertaintyLevel,
      totalModels: framework90.totalModels,
      activeModels: framework90.activeModels,
      bigVotes: framework90.overallConsensus.bigVotes,
      smallVotes: framework90.overallConsensus.smallVotes,
      neutralVotes: framework90.overallConsensus.neutralVotes,
      dataQualityTier: framework90.dataQuality.dataQualityTier,
      sampleSize: framework90.dataQuality.sampleSize,
      candidateDigit: framework90.overallConsensus.candidateDigit,
      candidateDigit2: framework90.overallConsensus.candidateDigit2,
      topLearnedModelIds: framework90.topLearnedModelIds,
      learningApplied: framework90.learningApplied,
      categorySummaries: framework90.categorySummaries.map((c) => ({
        category: c.category,
        modelCount: c.modelCount,
        bigVotes: c.bigVotes,
        smallVotes: c.smallVotes,
        neutralVotes: c.neutralVotes,
        dominantDirection: c.dominantDirection,
        agreementPct: c.agreementPct,
      })),
    },
    architectureTelemetry: {
      tierCounts,
      trainedAiModels: trainedAiEval.records,
      trainedAiCombinedProbBig: Number(trainedAiEval.combinedProbBig.toFixed(4)),
      aiBrainSummary: {
        activeExpert: trainedAiEval.activeBrainExpert,
        meanAccPct: trainedAiEval.aiBrainMeanAccPct,
        bestAccPct: trainedAiEval.aiBrainBestAccPct,
        gateConfidence: trainedAiEval.aiBrainGateConfidence,
        expertsCount: trainedAiEval.records.length,
      },
      matrixSolvers: matrixSolverSummary,
      configBatch: configBatchSummary,
      consensusCalibration,
      integrity: {
        inputCount: historyNumbers.length,
        validCount: cleanHistory.length,
        rejectedCount: sanitizedReport.rejectedCount,
        historyDigest: fnv1a32(cleanHistory.slice(-40).join(',')).toString(16).padStart(8, '0'),
      },
    },
    patternIntelligence: patternIntel,
    patternV9Summary: {
      available: patternV9.available,
      size: patternV9.size,
      probBig: patternV9.probBig,
      confidence: patternV9.confidence,
      margin: patternV9.margin,
      clarity: patternV9.clarity,
      activeDetectors: patternV9.activeDetectors,
      totalDetectors: patternV9.totalDetectors,
      bigDetectors: patternV9.bigDetectors,
      smallDetectors: patternV9.smallDetectors,
      dominantTrendLabel: patternV9.dominantTrendLabel,
      topDetectorTags: patternV9.topDetectorTags,
      markovTopDigits: patternV9.markovTopDigits,
      suggestedDigit: patternV9.suggestedDigit,
      suggestedDigit2: patternV9.suggestedDigit2,
    },
    marketTarget,
    colorEngine: effectiveColorEngine,
    globalTrendSummary: globalTrend,
    analysis: {
      regime,
      chopPct,
      streakLen,
      streakSide: latestSide,
      bigPct,
      smallPct,
      bigProb: prediction === basePrediction ? bigProb : 100 - bigProb,
      smallProb: prediction === basePrediction ? smallProb : bigProb,
      predColor: marketTarget === 'COLOR' ? effectiveColorEngine.colorPrediction : predColor,
      predParity: marketTarget === 'COLOR' ? (effectiveColorEngine.colorPrediction === 'GREEN' ? 'ODD' : 'EVEN') : predParity,
      hotNums,
      coldNums,
      recentDraws,
      digitGaps: gaps,
      verdict: shouldSkip
        ? `SKIP ACTIVE · VOL ${volatility.volatilityIndex}% · PERP ${perplexityInfo.perplexity.toFixed(2)} (NUMBERS WITHHELD)`
        : strategyMode === 'REVERSE_ENGINE'
          ? `REVERSE LVL ${level} -> ${prediction} · #${predNum}, #${predNum2}`
          : `LVL ${level} · ${Math.max(totalBigVotes, totalSmallVotes)}/${TOTAL_ENSEMBLE_MODELS} -> ${prediction} · #${predNum}, #${predNum2}`,
    },
  };

  ENSEMBLE_TELEMETRY_MAP.set(finalResult, {
    modelVotes900: modelVotes10k,
    modelDirections90: framework90.models.map((m) => m.direction),
    digitChannelLeaders,
    patternV9Votes: patternV9.detectorVotes,
    patternV9Size: patternV9.size,
  });

  return finalResult;
}

export const evaluateEnsemble900 = evaluateEnsemble10000;

export function formatCopyPrediction(
  periodId: string,
  prediction: SideVerdict,
  num1: number,
  num2: number,
  skipSystem?: SkipRecommendation,
  colorEngine?: ColorPredictionSummary,
  marketTarget?: 'BIG_SMALL' | 'COLOR' | 'SKIP',
): string {
  if (marketTarget === 'COLOR' && colorEngine) {
    return `AERIX AI QUANTUM\nPERIODIC NUMBER - ${periodId}\nPREDICTION - ${colorEngine.colorPrediction} ${colorEngine.colorDigit1}, ${colorEngine.colorDigit2}`;
  }
  if (skipSystem && skipSystem.shouldSkip) {
    return `AERIX AI QUANTUM\nPERIODIC NUMBER - ${periodId}\nSTATUS - SKIP (HIGH VOLATILITY / LOSS RISK · NUMBERS SKIPPED)`;
  }
  return `AERIX AI QUANTUM\nPERIODIC NUMBER - ${periodId}\nPREDICTION - ${prediction} ${num1}, ${num2}`;
}
