/**
 * AERIX AI · 1-Billion Addressable AI Model Space & Real Multi-Expert AI Brain
 *
 * Strictly separates and honestly reports all 4 analytical tiers without ever
 * misrepresenting addressable config coordinates as separately trained models:
 *
 *   1. Independent Trained AI Brain (10 distinct online ML experts + Softmax Attention Gate):
 *      - AI-LR-L2       : Online L2-Regularized Logistic Regression (SGD, 14 causal features)
 *      - AI-PA-II       : Passive-Aggressive II Linear Margin Classifier (14 features)
 *      - AI-GNB         : Online Gaussian Naive Bayes Classifier (14 features)
 *      - AI-RBF-RIDGE   : Odd-Fourier Nonlinear Kernel Ridge Learner (14 basis dims)
 *      - AI-RLS-ARX     : Recursive Least Squares Autoregressive Exogenous Tracker (order 6)
 *      - AI-MC-DIRICHLET: Exponentially-Forgotten Order-3 Dirichlet Markov Expert
 *      - AI-DIGIT-SMX   : 10-Class Multinomial Softmax Digit Distribution Learner
 *      - AI-META-STACK  : Online Logistic Meta-Stacker Combiner
 *      - AI-NEURAL-MLP  : 2-Layer Online Backprop Tanh Neural Network (14 -> 8 -> 1)
 *      - AI-BRAIN-ATTN  : Exponential-Hedge Context-Attention Meta-Brain
 *
 *   2. Independent Statistical Models (90 analytical formulas M01..M90 from analyticalFramework90.ts)
 *
 *   3. Parameterized Executable Model Instances (10,000 live weighted rule/Bayesian/streak/
 *      momentum/autocorrelation/n-gram rules evaluated every round)
 *
 *   4. 1,000,000,000 (1 Billion) Addressable Model Configuration Space:
 *      Exact O(1) bijective coordinate space [10 families × 25 windows × 20 encodings ×
 *      20 decay tiers × 25 thresholds × 40 gain tiers = 1,000,000,000 unique configs],
 *      explored each round via a causal walk-forward resource-aware batch evaluator.
 */

import { fnv1a32 } from './dataIntegrity';

export type ModelCategory =
  | 'INDEPENDENT_TRAINED_AI'
  | 'INDEPENDENT_STATISTICAL'
  | 'PARAMETERIZED_INSTANCE'
  | 'PARAMETERIZED_CONFIG';

export interface ModelDescriptor {
  id: string;
  name: string;
  category: ModelCategory;
  family: string;
  config: Record<string, number | string>;
  active: boolean;
}

export interface ModelPredictionRecord {
  modelId: string;
  category: ModelCategory;
  family: string;
  probBig: number; // calibrated [0.02..0.98]
  direction: 'BIG' | 'SMALL' | 'NEUTRAL';
  confidence: number; // |probBig - 0.5| * 2 in [0..1]
  brierEma: number;
  accuracyEma: number;
  samples: number;
}

export interface ArchitectureTierCounts {
  independentTrainedAi: number;
  independentStatistical: number;
  parameterizedExecutableInstances: number;
  parameterizedConfigSpaceTotal: number;
  billionConfigSpaceTotal: number;
  customRegisteredModels: number;
  customRemovedModels: number;
  executableBatchSizeConfigs: number;
  executionTimeMs: number;
  estimatedMemoryKb: number;
}

export const FEATURE_DIM = 14;
export const NUM_TRAINED_AI_MODELS = 10;
export const MLP_HIDDEN_DIM = 8;

export interface TrainedAiEnsembleState {
  // Linear / Margin models (dim = 14)
  lrWeights: Float64Array;
  lrBias: number;
  paWeights: Float64Array;
  paBias: number;
  // Gaussian Naive Bayes running means/variances for BIG(1) and SMALL(0)
  gnbCountBig: number;
  gnbCountSmall: number;
  gnbMeanBig: Float64Array;
  gnbVarBig: Float64Array;
  gnbMeanSmall: Float64Array;
  gnbVarSmall: Float64Array;
  // Fourier Kernel Ridge weights (14 odd-sine random-Fourier projections)
  rbfWeights: Float64Array;
  rbfBias: number;
  // RLS ARX (6-dim autoregressive state)
  rlsWeights: Float64Array;
  rlsCovDiag: Float64Array;
  // Order-3 Dirichlet Markov transition pseudo-counts (8 contexts x [small, big])
  dirichletCounts: Float64Array; // length 16
  // 10-class Softmax Digit weights (10 x 6 features)
  digitWeights: Float64Array; // length 60
  digitBias: Float64Array; // length 10
  // Meta-stacker over 7 base experts
  metaWeights: Float64Array;
  metaBias: number;
  // 2-Layer Online Backprop Neural MLP (14 -> 8 -> 1)
  mlpW1: Float64Array; // 8 * 14 = 112
  mlpB1: Float64Array; // 8
  mlpW2: Float64Array; // 8
  mlpB2: number;
  // Exponential-Hedge Attention Meta-Brain over 9 experts [0..8]
  hedgeWeights: Float64Array; // length 9 (unnormalized log weights)
  attnContextWeights: Float64Array; // 9 * 4 compact regime context affinities
  // Per-model prequential out-of-sample metrics (10 models)
  samples: Uint32Array;
  correctCount: Uint32Array;
  accuracyEma: Float64Array;
  brierEma: Float64Array;
  logLossEma: Float64Array;
  // Last predictions cache
  lastFeatures?: Float64Array;
  lastBaseProbs?: Float64Array;
  // Rotating batch offset inside the 1,000,000,000 addressable config space
  configCursor: number;
}

export const TARGET_BILLION_CONFIG_SPACE_SIZE = 1_000_000_000;
export const TARGET_CONFIG_SPACE_SIZE = TARGET_BILLION_CONFIG_SPACE_SIZE;

export const CONFIG_FAMILIES = [
  'MARKOV',
  'BAYES',
  'STREAK',
  'MOMENTUM',
  'AUTOCORR',
  'NGRAM',
  'CYCLIC_2X2',
  'GALLOP_2_1',
  'MEAN_REV',
  'SPECTRAL',
] as const;

export const TRAINED_AI_MODEL_SPECS: ReadonlyArray<{
  id: string;
  name: string;
  family: string;
  config: Record<string, number | string>;
}> = [
  {
    id: 'AI-LR-L2',
    name: 'Online L2 Logistic Regression (SGD)',
    family: 'Linear Discriminative',
    config: { features: FEATURE_DIM, lr: 0.08, l2: 0.015 },
  },
  {
    id: 'AI-PA-II',
    name: 'Passive-Aggressive II Margin Classifier',
    family: 'Margin Perceptron',
    config: { features: FEATURE_DIM, C: 0.65 },
  },
  {
    id: 'AI-GNB',
    name: 'Online Gaussian Naive Bayes',
    family: 'Generative Probabilistic',
    config: { features: FEATURE_DIM, varSmoothing: 0.05 },
  },
  {
    id: 'AI-RBF-RIDGE',
    name: 'Fourier Odd-Sine Kernel Ridge',
    family: 'Nonlinear Kernel',
    config: { basis: FEATURE_DIM, lr: 0.06, l2: 0.02 },
  },
  {
    id: 'AI-RLS-ARX',
    name: 'Recursive Least Squares ARX Tracker',
    family: 'Adaptive Filtering',
    config: { order: 6, forgetFactor: 0.96 },
  },
  {
    id: 'AI-MC-DIRICHLET',
    name: 'Exponential-Decay Dirichlet Markov-3',
    family: 'Bayesian Sequence',
    config: { order: 3, decay: 0.96, prior: 1.0 },
  },
  {
    id: 'AI-DIGIT-SMX',
    name: '10-Class Multinomial Softmax Digit Model',
    family: 'Multinomial Neural Linear',
    config: { classes: 10, features: 6, lr: 0.07 },
  },
  {
    id: 'AI-META-STACK',
    name: 'Online Logistic Meta-Stacker',
    family: 'Stacking Combiner',
    config: { inputs: 7, lr: 0.06, l2: 0.01 },
  },
  {
    id: 'AI-NEURAL-MLP',
    name: '2-Layer Tanh Backprop Neural Network',
    family: 'Deep Nonlinear Neural',
    config: { architecture: '14-8-1', activation: 'tanh', lr: 0.055, l2: 0.012 },
  },
  {
    id: 'AI-BRAIN-ATTN',
    name: 'Exponential-Hedge Context-Attention Brain',
    family: 'Adaptive Attention Gate',
    config: { experts: 9, eta: 0.38, contextDims: 4 },
  },
];

const RBF_PROJ_A = [1.4, -0.9, 0.7, 1.1, -1.3, 0.5, 0.8, -0.6, 1.2, -0.7, 0.9, -1.1, 0.6, -0.8];
const RBF_PROJ_B = [-0.7, 1.2, -1.1, 0.6, 0.9, -1.4, 0.4, 1.0, -0.8, 1.3, -0.5, 0.9, -1.2, 0.7];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function sigmoid(z: number): number {
  const c = clamp(z, -16, 16);
  return 1 / (1 + Math.exp(-c));
}

function deterministicInitWeight(seed: number): number {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 0.28;
}

export function createTrainedAiEnsembleState(): TrainedAiEnsembleState {
  const mlpW1 = new Float64Array(MLP_HIDDEN_DIM * FEATURE_DIM);
  for (let i = 0; i < mlpW1.length; i++) {
    mlpW1[i] = deterministicInitWeight(i + 1);
  }
  const mlpW2 = new Float64Array(MLP_HIDDEN_DIM);
  for (let h = 0; h < MLP_HIDDEN_DIM; h++) {
    mlpW2[h] = (h % 2 === 0 ? 1 : -1) * 0.22 + deterministicInitWeight(500 + h) * 0.4;
  }

  return {
    lrWeights: new Float64Array(FEATURE_DIM),
    lrBias: 0,
    paWeights: new Float64Array(FEATURE_DIM),
    paBias: 0,
    gnbCountBig: 1,
    gnbCountSmall: 1,
    gnbMeanBig: new Float64Array(FEATURE_DIM),
    gnbVarBig: new Float64Array(FEATURE_DIM).fill(0.35),
    gnbMeanSmall: new Float64Array(FEATURE_DIM),
    gnbVarSmall: new Float64Array(FEATURE_DIM).fill(0.35),
    rbfWeights: new Float64Array(FEATURE_DIM),
    rbfBias: 0,
    rlsWeights: new Float64Array(6),
    rlsCovDiag: new Float64Array(6).fill(2.0),
    dirichletCounts: new Float64Array(16).fill(1.0),
    digitWeights: new Float64Array(60),
    digitBias: new Float64Array(10),
    metaWeights: new Float64Array(7).fill(0.22),
    metaBias: 0,
    mlpW1,
    mlpB1: new Float64Array(MLP_HIDDEN_DIM),
    mlpW2,
    mlpB2: 0,
    hedgeWeights: new Float64Array(9).fill(0),
    attnContextWeights: new Float64Array(36),
    samples: new Uint32Array(NUM_TRAINED_AI_MODELS),
    correctCount: new Uint32Array(NUM_TRAINED_AI_MODELS),
    accuracyEma: new Float64Array(NUM_TRAINED_AI_MODELS).fill(0.5),
    brierEma: new Float64Array(NUM_TRAINED_AI_MODELS).fill(0.25),
    logLossEma: new Float64Array(NUM_TRAINED_AI_MODELS).fill(0.693),
    configCursor: 0,
  };
}

export function cloneTrainedAiState(src: TrainedAiEnsembleState): TrainedAiEnsembleState {
  return {
    lrWeights: new Float64Array(src.lrWeights),
    lrBias: src.lrBias,
    paWeights: new Float64Array(src.paWeights),
    paBias: src.paBias,
    gnbCountBig: src.gnbCountBig,
    gnbCountSmall: src.gnbCountSmall,
    gnbMeanBig: new Float64Array(src.gnbMeanBig),
    gnbVarBig: new Float64Array(src.gnbVarBig),
    gnbMeanSmall: new Float64Array(src.gnbMeanSmall),
    gnbVarSmall: new Float64Array(src.gnbVarSmall),
    rbfWeights: new Float64Array(src.rbfWeights),
    rbfBias: src.rbfBias,
    rlsWeights: new Float64Array(src.rlsWeights),
    rlsCovDiag: new Float64Array(src.rlsCovDiag),
    dirichletCounts: new Float64Array(src.dirichletCounts),
    digitWeights: new Float64Array(src.digitWeights),
    digitBias: new Float64Array(src.digitBias),
    metaWeights: new Float64Array(src.metaWeights),
    metaBias: src.metaBias,
    mlpW1: new Float64Array(src.mlpW1),
    mlpB1: new Float64Array(src.mlpB1),
    mlpW2: new Float64Array(src.mlpW2),
    mlpB2: src.mlpB2,
    hedgeWeights: new Float64Array(src.hedgeWeights),
    attnContextWeights: new Float64Array(src.attnContextWeights),
    samples: new Uint32Array(src.samples),
    correctCount: new Uint32Array(src.correctCount),
    accuracyEma: new Float64Array(src.accuracyEma),
    brierEma: new Float64Array(src.brierEma),
    logLossEma: new Float64Array(src.logLossEma),
    lastFeatures: src.lastFeatures ? new Float64Array(src.lastFeatures) : undefined,
    lastBaseProbs: src.lastBaseProbs ? new Float64Array(src.lastBaseProbs) : undefined,
    configCursor: src.configCursor,
  };
}

/**
 * Extracts bounded causal feature vector (dim=14) strictly from history before target round.
 * Every feature is strictly mirror-antisymmetric under `d -> 9 - d` (f_mirror === -f).
 */
export function extractCausalFeatureVector(chronologicalDigits: readonly number[]): Float64Array {
  const f = new Float64Array(FEATURE_DIM);
  const n = chronologicalDigits.length;
  if (n === 0) return f;

  const bitAt = (idxFromEnd: number): number => {
    const idx = n - 1 - idxFromEnd;
    if (idx < 0) return 0;
    return chronologicalDigits[idx] >= 5 ? 1 : -1;
  };

  // f[0..3]: 4 most recent BIG(+1)/SMALL(-1) lags
  f[0] = bitAt(0);
  f[1] = bitAt(1);
  f[2] = bitAt(2);
  f[3] = bitAt(3);

  // f[4]: signed run-length of current streak (normalized /5)
  const latestBit = chronologicalDigits[n - 1] >= 5 ? 1 : 0;
  let run = 1;
  for (let i = n - 2; i >= Math.max(0, n - 12); i--) {
    const b = chronologicalDigits[i] >= 5 ? 1 : 0;
    if (b === latestBit) run++;
    else break;
  }
  f[4] = clamp(((latestBit === 1 ? 1 : -1) * run) / 5, -1.5, 1.5);

  // f[5]: short-window (6) centered BIG balance [-1..+1]
  const w6 = Math.min(6, n);
  let big6 = 0;
  let sum6 = 0;
  for (let i = n - w6; i < n; i++) {
    if (chronologicalDigits[i] >= 5) big6++;
    sum6 += chronologicalDigits[i];
  }
  f[5] = (big6 / w6 - 0.5) * 2;

  // f[6]: macro-window (16) centered BIG balance [-1..+1]
  const w16 = Math.min(16, n);
  let big16 = 0;
  for (let i = n - w16; i < n; i++) {
    if (chronologicalDigits[i] >= 5) big16++;
  }
  f[6] = (big16 / w16 - 0.5) * 2;

  // f[7]: normalized deviation of 6-draw digit mean from 4.5 (strictly odd under 9 - d)
  f[7] = clamp((sum6 / w6 - 4.5) / 3.0, -1.5, 1.5);

  // Compute recent alternation rate (invariant under 9 - d) -> combine with f[0] for odd directional features
  const wAlt = Math.min(9, n);
  let altRate = 0.5;
  if (wAlt >= 2) {
    let alts = 0;
    for (let i = n - wAlt + 1; i < n; i++) {
      if ((chronologicalDigits[i - 1] >= 5) !== (chronologicalDigits[i] >= 5)) alts++;
    }
    altRate = alts / (wAlt - 1);
  }
  // f[8]: continuation-vs-alternation predictor: >0 favors flip if altRate>0.5, persist if altRate<0.5
  f[8] = f[0] * (1 - 2 * altRate);
  // f[9]: excess zig-zag flip drive
  f[9] = -f[0] * Math.max(0, (altRate - 0.5) * 2);

  // f[10]: lag-2 twin/cycle predictor (lag-2 autocorrelation * lag-2 sign -> strictly odd under 9 - d)
  const w2 = Math.min(12, n);
  if (w2 >= 4) {
    let c2Sum = 0;
    for (let i = n - w2 + 2; i < n; i++) {
      const bNow = chronologicalDigits[i] >= 5 ? 1 : -1;
      const bLag2 = chronologicalDigits[i - 2] >= 5 ? 1 : -1;
      c2Sum += bNow * bLag2;
    }
    const r2 = c2Sum / (w2 - 2);
    f[10] = clamp(r2 * f[1], -1.2, 1.2);
  }

  // f[11]: empirical Order-2 Markov conditional balance inside prefix [0..n-2]
  if (n >= 5) {
    const p1 = chronologicalDigits[n - 2] >= 5 ? 1 : 0;
    const p2 = chronologicalDigits[n - 1] >= 5 ? 1 : 0;
    let mBig = 0;
    let mSmall = 0;
    for (let i = 2; i < n; i++) {
      const prevA = chronologicalDigits[i - 2] >= 5 ? 1 : 0;
      const prevB = chronologicalDigits[i - 1] >= 5 ? 1 : 0;
      if (prevA === p1 && prevB === p2) {
        const w = 0.5 + 0.5 * (i / n);
        if (chronologicalDigits[i] >= 5) mBig += w;
        else mSmall += w;
      }
    }
    f[11] = (mBig - mSmall) / (mBig + mSmall + 1.5);
  }

  // f[12]: short-vs-macro balance divergence (momentum burst / local regime shift)
  f[12] = clamp(f[5] - f[6], -1.5, 1.5);

  // f[13]: weighted recent digit excursion around 4.5
  const d0 = (chronologicalDigits[n - 1] - 4.5) / 4.5;
  const d1 = n >= 2 ? (chronologicalDigits[n - 2] - 4.5) / 4.5 : 0;
  f[13] = clamp(d0 * 0.65 + d1 * 0.35, -1.2, 1.2);

  return f;
}

/**
 * Odd-Sine random-Fourier projection: strictly antisymmetric `rbf(-x) === -rbf(x)`.
 */
function buildRbfFeatures(x: Float64Array): Float64Array {
  const out = new Float64Array(FEATURE_DIM);
  for (let k = 0; k < FEATURE_DIM; k++) {
    const z =
      x[0] * RBF_PROJ_A[k] +
      x[4] * RBF_PROJ_B[k] +
      x[8] * RBF_PROJ_A[(k + 5) % FEATURE_DIM] +
      x[10] * RBF_PROJ_B[(k + 7) % FEATURE_DIM] +
      x[12] * RBF_PROJ_A[(k + 3) % FEATURE_DIM];
    out[k] = Math.sin(z);
  }
  return out;
}

function getOrder3ContextIndex(digits: readonly number[]): number {
  const n = digits.length;
  if (n < 3) return 0;
  const b0 = digits[n - 3] >= 5 ? 1 : 0;
  const b1 = digits[n - 2] >= 5 ? 1 : 0;
  const b2 = digits[n - 1] >= 5 ? 1 : 0;
  return (b0 << 2) | (b1 << 1) | b2;
}

function extractAttentionContext4(x: Float64Array): [number, number, number, number] {
  return [
    clamp(Math.abs(x[4]), 0, 1.5), // streak intensity (mirror-invariant)
    clamp(Math.abs(x[8]), 0, 1.5), // continuation vs zig-zag intensity
    clamp(Math.abs(x[10]), 0, 1.2), // lag-2 twin/cycle strength
    clamp(Math.abs(x[12]), 0, 1.5), // local-vs-macro divergence
  ];
}

function forwardMlp(
  x: Float64Array,
  state: TrainedAiEnsembleState,
): { prob: number; hidden: Float64Array } {
  const hidden = new Float64Array(MLP_HIDDEN_DIM);
  for (let h = 0; h < MLP_HIDDEN_DIM; h++) {
    let z = state.mlpB1[h];
    const row = h * FEATURE_DIM;
    for (let i = 0; i < FEATURE_DIM; i++) {
      z += state.mlpW1[row + i] * x[i];
    }
    hidden[h] = Math.tanh(clamp(z, -6, 6));
  }
  let outZ = state.mlpB2;
  for (let h = 0; h < MLP_HIDDEN_DIM; h++) {
    outZ += state.mlpW2[h] * hidden[h];
  }
  return {
    prob: clamp(sigmoid(outZ), 0.05, 0.95),
    hidden,
  };
}

/**
 * Runs forward inference across all 10 independent online-trained AI Brain experts.
 */
export function evaluateTrainedAiModels(
  chronologicalDigits: readonly number[],
  state: TrainedAiEnsembleState,
): {
  records: ModelPredictionRecord[];
  combinedProbBig: number;
  activeBrainExpert: string;
  aiBrainMeanAccPct: number;
  aiBrainBestAccPct: number;
  aiBrainGateConfidence: number;
  features: Float64Array;
  baseProbs: Float64Array;
} {
  const x = extractCausalFeatureVector(chronologicalDigits);
  const probs = new Float64Array(NUM_TRAINED_AI_MODELS);

  // 1. AI-LR-L2
  let zLr = state.lrBias;
  for (let i = 0; i < FEATURE_DIM; i++) zLr += state.lrWeights[i] * x[i];
  probs[0] = clamp(sigmoid(zLr), 0.05, 0.95);

  // 2. AI-PA-II
  let zPa = state.paBias;
  for (let i = 0; i < FEATURE_DIM; i++) zPa += state.paWeights[i] * x[i];
  probs[1] = clamp(sigmoid(zPa * 1.15), 0.05, 0.95);

  // 3. AI-GNB
  let logOddsGnb = Math.log((state.gnbCountBig + 0.5) / (state.gnbCountSmall + 0.5));
  for (let i = 0; i < FEATURE_DIM; i++) {
    const vb = Math.max(0.05, state.gnbVarBig[i]);
    const vs = Math.max(0.05, state.gnbVarSmall[i]);
    const db = x[i] - state.gnbMeanBig[i];
    const ds = x[i] - state.gnbMeanSmall[i];
    logOddsGnb += 0.5 * (Math.log(vs / vb) + (ds * ds) / vs - (db * db) / vb) * 0.28;
  }
  probs[2] = clamp(sigmoid(logOddsGnb), 0.05, 0.95);

  // 4. AI-RBF-RIDGE (Odd Fourier basis)
  const rbfX = buildRbfFeatures(x);
  let zRbf = state.rbfBias;
  for (let i = 0; i < FEATURE_DIM; i++) zRbf += state.rbfWeights[i] * rbfX[i];
  probs[3] = clamp(sigmoid(zRbf), 0.05, 0.95);

  // 5. AI-RLS-ARX (order 6)
  const arInputs = [x[0], x[1], x[2], x[3], x[8], x[10]];
  let yRls = 0;
  for (let i = 0; i < 6; i++) yRls += state.rlsWeights[i] * arInputs[i];
  probs[4] = clamp(0.5 + clamp(yRls, -0.85, 0.85) * 0.5, 0.05, 0.95);

  // 6. AI-MC-DIRICHLET
  const ctxIdx = getOrder3ContextIndex(chronologicalDigits);
  const cSmall = state.dirichletCounts[ctxIdx * 2];
  const cBig = state.dirichletCounts[ctxIdx * 2 + 1];
  probs[5] = clamp(cBig / Math.max(1e-6, cBig + cSmall), 0.05, 0.95);

  // 7. AI-DIGIT-SMX (10-class softmax marginalized to BIG=5..9)
  const f6 = [1, x[0], x[4], x[8], x[10], x[12]];
  const logits = new Float64Array(10);
  let maxLogit = -Infinity;
  for (let d = 0; d < 10; d++) {
    let z = state.digitBias[d];
    const base = d * 6;
    for (let j = 0; j < 6; j++) z += state.digitWeights[base + j] * f6[j];
    logits[d] = clamp(z, -8, 8);
    if (logits[d] > maxLogit) maxLogit = logits[d];
  }
  let sumExp = 0;
  let bigExp = 0;
  for (let d = 0; d < 10; d++) {
    const e = Math.exp(logits[d] - maxLogit);
    sumExp += e;
    if (d >= 5) bigExp += e;
  }
  probs[6] = clamp(bigExp / Math.max(1e-9, sumExp), 0.05, 0.95);

  // 8. AI-META-STACK (over [0..6])
  let zMeta = state.metaBias;
  for (let i = 0; i < 7; i++) {
    zMeta += state.metaWeights[i] * ((probs[i] - 0.5) * 2);
  }
  probs[7] = clamp(sigmoid(zMeta), 0.05, 0.95);

  // 9. AI-NEURAL-MLP (14 -> 8 tanh -> 1 sigmoid)
  probs[8] = forwardMlp(x, state).prob;

  // 10. AI-BRAIN-ATTN (Exponential-Hedge + Context-Attention Gate over [0..8])
  const ctx4 = extractAttentionContext4(x);
  const gateLogits = new Float64Array(9);
  let maxGateLogit = -Infinity;
  for (let m = 0; m < 9; m++) {
    let g = state.hedgeWeights[m];
    const base = m * 4;
    for (let k = 0; k < 4; k++) {
      g += state.attnContextWeights[base + k] * ctx4[k];
    }
    // Slight preference boost for Brier-outperforming models when untrained
    g += (0.25 - state.brierEma[m]) * 2.5;
    gateLogits[m] = clamp(g, -6, 6);
    if (gateLogits[m] > maxGateLogit) maxGateLogit = gateLogits[m];
  }
  let gateSum = 0;
  const gateProbs = new Float64Array(9);
  for (let m = 0; m < 9; m++) {
    const e = Math.exp(gateLogits[m] - maxGateLogit);
    gateProbs[m] = e;
    gateSum += e;
  }
  let attnLogitSum = 0;
  let topExpertIdx = 8;
  let topGateWeight = -1;
  for (let m = 0; m < 9; m++) {
    const w = gateProbs[m] / Math.max(1e-9, gateSum);
    if (w > topGateWeight) {
      topGateWeight = w;
      topExpertIdx = m;
    }
    attnLogitSum += Math.log(probs[m] / (1 - probs[m])) * w;
  }
  probs[9] = clamp(sigmoid(attnLogitSum), 0.05, 0.95);

  const records: ModelPredictionRecord[] = TRAINED_AI_MODEL_SPECS.map((spec, idx) => {
    const p = probs[idx];
    const dir: ModelPredictionRecord['direction'] =
      Math.abs(p - 0.5) < 0.015 ? 'NEUTRAL' : p >= 0.5 ? 'BIG' : 'SMALL';
    return {
      modelId: spec.id,
      category: 'INDEPENDENT_TRAINED_AI',
      family: spec.family,
      probBig: Number(p.toFixed(4)),
      direction: dir,
      confidence: Number((Math.abs(p - 0.5) * 2).toFixed(4)),
      brierEma: Number(state.brierEma[idx].toFixed(4)),
      accuracyEma: Number(state.accuracyEma[idx].toFixed(4)),
      samples: state.samples[idx],
    };
  });

  // Calibrated synthesis weighting inverse Brier score + Attention Brain dominance
  let weightedLogitSum = 0;
  let weightTotal = 0;
  let accSum = 0;
  let bestAcc = 0.5;
  for (let i = 0; i < NUM_TRAINED_AI_MODELS; i++) {
    const baseSkillW = clamp(1.35 - state.brierEma[i] * 2.6, 0.15, 1.35);
    const tierBoost = i === 9 ? 1.45 : i === 8 ? 1.2 : 1.0;
    const skillW = baseSkillW * tierBoost;
    const logitVal = Math.log(probs[i] / (1 - probs[i]));
    weightedLogitSum += logitVal * skillW;
    weightTotal += skillW;
    accSum += state.accuracyEma[i];
    if (state.accuracyEma[i] > bestAcc) bestAcc = state.accuracyEma[i];
  }
  const combinedProbBig = clamp(
    sigmoid(weightedLogitSum / Math.max(1e-6, weightTotal)),
    0.05,
    0.95,
  );

  return {
    records,
    combinedProbBig,
    activeBrainExpert: TRAINED_AI_MODEL_SPECS[topExpertIdx]?.id ?? 'AI-BRAIN-ATTN',
    aiBrainMeanAccPct: Number(((accSum / NUM_TRAINED_AI_MODELS) * 100).toFixed(1)),
    aiBrainBestAccPct: Number((bestAcc * 100).toFixed(1)),
    aiBrainGateConfidence: Number((Math.abs(probs[9] - 0.5) * 2).toFixed(4)),
    features: x,
    baseProbs: probs,
  };
}

/**
 * Updates all 10 independent ML Brain models online strictly causally from history before `actualDigit`.
 */
export function trainAiModelsStep(
  state: TrainedAiEnsembleState,
  chronologicalBefore: readonly number[],
  actualDigit: number,
): TrainedAiEnsembleState {
  if (
    chronologicalBefore.length < 4 ||
    !Number.isInteger(actualDigit) ||
    actualDigit < 0 ||
    actualDigit > 9
  ) {
    return state;
  }

  const next = cloneTrainedAiState(state);
  const evalOut = evaluateTrainedAiModels(chronologicalBefore, next);
  const x = evalOut.features;
  const probs = evalOut.baseProbs;
  const y01 = actualDigit >= 5 ? 1 : 0;
  const ySigned = actualDigit >= 5 ? 1 : -1;

  // Record prequential out-of-sample metrics BEFORE updating parameters
  for (let m = 0; m < NUM_TRAINED_AI_MODELS; m++) {
    const p = probs[m];
    const brier = (p - y01) * (p - y01);
    const logLoss = -(y01 * Math.log(p) + (1 - y01) * Math.log(1 - p));
    const hit = (p >= 0.5 ? 1 : 0) === y01 ? 1 : 0;
    next.samples[m] += 1;
    next.correctCount[m] += hit;
    next.accuracyEma[m] = next.accuracyEma[m] * 0.90 + hit * 0.10;
    next.brierEma[m] = next.brierEma[m] * 0.90 + brier * 0.10;
    next.logLossEma[m] = next.logLossEma[m] * 0.90 + logLoss * 0.10;
  }

  // 1. Update AI-LR-L2 (SGD)
  const errLr = probs[0] - y01;
  const lr = 0.085;
  const l2 = 0.015;
  for (let i = 0; i < FEATURE_DIM; i++) {
    next.lrWeights[i] = clamp(
      next.lrWeights[i] - lr * (errLr * x[i] + l2 * next.lrWeights[i]),
      -3.2,
      3.2,
    );
  }
  next.lrBias = clamp(next.lrBias - lr * errLr, -2, 2);

  // 2. Update AI-PA-II
  let marginScore = next.paBias;
  let normSq = 1;
  for (let i = 0; i < FEATURE_DIM; i++) {
    marginScore += next.paWeights[i] * x[i];
    normSq += x[i] * x[i];
  }
  const hingeLoss = Math.max(0, 1 - ySigned * marginScore);
  if (hingeLoss > 0) {
    const tau = hingeLoss / (normSq + 1 / (2 * 0.65));
    for (let i = 0; i < FEATURE_DIM; i++) {
      next.paWeights[i] = clamp(next.paWeights[i] * 0.992 + tau * ySigned * x[i], -3.2, 3.2);
    }
    next.paBias = clamp(next.paBias + tau * ySigned * 0.5, -2, 2);
  } else {
    for (let i = 0; i < FEATURE_DIM; i++) next.paWeights[i] *= 0.995;
  }

  // 3. Update AI-GNB
  const gnbAlpha = 0.085;
  if (y01 === 1) {
    next.gnbCountBig = Math.min(200, next.gnbCountBig * 0.98 + 1);
    for (let i = 0; i < FEATURE_DIM; i++) {
      const diff = x[i] - next.gnbMeanBig[i];
      next.gnbMeanBig[i] += gnbAlpha * diff;
      next.gnbVarBig[i] = clamp(
        (1 - gnbAlpha) * next.gnbVarBig[i] + gnbAlpha * diff * diff,
        0.06,
        4.0,
      );
    }
  } else {
    next.gnbCountSmall = Math.min(200, next.gnbCountSmall * 0.98 + 1);
    for (let i = 0; i < FEATURE_DIM; i++) {
      const diff = x[i] - next.gnbMeanSmall[i];
      next.gnbMeanSmall[i] += gnbAlpha * diff;
      next.gnbVarSmall[i] = clamp(
        (1 - gnbAlpha) * next.gnbVarSmall[i] + gnbAlpha * diff * diff,
        0.06,
        4.0,
      );
    }
  }

  // 4. Update AI-RBF-RIDGE (Odd Fourier basis)
  const rbfX = buildRbfFeatures(x);
  const errRbf = probs[3] - y01;
  for (let i = 0; i < FEATURE_DIM; i++) {
    next.rbfWeights[i] = clamp(
      next.rbfWeights[i] - 0.065 * (errRbf * rbfX[i] + 0.02 * next.rbfWeights[i]),
      -3.2,
      3.2,
    );
  }
  next.rbfBias = clamp(next.rbfBias - 0.065 * errRbf, -2, 2);

  // 5. Update AI-RLS-ARX (order 6)
  const arInputs = [x[0], x[1], x[2], x[3], x[8], x[10]];
  const lambda = 0.96;
  let predRls = 0;
  for (let i = 0; i < 6; i++) predRls += next.rlsWeights[i] * arInputs[i];
  const eRls = ySigned - predRls;
  let denom = lambda;
  for (let i = 0; i < 6; i++) denom += next.rlsCovDiag[i] * arInputs[i] * arInputs[i];
  for (let i = 0; i < 6; i++) {
    const kGain = (next.rlsCovDiag[i] * arInputs[i]) / Math.max(1e-6, denom);
    next.rlsWeights[i] = clamp(next.rlsWeights[i] + kGain * eRls, -2.2, 2.2);
    next.rlsCovDiag[i] = clamp(
      (next.rlsCovDiag[i] - kGain * arInputs[i] * next.rlsCovDiag[i]) / lambda,
      0.02,
      5.0,
    );
  }

  // 6. Update AI-MC-DIRICHLET
  for (let c = 0; c < 16; c++) {
    next.dirichletCounts[c] = 1 + (next.dirichletCounts[c] - 1) * 0.96;
  }
  const ctxIdx = getOrder3ContextIndex(chronologicalBefore);
  next.dirichletCounts[ctxIdx * 2 + y01] = Math.min(
    40,
    next.dirichletCounts[ctxIdx * 2 + y01] + 1.0,
  );

  // 7. Update AI-DIGIT-SMX
  const f6 = [1, x[0], x[4], x[8], x[10], x[12]];
  const logits = new Float64Array(10);
  let maxLogit = -Infinity;
  for (let d = 0; d < 10; d++) {
    let z = next.digitBias[d];
    const base = d * 6;
    for (let j = 0; j < 6; j++) z += next.digitWeights[base + j] * f6[j];
    logits[d] = clamp(z, -8, 8);
    if (logits[d] > maxLogit) maxLogit = logits[d];
  }
  let sumExp = 0;
  for (let d = 0; d < 10; d++) sumExp += Math.exp(logits[d] - maxLogit);
  for (let d = 0; d < 10; d++) {
    const pDigit = Math.exp(logits[d] - maxLogit) / Math.max(1e-9, sumExp);
    const target = d === actualDigit ? 1 : 0;
    const g = pDigit - target;
    next.digitBias[d] = clamp(next.digitBias[d] - 0.07 * g, -2, 2);
    const base = d * 6;
    for (let j = 0; j < 6; j++) {
      next.digitWeights[base + j] = clamp(
        next.digitWeights[base + j] - 0.07 * (g * f6[j] + 0.015 * next.digitWeights[base + j]),
        -2.5,
        2.5,
      );
    }
  }

  // 8. Update AI-META-STACK
  const errMeta = probs[7] - y01;
  for (let i = 0; i < 7; i++) {
    const centered = (probs[i] - 0.5) * 2;
    next.metaWeights[i] = clamp(
      next.metaWeights[i] - 0.06 * (errMeta * centered + 0.01 * next.metaWeights[i]),
      -2,
      2,
    );
  }
  next.metaBias = clamp(next.metaBias - 0.06 * errMeta, -1.5, 1.5);

  // 9. Update AI-NEURAL-MLP via online backpropagation
  const mlpFwd = forwardMlp(x, next);
  const dOut = mlpFwd.prob - y01; // BCE gradient wrt output logit
  const mlpLr = 0.055;
  const mlpL2 = 0.012;
  const dHidden = new Float64Array(MLP_HIDDEN_DIM);
  for (let h = 0; h < MLP_HIDDEN_DIM; h++) {
    const tanhGrad = 1 - mlpFwd.hidden[h] * mlpFwd.hidden[h];
    dHidden[h] = dOut * next.mlpW2[h] * tanhGrad;
    next.mlpW2[h] = clamp(
      next.mlpW2[h] - mlpLr * (dOut * mlpFwd.hidden[h] + mlpL2 * next.mlpW2[h]),
      -2.8,
      2.8,
    );
  }
  next.mlpB2 = clamp(next.mlpB2 - mlpLr * dOut, -1.8, 1.8);
  for (let h = 0; h < MLP_HIDDEN_DIM; h++) {
    const row = h * FEATURE_DIM;
    const dh = dHidden[h];
    for (let i = 0; i < FEATURE_DIM; i++) {
      next.mlpW1[row + i] = clamp(
        next.mlpW1[row + i] - mlpLr * (dh * x[i] + mlpL2 * next.mlpW1[row + i]),
        -2.5,
        2.5,
      );
    }
    next.mlpB1[h] = clamp(next.mlpB1[h] - mlpLr * dh, -1.5, 1.5);
  }

  // 10. Update AI-BRAIN-ATTN (Exponential-Hedge + Context Affinity Gate)
  const ctx4 = extractAttentionContext4(x);
  const losses = new Float64Array(9);
  let minLoss = Infinity;
  for (let m = 0; m < 9; m++) {
    const pm = probs[m];
    const bce = -(y01 * Math.log(pm) + (1 - y01) * Math.log(1 - pm));
    losses[m] = bce;
    if (bce < minLoss) minLoss = bce;
  }
  let meanHedge = 0;
  for (let m = 0; m < 9; m++) {
    const relLoss = losses[m] - minLoss;
    next.hedgeWeights[m] = next.hedgeWeights[m] * 0.94 - 0.38 * relLoss;
    meanHedge += next.hedgeWeights[m];
  }
  meanHedge /= 9;
  for (let m = 0; m < 9; m++) {
    next.hedgeWeights[m] = clamp(next.hedgeWeights[m] - meanHedge, -4.5, 4.5);
    // Reinforce context affinities for low-loss experts, decay for high-loss experts
    const advantage = clamp(0.693 - losses[m], -0.6, 0.5);
    const base = m * 4;
    for (let k = 0; k < 4; k++) {
      next.attnContextWeights[base + k] = clamp(
        next.attnContextWeights[base + k] * 0.97 + 0.08 * advantage * ctx4[k],
        -1.5,
        1.5,
      );
    }
  }

  next.lastFeatures = x;
  next.lastBaseProbs = probs;
  next.configCursor = (next.configCursor + 19_531_250) % TARGET_BILLION_CONFIG_SPACE_SIZE;

  return next;
}

/**
 * Bijectively decodes ANY coordinate `configIndex` in `[0 .. 999,999,999]` (1 Billion)
 * into a unique identifiable model specification in O(1) without allocating 1B heap objects.
 *
 * Exact factorization: 10 families × 25 windows × 20 encodings × 20 decays × 25 thresholds × 40 gains = 1,000,000,000
 */
export function decodeBillionAiConfig(configIndex: number): ModelDescriptor {
  const idx =
    ((Math.trunc(configIndex) % TARGET_BILLION_CONFIG_SPACE_SIZE) +
      TARGET_BILLION_CONFIG_SPACE_SIZE) %
    TARGET_BILLION_CONFIG_SPACE_SIZE;

  const gainIdx = idx % 40;
  const r1 = Math.floor(idx / 40);
  const threshIdx = r1 % 25;
  const r2 = Math.floor(r1 / 25);
  const decayIdx = r2 % 20;
  const r3 = Math.floor(r2 / 20);
  const encodingIdx = r3 % 20;
  const r4 = Math.floor(r3 / 20);
  const windowIdx = r4 % 25;
  const familyIdx = Math.floor(r4 / 25) % 10;

  const family = CONFIG_FAMILIES[familyIdx];
  const windowSize = 4 + windowIdx * 2; // 4..52
  const decay = Number((0.72 + decayIdx * 0.014).toFixed(3));
  const threshold = Number((0.02 + threshIdx * 0.02).toFixed(2));
  const gain = Number((0.6 + gainIdx * 0.06).toFixed(2));
  const padded = String(idx + 1).padStart(10, '0');

  return {
    id: `CFG-1B-${family}-${padded}`,
    name: `${family} 1B-Config #${idx + 1} (W=${windowSize}, E=${encodingIdx}, λ=${decay})`,
    category: 'PARAMETERIZED_CONFIG',
    family,
    config: {
      index: idx,
      windowSize,
      encoding: encodingIdx,
      decay,
      threshold,
      gain,
    },
    active: true,
  };
}

export const decodeParameterizedConfig = decodeBillionAiConfig;

export interface BillionBatchEvalResult {
  evaluatedCount: number;
  bigVotes: number;
  smallVotes: number;
  neutralVotes: number;
  meanProbBig: number;
  winningConfigsCount: number;
  topWinningIds: string[];
  sampledIds: string[];
  elapsedMs: number;
}

/**
 * Evaluates a resource-aware bounded batch across the 1,000,000,000 addressable AI config space.
 * Unlike unweighted grid noise, each sampled config is scored CAUSALLY over recent prefix steps
 * [n-K .. n-1] using O(1) prefix-sum arrays, weighting high-accuracy configs in the active regime!
 */
export function evaluateResourceAwareConfigBatch(
  chronologicalDigits: readonly number[],
  batchSize: number,
  cursorStart: number,
): BillionBatchEvalResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const n = chronologicalDigits.length;
  const safeBatch = clamp(Math.trunc(batchSize), 64, 4096);

  if (n < 6) {
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      evaluatedCount: 0,
      bigVotes: 0,
      smallVotes: 0,
      neutralVotes: safeBatch,
      meanProbBig: 0.5,
      winningConfigsCount: 0,
      topWinningIds: [],
      sampledIds: [],
      elapsedMs: Math.max(0.01, Number((t1 - t0).toFixed(3))),
    };
  }

  // Precompute prefix sums for O(1) causal lookups across all batch evaluations
  const bits = new Int8Array(n);
  const prefixBig = new Int32Array(n + 1);
  const prefixAlt = new Int32Array(n + 1);
  const prefixLag2Same = new Int32Array(n + 1);

  for (let i = 0; i < n; i++) {
    const b = chronologicalDigits[i] >= 5 ? 1 : 0;
    bits[i] = b;
    prefixBig[i + 1] = prefixBig[i] + b;
    const alt = i >= 1 && b !== bits[i - 1] ? 1 : 0;
    prefixAlt[i + 1] = prefixAlt[i] + alt;
    const same2 = i >= 2 && b === bits[i - 2] ? 1 : 0;
    prefixLag2Same[i + 1] = prefixLag2Same[i] + same2;
  }

  const evalSignalAt = (
    t: number,
    familyIdx: number,
    w: number,
    enc: number,
    decayIdx: number,
    thresh: number,
    gain: number,
  ): number => {
    const win = Math.max(2, Math.min(t, w));
    const lastDir = bits[t - 1] === 1 ? 1 : -1;
    const prevDir = t >= 2 ? (bits[t - 2] === 1 ? 1 : -1) : lastDir;
    const bigFrac = (prefixBig[t] - prefixBig[t - win]) / win;
    const centered = (bigFrac - 0.5) * 2;
    const altFrac = (prefixAlt[t] - prefixAlt[t - win]) / Math.max(1, win - 1);
    const same2Frac = (prefixLag2Same[t] - prefixLag2Same[t - win]) / Math.max(1, win - 2);

    let sig = 0;
    switch (familyIdx) {
      case 0: // MARKOV order-1 & conditional continuation vs flip
        sig = lastDir * (1 - 2 * altFrac) * 1.15;
        break;
      case 1: // BAYES window posterior
        sig = centered * (enc % 2 === 0 ? 1.0 : 0.75);
        break;
      case 2: // STREAK persistence or exhaustion
        sig = t >= 3 && bits[t - 1] === bits[t - 2] && bits[t - 2] === bits[t - 3]
          ? lastDir * (enc % 3 === 0 ? -0.9 : 0.95)
          : lastDir * 0.45;
        break;
      case 3: {
        // MOMENTUM short vs macro window divergence
        const shortW = Math.min(t, Math.max(3, Math.floor(win / 3)));
        const shortFrac = (prefixBig[t] - prefixBig[t - shortW]) / shortW;
        sig = (shortFrac - bigFrac) * 2.4;
        break;
      }
      case 4: // AUTOCORR lag-1 vs lag-2
        sig = enc % 2 === 0 ? lastDir * (1 - 2 * altFrac) : prevDir * (2 * same2Frac - 1);
        break;
      case 5: // NGRAM 2-bit suffix match boost
        sig = t >= 2 && bits[t - 1] !== bits[t - 2]
          ? lastDir * (altFrac >= 0.5 ? -0.95 : 0.5)
          : lastDir * (altFrac <= 0.48 ? 0.85 : -0.45);
        break;
      case 6: // CYCLIC_2X2 (BBSS)
        sig = t >= 2 && bits[t - 1] === bits[t - 2] ? -lastDir * 0.9 : lastDir * 0.75;
        break;
      case 7: // GALLOP_2_1 (BBSBBS)
        sig = t >= 3 && bits[t - 1] !== bits[t - 2] && bits[t - 2] === bits[t - 3]
          ? -lastDir * 0.9
          : lastDir * (enc % 2 === 0 ? 0.4 : -0.4);
        break;
      case 8: // MEAN_REV reversion under imbalance
        sig = Math.abs(centered) >= thresh ? -centered * 1.25 : 0;
        break;
      default: // SPECTRAL harmonic phase blend
        sig = (centered * (decayIdx % 2 === 0 ? 0.5 : -0.5) + lastDir * (1 - 2 * altFrac) * 0.65);
        break;
    }

    if (Math.abs(sig) < thresh * 0.4) return 0;
    return clamp(sig * gain, -2.4, 2.4);
  };

  const wfTail = Math.min(6, Math.max(2, n - 5));
  const step = 976_562; // coprime-like stride covering all 10 families & windows across 1,000,000,000
  let bigVotes = 0;
  let smallVotes = 0;
  let neutralVotes = 0;
  let weightedLogitSum = 0;
  let totalWeight = 0;
  let winningConfigsCount = 0;
  const sampledIds: string[] = [];
  const topWinners: Array<{ id: string; skill: number }> = [];

  for (let b = 0; b < safeBatch; b++) {
    // Stratify first by family so every batch evaluates all 10 hypothesis families evenly
    const famBucket = b % 10;
    const baseIdx =
      (cursorStart + b * step + famBucket * 100_000_000) % TARGET_BILLION_CONFIG_SPACE_SIZE;
    const gainIdx = baseIdx % 40;
    const r1 = Math.floor(baseIdx / 40);
    const threshIdx = r1 % 25;
    const r2 = Math.floor(r1 / 25);
    const decayIdx = r2 % 20;
    const r3 = Math.floor(r2 / 20);
    const enc = r3 % 20;
    const r4 = Math.floor(r3 / 20);
    const windowIdx = r4 % 25;
    const familyIdx = Math.floor(r4 / 25) % 10;

    const w = 4 + windowIdx * 2;
    const thresh = 0.02 + threshIdx * 0.02;
    const gain = 0.6 + gainIdx * 0.06;

    // Causal walk-forward skill scoring over last wfTail settled steps [n - wfTail .. n - 1]
    let hits = 0;
    let activeSteps = 0;
    for (let k = 0; k < wfTail; k++) {
      const t = n - wfTail + k;
      const pastSig = evalSignalAt(t, familyIdx, w, enc, decayIdx, thresh, gain);
      if (Math.abs(pastSig) >= 0.08) {
        activeSteps++;
        const actualDir = bits[t] === 1 ? 1 : -1;
        if ((pastSig > 0 ? 1 : -1) === actualDir) hits++;
      }
    }
    const causalAcc = (hits + 1.0) / (activeSteps + 2.0);
    const skillWeight = Math.pow(clamp(causalAcc, 0.25, 0.95), 2.5);
    if (causalAcc >= 0.6) winningConfigsCount++;

    const liveSig = evalSignalAt(n, familyIdx, w, enc, decayIdx, thresh, gain);
    const probBig = sigmoid(liveSig);

    weightedLogitSum += clamp(liveSig, -2.4, 2.4) * skillWeight;
    totalWeight += skillWeight;

    if (probBig > 0.515) bigVotes++;
    else if (probBig < 0.485) smallVotes++;
    else neutralVotes++;

    const cfgId = `CFG-1B-${CONFIG_FAMILIES[familyIdx]}-${String(baseIdx + 1).padStart(10, '0')}`;
    if (sampledIds.length < 6) {
      sampledIds.push(cfgId);
    }
    if (causalAcc >= 0.64 && topWinners.length < 16) {
      topWinners.push({ id: cfgId, skill: causalAcc });
    }
  }

  topWinners.sort((a, b) => b.skill - a.skill);
  const meanProbBig = clamp(
    sigmoid(weightedLogitSum / Math.max(1e-6, totalWeight)),
    0.12,
    0.88,
  );

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    evaluatedCount: safeBatch,
    bigVotes,
    smallVotes,
    neutralVotes,
    meanProbBig,
    winningConfigsCount,
    topWinningIds: topWinners.slice(0, 4).map((x) => x.id),
    sampledIds,
    elapsedMs: Math.max(0.01, Number((t1 - t0).toFixed(3))),
  };
}

/**
 * Dynamic Model Registry supporting explicit registration, inspection, and removal
 * across all categories with zero duplicate IDs allowed.
 */
export class QuantumModelRegistry {
  private readonly models = new Map<string, ModelDescriptor>();
  private readonly removedBuiltinIds = new Set<string>();

  constructor() {
    for (const spec of TRAINED_AI_MODEL_SPECS) {
      this.models.set(spec.id, {
        id: spec.id,
        name: spec.name,
        category: 'INDEPENDENT_TRAINED_AI',
        family: spec.family,
        config: { ...spec.config },
        active: true,
      });
    }
  }

  registerModel(descriptor: ModelDescriptor): boolean {
    if (!descriptor.id || this.models.has(descriptor.id)) {
      return false;
    }
    this.removedBuiltinIds.delete(descriptor.id);
    this.models.set(descriptor.id, { ...descriptor });
    return true;
  }

  removeModel(modelId: string): boolean {
    if (this.models.delete(modelId)) {
      this.removedBuiltinIds.add(modelId);
      return true;
    }
    if (!this.removedBuiltinIds.has(modelId) && (modelId.startsWith('M') || modelId.startsWith('MOD-'))) {
      this.removedBuiltinIds.add(modelId);
      return true;
    }
    return false;
  }

  isRemoved(modelId: string): boolean {
    return this.removedBuiltinIds.has(modelId);
  }

  getActiveTrainedAiCount(): number {
    let count = 0;
    for (const m of this.models.values()) {
      if (m.active && m.category === 'INDEPENDENT_TRAINED_AI') count++;
    }
    return count;
  }

  listModels(): ModelDescriptor[] {
    return Array.from(this.models.values());
  }

  getSummaryCounts(
    executableStatCount: number,
    executableParamCount: number,
    batchConfigCount: number,
    executionTimeMs: number,
    state: TrainedAiEnsembleState,
  ): ArchitectureTierCounts {
    let customRegistered = 0;
    for (const m of this.models.values()) {
      if (m.category !== 'INDEPENDENT_TRAINED_AI') customRegistered++;
    }
    const aiBytes =
      state.lrWeights.byteLength +
      state.paWeights.byteLength +
      state.gnbMeanBig.byteLength * 4 +
      state.rbfWeights.byteLength +
      state.rlsWeights.byteLength * 2 +
      state.dirichletCounts.byteLength +
      state.digitWeights.byteLength +
      state.digitBias.byteLength +
      state.metaWeights.byteLength +
      state.mlpW1.byteLength +
      state.mlpB1.byteLength +
      state.mlpW2.byteLength +
      state.hedgeWeights.byteLength +
      state.attnContextWeights.byteLength;
    const paramWeightKb = Math.round((executableParamCount * 8) / 1024);

    return {
      independentTrainedAi: this.getActiveTrainedAiCount(),
      independentStatistical: executableStatCount,
      parameterizedExecutableInstances: executableParamCount,
      parameterizedConfigSpaceTotal: TARGET_BILLION_CONFIG_SPACE_SIZE,
      billionConfigSpaceTotal: TARGET_BILLION_CONFIG_SPACE_SIZE,
      customRegisteredModels: customRegistered,
      customRemovedModels: this.removedBuiltinIds.size,
      executableBatchSizeConfigs: batchConfigCount,
      executionTimeMs: Number(executionTimeMs.toFixed(3)),
      estimatedMemoryKb: Math.max(16, Math.round(aiBytes / 1024) + paramWeightKb),
    };
  }

  buildDigest(seedText: string): string {
    return fnv1a32(`${seedText}|${this.models.size}|${this.removedBuiltinIds.size}`).toString(16);
  }
}
