import React, { useCallback, useEffect, useRef, useState } from 'react';
import HomeScreen from './components/HomeScreen';
import LobbyScreen from './components/LobbyScreen';
import GameScreen from './components/GameScreen';
import VictoryScreen from './components/VictoryScreen';
import AuroraCanvas from './components/AuroraCanvas';
import HelpTour from './components/HelpTour';
import { HistoryModal, RulesModal } from './components/Modals';
import { THEMES } from './utils/constants';
import { useLivekitVoice } from './utils/voice';

function getOrCreatePlayerId() {
  let id = sessionStorage.getItem('seq_player_id') || localStorage.getItem('seq_player_id');
  if (!id) {
    id = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    localStorage.setItem('seq_player_id', id);
  }
  sessionStorage.setItem('seq_player_id', id);
  return id;
}

function parseHashCode() {
  const m = (window.location.hash || '').match(/code=([A-Z0-9]{4,6})/i);
  return m ? m[1].toUpperCase() : '';
}

export default function App() {
  const [playerId] = useState(getOrCreatePlayerId);
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('seq_player_name') || 'Player');
  const [themeId, setThemeId] = useState(() => localStorage.getItem('seq_theme') || 'aurora');
  const [cardTheme, setCardTheme] = useState(() => localStorage.getItem('seq_card_theme') || 'light');
  const [room, setRoom] = useState(null);
  const [doc, setDoc] = useState(null);
  const [you, setYou] = useState(playerId);
  const [error, setError] = useState('');
  const [showRules, setShowRules] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [historyData, setHistoryData] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const wsRef = useRef(null);
  const pendingActionRef = useRef(null);
  const initialCode = useRef(parseHashCode()).current;

  const theme = THEMES.find((t) => t.id === themeId) || THEMES[0];

  const voice = useLivekitVoice({
    roomCode: room?.code,
    playerId: you,
    enabled: Boolean(room?.code),
  });

  useEffect(() => {
    localStorage.setItem('seq_theme', themeId);
  }, [themeId]);

  useEffect(() => {
    localStorage.setItem('seq_card_theme', cardTheme);
  }, [cardTheme]);

  useEffect(() => {
    localStorage.setItem('seq_player_name', playerName);
  }, [playerName]);

  const showError = useCallback((msg) => {
    setError(msg);
    setTimeout(() => setError((prev) => (prev === msg ? '' : prev)), 4000);
  }, []);

  const ensureSocket = useCallback(
    (onOpenSend) => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        onOpenSend(wsRef.current);
        return;
      }
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
      }
      pendingActionRef.current = onOpenSend;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/seq-ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (pendingActionRef.current) {
          const fn = pendingActionRef.current;
          pendingActionRef.current = null;
          fn(ws);
        }
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg.type === 'state') {
            setRoom(msg.room);
            setDoc(msg.doc);
            if (msg.you) setYou(msg.you);
            if (msg.room?.code) {
              window.history.replaceState(null, '', `#code=${msg.room.code}`);
            }
          } else if (msg.type === 'error') {
            showError(msg.error || 'Server error');
          }
        } catch {}
      };

      ws.onerror = () => {
        showError('Connection error — retrying...');
      };
    },
    [showError]
  );

  const sendWs = useCallback(
    (payload) => {
      ensureSocket((ws) => ws.send(JSON.stringify(payload)));
    },
    [ensureSocket]
  );

  const handleCreateRoom = (mode) => {
    sendWs({ type: 'create_room', mode, name: playerName, playerId });
  };

  const handleJoinRoom = (code) => {
    sendWs({ type: 'join_room', code, name: playerName, playerId });
  };

  const handleLeave = () => {
    sessionStorage.removeItem('seq_active_room');
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }
    voice.disconnect();
    setRoom(null);
    setDoc(null);
    window.history.replaceState(null, '', window.location.pathname);
  };

  // Auto-rejoin active room on page refresh if #code= matches session
  useEffect(() => {
    const activeCode = sessionStorage.getItem('seq_active_room');
    if (initialCode && activeCode === initialCode && !room) {
      sendWs({ type: 'join_room', code: initialCode, name: playerName, playerId });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (room?.code) {
      sessionStorage.setItem('seq_active_room', room.code);
    }
  }, [room?.code]);

  const handleOpenHistory = async () => {
    setShowHistory(true);
    setHistoryLoading(true);
    try {
      const res = await fetch('/seq-api/history');
      const data = await res.json();
      if (data.ok) setHistoryData(data.history || []);
    } catch {
      setHistoryData([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div
      className={`seq-app card-theme-${cardTheme}`}
      style={{ background: theme.bg, '--seq-accent': theme.accent }}
    >
      <AuroraCanvas themeId={themeId} />
      {!room && (
        <HomeScreen
          playerName={playerName}
          setPlayerName={setPlayerName}
          initialCode={initialCode}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onOpenRules={() => setShowRules(true)}
          onOpenHelp={() => setShowHelp(true)}
          onOpenHistory={handleOpenHistory}
          themeId={themeId}
          setThemeId={setThemeId}
          cardTheme={cardTheme}
          setCardTheme={setCardTheme}
          error={error}
        />
      )}

      {room && !doc && (
        <LobbyScreen
          room={room}
          you={you}
          voice={voice}
          onSetMode={(mode) => sendWs({ type: 'set_mode', mode })}
          onSwitchTeam={(team) => sendWs({ type: 'switch_team', team })}
          onAddBot={() => sendWs({ type: 'add_bot' })}
          onRemovePlayer={(targetPlayerId) => sendWs({ type: 'remove_player', targetPlayerId })}
          onStartGame={(autoFillBots) => sendWs({ type: 'start_game', autoFillBots })}
          onLeave={handleLeave}
          onOpenRules={() => setShowRules(true)}
          onOpenHelp={() => setShowHelp(true)}
          error={error}
        />
      )}

      {room && doc && doc.phase === 'playing' && (
        <GameScreen
          room={room}
          doc={doc}
          you={you}
          voice={voice}
          cardTheme={cardTheme}
          setCardTheme={setCardTheme}
          onPlayCard={(cardIndex, r, c) => sendWs({ type: 'play_card', cardIndex, r, c })}
          onDeadCard={(cardIndex) => sendWs({ type: 'dead_card', cardIndex })}
          onOpenRules={() => setShowRules(true)}
          onOpenHelp={() => setShowHelp(true)}
          onLeave={handleLeave}
          error={error}
        />
      )}

      {room && doc && doc.phase === 'finished' && (
        <VictoryScreen
          room={room}
          doc={doc}
          you={you}
          onBackToLobby={() => sendWs({ type: 'back_to_lobby' })}
          onOpenHelp={() => setShowHelp(true)}
          onLeave={handleLeave}
        />
      )}

      {showHelp && (
        <HelpTour
          screen={!room ? 'home' : !doc ? 'lobby' : doc.phase === 'finished' ? 'victory' : 'game'}
          onClose={() => setShowHelp(false)}
        />
      )}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {showHistory && (
        <HistoryModal
          history={historyData}
          loading={historyLoading}
          onClose={() => setShowHistory(false)}
        />
      )}
    </div>
  );
}
