import React, { useEffect } from 'react';
import { Trophy, RotateCcw, LogOut } from 'lucide-react';
import { TEAM_META } from '../utils/constants';
import { sfx } from '../utils/sound';
import Board from './Board';

export default function VictoryScreen({ room, doc, you, onBackToLobby, onLeave }) {
  const isHost = room.hostId === you;
  const winnerMeta = doc.winnerTeam >= 0 ? TEAM_META[doc.winnerTeam] : null;
  const durationSec = Math.max(1, Math.round(((doc.endedAt || Date.now()) - (doc.startedAt || Date.now())) / 1000));
  const mins = Math.floor(durationSec / 60);
  const secs = durationSec % 60;

  useEffect(() => {
    sfx.playVictory();
  }, []);

  return (
    <div className="seq-screen seq-victory">
      <div className="victory-card seq-panel">
        <div className="victory-trophy" style={{ color: winnerMeta?.color || '#fbbf24' }}>
          <Trophy size={42} />
        </div>
        <h1>{winnerMeta ? `${winnerMeta.name} Team Wins!` : 'Match Draw!'}</h1>
        <p className="victory-sub">
          Completed in {doc.moveCount} moves • {mins}m {secs}s
        </p>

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
          <button type="button" className="seq-btn seq-btn-danger-ghost seq-btn-lg" onClick={onLeave}>
            <LogOut size={17} />
            <span>Leave</span>
          </button>
        </div>
      </div>
    </div>
  );
}
