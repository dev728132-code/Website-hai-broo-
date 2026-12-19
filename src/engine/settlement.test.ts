import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySettledRound,
  computeHistoryStats,
  settleChronologicalRounds,
  type OfficialDrawItem,
} from './settlement';
import { evaluateEnsemble900, type Ensemble900Result } from './ensemble900';

function makeMockPredictor(fixedPred: {
  prediction: 'BIG' | 'SMALL';
  predNum: number;
  predNum2: number;
  shouldSkip?: boolean;
}): (nums: number[]) => Ensemble900Result {
  return (nums: number[]) => {
    const base = evaluateEnsemble900(nums);
    return {
      ...base,
      prediction: fixedPred.prediction,
      predNum: fixedPred.predNum,
      predNum2: fixedPred.predNum2,
      displayPredNum: fixedPred.shouldSkip ? null : fixedPred.predNum,
      displayPredNum2: fixedPred.shouldSkip ? null : fixedPred.predNum2,
      energy: 78,
      skipSystem: {
        ...base.skipSystem,
        shouldSkip: Boolean(fixedPred.shouldSkip),
        action: fixedPred.shouldSkip ? 'SKIP' : 'TRADE',
      },
    };
  };
}

test('Critical Bug Fix: 3, 4, or 5 consecutive side-only wins NEVER trigger jackpot without exact digit match or authoritative verification', () => {
  const predictor = makeMockPredictor({ prediction: 'BIG', predNum: 7, predNum2: 9, shouldSkip: false });

  const drawsNewestFirst: OfficialDrawItem[] = [
    { issueNumber: '20261121100001005', number: 8 }, // side-only win 5
    { issueNumber: '20261121100001004', number: 6 }, // side-only win 4
    { issueNumber: '20261121100001003', number: 8 }, // side-only win 3
    { issueNumber: '20261121100001002', number: 5 }, // side-only win 2
    { issueNumber: '20261121100001001', number: 6 }, // side-only win 1
    { issueNumber: '20261121100001000', number: 2 },
    { issueNumber: '20261121100000999', number: 6 },
    { issueNumber: '20261121100000998', number: 1 },
    { issueNumber: '20261121100000997', number: 8 },
    { issueNumber: '20261121100000996', number: 3 },
  ];

  const settled = settleChronologicalRounds(
    drawsNewestFirst,
    '20261121100001000',
    '',
    predictor,
  );

  const asc = settled.entriesNewestFirst.slice().reverse();
  assert.equal(asc.length, 5);

  for (let idx = 0; idx < asc.length; idx++) {
    assert.equal(asc[idx].outcome, 'win', `round ${idx + 1} even at streak=${idx + 1} must be win, NOT fake jackpot`);
    assert.equal(asc[idx].win, true);
    assert.equal(asc[idx].jackpot, false);
    assert.equal(asc[idx].jackpotStatus, 'unknown');
    assert.equal(asc[idx].streakAtSettle, idx + 1);
  }

  const summary = computeHistoryStats(settled.entriesNewestFirst);
  assert.equal(summary.total, 5);
  assert.equal(summary.wins, 5);
  assert.equal(summary.normalWins, 5);
  assert.equal(summary.jackpots, 0);
  assert.equal(summary.unknownJackpotRounds, 5);
  assert.equal(summary.currentStreak, 5);
  assert.equal(summary.bestStreak, 5);
});

test('Authoritative jackpotVerified=true classifies a winning round as jackpot even at streak 1 or 2', () => {
  const predictor = makeMockPredictor({ prediction: 'BIG', predNum: 7, predNum2: 8, shouldSkip: false });

  const drawsNewestFirst: OfficialDrawItem[] = [
    { issueNumber: '20261121100001502', number: 8, jackpotVerified: false, jackpotSource: 'official-prize-tier' }, // win (explicit jackpotVerified=false)
    { issueNumber: '20261121100001501', number: 7, jackpotVerified: true, jackpotSource: 'official-prize-tier' }, // streak 1 verified jackpot!
    { issueNumber: '20261121100001500', number: 2 },
    { issueNumber: '20261121100001499', number: 6 },
    { issueNumber: '20261121100001498', number: 4 },
    { issueNumber: '20261121100001497', number: 8 },
    { issueNumber: '20261121100001496', number: 1 },
  ];

  const settled = settleChronologicalRounds(
    drawsNewestFirst,
    '20261121100001500',
    '',
    predictor,
  );

  const asc = settled.entriesNewestFirst.slice().reverse();
  assert.equal(asc.length, 2);

  assert.equal(asc[0].outcome, 'jackpot');
  assert.equal(asc[0].jackpot, true);
  assert.equal(asc[0].jackpotStatus, 'verified');
  assert.equal(asc[0].streakAtSettle, 1);

  assert.equal(asc[1].outcome, 'win');
  assert.equal(asc[1].jackpot, false);
  assert.equal(asc[1].jackpotStatus, 'none');
  assert.equal(asc[1].streakAtSettle, 2);

  const summary = computeHistoryStats(settled.entriesNewestFirst);
  assert.equal(summary.jackpots, 1);
  assert.equal(summary.normalWins, 1);
  assert.equal(summary.wins, 2);
});

test('A losing round with jackpotVerified=true NEVER displays as jackpot and yields loss', () => {
  const res = classifySettledRound({
    prediction: 'BIG',
    predNum: 7,
    predNum2: 8,
    actualNum: 2,
    jackpotVerified: true,
    jackpotSource: 'official-prize-tier',
    officialVerified: true,
    prevWinStreak: 4,
  });

  assert.equal(res.outcome, 'loss');
  assert.equal(res.win, false);
  assert.equal(res.jackpot, false);
  assert.equal(res.nextWinStreak, 0);
  assert.equal(res.exactNumberMatch, false);
});

test('Exact Number Matching elevates verified non-skipped rounds (BIG_SMALL & COLOR) to JACKPOT while skipped/unverified/partial remain guarded', () => {
  // Exact match on primary digit -> JACKPOT
  const hitPrimary = classifySettledRound({
    prediction: 'BIG',
    predNum: 7,
    predNum2: 3,
    actualNum: 7,
    officialVerified: true,
  });
  assert.equal(hitPrimary.exactNumberMatch, true);
  assert.equal(hitPrimary.matchedPred1, true);
  assert.equal(hitPrimary.matchedPred2, false);
  assert.equal(hitPrimary.outcome, 'jackpot');
  assert.equal(hitPrimary.jackpot, true);
  assert.equal(hitPrimary.jackpotStatus, 'verified');
  assert.equal(hitPrimary.jackpotSource, 'exact-primary-digit-match');

  // Exact match on secondary/companion digit -> JACKPOT
  const hitSecondary = classifySettledRound({
    prediction: 'BIG',
    predNum: 7,
    predNum2: 3,
    actualNum: 3,
    officialVerified: true,
  });
  assert.equal(hitSecondary.exactNumberMatch, true);
  assert.equal(hitSecondary.matchedPred1, false);
  assert.equal(hitSecondary.matchedPred2, true);
  assert.equal(hitSecondary.win, true);
  assert.equal(hitSecondary.outcome, 'jackpot');
  assert.equal(hitSecondary.jackpot, true);
  assert.equal(hitSecondary.jackpotStatus, 'verified');
  assert.equal(hitSecondary.jackpotSource, 'exact-companion-digit-match');

  // Exact match on COLOR market round -> JACKPOT
  const hitColor = classifySettledRound({
    prediction: 'SMALL',
    predNum: 4,
    predNum2: 2,
    actualNum: 2,
    marketType: 'COLOR',
    colorPrediction: 'RED',
    officialVerified: true,
  });
  assert.equal(hitColor.exactNumberMatch, true);
  assert.equal(hitColor.outcome, 'jackpot');
  assert.equal(hitColor.jackpot, true);
  assert.equal(hitColor.jackpotStatus, 'verified');

  // Side-only match (partial match: predicted BIG [7,9], actual BIG [6]) must stay normal WIN, NOT jackpot or exact match!
  const partialSideOnly = classifySettledRound({
    prediction: 'BIG',
    predNum: 7,
    predNum2: 9,
    actualNum: 6,
    officialVerified: true,
  });
  assert.equal(partialSideOnly.win, true);
  assert.equal(partialSideOnly.outcome, 'win');
  assert.equal(partialSideOnly.jackpot, false);
  assert.equal(partialSideOnly.exactNumberMatch, false);
  assert.equal(partialSideOnly.matchedPred1, false);
  assert.equal(partialSideOnly.matchedPred2, false);

  // Skipped or unverified official result must NEVER trigger exact match or jackpot
  const skippedCase = classifySettledRound({
    prediction: 'BIG',
    predNum: 7,
    predNum2: 9,
    actualNum: 7,
    skipped: true,
    officialVerified: true,
  });
  assert.equal(skippedCase.outcome, 'skipped');
  assert.equal(skippedCase.jackpot, false);
  assert.equal(skippedCase.exactNumberMatch, false);
  assert.equal(skippedCase.matchedPred1, false);

  const unverifiedCase = classifySettledRound({
    prediction: 'BIG',
    predNum: 7,
    predNum2: 9,
    actualNum: 7,
    skipped: false,
    officialVerified: false,
  });
  assert.equal(unverifiedCase.jackpotStatus, 'pending');
  assert.equal(unverifiedCase.jackpot, false);
  assert.equal(unverifiedCase.exactNumberMatch, false);
  assert.equal(unverifiedCase.matchedPred1, false);
});

test('Skipped rounds settle strictly as outcome=skipped, preserve streak, and never appear as win/loss/jackpot', () => {
  let step = 0;
  const predictor = (nums: number[]): Ensemble900Result => {
    step++;
    const base = evaluateEnsemble900(nums);
    const shouldSkip = step === 3;
    return {
      ...base,
      prediction: 'BIG',
      predNum: 7,
      predNum2: 9,
      displayPredNum: shouldSkip ? null : 7,
      displayPredNum2: shouldSkip ? null : 9,
      energy: 74,
      skipSystem: {
        ...base.skipSystem,
        shouldSkip,
        action: shouldSkip ? 'SKIP' : 'TRADE',
      },
    };
  };

  const drawsNewestFirst: OfficialDrawItem[] = [
    { issueNumber: '20261121100003004', number: 8 }, // side-only win 3 (streak 3 stays normal win!)
    { issueNumber: '20261121100003003', number: 1 }, // skipped
    { issueNumber: '20261121100003002', number: 5 }, // side-only win 2
    { issueNumber: '20261121100003001', number: 6 }, // side-only win 1
    { issueNumber: '20261121100003000', number: 4 },
    { issueNumber: '20261121100002999', number: 7 },
    { issueNumber: '20261121100002998', number: 2 },
    { issueNumber: '20261121100002997', number: 8 },
    { issueNumber: '20261121100002996', number: 3 },
  ];

  const settled = settleChronologicalRounds(
    drawsNewestFirst,
    '20261121100003000',
    '',
    predictor,
  );

  const asc = settled.entriesNewestFirst.slice().reverse();
  assert.equal(asc.length, 4);
  assert.equal(asc[0].outcome, 'win');
  assert.equal(asc[1].outcome, 'win');
  assert.equal(asc[2].outcome, 'skipped');
  assert.equal(asc[2].skipped, true);
  assert.equal(asc[2].streakAtSettle, 2);
  assert.equal(asc[3].outcome, 'win');
  assert.equal(asc[3].streakAtSettle, 3);
  assert.equal(asc[3].jackpot, false);

  const summary = computeHistoryStats(settled.entriesNewestFirst);
  assert.equal(summary.total, 3);
  assert.equal(summary.wins, 3);
  assert.equal(summary.jackpots, 0);
  assert.equal(summary.skipped, 1);
  assert.equal(summary.currentStreak, 3);
});

test('settleChronologicalRounds trains nextLearnerState and classifies exact digit hit as jackpot in live settlement', () => {
  const drawsNewestFirst: OfficialDrawItem[] = [
    { issueNumber: '20261122100005005', number: 2 },
    { issueNumber: '20261122100005004', number: 8 },
    { issueNumber: '20261122100005003', number: 9 }, // exact predNum2 match -> JACKPOT!
    { issueNumber: '20261122100005002', number: 8 }, // side-only win
    { issueNumber: '20261122100005001', number: 6 }, // side-only win
    { issueNumber: '20261122100005000', number: 1 },
    { issueNumber: '20261122100004999', number: 7 },
    { issueNumber: '20261122100004998', number: 2 },
    { issueNumber: '20261122100004997', number: 8 },
    { issueNumber: '20261122100004996', number: 3 },
    { issueNumber: '20261122100004995', number: 6 },
    { issueNumber: '20261122100004994', number: 4 },
  ];

  let step = 0;
  const predictor = (nums: number[]): Ensemble900Result => {
    step++;
    const base = evaluateEnsemble900(nums);
    if (step === 5) {
      return {
        ...base,
        prediction: 'BIG',
        predNum: 7,
        predNum2: 9,
        skipSystem: { ...base.skipSystem, shouldSkip: true, action: 'SKIP' },
      };
    }
    return {
      ...base,
      prediction: 'BIG',
      predNum: 7,
      predNum2: 9,
      skipSystem: { ...base.skipSystem, shouldSkip: false, action: 'TRADE' },
    };
  };

  const settled = settleChronologicalRounds(
    drawsNewestFirst,
    '20261122100005000',
    '',
    predictor,
  );

  const asc = settled.entriesNewestFirst.slice().reverse();
  assert.equal(asc[2].issueNumber, '20261122100005003');
  assert.equal(asc[2].outcome, 'jackpot');
  assert.equal(asc[2].jackpot, true);
  assert.equal(asc[2].exactNumberMatch, true);
  assert.equal(asc[2].jackpotStatus, 'verified');

  assert.ok(settled.nextLearnerState.learningEpochs >= 6);
  assert.equal(settled.nextLearnerState.winLessons, 2);
  assert.equal(settled.nextLearnerState.jackpotLessons, 1);
  assert.equal(settled.nextLearnerState.lossLessons, 1);
  assert.ok(settled.nextLearnerState.shadowLessons >= 1);
  assert.ok((settled.nextLearnerState.trainedAiState?.samples[0] ?? 0) >= 6);
});
