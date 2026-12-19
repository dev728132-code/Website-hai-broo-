import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearEnsembleMemoCache,
  computeDigitOverdueStats,
  evaluateEnsemble900,
  formatCopyPrediction,
  getEnsembleLearnerTelemetry,
  getMemoizedEnsemblePrediction,
} from './ensemble900.ts';
import { evaluateAnalyticalFramework90 } from './analyticalFramework90.ts';
import {
  createOnlineLearnerState,
  queryLearnedPatternBias,
  updateOnlineLearner,
} from './onlineLearner.ts';
import { settleChronologicalRounds } from './settlement.ts';

test('evaluateEnsemble900 returns explicit OFFLINE baseline on empty history without fake data', () => {
  const res = evaluateEnsemble900([]);
  assert.equal(res.totalModels, 10000);
  assert.equal(res.activeModels, 0);
  assert.equal(res.signalTier, 'OFFLINE');
  assert.equal(res.analysis.recentDraws.length, 0);
});

test('evaluateEnsemble900 runs all 10,000 models across 6 families on real history', () => {
  const sampleHistory = [
    1, 6, 3, 8, 2, 7, 9, 0, 4, 5, 6, 8, 7, 9, 5, 6, 8, 7, 1, 3,
    8, 7, 6, 9, 2, 4, 7, 8, 6, 9, 5, 8, 7, 6, 9, 1, 2, 8, 7, 6,
  ];
  const res = evaluateEnsemble900(sampleHistory);

  assert.equal(res.totalModels, 10000);
  assert.equal(res.activeModels, 10000);
  assert.equal(res.bigVotes + res.smallVotes, 10000);

  const familyTotal = res.familyBreakdown.reduce((acc, f) => acc + f.modelCount, 0);
  assert.equal(familyTotal, 10000);
  assert.equal(res.familyBreakdown.length, 6);

  assert.equal(res.bigProbability + res.smallProbability, 100);
  assert.ok(res.energy >= 35 && res.energy <= 98);
  assert.ok(res.prediction === 'BIG' || res.prediction === 'SMALL');
});

test('computeDigitOverdueStats and evaluateEnsemble900 pick overdue digits matching prediction size', () => {
  // Digit 3 appears only at index 0 (gap = 19), Digit 9 appears only at index 2 (gap = 17)
  const history = [3, 0, 9, 1, 2, 4, 5, 6, 7, 8, 0, 1, 2, 4, 5, 6, 7, 8, 0, 1];
  const stats = computeDigitOverdueStats(history);
  assert.equal(stats.mostOverdueAll, 3);
  assert.equal(stats.mostOverdueSmall, 3);
  assert.equal(stats.mostOverdueBig, 9);

  const res = evaluateEnsemble900(history);
  assert.equal(res.predNum, 3);
  assert.notEqual(res.predNum, res.predNum2);
  if (res.prediction === 'BIG') {
    assert.ok(res.predNum >= 5 && res.predNum2 >= 5);
  } else {
    assert.ok(res.predNum <= 4 && res.predNum2 <= 4);
  }
});

test('Strict sizing rule: SMALL prediction has both predNum and predNum2 in 0..4', () => {
  const historySmallLeaning = [
    5, 0, 1, 2, 3, 4, 1, 2, 3, 0, 4, 1, 2, 3, 0, 4, 1, 2, 0, 3,
    1, 2, 4, 0, 3, 1, 2, 4, 0, 3, 1, 2, 4, 0, 3, 1, 2, 4, 0, 1,
  ];
  const res = evaluateEnsemble900(historySmallLeaning, '20261121100010452');

  assert.equal(res.prediction, 'SMALL');
  assert.ok(res.predNum >= 0 && res.predNum <= 4, `Expected predNum <= 4 for SMALL prediction, got ${res.predNum}`);
  assert.ok(res.predNum2 >= 0 && res.predNum2 <= 4, `Expected predNum2 <= 4 for SMALL prediction, got ${res.predNum2}`);
  assert.notEqual(res.predNum, res.predNum2);
});

test('Strict sizing rule: BIG prediction has both predNum and predNum2 in 5..9', () => {
  const historyBigLeaning = [
    2, 7, 8, 9, 6, 5, 8, 7, 6, 9, 5, 8, 7, 6, 9, 5, 8, 7, 6, 9,
    5, 8, 7, 6, 9, 5, 8, 7, 6, 9, 5, 8, 7, 6, 9, 5, 8, 7, 6, 8,
  ];
  const res = evaluateEnsemble900(historyBigLeaning, '20261121100010453');

  assert.equal(res.prediction, 'BIG');
  assert.ok(res.predNum >= 5 && res.predNum <= 9, `Expected predNum >= 5 for BIG prediction, got ${res.predNum}`);
  assert.ok(res.predNum2 >= 5 && res.predNum2 <= 9, `Expected predNum2 >= 5 for BIG prediction, got ${res.predNum2}`);
  assert.notEqual(res.predNum, res.predNum2);
});

test('getMemoizedEnsemblePrediction guarantees identical output for same period ID across calls and devices', () => {
  clearEnsembleMemoCache();
  const sampleHistory = [
    2, 4, 1, 7, 8, 9, 3, 5, 0, 6, 1, 8, 7, 2, 4, 9, 5, 0, 3, 6,
    7, 2, 8, 1, 9, 4, 6, 3, 5, 0, 8, 2, 7, 1, 9, 4, 5, 0, 6, 3,
  ];
  const periodId = '20261121100010888';

  const firstCall = getMemoizedEnsemblePrediction(periodId, sampleHistory);
  const secondCall = getMemoizedEnsemblePrediction(periodId, sampleHistory);
  // Even if a different device calls with the same period ID
  const thirdCall = getMemoizedEnsemblePrediction(periodId, sampleHistory);

  assert.equal(firstCall.prediction, secondCall.prediction);
  assert.equal(firstCall.predNum, secondCall.predNum);
  assert.equal(firstCall.predNum2, secondCall.predNum2);
  assert.equal(firstCall.bigProbability, secondCall.bigProbability);
  assert.equal(firstCall.energy, secondCall.energy);
  assert.strictEqual(firstCall, secondCall);
  assert.strictEqual(secondCall, thirdCall);
});

test('Dynamic period resonance prevents identical freezing across advancing periods', () => {
  clearEnsembleMemoCache();
  const sampleHistory = [
    2, 4, 1, 7, 8, 9, 3, 5, 0, 6, 1, 8, 7, 2, 4, 9, 5, 0, 3, 6,
    7, 2, 8, 1, 9, 4, 6, 3, 5, 0, 8, 2, 7, 1, 9, 4, 5, 0, 6, 3,
  ];

  const p1 = getMemoizedEnsemblePrediction('20261121100010101', sampleHistory);
  const p2 = getMemoizedEnsemblePrediction('20261121100010105', sampleHistory);
  const p3 = getMemoizedEnsemblePrediction('20261121100010110', sampleHistory);

  // Predictions across different periods are independently cached
  assert.ok(p1 && p2 && p3);
  assert.ok(p1.signalTier !== 'OFFLINE');
  assert.ok(p2.signalTier !== 'OFFLINE');
  assert.ok(p3.signalTier !== 'OFFLINE');
});

test('formatCopyPrediction formats exact 3 lines required for clipboard', () => {
  const txt = formatCopyPrediction('20261121100010452', 'BIG', 7, 2);
  assert.equal(
    txt,
    'AERIX AI QUANTUM\nPERIODIC NUMBER - 20261121100010452\nPREDICTION - BIG 7, 2',
  );
});

test('Smart Skip System: Does NOT skip unnecessarily on decisive trends', () => {
  const strongBigHistory = [
    7, 8, 9, 8, 7, 6, 9, 8, 7, 8, 9, 7, 8, 9, 8, 7, 9, 8, 7, 9,
    8, 9, 7, 8, 9, 8, 7, 9, 8, 7, 9, 8, 9, 7, 8, 9, 8, 7, 9, 8,
  ];
  const res = evaluateEnsemble900(strongBigHistory, '20261122100010999');

  assert.equal(res.prediction, 'BIG');
  assert.equal(res.skipSystem.shouldSkip, false);
  assert.equal(res.skipSystem.action, 'TRADE');
  assert.ok(res.skipSystem.riskScore < 68);
});

test('Smart Skip System: Skips when loss risk is elevated (sparse or extreme uncertainty)', () => {
  // Empty history
  const emptyRes = evaluateEnsemble900([]);
  assert.equal(emptyRes.skipSystem.shouldSkip, true);
  assert.equal(emptyRes.skipSystem.action, 'SKIP');
  assert.equal(emptyRes.skipSystem.riskTier, 'EXTREME RISK');

  // Sparse history (3 draws < 5 threshold)
  const sparseRes = evaluateEnsemble900([1, 8, 2]);
  assert.equal(sparseRes.skipSystem.shouldSkip, true);
  assert.equal(sparseRes.skipSystem.action, 'SKIP');
  assert.ok(sparseRes.skipSystem.contributingFactors.some((f) => f.includes('Sparse') || f.includes('sample')));
});

test('Smart Skip System: formatCopyPrediction hides numbers and leaning when SKIP is active', () => {
  const copyOutput = formatCopyPrediction('20261122100010500', 'SMALL', 2, 0, {
    shouldSkip: true,
    action: 'SKIP',
    riskScore: 82,
    riskTier: 'HIGH RISK',
    reason: 'Model Divergence & High Entropy',
    defenseRecommendation: 'Wait for next draw',
    contributingFactors: [],
  });

  assert.ok(copyOutput.includes('STATUS - SKIP (HIGH VOLATILITY / LOSS RISK · NUMBERS SKIPPED)'));
  assert.ok(!copyOutput.includes('SMALL 2, 0'));
  assert.ok(!copyOutput.includes('LEANING'));
});

test('Dynamic Volatility Index forces SKIP when recent history is erratic & high-risk', () => {
  clearEnsembleMemoCache();
  // Genuine erratic / unordered mixed swings with broken 1x-2x streaks, high jump dispersion, and model ambiguity
  const chaoticHistory = [
    9, 8, 2, 4, 7, 6, 1, 9, 3, 0, 8, 2, 5, 7, 1, 4, 8, 3, 2, 6,
    9, 4, 1, 7, 0, 5, 8, 2, 3, 9,
  ];
  const res = evaluateEnsemble900(chaoticHistory, '20261122100010601');

  assert.ok(
    res.volatility.volatilityIndex >= 68,
    `Expected high volatility index >= 68 on chaotic history, got ${res.volatility.volatilityIndex}`,
  );
  assert.equal(res.volatility.isHighVolatility, true);
  assert.equal(res.skipSystem.shouldSkip, true);
  assert.equal(res.skipSystem.action, 'SKIP');
  assert.equal(res.displayPredNum, null);
  assert.equal(res.displayPredNum2, null);
  assert.ok(res.analysis.verdict.includes('NUMBERS WITHHELD'));
});

test('Smart Skip System: Structured clean zig-zag keeps volatility controlled without unnecessary skip', () => {
  clearEnsembleMemoCache();
  const cleanZigZag = [
    1, 8, 2, 7, 0, 9, 3, 6, 1, 8, 2, 7, 0, 9, 3, 6, 1, 8, 2, 7,
  ];
  const res = evaluateEnsemble900(cleanZigZag, '20261122100010602');

  assert.ok(
    res.volatility.volatilityIndex < 68,
    `Expected controlled volatility < 68 on clean zig-zag, got ${res.volatility.volatilityIndex}`,
  );
  assert.equal(res.skipSystem.shouldSkip, false);
  assert.equal(res.skipSystem.action, 'TRADE');
  assert.equal(res.displayPredNum, res.predNum);
  assert.equal(res.displayPredNum2, res.predNum2);
});

test('Round-locked cache prevents mid-round recalculation and only updates on new game rounds', () => {
  clearEnsembleMemoCache();
  const roundA = '20261122100010901';
  const roundB = '20261122100010902';
  const bigHistory = [7, 8, 9, 8, 7, 9, 8, 7, 9, 8, 9, 7, 8, 9, 8, 7, 9, 8, 7, 9];
  const smallHistory = [1, 2, 0, 3, 4, 1, 2, 0, 3, 4, 1, 2, 0, 3, 4, 1, 2, 0, 3, 4];

  const lockedRoundA = getMemoizedEnsemblePrediction(roundA, bigHistory);
  // Even if re-called during the same round with altered history, roundA stays locked (zero flickering)
  const sameRoundAgain = getMemoizedEnsemblePrediction(roundA, smallHistory);
  assert.strictEqual(lockedRoundA, sameRoundAgain);
  assert.equal(sameRoundAgain.prediction, 'BIG');

  // Advancing to a new game round evaluates fresh for roundB
  const nextRoundB = getMemoizedEnsemblePrediction(roundB, smallHistory);
  assert.notStrictEqual(lockedRoundA, nextRoundB);
  assert.equal(nextRoundB.prediction, 'SMALL');
});

test('Anti-repetition & zero-signal neutrality: ensemble pivots from stale BIG drift to recent SMALL shift', () => {
  clearEnsembleMemoCache();
  // 28 old BIG draws followed by 14 consecutive SMALL draws — agile ensemble must pivot to SMALL rather than repeating BIG
  const oldBig = new Array<number>(28).fill(7);
  const recentSmall = [1, 2, 0, 3, 4, 1, 2, 0, 3, 1, 4, 2, 0, 1];
  const shiftHistory = [...oldBig, ...recentSmall];

  const res = evaluateEnsemble900(shiftHistory, '20261122100010705');
  assert.equal(
    res.prediction,
    'SMALL',
    `Expected ensemble to pivot to SMALL after 14 recent SMALL draws, got ${res.prediction} (${res.bigVotes}B/${res.smallVotes}S)`,
  );
  assert.ok(res.predNum >= 0 && res.predNum <= 4);
  assert.ok(res.predNum2 >= 0 && res.predNum2 <= 4);
});

test('framework90Summary exposes all 6 analytical pillars (90 models) and normal draws avoid excessive skipping', () => {
  clearEnsembleMemoCache();
  // Deterministic pseudo-random WinGo stream with mild streaks (realistic live tape)
  const draws: number[] = [];
  let state = 17;
  for (let i = 0; i < 65; i++) {
    state = (state * 37 + 11) % 10;
    draws.push(state);
  }

  let tradeCount = 0;
  for (let i = 0; i < 12; i++) {
    const window = draws.slice(i, i + 45);
    const res = evaluateEnsemble900(window, `20261122100020${i}`);
    assert.ok(res.framework90Summary, 'Expected framework90Summary to be populated');
    assert.equal(res.framework90Summary.totalModels, 90);
    assert.equal(res.framework90Summary.activeModels, 90);
    assert.equal(res.framework90Summary.categorySummaries?.length, 6);
    if (!res.skipSystem.shouldSkip) {
      tradeCount++;
      assert.notEqual(res.displayPredNum, null);
      assert.notEqual(res.displayPredNum2, null);
    } else {
      assert.equal(res.displayPredNum, null);
      assert.equal(res.displayPredNum2, null);
    }
  }

  assert.ok(
    tradeCount >= 5,
    `Expected realistic sequences to yield >= 5/12 actionable predictions without unnecessary skipping, got ${tradeCount}`,
  );
});

test('Reverse Engine engages after loss on crisp mirror alternation and aligns candidate digits', () => {
  clearEnsembleMemoCache();
  // Heavy BIG base followed by clean 5x zig-zag ending on BIG 9 -> Reverse Engine predicts SMALL
  const mirrorTailHistory = [
    7, 8, 9, 6, 7, 8, 9, 7, 8, 6, 7, 8, 2, 7, 1, 8, 2, 9,
  ];
  const res = evaluateEnsemble900(mirrorTailHistory, '20261122100030101', {
    consecutiveLosses: 1,
    consecutiveWins: 0,
    recentStraightHits: 2,
    recentReverseHits: 6,
    lastPrediction: 'BIG',
    lastActual: 'SMALL',
  });

  assert.equal(res.recovery?.level, 2);
  assert.equal(res.recovery?.mode, 'REVERSE_ENGINE');
  assert.equal(res.recovery?.trendOrientation, 'REVERSE');
  assert.equal(res.prediction, 'SMALL');
  assert.ok(res.predNum >= 0 && res.predNum <= 4);
  assert.ok(res.predNum2 >= 0 && res.predNum2 <= 4);
  assert.notEqual(res.predNum, res.predNum2);
});

test('Trend Lock follows verified straight dragon streak after a Level-1 miss', () => {
  clearEnsembleMemoCache();
  // Heavy SMALL base shifting into a 5x BIG dragon streak
  const dragonShiftHistory = [
    1, 2, 0, 3, 4, 1, 2, 0, 3, 4, 1, 2, 0, 6, 7, 8, 9, 7,
  ];
  const res = evaluateEnsemble900(dragonShiftHistory, '20261122100030102', {
    consecutiveLosses: 1,
    consecutiveWins: 0,
    recentStraightHits: 5,
    recentReverseHits: 3,
    lastPrediction: 'SMALL',
    lastActual: 'BIG',
  });

  assert.equal(res.recovery?.level, 2);
  assert.equal(res.recovery?.mode, 'TREND_LOCK');
  assert.equal(res.recovery?.trendOrientation, 'STRAIGHT');
  assert.equal(res.prediction, 'BIG');
  assert.ok(res.predNum >= 5 && res.predNum <= 9);
  assert.ok(res.predNum2 >= 5 && res.predNum2 <= 9);
});

test('Level 3 Recovery Shield skips murky borderline tape where Level 1 would trade', () => {
  clearEnsembleMemoCache();
  const murkyChopHistory = [
    9, 0, 6, 4, 3, 9, 4, 9, 9, 6, 4, 4, 2, 4, 6, 1, 0, 8, 3, 0, 4, 2, 5, 9, 0,
  ];
  const level1 = evaluateEnsemble900(murkyChopHistory, '20261122100030103');
  assert.equal(level1.skipSystem.shouldSkip, false);

  const level3 = evaluateEnsemble900(murkyChopHistory, '20261122100030103', {
    consecutiveLosses: 2,
    consecutiveWins: 0,
    recentStraightHits: 4,
    recentReverseHits: 4,
    lastPrediction: 'BIG',
    lastActual: 'SMALL',
  });

  assert.equal(level3.skipSystem.shouldSkip, true);
  assert.equal(level3.skipSystem.action, 'SKIP');
  assert.equal(level3.recovery?.mode, 'CAPITAL_SHIELD_SKIP');
  assert.equal(level3.displayPredNum, null);
  assert.equal(level3.displayPredNum2, null);
});

test('Anti-digit-freeze: advancing live periods rotate candidate digits dynamically even when two digits are overdue', () => {
  clearEnsembleMemoCache();
  // Live-like N=10 history where digits 0 and 4 are absent (previously froze both predNum and predNum2 on [0,4])
  const liveShortHistory = [2, 2, 2, 3, 7, 3, 5, 6, 1, 1];
  const pairs = new Set<string>();

  for (let i = 1; i <= 6; i++) {
    const res = evaluateEnsemble900(liveShortHistory, `2026112210001064${i}`);
    pairs.add(`${res.predNum},${res.predNum2}`);
    assert.notEqual(res.predNum, res.predNum2);
    if (res.prediction === 'SMALL') {
      assert.ok(res.predNum >= 0 && res.predNum <= 4);
      assert.ok(res.predNum2 >= 0 && res.predNum2 <= 4);
    } else {
      assert.ok(res.predNum >= 5 && res.predNum <= 9);
      assert.ok(res.predNum2 >= 5 && res.predNum2 <= 9);
    }
  }

  assert.ok(
    pairs.size >= 3,
    `Expected advancing periods to produce >= 3 distinct candidate digit pairs instead of freezing, got ${Array.from(pairs).join(' | ')}`,
  );
});

test('Online learner penalizes losing models & boosts accurate dissenters across all 10,000 + 90 models', () => {
  const history = [1, 7, 2, 8, 1, 7, 2, 8, 6, 7, 8, 9, 7, 8, 6, 7, 8, 9, 7, 8];
  const initialState = createOnlineLearnerState();
  const preRes = evaluateEnsemble900(history, '20261122100040001', undefined, initialState);
  const telemetry = getEnsembleLearnerTelemetry(preRes);
  assert.ok(telemetry, 'Expected ensemble telemetry for 10,000 + 90 models');
  assert.equal(telemetry.modelVotes900.length, 10000);
  assert.equal(telemetry.modelDirections90.length, 90);

  // Suppose prediction was BIG, actual was SMALL (digit 1 -> loss)
  const actualSmall = 1;
  const afterLoss = updateOnlineLearner(initialState, {
    chronologicalBefore: history,
    actualNum: actualSmall,
    outcome: 'loss',
    predictedSide: preRes.prediction,
    modelVotes900: telemetry.modelVotes900,
    modelDirections90: telemetry.modelDirections90,
    familyBreakdown: preRes.familyBreakdown.map((f) => ({
      name: f.name,
      verdict: f.verdict,
      netScore: f.score / 100,
    })),
    digitChannelLeaders: telemetry.digitChannelLeaders,
  });

  assert.equal(afterLoss.lossLessons, 1);
  assert.equal(afterLoss.learningEpochs, 1);

  // Verify models in 10,000 that voted BIG (>0.2) dropped below 1.0, while SMALL dissenters (< -0.2) rose above 1.0
  let checkedPenalized = 0;
  let checkedBoosted = 0;
  for (let i = 0; i < 10000; i++) {
    const v = telemetry.modelVotes900[i];
    if (v > 0.2) {
      assert.ok(afterLoss.modelWeights900[i] < 1.0, `Expected BIG voter #${i} weight < 1.0 after SMALL actual`);
      checkedPenalized++;
    } else if (v < -0.2) {
      assert.ok(afterLoss.modelWeights900[i] > 1.0, `Expected SMALL dissenter #${i} weight > 1.0 after SMALL actual`);
      checkedBoosted++;
    }
  }
  assert.ok(checkedPenalized > 0 || checkedBoosted > 0);

  // Verify M01..M90 models adapted identically
  for (let i = 0; i < 90; i++) {
    const dir = telemetry.modelDirections90[i];
    if (dir === 'BIG') {
      assert.ok(afterLoss.modelWeights90[i] < 1.0);
    } else if (dir === 'SMALL') {
      assert.ok(afterLoss.modelWeights90[i] > 1.0);
    }
  }

  // Now evaluate next prediction with learned state
  const nextRes = evaluateEnsemble900(
    [...history, actualSmall],
    '20261122100040002',
    undefined,
    afterLoss,
  );
  assert.equal(nextRes.bigVotes + nextRes.smallVotes, 10000);
  assert.equal(nextRes.learningSummary?.lossLessons, 1);
  assert.equal(nextRes.framework90Summary?.learningApplied, true);
});

test('Dynamic Pattern Learner adapts empirical continuation vs reversal from settled outcomes (no fixed pattern bias)', () => {
  let state = createOnlineLearnerState();
  // Repeatedly teach that whenever tail pattern [..., 8, 7, 8] (BBB) occurs, outcome is SMALL (2)
  const seqWithBBB = [1, 3, 2, 0, 4, 8, 7, 8];
  for (let epoch = 0; epoch < 6; epoch++) {
    state = updateOnlineLearner(state, {
      chronologicalBefore: seqWithBBB,
      actualNum: 2, // SMALL
      outcome: epoch % 2 === 0 ? 'loss' : 'win',
      predictedSide: epoch % 2 === 0 ? 'BIG' : 'SMALL',
    });
  }

  const learned = queryLearnedPatternBias(state, [0, 2, 1, 6, 9, 7]);
  assert.ok(
    learned.bias < -0.45,
    `Expected learned BBB pattern bias to shift strongly negative (SMALL), got ${learned.bias}`,
  );
  assert.ok(learned.confidence > 0.5);
});

test('evaluateAnalyticalFramework90 calibrates reliabilities and shifts consensus under learned weights', () => {
  const history = [1, 8, 2, 7, 3, 6, 1, 8, 2, 7, 3, 6, 4, 5, 1, 8, 2, 7];
  const baseFw = evaluateAnalyticalFramework90(history, '20261122100040010');

  const customWeights = baseFw.models.map((m) => (m.direction === 'SMALL' ? 2.2 : 0.4));
  const boostedFw = evaluateAnalyticalFramework90(history, '20261122100040010', {
    modelWeights: customWeights,
    learningEpochs: 8,
  });

  assert.equal(boostedFw.learningApplied, true);
  assert.ok(
    boostedFw.overallConsensus.weightedScore < baseFw.overallConsensus.weightedScore,
    `Expected SMALL-boosted weights to reduce weightedScore (${boostedFw.overallConsensus.weightedScore} < ${baseFw.overallConsensus.weightedScore})`,
  );
});

test('Mirror symmetry preserved: 9 - d flips BIG <-> SMALL predictions cleanly on baseline', () => {
  const historyA = [1, 2, 0, 3, 4, 2, 1, 3, 4, 0, 7, 6, 1, 2, 3, 0, 4, 1, 2, 3];
  const historyMirror = historyA.map((d) => 9 - d);

  const resA = evaluateEnsemble900(historyA);
  const resB = evaluateEnsemble900(historyMirror);

  assert.notEqual(resA.prediction, resB.prediction);
  assert.ok(
    Math.abs(resA.bigVotes - resB.smallVotes) <= 45,
    `Expected mirror BIG/SMALL vote parity within 45/10000 votes, got ${resA.bigVotes} vs ${resB.smallVotes}`,
  );
  assert.ok(
    Math.abs(resA.smallVotes - resB.bigVotes) <= 45,
    `Expected mirror SMALL/BIG vote parity within 45/10000 votes, got ${resA.smallVotes} vs ${resB.bigVotes}`,
  );
});

test('Low skip rate guarantee: normal multi-seed WinGo tapes maintain >= 75% active predictions without over-skipping', () => {
  clearEnsembleMemoCache();
  let totalTrades = 0;
  let totalRounds = 0;

  for (const seed of [101, 202, 303, 999]) {
    let x = seed;
    const seq: number[] = [];
    for (let i = 0; i < 45; i++) {
      x = (x * 1664525 + 1013904223) >>> 0;
      seq.push(Math.floor(((x >>> 16) / 65536) * 10));
    }
    let consecutiveLosses = 0;
    let consecutiveWins = 0;
    let lastPrediction: 'BIG' | 'SMALL' | undefined;
    let lastActual: 'BIG' | 'SMALL' | undefined;

    for (let t = 15; t < seq.length - 1; t++) {
      const res = evaluateEnsemble900(seq.slice(0, t + 1), `202611221${seed}${t}`, {
        consecutiveLosses,
        consecutiveWins,
        recentStraightHits: 3,
        recentReverseHits: 3,
        lastPrediction,
        lastActual,
      });
      totalRounds++;
      const actualSide = seq[t + 1] >= 5 ? 'BIG' : 'SMALL';
      if (!res.skipSystem.shouldSkip) {
        totalTrades++;
        if (res.prediction === actualSide) {
          consecutiveWins++;
          consecutiveLosses = 0;
        } else {
          consecutiveLosses++;
          consecutiveWins = 0;
        }
        lastPrediction = res.prediction;
        lastActual = actualSide;
      }
    }
  }

  const tradeRate = totalTrades / totalRounds;
  assert.ok(
    tradeRate >= 0.75,
    `Expected active prediction rate >= 75% across normal WinGo streams, got ${(tradeRate * 100).toFixed(1)}% (${totalTrades}/${totalRounds})`,
  );
});

test('High-power archetype engine resolves 2x2 Twin Blocks and 2-1 Gallop Cycles accurately', () => {
  clearEnsembleMemoCache();
  // BB SS BB SS BB -> must predict SMALL next
  const twinBlock2x2 = [7, 8, 1, 2, 6, 9, 0, 3, 8, 7, 2, 4, 6, 8, 1, 3, 7, 9];
  const res2x2 = evaluateEnsemble900(twinBlock2x2, '20261122100050001');
  assert.equal(res2x2.skipSystem.shouldSkip, false);
  assert.equal(res2x2.prediction, 'SMALL');
  assert.ok(res2x2.patternName.includes('2x2 TWIN BLOCK'));

  // B B S B B S B B -> must predict SMALL next
  const gallop21 = [7, 8, 2, 6, 9, 1, 8, 7, 3, 6, 8, 0, 9, 7, 2, 6, 8];
  const res21 = evaluateEnsemble900(gallop21, '20261122100050002');
  assert.equal(res21.skipSystem.shouldSkip, false);
  assert.equal(res21.prediction, 'SMALL');
  assert.ok(res21.patternName.includes('2-1 GALLOP CYCLE'));
});

test('Master Decision Arbiter & Trend Perplexity evaluate dual-side BIG/SMALL probabilities symmetrically', () => {
  clearEnsembleMemoCache();
  const mixedHistory = [7, 8, 2, 1, 6, 9, 3, 0, 8, 7, 1, 2, 9, 6, 0, 3, 8, 7, 2, 4];
  const res = evaluateEnsemble900(mixedHistory, '20261123100060001');

  assert.ok(res.masterArbiter, 'Expected masterArbiter to be populated');
  assert.ok(
    ['PATTERN_MATRIX', 'STRAIGHT_TREND', 'MEAN_REVERSION', 'REVERSE_MIRROR'].includes(
      res.masterArbiter.selectedStrategy,
    ),
  );
  assert.ok(res.masterArbiter.perplexity >= 1.0 && res.masterArbiter.perplexity <= 2.0);
  assert.ok(res.volatility.trendPerplexity >= 1.0 && res.volatility.trendPerplexity <= 2.0);
  assert.equal(res.masterArbiter.bigEdgePct + res.masterArbiter.smallEdgePct, 100);
});

test('Level 4+ Apex Shield prevents Level 5-6 losing streaks on ambiguous choppy rounds', () => {
  clearEnsembleMemoCache();
  const choppyHistory = [
    9, 0, 6, 4, 3, 9, 4, 9, 9, 6, 4, 4, 2, 4, 6, 1, 0, 8, 3, 0, 4, 2, 5, 9, 0,
  ];
  const level4 = evaluateEnsemble900(choppyHistory, '20261123100060002', {
    consecutiveLosses: 3,
    consecutiveWins: 0,
    recentStraightHits: 3,
    recentReverseHits: 4,
    lastPrediction: 'BIG',
    lastActual: 'SMALL',
  });

  assert.equal(level4.recovery?.level, 4);
  assert.equal(level4.skipSystem.shouldSkip, true);
  assert.equal(level4.recovery?.mode, 'CAPITAL_SHIELD_SKIP');
  assert.equal(level4.displayPredNum, null);
  assert.equal(level4.displayPredNum2, null);
});

test('Under-3-Level Capital Guard prevents weak Color fallback from bypassing Level 3/4 shields on choppy traps', () => {
  clearEnsembleMemoCache();
  // Reproduces mixed choppy sequence ending on two Greens [7, 3] after prior losing streak
  const choppyTrapGG = [1, 4, 7, 2, 3, 6, 8, 6, 0, 7, 3];
  const level3 = evaluateEnsemble900(choppyTrapGG, '20261124100010749', {
    consecutiveLosses: 2,
    consecutiveWins: 0,
    recentStraightHits: 2,
    recentReverseHits: 4,
    lastPrediction: 'BIG',
    lastActual: 'SMALL',
  });
  assert.equal(level3.skipSystem.shouldSkip, true);
  assert.equal(level3.marketTarget, 'SKIP');

  const level4 = evaluateEnsemble900(choppyTrapGG, '20261124100010750', {
    consecutiveLosses: 3,
    consecutiveWins: 0,
    recentStraightHits: 2,
    recentReverseHits: 4,
    lastPrediction: 'BIG',
    lastActual: 'SMALL',
  });
  assert.equal(level4.skipSystem.shouldSkip, true);
  assert.equal(level4.marketTarget, 'SKIP');
  assert.equal(level4.displayPredNum, null);
  assert.equal(level4.displayPredNum2, null);
});

test('Anti-Skip-Loop Breaker: multi-seed chronological settlement caps consecutive skips at <= 1 with >= 88% active trades', () => {
  clearEnsembleMemoCache();
  let totalTrades = 0;
  let totalSettled = 0;
  let worstConsecSkips = 0;
  let colorPivotCount = 0;

  for (const seed of [101, 202, 303, 404, 505, 777, 999, 1337]) {
    let x = seed;
    const draws: Array<{ issueNumber: string; number: number }> = [];
    for (let i = 0; i < 80; i++) {
      x = (x * 1664525 + 1013904223) >>> 0;
      draws.push({
        issueNumber: String(20261207100000 + i),
        number: Math.floor(((x >>> 16) / 65536) * 10),
      });
    }
    const settled = settleChronologicalRounds(
      draws.slice().reverse(),
      String(20261207100025),
      '',
    );
    const asc = settled.entriesNewestFirst.slice().reverse();
    let consecSkip = 0;
    for (const e of asc) {
      totalSettled++;
      if (e.skipped) {
        consecSkip++;
        if (consecSkip > worstConsecSkips) worstConsecSkips = consecSkip;
      } else {
        consecSkip = 0;
        totalTrades++;
        if (e.marketType === 'COLOR') colorPivotCount++;
      }
    }
  }

  // Also verify short 10-draw fresh tape after a gap never exceeds 1 consecutive skip
  const shortDraws = [7, 7, 0, 4, 5, 7, 6, 1, 1, 3].map((number, i) => ({
    issueNumber: (20261218100010281n + BigInt(i)).toString(),
    number,
  }));
  const shortSettled = settleChronologicalRounds(
    shortDraws.slice().reverse(),
    '20261218100010200',
    '',
  );
  assert.ok(shortSettled.entriesNewestFirst.length >= 1, 'Expected short fresh tape to settle draws');
  let shortConsec = 0;
  let shortWorst = 0;
  for (const e of shortSettled.entriesNewestFirst.slice().reverse()) {
    if (e.skipped) {
      shortConsec++;
      if (shortConsec > shortWorst) shortWorst = shortConsec;
    } else {
      shortConsec = 0;
    }
  }
  assert.ok(shortWorst <= 1, `Expected short fresh tape max consecutive skips <= 1, got ${shortWorst}`);

  // Also verify initialRecovery trailing skip seed from cloudEntries prevents back-to-back skip on round 1
  const choppyDraws = [9, 0, 6, 4, 3, 9, 4, 9, 9, 6, 4, 4, 2, 4, 6, 1, 0, 8, 3, 0, 4, 2, 5, 9, 0, 7].map(
    (number, i) => ({
      issueNumber: (20261218200010000n + BigInt(i)).toString(),
      number,
    }),
  );
  const seeded = settleChronologicalRounds(
    choppyDraws.slice().reverse(),
    '20261218200010024',
    '',
    undefined,
    { consecutiveSkips: 1, consecutiveLosses: 3, consecutiveWins: 0 },
  );
  assert.equal(seeded.entriesNewestFirst.length, 1);
  assert.equal(Boolean(seeded.entriesNewestFirst[0]?.skipped), false);

  const activeRate = totalTrades / totalSettled;
  assert.ok(
    worstConsecSkips <= 1,
    `Expected max consecutive skips <= 1 across all 8 seeds, got ${worstConsecSkips}`,
  );
  assert.ok(
    activeRate >= 0.88,
    `Expected overall active trade rate >= 88% without unnecessary skips, got ${(activeRate * 100).toFixed(1)}% (colorPivots=${colorPivotCount})`,
  );
});

test('Anti-Skip-Loop Breaker engages on sticky Level 4 recovery after 1 preceding skip and pivots cleanly', () => {
  clearEnsembleMemoCache();
  const choppyHistory = [
    9, 0, 6, 4, 3, 9, 4, 9, 9, 6, 4, 4, 2, 4, 6, 1, 0, 8, 3, 0, 4, 2, 5, 9, 0,
  ];
  const broken = evaluateEnsemble900(choppyHistory, '20261207100060009', {
    consecutiveLosses: 3,
    consecutiveWins: 0,
    recentStraightHits: 3,
    recentReverseHits: 4,
    lastPrediction: 'BIG',
    lastActual: 'SMALL',
    consecutiveSkips: 1,
  });

  assert.equal(broken.skipSystem.shouldSkip, false);
  assert.notEqual(broken.marketTarget, 'SKIP');
  if (broken.marketTarget === 'COLOR') {
    assert.equal(broken.colorEngine?.colorHasClearEdge, true);
    assert.ok(broken.colorEngine?.colorPrediction === 'GREEN' || broken.colorEngine?.colorPrediction === 'RED');
  } else {
    assert.notEqual(broken.displayPredNum, null);
    assert.notEqual(broken.displayPredNum2, null);
  }
  assert.ok(broken.recovery?.reason.includes('Max-Skip Breaker'));
});
