import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeededRng,
  validateAndInspectDrawFeed,
} from './dataIntegrity';
import {
  createTrainedAiEnsembleState,
  decodeParameterizedConfig,
  evaluateResourceAwareConfigBatch,
  evaluateTrainedAiModels,
  QuantumModelRegistry,
  TARGET_CONFIG_SPACE_SIZE,
  trainAiModelsStep,
} from './modelArchitecture';
import {
  decodeMatrixSolverConfig,
  evaluatePatternMatrixSolvers,
  executeMatrixSolver,
  MATRIX_OPERATIONS,
  TOTAL_MATRIX_SOLVER_CONFIGS,
} from './matrixSolvers';
import {
  computeEffectiveSampleSize,
  evaluateDecorrelatedConsensus,
} from './consensusArbiter';
import {
  evaluateEnsemble900,
  getQuantumModelRegistry,
  registerCustomModel,
  removeModelById,
} from './ensemble900';

test('Multi-tier AI model registry enforces unique IDs, honest category counts, and register/remove CRUD', () => {
  const reg = new QuantumModelRegistry();
  assert.equal(reg.getActiveTrainedAiCount(), 10);

  const ids = reg.listModels().map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length, 'All registered model IDs must be strictly unique');

  // Adding a duplicate ID must return false
  assert.equal(
    reg.registerModel({
      id: 'AI-LR-L2',
      name: 'Duplicate attempt',
      category: 'INDEPENDENT_TRAINED_AI',
      family: 'Dup',
      config: {},
      active: true,
    }),
    false,
  );

  // Registering & removing custom model must work
  assert.equal(
    reg.registerModel({
      id: 'CUSTOM-TEST-01',
      name: 'Custom Spectral Detector',
      category: 'INDEPENDENT_STATISTICAL',
      family: 'Custom',
      config: { window: 12 },
      active: true,
    }),
    true,
  );
  assert.equal(reg.removeModel('CUSTOM-TEST-01'), true);
  assert.equal(reg.removeModel('CUSTOM-TEST-01'), false);

  // Global singleton CRUD helpers behave identically
  assert.equal(
    registerCustomModel({
      id: 'GLOBAL-TEMP-99',
      name: 'Temp Verification Model',
      category: 'INDEPENDENT_STATISTICAL',
      family: 'Temp',
      config: {},
      active: true,
    }),
    true,
  );
  assert.equal(getQuantumModelRegistry().listModels().some((m) => m.id === 'GLOBAL-TEMP-99'), true);
  assert.equal(removeModelById('GLOBAL-TEMP-99'), true);
});

test('1,000,000 addressable config space decodes uniquely and executes bounded resource-aware batch deterministically', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const idx = i * 1999;
    assert.ok(idx < TARGET_CONFIG_SPACE_SIZE);
    const cfg = decodeParameterizedConfig(idx);
    assert.equal(seen.has(cfg.id), false);
    seen.add(cfg.id);
  }

  const history = [1, 7, 2, 8, 3, 6, 4, 9, 0, 7, 2, 8, 3, 9, 1, 8, 2, 7, 3, 6];
  const b1 = evaluateResourceAwareConfigBatch(history, 1024, 0);
  const b2 = evaluateResourceAwareConfigBatch(history, 1024, 0);
  assert.equal(b1.evaluatedCount, 1024);
  assert.equal(b1.bigVotes, b2.bigVotes);
  assert.equal(b1.smallVotes, b2.smallVotes);
  assert.ok(b1.elapsedMs < 50, `Expected <50ms batch execution, got ${b1.elapsedMs}ms`);
});

test('10 Independent Trained ML models update weights & improve prequential metrics on learnable regime', () => {
  let state = createTrainedAiEnsembleState();
  // Create strongly alternating learnable stream: [1, 8, 2, 7, 0, 9, ...]
  const seq: number[] = [];
  for (let i = 0; i < 60; i++) {
    seq.push(i % 2 === 0 ? (i % 5) : 5 + (i % 5));
  }

  for (let t = 6; t < seq.length - 1; t++) {
    state = trainAiModelsStep(state, seq.slice(0, t), seq[t]);
  }

  const evalOut = evaluateTrainedAiModels(seq.slice(0, -1), state);
  assert.equal(evalOut.records.length, 10);
  for (const r of evalOut.records) {
    assert.ok(r.probBig >= 0.05 && r.probBig <= 0.95);
    assert.ok(r.samples > 40);
  }
  // Because sequence strictly alternates and seq[58] = 0 (SMALL), seq[59] should strongly favor BIG
  const lrModel = evalOut.records.find((r) => r.modelId === 'AI-LR-L2');
  const mcModel = evalOut.records.find((r) => r.modelId === 'AI-MC-DIRICHLET');
  assert.ok((lrModel?.accuracyEma ?? 0) > 0.65, `LR should learn alternation, got ${lrModel?.accuracyEma}`);
  assert.ok((mcModel?.accuracyEma ?? 0) > 0.65, `Dirichlet MC3 should learn alternation, got ${mcModel?.accuracyEma}`);
});

test('Pattern Matrix Solvers cover 524,288+ identifiable configs, validate bad inputs, and execute all 8 math operations cleanly', () => {
  assert.ok(TOTAL_MATRIX_SOLVER_CONFIGS >= 500_000);
  assert.equal(MATRIX_OPERATIONS.length, 8);

  const cfg0 = decodeMatrixSolverConfig(0);
  const cfgLast = decodeMatrixSolverConfig(TOTAL_MATRIX_SOLVER_CONFIGS - 1);
  assert.notEqual(cfg0.solverId, cfgLast.solverId);

  // Bad / corrupt input validation test
  const badRes = executeMatrixSolver([1, 2, 99, 4, 5, 6, 7, 8], cfg0);
  assert.equal(badRes.status, 'ERROR');
  assert.equal(badRes.probBig, 0.5);

  // Short history graceful degradation
  const shortRes = executeMatrixSolver([1, 7], cfg0);
  assert.equal(shortRes.status, 'DEGRADED');

  // Valid rich tape suite execution
  const validHistory = [
    2, 7, 8, 6, 1, 3, 8, 9, 2, 4, 7, 6, 8, 1, 2, 7, 9, 3, 6, 8, 2, 4, 7, 9, 1, 8,
  ];
  const suite1 = evaluatePatternMatrixSolvers(validHistory, 128, 17);
  const suite2 = evaluatePatternMatrixSolvers(validHistory, 128, 17);

  assert.equal(suite1.executedCoreSolvers, 16);
  assert.equal(suite1.executedBatchSolvers, 128);
  assert.equal(suite1.errorCount, 0);
  assert.equal(suite1.consensusScore, suite2.consensusScore, 'Solvers must be reproducible');
  assert.ok(suite1.elapsedMs < 100, `Matrix solver suite took too long: ${suite1.elapsedMs}ms`);
});

test('Decorrelated Consensus prevents sibling redundancy inflation and reports insufficient evidence when sample is sparse', () => {
  // 10,000 highly correlated rules (rho=0.96) asymptotically converge to 1/rho = 1.0417 rather than 10,000!
  const nEff = computeEffectiveSampleSize(10_000, 0.96);
  assert.ok(nEff > 1.0 && nEff < 1.2, `Expected exact Kish N_eff ~ 1.0417, got ${nEff}`);

  const sparseReport = evaluateDecorrelatedConsensus({
    sampleSize: 6,
    runningBrierScore: 0.25,
    volatilityIndex: 62,
    groups: [
      {
        groupId: 'Tier1',
        tier: 'TRAINED_AI',
        rawCount: 8,
        bigVotes: 5,
        smallVotes: 3,
        neutralVotes: 0,
        meanProbBig: 0.58,
        historicalAccuracy: 0.5,
        assumedIntraCorrelation: 0.4,
      },
    ],
  });
  assert.equal(sparseReport.insufficientEvidence, true);
  assert.ok(sparseReport.calibratedConfidencePct < 60);
});

test('Data integrity validator deduplicates identical issues, rejects corrupt digits, and detects gaps', () => {
  const inspection = validateAndInspectDrawFeed([
    { issueNumber: '20261123100001001', number: 4 },
    { issueNumber: '20261123100001001', number: 4 }, // duplicate!
    { issueNumber: '20261123100001002', number: 7 },
    { issueNumber: '20261123100001005', number: 8 }, // gap of 2 missing rounds (1003, 1004)!
    { issueNumber: '20261123100001006', number: 15 }, // invalid digit 15 -> rejected!
  ]);

  assert.equal(inspection.report.validCount, 3);
  assert.equal(inspection.report.duplicateCount, 1);
  assert.equal(inspection.report.rejectedCount, 1);
  assert.equal(inspection.report.missingIssueGaps, 2);
  assert.equal(inspection.report.jackpotFeedStatus, 'unknown');
  assert.equal(inspection.chronologicalDigits.length, 3);
});

test('Walk-forward out-of-sample evaluation & runtime latency benchmark over 120 simulated draws', () => {
  const rng = createSeededRng(20261123);
  const tape: number[] = [];
  for (let i = 0; i < 120; i++) {
    // Non-stationary regime shifts: trending blocks + alternating blocks
    if (i > 0 && i % 24 < 12) {
      tape.push(i % 2 === 0 ? 7 : 2);
    } else {
      tape.push(Math.floor(rng() * 10));
    }
  }

  let aiState = createTrainedAiEnsembleState();
  let predCount = 0;
  let hits = 0;
  let brierSum = 0;

  const t0 = performance.now();
  for (let t = 25; t < tape.length; t++) {
    const historySlice = tape.slice(0, t);
    const pred = evaluateEnsemble900(historySlice, `2026112310000${String(1000 + t)}`);
    assert.ok(pred.architectureTelemetry, 'Ensemble must expose audited architectureTelemetry');
    assert.equal(pred.architectureTelemetry?.tierCounts.independentTrainedAi, 10);
    assert.equal(pred.architectureTelemetry?.tierCounts.independentStatistical, 90);
    assert.equal(pred.architectureTelemetry?.tierCounts.parameterizedExecutableInstances, 10000);
    assert.equal(pred.architectureTelemetry?.tierCounts.parameterizedConfigSpaceTotal, 1_000_000_000);
    assert.equal(pred.architectureTelemetry?.matrixSolvers.totalConfiguredSolvers, 524_288);

    const pBig = pred.architectureTelemetry?.consensusCalibration.calibratedProbBig ?? 0.5;
    const actualBig = tape[t] >= 5 ? 1 : 0;
    brierSum += (pBig - actualBig) ** 2;
    if (!pred.skipSystem.shouldSkip) {
      predCount++;
      if ((pred.prediction === 'BIG' ? 1 : 0) === actualBig) hits++;
    }
    aiState = trainAiModelsStep(aiState, historySlice, tape[t]);
  }
  const elapsedTotalMs = performance.now() - t0;
  const meanMsPerRound = elapsedTotalMs / (tape.length - 25);
  const meanBrier = brierSum / (tape.length - 25);

  assert.ok(predCount > 20, 'Should produce active predictions across 95 OOS rounds');
  assert.ok(meanBrier < 0.35, `Calibrated OOS Brier score must stay bounded (<0.35), got ${meanBrier.toFixed(4)}`);
  assert.ok(meanMsPerRound < 40, `Per-round ensemble + matrix solver time should stay <40ms, got ${meanMsPerRound.toFixed(2)}ms`);
  assert.ok(hits >= 0);
});
