import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { ArrowRight, CheckCircle2, Crown, ShieldAlert, Star, Timer, X, XCircle } from 'lucide-react';
import {
  getBallColorClass,
  getBallColorLabel,
  type SettledRoundEntry,
} from '../engine/settlement';
import { Ball3D } from './Ball3D';

interface ResultModalProps {
  entry: SettledRoundEntry | null;
  onClose: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({ entry, onClose }) => {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const [timeLeftSec, setTimeLeftSec] = useState(3);

  useEffect(() => {
    if (!entry) return;

    setTimeLeftSec(3);

    const intervalId = window.setInterval(() => {
      setTimeLeftSec((prev) => Math.max(0, prev - 1));
    }, 1000);

    const autoCloseTimer = window.setTimeout(() => {
      onCloseRef.current();
    }, 3000);

    const isSkippedEntry = entry.outcome === 'skipped' || Boolean(entry.skipped);
    const isOfficialEntry = entry.officialVerified !== false;
    const isExactMatchEntry =
      !isSkippedEntry &&
      isOfficialEntry &&
      (Boolean(entry.exactNumberMatch) ||
        entry.matchedPred1 === true ||
        entry.matchedPred2 === true ||
        entry.predNum === entry.actualNum ||
        entry.predNum2 === entry.actualNum);
    const isVerifiedJackpot =
      !isSkippedEntry &&
      ((entry.outcome === 'jackpot' && entry.jackpot && entry.jackpotStatus === 'verified') ||
        isExactMatchEntry);

    if (isVerifiedJackpot) {
      try {
        void confetti({
          particleCount: 140,
          spread: 88,
          origin: { y: 0.56 },
          colors: ['#ffff00', '#fde047', '#facc15', '#fef08a', '#eab308'],
        });
        const t = window.setTimeout(() => {
          void confetti({
            particleCount: 85,
            angle: 60,
            spread: 66,
            origin: { x: 0.1, y: 0.65 },
            colors: ['#ffff00', '#fde047', '#facc15', '#fffbeb'],
          });
          void confetti({
            particleCount: 85,
            angle: 120,
            spread: 66,
            origin: { x: 0.9, y: 0.65 },
            colors: ['#ffff00', '#fde047', '#facc15', '#fffbeb'],
          });
        }, 160);
        return () => {
          window.clearInterval(intervalId);
          window.clearTimeout(autoCloseTimer);
          window.clearTimeout(t);
        };
      } catch {
        // ignore confetti error in headless environments
      }
    } else if (entry.outcome === 'win') {
      try {
        void confetti({
          particleCount: 55,
          spread: 62,
          origin: { y: 0.62 },
          colors: ['#34d399', '#6ee7b7', '#38d9ff'],
        });
      } catch {
        // ignore confetti error
      }
    }
    return () => {
      window.clearInterval(intervalId);
      window.clearTimeout(autoCloseTimer);
    };
  }, [
    entry?.issueNumber,
    entry?.outcome,
    entry?.jackpot,
    entry?.jackpotStatus,
    entry?.exactNumberMatch,
    entry?.predNum,
    entry?.predNum2,
    entry?.actualNum,
  ]);

  if (!entry) return null;

  const isSkipped = entry.outcome === 'skipped' || Boolean(entry.skipped);
  const isOfficial = entry.officialVerified !== false;

  // Exact number match star indicator requires official non-skipped integer equality
  const match1 =
    !isSkipped &&
    isOfficial &&
    (typeof entry.matchedPred1 === 'boolean' ? entry.matchedPred1 : entry.predNum === entry.actualNum);
  const match2 =
    !isSkipped &&
    isOfficial &&
    (typeof entry.matchedPred2 === 'boolean' ? entry.matchedPred2 : entry.predNum2 === entry.actualNum);
  const exactMatch = match1 || match2 || (!isSkipped && isOfficial && Boolean(entry.exactNumberMatch));

  const isJackpot =
    !isSkipped &&
    ((entry.outcome === 'jackpot' && entry.jackpot && entry.jackpotStatus === 'verified') ||
      exactMatch);
  const isWin = !isSkipped && (entry.outcome === 'win' || isJackpot);
  const modeClass = isSkipped
    ? 'skipped-mode'
    : isJackpot
      ? 'jackpot-mode'
      : isWin
        ? 'win-mode'
        : 'loss-mode';

  const isColorRound = !isSkipped && entry.marketType === 'COLOR' && Boolean(entry.colorPrediction);
  const kickerText = isSkipped
    ? 'PERIOD SKIPPED · NO BET PLACED · CAPITAL PROTECTED'
    : isJackpot
      ? exactMatch
        ? `★ EXACT NUMBER #${entry.actualNum} JACKPOT HIT · ${Math.max(1, entry.streakAtSettle)}x STREAK ★`
        : `★ ROYAL JACKPOT VERIFIED · ${entry.jackpotSource || 'OFFICIAL RESULT'} ★`
      : isWin
        ? isColorRound
          ? `TARGET COLOR MATCHED · ${entry.streakAtSettle}x WIN STREAK`
          : `TARGET SIZE MATCHED · ${entry.streakAtSettle}x WIN STREAK`
        : 'STREAK RESET · NEXT QUANTUM TARGET READY';

  const headlineText = isSkipped ? 'SKIPPED' : isJackpot ? 'JACKPOT!' : isWin ? 'WIN' : 'LOSS';

  const jackpotNote =
    !isSkipped && !isJackpot && (entry.jackpotStatus === 'unknown' || entry.jackpotStatus === 'pending')
      ? `Jackpot Status: ${entry.jackpotStatus === 'pending' ? 'Pending Official Feed' : 'Standard Win (No Exact # Hit)'}`
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl"
      id="winModal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="winTitleText"
      onClick={onClose}
    >
      <div
        className={`modal-card ${modeClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-top-edge" />
        <div className="modal-jackpot-sheen" />

        <button
          type="button"
          aria-label="Close popup"
          className="modal-x-btn"
          onClick={onClose}
        >
          <X className="w-4 h-4" />
        </button>

        {/* Emblem with Halo & Conic Ring */}
        <div className="modal-emblem-wrap">
          <div className="modal-emblem-halo" />
          <div className="modal-emblem-ring">
            <div className="modal-emblem-core">
              {isSkipped ? (
                <ShieldAlert className="w-9 h-9" />
              ) : isJackpot ? (
                <Crown className="w-10 h-10 text-[#fde047] drop-shadow-[0_0_16px_rgba(253,224,71,0.98)]" />
              ) : isWin ? (
                <CheckCircle2 className="w-9 h-9" />
              ) : (
                <XCircle className="w-9 h-9" />
              )}
            </div>
          </div>
        </div>

        <div className="modal-kicker-pill">{kickerText}</div>
        <h2 className="modal-headline" id="winTitleText">
          {headlineText}
        </h2>
        <p className="modal-subline">
          Period #{entry.period3} · Win Go 1M
        </p>
        {jackpotNote && (
          <div className="mt-1 font-mono text-[9.5px] font-semibold text-slate-400">
            {jackpotNote}
          </div>
        )}
        {exactMatch && (
          <div className="mt-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-yellow-300/80 bg-yellow-400/20 font-mono text-[10px] font-black text-yellow-200 uppercase shadow-[0_0_18px_rgba(250,204,21,0.55)]">
            <Star className="w-3.5 h-3.5 fill-yellow-300 text-yellow-300" />
            <span>Exact Digit #{entry.actualNum} Match · Jackpot</span>
            <Star className="w-3.5 h-3.5 fill-yellow-300 text-yellow-300" />
          </div>
        )}

        <div className="modal-meta-strip">
          <span className="font-bold text-white">#{entry.period3}</span>
          <span className="text-slate-500">·</span>
          <span>Win Go 1M</span>
          <span className="text-slate-500">·</span>
          <span>{entry.settledTimeLabel}</span>
        </div>

        {/* Comparison Deck */}
        <div className="modal-compare-deck">
          <div className="modal-tray">
            <span className="modal-tray-lbl">Predicted</span>
            {isSkipped ? (
              <>
                <div className="my-2.5 flex items-center justify-center gap-2">
                  <div className="ball-modal rounded-full border border-dashed border-violet-400/55 bg-violet-950/45 flex items-center justify-center font-display font-black text-violet-200">
                    --
                  </div>
                  <div className="ball-modal rounded-full border border-dashed border-violet-400/55 bg-violet-950/45 flex items-center justify-center font-display font-black text-violet-200">
                    --
                  </div>
                </div>
                <span className="hist-size-tag px-2 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/40">
                  SKIPPED
                </span>
              </>
            ) : (
              <>
                <div className="my-2.5 flex items-center justify-center gap-2">
                  <Ball3D num={entry.predNum} size="modal" matched={match1} />
                  <Ball3D num={entry.predNum2} size="modal" matched={match2} />
                </div>
                {isColorRound && entry.colorPrediction ? (
                  <span
                    className={`hist-size-tag px-2 py-0.5 rounded border ${
                      entry.colorPrediction === 'GREEN'
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
                        : 'bg-rose-500/20 text-rose-200 border-rose-400/40'
                    }`}
                  >
                    COLOR · {entry.colorPrediction}
                  </span>
                ) : (
                  <span
                    className={`hist-size-tag ${
                      entry.prediction === 'BIG' ? 'big' : 'small'
                    }`}
                  >
                    {entry.prediction}
                  </span>
                )}
              </>
            )}
          </div>

          <div className="flex items-center justify-center">
            <div className="hist-flow-arrow">
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </div>

          <div className="modal-tray">
            <span className="modal-tray-lbl">Actual</span>
            <div className="my-2.5 flex items-center justify-center">
              <Ball3D num={entry.actualNum} size="modal" matched={exactMatch} />
            </div>
            <div className="flex flex-col items-center leading-tight">
              <span
                className={`hist-size-tag ${
                  entry.actualFamily === 'BIG' ? 'big' : 'small'
                }`}
              >
                {entry.actualFamily}
              </span>
              <span
                className={`hist-color-sub ${getBallColorClass(entry.actualNum)}`}
              >
                {getBallColorLabel(entry.actualNum)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 py-1 text-slate-400 font-mono text-[10.5px]">
          <Timer className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
          <span>Auto-closing in {timeLeftSec}s</span>
        </div>

        <button type="button" className="modal-cta-btn" onClick={onClose}>
          CONTINUE ({timeLeftSec}s)
        </button>
      </div>
    </div>
  );
};
