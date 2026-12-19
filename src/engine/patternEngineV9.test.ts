import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePatternEngineV9 } from './patternEngineV9';
import {
  clearEnsembleMemoCache,
  evaluateEnsemble900,
  getEnsembleLearnerTelemetry,
} from './ensemble900';
import {
  createOnlineLearnerState,
  updateOnlineLearner,
} from './onlineLearner';

test('Pattern Engine v9.0 returns warmup unavailable state when history has fewer than 6 draws', () => {
  const res = evaluatePatternEngineV9([1, 7, 3, 8, 2]);
  assert.equal(res.available, false);
  assert.equal(res.totalDetectors, 45);
  assert.equal(res.activeDetectors, 0);
});

test('Pattern Engine v9.0 fixed dCluster (cluB/cluS) triggers on 5 consecutive same-side draws', () => {
  // Oldest..newest ending with 5 BIGs
  const resBigRun = evaluatePatternEngineV9([1, 2, 0, 3, 6, 7, 8, 5, 9]);
  assert.equal(resBigRun.available, true);
  const cluB = resBigRun.detectorVotes.find((v) => v.tag === 'cluB');
  assert.ok(cluB, 'Expected cluB detector vote after 5 consecutive BIGs');
  assert.equal(cluB.size, 'SMALL');

  // Oldest..newest ending with 5 SMALLs
  const resSmallRun = evaluatePatternEngineV9([7, 8, 6, 9, 1, 2, 0, 4, 3]);
  const cluS = resSmallRun.detectorVotes.find((v) => v.tag === 'cluS');
  assert.ok(cluS, 'Expected cluS detector vote after 5 consecutive SMALLs');
  assert.equal(cluS.size, 'BIG');
});

test('Pattern Engine v9.0 fixed dWaveCycle predicts chronological next repeating element accurately', () => {
  // Repeating period-3 chronological wave: [8, 7, 2, 8, 7, 2, 8, 7, 2, 8, 7, 2] -> next chronological is 8 (BIG)
  const waveHistory = [8, 7, 2, 8, 7, 2, 8, 7, 2, 8, 7, 2];
  const res = evaluatePatternEngineV9(waveHistory, { periodId: '20261207100001001' });
  const wave3 = res.detectorVotes.find((v) => v.tag === 'wave3');
  assert.ok(wave3, 'Expected wave3 detector vote on repeating 3-cycle');
  assert.equal(wave3.size, 'BIG');

  // Repeating period-4 cycle ending on [B, S, B, S] -> next is B (BIG)
  const wave4History = [9, 1, 7, 3, 9, 1, 7, 3, 9, 1, 7, 3];
  const res4 = evaluatePatternEngineV9(wave4History);
  const wave2 = res4.detectorVotes.find((v) => v.tag === 'wave2');
  assert.ok(wave2, 'Expected wave2 detector vote on alternating 2-cycle');
  assert.equal(wave2.size, 'BIG');
});

test('Pattern Engine v9.0 fixed dZigZag detects BB-SS-BB twin blocks accurately', () => {
  // Chronological oldest..newest ending in BB SS BB -> next must be SMALL
  const twinBB = [1, 3, 8, 7, 0, 2, 6, 9];
  const res = evaluatePatternEngineV9(twinBB);
  const zig = res.detectorVotes.find((v) => v.tag === 'zig');
  assert.ok(zig, 'Expected zig detector vote on BB-SS-BB twin block');
  assert.equal(zig.size, 'SMALL');

  // Mirror SS BB SS -> next must be BIG
  const twinSS = twinBB.map((d) => 9 - d);
  const resMirror = evaluatePatternEngineV9(twinSS);
  const zigMirror = resMirror.detectorVotes.find((v) => v.tag === 'zig');
  assert.ok(zigMirror, 'Expected zig detector vote on SS-BB-SS twin block');
  assert.equal(zigMirror.size, 'BIG');
});

test('Pattern Engine v9.0 fixed Markov 1..7 digit tallying and anti-repeat rotation work cleanly', () => {
  // Chronological tape where digit 1 is consistently followed by 8
  const markovTape = [1, 8, 1, 8, 1, 8, 1, 8, 1, 8, 1];
  const res1 = evaluatePatternEngineV9(markovTape, { periodId: '20261207100001050' });
  assert.equal(res1.markovTopDigits[0], 8, 'Expected Markov 1..7 num counter to rank 8 #1 after repeated 1->8 transitions');

  // Anti-repeat shifts primary digit away from recently predicted digits
  const res2 = evaluatePatternEngineV9(markovTape, {
    periodId: '20261207100001050',
    recentPredictedDigits: [res1.suggestedDigit, res1.suggestedDigit],
  });
  assert.notEqual(res2.suggestedDigit, res1.suggestedDigit);
});

test('Pattern Engine v9.0 preserves strict 9 - d mirror symmetry and deterministic period outputs', () => {
  const historyA = [1, 2, 0, 3, 4, 2, 1, 3, 4, 0, 7, 6, 1, 2, 3, 0, 4, 1, 2, 3];
  const historyB = historyA.map((d) => 9 - d);

  const resA = evaluatePatternEngineV9(historyA);
  const resB = evaluatePatternEngineV9(historyB);

  assert.notEqual(resA.size, resB.size);
  assert.ok(Math.abs(resA.probBig + resB.probBig - 1.0) <= 0.001);
  assert.equal(resA.bigDetectors, resB.smallDetectors);
  assert.equal(resA.smallDetectors, resB.bigDetectors);
  assert.equal(resA.suggestedDigit + resB.suggestedDigit, 9);

  // Strict determinism with periodId (zero Math.random())
  const det1 = evaluatePatternEngineV9(historyA, { periodId: '20261207100009999' });
  const det2 = evaluatePatternEngineV9(historyA, { periodId: '20261207100009999' });
  assert.deepEqual(det1, det2);
});

test('Ensemble900 + OnlineLearner integrate Pattern Engine v9.0 summary and adaptive detectorPerf end-to-end', () => {
  clearEnsembleMemoCache();
  const history = [2, 7, 8, 6, 1, 3, 8, 9, 2, 4, 7, 6, 8, 1, 2, 7, 9, 3, 6, 8];
  const learner0 = createOnlineLearnerState();
  const pred = evaluateEnsemble900(history, '20261207100002001', undefined, learner0);

  assert.ok(pred.patternV9Summary?.available, 'Ensemble900 must expose active patternV9Summary');
  assert.equal(pred.patternV9Summary.totalDetectors, 45);
  assert.ok(pred.patternV9Summary.activeDetectors >= 5);
  assert.ok(
    pred.architectureTelemetry?.consensusCalibration.groupBreakdown.some(
      (g) => g.groupId === 'Tier7-Pattern-Engine-v9',
    ),
    'Consensus calibration should include Tier7-Pattern-Engine-v9',
  );

  const telemetry = getEnsembleLearnerTelemetry(pred);
  assert.ok(telemetry?.patternV9Votes && telemetry.patternV9Votes.length > 0);

  const learner1 = updateOnlineLearner(learner0, {
    chronologicalBefore: history,
    actualNum: 7,
    outcome: 'win',
    predictedSide: pred.prediction,
    modelVotes900: telemetry?.modelVotes900,
    modelDirections90: telemetry?.modelDirections90,
    patternV9Votes: telemetry?.patternV9Votes,
    predictedNum: pred.predNum,
    patternV9Size: telemetry?.patternV9Size,
  });

  assert.ok(Object.keys(learner1.patternV9Perf ?? {}).length > 0);
  assert.deepEqual(learner1.recentPredictedDigitsV9, [pred.predNum]);
  assert.equal(learner1.patternV9Outcomes?.length, 1);
});
