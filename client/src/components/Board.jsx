import React, { useMemo } from 'react';
import { BOARD_LAYOUT, TEAM_META, isCorner, parseCard } from '../utils/constants';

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
                title={corner ? 'FREE Corner (Wild for all teams)' : `${info.rank}${info.symbol}`}
              >
                {corner ? (
                  <div className="cell-corner-inner">
                    <span className="corner-star">★</span>
                    <span className="corner-label">FREE</span>
                  </div>
                ) : (
                  <div className="cell-card-inner">
                    <span className="cell-rank">{info.rank}</span>
                    <span className="cell-suit">{info.symbol}</span>
                  </div>
                )}

                {occupant !== null && !corner && (
                  <div
                    className={`seq-chip chip-team-${occupant} ${isLastMove ? 'chip-pop' : ''} ${isInSequence ? 'chip-locked' : ''}`}
                    style={{
                      background: TEAM_META[occupant]?.bg,
                      boxShadow: `0 2px 8px ${TEAM_META[occupant]?.glow || 'rgba(0,0,0,0.4)'}`,
                    }}
                  >
                    <span className="chip-ring" />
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
