import { compareIssueAsc, type OfficialDrawItem } from '../engine/settlement';

export const WINGO_DIRECT_URL =
  'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json';

export type FeedSource = 'DIRECT' | 'EXPRESS_PROXY' | 'ALLORIGINS_PROXY' | 'OFFLINE';

export interface LiveFeedResponse {
  status: 'ONLINE' | 'OFFLINE';
  source: FeedSource;
  history: OfficialDrawItem[];
  serverNow?: number;
  error?: string;
}

const TAPE_STORAGE_KEY = 'aerix_ai_real_tape_1m';

function extractAuthoritativeJackpotFlag(record: Record<string, unknown>): {
  jackpotVerified: boolean | null;
  jackpotSource: string;
} {
  // Only accept explicit documented boolean jackpot flags; never infer from streak or guessed fields
  if (typeof record.jackpotVerified === 'boolean') {
    return {
      jackpotVerified: record.jackpotVerified,
      jackpotSource: String(record.jackpotSource ?? 'official-api-jackpotVerified'),
    };
  }
  if (typeof record.isJackpot === 'boolean') {
    return {
      jackpotVerified: record.isJackpot,
      jackpotSource: 'official-api-isJackpot',
    };
  }
  if (typeof record.jackpot === 'boolean') {
    return {
      jackpotVerified: record.jackpot,
      jackpotSource: 'official-api-jackpot',
    };
  }
  return {
    jackpotVerified: null,
    jackpotSource: 'unreported-by-wingo-1m-api',
  };
}

function parseOfficialList(rawList: unknown): OfficialDrawItem[] {
  if (!Array.isArray(rawList)) return [];
  const valid: OfficialDrawItem[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const issueNumber = String(record.issueNumber ?? '').trim();
    const num = parseInt(String(record.number ?? ''), 10);
    if (issueNumber.length >= 4 && Number.isInteger(num) && num >= 0 && num <= 9) {
      const jp = extractAuthoritativeJackpotFlag(record);
      valid.push({
        issueNumber,
        number: num,
        jackpotVerified: jp.jackpotVerified,
        jackpotSource: jp.jackpotSource,
        verifiedOfficial: true,
      });
    }
  }
  return valid;
}

function mergeRealTape(fresh: OfficialDrawItem[]): OfficialDrawItem[] {
  const byIssue = new Map<string, OfficialDrawItem>();

  try {
    const raw = localStorage.getItem(TAPE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (
            item &&
            typeof item.issueNumber === 'string' &&
            Number.isInteger(item.number) &&
            item.number >= 0 &&
            item.number <= 9
          ) {
            byIssue.set(item.issueNumber, {
              issueNumber: item.issueNumber,
              number: item.number,
              jackpotVerified:
                typeof item.jackpotVerified === 'boolean' ? item.jackpotVerified : null,
              jackpotSource:
                typeof item.jackpotSource === 'string'
                  ? item.jackpotSource
                  : 'unreported-by-wingo-1m-api',
              verifiedOfficial: item.verifiedOfficial !== false,
            });
          }
        }
      }
    }
  } catch {
    // ignore storage read error
  }

  for (const row of fresh) {
    byIssue.set(row.issueNumber, row);
  }

  // Sort newest first
  const sortedDesc = Array.from(byIssue.values())
    .sort((a, b) => compareIssueAsc(b.issueNumber, a.issueNumber))
    .slice(0, 240);

  try {
    localStorage.setItem(TAPE_STORAGE_KEY, JSON.stringify(sortedDesc));
  } catch {
    // ignore storage write error
  }

  return sortedDesc;
}

async function fetchWithTimeout(url: string, timeoutMs = 5500): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { cache: 'no-store', signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

/**
 * Fetches REAL WinGo 1M history with multi-tier fallback:
 * 1) Direct official API fetch
 * 2) Same-origin Express proxy (/api/wingo)
 * 3) Public AllOrigins CORS proxy fallback (api.allorigins.win/raw)
 * NEVER returns fake or demo data. Returns OFFLINE if all real paths fail.
 */
export async function fetchRealWingo1mHistory(): Promise<LiveFeedResponse> {
  const ts = Date.now();
  const errors: string[] = [];

  // Tier 1: Direct Official API Fetch
  try {
    const directRes = await fetchWithTimeout(`${WINGO_DIRECT_URL}?ts=${ts}`, 4500);
    if (directRes.ok) {
      const data = (await directRes.json()) as { data?: { list?: unknown } };
      const parsed = parseOfficialList(data?.data?.list);
      if (parsed.length > 0) {
        return {
          status: 'ONLINE',
          source: 'DIRECT',
          history: mergeRealTape(parsed),
        };
      }
    }
    errors.push(`Direct HTTP ${directRes.status}`);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Direct CORS/network error');
  }

  // Tier 2: Express Server Proxy Fallback (/api/wingo)
  try {
    const proxyRes = await fetchWithTimeout(`/api/wingo?ts=${ts}`, 5500);
    if (proxyRes.ok) {
      const data = (await proxyRes.json()) as {
        status?: string;
        serverNow?: number;
        history?: unknown;
      };
      const parsed = parseOfficialList(data?.history);
      if (parsed.length > 0) {
        return {
          status: 'ONLINE',
          source: 'EXPRESS_PROXY',
          serverNow: typeof data.serverNow === 'number' ? data.serverNow : undefined,
          history: mergeRealTape(parsed),
        };
      }
    }
    errors.push(`Server proxy HTTP ${proxyRes.status}`);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'Server proxy unreachable');
  }

  // Tier 3: Reliable Public CORS Proxy Fallback (allorigins)
  try {
    const encodedTarget = encodeURIComponent(`${WINGO_DIRECT_URL}?ts=${ts}`);
    const aoRes = await fetchWithTimeout(
      `https://api.allorigins.win/raw?url=${encodedTarget}`,
      6000,
    );
    if (aoRes.ok) {
      const data = (await aoRes.json()) as { data?: { list?: unknown } };
      const parsed = parseOfficialList(data?.data?.list);
      if (parsed.length > 0) {
        return {
          status: 'ONLINE',
          source: 'ALLORIGINS_PROXY',
          history: mergeRealTape(parsed),
        };
      }
    }
    errors.push(`AllOrigins HTTP ${aoRes.status}`);
  } catch (err) {
    errors.push(err instanceof Error ? err.message : 'AllOrigins proxy error');
  }

  return {
    status: 'OFFLINE',
    source: 'OFFLINE',
    history: [],
    error: errors.join(' | ') || 'All live API endpoints unreachable',
  };
}
