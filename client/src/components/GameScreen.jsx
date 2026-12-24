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
  Layers,
  Sparkles,
  Eye,
  HelpCircle,
} from 'lucide-react';
import Board from './Board';
import VoiceBar from './VoiceBar';
import ConfettiBurst from './ConfettiBurst';
import { CardCenterArt, JokerEmblem, SuitSvg } from './CardArt';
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
  cardTheme,
  setCardTheme,
  onPlayCard,
  onDeadCard,
  onOpenRules,
  onOpenHelp,
  onLeave,
  error,
}) {
  const [selectedCardIdx, setSelectedCardIdx] = useState(null);
  const [sfxMuted, setSfxMuted] = useState(sfx.muted);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [flyingChip, setFlyingChip] = useState(null);
  const [seqBanner, setSeqBanner] = useState(null);
  const [jackShowcase, setJackShowcase] = useState(null);

  const me = room.players.find((p) => p.id === you);
  const isObserver = Boolean(me?.isObserver || me?.team === -1);
  const myTeam = me && me.team >= 0 ? me.team : 0;
  const isMyTurn = !isObserver && doc.currentTurnPlayerId === you;
  const observers = room.players.filter((p) => p.isObserver || p.team < 0);
  const currentPlayer = room.players.find((p) => p.id === doc.currentTurnPlayerId);
  const myHand = doc.myHand || [];

  const selectedCard =
    selectedCardIdx !== null && selectedCardIdx < myHand.length ? myHand[selectedCardIdx] : null;

  const validTargets = useMemo(() => {
    if (!isMyTurn || !selectedCard) return new Set();
    return getValidTargetsClient(selectedCard, myTeam, doc.chips, doc.sequences);
  }, [isMyTurn, selectedCard, myTeam, doc.chips, doc.sequences]);

  useEffect(() => {
    if (selectedCardIdx !== null && selectedCardIdx >= myHand.length) {
      setSelectedCardIdx(null);
    }
  }, [myHand.length, selectedCardIdx]);

  useEffect(() => {
    if (!doc.lastMove) return;
    let bTimer = null;
    let jTimer = null;

    if (doc.lastMove.finishedPlace === 1 && doc.teamCount === 3) {
      sfx.playVictory();
      setSeqBanner({
        id: Date.now(),
        team: doc.lastMove.team,
        playerName: doc.lastMove.playerName,
        count: doc.lastMove.newSequencesCount,
        firstPlaceContinued: true,
      });
      bTimer = setTimeout(() => setSeqBanner(null), 3200);
    } else if (doc.lastMove.newSequencesCount > 0) {
      sfx.playSequence();
      setSeqBanner({
        id: Date.now(),
        team: doc.lastMove.team,
        playerName: doc.lastMove.playerName,
        count: doc.lastMove.newSequencesCount,
      });
      bTimer = setTimeout(() => setSeqBanner(null), 2400);
    } else if (doc.lastMove.actionType === 'remove') {
      sfx.playRemoveJack();
    } else if (doc.lastMove.actionType === 'wild') {
      sfx.playWildJack();
    } else if (doc.lastMove.actionType === 'joker') {
      sfx.playJokerCorner();
    } else if (doc.lastMove.actionType === 'dead_card') {
      sfx.playDeadCard();
    } else {
      sfx.playChipPlace();
    }

    if (doc.lastMove.actionType !== 'dead_card') {
      const isPowerup =
        doc.lastMove.actionType === 'wild' ||
        doc.lastMove.actionType === 'remove' ||
        doc.lastMove.actionType === 'joker';
      setJackShowcase({
        id: Date.now(),
        isPowerup,
        ...doc.lastMove,
      });
      jTimer = setTimeout(() => setJackShowcase(null), isPowerup ? 2050 : 1400);
    }

    if (doc.lastMove.actionType === 'place' || doc.lastMove.actionType === 'wild' || doc.lastMove.actionType === 'joker') {
      let holder = null;
      if (doc.lastMove.playerId === you) {
        const desktopHolder = document.getElementById('seq-chip-holder');
        const mobileHolder = document.getElementById('seq-chip-holder-mobile');
        holder =
          desktopHolder && desktopHolder.getBoundingClientRect().width > 0
            ? desktopHolder
            : mobileHolder;
      } else {
        const oppDesktop = document.querySelector(`[data-player-row="${doc.lastMove.playerId}"]`);
        const oppMobile = document.querySelector('.mobile-subbar-scores');
        holder =
          oppDesktop && oppDesktop.getBoundingClientRect().width > 0
            ? oppDesktop
            : oppMobile;
      }
      const target = document.querySelector(`[data-cell="${doc.lastMove.r},${doc.lastMove.c}"]`);
      if (holder && target) {
        const hRect = holder.getBoundingClientRect();
        const tRect = target.getBoundingClientRect();
        const id = Date.now();
        setFlyingChip({
          id,
          cellKey: `${doc.lastMove.r},${doc.lastMove.c}`,
          team: doc.lastMove.team,
          fromX: hRect.left + hRect.width / 2,
          fromY: hRect.top + hRect.height / 2,
          dx: (tRect.left + tRect.width / 2) - (hRect.left + hRect.width / 2),
          dy: (tRect.top + tRect.height / 2) - (hRect.top + hRect.height / 2),
          size: Math.max(22, tRect.width * 0.72),
        });
        const timer = setTimeout(() => setFlyingChip(null), 340);
        return () => {
          clearTimeout(timer);
          if (bTimer) clearTimeout(bTimer);
          if (jTimer) clearTimeout(jTimer);
        };
      }
    }
    return () => {
      if (bTimer) clearTimeout(bTimer);
      if (jTimer) clearTimeout(jTimer);
    };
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
  const discardInfo = doc.discardTop ? parseCard(doc.discardTop) : null;

  const hintText = !isMyTurn
    ? `Waiting for ${currentPlayer?.name || 'opponent'}...`
    : selectedCard
      ? selectedIsDead
        ? `${selectedCard} is DEAD — replace it to draw a new card`
        : parseCard(selectedCard).isJoker
          ? 'Joker — click any open corner on the board'
          : parseCard(selectedCard).jackType === 'two-eyed'
            ? 'Two-Eyed Jack (Wild) — click any open non-corner space'
            : parseCard(selectedCard).jackType === 'one-eyed'
              ? 'One-Eyed Jack — click an opponent chip to remove it'
              : `Click a highlighted ${selectedCard} space on the board`
      : 'Select a card to highlight valid board spaces';

  const renderHandCard = (card, idx) => {
    const info = parseCard(card);
    const isSelected = selectedCardIdx === idx;
    const isDead = isCardDeadClient(card, doc.chips);
    return (
      <button
        key={`${card}_${idx}`}
        type="button"
        className={`hand-card ${info.isRed ? 'is-red' : ''} ${isSelected ? 'is-selected' : ''} ${isDead ? 'is-dead' : ''} ${info.isJoker ? 'is-joker-card' : ''} ${info.jackType ? `jack-${info.jackType}` : ''}`}
        onClick={() => setSelectedCardIdx(isSelected ? null : idx)}
      >
        <span className="hc-pip-tl">
          <span className="hc-rank">{info.isJoker ? 'JKR' : info.rank}</span>
          {info.isJoker ? <JokerEmblem className="hc-joker-mini" /> : <SuitSvg suit={info.suit} className="hc-suit-svg" />}
        </span>
        <span className="hc-center">
          <CardCenterArt info={info} />
        </span>
        <span className="hc-pip-br">
          <span className="hc-rank">{info.isJoker ? 'JKR' : info.rank}</span>
          {!info.isJoker && <SuitSvg suit={info.suit} className="hc-suit-svg" />}
        </span>
        {info.isJoker && <span className="hc-tag joker">CORNER</span>}
        {info.jackType === 'two-eyed' && <span className="hc-tag wild">WILD</span>}
        {info.jackType === 'one-eyed' && <span className="hc-tag remove">REM</span>}
        {isDead && <span className="hc-tag dead">DEAD</span>}
      </button>
    );
  };

  return (
    <div className="seq-screen seq-game">
      {/* Top HUD */}
      <header className="game-topbar">
        <div className="topbar-left">
          <div className="brand-mini">
            <Sparkles size={14} />
            <span>SEQUENCE</span>
          </div>
          <div className="room-chip-badge">Room {room.code}</div>
          <div className="mobile-only mobile-turn-badge" style={{ borderColor: isObserver ? '#94a3b8' : TEAM_META[currentPlayer?.team || 0]?.color }}>
            <span className="turn-dot" style={{ background: isObserver ? '#94a3b8' : TEAM_META[currentPlayer?.team || 0]?.color }} />
            <span>
              {isObserver
                ? `Observing • ${currentPlayer?.name?.split(' ')[0] || 'Match'}`
                : isMyTurn
                  ? 'YOUR TURN'
                  : `${currentPlayer?.name?.split(' ')[0] || 'Opponent'}'s Turn`}
            </span>
          </div>
        </div>

        <div className="game-scores-bar desktop-only">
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
            onClick={() => setCardTheme(cardTheme === 'light' ? 'dark' : 'light')}
            title={`Cards: ${cardTheme === 'light' ? 'White' : 'Black'} (click to switch)`}
          >
            <span style={{ fontSize: 12, fontWeight: 800 }}>{cardTheme === 'light' ? 'W' : 'B'}</span>
          </button>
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
            className="seq-icon-btn desktop-only"
            onClick={onOpenHelp}
            title="Guided Help Overlay"
          >
            <HelpCircle size={16} />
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

      {/* Clean 2-Row Mobile Stats Strip (Row 1: Teams, Row 2: Deck + 2-Eye + 1-Eye + Joker left) */}
      <div className="mobile-subbar mobile-only-block">
        <div className="mobile-subbar-row1">
          {teamSeqCounts.map(({ meta, count }) => (
            <div
              key={meta.id}
              className={`ms-score-item ${meta.id === myTeam ? 'is-mine' : ''}`}
            >
              <span className="score-dot" style={{ background: meta.bg }} />
              <span className="ms-name">{meta.name}</span>
              <strong className="ms-val">{count}/{doc.sequencesToWin}</strong>
            </div>
          ))}
        </div>
        <div className="mobile-subbar-row2">
          <div className="ms-deck" title="Cards remaining in deck">
            <Layers size={12} />
            <span>Deck: <strong>{doc.deckCount}</strong></span>
          </div>
          <div className="ms-jacks">
            <span className="ms-jk wild">2-Eye: <strong>{doc.jacksStats?.twoEyedLeft ?? 4}</strong></span>
            <span className="ms-jk rem">1-Eye: <strong>{doc.jacksStats?.oneEyedLeft ?? 4}</strong></span>
            <span className="ms-jk joker">Joker: <strong>{doc.jacksStats?.jokersLeft ?? 4}</strong></span>
          </div>
          <div id="seq-chip-holder-mobile" className="chip-holder-tray is-mini" title="Your Team Chip Holder">
            <span className="holder-chip c1" style={{ background: TEAM_META[myTeam]?.bg }} />
            <span className="holder-chip c2" style={{ background: TEAM_META[myTeam]?.bg }} />
            <span className="holder-chip c3" style={{ background: TEAM_META[myTeam]?.bg }} />
          </div>
        </div>
      </div>

      {error && <div className="seq-error-toast">{error}</div>}

      {/* Main Widescreen Tabletop Arena */}
      <main className="game-arena">
        {/* Left Sidebar (Desktop) */}
        <aside className="game-left-panel desktop-only">
          <div className="seq-panel side-box">
            <div
              className={`turn-banner ${isMyTurn ? 'is-mine' : ''}`}
              style={{ borderColor: TEAM_META[currentPlayer?.team || 0]?.color }}
            >
              <span
                className="turn-dot"
                style={{ background: TEAM_META[currentPlayer?.team || 0]?.color }}
              />
              <div>
                <div className="turn-label">{isMyTurn ? 'YOUR TURN' : 'CURRENT TURN'}</div>
                <div className="turn-player-name">{currentPlayer?.name || 'Player'}</div>
              </div>
            </div>

            <div className="side-title" style={{ marginTop: 14 }}>Players &amp; Teams</div>
            <div className="side-players">
              {doc.turnOrder.map((pid) => {
                const pl = room.players.find((p) => p.id === pid);
                if (!pl) return null;
                const active = doc.currentTurnPlayerId === pid;
                const speaking = voice.speakers.has(pid);
                return (
                  <div
                    key={pid}
                    data-player-row={pid}
                    className={`side-player ${active ? 'is-active' : ''} ${speaking ? 'is-speaking' : ''}`}
                  >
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
            <div className="side-title">Table Deck &amp; Discard</div>
            <div className="table-piles">
              <div className="pile-card-back">
                <Layers size={18} />
                <strong>{doc.deckCount}</strong>
                <span>Deck</span>
              </div>
              <div className={`pile-discard ${discardInfo?.isRed ? 'is-red' : ''}`}>
                {discardInfo ? (
                  <>
                    <span className="pd-rank">{discardInfo.isJoker ? 'JKR' : discardInfo.rank}</span>
                    {discardInfo.isJoker ? (
                      <CardCenterArt info={discardInfo} />
                    ) : (
                      <SuitSvg suit={discardInfo.suit} className="pd-suit-svg" />
                    )}
                  </>
                ) : (
                  <span className="pd-empty">Empty</span>
                )}
              </div>
            </div>

            <div className="jacks-tracker-box">
              <div className="jt-row">
                <span className="jt-badge wild">2-Eye Wild</span>
                <span><strong>{doc.jacksStats?.twoEyedLeft ?? 4}</strong> left • {doc.jacksStats?.twoEyedUsed ?? 0} used</span>
              </div>
              <div className="jt-row">
                <span className="jt-badge rem">1-Eye Rem</span>
                <span><strong>{doc.jacksStats?.oneEyedLeft ?? 4}</strong> left • {doc.jacksStats?.oneEyedUsed ?? 0} used</span>
              </div>
              <div className="jt-row">
                <span className="jt-badge joker">Jokers</span>
                <span><strong>{doc.jacksStats?.jokersLeft ?? 4}</strong> left • {doc.jacksStats?.jokersUsed ?? 0} used</span>
              </div>
            </div>

            {doc.lastMove ? (
              <div className="last-move-box">
                <strong>{doc.lastMove.playerName || 'Player'}</strong>{' '}
                {doc.lastMove.actionType === 'dead_card' ? (
                  <>discarded dead <span className="lm-card">{doc.lastMove.card}</span></>
                ) : (
                  <>
                    played <span className="lm-card">{doc.lastMove.card}</span>{' '}
                    {doc.lastMove.actionType === 'remove'
                      ? '(Removed chip)'
                      : doc.lastMove.actionType === 'wild'
                        ? '(Wild)'
                        : doc.lastMove.actionType === 'joker'
                          ? '(Corner)'
                          : ''}
                  </>
                )}
              </div>
            ) : (
              <div className="last-move-box muted">Match started — first move!</div>
            )}
          </div>
        </aside>

        {/* Center Board Stage */}
        <div className={`board-stage ${isMyTurn ? 'is-my-turn-stage' : ''}`}>
          {isMyTurn && (
            <div className="your-turn-floating-pill">
              <span className="yt-pulse" />
              <span>YOUR TURN — PLAY A CARD</span>
            </div>
          )}
          <Board
            chips={doc.chips}
            sequences={doc.sequences}
            validTargets={validTargets}
            lastMove={doc.lastMove}
            selectedCard={selectedCard}
            isMyTurn={isMyTurn}
            flyingCellKey={flyingChip?.cellKey}
            onCellClick={handleCellClick}
          />
        </div>

        {/* Right Hand & Action Panel (Desktop) */}
        <aside className="game-right-panel desktop-only">
          <div className={`seq-panel hand-panel-desktop ${isMyTurn ? 'is-my-turn-panel' : ''}`}>
            <div className="hand-panel-head">
              <span className="side-title" style={{ margin: 0 }}>
                {isObserver ? 'Observer Mode' : `Your Hand (${myHand.length})`}
              </span>
              {!isObserver ? (
                <div id="seq-chip-holder" className="chip-holder-tray" title="Your Team Chip Holder">
                  <span className="holder-chip c1" style={{ background: TEAM_META[myTeam]?.bg }} />
                  <span className="holder-chip c2" style={{ background: TEAM_META[myTeam]?.bg }} />
                  <span className="holder-chip c3" style={{ background: TEAM_META[myTeam]?.bg }} />
                  <span className="holder-label" style={{ color: TEAM_META[myTeam]?.color }}>{TEAM_META[myTeam]?.name}</span>
                </div>
              ) : (
                <span className="observer-pill"><Eye size={13} /> Spectating</span>
              )}
            </div>

            {isObserver ? (
              <div className="desktop-hint-box">
                You are observing this match live. You can watch all moves, scores, and join party voice chat!
              </div>
            ) : (
              <>
                <div className={`desktop-hint-box ${isMyTurn ? 'is-active' : ''}`}>
                  {hintText}
                </div>

                {isMyTurn && selectedIsDead && !doc.deadCardUsedThisTurn && (
                  <button
                    type="button"
                    className="seq-btn seq-btn-accent seq-btn-lg"
                    onClick={() => handleDeadReplace(selectedCardIdx)}
                  >
                    <RefreshCw size={15} />
                    <span>Replace Dead Card</span>
                  </button>
                )}

                <div className="hand-grid-desktop">
                  {myHand.map((card, idx) => renderHandCard(card, idx))}
                </div>
              </>
            )}

            <div className="jacks-legend-mini">
              <div><span className="jl-dot wild">J♦ / J♣</span> Two-Eyed = Wild</div>
              <div><span className="jl-dot rem">J♠ / J♥</span> One-Eyed = Remove</div>
              <div><span className="jl-dot joker">JOKER</span> Claim Any Open Corner</div>
            </div>
          </div>
        </aside>
      </main>

      {/* Mobile Bottom Hand Dock */}
      <footer className={`hand-dock mobile-only-block ${isMyTurn ? 'is-my-turn-dock' : ''}`}>
        {isObserver ? (
          <div className="observer-mobile-dock">
            <Eye size={15} />
            <span>Observing match live • {observers.length} spectator{observers.length === 1 ? '' : 's'}</span>
          </div>
        ) : (
          <>
            <div className="hand-status-row">
              {doc.lastMove && (
                <span className="mobile-last-played">
                  Last: <strong>{doc.lastMove.playerName?.split(' ')[0] || 'Player'}</strong> →{' '}
                  <span className="lm-card">{doc.lastMove.card === 'JOKER' ? '🃏' : doc.lastMove.card}</span>
                </span>
              )}
              <span className="hand-hint">{hintText}</span>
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
              {myHand.map((card, idx) => renderHandCard(card, idx))}
            </div>
          </>
        )}
      </footer>

      {flyingChip && (
        <div
          key={flyingChip.id}
          className="seq-flying-chip"
          style={{
            left: flyingChip.fromX - flyingChip.size / 2,
            top: flyingChip.fromY - flyingChip.size / 2,
            width: flyingChip.size,
            height: flyingChip.size,
            background: TEAM_META[flyingChip.team]?.bg,
            boxShadow: `0 0 20px ${TEAM_META[flyingChip.team]?.glow}`,
            '--fly-dx': `${flyingChip.dx}px`,
            '--fly-dy': `${flyingChip.dy}px`,
          }}
        />
      )}

      {jackShowcase && (
        <div
          key={jackShowcase.id}
          className={`seq-jack-showcase is-${jackShowcase.actionType} ${jackShowcase.isPowerup ? 'is-powerup' : 'is-normal'}`}
        >
          {jackShowcase.isPowerup && (
            <>
              <span className="powerup-rays" aria-hidden="true" />
              <span className="powerup-orbit" aria-hidden="true" />
            </>
          )}
          <div className={`sjs-card ${parseCard(jackShowcase.card).isRed ? 'is-red' : ''}`}>
            {jackShowcase.card === 'JOKER' ? (
              <CardCenterArt info={parseCard('JOKER')} />
            ) : (
              <div className="sjs-card-inner">
                <span className="sjs-rank">{parseCard(jackShowcase.card).rank}</span>
                <SuitSvg suit={parseCard(jackShowcase.card).suit} className="sjs-suit-svg" />
              </div>
            )}
          </div>
          <div className="sjs-info">
            <div className="sjs-title">
              {jackShowcase.actionType === 'joker'
                ? 'JOKER • CORNER CLAIMED!'
                : jackShowcase.actionType === 'wild'
                  ? 'TWO-EYED JACK • WILD!'
                  : jackShowcase.actionType === 'remove'
                    ? 'ONE-EYED JACK • REMOVED!'
                    : `${parseCard(jackShowcase.card).rank}${parseCard(jackShowcase.card).symbol} PLAYED`}
            </div>
            <div className="sjs-sub">
              {jackShowcase.playerName || 'Player'}{' '}
              {jackShowcase.actionType === 'joker'
                ? 'claimed a corner'
                : jackShowcase.actionType === 'wild'
                  ? 'placed a wild chip'
                  : jackShowcase.actionType === 'remove'
                    ? 'removed an opponent chip'
                    : 'placed a chip'}
            </div>
          </div>
        </div>
      )}

      {seqBanner && (
        <>
          <ConfettiBurst key={seqBanner.id} active />
          <div
            className="seq-line-celebration"
            style={{ borderColor: TEAM_META[seqBanner.team]?.color }}
          >
            <Sparkles size={18} style={{ color: TEAM_META[seqBanner.team]?.color }} />
            <span>
              {seqBanner.firstPlaceContinued ? (
                <>
                  <strong>{TEAM_META[seqBanner.team]?.name}</strong> won 1st Place! Remaining 2 teams play for 2nd Place!
                </>
              ) : (
                <>
                  <strong>{TEAM_META[seqBanner.team]?.name}</strong> completed{' '}
                  {seqBanner.count > 1 ? `${seqBanner.count} Sequences!` : 'a Sequence!'}
                </>
              )}
            </span>
          </div>
        </>
      )}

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
              <div className="jacks-tracker-box" style={{ marginTop: 12 }}>
                <div className="jt-row">
                  <span className="jt-badge wild">2-Eye Wild</span>
                  <span><strong>{doc.jacksStats?.twoEyedLeft ?? 4}</strong> left • {doc.jacksStats?.twoEyedUsed ?? 0} used</span>
                </div>
                <div className="jt-row">
                  <span className="jt-badge rem">1-Eye Rem</span>
                  <span><strong>{doc.jacksStats?.oneEyedLeft ?? 4}</strong> left • {doc.jacksStats?.oneEyedUsed ?? 0} used</span>
                </div>
              </div>
              <div className="drawer-actions">
                <button
                  type="button"
                  className="seq-btn seq-btn-ghost"
                  onClick={() => setCardTheme(cardTheme === 'light' ? 'dark' : 'light')}
                >
                  <span>Card Style: {cardTheme === 'light' ? 'White' : 'Black'}</span>
                </button>
                <button type="button" className="seq-btn seq-btn-ghost" onClick={toggleSfx}>
                  {sfxMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  <span>{sfxMuted ? 'Unmute SFX' : 'Mute SFX'}</span>
                </button>
                <button type="button" className="seq-btn seq-btn-ghost" onClick={() => { setDrawerOpen(false); onOpenHelp(); }}>
                  <HelpCircle size={15} />
                  <span>Guided Help Tour</span>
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
