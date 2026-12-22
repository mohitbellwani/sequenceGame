import React, { useMemo } from 'react';
import { BOARD_LAYOUT, TEAM_META, isCorner, parseCard } from '../utils/constants';

function JokerEmblem() {
  return (
    <svg viewBox="0 0 48 48" className="joker-svg" aria-label="Joker Wild">
      <defs>
        <linearGradient id="jokerGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="50%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      {/* Jester 3-point crown */}
      <path
        d="M9 30 L7 16 L17 22 L24 10 L31 22 L41 16 L39 30 Z"
        fill="url(#jokerGold)"
        stroke="#fef9c3"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Crown bells */}
      <circle cx="7" cy="14" r="3" fill="#fb7185" stroke="#fef9c3" strokeWidth="1.2" />
      <circle cx="24" cy="8" r="3.4" fill="#34d399" stroke="#fef9c3" strokeWidth="1.2" />
      <circle cx="41" cy="14" r="3" fill="#38bdf8" stroke="#fef9c3" strokeWidth="1.2" />
      {/* Crown band */}
      <rect x="9" y="30" width="30" height="5.5" rx="2.5" fill="#1e1b4b" stroke="#fde047" strokeWidth="1.4" />
      {/* Center diamond */}
      <path d="M24 21 L27 25 L24 29 L21 25 Z" fill="#fef08a" />
      {/* Mini suit pips */}
      <circle cx="16" cy="32.7" r="1.1" fill="#fb7185" />
      <circle cx="24" cy="32.7" r="1.2" fill="#fde047" />
      <circle cx="32" cy="32.7" r="1.1" fill="#38bdf8" />
    </svg>
  );
}

export default function Board({
  chips,
  sequences,
  validTargets,
  lastMove,
  selectedCard,
  isMyTurn,
  onCellClick,
}) {
  const sequenceCellMap = useMemo(() => {
    const map = new Map();
    for (const seq of sequences || []) {
      for (const [r, c] of seq.cells) {
        const key = `${r},${c}`;
        if (!map.has(key)) map.set(key, seq.teamId);
      }
    }
    return map;
  }, [sequences]);

  const cardInfo = selectedCard ? parseCard(selectedCard) : null;

  return (
    <div className="seq-board-wrap">
      <div className="seq-board" role="grid" aria-label="Sequence 10x10 Board">
        {BOARD_LAYOUT.map((row, r) =>
          row.map((cellCard, c) => {
            const key = `${r},${c}`;
            const corner = isCorner(r, c);
            const occupant = chips?.[r]?.[c] ?? null;
            const isTarget = isMyTurn && validTargets.has(key);
            const isLastMove = lastMove && lastMove.r === r && lastMove.c === c;
            const seqTeam = sequenceCellMap.get(key);
            const isInSequence = seqTeam !== undefined;
            const info = parseCard(cellCard);

            const classes = ['seq-cell'];
            if (corner) classes.push('is-corner');
            if (info.isRed) classes.push('is-red');
            if (isTarget) {
              classes.push('is-target');
              if (cardInfo?.jackType === 'one-eyed') classes.push('is-target-remove');
              else if (cardInfo?.jackType === 'two-eyed') classes.push('is-target-wild');
            }
            if (isLastMove) classes.push('is-last-move');
            if (isInSequence) classes.push('is-in-sequence', `seq-team-${seqTeam}`);

            return (
              <button
                key={key}
                type="button"
                className={classes.join(' ')}
                onClick={() => isTarget && onCellClick(r, c)}
                disabled={!isTarget}
                title={corner ? 'Corner Joker (Wild for all teams)' : `${info.rank}${info.symbol}`}
              >
                {corner ? (
                  <div className="cell-joker-inner">
                    <JokerEmblem />
                  </div>
                ) : (
                  <div className="cell-card-inner">
                    <span className="cell-pip-tl">
                      <span className="pip-rank">{info.rank}</span>
                      <span className="pip-suit">{info.symbol}</span>
                    </span>
                    <span className="cell-center-suit">{info.symbol}</span>
                  </div>
                )}

                {occupant !== null && !corner && (
                  <div
                    className={`seq-chip chip-team-${occupant} ${isLastMove ? 'chip-pop' : ''} ${isInSequence ? 'chip-locked' : ''}`}
                    style={{
                      background: TEAM_META[occupant]?.bg,
                      boxShadow: `0 3px 10px ${TEAM_META[occupant]?.glow || 'rgba(0,0,0,0.5)'}`,
                    }}
                  >
                    <span className="chip-ring" />
                    <span className="chip-sheen" />
                    {isInSequence && <span className="chip-star">★</span>}
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
