import React from 'react';
import { X, Trophy, BookOpen, Clock, Users } from 'lucide-react';
import { TEAM_META } from '../utils/constants';

export function RulesModal({ onClose }) {
  return (
    <div className="seq-modal-backdrop" onClick={onClose}>
      <div className="seq-modal" onClick={(e) => e.stopPropagation()}>
        <div className="seq-modal-head">
          <div className="seq-modal-title">
            <BookOpen size={18} />
            <span>How to Play Sequence</span>
          </div>
          <button type="button" className="seq-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="seq-modal-body rules-body">
          <div className="rule-block">
            <h4>Objective</h4>
            <p>
              Form rows of <strong>5 chips</strong> horizontally, vertically, or diagonally.
              2-team games require <strong>2 Sequences</strong> to win; 3-team games require <strong>1 Sequence</strong>.
            </p>
          </div>
          <div className="rule-block">
            <h4>Corner Jokers (Wild)</h4>
            <p>
              All 4 corners have a Joker emblem and count as a wild chip for every team! You only need 4 of your own chips connected to a corner Joker to complete a 5-chip sequence.
            </p>
          </div>
          <div className="rule-block jacks-grid">
            <div className="jack-card wild">
              <h5>Two-Eyed Jacks (J♦, J♣)</h5>
              <p><strong>WILD!</strong> Place your chip on any open space on the board.</p>
            </div>
            <div className="jack-card remove">
              <h5>One-Eyed Jacks (J♠, J♥)</h5>
              <p><strong>REMOVE!</strong> Remove any opponent chip — except chips already locked in a completed sequence.</p>
            </div>
          </div>
          <div className="rule-block">
            <h4>Dead Cards &amp; Overlap</h4>
            <p>
              If both board spaces for a card in your hand are occupied, it is marked <strong>DEAD</strong> — you may discard it once per turn to draw a replacement before playing.
              A second sequence may share at most <strong>1 chip</strong> with an existing sequence.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HistoryModal({ history, loading, onClose }) {
  return (
    <div className="seq-modal-backdrop" onClick={onClose}>
      <div className="seq-modal" onClick={(e) => e.stopPropagation()}>
        <div className="seq-modal-head">
          <div className="seq-modal-title">
            <Trophy size={18} />
            <span>Match History</span>
          </div>
          <button type="button" className="seq-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="seq-modal-body">
          {loading ? (
            <p className="muted-center">Loading match history...</p>
          ) : !history || history.length === 0 ? (
            <p className="muted-center">No completed matches recorded yet. Finish a game to see it here!</p>
          ) : (
            <div className="history-list">
              {history.map((item) => {
                const winnerColor = item.winnerTeam >= 0 ? TEAM_META[item.winnerTeam]?.color : '#94a3b8';
                const mins = Math.max(1, Math.round((item.durationMs || 0) / 60000));
                return (
                  <div key={item.id} className="history-item">
                    <div className="history-top">
                      <span className="history-winner" style={{ color: winnerColor }}>
                        {item.winnerTeam >= 0 ? `${item.winnerName} Team Won` : 'Draw'}
                      </span>
                      <span className="history-mode">{item.modeLabel}</span>
                    </div>
                    <div className="history-meta">
                      <span><Users size={12} /> {item.players.map((p) => p.name).join(', ')}</span>
                      <span><Clock size={12} /> {mins}m • {item.moveCount} moves</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
