import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const WINGO_1M_ENDPOINT =
  'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json';

function parseCliArg(names: string[]): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    for (const name of names) {
      if (arg === name && args[i + 1]) {
        return args[i + 1];
      }
      if (arg.startsWith(`${name}=`)) {
        return arg.slice(name.length + 1);
      }
    }
  }
  return undefined;
}

function resolveListenConfig(): { port: number; host: string } {
  const cliPort = Number(parseCliArg(['--port', '-p']));
  const defaultPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
  const envPort = Number(process.env.PORT);
  const nginxPort = Number(process.env.NGINX_PORT);
  const controlPort = Number(process.env.CONTROL_PLANE_PORT);

  let port = defaultPort;
  if (Number.isInteger(cliPort) && cliPort > 0) {
    port = cliPort;
  } else if (
    Number.isInteger(envPort) &&
    envPort > 0 &&
    envPort !== nginxPort &&
    envPort !== controlPort
  ) {
    port = envPort;
  }

  const cliHost = parseCliArg(['--host', '-H']);
  const host = cliHost && cliHost.trim().length > 0 ? cliHost.trim() : '0.0.0.0';
  return { port, host };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));
  const { port, host } = resolveListenConfig();

  const geminiServerCache = new Map<string, Record<string, unknown>>();
  const realWingoRingBuffer = new Map<string, { issueNumber: string; number: number }>();
  const SERVER_WINGO_BUFFER_LIMIT = 150;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, serverNow: Date.now() });
  });

  app.get('/api/gemini/status', (_req, res) => {
    const configured = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
    res.json({
      ok: true,
      configured,
      model: 'gemini-4-hydrogen',
    });
  });

  app.post('/api/gemini/analyze', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        configured: false,
        model: 'gemini-4-hydrogen',
        error: 'GEMINI_API_KEY is not configured in server runtime environment.',
      });
      return;
    }

    const body = req.body as {
      periodId?: string;
      recentDraws?: number[];
      ensembleSummary?: {
        prediction?: string;
        bigVotes?: number;
        smallVotes?: number;
        energy?: number;
        volatilityIndex?: number;
        shouldSkip?: boolean;
        regime?: string;
        predNum?: number;
        predNum2?: number;
      };
      recovery?: {
        level?: number;
        mode?: string;
        trendOrientation?: string;
        reason?: string;
      };
      framework90Summary?: {
        dominantDirection?: string;
        agreementPct?: number;
        entropyBits?: number;
        uncertaintyLevel?: string;
        bigVotes?: number;
        smallVotes?: number;
        neutralVotes?: number;
      };
      learningSummary?: {
        learningEpochs?: number;
        winLessons?: number;
        jackpotLessons?: number;
        lossLessons?: number;
        topFamily?: string;
        topFamilyAccuracyPct?: number;
        weakestFamily?: string;
        learnedPatternBias?: number;
        topAnalyticalIds?: string[];
        recentAdaptationNote?: string;
      };
    };

    const periodId = String(body?.periodId ?? '').trim();
    if (!periodId) {
      res.status(400).json({ ok: false, configured: true, error: 'Missing periodId' });
      return;
    }

    const cached = geminiServerCache.get(periodId);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const drawsText = Array.isArray(body.recentDraws)
        ? body.recentDraws.slice(0, 20).join(', ')
        : 'N/A';

      const recoveryLine = body.recovery
        ? `Recovery Strategy: Level ${body.recovery.level ?? 1}, Mode=${body.recovery.mode ?? 'LEVEL_1_AI'}, Orientation=${body.recovery.trendOrientation ?? 'STRAIGHT'} (${body.recovery.reason ?? ''}).`
        : '';

      const learningLine = body.learningSummary
        ? `Online Adaptation (${body.learningSummary.learningEpochs ?? 0} updates · ${body.learningSummary.winLessons ?? 0}W/${body.learningSummary.lossLessons ?? 0}L/${body.learningSummary.jackpotLessons ?? 0}J): TopFamily=${body.learningSummary.topFamily ?? 'N/A'} (${body.learningSummary.topFamilyAccuracyPct ?? 50}% EMA acc), Weakest=${body.learningSummary.weakestFamily ?? 'N/A'}, PatternBias=${body.learningSummary.learnedPatternBias ?? 0}%, Top90Models=[${(body.learningSummary.topAnalyticalIds ?? []).join(',')}], Note="${body.learningSummary.recentAdaptationNote ?? ''}".`
        : '';

      const prompt = [
        `Evaluate WinGo 1M Period #${periodId} using the mathematical model outputs below.`,
        `Recent draws (newest first): [${drawsText}]`,
        `10,000-Model Ensemble: Verdict=${body.ensembleSummary?.prediction ?? 'N/A'}, Votes=${body.ensembleSummary?.bigVotes ?? 0}B/${body.ensembleSummary?.smallVotes ?? 0}S, Energy=${body.ensembleSummary?.energy ?? 0}, Volatility=${body.ensembleSummary?.volatilityIndex ?? 0}%, Regime=${body.ensembleSummary?.regime ?? 'N/A'}, SkipFlag=${Boolean(body.ensembleSummary?.shouldSkip)}.`,
        recoveryLine,
        learningLine,
        `90-Model Analytical Framework: Consensus=${body.framework90Summary?.dominantDirection ?? 'N/A'} (${body.framework90Summary?.agreementPct ?? 0}% agreement), Votes=${body.framework90Summary?.bigVotes ?? 0}B/${body.framework90Summary?.smallVotes ?? 0}S/${body.framework90Summary?.neutralVotes ?? 0}N, Entropy=${body.framework90Summary?.entropyBits ?? 0} bits, Uncertainty=${body.framework90Summary?.uncertaintyLevel ?? 'N/A'}.`,
        `Return a concise structured risk & statistical synthesis. Choose SKIP only if uncertainty/conflict is excessive; otherwise return BIG (digits 5..9) or SMALL (digits 0..4) with two distinct candidate digits and an honest 1-sentence statistical rationale.`,
      ]
        .filter(Boolean)
        .join('\n');

      const requestOptions = {
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a transparent quantitative statistical auditor summarizing multi-model numerical ensemble outputs. Never guarantee random lottery outcomes. Keep reasoning under 22 words.',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              direction: { type: Type.STRING, enum: ['BIG', 'SMALL', 'SKIP'] },
              primaryDigit: { type: Type.INTEGER },
              secondaryDigit: { type: Type.INTEGER },
              confidence: { type: Type.INTEGER },
              reasoning: { type: Type.STRING },
            },
            required: ['direction', 'primaryDigit', 'secondaryDigit', 'confidence', 'reasoning'],
          },
        },
      };

      let response;
      try {
        response = await ai.models.generateContent(requestOptions);
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (msg.includes('503') || msg.includes('UNAVAILABLE')) {
          await new Promise((r) => setTimeout(r, 800));
          response = await ai.models.generateContent(requestOptions);
        } else {
          throw firstErr;
        }
      }

      const parsed = JSON.parse(response.text || '{}') as {
        direction?: 'BIG' | 'SMALL' | 'SKIP';
        primaryDigit?: number;
        secondaryDigit?: number;
        confidence?: number;
        reasoning?: string;
      };

      const resolvedDirection: 'BIG' | 'SMALL' | 'SKIP' =
        parsed.direction === 'BIG' || parsed.direction === 'SMALL' || parsed.direction === 'SKIP'
          ? parsed.direction
          : body.ensembleSummary?.shouldSkip
            ? 'SKIP'
            : body.ensembleSummary?.prediction === 'SMALL'
              ? 'SMALL'
              : 'BIG';

      const clampDigitForSide = (raw: unknown, side: 'BIG' | 'SMALL' | 'SKIP', fallback: number): number => {
        const n = Math.trunc(Number(raw));
        if (!Number.isFinite(n) || n < 0 || n > 9) return fallback;
        if (side === 'BIG' && n < 5) return fallback;
        if (side === 'SMALL' && n > 4) return fallback;
        return n;
      };

      const fallback1 = resolvedDirection === 'SMALL' ? 2 : 7;
      const fallback2 = resolvedDirection === 'SMALL' ? 4 : 8;
      const d1 = clampDigitForSide(parsed.primaryDigit, resolvedDirection, fallback1);
      let d2 = clampDigitForSide(parsed.secondaryDigit, resolvedDirection, fallback2);
      if (d2 === d1) {
        d2 = resolvedDirection === 'SMALL' ? (d1 === 4 ? 1 : d1 + 1) : d1 === 9 ? 6 : d1 + 1;
      }

      const resultPayload = {
        ok: true,
        configured: true,
        model: 'gemini-4-hydrogen',
        periodId,
        direction: resolvedDirection,
        primaryDigit: d1,
        secondaryDigit: d2,
        confidence: Math.max(0, Math.min(100, Math.trunc(Number(parsed.confidence ?? 55)))),
        reasoning: String(parsed.reasoning ?? 'Quantitative synthesis completed.').slice(0, 220),
      };

      geminiServerCache.set(periodId, resultPayload);
      if (geminiServerCache.size > 60) {
        const oldest = geminiServerCache.keys().next().value;
        if (oldest) geminiServerCache.delete(oldest);
      }

      res.json(resultPayload);
    } catch (err) {
      let cleanMsg = err instanceof Error ? err.message : 'Gemini request failed';
      try {
        const parsedErr = JSON.parse(cleanMsg) as { error?: { message?: string; code?: number } };
        if (parsedErr?.error?.message) {
          cleanMsg = parsedErr.error.message;
        }
      } catch {
        // leave plain string
      }
      res.status(502).json({
        ok: false,
        configured: true,
        model: 'gemini-4-hydrogen',
        error: cleanMsg.slice(0, 180),
      });
    }
  });

  app.get('/api/wingo', async (_req, res) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    try {
      const targetUrl = `${WINGO_1M_ENDPOINT}?ts=${Date.now()}`;
      const upstream = await fetch(targetUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'application/json, text/plain, */*',
          'User-Agent': 'Mozilla/5.0 (compatible; GojoUltraTerminal/1.0)',
        },
        cache: 'no-store',
      });

      if (!upstream.ok) {
        res.status(502).json({
          status: 'OFFLINE',
          serverNow: Date.now(),
          history: [],
          error: `Upstream HTTP ${upstream.status}`,
        });
        return;
      }

      const payload = (await upstream.json()) as {
        data?: {
          list?: Array<{
            issueNumber?: string | number;
            number?: string | number;
            isJackpot?: unknown;
            jackpot?: unknown;
          }>;
        };
      };
      const rawList = payload?.data?.list;

      if (!Array.isArray(rawList) || rawList.length === 0) {
        res.status(502).json({
          status: 'OFFLINE',
          serverNow: Date.now(),
          history: [],
          error: 'Invalid or empty upstream WinGo response',
        });
        return;
      }

      const parsedDraws = rawList
        .map((item) => {
          const explicitJp =
            typeof item?.isJackpot === 'boolean'
              ? item.isJackpot
              : typeof item?.jackpot === 'boolean'
                ? item.jackpot
                : null;
          return {
            issueNumber: String(item?.issueNumber ?? '').trim(),
            number: parseInt(String(item?.number ?? ''), 10),
            ...(explicitJp !== null
              ? {
                  jackpotVerified: explicitJp,
                  jackpotSource: 'upstream-wingo-api',
                }
              : {}),
          };
        })
        .filter((item) => item.issueNumber.length > 0 && Number.isInteger(item.number) && item.number >= 0 && item.number <= 9);

      if (parsedDraws.length === 0) {
        res.status(502).json({
          status: 'OFFLINE',
          serverNow: Date.now(),
          history: [],
          error: 'No valid draws parsed from upstream',
        });
        return;
      }

      for (const item of parsedDraws) {
        realWingoRingBuffer.set(item.issueNumber, item);
      }

      const history = Array.from(realWingoRingBuffer.values())
        .sort((a, b) => {
          try {
            const ba = BigInt(a.issueNumber.replace(/\D/g, '') || '0');
            const bb = BigInt(b.issueNumber.replace(/\D/g, '') || '0');
            if (bb > ba) return 1;
            if (bb < ba) return -1;
            return 0;
          } catch {
            return b.issueNumber.localeCompare(a.issueNumber);
          }
        })
        .slice(0, SERVER_WINGO_BUFFER_LIMIT);

      if (realWingoRingBuffer.size > SERVER_WINGO_BUFFER_LIMIT) {
        const keepIds = new Set(history.map((d) => d.issueNumber));
        for (const key of realWingoRingBuffer.keys()) {
          if (!keepIds.has(key)) realWingoRingBuffer.delete(key);
        }
      }

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        status: 'ONLINE',
        serverNow: Date.now(),
        history,
      });
    } catch (err) {
      res.status(502).json({
        status: 'OFFLINE',
        serverNow: Date.now(),
        history: [],
        error: err instanceof Error ? err.message : 'Upstream fetch failed',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  const distDir = path.resolve(__dirname, 'dist');
  const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
  const isProd = process.env.NODE_ENV === 'production' && hasDistBuild;

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vitePromise = createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true as const,
        hmr: hmrDisabled ? false : undefined,
        ws: hmrDisabled ? false : undefined,
        watch: hmrDisabled ? null : undefined,
      },
      appType: 'spa',
    });

    vitePromise.catch((err) => {
      console.error('Vite middleware failed to initialize:', err);
      process.exit(1);
    });

    app.use(async (req, res, next) => {
      try {
        const vite = await vitePromise;
        vite.middlewares(req, res, next);
      } catch (err) {
        next(err);
      }
    });
  }

  const server = app.listen(port, host, () => {
    console.log(`AERIX AI server listening on http://${host}:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 2000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start AERIX AI server:', err);
  process.exit(1);
});
