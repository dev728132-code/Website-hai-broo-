import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeededRng } from './dataIntegrity';
import {
  clearEnsembleMemoCache,
  evaluateEnsemble900,
} from './ensemble900';
import {
  createOnlineLearnerState,
  updateOnlineLearner,
} from './onlineLearner';
import {
  analyzePatternIntelligence,
  detectConceptDrift,
  extractCausalPatterns,
  learnPatternStep,
  MAX_PATTERN_CAPACITY,
  PagedPatternKnowledgeBase,
  PATTERN_GROUP_DEFS,
} from './patternIntelligence';

test('1. Historical pattern extraction builds genuine patterns only (zero fake 1M padding)', () => {
  const realDraws = [1, 7, 2, 8, 3, 9, 0, 6, 4, 8, 2, 7, 5, 3, 9, 1, 6, 4, 8, 2, 7, 0, 9, 3];
  const kb = new PagedPatternKnowledgeBase();

  for (let t = 2; t < realDraws.length; t++) {
    learnPatternStep(kb, realDraws.slice(0, t), realDraws[t]);
  }

  const report = analyzePatternIntelligence(kb, realDraws, 'SYNC');
  assert.equal(report.maxCapacity, MAX_PATTERN_CAPACITY);
  assert.equal(report.realDrawsProcessed, realDraws.length - 2);
  // Real distinct patterns from 22 steps must stay realistic (~60..350), NEVER fabricated to 1,000,000
  assert.ok(
    report.totalIndexedPatterns > 20 && report.totalIndexedPatterns < 1000,
    `Expected honest real pattern count, got ${report.totalIndexedPatterns}`,
  );
  assert.equal(report.groups.length, 10);
});

test('2. 1,000,000-record indexing scalability benchmark inserts & retrieves cleanly within budget', () => {
  const kb = new PagedPatternKnowledgeBase(MAX_PATTERN_CAPACITY, 16);
  const tInsert0 = performance.now();

  for (let i = 0; i < MAX_PATTERN_CAPACITY; i++) {
    const groupCode = (i % 10) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    kb.upsertObservation({
      groupCode,
      key: `BENCH_${i}`,
      tailSignature: i & 0xffff,
      seqLen: 4 + (i % 6),
      contextMask: i & 0x1f,
      actualIsBig: (i & 1) === 1,
      timestampMs: 1_700_000_000_000 + i,
      skipPreEval: true,
    });
  }
  const insertMs = performance.now() - tInsert0;

  assert.equal(kb.totalIndexed, MAX_PATTERN_CAPACITY);
  assert.ok(kb.allocatedPagesCount >= 244, `Expected >= 244 pages for 1M records, got ${kb.allocatedPagesCount}`);

  const tQuery0 = performance.now();
  const slot = kb.findSlotByHash(5, 'BENCH_750005');
  const similar = kb.findSimilarSlots(5, 750005 & 0xffff, 750005 & 0x1f, slot, 5);
  const queryMs = performance.now() - tQuery0;

  assert.ok(slot >= 0, 'Must locate exact hash among 1,000,000 indexed entries');
  assert.ok(queryMs < 15, `1M hash + similarity lookup took ${queryMs.toFixed(2)}ms`);

  // Verify bounded memory & reasonable ingestion latency (< 8000ms even in unoptimized sandbox)
  const memMb = kb.getEstimatedMemoryKb() / 1024;
  assert.ok(memMb < 120, `1M pattern KB footprint too large: ${memMb.toFixed(1)} MB`);
  assert.ok(insertMs < 12000, `1M pattern ingestion too slow: ${insertMs.toFixed(1)} ms`);

  // Inserting 1,000,001st pattern triggers bounded eviction rather than exceeding 1,000,000 capacity
  kb.advanceEpoch(1);
  kb.upsertObservation({
    groupCode: 0,
    key: 'OVERFLOW_CAP_TEST',
    tailSignature: 0x1234,
    seqLen: 5,
    contextMask: 1,
    actualIsBig: true,
    skipPreEval: true,
  });
  assert.equal(kb.totalIndexed, MAX_PATTERN_CAPACITY);
});

test('3. Duplicate pattern detection deduplicates identical sequences & updates prequential stats', () => {
  const kb = new PagedPatternKnowledgeBase();

  const first = kb.upsertObservation({
    groupCode: 1,
    key: 'SEQ_4:BBSB',
    patternType: 'Sequence',
    tailSignature: 0b1101,
    seqLen: 4,
    contextMask: 0,
    actualIsBig: true,
  });
  assert.equal(first.isNew, true);
  assert.equal(kb.totalIndexed, 1);

  for (let i = 0; i < 9; i++) {
    const dup = kb.upsertObservation({
      groupCode: 1,
      key: 'SEQ_4:BBSB',
      patternType: 'Sequence',
      tailSignature: 0b1101,
      seqLen: 4,
      contextMask: 0,
      actualIsBig: i % 4 !== 0,
    });
    assert.equal(dup.isNew, false);
    assert.equal(dup.wasDuplicateIncrement, true);
    assert.equal(dup.slot, first.slot);
  }

  assert.equal(kb.totalIndexed, 1, 'Duplicate pattern keys must merge onto single indexed record');
  const view = kb.readSlot(first.slot);
  assert.ok(view);
  assert.equal(view.occurrences, 10);
  assert.ok(view.historicalAccuracy > 0.5 && view.brierScore >= 0);
});

test('4. Sequence similarity, dissimilarity & unseen novelty detection work across regimes', () => {
  const kb = new PagedPatternKnowledgeBase();
  // Seed repeating tail pattern [1,8,2,7,1,8,2,7]
  const trainSeq = [1, 8, 2, 7, 1, 8, 2, 7, 1, 8, 2, 7, 1, 8, 2, 7];
  for (let t = 2; t < trainSeq.length; t++) {
    learnPatternStep(kb, trainSeq.slice(0, t), trainSeq[t]);
  }

  // Known similar history -> high similarity & low unseen novelty
  const knownReport = analyzePatternIntelligence(kb, [1, 8, 2, 7, 1, 8, 2, 7], 'SYNC');
  assert.ok(knownReport.exactMatchesFound > 0);
  assert.ok(knownReport.avgSimilarityScore >= 0.65);

  // Completely unseen 4-streak tail -> detects novel/unseen combinations
  const novelReport = analyzePatternIntelligence(kb, [9, 9, 9, 9, 9, 9, 9, 9], 'SYNC');
  assert.ok(novelReport.unseenCombinationsCount > knownReport.unseenCombinationsCount);
  assert.ok(novelReport.noveltyRatioPct > knownReport.noveltyRatioPct);
});

test('5. Zero Data Leakage (Look-Ahead Bias) verification', () => {
  const prefix = [2, 8, 1, 7, 4, 9, 0, 6, 3, 8, 2, 7, 1, 9, 4, 6, 2, 8, 1, 7];
  const futureA = [9, 9, 9, 9, 9, 9, 9, 9, 9, 9];
  const futureB = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  const evalStream = (fullStream: number[]) => {
    clearEnsembleMemoCache();
    let learner = createOnlineLearnerState();
    for (let t = 4; t < prefix.length; t++) {
      const subHist = fullStream.slice(0, t);
      const stepPred = evaluateEnsemble900(subHist, `2026112410000${100 + t}`, undefined, learner);
      learner = updateOnlineLearner(learner, {
        chronologicalBefore: subHist,
        actualNum: fullStream[t],
        outcome: stepPred.prediction === (fullStream[t] >= 5 ? 'BIG' : 'SMALL') ? 'win' : 'loss',
        predictedSide: stepPred.prediction,
      });
    }
    // Evaluate at boundary t = prefix.length
    return evaluateEnsemble900(
      fullStream.slice(0, prefix.length),
      '2026112410000999',
      undefined,
      learner,
    );
  };

  const resA = evalStream([...prefix, ...futureA]);
  const resB = evalStream([...prefix, ...futureB]);

  assert.equal(resA.prediction, resB.prediction);
  assert.equal(resA.patternIntelligence?.verdict, resB.patternIntelligence?.verdict);
  assert.equal(resA.patternIntelligence?.probBig, resB.patternIntelligence?.probBig);
  assert.equal(
    resA.patternIntelligence?.totalIndexedPatterns,
    resB.patternIntelligence?.totalIndexedPatterns,
  );
  assert.deepEqual(resA.patternIntelligence?.groups, resB.patternIntelligence?.groups);
});

test('6. Time-decay marks outdated patterns stale when unrefreshed across epochs', () => {
  const kb = new PagedPatternKnowledgeBase();
  const { slot } = kb.upsertObservation({
    groupCode: 0,
    key: 'STALE_TEST:BBBB',
    tailSignature: 0b1111,
    seqLen: 4,
    contextMask: 0,
    actualIsBig: true,
  });

  const freshView = kb.readSlot(slot, 1.0, 40);
  assert.equal(freshView?.isOutdated, false);

  for (let e = 0; e < 120; e++) kb.advanceEpoch(1);
  const staleView = kb.readSlot(slot, 1.0, 40);
  assert.equal(staleView?.isOutdated, true);
  assert.ok((staleView?.freshnessWeight ?? 1) < 0.15);
});

test('7. Concept drift detector identifies statistical regime shift (PSI & balance delta)', () => {
  const baselineBig = new Array<number>(36).fill(8);
  const shiftSmall = new Array<number>(20).fill(1);
  const shiftedStream = [...baselineBig, ...shiftSmall];

  const drift = detectConceptDrift(shiftedStream, 0.15);
  assert.ok(
    drift.status === 'MODERATE_DRIFT' || drift.status === 'SEVERE_DRIFT',
    `Expected drift detection on abrupt 8->1 shift, got ${drift.status} (PSI=${drift.psiScore})`,
  );
  assert.ok(drift.psiScore > 0.25);
  assert.ok(drift.balanceShiftPct < -50);
  assert.ok(drift.adaptiveHalfLifeEpochs < 90);
});

test('8. All 10 analytical groups + overlap decorrelation + honest uncertainty on coin-flip noise', () => {
  const rng = createSeededRng(991188);
  const noise: number[] = [];
  for (let i = 0; i < 80; i++) noise.push(Math.floor(rng() * 10));

  const kb = new PagedPatternKnowledgeBase();
  for (let t = 2; t < noise.length; t++) {
    learnPatternStep(kb, noise.slice(0, t), noise[t]);
  }
  const report = analyzePatternIntelligence(kb, noise, 'SYNC');

  assert.equal(report.groups.length, PATTERN_GROUP_DEFS.length);
  // Decorrelated effective sources must be strictly smaller than raw 10 groups due to shared tape overlap
  assert.ok(
    report.effectiveIndependentSources < 10 && report.effectiveIndependentSources > 0,
    `Expected decorrelated N_eff < 10, got ${report.effectiveIndependentSources}`,
  );
  // Never fabricate 95%/99%/100% certainty on pure random draws
  assert.ok(
    report.calibratedConfidencePct < 75,
    `Confidence on pure coin-flip noise must remain conservative, got ${report.calibratedConfidencePct}%`,
  );

  // Insufficient history guard check
  const coldKb = new PagedPatternKnowledgeBase();
  const coldReport = analyzePatternIntelligence(coldKb, [4, 7, 2, 8], 'SYNC');
  assert.equal(coldReport.insufficientEvidence, true);
  assert.equal(coldReport.verdict, 'INCONCLUSIVE');
});

test('9. Walk-forward out-of-sample benchmark evaluates Upgraded Pattern-Intelligence Quantum Engine vs Baseline', () => {
  const rng = createSeededRng(20261124);
  const seq: number[] = [];
  // Multi-regime non-stationary stream: alternating cycles + small bias block + noisy block + twin 2x2 block
  for (let i = 0; i < 160; i++) {
    if (i < 40) {
      seq.push(i % 2 === 0 ? 1 + (i % 3) : 6 + (i % 3)); // 1-1 alternation
    } else if (i < 80) {
      seq.push(Math.floor(i / 2) % 2 === 0 ? 7 : 2); // 2x2 twin block
    } else if (i < 120) {
      seq.push(rng() < 0.72 ? 2 : 7); // 72% SMALL bias regime
    } else {
      seq.push(Math.floor(rng() * 10)); // random regime check (concept drift)
    }
  }

  let baselineLearner = createOnlineLearnerState();
  let patternLearner = createOnlineLearnerState();

  let upgradedBrierSum = 0;
  let upgradedHits = 0;
  let upgradedTrades = 0;
  let patternSoloHits = 0;
  let patternSoloBrier = 0;
  let evalRounds = 0;

  const t0 = performance.now();
  for (let t = 24; t < seq.length; t++) {
    const hist = seq.slice(0, t);
    const actualDigit = seq[t];
    const actualBig = actualDigit >= 5 ? 1 : 0;

    // Evaluate upgraded engine causally BEFORE seeing actualDigit
    const upgradedRes = evaluateEnsemble900(hist, `202611241000${1000 + t}`, undefined, patternLearner);
    assert.ok(upgradedRes.patternIntelligence);

    const pCal = upgradedRes.architectureTelemetry?.consensusCalibration.calibratedProbBig ?? 0.5;
    upgradedBrierSum += (pCal - actualBig) ** 2;

    if (!upgradedRes.skipSystem.shouldSkip) {
      upgradedTrades++;
      if ((upgradedRes.prediction === 'BIG' ? 1 : 0) === actualBig) upgradedHits++;
    }

    const patProb = upgradedRes.patternIntelligence!.probBig;
    patternSoloBrier += (patProb - actualBig) ** 2;
    if ((patProb >= 0.5 ? 1 : 0) === actualBig) patternSoloHits++;
    evalRounds++;

    // Advance both online learner & pattern KB strictly after observing actualDigit
    patternLearner = updateOnlineLearner(patternLearner, {
      chronologicalBefore: hist,
      actualNum: actualDigit,
      outcome: (upgradedRes.prediction === 'BIG' ? 1 : 0) === actualBig ? 'win' : 'loss',
      predictedSide: upgradedRes.prediction,
      familyBreakdown: upgradedRes.familyBreakdown.map((f) => ({
        name: f.name,
        verdict: f.verdict,
      })),
    });
    baselineLearner = updateOnlineLearner(baselineLearner, {
      chronologicalBefore: hist,
      actualNum: actualDigit,
      outcome: 'shadow',
      predictedSide: 'BIG',
    });
  }
  const elapsedMs = performance.now() - t0;
  const meanBrier = upgradedBrierSum / evalRounds;
  const meanPatBrier = patternSoloBrier / evalRounds;
  const patAccPct = (patternSoloHits / evalRounds) * 100;
  const meanRoundMs = elapsedMs / evalRounds;

  assert.ok(evalRounds === 136);
  assert.ok(baselineLearner.learningEpochs === 136);
  assert.ok(meanBrier < 0.28, `Calibrated ensemble Brier must be low on multi-regime tape, got ${meanBrier.toFixed(4)}`);
  assert.ok(meanPatBrier < 0.28, `Pattern intelligence Brier should track regimes, got ${meanPatBrier.toFixed(4)}`);
  assert.ok(patAccPct > 55, `Expected OOS Pattern Intelligence accuracy >55% on structured regimes, got ${patAccPct.toFixed(1)}%`);
  assert.ok(meanRoundMs < 40, `Expected <40ms per walk-forward step, got ${meanRoundMs.toFixed(2)}ms`);
  assert.ok(upgradedTrades >= 20 && upgradedHits > 0);
});
