/**
 * AERIX AI · Decorrelated Consensus & Uncertainty Calibration Engine
 *
 * Aggregates independent evidence across all analytical tiers without allowing
 * thousands of correlated sibling parameter configs to inflate vote confidence.
 *
 * Computes:
 *  - Intra-family redundancy correlation & Kish Effective Independent Size (N_eff)
 *  - Disagreement & Shannon uncertainty
 *  - Out-of-sample Brier / Calibration quality tier
 *  - Explicit `insufficientEvidence` flag (never uses fake high-confidence inflation)
 */

export interface EvidenceGroupInput {
  groupId: string;
  tier: 'TRAINED_AI' | 'STATISTICAL' | 'MATRIX_SOLVER' | 'PARAMETERIZED' | 'PATTERN_KNOWLEDGE';
  rawCount: number;
  bigVotes: number;
  smallVotes: number;
  neutralVotes: number;
  meanProbBig: number; // 0..1
  historicalAccuracy: number; // 0..1
  assumedIntraCorrelation: number; // 0..0.99 (how correlated sibling configs are within group)
}

export interface DecorrelatedGroupMetric {
  groupId: string;
  tier: EvidenceGroupInput['tier'];
  rawCount: number;
  effectiveIndependentUnits: number; // Kish N_eff
  probBig: number;
  weightContribution: number;
  agreement: number; // 0..1
  status: 'ELIGIBLE' | 'DOWNWEIGHTED' | 'REDUNDANT_DISCOUNTED';
}

export interface ConsensusCalibrationReport {
  calibratedProbBig: number; // [0.10..0.90]
  calibratedProbSmall: number; // 1 - calibratedProbBig
  calibratedEdgePct: number; // 0..100 honest distance from 50/50
  calibratedConfidencePct: number; // honest uncertainty-adjusted score (50..88)
  totalRawEvaluations: number;
  effectiveIndependentModels: number; // N_eff after deduplicating correlated siblings
  redundancyDiscountRatio: number; // N_eff / totalRawEvaluations
  crossTierDisagreement: number; // 0..1
  brierCalibrationScore: number; // running out-of-sample Brier (0.25 = coin flip)
  insufficientEvidence: boolean;
  insufficientReason: string;
  groupBreakdown: DecorrelatedGroupMetric[];
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function logit(p: number): number {
  const c = clamp(p, 0.05, 0.95);
  return Math.log(c / (1 - c));
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-clamp(z, -12, 12)));
}

/**
 * Kish Effective Sample Size under intra-cluster correlation rho:
 *   N_eff = N / (1 + (N - 1) * rho)
 * Ensures 10,000 correlated Markov/Bayes threshold variants contribute proportional
 * effective weight rather than falsely overwhelming genuinely distinct model families.
 */
export function computeEffectiveSampleSize(rawCount: number, intraCorrelation: number): number {
  if (rawCount <= 0) return 0;
  if (rawCount === 1) return 1;
  const rho = clamp(intraCorrelation, 0, 0.995);
  return rawCount / (1 + (rawCount - 1) * rho);
}

export function evaluateDecorrelatedConsensus(params: {
  groups: EvidenceGroupInput[];
  sampleSize: number;
  runningBrierScore: number;
  volatilityIndex: number;
}): ConsensusCalibrationReport {
  const { groups, sampleSize, runningBrierScore, volatilityIndex } = params;

  const groupBreakdown: DecorrelatedGroupMetric[] = [];
  let totalRawEvaluations = 0;
  let totalEffectiveUnits = 0;

  let weightedLogit = 0;
  let totalWeight = 0;
  const groupProbs: number[] = [];

  for (const g of groups) {
    if (g.rawCount <= 0) continue;
    totalRawEvaluations += g.rawCount;

    // Empirical polarization inside this group increases redundancy estimate
    const decided = Math.max(1, g.bigVotes + g.smallVotes);
    const majorityFrac = Math.max(g.bigVotes, g.smallVotes) / decided;
    const effectiveRho = clamp(
      g.assumedIntraCorrelation + (majorityFrac > 0.95 ? 0.03 : 0),
      0,
      0.996,
    );
    const nEff = computeEffectiveSampleSize(g.rawCount, effectiveRho);
    totalEffectiveUnits += nEff;

    // Historical performance shrinkage toward 0.50 when model accuracy <= 0.46
    const perfFactor =
      g.historicalAccuracy >= 0.48
        ? clamp(0.65 + (g.historicalAccuracy - 0.48) * 3.0, 0.5, 1.6)
        : clamp(0.35 * (g.historicalAccuracy / 0.48), 0.1, 0.5);

    const status: DecorrelatedGroupMetric['status'] =
      perfFactor < 0.45
        ? 'DOWNWEIGHTED'
        : nEff < g.rawCount * 0.15
          ? 'REDUNDANT_DISCOUNTED'
          : 'ELIGIBLE';

    const w = Math.sqrt(Math.max(0.25, nEff)) * perfFactor;
    const p = clamp(g.meanProbBig, 0.08, 0.92);
    groupProbs.push(p);

    weightedLogit += logit(p) * w;
    totalWeight += w;

    groupBreakdown.push({
      groupId: g.groupId,
      tier: g.tier,
      rawCount: g.rawCount,
      effectiveIndependentUnits: Number(nEff.toFixed(2)),
      probBig: Number(p.toFixed(4)),
      weightContribution: Number(w.toFixed(3)),
      agreement: Number(majorityFrac.toFixed(4)),
      status,
    });
  }

  // Pairwise cross-tier variance / disagreement index
  let meanP = 0.5;
  if (groupProbs.length > 0) {
    meanP = groupProbs.reduce((a, b) => a + b, 0) / groupProbs.length;
  }
  let variance = 0;
  for (const p of groupProbs) variance += (p - meanP) * (p - meanP);
  const stdDev = groupProbs.length > 1 ? Math.sqrt(variance / groupProbs.length) : 0;
  const crossTierDisagreement = clamp(stdDev / 0.25, 0, 1);

  // Shrink posterior toward 0.50 under low sample size, high cross-tier disagreement, or high volatility
  const sampleShrinkage = clamp(sampleSize / 24, 0.25, 1.0);
  const disagreementDampening = 1 - crossTierDisagreement * 0.45;
  const volDampening = clamp(1 - Math.max(0, volatilityIndex - 55) * 0.008, 0.55, 1.0);
  const rawPostLogit = totalWeight > 0 ? weightedLogit / totalWeight : 0;
  const dampedLogit = rawPostLogit * sampleShrinkage * disagreementDampening * volDampening;

  const calibratedProbBig = clamp(sigmoid(dampedLogit), 0.14, 0.86);
  const calibratedProbSmall = 1 - calibratedProbBig;
  const calibratedEdgePct = Math.round(Math.abs(calibratedProbBig - 0.5) * 200);

  // Honest calibrated confidence (50..88 scale, bounded by sample evidence & Brier calibration)
  const brierQuality = clamp(1 - Math.max(0, runningBrierScore - 0.2) * 3.0, 0.4, 1.0);
  const calibratedConfidencePct = Math.round(
    clamp(50 + calibratedEdgePct * 0.45 * brierQuality, 50, 88),
  );

  const insufficientReasons: string[] = [];
  if (sampleSize < 12) insufficientReasons.push(`Low history sample (${sampleSize} < 12)`);
  if (totalEffectiveUnits < 6) {
    insufficientReasons.push(`Low independent evidence N_eff (${totalEffectiveUnits.toFixed(1)} < 6)`);
  }
  if (crossTierDisagreement > 0.72 && calibratedEdgePct < 8) {
    insufficientReasons.push(`High cross-tier disagreement (${Math.round(crossTierDisagreement * 100)}%)`);
  }

  return {
    calibratedProbBig: Number(calibratedProbBig.toFixed(4)),
    calibratedProbSmall: Number(calibratedProbSmall.toFixed(4)),
    calibratedEdgePct,
    calibratedConfidencePct,
    totalRawEvaluations,
    effectiveIndependentModels: Number(totalEffectiveUnits.toFixed(2)),
    redundancyDiscountRatio:
      totalRawEvaluations > 0
        ? Number((totalEffectiveUnits / totalRawEvaluations).toFixed(4))
        : 0,
    crossTierDisagreement: Number(crossTierDisagreement.toFixed(4)),
    brierCalibrationScore: Number(clamp(runningBrierScore, 0.01, 0.99).toFixed(4)),
    insufficientEvidence: insufficientReasons.length > 0,
    insufficientReason: insufficientReasons.join(' · ') || 'Sufficient multi-tier independent evidence',
    groupBreakdown,
  };
}
