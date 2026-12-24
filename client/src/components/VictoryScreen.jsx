import React, { useEffect, useMemo } from 'react';
import { Trophy, RotateCcw, LogOut, Crown, HelpCircle } from 'lucide-react';
import { TEAM_META } from '../utils/constants';
import { sfx } from '../utils/sound';
import Board from './Board';
import ConfettiBurst from './ConfettiBurst';

export default function VictoryScreen({ room, doc, you, onBackToLobby, onOpenHelp, onLeave }) {
  const isHost = room.hostId === you;
  const winnerMeta = doc.winnerTeam >= 0 ? TEAM_META[doc.winnerTeam] : null;
  const durationSec = Math.max(1, Math.round(((doc.endedAt || Date.now()) - (doc.startedAt || Date.now())) / 1000));
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;

  useEffect(() => {
    sfx.playVictory();
  }, []);

  const rankedTeams = useMemo(() => {
    const finished = doc.finishedTeams || [];
    const arr = Array.from({ length: doc.teamCount }, (_, t) => {
      const seqCount = (doc.sequences || []).filter((s) => s.teamId === t).length;
      const members = room.players.filter((p) => p.team === t);
      const finishIdx = finished.indexOf(t);
      return {
        teamId: t,
        meta: TEAM_META[t],
        seqCount,
        members,
        finishRank: finishIdx !== -1 ? finishIdx : 99,
        isWinner: finishIdx === 0 || (finished.length === 0 && t === doc.winnerTeam),
      };
    });
    return arr.sort((a, b) => {
      if (a.finishRank !== b.finishRank) return a.finishRank - b.finishRank;
      return b.seqCount - a.seqCount;
    });
  }, [doc.teamCount, doc.sequences, doc.winnerTeam, doc.finishedTeams, room.players]);

  // Display order for classic podium visual: [2nd, 1st, 3rd] (or [1st, 2nd] for 2 teams)
  const podiumOrder =
    rankedTeams.length === 3
      ? [
          { ...rankedTeams[1], rank: 2 },
          { ...rankedTeams[0], rank: 1 },
          { ...rankedTeams[2], rank: 3 },
        ]
      : [
          { ...rankedTeams[0], rank: 1 },
          ...(rankedTeams[1] ? [{ ...rankedTeams[1], rank: 2 }] : []),
        ];

  return (
    <div className="seq-screen seq-victory">
      <ConfettiBurst active continuous />

      <div className="victory-card seq-panel">
        <div className="victory-trophy" style={{ color: winnerMeta?.color || '#fbbf24' }}>
          <Trophy size={40} />
        </div>
        <h1>{winnerMeta ? `${winnerMeta.name} Team Wins!` : 'Match Draw!'}</h1>
        <p className="victory-sub">
          Completed in {doc.moveCount} moves • {mins}m {secs}s
        </p>

        {/* Winner Celebration Podium */}
        <div className={`podium-stage cols-${podiumOrder.length}`}>
          {podiumOrder.map((slot) => (
            <div
              key={slot.teamId}
              className={`podium-slot rank-${slot.rank}`}
              style={{ '--team-color': slot.meta?.color }}
            >
              <div className="podium-team-head">
                {slot.rank === 1 && <Crown size={18} className="podium-crown" />}
                <span className="podium-team-name" style={{ color: slot.meta?.color }}>
                  {slot.meta?.name}
                </span>
                <span className="podium-seq-badge">{slot.seqCount} Seq</span>
              </div>
              <div className="podium-members">
                {slot.members.map((m) => (
                  <span key={m.id} className="podium-member-pill">
                    {m.name}
                  </span>
                ))}
              </div>
              <div className="podium-pedestal">
                <span className="podium-rank-num">#{slot.rank}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="victory-board-preview">
          <Board
            chips={doc.chips}
            sequences={doc.sequences}
            validTargets={new Set()}
            lastMove={doc.lastMove}
            selectedCard={null}
            isMyTurn={false}
            onCellClick={() => {}}
          />
        </div>

        <div className="victory-actions">
          {isHost ? (
            <button type="button" className="seq-btn seq-btn-primary seq-btn-lg" onClick={onBackToLobby}>
              <RotateCcw size={17} />
              <span>Play Again (Lobby)</span>
            </button>
          ) : (
            <span className="waiting-host-banner">Waiting for host to start a rematch...</span>
          )}
          <button type="button" className="seq-btn seq-btn-ghost seq-btn-lg" onClick={onOpenHelp}>
            <HelpCircle size={17} />
            <span>Help</span>
          </button>
          <button type="button" className="seq-btn seq-btn-danger-ghost seq-btn-lg" onClick={onLeave}>
            <LogOut size={17} />
            <span>Leave</span>
          </button>
        </div>
      </div>
    </div>
  );
}
