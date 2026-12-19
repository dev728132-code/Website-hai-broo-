/**
 * Dedicated Background Web Worker for Historical Pattern Intelligence Indexing & Analysis.
 * Offloads multi-window pattern extraction, inverted bucket retrieval, similarity search,
 * concept drift detection, and 10-group consensus off the React UI thread.
 */

import {
  analyzePatternIntelligence,
  learnPatternStep,
  PagedPatternKnowledgeBase,
  type PatternIntelligenceReport,
} from '../engine/patternIntelligence';

export interface PatternWorkerRequest {
  requestId: number;
  type: 'INDEX_AND_ANALYZE';
  chronologicalDigits: number[];
  maxCapacity?: number;
}

export interface PatternWorkerResponse {
  requestId: number;
  ok: boolean;
  report?: PatternIntelligenceReport;
  error?: string;
}

const workerScope = globalThis as unknown as {
  onmessage: ((ev: MessageEvent<PatternWorkerRequest>) => void) | null;
  postMessage: (message: PatternWorkerResponse) => void;
};

let persistentKb = new PagedPatternKnowledgeBase();
let indexedPrefixSignature = '';
let indexedLength = 0;

function computeSignature(digits: readonly number[]): string {
  const n = digits.length;
  if (n === 0) return '0';
  const head = digits.slice(0, 6).join('');
  const tail = digits.slice(Math.max(0, n - 12)).join('');
  return `${n}:${head}:${tail}`;
}

function handleIndexAndAnalyze(req: PatternWorkerRequest): PatternWorkerResponse {
  const digits = Array.isArray(req.chronologicalDigits)
    ? req.chronologicalDigits.filter((d) => Number.isInteger(d) && d >= 0 && d <= 9)
    : [];

  // Incremental append optimization when new draws append onto existing tape prefix
  const prevPrefixLen = Math.min(indexedLength, digits.length);
  const canIncrement =
    indexedLength > 0 &&
    digits.length >= indexedLength &&
    computeSignature(digits.slice(0, prevPrefixLen)) === indexedPrefixSignature;

  if (!canIncrement) {
    persistentKb = new PagedPatternKnowledgeBase(req.maxCapacity);
    for (let t = 2; t < digits.length; t++) {
      learnPatternStep(persistentKb, digits.slice(0, t), digits[t]);
    }
  } else if (digits.length > indexedLength) {
    for (let t = Math.max(2, indexedLength); t < digits.length; t++) {
      learnPatternStep(persistentKb, digits.slice(0, t), digits[t]);
    }
  }

  indexedLength = digits.length;
  indexedPrefixSignature = computeSignature(digits);

  const report = analyzePatternIntelligence(persistentKb, digits, 'WORKER');
  return {
    requestId: req.requestId,
    ok: true,
    report,
  };
}

if (typeof workerScope.postMessage === 'function') {
  workerScope.onmessage = (event: MessageEvent<PatternWorkerRequest>) => {
    const req = event.data;
    if (!req || req.type !== 'INDEX_AND_ANALYZE') return;
    try {
      const response = handleIndexAndAnalyze(req);
      workerScope.postMessage(response);
    } catch (err) {
      workerScope.postMessage({
        requestId: req.requestId,
        ok: false,
        error: err instanceof Error ? err.message : 'Pattern worker execution error',
      });
    }
  };
}
