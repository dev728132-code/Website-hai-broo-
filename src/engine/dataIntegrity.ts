/**
 * AERIX AI · Data Integrity & Reproducibility Engine
 *
 * Strictly validates official draw inputs, detects duplicates, missing WinGo 1M
 * issue gaps, NaN/out-of-range corruption, flatline anomalies, and tracks
 * authoritative jackpot availability without fabricating missing fields.
 */

export type JackpotVerificationStatus = 'verified' | 'none' | 'unknown' | 'pending';

export interface ValidatedDrawRecord {
  issueNumber: string;
  number: number; // 0..9 integer
  jackpotVerified: boolean | null; // null = upstream does not expose an authoritative jackpot field
  jackpotSource: string;
  officialVerified: boolean;
}

export interface DataIntegrityReport {
  totalInputCount: number;
  validCount: number;
  rejectedCount: number;
  duplicateCount: number;
  missingIssueGaps: number;
  maxGapLength: number;
  anomalies: string[];
  jackpotFeedStatus: JackpotVerificationStatus;
  jackpotFeedDetail: string;
  historyDigest: string;
  isHealthy: boolean;
}

export function compareIssueAscStrict(a: string, b: string): number {
  try {
    const ba = BigInt(a);
    const bb = BigInt(b);
    return ba < bb ? -1 : ba > bb ? 1 : 0;
  } catch {
    return String(a).localeCompare(String(b));
  }
}

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Deterministic PRNG for reproducible out-of-sample simulations and deterministic hashing.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function sanitizeDigitSequence(raw: number[]): {
  clean: number[];
  rejectedCount: number;
} {
  const clean: number[] = [];
  let rejectedCount = 0;
  for (let i = 0; i < raw.length; i++) {
    const v = raw[i];
    if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 9) {
      clean.push(v);
    } else {
      rejectedCount++;
    }
  }
  return { clean, rejectedCount };
}

/**
 * Validates raw draw objects (issueNumber + number 0..9 + optional authoritative jackpot metadata),
 * removes duplicates (reporting exact duplicate count), detects missing sequential periods,
 * and returns chronologically sorted records + an explicit integrity report.
 */
export function validateAndInspectDrawFeed(
  rawDraws: ReadonlyArray<{
    issueNumber?: unknown;
    number?: unknown;
    jackpotVerified?: unknown;
    jackpotSource?: unknown;
    verifiedOfficial?: unknown;
  }>,
): {
  recordsAsc: ValidatedDrawRecord[];
  chronologicalDigits: number[];
  report: DataIntegrityReport;
} {
  let rejectedCount = 0;
  let duplicateCount = 0;
  const byIssue = new Map<string, ValidatedDrawRecord>();

  let anyExplicitTrue = false;
  let anyExplicitFalse = false;
  let explicitSourceName = '';

  for (const item of rawDraws) {
    if (!item || typeof item !== 'object') {
      rejectedCount++;
      continue;
    }

    const issueStr = String(item.issueNumber ?? '').trim();
    const numParsed =
      typeof item.number === 'number'
        ? item.number
        : Number.parseInt(String(item.number ?? ''), 10);

    if (
      issueStr.length < 4 ||
      issueStr.length > 36 ||
      !/^[0-9]+$/.test(issueStr) ||
      !Number.isInteger(numParsed) ||
      numParsed < 0 ||
      numParsed > 9
    ) {
      rejectedCount++;
      continue;
    }

    let jackpotVerified: boolean | null = null;
    if (typeof item.jackpotVerified === 'boolean') {
      jackpotVerified = item.jackpotVerified;
      if (item.jackpotVerified) anyExplicitTrue = true;
      else anyExplicitFalse = true;
    }

    const jackpotSource =
      typeof item.jackpotSource === 'string' && item.jackpotSource.trim().length > 0
        ? item.jackpotSource.trim()
        : jackpotVerified !== null
          ? 'official-feed-field'
          : 'unreported-by-wingo-1m-api';

    if (jackpotVerified !== null && !explicitSourceName) {
      explicitSourceName = jackpotSource;
    }

    const officialVerified = item.verifiedOfficial !== false;

    if (byIssue.has(issueStr)) {
      duplicateCount++;
    }
    byIssue.set(issueStr, {
      issueNumber: issueStr,
      number: numParsed,
      jackpotVerified,
      jackpotSource,
      officialVerified,
    });
  }

  const recordsAsc = Array.from(byIssue.values()).sort((a, b) =>
    compareIssueAscStrict(a.issueNumber, b.issueNumber),
  );
  const chronologicalDigits = recordsAsc.map((r) => r.number);

  // Detect issue sequence gaps across same-day WinGo 1M issues (last 5 digits = minute of day 00001..01440)
  let missingIssueGaps = 0;
  let maxGapLength = 0;
  for (let i = 1; i < recordsAsc.length; i++) {
    const prev = recordsAsc[i - 1].issueNumber;
    const curr = recordsAsc[i].issueNumber;
    try {
      const diff = BigInt(curr) - BigInt(prev);
      // Only treat small same-day skips (>1 and <= 200) as missing ticks within a continuous day sequence
      if (diff > 1n && diff <= 200n) {
        const missing = Number(diff - 1n);
        missingIssueGaps += missing;
        if (missing > maxGapLength) maxGapLength = missing;
      }
    } catch {
      // non-numeric issue gap ignored
    }
  }

  const anomalies: string[] = [];
  if (rejectedCount > 0) anomalies.push(`${rejectedCount} invalid/corrupt draw item(s) rejected`);
  if (duplicateCount > 0) anomalies.push(`${duplicateCount} duplicate issue(s) deduplicated`);
  if (missingIssueGaps > 0) {
    anomalies.push(`${missingIssueGaps} missing period gap(s) detected (max gap ${maxGapLength})`);
  }

  // Flatline anomaly check (>= 6 identical consecutive digits suggests stale feed or stuck generator)
  if (chronologicalDigits.length >= 6) {
    let run = 1;
    let maxRun = 1;
    for (let i = 1; i < chronologicalDigits.length; i++) {
      if (chronologicalDigits[i] === chronologicalDigits[i - 1]) {
        run++;
        if (run > maxRun) maxRun = run;
      } else {
        run = 1;
      }
    }
    if (maxRun >= 6) {
      anomalies.push(`Identical digit flatline of ${maxRun} draws detected`);
    }
  }

  const jackpotFeedStatus: JackpotVerificationStatus =
    recordsAsc.length === 0
      ? 'pending'
      : anyExplicitTrue || anyExplicitFalse
        ? 'verified'
        : 'unknown';

  const jackpotFeedDetail =
    jackpotFeedStatus === 'verified'
      ? `Authoritative jackpot field verified via ${explicitSourceName || 'official feed'}`
      : jackpotFeedStatus === 'pending'
        ? 'Awaiting verified official draw data'
        : 'WinGo 1M public API does not publish a jackpot flag; status kept Unknown (never guessed from win streaks)';

  const digestInput = recordsAsc
    .slice(-40)
    .map((r) => `${r.issueNumber}:${r.number}`)
    .join('|');
  const historyDigest = fnv1a32(digestInput).toString(16).padStart(8, '0');

  return {
    recordsAsc,
    chronologicalDigits,
    report: {
      totalInputCount: rawDraws.length,
      validCount: recordsAsc.length,
      rejectedCount,
      duplicateCount,
      missingIssueGaps,
      maxGapLength,
      anomalies,
      jackpotFeedStatus,
      jackpotFeedDetail,
      historyDigest,
      isHealthy: rejectedCount === 0 && recordsAsc.length > 0,
    },
  };
}
