/**
 * Internal Diagnostic Logger for AERIX AI Quantum Engine.
 * Provides console debugging audit trails without modifying user-facing UI.
 */

export interface RoundDiagnosticParams {
  currentTargetRoundId: string;
  latestVerifiedIssue: string;
  latestVerifiedNum: number;
  latestVerifiedFamily: 'BIG' | 'SMALL';
  newDataReceived: boolean;
  isStaleOrDuplicated: boolean;
  historyCount: number;
  feedSource: string;
}

export interface PredictionDiagnosticParams {
  targetPeriodId: string;
  prediction: 'BIG' | 'SMALL';
  predNum: number;
  predNum2: number;
  bigVotes: number;
  smallVotes: number;
  energy: number;
  signalTier: string;
  source: 'calculated' | 'cached_memory' | 'cached_localstorage';
}

export interface NotificationDiagnosticParams {
  issueNumber: string;
  actualNum: number;
  actualFamily: 'BIG' | 'SMALL';
  predictedFamily: 'BIG' | 'SMALL';
  predictedNum: number;
  predictedNum2: number;
  outcome: 'win' | 'loss' | 'jackpot';
  isJackpot: boolean;
  streak: number;
  triggerReason: string;
}

export function logDiagnosticRoundCheck(params: RoundDiagnosticParams): void {
  const time = new Date().toISOString().slice(11, 19);
  console.log(
    `%c[AERIX DIAGNOSTICS ${time}] %cROUND CHECK`,
    'color: #38bdf8; font-weight: bold;',
    'color: #a5f3fc; font-weight: bold;',
    {
      currentActiveTargetRound: params.currentTargetRoundId,
      latestVerifiedIssue: params.latestVerifiedIssue,
      latestVerifiedResult: `${params.latestVerifiedNum} (${params.latestVerifiedFamily})`,
      freshDataReceived: params.newDataReceived,
      staleOrDuplicate: params.isStaleOrDuplicated,
      availableDrawTapeCount: params.historyCount,
      feedSource: params.feedSource,
    },
  );
}

export function logDiagnosticPredictionUpdate(params: PredictionDiagnosticParams): void {
  const time = new Date().toISOString().slice(11, 19);
  console.log(
    `%c[AERIX DIAGNOSTICS ${time}] %cPREDICTION UPDATE`,
    'color: #38bdf8; font-weight: bold;',
    'color: #34d399; font-weight: bold;',
    {
      targetRound: params.targetPeriodId,
      verdict: params.prediction,
      primaryNumber: params.predNum,
      oppositeNumber: params.predNum2,
      modelVotes: `${params.bigVotes} BIG vs ${params.smallVotes} SMALL (10,000 Total)`,
      confidenceEnergy: `${params.energy}/100`,
      signalTier: params.signalTier,
      engineState: params.source,
    },
  );
}

export function logDiagnosticNotification(params: NotificationDiagnosticParams): void {
  const time = new Date().toISOString().slice(11, 19);
  const color =
    params.outcome === 'jackpot'
      ? 'color: #fbbf24; font-weight: bold;'
      : params.outcome === 'win'
        ? 'color: #34d399; font-weight: bold;'
        : 'color: #f43f5e; font-weight: bold;';

  console.log(
    `%c[AERIX DIAGNOSTICS ${time}] %cSETTLEMENT NOTIFICATION: ${params.outcome.toUpperCase()}`,
    'color: #38bdf8; font-weight: bold;',
    color,
    {
      roundSettled: params.issueNumber,
      actualResult: `${params.actualNum} (${params.actualFamily})`,
      prediction: `${params.predictedFamily} [${params.predictedNum}, ${params.predictedNum2}]`,
      matchedDirectExactNumber: params.actualNum === params.predictedNum,
      matchedOppositeNumber: params.actualNum === params.predictedNum2,
      matchedSize: params.actualFamily === params.predictedFamily,
      verifiedJackpot: params.isJackpot,
      consecutiveStreak: params.streak,
      triggerReason: params.triggerReason,
    },
  );
}

export function logDiagnosticRepetitionCheck(
  prevPeriod: string,
  currentPeriod: string,
  prevPred: string,
  currentPred: string,
  historyCount: number,
): void {
  if (prevPeriod && currentPeriod === prevPeriod) {
    console.warn(
      `%c[AERIX DIAGNOSTICS] STALE PERIOD DETECTED: Target period ${currentPeriod} has not advanced. Waiting for clock minute boundary or fresh draw sync.`,
      'color: #f59e0b; font-weight: bold;',
    );
  } else if (prevPred && currentPred === prevPred && historyCount < 10) {
    console.info(
      `%c[AERIX DIAGNOSTICS] UNCERTAIN PATTERN: Prediction repeated (${currentPred}) due to small sample tape (${historyCount} draws). Awaiting more draws.`,
      'color: #94a3b8;',
    );
  }
}
