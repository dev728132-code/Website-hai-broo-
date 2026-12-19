export interface GeminiAnalysisState {
  status: 'IDLE' | 'LOADING' | 'READY' | 'UNCONFIGURED' | 'ERROR';
  model: 'gemini-4-hydrogen';
  periodId: string;
  direction?: 'BIG' | 'SMALL' | 'SKIP';
  primaryDigit?: number;
  secondaryDigit?: number;
  confidence?: number;
  reasoning?: string;
  error?: string;
}

export interface GeminiAnalyzePayload {
  periodId: string;
  recentDraws: number[];
  ensembleSummary: {
    prediction: 'BIG' | 'SMALL';
    bigVotes: number;
    smallVotes: number;
    energy: number;
    volatilityIndex: number;
    shouldSkip: boolean;
    regime: string;
    predNum: number;
    predNum2: number;
  };
  recovery?: {
    level: number;
    mode: string;
    trendOrientation: string;
    reason: string;
  };
  framework90Summary?: {
    dominantDirection: 'BIG' | 'SMALL' | 'NEUTRAL';
    agreementPct: number;
    entropyBits: number;
    uncertaintyLevel: string;
    bigVotes?: number;
    smallVotes?: number;
    neutralVotes?: number;
  };
  learningSummary?: {
    learningEpochs: number;
    winLessons: number;
    jackpotLessons: number;
    lossLessons: number;
    topFamily: string;
    topFamilyAccuracyPct: number;
    weakestFamily: string;
    learnedPatternBias: number;
    topAnalyticalIds: string[];
    recentAdaptationNote: string;
  };
}

const geminiRoundCache = new Map<string, GeminiAnalysisState>();

export function getCachedGeminiAnalysis(periodId: string): GeminiAnalysisState | null {
  return geminiRoundCache.get(periodId) ?? null;
}

export async function analyzeRoundWithGemini(
  payload: GeminiAnalyzePayload,
): Promise<GeminiAnalysisState> {
  const cleanPeriod = String(payload.periodId ?? '').trim();
  if (!cleanPeriod) {
    return {
      status: 'IDLE',
      model: 'gemini-4-hydrogen',
      periodId: '',
    };
  }

  const cached = geminiRoundCache.get(cleanPeriod);
  if (cached && (cached.status === 'READY' || cached.status === 'UNCONFIGURED')) {
    return cached;
  }

  try {
    const resp = await fetch('/api/gemini/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await resp.json()) as {
      ok?: boolean;
      configured?: boolean;
      model?: string;
      direction?: 'BIG' | 'SMALL' | 'SKIP';
      primaryDigit?: number;
      secondaryDigit?: number;
      confidence?: number;
      reasoning?: string;
      error?: string;
    };

    if (resp.status === 503 || data.configured === false) {
      const state: GeminiAnalysisState = {
        status: 'UNCONFIGURED',
        model: 'gemini-4-hydrogen',
        periodId: cleanPeriod,
        error: data.error || 'Server GEMINI_API_KEY not configured.',
      };
      geminiRoundCache.set(cleanPeriod, state);
      return state;
    }

    if (!resp.ok || !data.ok) {
      return {
        status: 'ERROR',
        model: 'gemini-4-hydrogen',
        periodId: cleanPeriod,
        error: data.error || `HTTP ${resp.status}`,
      };
    }

    const readyState: GeminiAnalysisState = {
      status: 'READY',
      model: 'gemini-4-hydrogen',
      periodId: cleanPeriod,
      direction: data.direction,
      primaryDigit: typeof data.primaryDigit === 'number' ? data.primaryDigit : undefined,
      secondaryDigit: typeof data.secondaryDigit === 'number' ? data.secondaryDigit : undefined,
      confidence: typeof data.confidence === 'number' ? data.confidence : undefined,
      reasoning: data.reasoning,
    };
    geminiRoundCache.set(cleanPeriod, readyState);
    if (geminiRoundCache.size > 60) {
      const oldest = geminiRoundCache.keys().next().value;
      if (oldest) geminiRoundCache.delete(oldest);
    }
    return readyState;
  } catch (err) {
    return {
      status: 'ERROR',
      model: 'gemini-4-hydrogen',
      periodId: cleanPeriod,
      error: err instanceof Error ? err.message : 'Unable to reach server AI endpoint',
    };
  }
}
