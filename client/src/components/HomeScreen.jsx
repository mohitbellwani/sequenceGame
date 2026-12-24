import React, { useState } from 'react';
import { Sparkles, Users, ArrowRight, BookOpen, Trophy, Palette, HelpCircle } from 'lucide-react';
import { MODE_OPTIONS, THEMES } from '../utils/constants';

export default function HomeScreen({
  playerName,
  setPlayerName,
  initialCode,
  onCreateRoom,
  onJoinRoom,
  onOpenRules,
  onOpenHelp,
  onOpenHistory,
  themeId,
  setThemeId,
  cardTheme,
  setCardTheme,
  error,
}) {
  const [selectedMode, setSelectedMode] = useState('2p');
  const [winLines, setWinLines] = useState(2);
  const [joinCode, setJoinCode] = useState(initialCode || '');

  const selectMode = (m) => {
    setSelectedMode(m.id);
    setWinLines(m.defaultLines || 2);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    onCreateRoom(selectedMode, winLines);
  };

  const handleJoin = (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  };

  return (
    <div className="seq-screen seq-home">
      <header className="home-topbar">
        <div className="brand-pill">
          <Sparkles size={14} />
          <span>SEQUENCE</span>
        </div>
        <div className="topbar-actions">
          <button type="button" className="seq-btn seq-btn-ghost" onClick={onOpenHistory}>
            <Trophy size={15} />
            <span>History</span>
          </button>
          <button type="button" className="seq-btn seq-btn-ghost" onClick={onOpenRules}>
            <BookOpen size={15} />
            <span>Rules</span>
          </button>
          <button type="button" className="seq-icon-btn" onClick={onOpenHelp} title="Guided Help">
            <HelpCircle size={16} />
          </button>
        </div>
      </header>

      <main className="home-main">
        <div className="home-hero">
          <h1>SEQUENCE</h1>
          <p>
            Classic 10×10 board strategy &amp; card tactics. Two-Eyed Wild Jacks, One-Eyed Removals, AI Bots &amp; Live Party Voice.
          </p>
        </div>

        {error && <div className="seq-error-banner">{error}</div>}

        <div className="home-card-grid">
          <div className="seq-panel">
            <label className="field-label" htmlFor="playerNameInput">Your Display Name</label>
            <input
              id="playerNameInput"
              name="playerName"
              className="seq-input"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={18}
              placeholder="Enter your name"
            />

            <div className="theme-row">
              <span className="field-label"><Palette size={13} /> Table Theme</span>
              <div className="theme-dots">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`theme-dot ${themeId === t.id ? 'active' : ''}`}
                    style={{ background: t.swatch || t.accent }}
                    title={t.name}
                    onClick={() => setThemeId(t.id)}
                  />
                ))}
              </div>
            </div>

            <div className="theme-row">
              <span className="field-label">Card Style</span>
              <div className="card-style-pills">
                <button
                  type="button"
                  className={`mode-pill ${cardTheme === 'light' ? 'active' : ''}`}
                  onClick={() => setCardTheme('light')}
                >
                  White
                </button>
                <button
                  type="button"
                  className={`mode-pill ${cardTheme === 'dark' ? 'active' : ''}`}
                  onClick={() => setCardTheme('dark')}
                >
                  Black
                </button>
              </div>
            </div>

            <form onSubmit={handleCreate} className="create-section">
              <div className="field-label">Select Game Mode</div>
              <div className="mode-list">
                {MODE_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`mode-option ${selectedMode === m.id ? 'active' : ''}`}
                    onClick={() => selectMode(m)}
                  >
                    <div className="mode-title">{m.label}</div>
                    <div className="mode-sub">{m.sub}</div>
                  </button>
                ))}
              </div>

              <div className="theme-row" style={{ marginTop: 8, marginBottom: 12 }}>
                <span className="field-label" style={{ margin: 0 }}>Lines to Win</span>
                <div className="card-style-pills">
                  <button
                    type="button"
                    className={`mode-pill ${winLines === 1 ? 'active' : ''}`}
                    onClick={() => setWinLines(1)}
                  >
                    1 Line
                  </button>
                  <button
                    type="button"
                    className={`mode-pill ${winLines === 2 ? 'active' : ''}`}
                    onClick={() => setWinLines(2)}
                  >
                    2 Lines
                  </button>
                </div>
              </div>

              <button type="submit" className="seq-btn seq-btn-primary seq-btn-lg">
                <Users size={17} />
                <span>Create Room</span>
              </button>
            </form>
          </div>

          <div className="seq-panel join-panel">
            <h3>Join Existing Room</h3>
            <p className="panel-sub">Have a 6-character room code or invite link? Enter it below to jump straight into the lobby.</p>
            <form onSubmit={handleJoin} className="join-form">
              <input
                id="joinCodeInput"
                name="joinCode"
                className="seq-input code-input"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder="ROOM CODE"
              />
              <button type="submit" className="seq-btn seq-btn-accent seq-btn-lg" disabled={joinCode.trim().length < 4}>
                <span>Join Room</span>
                <ArrowRight size={17} />
              </button>
            </form>

            <div className="jacks-quick-card">
              <div className="jq-row">
                <span className="jq-badge wild">J♦ / J♣</span>
                <span>Two-Eyed Jack = <strong>Wild</strong> (place anywhere)</span>
              </div>
              <div className="jq-row">
                <span className="jq-badge remove">J♠ / J♥</span>
                <span>One-Eyed Jack = <strong>Remove</strong> opponent chip</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
