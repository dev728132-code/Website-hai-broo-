/**
 * Asynchronous client bridge to patternIntel.worker.ts with safe fallback when Web Workers
 * are unavailable (Node/SSR tests or restricted sandbox environments).
 */

import {
  analyzePatternIntelligence,
  learnPatternStep,
  PagedPatternKnowledgeBase,
  type PatternIntelligenceReport,
} from '../engine/patternIntelligence';
import type {
  PatternWorkerRequest,
  PatternWorkerResponse,
} from '../workers/patternIntel.worker';

export class PatternWorkerClient {
  private worker: Worker | null = null;
  private reqCounter = 0;
  private readonly pending = new Map<
    number,
    { resolve: (report: PatternIntelligenceReport) => void; reject: (err: Error) => void }
  >();

  constructor() {
    if (typeof window !== 'undefined' && typeof Worker !== 'undefined') {
      try {
        this.worker = new Worker(
          new URL('../workers/patternIntel.worker.ts', import.meta.url),
          { type: 'module' },
        );
        this.worker.onmessage = (ev: MessageEvent<PatternWorkerResponse>) => {
          const msg = ev.data;
          if (!msg) return;
          const entry = this.pending.get(msg.requestId);
          if (!entry) return;
          this.pending.delete(msg.requestId);
          if (msg.ok && msg.report) {
            entry.resolve(msg.report);
          } else {
            entry.reject(new Error(msg.error || 'Pattern worker failed'));
          }
        };
        this.worker.onerror = () => {
          // Reject in-flight requests cleanly and drop broken worker handle so fallback handles future calls
          for (const [, entry] of this.pending) {
            entry.reject(new Error('Pattern Web Worker encountered runtime error'));
          }
          this.pending.clear();
          this.dispose();
        };
      } catch {
        this.worker = null;
      }
    }
  }

  async analyzeAsync(chronologicalDigits: readonly number[]): Promise<PatternIntelligenceReport> {
    const cleanDigits = chronologicalDigits.filter((d) => Number.isInteger(d) && d >= 0 && d <= 9);

    if (this.worker) {
      const requestId = ++this.reqCounter;
      try {
        return await new Promise<PatternIntelligenceReport>((resolve, reject) => {
          this.pending.set(requestId, { resolve, reject });
          const payload: PatternWorkerRequest = {
            requestId,
            type: 'INDEX_AND_ANALYZE',
            chronologicalDigits: cleanDigits,
          };
          this.worker!.postMessage(payload);
        });
      } catch {
        // Fall through cleanly to local async compute if worker fails
      }
    }

    const kb = new PagedPatternKnowledgeBase();
    for (let t = 2; t < cleanDigits.length; t++) {
      learnPatternStep(kb, cleanDigits.slice(0, t), cleanDigits[t]);
    }
    return analyzePatternIntelligence(kb, cleanDigits, 'SYNC');
  }

  dispose(): void {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // ignore
      }
      this.worker = null;
    }
    this.pending.clear();
  }
}
