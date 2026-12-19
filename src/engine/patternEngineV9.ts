/**
 * AERIX PATTERN ENGINE v9.0 — QUANTUM TREND & PATTERN ANALYZER
 *
 * Pure deterministic, strictly causal (zero look-ahead), mirror-symmetric TypeScript engine
 * integrating all 34 AERIX PATTERN ENGINE v9.0 (PATTERN_AI) detectors + 11 enhanced trend,
 * gallop-cycle, Dirichlet Markov, and zone-transition detectors (45 total detectors).
 *
 * Key upgrades over raw draft:
 *   1. Fixed Markov number tallying (`map[key].nums[num]++`) so orders 1..7 actively score digits.
 *   2. Fixed `dCluster` (`S[i] === 'BIG'`), `dWaveCycle` (`S[c - 1]`), and `dZigZag` (`BB SS BB`).
 *   3. Exact mirror symmetry under `d -> 9 - d` (neutral ties return `null` rather than biasing BIG).
 *   4. Deterministic FNV-1a period-seeded jitter (zero `Math.random()`, 100% round-locked reproducible).
 *   5. Online adaptive detector performance tracking (`detectorPerf` hit/miss multipliers).
 */

import { fnv1a32 } from './dataIntegrity';

export type PatternV9Side = 'BIG' | 'SMALL';

export interface PatternV9DetectorVote {
  tag: string;
  size: PatternV9Side;
  rawWeight: number;
  effectiveWeight: number;
  multiplier: number;
}

export interface PatternV9DetectorPerf {
  hit: number;
  miss: number;
}

export interface PatternV9OutcomeRecord {
  predictedSize: PatternV9Side;
  actualSize: PatternV9Side;
  correct: boolean;
}

export interface PatternV9Options {
  periodId?: string;
  detectorPerf?: Record<string, PatternV9DetectorPerf>;
  recentPredictedDigits?: number[];
  recentOutcomes?: PatternV9OutcomeRecord[];
}

export interface PatternV9Result {
  available: boolean;
  size: PatternV9Side;
  probBig: number; // 0.08..0.92
  confidence: number; // 50..88
  margin: number; // 0..1
  clarity: number; // 0..1 (1 - transition chop rate)
  activeDetectors: number;
  totalDetectors: number;
  bigDetectors: number;
  smallDetectors: number;
  bigWeight: number;
  smallWeight: number;
  suggestedDigit: number;
  suggestedDigit2: number;
  digitScores: number[]; // length 10 normalized scores [0..1]
  markovTopDigits: number[];
  topDetectorTags: string[];
  dominantTrendLabel: string;
  detectorVotes: PatternV9DetectorVote[];
  skipHint: boolean;
  skipHintReason: string | null;
}

const CFG = {
  MIN_HISTORY: 6,
  MAX_SCAN: 140,
  NGRAM_SIZE: [2, 3, 4, 5, 6, 7, 8] as const,
  NGRAM_NUM: [2, 3, 4, 5, 6] as const,
  MARKOV_ORDERS: [1, 2, 3, 4, 5, 6, 7] as const,
  FP_LEN: 10,
  ANTI_WINDOW_STRONG: 3,
  ANTI_WINDOW_SOFT: 6,
};

interface SizeCount {
  BIG: number;
  SMALL: number;
}

interface NumCount {
  BIG: number;
  SMALL: number;
  nums: number[];
}

interface GapInfo {
  avg: number;
  last: number;
}

interface PatternMatrices {
  markovSize: Record<number, Record<string, SizeCount>>;
  markovNum: Record<number, Record<string, NumCount>>;
  ngramSize: Record<number, Record<string, SizeCount>>;
  ngramNum: Record<number, Record<string, NumCount>>;
  streak: Record<string, SizeCount>;
  reversal: Record<string, SizeCount>;
  fingerprint: Record<string, SizeCount>;
  momentum: Record<string, SizeCount>;
  sector: Record<string, SizeCount>;
  pairFreq: Record<string, number>;
  gapMap: Record<number, GapInfo>;
}

const flip = (s: PatternV9Side): PatternV9Side => (s === 'BIG' ? 'SMALL' : 'BIG');
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const bigCount = (arr: PatternV9Side[]): number => {
  let c = 0;
  for (let i = 0; i < arr.length; i++) if (arr[i] === 'BIG') c++;
  return c;
};

function incSz(map: Record<string, SizeCount>, key: string, outcome: PatternV9Side): void {
  let entry = map[key];
  if (!entry) {
    entry = { BIG: 0, SMALL: 0 };
    map[key] = entry;
  }
  entry[outcome]++;
}

function incNum(map: Record<string, NumCount>, key: string, num: number): void {
  let entry = map[key];
  if (!entry) {
    entry = { BIG: 0, SMALL: 0, nums: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] };
    map[key] = entry;
  }
  entry.nums[num]++;
  entry[num >= 5 ? 'BIG' : 'SMALL']++;
}

function buildMatrices(S: PatternV9Side[], N: number[]): PatternMatrices {
  const M: PatternMatrices = {
    markovSize: {},
    markovNum: {},
    ngramSize: {},
    ngramNum: {},
    streak: {},
    reversal: {},
    fingerprint: {},
    momentum: {},
    sector: {},
    pairFreq: {},
    gapMap: {},
  };

  if (S.length < CFG.MIN_HISTORY) return M;

  // ── MARKOV chains (1..7 order) ── (newest-first: index i-1 occurred AFTER i..i+order-1)
  for (const order of CFG.MARKOV_ORDERS) {
    if (N.length < order + 2) continue;
    const mSz: Record<string, SizeCount> = {};
    const mNm: Record<string, NumCount> = {};
    for (let i = 1; i <= N.length - order; i++) {
      const stateKey = N.slice(i, i + order).join('-');
      incSz(mSz, stateKey, S[i - 1]);
      incNum(mNm, stateKey, N[i - 1]);
    }
    M.markovSize[order] = mSz;
    M.markovNum[order] = mNm;
  }

  // ── SIZE N-GRAMS (2..8) ──
  for (const order of CFG.NGRAM_SIZE) {
    if (S.length < order + 2) continue;
    const ng: Record<string, SizeCount> = {};
    for (let i = 1; i <= S.length - order; i++) {
      const key = S.slice(i, i + order).join('');
      incSz(ng, key, S[i - 1]);
    }
    M.ngramSize[order] = ng;
  }

  // ── NUMBER N-GRAMS (2..6) ──
  for (const order of CFG.NGRAM_NUM) {
    if (N.length < order + 2) continue;
    const ngN: Record<string, NumCount> = {};
    for (let i = 1; i <= N.length - order; i++) {
      const key = N.slice(i, i + order).join('-');
      incNum(ngN, key, N[i - 1]);
    }
    M.ngramNum[order] = ngN;
  }

  // ── STREAK map ──
  for (let i = 1; i < S.length; i++) {
    const type = S[i];
    let len = 1;
    for (let j = i + 1; j < S.length && S[j] === type; j++) len++;
    incSz(M.streak, `${type}_${Math.min(len, 6)}`, S[i - 1]);
    i += len - 1;
  }

  // ── REVERSAL map (5-window flips) ──
  for (let i = 1; i <= S.length - 5; i++) {
    const win = S.slice(i, i + 5);
    let flips = 0;
    for (let j = 1; j < win.length; j++) if (win[j] !== win[j - 1]) flips++;
    incSz(M.reversal, `f${flips}_${win[0]}`, S[i - 1]);
  }

  // ── FINGERPRINT (exact 10-length size pattern) ──
  for (let i = 1; i <= S.length - CFG.FP_LEN; i++) {
    const fp = S.slice(i, i + CFG.FP_LEN).join('');
    incSz(M.fingerprint, fp, S[i - 1]);
  }

  // ── MOMENTUM map ──
  for (let i = 1; i <= S.length - 6; i++) {
    const recent = bigCount(S.slice(i, i + 3));
    const prev = bigCount(S.slice(i + 3, i + 6));
    incSz(M.momentum, `m${recent - prev}`, S[i - 1]);
  }

  // ── SECTOR map ──
  for (let i = 1; i < N.length; i++) {
    const sec = N[i] <= 2 ? 'SL' : N[i] <= 4 ? 'SH' : N[i] <= 6 ? 'BL' : 'BH';
    incSz(M.sector, sec, S[i - 1]);
  }

  // ── PAIR FREQUENCY (newest N[i] preceded by N[i+1], so N[i+1] -> N[i]) ──
  for (let i = 0; i < N.length - 1; i++) {
    const key = `${N[i + 1]}_${N[i]}`;
    M.pairFreq[key] = (M.pairFreq[key] || 0) + 1;
  }

  // ── GAP analysis ──
  for (let n = 0; n < 10; n++) {
    const idx: number[] = [];
    for (let i = 0; i < N.length; i++) if (N[i] === n) idx.push(i);
    if (idx.length < 2) {
      M.gapMap[n] = { avg: N.length, last: idx.length ? idx[0] : -1 };
      continue;
    }
    let gapSum = 0;
    for (let k = 1; k < idx.length; k++) gapSum += idx[k] - idx[k - 1];
    M.gapMap[n] = {
      avg: gapSum / (idx.length - 1),
      last: idx[0],
    };
  }

  return M;
}

interface RawDetectorResult {
  size: PatternV9Side;
  weight: number;
  tag: string;
}

function runAll45Detectors(
  S: PatternV9Side[],
  N: number[],
  M: PatternMatrices,
  outcomes: PatternV9OutcomeRecord[],
): RawDetectorResult[] {
  const out: Array<RawDetectorResult | null> = [];

  // ════════ 1..8 TREND DETECTORS ════════

  // 1. Short Trend (5-window)
  out.push((() => {
    const s = S.slice(0, 5);
    if (s.length < 4) return null;
    const b = bigCount(s);
    const r = b / s.length;
    if (Math.abs(r - 0.5) < 1e-6) return null;
    return { size: r > 0.5 ? 'BIG' : 'SMALL', weight: Math.abs(r - 0.5) * 4.0, tag: 'short' };
  })());

  // 2. Mid Trend (15-window)
  out.push((() => {
    const s = S.slice(0, 15);
    if (s.length < 10) return null;
    const b = bigCount(s);
    const r = b / s.length;
    if (Math.abs(r - 0.5) < 1e-6) return null;
    return { size: r > 0.5 ? 'BIG' : 'SMALL', weight: Math.abs(r - 0.5) * 3.0, tag: 'mid' };
  })());

  // 3. Long Trend (40-window)
  out.push((() => {
    const s = S.slice(0, 40);
    if (s.length < 25) return null;
    const b = bigCount(s);
    const r = b / s.length;
    if (r > 0.62) return { size: 'SMALL', weight: 2.8, tag: 'lRev' };
    if (r < 0.38) return { size: 'BIG', weight: 2.8, tag: 'lRev' };
    if (Math.abs(r - 0.5) < 1e-6) return null;
    return { size: r > 0.5 ? 'BIG' : 'SMALL', weight: 1.2, tag: 'long' };
  })());

  // 4. Momentum Acceleration (3x3x3 blocks)
  out.push((() => {
    if (S.length < 9) return null;
    const b1 = bigCount(S.slice(0, 3));
    const b2 = bigCount(S.slice(3, 6));
    const b3 = bigCount(S.slice(6, 9));
    const d1 = b1 - b2;
    const d2 = b2 - b3;
    if (d1 > 0 && d2 > 0) return { size: 'BIG', weight: 3.0, tag: 'momB' };
    if (d1 < 0 && d2 < 0) return { size: 'SMALL', weight: 3.0, tag: 'momS' };
    if (d1 > 0 && d2 < 0) return { size: 'SMALL', weight: 2.2, tag: 'momF' };
    if (d1 < 0 && d2 > 0) return { size: 'BIG', weight: 2.2, tag: 'momF' };
    return null;
  })());

  // 5. Trend Exhaustion (20-window extreme)
  out.push((() => {
    const s = S.slice(0, 20);
    if (s.length < 15) return null;
    const r = bigCount(s) / s.length;
    if (r >= 0.7) return { size: 'SMALL', weight: 3.5, tag: 'exhS' };
    if (r <= 0.3) return { size: 'BIG', weight: 3.5, tag: 'exhB' };
    return null;
  })());

  // 6. [NEW] Dual EMA Slope Crossover (EMA-3 vs EMA-10 chronological)
  out.push((() => {
    if (S.length < 12) return null;
    let emaFast = 0.5;
    let emaSlow = 0.5;
    const aFast = 2 / (3 + 1);
    const aSlow = 2 / (10 + 1);
    for (let i = Math.min(S.length - 1, 24); i >= 0; i--) {
      const y = S[i] === 'BIG' ? 1 : 0;
      emaFast = emaFast * (1 - aFast) + y * aFast;
      emaSlow = emaSlow * (1 - aSlow) + y * aSlow;
    }
    const diff = emaFast - emaSlow;
    if (Math.abs(diff) < 0.04) return null;
    return {
      size: diff > 0 ? 'BIG' : 'SMALL',
      weight: clamp(Math.abs(diff) * 7.5, 0.8, 3.6),
      tag: 'emaX',
    };
  })());

  // 7. [NEW] Adaptive Dragon Rider (empirical 2+ run continuation vs break rate in tape)
  out.push((() => {
    if (S.length < 16) return null;
    let st = 1;
    const head = S[0];
    for (let i = 1; i < S.length && S[i] === head; i++) st++;
    if (st < 2) return null;
    let contHits = 0;
    let breakHits = 0;
    for (let i = 1; i < S.length - 2; i++) {
      if (S[i] === S[i + 1]) {
        if (S[i - 1] === S[i]) contHits++;
        else breakHits++;
      }
    }
    const tot = contHits + breakHits;
    if (tot < 3 || contHits === breakHits) return null;
    const contRate = contHits / tot;
    if (contRate >= 0.58) {
      return { size: head, weight: 2.4 + (contRate - 0.5) * 4.0, tag: 'drgR' };
    }
    if (contRate <= 0.42) {
      return { size: flip(head), weight: 2.4 + (0.5 - contRate) * 4.0, tag: 'drgR' };
    }
    return null;
  })());

  // 8. [NEW] Weighted Regime Consensus (Trend vs Alternation regime follower)
  out.push((() => {
    if (S.length < 12) return null;
    let flips = 0;
    for (let i = 0; i < 11; i++) if (S[i] !== S[i + 1]) flips++;
    const altRate = flips / 11;
    if (altRate >= 0.68) {
      return { size: flip(S[0]), weight: 1.8 + (altRate - 0.5) * 3.5, tag: 'regW' };
    }
    if (altRate <= 0.32) {
      return { size: S[0], weight: 1.8 + (0.5 - altRate) * 3.5, tag: 'regW' };
    }
    return null;
  })());

  // ════════ 9..15 PATTERN MATCHING DETECTORS ════════

  // 9. Exact Suffix Match (6 down to 3)
  out.push((() => {
    if (S.length < 6) return null;
    for (let len = 6; len >= 3; len--) {
      if (S.length < len + 2) continue;
      const target = S.slice(0, len).join('');
      let b = 0;
      let sm = 0;
      for (let i = 1; i <= S.length - len; i++) {
        if (S.slice(i, i + len).join('') === target) {
          if (S[i - 1] === 'BIG') b++;
          else sm++;
        }
      }
      if (b + sm > 0 && b !== sm) {
        return {
          size: b > sm ? 'BIG' : 'SMALL',
          weight: (6.5 - len * 0.6) * Math.min(2, b + sm),
          tag: `exact${len}`,
        };
      }
    }
    return null;
  })());

  // 10. Similarity Fuzzy Window Match (W = 4..8, >=70%)
  out.push((() => {
    if (S.length < 10) return null;
    let bW = 0;
    let sW = 0;
    let maxSim = 0;
    let matches = 0;
    for (let W = 4; W <= 8; W++) {
      if (S.length < W + 2) continue;
      const target = S.slice(0, W);
      for (let i = 1; i <= S.length - W; i++) {
        let m = 0;
        for (let j = 0; j < W; j++) if (S[i + j] === target[j]) m++;
        const sim = m / W;
        if (sim >= 0.7) {
          if (S[i - 1] === 'BIG') bW += sim;
          else sW += sim;
          if (sim > maxSim) maxSim = sim;
          matches++;
        }
      }
    }
    if (Math.abs(bW - sW) < 1e-6) return null;
    return {
      size: bW > sW ? 'BIG' : 'SMALL',
      weight: 4.5 * maxSim * Math.min(2, matches / 3),
      tag: 'sim',
    };
  })());

  // 11. 10-Length Fingerprint Lookup
  out.push((() => {
    if (S.length < CFG.FP_LEN + 1) return null;
    const m = M.fingerprint[S.slice(0, CFG.FP_LEN).join('')];
    if (!m || m.BIG + m.SMALL < 2 || m.BIG === m.SMALL) return null;
    return {
      size: m.BIG > m.SMALL ? 'BIG' : 'SMALL',
      weight: 3.5 * Math.min(2.5, (m.BIG + m.SMALL) / 3),
      tag: 'fp',
    };
  })());

  // 12. Mirror Pattern Lookup
  out.push((() => {
    if (S.length < 8) return null;
    for (let len = 4; len <= 6; len++) {
      if (S.length < len + 2) continue;
      const mirror = S.slice(0, len).map(flip).join('');
      let b = 0;
      let sm = 0;
      for (let i = 1; i <= S.length - len; i++) {
        if (S.slice(i, i + len).join('') === mirror) {
          if (S[i - 1] === 'BIG') b++;
          else sm++;
        }
      }
      if (b + sm > 0 && b !== sm) {
        return {
          size: b > sm ? 'BIG' : 'SMALL',
          weight: 2.8 * Math.min(2, b + sm),
          tag: 'mirror',
        };
      }
    }
    return null;
  })());

  // 13. 6-Step Palindrome Inversion
  out.push((() => {
    if (S.length < 6) return null;
    const L = S.slice(0, 6);
    if (L[0] === L[5] && L[1] === L[4] && L[2] === L[3]) {
      return { size: flip(L[5]), weight: 3.0, tag: 'sym' };
    }
    return null;
  })());

  // 14. [NEW] Twin Digit Echo / 9-Complement Mirror
  out.push((() => {
    if (N.length < 12) return null;
    const isEcho = N[0] === N[1];
    const isComp = N[0] + N[1] === 9;
    if (!isEcho && !isComp) return null;
    let b = 0;
    let sm = 0;
    for (let i = 1; i < N.length - 1; i++) {
      const hit = isEcho ? N[i] === N[i + 1] : N[i] + N[i + 1] === 9;
      if (hit) {
        if (S[i - 1] === 'BIG') b++;
        else sm++;
      }
    }
    if (b + sm < 2 || b === sm) return null;
    return {
      size: b > sm ? 'BIG' : 'SMALL',
      weight: 2.4 * clamp(Math.abs(b - sm) / (b + sm) + 0.5, 0.5, 1.6),
      tag: 'echo',
    };
  })());

  // 15. [NEW] Entropy Compression Breakout
  out.push((() => {
    if (S.length < 14) return null;
    const w6 = S.slice(0, 6);
    const prev8 = S.slice(6, 14);
    const p6 = bigCount(w6) / 6;
    const pPrev = bigCount(prev8) / 8;
    if (Math.abs(pPrev - 0.5) <= 0.125 && Math.abs(p6 - 0.5) >= 0.3) {
      return { size: p6 > 0.5 ? 'BIG' : 'SMALL', weight: 2.3, tag: 'entB' };
    }
    return null;
  })());

  // ════════ 16..22 CYCLE & HARMONIC DETECTORS ════════

  // 16. [FIXED] Wave Cycle (c = 2..6, exact 3x repeating cycle returns S[c - 1])
  out.push((() => {
    if (S.length < 12) return null;
    for (let c = 2; c <= 6; c++) {
      if (S.length < c * 3) continue;
      const ref = S.slice(0, c).join('');
      let ok = true;
      for (let k = 1; k < 3; k++) {
        if (S.slice(k * c, (k + 1) * c).join('') !== ref) {
          ok = false;
          break;
        }
      }
      if (ok) {
        return {
          size: S[c - 1],
          weight: 4.0,
          tag: `wave${c}`,
        };
      }
    }
    return null;
  })());

  // 17. Alternation vs Consolidation
  out.push((() => {
    if (S.length < 8) return null;
    let flips = 0;
    const n = Math.min(9, S.length - 1);
    for (let i = 1; i <= n; i++) if (S[i] !== S[i - 1]) flips++;
    if (flips / n >= 0.8) return { size: flip(S[0]), weight: 4.2, tag: 'alt' };
    if (flips / n <= 0.2) return { size: S[0], weight: 2.0, tag: 'consol' };
    return null;
  })());

  // 18. [FIXED] ZigZag 2x2 Twin Blocks (BB SS BB -> SMALL, SS BB SS -> BIG)
  out.push((() => {
    if (S.length < 6) return null;
    const c = (x: PatternV9Side) => (x === 'BIG' ? 'B' : 'S');
    const p0 = c(S[1]) + c(S[0]);
    const p1 = c(S[3]) + c(S[2]);
    const p2 = c(S[5]) + c(S[4]);
    if (p0 === 'BB' && p1 === 'SS' && p2 === 'BB') {
      return { size: 'SMALL', weight: 4.2, tag: 'zig' };
    }
    if (p0 === 'SS' && p1 === 'BB' && p2 === 'SS') {
      return { size: 'BIG', weight: 4.2, tag: 'zig' };
    }
    return null;
  })());

  // 19. Number Cycle Recurrence
  out.push((() => {
    if (N.length < 20) return null;
    const last = N[0];
    const idx: number[] = [];
    for (let i = 1; i < N.length; i++) if (N[i] === last) idx.push(i);
    if (idx.length < 2) return null;
    let gapSum = 0;
    for (let k = 1; k < idx.length; k++) gapSum += idx[k] - idx[k - 1];
    const avg = gapSum / (idx.length - 1);
    if (Math.abs(idx[0] - avg) <= 1) {
      return { size: last >= 5 ? 'BIG' : 'SMALL', weight: 2.5, tag: 'ncyc' };
    }
    return null;
  })());

  // 20. [NEW] 2-1 & 3-1 Gallop Cycle Detector (chronological B B S B B S B B -> S)
  out.push((() => {
    if (S.length < 8) return null;
    const tail8 = S.slice(0, 8).reverse().map((x) => (x === 'BIG' ? 'B' : 'S')).join('');
    if (tail8 === 'BBSBBSBB') return { size: 'SMALL', weight: 4.4, tag: 'gal21' };
    if (tail8 === 'SSBSSBSS') return { size: 'BIG', weight: 4.4, tag: 'gal21' };
    if (S.length >= 11) {
      const tail11 = S.slice(0, 11).reverse().map((x) => (x === 'BIG' ? 'B' : 'S')).join('');
      if (tail11 === 'BBBSBBBSBBB') return { size: 'SMALL', weight: 4.6, tag: 'gal21' };
      if (tail11 === 'SSSBSSSBSSS') return { size: 'BIG', weight: 4.6, tag: 'gal21' };
    }
    return null;
  })());

  // 21. [NEW] Triple Wave 2-2-1 Pyramid (BB SS B BB SS -> B)
  out.push((() => {
    if (S.length < 10) return null;
    const t10 = S.slice(0, 10).reverse().map((x) => (x === 'BIG' ? 'B' : 'S')).join('');
    if (t10 === 'BBSSBBBSSB' || t10 === 'SSBSSBBSSB') {
      return { size: 'BIG', weight: 3.4, tag: 'pyra' };
    }
    if (t10 === 'SSBBSSSBBS' || t10 === 'BBSBBSSBBS') {
      return { size: 'SMALL', weight: 3.4, tag: 'pyra' };
    }
    return null;
  })());

  // 22. [NEW] Harmonic Lag-2/3/4 Resonance
  out.push((() => {
    if (S.length < 16) return null;
    const win = Math.min(S.length, 24);
    let bestLag = 0;
    let bestCorr = 0;
    for (const lag of [2, 3, 4]) {
      let match = 0;
      let total = 0;
      for (let i = 0; i < win - lag; i++) {
        match += S[i] === S[i + lag] ? 1 : -1;
        total++;
      }
      const corr = total > 0 ? match / total : 0;
      if (Math.abs(corr) > Math.abs(bestCorr)) {
        bestCorr = corr;
        bestLag = lag;
      }
    }
    if (Math.abs(bestCorr) < 0.35 || bestLag === 0) return null;
    const refSide = S[bestLag - 1];
    return {
      size: bestCorr > 0 ? refSide : flip(refSide),
      weight: clamp(Math.abs(bestCorr) * 5.2, 1.2, 3.8),
      tag: 'harm',
    };
  })());

  // ════════ 23..26 STREAK & CLUSTER DETECTORS ════════

  // 23. Streak Break / Continuation Ladder
  out.push((() => {
    if (S.length < 4) return null;
    let st = 1;
    const type = S[0];
    for (let i = 1; i < S.length && S[i] === type; i++) st++;
    if (st >= 6) return { size: flip(type), weight: 5.5, tag: `brk${st}` };
    if (st === 5) return { size: flip(type), weight: 5.0, tag: 'brk5' };
    if (st === 4) return { size: flip(type), weight: 4.2, tag: 'brk4' };
    if (st === 3) return { size: flip(type), weight: 2.8, tag: 'brk3' };
    if (st === 2) return { size: type, weight: 1.8, tag: 'cont2' };
    return { size: type, weight: 1.0, tag: 'cont1' };
  })());

  // 24. Streak Map Empirical Confirmation
  out.push((() => {
    if (S.length < 3) return null;
    let st = 1;
    const type = S[0];
    for (let i = 1; i < S.length && S[i] === type; i++) st++;
    const key = `${type}_${Math.min(st, 6)}`;
    const m = M.streak[key];
    if (!m || m.BIG + m.SMALL < 3 || m.BIG === m.SMALL) return null;
    return {
      size: m.BIG > m.SMALL ? 'BIG' : 'SMALL',
      weight: 3.0 * Math.min(2, (m.BIG + m.SMALL) / 4),
      tag: 'strMap',
    };
  })());

  // 25. Post-Break Empirical Behavior
  out.push((() => {
    if (S.length < 10) return null;
    let st = 1;
    for (let i = 1; i < S.length && S[i] === S[0]; i++) st++;
    if (st < 2) return null;
    let b = 0;
    let sm = 0;
    for (let i = 1; i < S.length - st; i++) {
      let run = 1;
      const type = S[i];
      for (let j = i + 1; j < S.length && S[j] === type; j++) run++;
      if (run >= st && i > 0) {
        if (S[i - 1] === 'BIG') b++;
        else sm++;
      }
    }
    if (b + sm < 2 || b === sm) return null;
    return {
      size: b > sm ? 'BIG' : 'SMALL',
      weight: 2.5,
      tag: 'pbrk',
    };
  })());

  // 26. [FIXED] 5-Cluster Exhaustion (checks S[i] === 'BIG')
  out.push((() => {
    if (S.length < 5) return null;
    let b = 0;
    let s = 0;
    for (let i = 0; i < 5; i++) {
      if (S[i] === 'BIG') b++;
      else s++;
    }
    if (b === 5) return { size: 'SMALL', weight: 2.5, tag: 'cluB' };
    if (s === 5) return { size: 'BIG', weight: 2.5, tag: 'cluS' };
    return null;
  })());

  // ════════ 27..32 STATISTICAL EDGE DETECTORS ════════

  // 27. Recent 6-Draw Majority
  out.push((() => {
    const s = S.slice(0, 6);
    if (s.length < 5) return null;
    const r = bigCount(s) / s.length;
    if (r >= 0.67) return { size: 'BIG', weight: 2.0, tag: 'rmB' };
    if (r <= 0.33) return { size: 'SMALL', weight: 2.0, tag: 'rmS' };
    return null;
  })());

  // 28. 10-Draw Mean Reversion
  out.push((() => {
    const s = S.slice(0, 10);
    if (s.length < 10) return null;
    const b = bigCount(s);
    if (b >= 8) return { size: 'SMALL', weight: 3.0, tag: 'revS' };
    if (b <= 2) return { size: 'BIG', weight: 3.0, tag: 'revB' };
    return null;
  })());

  // 29. 15-Draw Hot Side
  out.push((() => {
    const s = S.slice(0, 15);
    if (s.length < 15) return null;
    const b = bigCount(s);
    if (b >= 11) return { size: 'BIG', weight: 1.8, tag: 'hotB' };
    if (b <= 4) return { size: 'SMALL', weight: 1.8, tag: 'hotS' };
    return null;
  })());

  // 30. Cold Side Drought Catchup
  out.push((() => {
    if (S.length < 15) return null;
    let lastB = -1;
    let lastS = -1;
    for (let i = 0; i < S.length; i++) {
      if (lastB < 0 && S[i] === 'BIG') lastB = i;
      if (lastS < 0 && S[i] === 'SMALL') lastS = i;
    }
    if (lastB > 4 && lastB > lastS + 3) return { size: 'BIG', weight: 2.0, tag: 'coldB' };
    if (lastS > 4 && lastS > lastB + 3) return { size: 'SMALL', weight: 2.0, tag: 'coldS' };
    return null;
  })());

  // 31. Multi-Window Fibonacci [3, 5, 8]
  out.push((() => {
    if (S.length < 10) return null;
    let b = 0;
    let s = 0;
    for (const w of [3, 5, 8]) {
      if (S.length < w) continue;
      const k = bigCount(S.slice(0, w));
      const wt = w / 8;
      if (k > w / 2) b += wt * (k / w);
      else if (k < w / 2) s += wt * ((w - k) / w);
    }
    if (Math.abs(b - s) < 1e-6) return null;
    return {
      size: b > s ? 'BIG' : 'SMALL',
      weight: Math.abs(b - s) * 3.0,
      tag: 'fib',
    };
  })());

  // 32. Overdue Digit Gap Balance
  out.push((() => {
    if (N.length < 10) return null;
    let b = 0;
    let s = 0;
    for (let n = 0; n < 10; n++) {
      const g = M.gapMap[n];
      if (!g) continue;
      const sinceLast = g.last < 0 ? N.length : g.last;
      const overdue = sinceLast / Math.max(1, g.avg);
      if (overdue >= 1.5) {
        if (n >= 5) b += overdue - 1;
        else s += overdue - 1;
      }
    }
    if (Math.abs(b - s) < 1e-6) return null;
    return {
      size: b > s ? 'BIG' : 'SMALL',
      weight: 2.2 * Math.min(2, Math.abs(b - s)),
      tag: 'gap',
    };
  })());

  // ════════ 33..42 NUMBER-LEVEL & MATRIX DETECTORS ════════

  // 33. Number-to-Size Empirical Transition
  out.push((() => {
    if (N.length < 8) return null;
    const last = N[0];
    let b = 0;
    let s = 0;
    for (let i = 1; i < N.length; i++) {
      if (N[i] === last) {
        if (N[i - 1] >= 5) b++;
        else s++;
      }
    }
    if (b + s < 2 || b === s) return null;
    return {
      size: b > s ? 'BIG' : 'SMALL',
      weight: 2.5 * Math.min(2, (b + s) / 3),
      tag: 'ntr',
    };
  })());

  // 34. Size Transition (3..5)
  out.push((() => {
    if (S.length < 10) return null;
    for (let len = 3; len <= 5; len++) {
      if (S.length < len + 2) continue;
      const target = S.slice(0, len).join('');
      let b = 0;
      let s = 0;
      for (let i = 1; i <= S.length - len; i++) {
        if (S.slice(i, i + len).join('') === target) {
          if (S[i - 1] === 'BIG') b++;
          else s++;
        }
      }
      if (b + s >= 2 && b !== s) {
        return {
          size: b > s ? 'BIG' : 'SMALL',
          weight: 3.2 * Math.min(2, (b + s) / 3),
          tag: `str${len}`,
        };
      }
    }
    return null;
  })());

  // 35. Multi-Order Digit Markov Consensus (orders 1..7)
  out.push((() => {
    if (N.length < 4) return null;
    let b = 0;
    let s = 0;
    let totalW = 0;
    for (const order of CFG.MARKOV_ORDERS) {
      if (N.length < order + 1) continue;
      const state = N.slice(0, order).join('-');
      const m = M.markovSize[order]?.[state];
      if (!m) continue;
      const tot = m.BIG + m.SMALL;
      if (tot < 2) continue;
      const w = (order / 4) * (tot / (tot + 3));
      if (m.BIG > m.SMALL) b += w * (m.BIG / tot);
      else if (m.SMALL > m.BIG) s += w * (m.SMALL / tot);
      totalW += w;
    }
    if (!totalW || Math.abs(b - s) < 1e-6) return null;
    return {
      size: b > s ? 'BIG' : 'SMALL',
      weight: (Math.abs(b - s) / Math.max(0.01, b + s)) * 4.5,
      tag: 'mkov',
    };
  })());

  // 36. Multi-Order Size N-Gram Consensus (2..8)
  out.push((() => {
    if (S.length < 4) return null;
    let b = 0;
    let s = 0;
    for (const order of CFG.NGRAM_SIZE) {
      if (S.length < order + 1) continue;
      const key = S.slice(0, order).join('');
      const m = M.ngramSize[order]?.[key];
      if (!m) continue;
      const tot = m.BIG + m.SMALL;
      if (tot < 2) continue;
      const w = (order / 10) * (tot / (tot + 2));
      if (m.BIG > m.SMALL) b += w * (m.BIG / tot);
      else if (m.SMALL > m.BIG) s += w * (m.SMALL / tot);
    }
    if (Math.abs(b - s) < 1e-6) return null;
    return {
      size: b > s ? 'BIG' : 'SMALL',
      weight: (Math.abs(b - s) / Math.max(0.01, b + s)) * 4.0,
      tag: 'ngram',
    };
  })());

  // 37. [NEW] Bayesian Dirichlet Order-3 Markov Posterior
  out.push((() => {
    if (S.length < 10) return null;
    const key = `${S[0]}${S[1]}${S[2]}`;
    const m = M.ngramSize[3]?.[key];
    if (!m) return null;
    const alpha = 1.2;
    const pBig = (m.BIG + alpha) / (m.BIG + m.SMALL + 2 * alpha);
    const edge = Math.abs(pBig - 0.5);
    if (edge < 0.06) return null;
    return {
      size: pBig > 0.5 ? 'BIG' : 'SMALL',
      weight: clamp(edge * 9.0, 1.0, 4.2),
      tag: 'dm3',
    };
  })());

  // 38. Mirror-Symmetric Sector Bias
  out.push((() => {
    if (N.length < 8) return null;
    let lowCount = 0;
    let highCount = 0;
    for (let i = 0; i < 8; i++) {
      if (N[i] <= 4) lowCount++;
      else highCount++;
    }
    if (lowCount === highCount) return null;
    return {
      size: highCount > lowCount ? 'BIG' : 'SMALL',
      weight: 1.6,
      tag: 'sec',
    };
  })());

  // 39. [NEW] 4-Zone Historical Transition Lock
  out.push((() => {
    if (N.length < 10) return null;
    const cur = N[0];
    const sec = cur <= 2 ? 'SL' : cur <= 4 ? 'SH' : cur <= 6 ? 'BL' : 'BH';
    const m = M.sector[sec];
    if (!m || m.BIG + m.SMALL < 4 || m.BIG === m.SMALL) return null;
    const edge = Math.abs(m.BIG - m.SMALL) / (m.BIG + m.SMALL);
    if (edge < 0.12) return null;
    return {
      size: m.BIG > m.SMALL ? 'BIG' : 'SMALL',
      weight: clamp(edge * 6.5, 1.0, 3.2),
      tag: 'ztr',
    };
  })());

  // 40. Parity Skew (12-window odd/even)
  out.push((() => {
    const n12 = N.slice(0, 12);
    if (n12.length < 10) return null;
    let odd = 0;
    for (let i = 0; i < n12.length; i++) if (n12[i] % 2 === 1) odd++;
    if (odd >= 9) return { size: 'SMALL', weight: 1.8, tag: 'parO' };
    if (odd <= 3) return { size: 'BIG', weight: 1.8, tag: 'parE' };
    return null;
  })());

  // 41. Digit Balance Bias (12-window)
  out.push((() => {
    const n12 = N.slice(0, 12);
    if (n12.length < 12) return null;
    let b = 0;
    for (let i = 0; i < n12.length; i++) if (n12[i] >= 5) b++;
    const r = b / n12.length;
    if (r >= 0.72) return { size: 'SMALL', weight: 1.8, tag: 'dbS' };
    if (r <= 0.28) return { size: 'BIG', weight: 1.8, tag: 'dbB' };
    return null;
  })());

  // 42. [NEW] Digit Delta Jump Momentum & Elastic Rebound
  out.push((() => {
    if (N.length < 4) return null;
    const d0 = N[0] - N[1];
    const d1 = N[1] - N[2];
    if (Math.abs(d0) >= 7) {
      return { size: d0 > 0 ? 'SMALL' : 'BIG', weight: 2.2, tag: 'ddm' };
    }
    if (d0 >= 2 && d1 >= 2) return { size: 'BIG', weight: 1.9, tag: 'ddm' };
    if (d0 <= -2 && d1 <= -2) return { size: 'SMALL', weight: 1.9, tag: 'ddm' };
    return null;
  })());

  // ════════ 43..45 META DETECTORS ════════

  // 43. Recent Settled Outcome Correction
  out.push((() => {
    if (outcomes.length < 3) return null;
    const last3 = outcomes.slice(-3);
    const wrong = last3.filter((o) => !o.correct).length;
    if (wrong < 2) return null;
    return {
      size: flip(last3[last3.length - 1].predictedSize),
      weight: 3.0 * (wrong / 3),
      tag: 'correct',
    };
  })());

  // 44. Reversal Map Lookup
  out.push((() => {
    if (S.length < 7) return null;
    const win = S.slice(0, 5);
    let f = 0;
    for (let i = 1; i < win.length; i++) if (win[i] !== win[i - 1]) f++;
    const m = M.reversal[`f${f}_${win[0]}`];
    if (!m || m.BIG + m.SMALL < 3 || m.BIG === m.SMALL) return null;
    return {
      size: m.BIG > m.SMALL ? 'BIG' : 'SMALL',
      weight: 2.5,
      tag: 'revmap',
    };
  })());

  // 45. Momentum Map Lookup
  out.push((() => {
    if (S.length < 10) return null;
    const b1 = bigCount(S.slice(0, 3));
    const b2 = bigCount(S.slice(3, 6));
    const m = M.momentum[`m${b1 - b2}`];
    if (!m || m.BIG + m.SMALL < 3 || m.BIG === m.SMALL) return null;
    return {
      size: m.BIG > m.SMALL ? 'BIG' : 'SMALL',
      weight: 2.2,
      tag: 'momMap',
    };
  })());

  return out.filter((x): x is RawDetectorResult => Boolean(x && x.weight > 0));
}

function getClarity(S: PatternV9Side[]): number {
  const s20 = S.slice(0, 20);
  if (s20.length < 8) return 0.5;
  let f = 0;
  for (let i = 1; i < s20.length; i++) if (s20[i] !== s20[i - 1]) f++;
  return 1 - f / (s20.length - 1);
}

function pickDigitsWithMarkovAndAntiRepeat(
  size: PatternV9Side,
  N: number[],
  M: PatternMatrices,
  periodId: string,
  recentPredictedDigits: number[],
): { primary: number; secondary: number; digitScores: number[]; markovTopDigits: number[] } {
  const candidates = size === 'BIG' ? [5, 6, 7, 8, 9] : [0, 1, 2, 3, 4];
  const recentSoft = recentPredictedDigits.slice(-CFG.ANTI_WINDOW_SOFT);
  const recentStrong = recentPredictedDigits.slice(-CFG.ANTI_WINDOW_STRONG);

  // Fixed Markov 1..7 number votes
  const markovVotes = new Array<number>(10).fill(0);
  for (const order of CFG.MARKOV_ORDERS) {
    if (N.length < order + 1) continue;
    const state = N.slice(0, order).join('-');
    const m = M.markovNum[order]?.[state];
    if (!m) continue;
    for (let n = 0; n < 10; n++) {
      markovVotes[n] += m.nums[n] * order;
    }
  }

  // Number N-gram votes (2..6)
  for (const order of CFG.NGRAM_NUM) {
    if (N.length < order + 1) continue;
    const key = N.slice(0, order).join('-');
    const m = M.ngramNum[order]?.[key];
    if (!m) continue;
    for (let n = 0; n < 10; n++) {
      markovVotes[n] += m.nums[n] * (order * 0.6);
    }
  }

  const periodHashBase = periodId ? fnv1a32(periodId) : 0;

  const rawScores = new Array<number>(10).fill(0);
  for (let num = 0; num < 10; num++) {
    let score = 0;

    // 1. Strong anti-repeat (last 3 predicted digits)
    const strongIdx = recentStrong.lastIndexOf(num);
    if (strongIdx >= 0) {
      const posAgo = recentStrong.length - strongIdx;
      score -= (4 - posAgo) * 6.0;
    }

    // 2. Soft anti-repeat (last 6 predicted digits)
    const softIdx = recentSoft.lastIndexOf(num);
    if (softIdx >= 0 && strongIdx < 0) {
      const posAgo = recentSoft.length - softIdx;
      score -= (7 - posAgo) * 1.8;
    }

    // 3. Historical gap curve
    const g = M.gapMap[num];
    if (g) {
      const sinceLast = g.last < 0 ? N.length : g.last;
      if (sinceLast < 3) score -= (3 - sinceLast) * 2.5;
      else if (sinceLast >= 4 && sinceLast <= 10) score += 2.0;
      else if (sinceLast > 10) score += 4.0;
    } else {
      score += 3.0;
    }

    // 4. Frequency balance (last 15)
    let freq = 0;
    const limit = Math.min(15, N.length);
    for (let i = 0; i < limit; i++) if (N[i] === num) freq++;
    score += 1.5 - freq * 0.5;

    // 5. Multi-order Markov number votes
    score += markovVotes[num] * 0.9;

    // 6. Pair transition (N[0] -> num)
    if (N.length > 0) {
      const pairKey = `${N[0]}_${num}`;
      score += (M.pairFreq[pairKey] || 0) * 1.2;
    }

    // 7. Deterministic period-seeded tiebreak (mirror-preserving when periodId === '')
    if (periodId) {
      const j = (fnv1a32(`${periodHashBase}:${num}`) % 100) / 100;
      score += j * 0.55;
    } else {
      // Pure mirror symmetry distance from center 4.5
      score += (4.5 - Math.abs(num - 4.5)) * 0.01;
    }

    rawScores[num] = score;
  }

  const minS = Math.min(...rawScores);
  const maxS = Math.max(...rawScores);
  const span = Math.max(1e-6, maxS - minS);
  const digitScores = rawScores.map((s) => Number(((s - minS) / span).toFixed(4)));

  const rankedPool = candidates
    .map((num) => ({ num, score: rawScores[num] }))
    .sort((a, b) => b.score - a.score || (size === 'BIG' ? b.num - a.num : a.num - b.num));

  const lastPred = recentSoft.length > 0 ? recentSoft[recentSoft.length - 1] : -1;
  let best = rankedPool[0].num;
  if (best === lastPred && rankedPool[1]) best = rankedPool[1].num;
  if (recentStrong.slice(-2).includes(best) && rankedPool[2]) best = rankedPool[2].num;

  const secondary = rankedPool.find((x) => x.num !== best)?.num ?? rankedPool[1]?.num ?? best;

  const markovTopDigits = candidates
    .slice()
    .sort((a, b) => markovVotes[b] - markovVotes[a] || rawScores[b] - rawScores[a])
    .slice(0, 2);

  return { primary: best, secondary, digitScores, markovTopDigits };
}

/**
 * Pure deterministic, strictly causal Pattern Engine v9.0 evaluation.
 * Accepts chronological digits [oldest..newest] and adapts using learned `detectorPerf`.
 */
export function evaluatePatternEngineV9(
  chronologicalDigits: number[],
  options?: PatternV9Options,
): PatternV9Result {
  const cleanChrono = chronologicalDigits.filter((d) => Number.isInteger(d) && d >= 0 && d <= 9);
  const totalDetectors = 45;

  if (cleanChrono.length < CFG.MIN_HISTORY) {
    return {
      available: false,
      size: 'BIG',
      probBig: 0.5,
      confidence: 50,
      margin: 0,
      clarity: 0.5,
      activeDetectors: 0,
      totalDetectors,
      bigDetectors: 0,
      smallDetectors: 0,
      bigWeight: 0,
      smallWeight: 0,
      suggestedDigit: 7,
      suggestedDigit2: 8,
      digitScores: new Array<number>(10).fill(0.5),
      markovTopDigits: [7, 8],
      topDetectorTags: [],
      dominantTrendLabel: 'WARMUP',
      detectorVotes: [],
      skipHint: false,
      skipHintReason: null,
    };
  }

  // Convert oldest-first chronological history to newest-first up to MAX_SCAN
  const sliced = cleanChrono.slice(-CFG.MAX_SCAN);
  const N = sliced.slice().reverse();
  const S: PatternV9Side[] = N.map((d) => (d >= 5 ? 'BIG' : 'SMALL'));

  const M = buildMatrices(S, N);
  const detPerf = options?.detectorPerf ?? {};
  const rawDets = runAll45Detectors(S, N, M, options?.recentOutcomes ?? []);

  let bV = 0;
  let sV = 0;
  let totalW = 0;
  let bC = 0;
  let sC = 0;
  const detectorVotes: PatternV9DetectorVote[] = [];

  for (const d of rawDets) {
    const perf = detPerf[d.tag];
    let mult = 1.0;
    if (perf && perf.hit + perf.miss >= 4) {
      const acc = perf.hit / (perf.hit + perf.miss);
      mult = clamp(0.5 + acc, 0.4, 1.8);
    }
    const w = d.weight * mult;
    totalW += w;
    if (d.size === 'BIG') {
      bV += w;
      bC++;
    } else {
      sV += w;
      sC++;
    }
    detectorVotes.push({
      tag: d.tag,
      size: d.size,
      rawWeight: Number(d.weight.toFixed(3)),
      effectiveWeight: Number(w.toFixed(3)),
      multiplier: Number(mult.toFixed(3)),
    });
  }

  const active = detectorVotes.length;
  const margin = totalW > 0 ? Math.abs(bV - sV) / totalW : 0;
  const probBig = totalW > 0 ? clamp(bV / totalW, 0.08, 0.92) : 0.5;
  const size: PatternV9Side = bV >= sV ? 'BIG' : 'SMALL';
  const winners = Math.max(bC, sC);
  const agreement = active > 0 ? winners / active : 0.5;
  const confidence = clamp(Math.round(50 + margin * 25 + (agreement - 0.5) * 18), 50, 88);
  const clarity = getClarity(S);

  const rankedVotes = detectorVotes
    .filter((v) => v.size === size)
    .sort((a, b) => b.effectiveWeight - a.effectiveWeight);
  const topDetectorTags = rankedVotes.slice(0, 4).map((v) => v.tag);

  const dominantTrendLabel =
    topDetectorTags.includes('gal21')
      ? 'GALLOP 2-1'
      : topDetectorTags.includes('zig')
        ? '2x2 TWIN'
        : topDetectorTags.some((t) => t.startsWith('wave'))
          ? 'WAVE CYCLE'
          : topDetectorTags.includes('alt')
            ? 'ALTERNATION'
            : topDetectorTags.includes('drgR') || topDetectorTags.includes('emaX')
              ? 'TREND LOCK'
              : topDetectorTags.includes('mkov') || topDetectorTags.includes('dm3')
                ? 'MARKOV MATRIX'
                : 'PATTERN V9';

  const digitPick = pickDigitsWithMarkovAndAntiRepeat(
    size,
    N,
    M,
    options?.periodId ?? '',
    options?.recentPredictedDigits ?? [],
  );

  // Only hint skip when true dead-heat + severe chop, keeping unnecessary skips zero
  const skipHint = active < 3 || (margin < 0.012 && clarity < 0.08);
  const skipHintReason = active < 3 ? 'NO_SIGNAL' : skipHint ? 'DEAD_HEAT_CHOP' : null;

  return {
    available: true,
    size,
    probBig: Number(probBig.toFixed(4)),
    confidence,
    margin: Number(margin.toFixed(4)),
    clarity: Number(clarity.toFixed(4)),
    activeDetectors: active,
    totalDetectors,
    bigDetectors: bC,
    smallDetectors: sC,
    bigWeight: Number(bV.toFixed(2)),
    smallWeight: Number(sV.toFixed(2)),
    suggestedDigit: digitPick.primary,
    suggestedDigit2: digitPick.secondary,
    digitScores: digitPick.digitScores,
    markovTopDigits: digitPick.markovTopDigits,
    topDetectorTags,
    dominantTrendLabel,
    detectorVotes,
    skipHint,
    skipHintReason,
  };
}
