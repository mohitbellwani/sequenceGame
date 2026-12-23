import React, { useMemo } from 'react';
import { BOARD_LAYOUT, TEAM_META, isCorner, parseCard } from '../utils/constants';
import { JokerEmblem, SuitSvg, CardCenterArt } from './CardArt';

export default function Board({
  chips,
  sequences,
  validTargets,
  lastMove,
  selectedCard,
  isMyTurn,
  flyingCellKey,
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
  const hasSpotlight = Boolean(isMyTurn && selectedCard && validTargets.size > 0);

  return (
    <div className="seq-board-wrap">
      <div className="seq-board-felt">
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
                else if (cardInfo?.jackType === 'two-eyed' || cardInfo?.isJoker) classes.push('is-target-wild');
              } else if (hasSpotlight && !corner) {
                classes.push('is-dimmed');
              }
              if (isLastMove) classes.push('is-last-move');
              if (isInSequence) classes.push('is-in-sequence', `seq-team-${seqTeam}`);

              const centerGlyph =
                info.rank === 'K' ? '♔' : info.rank === 'Q' ? '♕' : info.symbol;

              return (
                <button
                  key={key}
                  type="button"
                  data-cell={key}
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
                        <SuitSvg suit={info.suit} className="pip-suit-svg" />
                      </span>
                      <span className={`cell-center-suit ${info.rank === 'K' || info.rank === 'Q' ? 'is-court' : ''}`}>
                        <CardCenterArt info={info} />
                      </span>
                    </div>
                  )}

                  {occupant !== null && flyingCellKey !== key && (
                    <div
                      className={`seq-chip chip-team-${occupant} ${isLastMove ? 'chip-pop' : ''} ${isInSequence ? 'chip-locked' : ''}`}
                      style={{
                        '--chip-color': TEAM_META[occupant]?.color,
                        '--chip-glow': TEAM_META[occupant]?.glow || 'rgba(0,0,0,0.55)',
                      }}
                    >
                      <span className="chip-stripes" />
                      <span className="chip-ring" />
                      {isInSequence && <span className="chip-star">★</span>}
                    </div>
                  )}

                  {isLastMove && (lastMove.actionType === 'wild' || lastMove.actionType === 'remove' || lastMove.actionType === 'joker') && (
                    <span className={`cell-jack-vfx ${lastMove.actionType}`} aria-hidden="true" />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Glowing SVG Sequence Lines Overlay */}
        {(sequences || []).length > 0 && (
          <svg className="seq-lines-overlay" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
            {(sequences || []).map((seq, idx) => {
              const first = seq.cells[0];
              const last = seq.cells[seq.cells.length - 1];
              const x1 = first[1] * 100 + 50;
              const y1 = first[0] * 100 + 50;
              const x2 = last[1] * 100 + 50;
              const y2 = last[0] * 100 + 50;
              const color = TEAM_META[seq.teamId]?.color || '#fbbf24';
              return (
                <g key={idx}>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={color}
                    strokeWidth="14"
                    strokeLinecap="round"
                    opacity="0.38"
                  />
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke="#fef08a"
                    strokeWidth="5"
                    strokeLinecap="round"
                    opacity="0.95"
                  />
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}
