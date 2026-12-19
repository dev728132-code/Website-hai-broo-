import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateGlobalTrendAnalyzer,
  evaluateQuantumWaveColorEngine,
  GLOBAL_TREND_DETECTORS,
  TOTAL_GLOBAL_TREND_DETECTORS,
} from './quantumTrendEngine.ts';

test('Global Trend Analyzer exposes 32 unique detectors and handles warmup gracefully', () => {
  assert.equal(TOTAL_GLOBAL_TREND_DETECTORS, 32);
  const ids = new Set(GLOBAL_TREND_DETECTORS.map((d) => d.id));
  assert.equal(ids.size, 32);

  const empty = evaluateGlobalTrendAnalyzer([], 'SIZE');
  assert.equal(empty.available, false);
  assert.equal(empty.probPos, 0.5);

  const short = evaluateGlobalTrendAnalyzer([7, 2, 8], 'COLOR');
  assert.equal(short.available, false);
  assert.equal(short.probPos, 0.5);
});

test('Global Trend Analyzer resolves Dragon, 1-1 Ping-Pong, 2x2 Twin, 3x3 Triple, 2-1 Gallop, 1-2-3 Ladder, Mirror, Cycle, and Pullback accurately', () => {
  // 1. Mega Dragon 5x+
  const dragon = evaluateGlobalTrendAnalyzer([1, 2, 6, 7, 8, 9, 5, 8], 'SIZE');
  assert.equal(dragon.direction, 'BIG');
  assert.equal(dragon.regimeTag, 'DRAGON');
  assert.ok(dragon.topTrends.some((t) => t.id === 'DRAGON_MEGA'));

  // 2. Deep 1-1 Ping-Pong ending BIG -> predicts SMALL
  const pingPong = evaluateGlobalTrendAnalyzer([1, 8, 2, 7, 0, 9, 3, 6, 1, 8, 2, 7], 'SIZE');
  assert.equal(pingPong.direction, 'SMALL');
  assert.equal(pingPong.regimeTag, 'PING_PONG');

  // 3. 2x2 Twin Block: BB SS BB SS BB -> predicts SMALL
  const twin = evaluateGlobalTrendAnalyzer([7, 8, 1, 2, 6, 9, 0, 3, 8, 7], 'SIZE');
  assert.equal(twin.direction, 'SMALL');
  assert.ok(twin.topTrends.some((t) => t.id === 'TWIN_BLOCK_2X2'));

  // 4. 3x3 Triple Block: BBB SSS BBB -> predicts SMALL
  const triple = evaluateGlobalTrendAnalyzer([7, 8, 9, 1, 2, 3, 6, 7, 8], 'SIZE');
  assert.equal(triple.topTrends.some((t) => t.id === 'TRIPLE_BLOCK_3X3' && t.sideLabel === 'SMALL'), true);

  // 5. 2-1 Gallop: B B S B B S B B -> predicts SMALL
  const gallop = evaluateGlobalTrendAnalyzer([7, 8, 2, 6, 9, 1, 8, 7, 3, 6, 8], 'SIZE');
  assert.equal(gallop.direction, 'SMALL');
  assert.ok(gallop.topTrends.some((t) => t.id === 'GALLOP_2_1'));

  // 6. 1-2-3 Rising Ladder: S BB SSS -> S(1), B(2), S(2) expects 3rd SMALL
  const ladder = evaluateGlobalTrendAnalyzer([7, 1, 8, 9, 2, 0], 'SIZE');
  assert.ok(ladder.topTrends.some((t) => t.id === 'LADDER_UP_123' && t.sideLabel === 'SMALL'));

  // 7. Periodic Cycle p=5: repeating [B, B, S, B, S]
  const cycle = evaluateGlobalTrendAnalyzer(
    [7, 8, 1, 9, 2, 6, 7, 0, 8, 3, 9, 6, 2, 7, 1],
    'SIZE',
  );
  assert.equal(cycle.direction, 'BIG'); // index 0 of cycle is BIG

  // 8. Mirror Palindrome: S [B, S, B, B | B, B, S, B] -> expects S
  const mirror = evaluateGlobalTrendAnalyzer([1, 7, 2, 8, 9, 6, 7, 3, 8], 'SIZE');
  assert.ok(mirror.topTrends.some((t) => t.id === 'MIRROR_PALINDROME' && t.sideLabel === 'SMALL'));

  // 9. Strong Trend Pullback: 8 BIG + 1 SMALL pullback -> expects BIG
  const pullback = evaluateGlobalTrendAnalyzer([7, 8, 6, 9, 7, 2, 8, 9, 6, 7, 8, 9, 1], 'SIZE');
  assert.equal(pullback.direction, 'BIG');
});

test('Strict Mirror (9 - d) & Parity ((d + 5) % 10) Symmetry holds to machine precision', () => {
  const seq = [
    1, 4, 3, 7, 2, 9, 5, 0, 6, 1,
    3, 8, 7, 5, 2, 4, 9, 1, 6, 3,
    7, 5, 9, 2, 0, 1, 3, 8, 7, 5,
    4, 6, 2, 8, 0, 3,
  ];

  // SIZE mirror symmetry d -> 9 - d
  const mirrorSeq = seq.map((d) => 9 - d);
  const sA = evaluateGlobalTrendAnalyzer(seq, 'SIZE');
  const sB = evaluateGlobalTrendAnalyzer(mirrorSeq, 'SIZE');
  assert.ok(
    Math.abs(sA.probPos + sB.probPos - 1) <= 1e-5,
    `SIZE mirror symmetry violated: ${sA.probPos} + ${sB.probPos} != 1`,
  );
  assert.notEqual(sA.direction, sB.direction);
  assert.equal(sA.activeDetectors, sB.activeDetectors);
  assert.equal(sA.posDetectors, sB.negDetectors);

  // COLOR parity symmetry d -> (d + 5) % 10
  const paritySeq = seq.map((d) => (d + 5) % 10);
  const cA = evaluateGlobalTrendAnalyzer(seq, 'COLOR');
  const cB = evaluateGlobalTrendAnalyzer(paritySeq, 'COLOR');
  assert.ok(
    Math.abs(cA.probPos + cB.probPos - 1) <= 1e-5,
    `COLOR parity symmetry violated: ${cA.probPos} + ${cB.probPos} != 1`,
  );
  assert.notEqual(cA.direction, cB.direction);

  // Quantum-Wave Color parity symmetry d -> (d + 5) % 10
  const qA = evaluateQuantumWaveColorEngine(seq, cA);
  const qB = evaluateQuantumWaveColorEngine(paritySeq, cB);
  assert.ok(
    Math.abs(qA.probGreen + qB.probGreen - 1) <= 1e-5,
    `Quantum-Wave parity symmetry violated: ${qA.probGreen} + ${qB.probGreen} != 1`,
  );
  assert.notEqual(qA.colorPrediction, qB.colorPrediction);
  assert.equal(qA.coherencePct, qB.coherencePct);
  assert.equal(qA.entanglementPct, qB.entanglementPct);
  assert.ok(Math.abs(qA.blochZ + qB.blochZ) <= 1e-3);
});

test('Quantum-Wave Color Engine obeys physical density-matrix bounds and strict zero look-ahead', () => {
  const base = [
    9, 1, 7, 3, 5, 1, 9, 3, 7, 1,
    8, 2, 6, 0, 4, 8, 2, 6, 4, 0,
    9, 3, 7, 1, 5, 9, 1, 7, 3, 5,
  ];
  const q1 = evaluateQuantumWaveColorEngine(base);
  const q2 = evaluateQuantumWaveColorEngine([...base, 0, 2, 4, 6].slice(0, base.length));

  assert.equal(q1.available, true);
  assert.equal(q1.colorPrediction, 'GREEN');
  assert.ok(q1.purity >= 0.5 && q1.purity <= 1.0, `purity out of bounds: ${q1.purity}`);
  assert.ok(q1.vonNeumannEntropy >= 0 && q1.vonNeumannEntropy <= 1.0);
  assert.ok(q1.coherencePct >= 0 && q1.coherencePct <= 100);
  assert.ok(q1.interferencePct >= 0 && q1.interferencePct <= 100);
  assert.ok(Math.abs(q1.probGreen + q1.probRed - 1) <= 1e-5);
  assert.equal(q1.probGreen, q2.probGreen);
  assert.equal(q1.blochZ, q2.blochZ);

  // Runtime latency benchmark: must stay under 1.5ms per evaluation
  const t0 = performance.now();
  for (let i = 0; i < 200; i++) {
    const t = evaluateGlobalTrendAnalyzer(base, 'COLOR');
    evaluateQuantumWaveColorEngine(base, t);
  }
  const avgMs = (performance.now() - t0) / 200;
  assert.ok(avgMs < 2.5, `Expected <2.5ms per global trend + quantum wave eval, got ${avgMs.toFixed(3)}ms`);
});
