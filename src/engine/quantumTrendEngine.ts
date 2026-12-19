/**
 * AERIX AI · Global World-Trend Analyzer & Quantum-Wave Color Engine
 *
 * Strictly causal (zero look-ahead), deterministic, symmetry-preserving pattern & trend engine:
 *   - 32 distinct world-class trend & chartist pattern detectors (Dragon 3x/Mega, 2x Build,
 *     Exhaustion, 1-1 Ping-Pong / Deep Chop, 2-2 Twin, 3-3 Triple, 4-4 Quad, 2-1 / 1-2 Gallop,
 *     3-1 / 1-3 Pulse, 3-2 / 2-3 / 4-2 Waves, 1-2-3 / 3-2-1 Ladders, ABA Sandwich, 1-1-2 Syncopation,
 *     Exact Periodic Cycles p=2..10, Mirror/Palindrome Symmetry, Exact N-Gram Memory orders 2..12,
 *     Fuzzy Hamming-1 Matcher, Run-Length Transition Matrix, Multi-Timeframe Alignment,
 *     Pullback Continuation, Swing Structure BOS, Double-Top/Bottom, Change of Character CHoCH).
 *   - Online causal Exponential Multiplicative Weights (Hedge) adaptation over the trailing window
 *     so whichever trend family is genuinely dominating the live tape leads automatically.
 *   - Quantum-Inspired Wavefunction / Bloch-Sphere Color Engine:
 *     Encodes every active RED/GREEN trend detector as a complex amplitude phasor
 *     |psi> = alpha|GREEN> + beta|RED> to measure constructive vs destructive interference,
 *     Bloch vector (rx, ry, rz), coherence |r|, state purity Tr(rho^2), Von Neumann entropy,
 *     and causal cross-market BIG/SMALL <-> GREEN/RED entanglement coupling.
 *
 * Symmetry guarantees:
 *   - domain === 'SIZE':        d -> 9 - d strictly negates all votes (probPos -> 1 - probPos).
 *   - domain === 'COLOR':       d -> (d + 5) % 10 strictly negates all votes (probPos -> 1 - probPos).
 *   - domain === 'SIZE_BINARY': d -> (d + 5) % 10 strictly negates all votes (used for Color entanglement).
 */

export type TrendDomain = 'SIZE' | 'SIZE_BINARY' | 'COLOR';

export type TrendCategory =
  | 'STREAK'
  | 'ALTERNATION'
  | 'BLOCK'
  | 'WAVE'
  | 'CYCLE'
  | 'MEMORY'
  | 'STRUCTURE';

export interface ActiveTrendMatch {
  id: string;
  label: string;
  category: TrendCategory;
  direction: 'POS' | 'NEG'; // BIG/SMALL or GREEN/RED
  sideLabel: 'BIG' | 'SMALL' | 'GREEN' | 'RED';
  strength: number; // 0..1
  weight: number; // adaptive Hedge weight
  hitRatePct: number; // recent causal prequential accuracy 0..100
}

export interface GlobalTrendSummary {
  domain: TrendDomain;
  available: boolean;
  sampleSize: number;
  direction: 'BIG' | 'SMALL' | 'GREEN' | 'RED';
  probPos: number; // P(BIG) or P(GREEN), 0.14..0.86
  bias: number; // [-1, +1] signed directional edge (+ = POS)
  edgePct: number; // 0..100
  confidencePct: number; // 50..92
  clarityPct: number; // 0..100 agreement ratio among firing detectors
  totalDetectors: number; // 32
  activeDetectors: number;
  posDetectors: number;
  negDetectors: number;
  dominantTrendId: string;
  dominantTrendLabel: string;
  dominantCategory: TrendCategory | 'NEUTRAL';
  hasStrongStructure: boolean;
  regimeTag: 'DRAGON' | 'PING_PONG' | 'BLOCK_WAVE' | 'PULLBACK' | 'CYCLE_MEMORY' | 'MIXED';
  topTrends: ActiveTrendMatch[];
  adaptiveLeaderLabel: string;
  adaptiveLeaderHitPct: number;
  elapsedMs: number;
}

export type QuantumCollapseState = 'COHERENT_LOCK' | 'RESONANT_WAVE' | 'SUPERPOSITION';

export interface QuantumWaveColorReport {
  available: boolean;
  colorPrediction: 'GREEN' | 'RED';
  probGreen: number; // 0.14..0.86
  probRed: number;
  /** Constructive vs destructive wave interference index (0..100) */
  interferencePct: number;
  /** Bloch-sphere coherence |r| (0..100) */
  coherencePct: number;
  /** Quantum density-matrix purity Tr(rho^2) = (1 + |r|^2)/2 in [0.5, 1.0] */
  purity: number;
  /** Von Neumann entropy S(rho) in bits [0, 1] */
  vonNeumannEntropy: number;
  /** Bloch-sphere polarizations in [-1, +1] */
  blochX: number;
  blochY: number;
  blochZ: number;
  /** Relative phase angle in degrees [-180, 180] */
  phaseAngleDeg: number;
  /** Signed cross-market BIG/SMALL <-> GREEN/RED entanglement coupling [-100, +100] */
  entanglementPct: number;
  /** Directional contribution from cross-market entanglement [-1, +1] */
  entanglementShift: number;
  collapseState: QuantumCollapseState;
  dominantWaveLabel: string;
  activeColorTrendCount: number;
  greenPhasorCount: number;
  redPhasorCount: number;
  topColorTrends: ActiveTrendMatch[];
  summaryLine: string;
}

interface DetectorMeta {
  id: string;
  label: string;
  category: TrendCategory;
  baseWeight: number;
  phaseOffset: number; // radians used in quantum phasor interference
}

export const GLOBAL_TREND_DETECTORS: readonly DetectorMeta[] = [
  { id: 'DRAGON_3X', label: 'Dragon 3-4x', category: 'STREAK', baseWeight: 1.35, phaseOffset: 0.08 },
  { id: 'DRAGON_MEGA', label: 'Mega Dragon 5x+', category: 'STREAK', baseWeight: 1.55, phaseOffset: 0.04 },
  { id: 'STREAK_2X_BUILD', label: '2x Streak Build', category: 'STREAK', baseWeight: 0.92, phaseOffset: 0.16 },
  { id: 'STREAK_EXHAUSTION', label: 'Streak Exhaustion', category: 'STREAK', baseWeight: 1.05, phaseOffset: 0.48 },
  { id: 'PING_PONG_1X1', label: '1-1 Ping-Pong', category: 'ALTERNATION', baseWeight: 1.28, phaseOffset: 0.12 },
  { id: 'PING_PONG_DEEP', label: 'Deep 1-1 Zig-Zag', category: 'ALTERNATION', baseWeight: 1.52, phaseOffset: 0.05 },
  { id: 'TWIN_BLOCK_2X2', label: '2x2 Twin Block', category: 'BLOCK', baseWeight: 1.48, phaseOffset: 0.10 },
  { id: 'TRIPLE_BLOCK_3X3', label: '3x3 Triple Block', category: 'BLOCK', baseWeight: 1.42, phaseOffset: 0.14 },
  { id: 'QUAD_BLOCK_4X4', label: '4x4 Quad Block', category: 'BLOCK', baseWeight: 1.38, phaseOffset: 0.18 },
  { id: 'GALLOP_2_1', label: '2-1 Gallop', category: 'WAVE', baseWeight: 1.42, phaseOffset: 0.15 },
  { id: 'GALLOP_1_2', label: '1-2 Reverse Gallop', category: 'WAVE', baseWeight: 1.32, phaseOffset: 0.20 },
  { id: 'PULSE_3_1', label: '3-1 Pulse Wave', category: 'WAVE', baseWeight: 1.34, phaseOffset: 0.22 },
  { id: 'PULSE_1_3', label: '1-3 Inverse Pulse', category: 'WAVE', baseWeight: 1.28, phaseOffset: 0.24 },
  { id: 'WAVE_3_2', label: '3-2 Heavy Wave', category: 'WAVE', baseWeight: 1.30, phaseOffset: 0.21 },
  { id: 'WAVE_2_3', label: '2-3 Rising Wave', category: 'WAVE', baseWeight: 1.26, phaseOffset: 0.23 },
  { id: 'WAVE_4_2', label: '4-2 Broad Wave', category: 'WAVE', baseWeight: 1.22, phaseOffset: 0.27 },
  { id: 'LADDER_UP_123', label: '1-2-3 Rising Ladder', category: 'WAVE', baseWeight: 1.24, phaseOffset: 0.28 },
  { id: 'LADDER_DOWN_321', label: '3-2-1 Falling Ladder', category: 'WAVE', baseWeight: 1.24, phaseOffset: 0.29 },
  { id: 'SANDWICH_ABA', label: 'ABA Trap Return', category: 'ALTERNATION', baseWeight: 0.98, phaseOffset: 0.34 },
  { id: 'SYNCOPATION_112', label: '1-1-2 Syncopation', category: 'CYCLE', baseWeight: 1.20, phaseOffset: 0.30 },
  { id: 'PERIODIC_CYCLE_2_10', label: 'Exact Cycle (2-10)', category: 'CYCLE', baseWeight: 1.46, phaseOffset: 0.09 },
  { id: 'MIRROR_PALINDROME', label: 'Mirror Palindrome', category: 'CYCLE', baseWeight: 1.18, phaseOffset: 0.32 },
  { id: 'NGRAM_SHORT_2_4', label: 'N-Gram Memory (2-4)', category: 'MEMORY', baseWeight: 1.16, phaseOffset: 0.19 },
  { id: 'NGRAM_MID_5_7', label: 'N-Gram Memory (5-7)', category: 'MEMORY', baseWeight: 1.40, phaseOffset: 0.11 },
  { id: 'NGRAM_DEEP_8_12', label: 'Deep N-Gram (8-12)', category: 'MEMORY', baseWeight: 1.56, phaseOffset: 0.06 },
  { id: 'FUZZY_HAMMING1_5_8', label: 'Fuzzy Trend Match', category: 'MEMORY', baseWeight: 1.12, phaseOffset: 0.26 },
  { id: 'RUN_LEN_MARKOV', label: 'Run-Length Matrix', category: 'MEMORY', baseWeight: 1.25, phaseOffset: 0.17 },
  { id: 'MTF_ALIGNMENT', label: 'Multi-Timeframe Flow', category: 'STRUCTURE', baseWeight: 1.10, phaseOffset: 0.25 },
  { id: 'PULLBACK_CONT', label: 'Trend Pullback Buy', category: 'STRUCTURE', baseWeight: 1.26, phaseOffset: 0.13 },
  { id: 'SWING_STRUCTURE_BOS', label: 'Swing Structure BOS', category: 'STRUCTURE', baseWeight: 1.14, phaseOffset: 0.31 },
  { id: 'DOUBLE_TOP_BOTTOM', label: 'Double Top / Bottom', category: 'STRUCTURE', baseWeight: 1.08, phaseOffset: 0.38 },
  { id: 'CHANGE_OF_CHAR_CHOCH', label: 'Breakout CHoCH', category: 'STRUCTURE', baseWeight: 1.15, phaseOffset: 0.33 },
] as const;

export const TOTAL_GLOBAL_TREND_DETECTORS = GLOBAL_TREND_DETECTORS.length; // 32
const DETECTOR_META_BY_ID = new Map<string, DetectorMeta>(
  GLOBAL_TREND_DETECTORS.map((m) => [m.id, m]),
);
const MAX_WINDOW = 160;

// Pre-allocated scratch buffers (safe because all calls are synchronous single-threaded)
const _bits = new Int8Array(MAX_WINDOW);
const _heights = new Float64Array(MAX_WINDOW);
const _runs = new Int16Array(MAX_WINDOW);
const _runSides = new Int8Array(MAX_WINDOW);
const _votes = new Float64Array(TOTAL_GLOBAL_TREND_DETECTORS);
const _stepVotes = new Float64Array(TOTAL_GLOBAL_TREND_DETECTORS);
const _hedgeWeights = new Float64Array(TOTAL_GLOBAL_TREND_DETECTORS);
const _hits = new Float64Array(TOTAL_GLOBAL_TREND_DETECTORS);
const _trials = new Float64Array(TOTAL_GLOBAL_TREND_DETECTORS);
const _runFreq = new Int16Array(16);
const _cumEnergy = new Float64Array(MAX_WINDOW + 1);

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function sigmoid(x: number): number {
  if (x >= 18) return 1;
  if (x <= -18) return 0;
  return 1 / (1 + Math.exp(-x));
}

function buildRunLengths(bits: Int8Array, len: number): number {
  if (len <= 0) return 0;
  let k = 0;
  let curSide = bits[0];
  let curLen = 1;
  for (let i = 1; i < len; i++) {
    const b = bits[i];
    if (b === curSide) {
      curLen++;
    } else {
      _runSides[k] = curSide;
      _runs[k] = curLen;
      k++;
      curSide = b;
      curLen = 1;
    }
  }
  _runSides[k] = curSide;
  _runs[k] = curLen;
  return k + 1;
}

/**
 * Evaluates a periodic two-state run-length cadence [a, b, a, b, ...] against the tail runs.
 * Predicts extend (+lastSide) if current run is still below expected target, or flip (-lastSide) when complete.
 */
function scoreAlternatingBlock(
  runs: Int16Array,
  runCount: number,
  lastSide: number,
  a: number,
  b: number,
): number {
  if (runCount < 3) return 0;
  const cur = runs[runCount - 1];
  const r1 = runs[runCount - 2];
  const r2 = runs[runCount - 3];
  const r3 = runCount >= 4 ? runs[runCount - 4] : 0;
  const r4 = runCount >= 5 ? runs[runCount - 5] : 0;

  // Check if recent completed runs match [..., b, a] expecting cur -> b
  let matchScore = 0;
  let expected = 0;
  if (r1 === a && r2 === b) {
    expected = b;
    matchScore = 1;
    if (r3 === a) matchScore += 0.6;
    if (r4 === b) matchScore += 0.5;
  } else if (r1 === b && r2 === a) {
    expected = a;
    matchScore = 1;
    if (r3 === b) matchScore += 0.6;
    if (r4 === a) matchScore += 0.5;
  } else if (a === b && r1 === a && r2 >= a && r3 === a) {
    expected = a;
    matchScore = 0.85;
  }

  if (matchScore === 0 || expected === 0) return 0;
  if (cur < expected) {
    return lastSide * clamp(0.46 + (matchScore - 1) * 0.28 + (cur / expected) * 0.14, 0, 0.96);
  }
  if (cur === expected) {
    return -lastSide * clamp(0.56 + (matchScore - 1) * 0.30, 0, 0.98);
  }
  return 0;
}

/**
 * Evaluates all 32 strictly symmetric trend detectors for prefix `bits[0..len-1]` and `heights[0..len-1]`.
 * Writes signed votes in [-1, +1] into `out`.
 */
function evaluateAllDetectors(
  bits: Int8Array,
  heights: Float64Array,
  len: number,
  useDigitHeight: boolean,
  out: Float64Array,
): { altRun: number; curRun: number; runCount: number } {
  out.fill(0);
  if (len < 3) {
    return { altRun: 0, curRun: len > 0 ? 1 : 0, runCount: len > 0 ? 1 : 0 };
  }

  const runCount = buildRunLengths(bits, len);
  const lastSide = _runSides[runCount - 1];
  const curRun = _runs[runCount - 1];
  const prevRun = runCount >= 2 ? _runs[runCount - 2] : 0;
  const prev2Run = runCount >= 3 ? _runs[runCount - 3] : 0;
  const prev3Run = runCount >= 4 ? _runs[runCount - 4] : 0;

  let altRun = 0;
  for (let i = len - 1; i >= 1; i--) {
    if (bits[i] !== bits[i - 1]) altRun++;
    else break;
  }

  // Empirical completed run-length distribution (excluding current open run)
  _runFreq.fill(0);
  const completedRuns = runCount - 1;
  let ext2 = 0;
  let tot2 = 0;
  let extCur = 0;
  let totCur = 0;
  let extCurPrev = 0;
  let totCurPrev = 0;
  let longRuns = 0;
  for (let k = 0; k < completedRuns; k++) {
    const rk = _runs[k];
    const capped = rk < 15 ? rk : 15;
    _runFreq[capped]++;
    if (rk >= 3) longRuns++;
    if (rk >= 2) {
      tot2++;
      if (rk >= 3) ext2++;
    }
    if (rk >= curRun) {
      totCur++;
      if (rk > curRun) extCur++;
      if (k >= 1 && prevRun > 0 && _runs[k - 1] === prevRun) {
        totCurPrev++;
        if (rk > curRun) extCurPrev++;
      }
    }
  }

  // 0: DRAGON_3X (3..4 streak)
  if (curRun >= 3 && curRun <= 4) {
    const empRate = totCur >= 3 ? extCur / totCur : 0.56;
    if (empRate >= 0.36) {
      out[0] = lastSide * clamp(0.46 + (curRun - 2) * 0.14 + (empRate - 0.5) * 0.45, 0.25, 0.92);
    }
  }

  // 1: DRAGON_MEGA (5+ streak)
  if (curRun >= 5) {
    out[1] = lastSide * clamp(0.70 + Math.min(4, curRun - 5) * 0.07, 0.70, 0.98);
  }

  // 2: STREAK_2X_BUILD (2x extension when session actually favors >=3 runs)
  if (curRun === 2) {
    if (tot2 >= 3) {
      const rate = ext2 / tot2;
      if (rate >= 0.58) {
        out[2] = lastSide * clamp((rate - 0.45) * 1.4, 0.18, 0.78);
      } else if (rate <= 0.30) {
        out[2] = -lastSide * clamp((0.45 - rate) * 1.1, 0.15, 0.58);
      }
    } else if (prevRun >= 3) {
      out[2] = lastSide * 0.24;
    }
  }

  // 3: STREAK_EXHAUSTION (only when session proves strict short-run cap)
  if (curRun >= 3 && completedRuns >= 6) {
    let maxCompleted = 1;
    let atOrBelow = 0;
    for (let k = 0; k < completedRuns; k++) {
      if (_runs[k] > maxCompleted) maxCompleted = _runs[k];
      if (_runs[k] <= curRun) atOrBelow++;
    }
    const pct = atOrBelow / completedRuns;
    if (curRun >= maxCompleted && maxCompleted <= 5 && pct >= 0.95 && longRuns >= 2 && curRun < 6) {
      out[3] = -lastSide * clamp(0.28 + (curRun - maxCompleted) * 0.12, 0.24, 0.62);
    }
  }

  // 4: PING_PONG_1X1 (2..3 alternations)
  if (altRun >= 2 && altRun <= 3 && curRun === 1) {
    // Check recent alternation consistency
    const win = Math.min(len - 1, 10);
    let flips = 0;
    for (let i = len - win; i < len; i++) {
      if (bits[i] !== bits[i - 1]) flips++;
    }
    const flipRate = win > 0 ? flips / win : 0.5;
    if (flipRate >= 0.62 || altRun === 3) {
      out[4] = -lastSide * clamp(0.40 + (altRun - 1) * 0.15 + (flipRate - 0.5) * 0.5, 0.28, 0.90);
    }
  }

  // 5: PING_PONG_DEEP (4+ strict alternations)
  if (altRun >= 4) {
    out[5] = -lastSide * clamp(0.68 + Math.min(5, altRun - 4) * 0.06, 0.68, 0.98);
  }

  // 6..8: Equal Block Patterns (2x2, 3x3, 4x4)
  out[6] = scoreAlternatingBlock(_runs, runCount, lastSide, 2, 2);
  // Also allow crisp incomplete 2x2 start: prev2=2, prev=2, cur=1 -> extend to 2; require 2 prior pairs
  out[7] = scoreAlternatingBlock(_runs, runCount, lastSide, 3, 3);
  out[8] = scoreAlternatingBlock(_runs, runCount, lastSide, 4, 4);

  // 9..15: Asymmetric Gallop & Wave Cycles
  // Keep 9 and 10 cleanly distinct via whether the larger leg is on the current/previous side
  if (runCount >= 3) {
    if (prevRun === 1 && prev2Run === 2) {
      const bonus = (prev3Run === 1 ? 0.22 : 0) + (runCount >= 5 && _runs[runCount - 5] === 2 ? 0.14 : 0);
      if (curRun === 1) out[9] = lastSide * clamp(0.56 + bonus, 0, 0.96);
      else if (curRun === 2) out[9] = -lastSide * clamp(0.62 + bonus, 0, 0.98);
    } else if (prevRun === 2 && prev2Run === 1) {
      const bonus = (prev3Run === 2 ? 0.22 : 0) + (runCount >= 5 && _runs[runCount - 5] === 1 ? 0.14 : 0);
      if (curRun === 1) out[10] = -lastSide * clamp(0.62 + bonus, 0, 0.98);
    }
    out[11] = scoreAlternatingBlock(_runs, runCount, lastSide, 3, 1);
    if (prevRun === 1 && prev2Run === 3 && prev3Run === 1) {
      out[12] = curRun < 3 ? lastSide * 0.62 : curRun === 3 ? -lastSide * 0.72 : 0;
    }
    out[13] = scoreAlternatingBlock(_runs, runCount, lastSide, 3, 2);
    if (prevRun === 2 && prev2Run === 3) {
      out[14] = curRun < 3 ? lastSide * 0.44 : curRun === 3 ? -lastSide * 0.56 : 0;
    }
    out[15] = scoreAlternatingBlock(_runs, runCount, lastSide, 4, 2);
  }

  // 16: LADDER_UP_123 (run lengths 1 -> 2 -> 3 or 2 -> 3 -> 4)
  if (runCount >= 3 && prev2Run >= 1 && prevRun === prev2Run + 1 && prev2Run <= 3) {
    const target = prevRun + 1;
    if (curRun < target) out[16] = lastSide * clamp(0.42 + (curRun / target) * 0.26, 0, 0.74);
    else if (curRun === target) out[16] = -lastSide * 0.60;
  }

  // 17: LADDER_DOWN_321 (run lengths 3 -> 2 -> 1 or 4 -> 3 -> 2)
  if (runCount >= 3 && prev2Run >= 3 && prevRun === prev2Run - 1 && prevRun >= 2) {
    const target = prevRun - 1;
    if (curRun < target) out[17] = lastSide * 0.52;
    else if (curRun === target) out[17] = -lastSide * 0.62;
  }

  // 18: SANDWICH_ABA (single-draw dip inside a strong prior run, e.g. BBB S -> B)
  if (curRun === 1 && prevRun >= 3 && prev2Run <= 2) {
    out[18] = -lastSide * clamp(0.32 + Math.min(3, prevRun - 3) * 0.10, 0.30, 0.64);
  }

  // 19: SYNCOPATION_112 (1, 1, 2, 1, 1, 2)
  if (runCount >= 4) {
    if (prevRun === 1 && prev2Run === 1 && prev3Run === 2) {
      if (curRun === 1) out[19] = lastSide * 0.58;
      else if (curRun === 2) out[19] = -lastSide * 0.66;
    } else if (prevRun === 2 && prev2Run === 1 && prev3Run === 1 && curRun === 1) {
      out[19] = -lastSide * 0.54;
    }
  }

  // 20: PERIODIC_CYCLE_2_10 (exact repeating period p in 2..10)
  let bestPeriodScore = 0;
  let bestPeriodVote = 0;
  const maxP = Math.min(10, Math.floor(len / 2));
  for (let p = 2; p <= maxP; p++) {
    const checkLen = Math.min(len - p, p * 2 + 2);
    if (checkLen < p) continue;
    let matches = 0;
    let wTot = 0;
    for (let j = 0; j < checkLen; j++) {
      const idx = len - 1 - j;
      const w = 1 - j / (checkLen + 2);
      wTot += w;
      if (bits[idx] === bits[idx - p]) matches += w;
    }
    const ratio = wTot > 0 ? matches / wTot : 0.5;
    if (ratio >= 0.76) {
      const quality = (ratio - 0.5) * 2 * clamp(checkLen / (p * 1.5), 0.7, 1.0);
      if (quality > bestPeriodScore) {
        bestPeriodScore = quality;
        bestPeriodVote = bits[len - p];
      }
    }
  }
  if (bestPeriodScore > 0) {
    out[20] = bestPeriodVote * clamp(bestPeriodScore, 0.35, 0.96);
  }

  // 21: MIRROR_PALINDROME (tail reflects around center axis)
  if (len >= 7) {
    let bestMirror = 0;
    let bestMirrorVote = 0;
    const maxRadius = Math.min(6, Math.floor((len - 1) / 2));
    for (let r = 3; r <= maxRadius; r++) {
      let ok = true;
      for (let k = 0; k < r; k++) {
        if (bits[len - 1 - k] !== bits[len - 2 * r + k]) {
          ok = false;
          break;
        }
      }
      if (ok && len - 2 * r - 1 >= 0) {
        const strength = clamp(0.42 + (r - 3) * 0.14, 0.42, 0.84);
        if (strength > bestMirror) {
          bestMirror = strength;
          bestMirrorVote = bits[len - 2 * r - 1];
        }
      }
    }
    if (bestMirror > 0) out[21] = bestMirrorVote * bestMirror;
  }

  // 22..24: Exact N-Gram Suffix Memory (Short 2..4, Mid 5..7, Deep 8..12) with recency decay
  const scoreNgramBand = (minL: number, maxL: number): number => {
    if (len <= minL + 2) return 0;
    let sumPos = 0;
    let sumNeg = 0;
    const hi = Math.min(maxL, len - 3);
    for (let L = minL; L <= hi; L++) {
      const orderW = 0.7 + (L - minL) * 0.45;
      for (let i = len - L - 1; i >= 0; i--) {
        let eq = true;
        for (let k = 0; k < L; k++) {
          if (bits[i + k] !== bits[len - L + k]) {
            eq = false;
            break;
          }
        }
        if (eq) {
          const age = len - 1 - (i + L);
          const decay = Math.pow(0.955, age) * orderW;
          if (bits[i + L] > 0) sumPos += decay;
          else sumNeg += decay;
        }
      }
    }
    const tot = sumPos + sumNeg;
    if (tot < 0.35) return 0;
    const prior = minL >= 8 ? 0.55 : minL >= 5 ? 0.9 : 1.8;
    return clamp(((sumPos - sumNeg) / (tot + prior)) * 1.35, -0.95, 0.95);
  };
  out[22] = scoreNgramBand(2, 4);
  out[23] = scoreNgramBand(5, 7);
  out[24] = scoreNgramBand(8, 12);

  // 25: FUZZY_HAMMING1_5_8 (nearest-neighbor pattern match with <= 1 mismatch)
  if (len >= 12) {
    let fPos = 0;
    let fNeg = 0;
    const L = Math.min(7, Math.max(5, Math.floor(len / 4)));
    for (let i = len - L - 2; i >= Math.max(0, len - 90); i--) {
      let mm = 0;
      for (let k = 0; k < L; k++) {
        if (bits[i + k] !== bits[len - L + k]) {
          mm++;
          if (mm > 1) break;
        }
      }
      if (mm <= 1) {
        const age = len - 1 - (i + L);
        const w = (mm === 0 ? 1.4 : 0.65) * Math.pow(0.96, age);
        if (bits[i + L] > 0) fPos += w;
        else fNeg += w;
      }
    }
    const fTot = fPos + fNeg;
    if (fTot >= 1.2) {
      out[25] = clamp(((fPos - fNeg) / (fTot + 1.8)) * 1.15, -0.82, 0.82);
    }
  }

  // 26: RUN_LEN_MARKOV (empirical P(extend | curRun, prevRun))
  if (totCur >= 3) {
    const p1 = (extCur + 0.9) / (totCur + 1.8);
    const p2 = totCurPrev >= 2 ? (extCurPrev + 0.7) / (totCurPrev + 1.4) : p1;
    const pExt = totCurPrev >= 2 ? p1 * 0.45 + p2 * 0.55 : p1;
    const edge = (pExt - 0.5) * 2;
    if (Math.abs(edge) >= 0.08) {
      out[26] = lastSide * clamp(edge * 1.25, -0.86, 0.86);
    }
  }

  // 27: MTF_ALIGNMENT (multi-timeframe trend alignment: 5, 11, 22, 44)
  if (len >= 8) {
    let mtfSum = 0;
    let mtfW = 0;
    let alignedCount = 0;
    const scales = [5, 11, 22, 44];
    const sWeights = [0.36, 0.30, 0.20, 0.14];
    let firstSign = 0;
    for (let s = 0; s < scales.length; s++) {
      const sz = scales[s];
      if (len < sz) continue;
      let acc = 0;
      for (let i = len - sz; i < len; i++) acc += bits[i];
      const norm = acc / sz;
      mtfSum += norm * sWeights[s];
      mtfW += sWeights[s];
      const sgn = norm > 0.15 ? 1 : norm < -0.15 ? -1 : 0;
      if (s === 0) firstSign = sgn;
      if (sgn !== 0 && sgn === firstSign) alignedCount++;
    }
    if (mtfW > 0) {
      const avg = mtfSum / mtfW;
      const boost = alignedCount >= 3 ? 1.35 : 0.9;
      if (Math.abs(avg) >= 0.18) {
        out[27] = clamp(avg * boost, -0.88, 0.88);
      }
    }
  }

  // 28: PULLBACK_CONT (strong 10-draw trend with 1 counter-draw dip)
  if (len >= 10 && curRun === 1) {
    let acc = 0;
    for (let i = len - 10; i < len - 1; i++) acc += bits[i];
    const ratio = acc / 9; // -1..+1
    if (Math.abs(ratio) >= 0.52 && (ratio > 0 ? 1 : -1) === -lastSide) {
      out[28] = -lastSide * clamp(Math.abs(ratio) * 0.92, 0.42, 0.86);
    }
  }

  // 29..30: Chartist Swing Structure (BOS) & Double-Top / Double-Bottom (strictly symmetric)
  if (len >= 12) {
    // Cumulative symmetric impulse wave (uses centered digit height for SIZE, bits-only for COLOR/SIZE_BINARY)
    let minRecent = 1e9;
    let maxRecent = -1e9;
    let minPrev = 1e9;
    let maxPrev = -1e9;
    const wLen = Math.min(len, 18);
    const start = len - wLen;
    _cumEnergy[0] = 0;
    for (let i = 0; i < wLen; i++) {
      const val = useDigitHeight ? heights[start + i] : bits[start + i] * 0.65;
      _cumEnergy[i + 1] = _cumEnergy[i] * 0.78 + val;
    }
    const mid = Math.floor(wLen / 2);
    for (let i = 1; i <= mid; i++) {
      const v = _cumEnergy[i];
      if (v > maxPrev) maxPrev = v;
      if (v < minPrev) minPrev = v;
    }
    for (let i = mid + 1; i <= wLen; i++) {
      const v = _cumEnergy[i];
      if (v > maxRecent) maxRecent = v;
      if (v < minRecent) minRecent = v;
    }
    const hh = maxRecent > maxPrev + 0.12;
    const hl = minRecent > minPrev + 0.12;
    const lh = maxRecent < maxPrev - 0.12;
    const ll = minRecent < minPrev - 0.12;
    if (hh && hl) out[29] = 0.62;
    else if (lh && ll) out[29] = -0.62;
    else if (hh && !ll) out[29] = 0.30;
    else if (ll && !hh) out[29] = -0.30;

    // 30: Double-Top / Double-Bottom (equal extreme peaks rejecting cleanly)
    const curE = _cumEnergy[wLen];
    const prevE = _cumEnergy[wLen - 1];
    const peakDiff = Math.abs(maxRecent - maxPrev);
    const troughDiff = Math.abs(minRecent - minPrev);
    if (peakDiff <= 0.18 && maxRecent >= 1.15 && prevE >= maxRecent - 0.15 && curE < prevE - 0.25) {
      out[30] = -0.52;
    } else if (troughDiff <= 0.18 && minRecent <= -1.15 && prevE <= minRecent + 0.15 && curE > prevE + 0.25) {
      out[30] = 0.52;
    }
  }

  // 31: CHANGE_OF_CHAR_CHOCH (structural transition: long chop suddenly breaking into 3-run, or dragon flipping into 2-run)
  if (runCount >= 5) {
    const priorRunsAreChop = prevRun === 1 && prev2Run === 1 && prev3Run === 1;
    if (priorRunsAreChop && curRun >= 2) {
      out[31] = lastSide * clamp(0.44 + (curRun - 2) * 0.16, 0.44, 0.78);
    } else if (prevRun >= 4 && curRun === 2) {
      out[31] = lastSide * 0.56;
    }
  }

  return { altRun, curRun, runCount };
}

/**
 * Evaluates the 32-detector Global Trend Analyzer with causal Exponential-Weights (Hedge) adaptation.
 */
export function evaluateGlobalTrendAnalyzer(
  chronologicalDigits: readonly number[],
  domain: TrendDomain = 'SIZE',
): GlobalTrendSummary {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const isColor = domain === 'COLOR';
  const useDigitHeight = domain === 'SIZE';
  const posLabel = isColor ? 'GREEN' : 'BIG';
  const negLabel = isColor ? 'RED' : 'SMALL';

  const startRaw = Math.max(0, chronologicalDigits.length - MAX_WINDOW);
  let n = 0;
  for (let i = startRaw; i < chronologicalDigits.length; i++) {
    const d = chronologicalDigits[i];
    if (Number.isInteger(d) && d >= 0 && d <= 9) {
      const isPos = isColor ? d % 2 === 1 : d >= 5;
      _bits[n] = isPos ? 1 : -1;
      _heights[n] = (d - 4.5) / 4.5; // strictly negated under d -> 9 - d
      n++;
    }
  }

  if (n < 4) {
    const lastPos = n > 0 ? _bits[n - 1] > 0 : true;
    return {
      domain,
      available: false,
      sampleSize: n,
      direction: lastPos ? posLabel : negLabel,
      probPos: 0.5,
      bias: 0,
      edgePct: 0,
      confidencePct: 50,
      clarityPct: 0,
      totalDetectors: TOTAL_GLOBAL_TREND_DETECTORS,
      activeDetectors: 0,
      posDetectors: 0,
      negDetectors: 0,
      dominantTrendId: 'WARMUP',
      dominantTrendLabel: n === 0 ? 'Awaiting Feed' : 'Tape Warmup',
      dominantCategory: 'NEUTRAL',
      hasStrongStructure: false,
      regimeTag: 'MIXED',
      topTrends: [],
      adaptiveLeaderLabel: 'None',
      adaptiveLeaderHitPct: 50,
      elapsedMs: 0.05,
    };
  }

  // Causal online Hedge adaptation over the trailing 18 draws (strictly past-only)
  _hedgeWeights.fill(1.0);
  _hits.fill(0);
  _trials.fill(0);

  const adaptSteps = Math.min(18, Math.max(0, n - 8));
  if (adaptSteps >= 4) {
    const eta = 0.58;
    for (let t = n - adaptSteps; t < n; t++) {
      evaluateAllDetectors(_bits, _heights, t, useDigitHeight, _stepVotes);
      const actual = _bits[t];
      for (let dIdx = 0; dIdx < TOTAL_GLOBAL_TREND_DETECTORS; dIdx++) {
        const v = _stepVotes[dIdx];
        if (Math.abs(v) < 0.14) continue;
        const mag = Math.min(1, Math.abs(v));
        const correct = (v > 0 ? 1 : -1) === actual;
        _trials[dIdx] += mag;
        if (correct) _hits[dIdx] += mag;
        const reward = correct ? mag : -mag * 0.92;
        _hedgeWeights[dIdx] = clamp(_hedgeWeights[dIdx] * Math.exp(eta * reward), 0.22, 3.6);
      }
    }
  }

  // Evaluate live detectors at the present edge `n`
  const { altRun, curRun } = evaluateAllDetectors(_bits, _heights, n, useDigitHeight, _votes);

  let signedSum = 0;
  let absSum = 0;
  let activeDetectors = 0;
  let posDetectors = 0;
  let negDetectors = 0;
  let hasStrongStructure = false;
  const matches: ActiveTrendMatch[] = [];

  for (let i = 0; i < TOTAL_GLOBAL_TREND_DETECTORS; i++) {
    const v = _votes[i];
    const mag = Math.abs(v);
    if (mag < 0.10) continue;

    const meta = GLOBAL_TREND_DETECTORS[i];
    const adaptiveW = _hedgeWeights[i];
    const w = meta.baseWeight * adaptiveW;
    const isPos = v > 0;
    const tr = _trials[i];
    const hitRatePct = tr > 0.2 ? Math.round(((_hits[i] + 0.6) / (tr + 1.2)) * 100) : 50;

    activeDetectors++;
    if (isPos) posDetectors++;
    else negDetectors++;

    signedSum += v * w;
    absSum += mag * w;

    if (
      mag >= 0.62 &&
      (meta.category === 'STREAK' ||
        meta.category === 'ALTERNATION' ||
        meta.category === 'BLOCK' ||
        meta.category === 'WAVE' ||
        meta.id === 'PERIODIC_CYCLE_2_10' ||
        meta.id === 'NGRAM_DEEP_8_12') &&
      adaptiveW >= 0.65
    ) {
      hasStrongStructure = true;
    }

    matches.push({
      id: meta.id,
      label: meta.label,
      category: meta.category,
      direction: isPos ? 'POS' : 'NEG',
      sideLabel: isPos ? posLabel : negLabel,
      strength: Number(mag.toFixed(3)),
      weight: Number(w.toFixed(2)),
      hitRatePct,
    });
  }

  // Sort strictly symmetrically by weighted contribution (tie-break by detector index order)
  matches.sort((a, b) => b.strength * b.weight - a.strength * a.weight);

  const rawBias = absSum > 1e-9 ? clamp(signedSum / absSum, -1, 1) : 0;
  // Shrink softly toward 0 when very few detectors fired
  const massFactor = clamp(absSum / 2.2, 0.22, 1.0);
  const sampleFactor = clamp(n / 16, 0.45, 1.0);
  const bias = Number(clamp(rawBias * massFactor * sampleFactor, -0.96, 0.96).toFixed(6));
  const probPos = Number(clamp(sigmoid(bias * 2.15), 0.14, 0.86).toFixed(6));
  const edgePct = Math.round(Math.abs(probPos - 0.5) * 200);
  const clarityPct =
    activeDetectors > 0
      ? Math.round((Math.abs(posDetectors - negDetectors) / activeDetectors) * 100)
      : 0;
  const confidencePct = Math.round(
    clamp(50 + edgePct * 0.50 + (hasStrongStructure ? 4 : 0) + (clarityPct >= 75 ? 3 : 0), 50, 92),
  );

  // Strictly symmetric direction (when bias === 0, follow latestSide so flipping input flips output)
  const dirIsPos = Math.abs(bias) > 1e-9 ? bias > 0 : _bits[n - 1] > 0;
  const dominant = matches[0];

  // Adaptive leader across the trailing window
  let bestLeaderIdx = 0;
  let bestLeaderScore = -1;
  for (let i = 0; i < TOTAL_GLOBAL_TREND_DETECTORS; i++) {
    if (_trials[i] < 1.5) continue;
    const acc = (_hits[i] + 0.8) / (_trials[i] + 1.6);
    if (acc > bestLeaderScore) {
      bestLeaderScore = acc;
      bestLeaderIdx = i;
    }
  }
  const adaptiveLeaderLabel =
    bestLeaderScore >= 0 ? GLOBAL_TREND_DETECTORS[bestLeaderIdx].label : dominant?.label ?? 'Balanced';
  const adaptiveLeaderHitPct =
    bestLeaderScore >= 0 ? Math.round(bestLeaderScore * 100) : 50;

  let regimeTag: GlobalTrendSummary['regimeTag'] = 'MIXED';
  if (curRun >= 3) regimeTag = 'DRAGON';
  else if (altRun >= 3) regimeTag = 'PING_PONG';
  else if (dominant?.category === 'BLOCK' || dominant?.category === 'WAVE') regimeTag = 'BLOCK_WAVE';
  else if (dominant?.id === 'PULLBACK_CONT' || dominant?.id === 'SANDWICH_ABA') regimeTag = 'PULLBACK';
  else if (dominant?.category === 'CYCLE' || dominant?.category === 'MEMORY') regimeTag = 'CYCLE_MEMORY';

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    domain,
    available: true,
    sampleSize: n,
    direction: dirIsPos ? posLabel : negLabel,
    probPos,
    bias,
    edgePct,
    confidencePct,
    clarityPct,
    totalDetectors: TOTAL_GLOBAL_TREND_DETECTORS,
    activeDetectors,
    posDetectors,
    negDetectors,
    dominantTrendId: dominant?.id ?? 'BALANCED',
    dominantTrendLabel: dominant?.label ?? 'Balanced Flow',
    dominantCategory: dominant?.category ?? 'NEUTRAL',
    hasStrongStructure,
    regimeTag,
    topTrends: matches.slice(0, 5),
    adaptiveLeaderLabel,
    adaptiveLeaderHitPct,
    elapsedMs: Math.max(0.01, Number((t1 - t0).toFixed(3))),
  };
}

/**
 * Quantum-Inspired Wavefunction / Bloch-Sphere Color Engine for RED vs GREEN.
 *
 * Maps each active Color trend detector onto a complex qubit amplitude phasor
 * sqrt(w_k) * exp(i * phi_k), computes constructive/destructive interference,
 * Bloch vector (rx, ry, rz), purity Tr(rho^2), Von Neumann entropy S(rho), and
 * causal cross-market BIG/SMALL <-> GREEN/RED entanglement coupling.
 *
 * Strictly invariant/anti-symmetric under parity inversion d -> (d + 5) % 10.
 */
export function evaluateQuantumWaveColorEngine(
  chronologicalDigits: readonly number[],
  precomputedColorTrend?: GlobalTrendSummary,
): QuantumWaveColorReport {
  const colorTrend = precomputedColorTrend ?? evaluateGlobalTrendAnalyzer(chronologicalDigits, 'COLOR');
  const n = colorTrend.sampleSize;

  if (!colorTrend.available || n < 4) {
    return {
      available: false,
      colorPrediction: 'GREEN',
      probGreen: 0.5,
      probRed: 0.5,
      interferencePct: 0,
      coherencePct: 0,
      purity: 0.5,
      vonNeumannEntropy: 1.0,
      blochX: 0,
      blochY: 0,
      blochZ: 0,
      phaseAngleDeg: 0,
      entanglementPct: 0,
      entanglementShift: 0,
      collapseState: 'SUPERPOSITION',
      dominantWaveLabel: 'Awaiting Color Tape',
      activeColorTrendCount: 0,
      greenPhasorCount: 0,
      redPhasorCount: 0,
      topColorTrends: [],
      summaryLine: 'Awaiting minimum Color draws for quantum wave readout',
    };
  }

  // Re-extract clean tail for cross-market entanglement & parity-symmetric phase modulation
  const startRaw = Math.max(0, chronologicalDigits.length - 48);
  let tailN = 0;
  let sameParitySum = 0;
  let violetDecay = 0;
  let wSum = 0;
  let flipTransitions = 0;
  let prevCBit = 0;

  for (let i = startRaw; i < chronologicalDigits.length; i++) {
    const d = chronologicalDigits[i];
    if (!Number.isInteger(d) || d < 0 || d > 9) continue;
    const cBit = d % 2 === 1 ? 1 : -1;
    const sBit = d >= 5 ? 1 : -1; // Under (d+5)%10, both cBit & sBit flip -> product is INVARIANT!
    const distFromEnd = chronologicalDigits.length - 1 - i;
    const decay = Math.pow(0.94, distFromEnd);
    sameParitySum += cBit * sBit * decay;
    if (d === 0 || d === 5) violetDecay += decay; // 0 <-> 5 preserved under (d+5)%10!
    wSum += decay;
    if (tailN > 0 && cBit !== prevCBit) flipTransitions++;
    prevCBit = cBit;
    tailN++;
  }

  // Cross-market entanglement coupling J in [-1, +1] (invariant under (d+5)%10)
  const rawEntanglement = wSum > 0 ? sameParitySum / (wSum + 2.2) : 0;
  const entanglementPct = Math.round(clamp(rawEntanglement * 100, -100, 100));

  // Evaluate binary-only SIZE trend (strictly negates under (d+5)%10!) for entanglement transfer
  const sizeBinaryTrend = evaluateGlobalTrendAnalyzer(chronologicalDigits, 'SIZE_BINARY');
  const entanglementShift =
    Math.abs(rawEntanglement) >= 0.14 && sizeBinaryTrend.available
      ? clamp(rawEntanglement * sizeBinaryTrend.bias * 0.92, -0.45, 0.45)
      : 0;

  // Build complex phasor superposition across the active Color trend detectors
  // |psi> = alpha |GREEN> + beta |RED>
  const flipRate = tailN > 1 ? flipTransitions / (tailN - 1) : 0.5;
  const violetPhaseShift = wSum > 0 ? (violetDecay / wSum) * 0.45 : 0;
  const chopPhaseShift = (flipRate - 0.5) * 0.7;

  let alphaRe = 0;
  let alphaIm = 0;
  let betaRe = 0;
  let betaIm = 0;
  let incoherentEnergy = 0;
  let greenPhasorCount = 0;
  let redPhasorCount = 0;

  // Evaluate top active trend phasors (strictly symmetric under parity inversion)
  const activeTrends = colorTrend.topTrends;
  for (let i = 0; i < activeTrends.length; i++) {
    const tr = activeTrends[i];
    const meta = DETECTOR_META_BY_ID.get(tr.id);
    const amp = Math.sqrt(Math.max(1e-6, tr.strength * tr.weight));
    // Phase depends strictly on invariant detector identity + violet/chop modulation
    const phi = (meta?.phaseOffset ?? 0.2) + violetPhaseShift + (tr.hitRatePct - 50) * 0.008;
    const c = Math.cos(phi);
    const s = Math.sin(phi);
    incoherentEnergy += amp * amp;
    if (tr.direction === 'POS') {
      alphaRe += amp * c;
      alphaIm += amp * s;
      greenPhasorCount++;
    } else {
      betaRe += amp * c;
      betaIm += amp * s;
      redPhasorCount++;
    }
  }

  // Inject overall trend-field amplitude continuously (zero at bias=0 for strict symmetry & smoothness)
  const fieldPhi = Math.abs(chopPhaseShift) * 0.6;
  const fieldC = Math.cos(fieldPhi);
  const fieldS = Math.sin(fieldPhi);
  if (Math.abs(colorTrend.bias) > 1e-9) {
    const fieldAmp = Math.sqrt(Math.max(1e-6, Math.abs(colorTrend.bias) * 2.8));
    incoherentEnergy += fieldAmp * fieldAmp;
    if (colorTrend.bias > 0) {
      alphaRe += fieldAmp * fieldC;
      alphaIm += fieldAmp * fieldS;
    } else {
      betaRe += fieldAmp * fieldC;
      betaIm += fieldAmp * fieldS;
    }
  } else {
    // Exact equilibrium: split a tiny symmetric zero-point amplitude between |GREEN> and |RED>
    const halfAmp = Math.sqrt(0.05);
    incoherentEnergy += 0.1;
    alphaRe += halfAmp * fieldC;
    alphaIm += halfAmp * fieldS;
    betaRe += halfAmp * fieldC;
    betaIm += halfAmp * fieldS;
  }

  // Apply unitary cross-market entanglement coupling phasor (anti-symmetric under (d+5)%10)
  if (Math.abs(entanglementShift) > 0.01) {
    const entAmp = Math.sqrt(Math.abs(entanglementShift) * 2.2);
    const entPhi = 0.14;
    incoherentEnergy += entAmp * entAmp;
    if (entanglementShift > 0) {
      alphaRe += entAmp * Math.cos(entPhi);
      alphaIm += entAmp * Math.sin(entPhi);
    } else {
      betaRe += entAmp * Math.cos(entPhi);
      betaIm += entAmp * Math.sin(entPhi);
    }
  }

  const pAlphaRaw = alphaRe * alphaRe + alphaIm * alphaIm;
  const pBetaRaw = betaRe * betaRe + betaIm * betaIm;
  const normSq = Math.max(1e-9, pAlphaRaw + pBetaRaw);

  // Interference gain: damp by sparse detector mass so 1-2 weak detectors cannot report 100% interference
  const energyMass = clamp(incoherentEnergy / 3.0, 0.28, 1.0);
  const netInterferenceRatio = clamp(Math.abs(pAlphaRaw - pBetaRaw) / normSq, 0, 1);
  const constructiveFactor = clamp(normSq / Math.max(1e-9, incoherentEnergy), 0.2, 2.8);
  const interferencePct = Math.round(
    clamp((netInterferenceRatio * 68 + clamp((constructiveFactor - 0.5) * 24, 0, 32)) * energyMass, 0, 100),
  );

  // Normalize amplitudes & mix gently with maximally mixed thermal bath based on uncertainty/sample/mass
  const invNorm = 1 / Math.sqrt(normSq);
  const aR = alphaRe * invNorm;
  const aI = alphaIm * invNorm;
  const bR = betaRe * invNorm;
  const bI = betaIm * invNorm;

  const sampleVis = clamp(n / 18, 0.35, 1.0);
  const detectorVis = clamp((colorTrend.activeDetectors + 0.5) / 4.5, 0.42, 1.0);
  const clarityVis = clamp(0.28 + (colorTrend.clarityPct / 100) * 0.42 + netInterferenceRatio * 0.30, 0.20, 0.96);
  const visibility = clamp(sampleVis * clarityVis * detectorVis * energyMass, 0.14, 0.94);

  // Bloch vector of mixed state rho = visibility * |psi><psi| + (1 - visibility) * I/2
  const blochX = Number(clamp(visibility * 2 * (aR * bR + aI * bI), -1, 1).toFixed(4));
  const blochY = Number(clamp(visibility * 2 * (bR * aI - aR * bI), -1, 1).toFixed(4));
  const blochZ = Number(clamp(visibility * (aR * aR + aI * aI - (bR * bR + bI * bI)), -1, 1).toFixed(4));

  const rNormSq = clamp(blochX * blochX + blochY * blochY + blochZ * blochZ, 0, 1);
  const rNorm = Math.sqrt(rNormSq);
  const coherencePct = Math.round(rNorm * 100);
  const purity = Number(((1 + rNormSq) * 0.5).toFixed(4)); // strictly in [0.5, 1.0]

  // Von Neumann entropy S(rho) = -lam1 log2 lam1 - lam2 log2 lam2
  const lam1 = clamp((1 + rNorm) * 0.5, 1e-9, 1 - 1e-9);
  const lam2 = 1 - lam1;
  const vonNeumannEntropy = Number(
    clamp(-(lam1 * Math.log2(lam1) + lam2 * Math.log2(lam2)), 0, 1).toFixed(4),
  );

  // Phase angle (zero when one side is empty so flip leaves sign cleanly balanced)
  const phaseAngleDeg = Math.round((Math.atan2(blochY, Math.max(1e-6, Math.abs(blochX))) * 180) / Math.PI);

  // Born-rule collapse probability P(GREEN) = (1 + blochZ) / 2, softened by colorTrend bias
  const bornProb = 0.5 + blochZ * 0.44;
  const blendedProb = bornProb * 0.62 + colorTrend.probPos * 0.38;
  const probGreen = Number(clamp(blendedProb, 0.14, 0.86).toFixed(6));
  const probRed = Number((1 - probGreen).toFixed(6));
  const colorPrediction: 'GREEN' | 'RED' =
    Math.abs(probGreen - 0.5) > 1e-9
      ? probGreen > 0.5
        ? 'GREEN'
        : 'RED'
      : colorTrend.direction === 'GREEN'
        ? 'GREEN'
        : 'RED';

  const absEdge = Math.abs(probGreen - 0.5) * 200;
  let collapseState: QuantumCollapseState = 'SUPERPOSITION';
  if (absEdge >= 22 && coherencePct >= 52 && colorTrend.hasStrongStructure) {
    collapseState = 'COHERENT_LOCK';
  } else if (absEdge >= 10 && coherencePct >= 34) {
    collapseState = 'RESONANT_WAVE';
  }

  const dominantWaveLabel =
    colorTrend.dominantTrendLabel !== 'Balanced Flow'
      ? `${colorTrend.dominantTrendLabel} Wave`
      : Math.abs(entanglementPct) >= 25
        ? 'Entangled Parity Wave'
        : 'Quantum Equilibrium';

  const summaryLine = `${collapseState.replace('_', ' ')} · Coh ${coherencePct}% · Int ${interferencePct}% · Ent ${entanglementPct >= 0 ? '+' : ''}${entanglementPct}%`;

  return {
    available: true,
    colorPrediction,
    probGreen,
    probRed,
    interferencePct,
    coherencePct,
    purity,
    vonNeumannEntropy,
    blochX,
    blochY,
    blochZ,
    phaseAngleDeg,
    entanglementPct,
    entanglementShift: Number(entanglementShift.toFixed(4)),
    collapseState,
    dominantWaveLabel,
    activeColorTrendCount: colorTrend.activeDetectors,
    greenPhasorCount: colorTrend.posDetectors,
    redPhasorCount: colorTrend.negDetectors,
    topColorTrends: colorTrend.topTrends.slice(0, 4),
    summaryLine,
  };
}
