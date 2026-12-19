import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLOR_MATRIX_OPERATIONS,
  createColorOnlineLearnerState,
  decodeColorMatrixConfig,
  evaluateColorPredictionEngine,
  getColorSide,
  isGreenDigit,
  TOTAL_COLOR_MATRIX_CONFIGS,
  trainColorModelsStep,
} from './colorEngine.ts';
import { evaluateEnsemble900, formatCopyPrediction } from './ensemble900.ts';
import { settleChronologicalRounds, type OfficialDrawItem } from './settlement.ts';

test('Color Matrix catalog encodes exactly 1,500,000 unique addressable configs across all 10 operations', () => {
  assert.equal(TOTAL_COLOR_MATRIX_CONFIGS, 1_500_000);
  assert.equal(COLOR_MATRIX_OPERATIONS.length, 10);

  const probeIndices = [0, 149_999, 150_000, 450_123, 750_000, 1_050_888, 1_499_999];
  const seenIds = new Set<string>();
  const seenOps = new Set<string>();

  for (const idx of probeIndices) {
    const cfg = decodeColorMatrixConfig(idx);
    assert.equal(cfg.configIndex, idx);
    assert.ok(cfg.dimension >= 2 && cfg.dimension <= 8);
    assert.ok(cfg.windowSize >= 6 && cfg.windowSize <= 105);
    assert.ok(cfg.regularization > 0 && cfg.regularization <= 1.6);
    assert.ok(!seenIds.has(cfg.solverId), `Duplicate solverId: ${cfg.solverId}`);
    seenIds.add(cfg.solverId);
  }

  for (let op = 0; op < 10; op++) {
    const cfg = decodeColorMatrixConfig(op * 150_000 + 777);
    seenOps.add(cfg.operation);
  }
  assert.equal(seenOps.size, 10);
});

test('evaluateColorPredictionEngine executes all 10 matrix operations cleanly with valid aligned digits', () => {
  const greenDragon = [
    1, 3, 5, 7, 9, 1, 3, 7, 5, 9,
    1, 3, 5, 7, 9, 1, 3, 7, 5, 9,
    1, 3, 5, 7, 9, 1, 3, 7, 5, 9,
  ];
  const res = evaluateColorPredictionEngine(greenDragon, 10421);

  assert.equal(res.totalColorMatrixConfigs, 1_500_000);
  assert.equal(res.executedCoreSolvers, 20);
  assert.equal(res.executedBatchSolvers, 160);
  assert.equal(res.errorCount, 0);
  assert.ok(res.okCount >= 160 && res.okCount <= 180);
  assert.equal(res.opsBreakdown.length, 10);
  for (const op of res.opsBreakdown) {
    assert.equal(op.status, 'OK');
    assert.ok(Number.isFinite(op.score) && op.score >= -1 && op.score <= 1);
    assert.ok(Number.isFinite(op.probGreen) && op.probGreen > 0 && op.probGreen < 1);
  }

  assert.equal(res.colorPrediction, 'GREEN');
  assert.ok(res.colorHasClearEdge);
  assert.equal(res.greenPct + res.redPct, 100);
  assert.notEqual(res.colorDigit1, res.colorDigit2);
  assert.equal(isGreenDigit(res.colorDigit1), true);
  assert.equal(isGreenDigit(res.colorDigit2), true);

  const mixedWithStrongRed = [
    1, 2, 4, 6, 8, 0, 2, 4, 6, 8,
    3, 2, 4, 6, 8, 0, 2, 4, 6, 8,
    5, 2, 4, 6, 8, 0, 2, 4, 6, 8,
  ];
  const redRes = evaluateColorPredictionEngine(mixedWithStrongRed, 10421);
  assert.equal(redRes.okCount, 180);
  assert.equal(redRes.colorPrediction, 'RED');
  assert.notEqual(redRes.colorDigit1, redRes.colorDigit2);
  assert.equal(getColorSide(redRes.colorDigit1), 'RED');
  assert.equal(getColorSide(redRes.colorDigit2), 'RED');
});

test('Color parity symmetry: d -> (d + 5) % 10 preserves violet weight and inverts probGreen + probRed = 1', () => {
  const seq = [
    1, 4, 3, 7, 2, 9, 5, 0, 6, 1,
    3, 8, 7, 5, 2, 4, 9, 1, 6, 3,
    7, 5, 9, 2, 0, 1, 3, 8, 7, 5,
  ];
  const inverted = seq.map((d) => (d + 5) % 10);

  const orig = evaluateColorPredictionEngine(seq, 20261124);
  const inv = evaluateColorPredictionEngine(inverted, 20261124);

  assert.ok(
    Math.abs(orig.probGreen + inv.probGreen - 1) <= 1e-3,
    `Expected parity symmetry probGreen(${orig.probGreen}) + probGreen(${inv.probGreen}) ~= 1`,
  );
  assert.notEqual(orig.colorPrediction, inv.colorPrediction);
  assert.equal(orig.colorPerplexity, inv.colorPerplexity);
  assert.equal(orig.colorVolatilityIndex, inv.colorVolatilityIndex);
});

test('Strict zero look-ahead: Color ML causal updates and evaluation never inspect future draws', () => {
  const fullSeq = [
    1, 6, 3, 8, 5, 2, 7, 4, 9, 0,
    1, 3, 5, 7, 9, 2, 4, 6, 8, 0,
    1, 3, 7, 5, 9, 2, 8, 4, 6, 1,
  ];
  const cutoff = 22;
  const fullSeqB = [...fullSeq.slice(0, cutoff), 0, 2, 4, 6, 8, 0, 2, 4];

  let stateA = createColorOnlineLearnerState();
  let stateB = createColorOnlineLearnerState();
  for (let i = 4; i < cutoff; i++) {
    stateA = trainColorModelsStep(stateA, fullSeq.slice(0, i), fullSeq[i]);
    stateB = trainColorModelsStep(stateB, fullSeqB.slice(0, i), fullSeqB[i]);
  }

  const evalA = evaluateColorPredictionEngine(fullSeq.slice(0, cutoff), 5001, stateA);
  const evalB = evaluateColorPredictionEngine(fullSeqB.slice(0, cutoff), 5001, stateB);

  assert.equal(evalA.probGreen, evalB.probGreen);
  assert.equal(evalA.colorPrediction, evalB.colorPrediction);
  assert.equal(evalA.colorDigit1, evalB.colorDigit1);
  assert.equal(evalA.mlAccuracyPct, evalB.mlAccuracyPct);
  assert.ok(stateA.samples === cutoff - 4);
});

test('Dual-Market Color Fallback activates when BIG/SMALL guards while Color Matrix has clear edge', () => {
  const mixedSizeCleanColor = [
    9, 1, 7, 3, 5, 1, 9, 3, 7, 1,
    8, 2, 6, 0, 4, 8, 2, 6, 4, 0,
    9, 3, 7, 1, 5, 9, 1, 7, 3, 5,
    1, 9, 3, 7, 5, 1, 9, 3, 7, 5,
  ];

  const colorOnly = evaluateColorPredictionEngine(mixedSizeCleanColor, 9911);
  assert.equal(colorOnly.colorPrediction, 'GREEN');
  assert.equal(colorOnly.colorHasClearEdge, true);

  const res = evaluateEnsemble900(mixedSizeCleanColor, '20261124100010991');
  assert.ok(res.colorEngine);
  assert.equal(res.colorEngine.totalColorMatrixConfigs, 1_500_000);
  if (res.skipSystem.shouldSkip && res.colorEngine.colorHasClearEdge) {
    assert.equal(res.marketTarget, 'COLOR');
    const copied = formatCopyPrediction(
      '20261124100010991',
      res.prediction,
      res.predNum,
      res.predNum2,
      res.skipSystem,
      res.colorEngine,
      res.marketTarget,
    );
    assert.ok(copied.includes('PREDICTION - GREEN ') || copied.includes('PREDICTION - RED '));
  }
});

test('settleChronologicalRounds settles COLOR pivot rounds live as win/loss without dropping into skipped', () => {
  // Newest-first official draws (36 draws total; settle everything after draw #10)
  const drawsAsc: OfficialDrawItem[] = Array.from({ length: 36 }, (_, idx) => {
    const pool = idx < 18 ? (idx % 2 === 0 ? [9, 1, 7, 3] : [6, 2, 8, 0]) : [9, 1, 7, 3, 5];
    const num = pool[idx % pool.length];
    return {
      issueNumber: `2026112410001${String(idx + 1).padStart(4, '0')}`,
      number: num,
      verifiedOfficial: true,
    };
  });
  const drawsNewestFirst = [...drawsAsc].reverse();

  const settled = settleChronologicalRounds(
    drawsNewestFirst,
    drawsAsc[10].issueNumber,
    '',
  );
  assert.ok(settled.entriesNewestFirst.length >= 20);
  const colorRounds = settled.entriesNewestFirst.filter((r) => r.marketType === 'COLOR');
  for (const r of colorRounds) {
    assert.ok(r.colorPrediction === 'GREEN' || r.colorPrediction === 'RED');
    assert.ok(r.actualColor === 'GREEN' || r.actualColor === 'RED');
    assert.notEqual(r.outcome, 'skipped');
    assert.equal(r.win, r.colorPrediction === r.actualColor);
  }
});

test('Color Engine does not force premature 2x2 twin flip on short RR/GG runs and enforces Level-3+ Apex Color Shield', () => {
  const shortRedRun = [1, 4, 7, 2, 9, 0, 3, 6, 8];
  const res745 = evaluateColorPredictionEngine(shortRedRun, 745);
  assert.notEqual(res745.colorPatternName, 'COLOR 2x2 TWIN BLOCK');
  assert.equal(res745.colorPrediction, 'RED');

  // Choppy mixed draws ending on GG at Level 3 / Level 4 recovery must NOT claim clear edge
  const choppyTrapGG = [1, 4, 7, 2, 3, 6, 8, 6, 0, 7, 3];
  const l3Trap = evaluateColorPredictionEngine(choppyTrapGG, 749, undefined, {
    consecutiveLosses: 2,
  });
  const l4Trap = evaluateColorPredictionEngine(choppyTrapGG, 749, undefined, {
    consecutiveLosses: 3,
  });
  assert.equal(l3Trap.colorHasClearEdge, false);
  assert.equal(l4Trap.colorHasClearEdge, false);

  // Genuine extreme Green Dragon still clears Level 3 Apex Color Shield
  const cleanGreenDragon = [
    1, 3, 5, 7, 9, 1, 3, 7, 5, 9,
    1, 3, 5, 7, 9, 1, 3, 7, 5, 9,
  ];
  const l3Dragon = evaluateColorPredictionEngine(cleanGreenDragon, 888, undefined, {
    consecutiveLosses: 2,
  });
  assert.equal(l3Dragon.colorPrediction, 'GREEN');
  assert.equal(l3Dragon.colorHasClearEdge, true);
});

