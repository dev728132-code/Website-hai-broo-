/**
 * Continuous Online Multi-Model & Dynamic Pattern Learning Engine
 *
 * Updates all 10,000 Ensemble sub-models, all 6 Ensemble families, all 90 Analytical
 * Framework models (M01..M90), dynamic N-gram/streak/zone pattern probabilities,
 * and digit-selection channel weights from every settled round:
 *   - loss    -> penalizes losing-side models & trap pattern, boosts accurate dissenters
 *   - win     -> reinforces accurate coalition & active pattern signals
 *   - jackpot -> stronger coalition reinforcement for sustained streak alignment
 *   - skipped / shadow -> counterfactual evaluation keeps all models sharp without
 *                         altering user Win/Loss/Jackpot accounting
 */

import type { ModelDirection } from './analyticalFramework90';
import {
  cloneTrainedAiState,
  createTrainedAiEnsembleState,
  trainAiModelsStep,
  type TrainedAiEnsembleState,
} from './modelArchitecture';
import {
  learnPatternStep,
  PagedPatternKnowledgeBase,
} from './patternIntelligence';
import {
  cloneColorOnlineLearnerState,
  createColorOnlineLearnerState,
  trainColorModelsStep,
  type ColorOnlineLearnerState,
} from './colorEngine';
import type {
  PatternV9DetectorPerf,
  PatternV9DetectorVote,
  PatternV9OutcomeRecord,
} from './patternEngineV9';

export type LearnerFamilyName =
  | 'Markov Chain'
  | 'Bayesian'
  | 'Streak'
  | 'Momentum'
  | 'Autocorrelation'
  | 'N-Gram';

export const FAMILY_MODEL_COUNTS: Record<LearnerFamilyName, number> = {
  'Markov Chain': 2000,
  Bayesian: 1800,
  Streak: 1500,
  Momentum: 1600,
  Autocorrelation: 1600,
  'N-Gram': 1500,
};

export const FAMILY_ORDER: LearnerFamilyName[] = [
  'Markov Chain',
  'Bayesian',
  'Streak',
  'Momentum',
  'Autocorrelation',
  'N-Gram',
];

export const TOTAL_ENSEMBLE_MODELS = 10000;
export const TOTAL_FRAMEWORK_MODELS = 90;

export interface PatternStats {
  emaBig: number;
  emaSmall: number;
  lossTraps: number;
  winHits: number;
  jackpotHits: number;
  samples: number;
}

export interface FamilyLearningStats {
  hits: number;
  total: number;
  emaAccuracy: number; // 0..1
}

export interface DigitChannelWeights {
  gap: number;
  markov: number;
  phase: number;
  recency: number;
}

export interface OnlineLearnerState {
  version: number;
  learningEpochs: number;
  winLessons: number;
  jackpotLessons: number;
  lossLessons: number;
  shadowLessons: number;
  /** Individual adaptive multiplicative weights for all 900 ensemble models */
  modelWeights900: number[];
  /** Individual adaptive multiplicative weights for all 90 analytical models M01..M90 */
  modelWeights90: number[];
  /** Family-level adaptive weights across the 6 ensemble families */
  familyWeights: Record<LearnerFamilyName, number>;
  familyStats: Record<LearnerFamilyName, FamilyLearningStats>;
  /** Dynamic pattern outcome memory keyed by structural pattern signature */
  patternMemory: Record<string, PatternStats>;
  /** Adaptive multipliers for digit selection channels */
  digitChannelWeights: DigitChannelWeights;
  /** Real online-trained ML model parameters & out-of-sample metrics (Tier 1) */
  trainedAiState?: TrainedAiEnsembleState;
  /** Indexed Historical Pattern Knowledge Base (capacity up to 1,000,000 real patterns) */
  patternKnowledgeBase?: PagedPatternKnowledgeBase;
  /** Online-trained RED/GREEN Color ML ensemble state */
  colorLearnerState?: ColorOnlineLearnerState;
  /** Online adaptive hit/miss tracking for Pattern Engine v9.0 (45 detectors) */
  patternV9Perf?: Record<string, PatternV9DetectorPerf>;
  /** Recent Pattern Engine v9.0 outcome history for meta-correction detector */
  patternV9Outcomes?: PatternV9OutcomeRecord[];
  /** Recent primary predicted digits for Pattern Engine v9.0 anti-repeat rotation */
  recentPredictedDigitsV9?: number[];
  /** Latest human-readable learning adjustment note */
  recentAdaptationNote: string;
}

export interface OnlineLearningSummary {
  learningEpochs: number;
  winLessons: number;
  jackpotLessons: number;
  lossLessons: number;
  shadowLessons: number;
  topFamily: LearnerFamilyName;
  topFamilyAccuracyPct: number;
  weakestFamily: LearnerFamilyName;
  familyWeightMultipliers: Record<LearnerFamilyName, number>;
  familyAccuracyPct: Record<LearnerFamilyName, number>;
  learnedPatternBias: number; // -100..+100 (+ = BIG, - = SMALL)
  patternConfidencePct: number; // 0..100
  patternTrapRiskBonus: number; // 0..16
  topAnalyticalIds: string[];
  avgActiveWeight900: number;
  meanTrainedAiBrier?: number;
  meanTrainedAiAccuracyPct?: number;
  colorMlAccuracyPct?: number;
  colorMlBrier?: number;
  recentAdaptationNote: string;
}

export interface LearnedPatternQuery {
  bias: number; // -1..+1
  confidence: number; // 0..1
  trapRiskBonus: number; // 0..16
  matchedSignature: string;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function isBigDigit(n: number): boolean {
  return n >= 5;
}

function isOddDigit(n: number): boolean {
  return n % 2 === 1;
}

export function createOnlineLearnerState(): OnlineLearnerState {
  const familyStats: Record<LearnerFamilyName, FamilyLearningStats> = {
    'Markov Chain': { hits: 0, total: 0, emaAccuracy: 0.5 },
    Bayesian: { hits: 0, total: 0, emaAccuracy: 0.5 },
    Streak: { hits: 0, total: 0, emaAccuracy: 0.5 },
    Momentum: { hits: 0, total: 0, emaAccuracy: 0.5 },
    Autocorrelation: { hits: 0, total: 0, emaAccuracy: 0.5 },
    'N-Gram': { hits: 0, total: 0, emaAccuracy: 0.5 },
  };

  return {
    version: 1,
    learningEpochs: 0,
    winLessons: 0,
    jackpotLessons: 0,
    lossLessons: 0,
    shadowLessons: 0,
    modelWeights900: new Array<number>(TOTAL_ENSEMBLE_MODELS).fill(1.0),
    modelWeights90: new Array<number>(TOTAL_FRAMEWORK_MODELS).fill(1.0),
    familyWeights: {
      'Markov Chain': 1.0,
      Bayesian: 1.0,
      Streak: 1.0,
      Momentum: 1.0,
      Autocorrelation: 1.0,
      'N-Gram': 1.0,
    },
    familyStats,
    patternMemory: {},
    digitChannelWeights: {
      gap: 1.0,
      markov: 1.0,
      phase: 1.0,
      recency: 1.0,
    },
    trainedAiState: createTrainedAiEnsembleState(),
    patternKnowledgeBase: new PagedPatternKnowledgeBase(),
    colorLearnerState: createColorOnlineLearnerState(),
    patternV9Perf: {},
    patternV9Outcomes: [],
    recentPredictedDigitsV9: [],
    recentAdaptationNote: 'Initialized 10 ML Real AI Brain, 10,000+90 engines, 1B Config Space, 1.5M Color Matrix, Pattern v9.0 (45 Det) & 1M Trend KB.',
  };
}

export function cloneOnlineLearnerState(state: OnlineLearnerState): OnlineLearnerState {
  const clonedPatterns: Record<string, PatternStats> = {};
  for (const [k, v] of Object.entries(state.patternMemory)) {
    clonedPatterns[k] = { ...v };
  }
  const clonedFamStats: Record<LearnerFamilyName, FamilyLearningStats> = {
    'Markov Chain': { ...state.familyStats['Markov Chain'] },
    Bayesian: { ...state.familyStats.Bayesian },
    Streak: { ...state.familyStats.Streak },
    Momentum: { ...state.familyStats.Momentum },
    Autocorrelation: { ...state.familyStats.Autocorrelation },
    'N-Gram': { ...state.familyStats['N-Gram'] },
  };

  const weights10k =
    state.modelWeights900.length === TOTAL_ENSEMBLE_MODELS
      ? state.modelWeights900.slice()
      : new Array<number>(TOTAL_ENSEMBLE_MODELS).fill(1.0);
  const weights90 =
    state.modelWeights90.length === TOTAL_FRAMEWORK_MODELS
      ? state.modelWeights90.slice()
      : new Array<number>(TOTAL_FRAMEWORK_MODELS).fill(1.0);

  const clonedV9Perf: Record<string, PatternV9DetectorPerf> = {};
  if (state.patternV9Perf) {
    for (const [k, v] of Object.entries(state.patternV9Perf)) {
      clonedV9Perf[k] = { ...v };
    }
  }

  return {
    version: state.version,
    learningEpochs: state.learningEpochs,
    winLessons: state.winLessons,
    jackpotLessons: state.jackpotLessons,
    lossLessons: state.lossLessons,
    shadowLessons: state.shadowLessons,
    modelWeights900: weights10k,
    modelWeights90: weights90,
    familyWeights: { ...state.familyWeights },
    familyStats: clonedFamStats,
    patternMemory: clonedPatterns,
    digitChannelWeights: { ...state.digitChannelWeights },
    trainedAiState: state.trainedAiState
      ? cloneTrainedAiState(state.trainedAiState)
      : createTrainedAiEnsembleState(),
    patternKnowledgeBase: state.patternKnowledgeBase
      ? state.patternKnowledgeBase.clone()
      : new PagedPatternKnowledgeBase(),
    colorLearnerState: state.colorLearnerState
      ? cloneColorOnlineLearnerState(state.colorLearnerState)
      : createColorOnlineLearnerState(),
    patternV9Perf: clonedV9Perf,
    patternV9Outcomes: state.patternV9Outcomes ? state.patternV9Outcomes.map((o) => ({ ...o })) : [],
    recentPredictedDigitsV9: state.recentPredictedDigitsV9 ? state.recentPredictedDigitsV9.slice() : [],
    recentAdaptationNote: state.recentAdaptationNote,
  };
}

/**
 * Extracts multi-scale structural pattern signatures from the chronological history
 * immediately preceding the next draw. Strictly symmetric under d -> 9 - d.
 */
export function extractActivePatternKeys(chronological: number[]): string[] {
  const n = chronological.length;
  if (n === 0) return [];

  const keys: string[] = [];
  const bits = chronological.slice(-6).map((d) => (isBigDigit(d) ? 'B' : 'S'));

  // Dynamic n-gram keys for lengths 2..5
  for (const k of [2, 3, 4, 5]) {
    if (bits.length >= k) {
      keys.push(`NG${k}:${bits.slice(-k).join('')}`);
    }
  }

  // Tail streak / alternation structural signature
  const latest = chronological[n - 1];
  const latestIsBig = isBigDigit(latest);
  const latestSideChar = latestIsBig ? 'B' : 'S';

  let streak = 0;
  for (let i = n - 1; i >= 0; i--) {
    if (isBigDigit(chronological[i]) === latestIsBig) streak++;
    else break;
  }

  let altRun = 0;
  for (let i = n - 1; i >= 1; i--) {
    if (isBigDigit(chronological[i]) !== isBigDigit(chronological[i - 1])) altRun++;
    else break;
  }

  if (altRun >= 2) {
    keys.push(`ALT:${latestSideChar}:${Math.min(4, altRun)}`);
  } else {
    keys.push(`STR:${latestSideChar}:${Math.min(4, streak)}`);
  }

  // Size + Parity composite key (e.g., BO, BE, SO, SE)
  keys.push(`SP:${latestSideChar}${isOddDigit(latest) ? 'O' : 'E'}`);

  // Mirrored digit-zone key (symmetric around 4.5: 0-1 <-> 8-9, 2-4 <-> 5-7)
  const zone =
    latest <= 1
      ? 'S_EXT'
      : latest <= 4
        ? 'S_CORE'
        : latest <= 7
          ? 'B_CORE'
          : 'B_EXT';
  keys.push(`ZN:${zone}`);

  return keys;
}

const PATTERN_KEY_WEIGHTS: Record<string, number> = {
  NG5: 1.4,
  NG4: 1.25,
  NG3: 1.05,
  NG2: 0.6,
  ALT: 1.25,
  STR: 1.2,
  SP: 0.3,
  ZN: 0.25,
};

/**
 * Queries the dynamic learned pattern outcome distribution for the current tape tail.
 * Returns normalized BIG(+)/SMALL(-) bias, confidence [0..1], and trap risk bonus.
 */
export function queryLearnedPatternBias(
  state: OnlineLearnerState | undefined,
  chronological: number[],
): LearnedPatternQuery {
  if (!state || chronological.length < 2) {
    return {
      bias: 0,
      confidence: 0,
      trapRiskBonus: 0,
      matchedSignature: 'BASELINE',
    };
  }

  const keys = extractActivePatternKeys(chronological);
  if (keys.length === 0) {
    return {
      bias: 0,
      confidence: 0,
      trapRiskBonus: 0,
      matchedSignature: 'BASELINE',
    };
  }

  let weightedScore = 0;
  let totalWeight = 0;
  let maxSamples = 0;
  let trapSignal = 0;
  let strongestKey = keys[0];
  let strongestAbs = 0;

  for (const key of keys) {
    const stat = state.patternMemory[key];
    if (!stat || stat.samples <= 0) continue;

    const prefix = key.split(':')[0];
    const baseW = PATTERN_KEY_WEIGHTS[prefix] ?? 0.8;
    const totalMass = stat.emaBig + stat.emaSmall;
    if (totalMass <= 0.05) continue;

    // Stronger Bayesian smoothing (+1.6 / +3.2) prevents tiny 2-3 sample streaks from locking bias to +-100%
    const probBig = (stat.emaBig + 1.6) / (totalMass + 3.2);
    const shift = (probBig - 0.5) * 2; // [-1, +1]
    const maturity = clamp(stat.samples / 4.0, 0.2, 1.0);
    const w = baseW * maturity;

    weightedScore += shift * w;
    totalWeight += w;
    if (stat.samples > maxSamples) maxSamples = stat.samples;

    if (Math.abs(shift) * w > strongestAbs) {
      strongestAbs = Math.abs(shift) * w;
      strongestKey = key;
    }

    // Track if this exact tail pattern has recently produced net loss traps
    const netTrap = stat.lossTraps - (stat.winHits + stat.jackpotHits * 1.3) * 0.45;
    if (netTrap > 0.6) {
      trapSignal += Math.min(8, netTrap * 3.2) * (baseW / 1.2);
    }
  }

  if (totalWeight <= 0) {
    return {
      bias: 0,
      confidence: 0,
      trapRiskBonus: 0,
      matchedSignature: 'COLD',
    };
  }

  const rawBias = clamp(weightedScore / totalWeight, -1, 1);
  const confidence = clamp(
    (state.learningEpochs / 12) * 0.45 + Math.min(1, maxSamples / 5) * 0.55,
    0,
    1,
  );

  return {
    bias: rawBias,
    confidence,
    trapRiskBonus: Math.round(clamp(trapSignal, 0, 14)),
    matchedSignature: strongestKey,
  };
}

export interface OnlineUpdateInput {
  chronologicalBefore: number[];
  actualNum: number;
  outcome: 'win' | 'loss' | 'jackpot' | 'skipped' | 'shadow';
  predictedSide: 'BIG' | 'SMALL';
  /** Individual votes [-1..+1] of all 900 ensemble models before outcome */
  modelVotes900?: number[];
  /** Directions of all 90 analytical models M01..M90 before outcome */
  modelDirections90?: ModelDirection[];
  /** Per-family verdicts / netScores prior to settlement */
  familyBreakdown?: Array<{
    name: LearnerFamilyName;
    verdict: 'BIG' | 'SMALL';
    netScore?: number;
  }>;
  /** Digit scoring channel leaders for the predicted pool (used to train predNum/predNum2 selectors) */
  digitChannelLeaders?: {
    gapTop2?: number[];
    markovTop2?: number[];
    phaseTop2?: number[];
    recencyTop2?: number[];
  };
  /** Pattern Engine v9.0 detector votes prior to settlement */
  patternV9Votes?: PatternV9DetectorVote[];
  /** Predicted primary digit for anti-repeat rotation */
  predictedNum?: number;
  /** Pattern Engine v9.0 predicted side prior to settlement */
  patternV9Size?: 'BIG' | 'SMALL';
}

/**
 * Applies one chronological learning step after a draw settles (or shadow-evaluates).
 * Updates all 900 ensemble weights, all 90 analytical weights, family weights,
 * dynamic pattern outcome memory, and digit-selection channel weights.
 */
export function updateOnlineLearner(
  prevState: OnlineLearnerState,
  input: OnlineUpdateInput,
): OnlineLearnerState {
  const next = cloneOnlineLearnerState(prevState);
  const actualIsBig = isBigDigit(input.actualNum);
  const actualSign = actualIsBig ? 1 : -1;
  const actualSide: 'BIG' | 'SMALL' = actualIsBig ? 'BIG' : 'SMALL';
  const isShadowLike = input.outcome === 'shadow' || input.outcome === 'skipped';

  next.learningEpochs += 1;
  if (input.outcome === 'win') next.winLessons += 1;
  else if (input.outcome === 'jackpot') next.jackpotLessons += 1;
  else if (input.outcome === 'loss') next.lossLessons += 1;
  else next.shadowLessons += 1;

  // Outcome-calibrated learning rates & faster mean-reversion decay so models adapt cleanly to flips
  const weightDecay = isShadowLike ? 0.92 : 0.87;
  const rewardEta =
    input.outcome === 'loss'
      ? 0.16 // Strong reward for models that dissented from losing crowd and called true side
      : input.outcome === 'jackpot'
        ? 0.13 // Coalition lock on jackpot runs
        : input.outcome === 'win'
          ? 0.08
          : 0.06;

  const penaltyEta =
    input.outcome === 'loss'
      ? 0.15 // Clear penalty on models that pushed the losing prediction
      : input.outcome === 'jackpot'
        ? 0.07
        : input.outcome === 'win'
          ? 0.05
          : 0.06;

  // 1. Update ALL 10,000 individual ensemble model weights
  if (input.modelVotes900 && input.modelVotes900.length === TOTAL_ENSEMBLE_MODELS) {
    for (let i = 0; i < TOTAL_ENSEMBLE_MODELS; i++) {
      const vote = input.modelVotes900[i];
      // Mean-reversion toward 1.0 keeps weights agile across regime shifts
      let w = 1.0 + (next.modelWeights900[i] - 1.0) * weightDecay;

      if (Math.abs(vote) > 0.04) {
        const voteSign = vote > 0 ? 1 : -1;
        const strength = clamp(Math.abs(vote), 0.25, 1.0);
        if (voteSign === actualSign) {
          w *= Math.exp(rewardEta * strength);
        } else {
          w *= Math.exp(-penaltyEta * strength);
        }
      }
      next.modelWeights900[i] = Number(clamp(w, 0.3, 2.5).toFixed(4));
    }
  }

  // 2. Update ALL 90 individual Analytical Framework model weights (M01..M90)
  if (input.modelDirections90 && input.modelDirections90.length === TOTAL_FRAMEWORK_MODELS) {
    for (let i = 0; i < TOTAL_FRAMEWORK_MODELS; i++) {
      const dir = input.modelDirections90[i];
      let w = 1.0 + (next.modelWeights90[i] - 1.0) * weightDecay;
      if (dir === 'BIG' || dir === 'SMALL') {
        const isCorrect = dir === actualSide;
        w *= Math.exp(isCorrect ? rewardEta * 0.95 : -penaltyEta * 0.95);
      }
      next.modelWeights90[i] = Number(clamp(w, 0.35, 2.4).toFixed(4));
    }
  }

  // 3. Update Family-level weights & live accuracy EMA across the 6 families
  const boostedFamilies: string[] = [];
  const penalizedFamilies: string[] = [];
  if (input.familyBreakdown && input.familyBreakdown.length > 0) {
    for (const fam of input.familyBreakdown) {
      const stats = next.familyStats[fam.name];
      if (!stats) continue;

      const isHit = fam.verdict === actualSide;
      stats.total += 1;
      if (isHit) stats.hits += 1;
      const emaAlpha = isShadowLike ? 0.14 : 0.22;
      stats.emaAccuracy = stats.emaAccuracy * (1 - emaAlpha) + (isHit ? 1 : 0) * emaAlpha;

      let fw = 1.0 + (next.familyWeights[fam.name] - 1.0) * weightDecay;
      if (isHit) {
        fw *= Math.exp(rewardEta * 0.85);
        if (fw > 1.08) boostedFamilies.push(fam.name);
      } else {
        fw *= Math.exp(-penaltyEta * 0.85);
        if (fw < 0.94) penalizedFamilies.push(fam.name);
      }
      next.familyWeights[fam.name] = Number(clamp(fw, 0.4, 2.2).toFixed(4));
    }
  } else {
    // Fallback if caller didn't supply per-family breakdown (e.g. legacy mock tests)
    for (const famName of FAMILY_ORDER) {
      const stats = next.familyStats[famName];
      const isHit = input.predictedSide === actualSide;
      stats.total += 1;
      if (isHit) stats.hits += 1;
      stats.emaAccuracy = stats.emaAccuracy * 0.8 + (isHit ? 1 : 0) * 0.2;
    }
  }

  // 4. Update Dynamic Pattern Outcome Memory (learns actual transitions with agile forgetting)
  const patternKeys = extractActivePatternKeys(input.chronologicalBefore);
  const patDecay = 0.78;
  const patGain =
    input.outcome === 'jackpot'
      ? 1.25
      : input.outcome === 'loss'
        ? 1.15
        : input.outcome === 'win'
          ? 1.0
          : 0.7;

  for (const key of patternKeys) {
    const existing = next.patternMemory[key] ?? {
      emaBig: 0,
      emaSmall: 0,
      lossTraps: 0,
      winHits: 0,
      jackpotHits: 0,
      samples: 0,
    };

    existing.emaBig = existing.emaBig * patDecay + (actualIsBig ? patGain : 0);
    existing.emaSmall = existing.emaSmall * patDecay + (!actualIsBig ? patGain : 0);
    existing.samples += 1;

    if (input.outcome === 'loss') {
      existing.lossTraps = existing.lossTraps * 0.85 + 1.0;
    } else if (input.outcome === 'win') {
      existing.winHits = existing.winHits * 0.85 + 1.0;
      existing.lossTraps *= 0.85;
    } else if (input.outcome === 'jackpot') {
      existing.jackpotHits = existing.jackpotHits * 0.85 + 1.0;
      existing.lossTraps *= 0.8;
    } else {
      existing.lossTraps *= 0.92;
    }

    next.patternMemory[key] = existing;
  }

  // Bound pattern dictionary size safely (LRU-like prune of oldest low-sample keys if > 180)
  const patEntries = Object.entries(next.patternMemory);
  if (patEntries.length > 180) {
    patEntries
      .sort((a, b) => a[1].samples - b[1].samples)
      .slice(0, patEntries.length - 160)
      .forEach(([k]) => {
        delete next.patternMemory[k];
      });
  }

  // 5. Update Digit Selection Channel Weights (gap / markov / phase / recency)
  if (input.digitChannelLeaders) {
    const channels: Array<keyof DigitChannelWeights> = ['gap', 'markov', 'phase', 'recency'];
    const mapLeaders: Record<keyof DigitChannelWeights, number[] | undefined> = {
      gap: input.digitChannelLeaders.gapTop2,
      markov: input.digitChannelLeaders.markovTop2,
      phase: input.digitChannelLeaders.phaseTop2,
      recency: input.digitChannelLeaders.recencyTop2,
    };

    for (const ch of channels) {
      const leaders = mapLeaders[ch];
      let w = 1.0 + (next.digitChannelWeights[ch] - 1.0) * 0.94;
      if (leaders && leaders.length > 0) {
        const hitExact = leaders[0] === input.actualNum;
        const hitTop2 = leaders.includes(input.actualNum);
        if (hitExact) w *= 1.1;
        else if (hitTop2) w *= 1.05;
        else if (isBigDigit(leaders[0]) === actualIsBig) w *= 0.985; // missed exact digit inside winning side
      }
      next.digitChannelWeights[ch] = Number(clamp(w, 0.45, 2.1).toFixed(4));
    }
  }

  // 6. Train all 10 independent ML Brain models online (including 2-Layer Neural MLP & Hedge Attention Brain)
  next.trainedAiState = trainAiModelsStep(
    next.trainedAiState ?? createTrainedAiEnsembleState(),
    input.chronologicalBefore,
    input.actualNum,
  );

  // 7. Learn strictly causally into the Indexed Historical Pattern Knowledge Base (capacity 1,000,000 real patterns)
  if (!next.patternKnowledgeBase) {
    next.patternKnowledgeBase = new PagedPatternKnowledgeBase();
  }
  learnPatternStep(next.patternKnowledgeBase, input.chronologicalBefore, input.actualNum);

  // 8. Train causal RED/GREEN Color ML ensemble online
  next.colorLearnerState = trainColorModelsStep(
    next.colorLearnerState ?? createColorOnlineLearnerState(),
    input.chronologicalBefore,
    input.actualNum,
  );

  // 8b. Update Pattern Engine v9.0 adaptive detector hit/miss performance & outcome/digit buffers
  if (!next.patternV9Perf) next.patternV9Perf = {};
  if (input.patternV9Votes && input.patternV9Votes.length > 0) {
    const v9StepGain = isShadowLike ? 0.65 : 1.0;
    for (const vote of input.patternV9Votes) {
      const entry = next.patternV9Perf[vote.tag] ?? { hit: 0, miss: 0 };
      const decayedHit = entry.hit * 0.94;
      const decayedMiss = entry.miss * 0.94;
      const isHit = vote.size === actualSide;
      next.patternV9Perf[vote.tag] = {
        hit: Number((decayedHit + (isHit ? v9StepGain : 0)).toFixed(4)),
        miss: Number((decayedMiss + (isHit ? 0 : v9StepGain)).toFixed(4)),
      };
    }
  }
  const v9PredSize = input.patternV9Size ?? input.predictedSide;
  const v9Outcomes = next.patternV9Outcomes ? next.patternV9Outcomes.slice() : [];
  v9Outcomes.push({
    predictedSize: v9PredSize,
    actualSize: actualSide,
    correct: v9PredSize === actualSide,
  });
  next.patternV9Outcomes = v9Outcomes.slice(-15);

  if (
    input.outcome !== 'skipped' &&
    typeof input.predictedNum === 'number' &&
    Number.isInteger(input.predictedNum) &&
    input.predictedNum >= 0 &&
    input.predictedNum <= 9
  ) {
    const recentDigits = next.recentPredictedDigitsV9 ? next.recentPredictedDigitsV9.slice() : [];
    recentDigits.push(input.predictedNum);
    next.recentPredictedDigitsV9 = recentDigits.slice(-10);
  }

  // 9. Compose concise adaptation note summarizing what the engine learned this round
  const rankedFams = FAMILY_ORDER.slice().sort(
    (a, b) => next.familyWeights[b] - next.familyWeights[a],
  );
  const topFam = rankedFams[0];
  if (input.outcome === 'loss') {
    const downNote = penalizedFamilies.length > 0 ? `; reduced ${penalizedFamilies[0]}` : '';
    next.recentAdaptationNote = `Loss lesson applied: boosted ${topFam} (${next.familyWeights[topFam].toFixed(2)}x) & updated ${patternKeys[0] ?? 'pattern'} trap memory${downNote}.`;
  } else if (input.outcome === 'jackpot') {
    next.recentAdaptationNote = `Jackpot coalition lock: ${topFam} (${next.familyWeights[topFam].toFixed(2)}x) & winning pattern reinforced.`;
  } else if (input.outcome === 'win') {
    next.recentAdaptationNote = `Win calibration: ${topFam} (${next.familyWeights[topFam].toFixed(2)}x) & active M01..M90 leaders reinforced.`;
  } else {
    next.recentAdaptationNote = `Shadow step #${next.learningEpochs}: calibrated 10 ML Brain & 10,000+90 weights (${topFam} ${next.familyWeights[topFam].toFixed(2)}x).`;
  }

  return next;
}

/**
 * Produces compact diagnostics for UI display, Gemini H4 context, and ensemble metadata.
 */
export function summarizeOnlineLearner(
  state: OnlineLearnerState | undefined,
  chronological: number[],
): OnlineLearningSummary {
  const s = state ?? createOnlineLearnerState();
  const rankedFams = FAMILY_ORDER.slice().sort(
    (a, b) => s.familyWeights[b] - s.familyWeights[a],
  );
  const topFamily = rankedFams[0];
  const weakestFamily = rankedFams[rankedFams.length - 1];

  const familyAccuracyPct: Record<LearnerFamilyName, number> = {
    'Markov Chain': Math.round(s.familyStats['Markov Chain'].emaAccuracy * 100),
    Bayesian: Math.round(s.familyStats.Bayesian.emaAccuracy * 100),
    Streak: Math.round(s.familyStats.Streak.emaAccuracy * 100),
    Momentum: Math.round(s.familyStats.Momentum.emaAccuracy * 100),
    Autocorrelation: Math.round(s.familyStats.Autocorrelation.emaAccuracy * 100),
    'N-Gram': Math.round(s.familyStats['N-Gram'].emaAccuracy * 100),
  };

  const topAnalyticalIds = s.modelWeights90
    .map((w, idx) => ({ id: `M${String(idx + 1).padStart(2, '0')}`, w }))
    .sort((a, b) => b.w - a.w)
    .slice(0, 3)
    .map((x) => x.id);

  const avgActiveWeight900 = Number(
    (
      s.modelWeights900.reduce((acc, w) => acc + w, 0) /
      Math.max(1, s.modelWeights900.length)
    ).toFixed(3),
  );

  const patQuery = queryLearnedPatternBias(s, chronological);
  const aiState = s.trainedAiState;
  const meanTrainedAiBrier = aiState
    ? Number(
        (
          aiState.brierEma.reduce((acc, v) => acc + v, 0) /
          Math.max(1, aiState.brierEma.length)
        ).toFixed(4),
      )
    : 0.25;
  const meanTrainedAiAccuracyPct = aiState
    ? Math.round(
        (aiState.accuracyEma.reduce((acc, v) => acc + v, 0) /
          Math.max(1, aiState.accuracyEma.length)) *
          100,
      )
    : 50;

  const colorSt = s.colorLearnerState;
  const colorMlAccuracyPct = colorSt ? Math.round(colorSt.accuracyEma * 100) : 50;
  const colorMlBrier = colorSt ? Number(colorSt.brierEma.toFixed(4)) : 0.25;

  return {
    learningEpochs: s.learningEpochs,
    winLessons: s.winLessons,
    jackpotLessons: s.jackpotLessons,
    lossLessons: s.lossLessons,
    shadowLessons: s.shadowLessons,
    topFamily,
    topFamilyAccuracyPct: familyAccuracyPct[topFamily],
    weakestFamily,
    familyWeightMultipliers: { ...s.familyWeights },
    familyAccuracyPct,
    learnedPatternBias: Math.round(patQuery.bias * 100),
    patternConfidencePct: Math.round(patQuery.confidence * 100),
    patternTrapRiskBonus: patQuery.trapRiskBonus,
    topAnalyticalIds,
    avgActiveWeight900,
    meanTrainedAiBrier,
    meanTrainedAiAccuracyPct,
    colorMlAccuracyPct,
    colorMlBrier,
    recentAdaptationNote: s.recentAdaptationNote,
  };
}
