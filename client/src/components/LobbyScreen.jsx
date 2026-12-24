import React, { useState } from 'react';
import { Copy, Check, Bot, Play, LogOut, UserMinus, Sparkles, BookOpen, Eye, HelpCircle } from 'lucide-react';
import { MODE_OPTIONS, TEAM_META } from '../utils/constants';
import VoiceBar from './VoiceBar';

export default function LobbyScreen({
  room,
  you,
  voice,
  onSetMode,
  onSetWinLines,
  onSwitchTeam,
  onAddBot,
  onRemovePlayer,
  onStartGame,
  onLeave,
  onOpenRules,
  onOpenHelp,
  error,
}) {
  const [copied, setCopied] = useState(false);
  const isHost = room.hostId === you;
  const modeCfg = MODE_OPTIONS.find((m) => m.id === room.mode) || MODE_OPTIONS[0];
  const winLines = room.sequencesToWin || modeCfg.defaultLines || 2;
  const expectedPerTeam = modeCfg.maxPlayers / modeCfg.teamCount;

  const copyInvite = () => {
    const url = `${window.location.origin}/Sequence/#code=${room.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const activePlayers = room.players.filter((p) => !p.isObserver && p.team >= 0);
  const observers = room.players.filter((p) => p.isObserver || p.team < 0);
  const me = room.players.find((p) => p.id === you);
  const amObserver = Boolean(me?.isObserver || me?.team < 0);

  const teams = Array.from({ length: modeCfg.teamCount }, (_, t) => ({
    meta: TEAM_META[t],
    players: activePlayers.filter((p) => p.team === t),
  }));

  const isBalanced =
    activePlayers.length === modeCfg.maxPlayers &&
    teams.every((t) => t.players.length === expectedPerTeam);

  return (
    <div className="seq-screen seq-lobby">
      <header className="lobby-header">
        <div className="lobby-room-id">
          <span className="room-tag">ROOM</span>
          <span className="room-code">{room.code}</span>
          <button type="button" className="seq-btn seq-btn-ghost" onClick={copyInvite}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied!' : 'Invite Link'}</span>
          </button>
        </div>

        <div className="lobby-actions">
          <VoiceBar voice={voice} />
          <button type="button" className="seq-btn seq-btn-ghost" onClick={onOpenRules}>
            <BookOpen size={15} />
            <span>Rules</span>
          </button>
          <button type="button" className="seq-btn seq-btn-danger-ghost" onClick={onLeave}>
            <LogOut size={15} />
            <span>Leave</span>
          </button>
          <button type="button" className="seq-icon-btn" onClick={onOpenHelp} title="Guided Help">
            <HelpCircle size={16} />
          </button>
        </div>
      </header>

      <main className="lobby-main">
        {error && <div className="seq-error-banner">{error}</div>}

        <div className="lobby-config-bar seq-panel">
          <div>
            <div className="field-label">Game Mode</div>
            {isHost ? (
              <div className="lobby-mode-controls">
                <div className="lobby-mode-pills">
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      className={`mode-pill ${room.mode === m.id ? 'active' : ''}`}
                      onClick={() => onSetMode(m.id, m.defaultLines)}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <div className="lobby-lines-row">
                  <span className="field-label" style={{ margin: 0 }}>Lines to Win:</span>
                  <button
                    type="button"
                    className={`mode-pill ${winLines === 1 ? 'active' : ''}`}
                    onClick={() => onSetWinLines(1)}
                  >
                    1 Line
                  </button>
                  <button
                    type="button"
                    className={`mode-pill ${winLines === 2 ? 'active' : ''}`}
                    onClick={() => onSetWinLines(2)}
                  >
                    2 Lines
                  </button>
                </div>
              </div>
            ) : (
              <div className="mode-readonly">{modeCfg.label} • {winLines} {winLines === 1 ? 'Line' : 'Lines'} to Win</div>
            )}
          </div>

          <div className="lobby-seat-counter">
            <span>Seats Filled</span>
            <strong>{activePlayers.length} / {modeCfg.maxPlayers}</strong>
          </div>
        </div>

        <div className={`teams-grid cols-${modeCfg.teamCount}`}>
          {teams.map(({ meta, players }) => (
            <div key={meta.id} className="seq-panel team-card" style={{ borderColor: meta.color }}>
              <div className="team-card-head">
                <div className="team-title">
                  <span className="team-chip-dot" style={{ background: meta.bg }} />
                  <span>{meta.name} Team</span>
                  <span className="team-count">{players.length}/{expectedPerTeam}</span>
                </div>
                <button
                  type="button"
                  className="seq-btn seq-btn-xs"
                  onClick={() => onSwitchTeam(meta.id)}
                >
                  Join Team
                </button>
              </div>

              <div className="team-players">
                {players.map((p) => {
                  const isBot = p.id.startsWith('ai_');
                  const isSpeaking = voice.speakers.has(p.id);
                  return (
                    <div key={p.id} className={`lobby-player ${isSpeaking ? 'is-speaking' : ''}`}>
                      <div className="lp-info">
                        {isBot && <Bot size={14} className="bot-icon" />}
                        <span className="lp-name">{p.name}</span>
                        {p.id === you && <span className="you-badge">YOU</span>}
                        {p.id === room.hostId && <span className="host-badge">HOST</span>}
                      </div>
                      {isHost && p.id !== you && (
                        <button
                          type="button"
                          className="seq-icon-btn"
                          onClick={() => onRemovePlayer(p.id)}
                          title="Remove player"
                        >
                          <UserMinus size={14} />
                        </button>
                      )}
                    </div>
                  );
                })}
                {players.length === 0 && <div className="empty-team">No players yet</div>}
              </div>
            </div>
          ))}
        </div>

        <div className="seq-panel observer-panel">
          <div className="team-card-head" style={{ marginBottom: observers.length > 0 ? 10 : 0 }}>
            <div className="team-title">
              <Eye size={15} style={{ color: '#94a3b8' }} />
              <span>Observers ({observers.length})</span>
            </div>
            {!amObserver && (
              <button
                type="button"
                className="seq-btn seq-btn-xs"
                onClick={() => onSwitchTeam(-1)}
              >
                Watch as Observer
              </button>
            )}
          </div>
          {observers.length > 0 && (
            <div className="observer-list">
              {observers.map((o) => (
                <div key={o.id} className="lobby-player">
                  <div className="lp-info">
                    <Eye size={13} style={{ color: '#94a3b8' }} />
                    <span className="lp-name">{o.name}</span>
                    {o.id === you && <span className="you-badge">YOU</span>}
                    {o.id === room.hostId && <span className="host-badge">HOST</span>}
                  </div>
                  {isHost && o.id !== you && (
                    <button
                      type="button"
                      className="seq-icon-btn"
                      onClick={() => onRemovePlayer(o.id)}
                      title="Remove observer"
                    >
                      <UserMinus size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lobby-footer">
          {isHost ? (
            <>
              {activePlayers.length < modeCfg.maxPlayers && (
                <button type="button" className="seq-btn seq-btn-ghost seq-btn-lg" onClick={onAddBot}>
                  <Bot size={17} />
                  <span>Add AI Bot</span>
                </button>
              )}
              {!isBalanced && (
                <button
                  type="button"
                  className="seq-btn seq-btn-accent seq-btn-lg"
                  onClick={() => onStartGame(true)}
                >
                  <Sparkles size={17} />
                  <span>Auto-Fill Bots &amp; Start</span>
                </button>
              )}
              <button
                type="button"
                className="seq-btn seq-btn-primary seq-btn-lg"
                disabled={!isBalanced}
                onClick={() => onStartGame(false)}
              >
                <Play size={17} />
                <span>Start Match</span>
              </button>
            </>
          ) : (
            <div className="waiting-host-banner">Waiting for host to start the match...</div>
          )}
        </div>
      </main>
    </div>
  );
}
