import React, { useEffect, useMemo, useState } from 'react';
import {
  Volume2,
  VolumeX,
  BookOpen,
  LogOut,
  RefreshCw,
  Bot,
  Menu,
  X,
} from 'lucide-react';
import Board from './Board';
import VoiceBar from './VoiceBar';
import {
  TEAM_META,
  getValidTargetsClient,
  isCardDeadClient,
  parseCard,
} from '../utils/constants';
import { sfx } from '../utils/sound';

export default function GameScreen({
  room,
  doc,
  you,
  voice,
  onPlayCard,
  onDeadCard,
  onOpenRules,
  onLeave,
  error,
}) {
  const [selectedCardIdx, setSelectedCardIdx] = useState(null);
  const [sfxMuted, setSfxMuted] = useState(sfx.muted);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const me = room.players.find((p) => p.id === you);
  const myTeam = me ? me.team : 0;
  const isMyTurn = doc.currentTurnPlayerId === you;
  const currentPlayer = room.players.find((p) => p.id === doc.currentTurnPlayerId);
  const myHand = doc.myHand || [];

  const selectedCard =
    selectedCardIdx !== null && selectedCardIdx < myHand.length ? myHand[selectedCardIdx] : null;

  const validTargets = useMemo(() => {
    if (!isMyTurn || !selectedCard) return new Set();
    return getValidTargetsClient(selectedCard, myTeam, doc.chips, doc.sequences);
  }, [isMyTurn, selectedCard, myTeam, doc.chips, doc.sequences]);

  // Auto-clear invalid selection when hand changes
  useEffect(() => {
    if (selectedCardIdx !== null && selectedCardIdx >= myHand.length) {
      setSelectedCardIdx(null);
    }
  }, [myHand.length, selectedCardIdx]);

  // Play SFX on lastMove updates
  useEffect(() => {
    if (!doc.lastMove) return;
    if (doc.lastMove.newSequencesCount > 0) {
      sfx.playSequence();
    } else if (doc.lastMove.actionType === 'remove') {
      sfx.playRemoveJack();
    } else if (doc.lastMove.actionType === 'wild') {
      sfx.playWildJack();
    } else {
      sfx.playChipPlace();
    }
  }, [doc.moveCount]);

  const toggleSfx = () => {
    const next = !sfxMuted;
    sfx.setMuted(next);
    setSfxMuted(next);
  };

  const handleCellClick = (r, c) => {
    if (!isMyTurn || selectedCardIdx === null) return;
    onPlayCard(selectedCardIdx, r, c);
    setSelectedCardIdx(null);
  };

  const handleDeadReplace = (idx) => {
    sfx.playDeadCard();
    onDeadCard(idx);
    setSelectedCardIdx(null);
  };

  const teamSeqCounts = Array.from({ length: doc.teamCount }, (_, t) => ({
    meta: TEAM_META[t],
    count: (doc.sequences || []).filter((s) => s.teamId === t).length,
  }));

  const selectedIsDead = selectedCard ? isCardDeadClient(selectedCard, doc.chips) : false;

  return (
    <div className="seq-screen seq-game">
      {/* Top HUD */}
      <header className="game-topbar">
        <div className="game-turn-pill" style={{ borderColor: TEAM_META[currentPlayer?.team || 0]?.color }}>
          <span
            className="turn-dot"
            style={{ background: TEAM_META[currentPlayer?.team || 0]?.color }}
          />
          <span className="turn-text">
            {isMyTurn ? 'YOUR TURN' : `${currentPlayer?.name || 'Player'}'s Turn`}
          </span>
        </div>

        <div className="game-scores-bar">
          {teamSeqCounts.map(({ meta, count }) => (
            <div
              key={meta.id}
              className={`score-pill ${meta.id === myTeam ? 'is-my-team' : ''}`}
              style={{ borderColor: meta.color }}
            >
              <span className="score-dot" style={{ background: meta.bg }} />
              <span className="score-name">{meta.name}</span>
              <span className="score-val">{count}/{doc.sequencesToWin}</span>
            </div>
          ))}
        </div>

        <div className="game-top-actions">
          <VoiceBar voice={voice} compact />
          <button
            type="button"
            className="seq-icon-btn desktop-only"
            onClick={toggleSfx}
            title={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
          >
            {sfxMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            type="button"
            className="seq-icon-btn desktop-only"
            onClick={onOpenRules}
            title="Rules"
          >
            <BookOpen size={16} />
          </button>
          <button
            type="button"
            className="seq-icon-btn desktop-only"
            onClick={onLeave}
            title="Leave Room"
          >
            <LogOut size={16} />
          </button>
          <button
            type="button"
            className="seq-icon-btn mobile-only"
            onClick={() => setDrawerOpen(true)}
            title="Menu & Players"
          >
            <Menu size={18} />
          </button>
        </div>
      </header>

      {error && <div className="seq-error-toast">{error}</div>}

      {/* Main Arena: Board + Side Info (Desktop) */}
      <main className="game-arena">
        <div className="board-stage">
          <Board
            chips={doc.chips}
            sequences={doc.sequences}
            validTargets={validTargets}
            lastMove={doc.lastMove}
            selectedCard={selectedCard}
            isMyTurn={isMyTurn}
            onCellClick={handleCellClick}
          />
        </div>

        {/* Desktop Side Info Panel */}
        <aside className="game-side-panel desktop-only">
          <div className="seq-panel side-box">
            <div className="side-title">Players ({room.code})</div>
            <div className="side-players">
              {doc.turnOrder.map((pid) => {
                const pl = room.players.find((p) => p.id === pid);
                if (!pl) return null;
                const active = doc.currentTurnPlayerId === pid;
                const speaking = voice.speakers.has(pid);
                return (
                  <div key={pid} className={`side-player ${active ? 'is-active' : ''} ${speaking ? 'is-speaking' : ''}`}>
                    <span className="sp-dot" style={{ background: TEAM_META[pl.team]?.bg }} />
                    <span className="sp-name">
                      {pl.id.startsWith('ai_') && <Bot size={12} />} {pl.name}
                      {pl.id === you ? ' (You)' : ''}
                    </span>
                    <span className="sp-cards">{doc.handCounts?.[pid] ?? 0}🃏</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="seq-panel side-box">
            <div className="side-title">Deck &amp; Last Move</div>
            <div className="deck-stats">
              <span>Deck: <strong>{doc.deckCount}</strong></span>
              <span>Discard: <strong>{doc.discardCount}</strong></span>
            </div>
            {doc.lastMove ? (
              <div className="last-move-box">
                <strong>{doc.lastMove.playerName}</strong> played{' '}
                <span className="lm-card">{doc.lastMove.card}</span>{' '}
                {doc.lastMove.actionType === 'remove'
                  ? '(Removed chip)'
                  : doc.lastMove.actionType === 'wild'
                    ? '(Wild)'
                    : ''}
              </div>
            ) : (
              <div className="last-move-box muted">Match started — first move!</div>
            )}
          </div>
        </aside>
      </main>

      {/* Bottom Hand Dock */}
      <footer className="hand-dock">
        <div className="hand-status-row">
          <span className="hand-hint">
            {!isMyTurn
              ? `Waiting for ${currentPlayer?.name || 'opponent'}...`
              : selectedCard
                ? selectedIsDead
                  ? `${selectedCard} is DEAD (both spaces full) — tap Replace Dead Card`
                  : parseCard(selectedCard).jackType === 'two-eyed'
                    ? 'Two-Eyed Jack (Wild): Tap any open space on the board'
                    : parseCard(selectedCard).jackType === 'one-eyed'
                      ? 'One-Eyed Jack: Tap an opponent chip (not in a sequence) to remove'
                      : `Tap a glowing ${selectedCard} space on the board`
                : 'Select a card from your hand to see valid board spaces'}
          </span>

          {isMyTurn && selectedIsDead && !doc.deadCardUsedThisTurn && (
            <button
              type="button"
              className="seq-btn seq-btn-accent seq-btn-xs"
              onClick={() => handleDeadReplace(selectedCardIdx)}
            >
              <RefreshCw size={13} />
              <span>Replace Dead Card</span>
            </button>
          )}
        </div>

        <div className="hand-cards">
          {myHand.map((card, idx) => {
            const info = parseCard(card);
            const isSelected = selectedCardIdx === idx;
            const isDead = isCardDeadClient(card, doc.chips);
            return (
              <button
                key={`${card}_${idx}`}
                type="button"
                className={`hand-card ${info.isRed ? 'is-red' : ''} ${isSelected ? 'is-selected' : ''} ${isDead ? 'is-dead' : ''} ${info.jackType ? `jack-${info.jackType}` : ''}`}
                onClick={() => setSelectedCardIdx(isSelected ? null : idx)}
              >
                <span className="hc-pip-tl">
                  <span className="hc-rank">{info.rank}</span>
                  <span className="hc-suit-sm">{info.symbol}</span>
                </span>
                <span className="hc-center">
                  {info.jackType === 'two-eyed' ? '👁👁' : info.jackType === 'one-eyed' ? '👁' : info.symbol}
                </span>
                <span className="hc-pip-br">
                  <span className="hc-rank">{info.rank}</span>
                  <span className="hc-suit-sm">{info.symbol}</span>
                </span>
                {info.jackType === 'two-eyed' && <span className="hc-tag wild">WILD</span>}
                {info.jackType === 'one-eyed' && <span className="hc-tag remove">REM</span>}
                {isDead && <span className="hc-tag dead">DEAD</span>}
              </button>
            );
          })}
        </div>
      </footer>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="seq-modal-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="seq-modal" onClick={(e) => e.stopPropagation()}>
            <div className="seq-modal-head">
              <span className="seq-modal-title">Room {room.code} • Players</span>
              <button type="button" className="seq-icon-btn" onClick={() => setDrawerOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="seq-modal-body">
              <div className="side-players">
                {doc.turnOrder.map((pid) => {
                  const pl = room.players.find((p) => p.id === pid);
                  if (!pl) return null;
                  const active = doc.currentTurnPlayerId === pid;
                  return (
                    <div key={pid} className={`side-player ${active ? 'is-active' : ''}`}>
                      <span className="sp-dot" style={{ background: TEAM_META[pl.team]?.bg }} />
                      <span className="sp-name">{pl.name} {pl.id === you ? '(You)' : ''}</span>
                      <span className="sp-cards">{doc.handCounts?.[pid] ?? 0}🃏</span>
                    </div>
                  );
                })}
              </div>
              <div className="drawer-actions">
                <button type="button" className="seq-btn seq-btn-ghost" onClick={toggleSfx}>
                  {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  <span>{sfxMuted ? 'Unmute SFX' : 'Mute SFX'}</span>
                </button>
                <button type="button" className="seq-btn seq-btn-ghost" onClick={() => { setDrawerOpen(false); onOpenRules(); }}>
                  <BookOpen size={15} />
                  <span>Rules</span>
                </button>
                <button type="button" className="seq-btn seq-btn-danger-ghost" onClick={onLeave}>
                  <LogOut size={15} />
                  <span>Leave Room</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
