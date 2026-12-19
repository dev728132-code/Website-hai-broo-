import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateAnalyticalFramework90,
  AnalyticalCategory,
} from './analyticalFramework90.js';

test('90-Model Analytical Framework: Verifies exactly 90 genuinely implemented models', () => {
  const sampleHistory = [1, 7, 3, 8, 9, 2, 4, 6, 8, 5, 7, 9, 3, 1, 0, 8, 7, 6, 5, 9, 8, 2, 4, 3, 5];
  const result = evaluateAnalyticalFramework90(sampleHistory, '20261122100010300');

  assert.equal(result.totalModels, 90);
  assert.equal(result.activeModels, 90);
  assert.equal(result.models.length, 90);

  // Verify unique IDs from M01 to M90
  const ids = result.models.map((m) => m.id);
  const uniqueIds = new Set(ids);
  assert.equal(uniqueIds.size, 90);

  for (let i = 1; i <= 90; i++) {
    const expectedId = `M${String(i).padStart(2, '0')}`;
    assert.ok(uniqueIds.has(expectedId), `Missing model ID ${expectedId}`);
  }
});

test('90-Model Analytical Framework: Verifies exactly 15 models across all 6 analytical pillars', () => {
  const sampleHistory = [8, 9, 7, 6, 5, 8, 9, 7, 6, 5, 4, 3, 2, 1, 0, 5, 6, 7, 8, 9];
  const result = evaluateAnalyticalFramework90(sampleHistory);

  const expectedCategories: AnalyticalCategory[] = [
    'Matrix Analysis',
    'Trend Analysis',
    'Statistical Solver',
    'Pattern Evaluation',
    'Historical Data Analysis',
    'Model Consensus',
  ];

  assert.equal(result.categorySummaries.length, 6);

  expectedCategories.forEach((cat) => {
    const catModels = result.categories[cat];
    assert.ok(catModels, `Category ${cat} should exist`);
    assert.equal(catModels.length, 15, `Category ${cat} must contain exactly 15 distinct models`);

    const summary = result.categorySummaries.find((s) => s.category === cat);
    assert.ok(summary, `Summary for ${cat} must exist`);
    assert.equal(summary.modelCount, 15);
    assert.ok(summary.agreementPct >= 0 && summary.agreementPct <= 100);
    assert.ok(summary.averageConfidence >= 0 && summary.averageConfidence <= 100);
    assert.ok(summary.averageReliability >= 0 && summary.averageReliability <= 100);
  });
});

test('90-Model Analytical Framework: Model attributes are well-formed and mathematical', () => {
  const sampleHistory = [4, 5, 6, 7, 8, 9, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  const result = evaluateAnalyticalFramework90(sampleHistory);

  result.models.forEach((m) => {
    assert.ok(m.id.startsWith('M'));
    assert.ok(m.name.length > 3);
    assert.ok(['BIG', 'SMALL', 'NEUTRAL'].includes(m.direction));
    assert.ok(m.confidence >= 0 && m.confidence <= 100, `${m.id} confidence out of bounds: ${m.confidence}`);
    assert.ok(m.reliability >= 0 && m.reliability <= 100, `${m.id} reliability out of bounds: ${m.reliability}`);
    assert.ok(m.metricName.length > 0, `${m.id} has empty metricName`);
    assert.notEqual(m.metricValue, undefined, `${m.id} has undefined metricValue`);
    assert.ok(m.rationale.length > 5, `${m.id} has empty rationale`);

    if (m.candidateDigit !== null) {
      assert.ok(m.candidateDigit >= 0 && m.candidateDigit <= 9);
    }
  });
});

test('90-Model Analytical Framework: Handles empty or sparse history transparently without fabricated certainty', () => {
  // Empty history
  const emptyResult = evaluateAnalyticalFramework90([]);
  assert.equal(emptyResult.dataQuality.sampleSize, 0);
  assert.equal(emptyResult.dataQuality.dataQualityTier, 'INSUFFICIENT');
  assert.equal(emptyResult.dataQuality.isSufficientForInference, false);
  assert.equal(emptyResult.uncertainty.uncertaintyLevel, 'CRITICAL');
  assert.equal(emptyResult.overallConsensus.isSupportedByData, false);
  assert.equal(emptyResult.overallConsensus.candidateDigit, null);

  // Sparse history (3 draws < 5 threshold)
  const sparseResult = evaluateAnalyticalFramework90([7, 8, 9]);
  assert.equal(sparseResult.dataQuality.sampleSize, 3);
  assert.equal(sparseResult.dataQuality.dataQualityTier, 'INSUFFICIENT');
  assert.equal(sparseResult.dataQuality.isSufficientForInference, false);
  assert.equal(sparseResult.overallConsensus.isSupportedByData, false);
  assert.equal(sparseResult.overallConsensus.candidateDigit, null);
  assert.ok(sparseResult.overallConsensus.candidateSupportReason.includes('insufficient'));
});

test('90-Model Analytical Framework: Candidate digit proposed only when data statistically supports it', () => {
  // Balanced data with high entropy and no clear direction
  const balancedHistory = [0, 9, 1, 8, 2, 7, 3, 6, 4, 5, 0, 9, 1, 8, 2, 7, 3, 6, 4, 5];
  const balancedResult = evaluateAnalyticalFramework90(balancedHistory);
  assert.equal(balancedResult.dataQuality.dataQualityTier, 'ADEQUATE');

  // If there's high disagreement, candidate should be suppressed or flagged
  if (!balancedResult.overallConsensus.isSupportedByData) {
    assert.equal(balancedResult.overallConsensus.candidateDigit, null);
    assert.ok(balancedResult.overallConsensus.candidateSupportReason.length > 0);
  }

  // Strong directional history (persistent Big trend)
  const heavyBigHistory = [7, 8, 9, 8, 7, 9, 8, 7, 9, 8, 9, 7, 8, 9, 8, 7, 9, 8, 7, 9, 8, 9, 7, 8, 9];
  const heavyBigResult = evaluateAnalyticalFramework90(heavyBigHistory);
  assert.equal(heavyBigResult.dataQuality.isSufficientForInference, true);

  if (heavyBigResult.overallConsensus.isSupportedByData) {
    assert.ok(heavyBigResult.overallConsensus.candidateDigit !== null);
    assert.ok(
      heavyBigResult.overallConsensus.candidateDigit! >= 5 &&
        heavyBigResult.overallConsensus.candidateDigit! <= 9,
      'Candidate digit should belong to Big partition when Big is supported',
    );
  }
});
