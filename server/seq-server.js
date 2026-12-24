'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { performance } = require('perf_hooks');
const { WebSocketServer, WebSocket } = require('ws');
const engine = require('./seq-engine');

const PORT = Number(process.env.PORT || 3002);
const DATA_DIR = process.env.SEQ_DATA_DIR || '/opt/seq-server';
const DATA_FILE = path.join(DATA_DIR, 'seq-data.json');
const ROOM_TTL_MS = 3 * 60 * 60 * 1000;
const HOST_GRACE_MS = 45 * 1000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function loadLivekitConfig() {
  const cfg = {
    key: process.env.LIVEKIT_API_KEY || '',
    secret: process.env.LIVEKIT_API_SECRET || '',
    url: process.env.LIVEKIT_URL || 'wss://americanjudgement-7e6h678t.livekit.cloud',
  };
  const candidates = ['/opt/seq-server/livekit.env', '/opt/aj-server/livekit.env'];
  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
        if (!m) continue;
        if (m[1] === 'LIVEKIT_API_KEY') cfg.key = m[2].trim();
        else if (m[1] === 'LIVEKIT_API_SECRET') cfg.secret = m[2].trim();
        else if (m[1] === 'LIVEKIT_URL') cfg.url = m[2].trim();
      }
      if (cfg.key && cfg.secret) break;
    } catch {}
  }
  return cfg;
}

const LIVEKIT = loadLivekitConfig();

function b64url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function mintLivekitToken({ roomName, identity, name }) {
  if (!LIVEKIT.key || !LIVEKIT.secret) throw new Error('Voice server not configured');
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = b64url(
    JSON.stringify({
      iss: LIVEKIT.key,
      sub: String(identity),
      name: String(name || identity),
      nbf: now - 5,
      exp: now + 6 * 3600,
      video: {
        roomJoin: true,
        room: String(roomName),
        canPublish: true,
        canSubscribe: true,
        canPublishData: false,
      },
    })
  );
  const sig = crypto
    .createHmac('sha256', LIVEKIT.secret)
    .update(`${header}.${payload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${payload}.${sig}`;
}

function genId() {
  return crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex');
}

function genCode() {
  for (let i = 0; i < 30; i++) {
    let code = '';
    for (let k = 0; k < 6; k++) code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!rooms.has(code)) return code;
  }
  return 'SQ' + String(Date.now()).slice(-4);
}

const MAX_HISTORY = 30;
let rooms = new Map();
let history = [];
let saveTimer = null;
let totalGamesStarted = 0;
let totalMovesProcessed = 0;

function loadState() {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const now = Date.now();
    if (Array.isArray(raw.rooms)) {
      for (const item of raw.rooms) {
        if (!item || !item.room || !item.room.code) continue;
        if (now - (item.updatedAt || 0) > ROOM_TTL_MS) continue;
        const code = String(item.room.code).trim().toUpperCase();
        const cleanPlayers = (item.room.players || []).map((p) =>
          engine.isAiId(p.id) ? p : { ...p, isConnected: false }
        );
        rooms.set(code, {
          room: { ...item.room, code, players: cleanPlayers },
          doc: item.doc || null,
          aiTimer: null,
          hostGraceTimer: null,
          aiCounter: item.aiCounter || 1,
          updatedAt: item.updatedAt || now,
          sockets: new Map(),
        });
      }
    }
    if (Array.isArray(raw.history)) {
      history = raw.history.slice(0, MAX_HISTORY);
    }
    if (raw.stats) {
      totalGamesStarted = raw.stats.totalGamesStarted || 0;
      totalMovesProcessed = raw.stats.totalMovesProcessed || 0;
    }
  } catch (err) {
    console.error('Failed loading seq-data:', err.message);
  }
}

function flushSync() {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const serializedRooms = Array.from(rooms.values()).map((e) => ({
      room: e.room,
      doc: e.doc,
      aiCounter: e.aiCounter,
      updatedAt: e.updatedAt,
    }));
    const payload = JSON.stringify({
      rooms: serializedRooms,
      history,
      stats: { totalGamesStarted, totalMovesProcessed },
    });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, payload);
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('Failed saving seq-data:', err.message);
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    flushSync();
  }, 500);
}

function sendWs(ws, obj) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

function recordHistory(entry) {
  const doc = entry.doc;
  if (!doc || doc.phase !== 'finished') return;
  const cfg = engine.MODE_CONFIGS[entry.room.mode] || engine.MODE_CONFIGS['2p'];
  const winnerMeta = doc.winnerTeam >= 0 ? engine.TEAM_META[doc.winnerTeam] : null;
  history.unshift({
    id: `${entry.room.code}_${doc.endedAt || Date.now()}`,
    code: entry.room.code,
    mode: entry.room.mode,
    modeLabel: cfg.label,
    winnerTeam: doc.winnerTeam,
    winnerName: winnerMeta ? winnerMeta.name : 'Draw',
    players: entry.room.players.map((p) => ({ name: p.name, team: p.team, isAi: engine.isAiId(p.id) })),
    moveCount: doc.moveCount,
    durationMs: (doc.endedAt || Date.now()) - (doc.startedAt || Date.now()),
    endedAt: doc.endedAt || Date.now(),
  });
  if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
}

function broadcastRoom(entry) {
  entry.updatedAt = Date.now();
  for (const [ws, playerId] of entry.sockets.entries()) {
    sendWs(ws, {
      type: 'state',
      room: entry.room,
      doc: engine.sanitizeDocForPlayer(entry.doc, playerId),
      you: playerId,
    });
  }
  scheduleSave();
}

function getActivePlayers(room) {
  return (room.players || []).filter((p) => !p.isObserver && p.team >= 0);
}

function assignNextTeam(room) {
  const cfg = engine.MODE_CONFIGS[room.mode] || engine.MODE_CONFIGS['2p'];
  const counts = Array(cfg.teamCount).fill(0);
  for (const p of getActivePlayers(room)) {
    counts[p.team % cfg.teamCount]++;
  }
  let bestTeam = 0;
  for (let t = 1; t < cfg.teamCount; t++) {
    if (counts[t] < counts[bestTeam]) bestTeam = t;
  }
  return bestTeam;
}

function scheduleBotTurn(entry) {
  if (entry.aiTimer) {
    clearTimeout(entry.aiTimer);
    entry.aiTimer = null;
  }
  const doc = entry.doc;
  if (!doc || doc.phase !== 'playing') return;
  const currentId = doc.turnOrder[doc.turnIndex];
  if (!engine.isAiId(currentId)) return;

  entry.aiTimer = setTimeout(() => {
    entry.aiTimer = null;
    if (!entry.doc || entry.doc.phase !== 'playing') return;
    const pid = entry.doc.turnOrder[entry.doc.turnIndex];
    if (!engine.isAiId(pid)) return;

    const action = engine.chooseBotAction(entry.doc, entry.room, pid);
    if (!action) return;

    if (action.type === 'dead_card') {
      engine.applyDeadCard(entry.doc, pid, action.cardIndex);
      broadcastRoom(entry);
      scheduleBotTurn(entry);
      return;
    }

    if (action.type === 'play') {
      const res = engine.applyPlayCard(entry.doc, entry.room, pid, action.cardIndex, action.r, action.c);
      if (res.ok) {
        totalMovesProcessed++;
        if (entry.doc.phase === 'finished') recordHistory(entry);
        broadcastRoom(entry);
        scheduleBotTurn(entry);
      }
    }
  }, 850);
}

// Cleanup stale rooms every 5 mins
setInterval(() => {
  const now = Date.now();
  let removed = false;
  for (const [code, entry] of rooms.entries()) {
    if (now - entry.updatedAt > ROOM_TTL_MS && entry.sockets.size === 0) {
      if (entry.aiTimer) clearTimeout(entry.aiTimer);
      if (entry.hostGraceTimer) clearTimeout(entry.hostGraceTimer);
      rooms.delete(code);
      removed = true;
    }
  }
  if (removed) scheduleSave();
}, 5 * 60 * 1000);

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 65536) req.destroy();
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

loadState();

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);
  const p = url.pathname;

  if (req.method === 'GET' && (p === '/seq-api/health' || p === '/health')) {
    return sendJson(res, 200, {
      ok: true,
      service: 'seq-server',
      activeRooms: rooms.size,
      totalGamesStarted,
      totalMovesProcessed,
      livekitConfigured: Boolean(LIVEKIT.key && LIVEKIT.secret),
    });
  }

  if (req.method === 'GET' && (p === '/seq-api/history' || p === '/history')) {
    return sendJson(res, 200, { ok: true, history });
  }

  if (req.method === 'GET' && (p === '/seq-api/rooms' || p === '/rooms')) {
    const list = [];
    for (const entry of rooms.values()) {
      list.push({
        code: entry.room.code,
        mode: entry.room.mode,
        playerCount: entry.room.players.length,
        maxPlayers: (engine.MODE_CONFIGS[entry.room.mode] || engine.MODE_CONFIGS['2p']).maxPlayers,
        phase: entry.doc ? entry.doc.phase : 'lobby',
        hostName: entry.room.players.find((pl) => pl.id === entry.room.hostId)?.name || 'Host',
      });
    }
    return sendJson(res, 200, { ok: true, rooms: list });
  }

  if (req.method === 'POST' && (p === '/seq-api/voice-token' || p === '/voice-token')) {
    try {
      const body = await readJsonBody(req);
      const code = String(body.code || '').trim().toUpperCase();
      const playerId = String(body.playerId || '').trim();
      const entry = rooms.get(code);
      if (!entry) return sendJson(res, 404, { ok: false, error: 'Room not found' });
      const player = entry.room.players.find((pl) => pl.id === playerId && !engine.isAiId(pl.id));
      if (!player) return sendJson(res, 403, { ok: false, error: 'Player not in room' });

      const roomName = 'seq-' + code;
      const token = mintLivekitToken({
        roomName,
        identity: player.id,
        name: player.name,
      });
      return sendJson(res, 200, {
        ok: true,
        url: LIVEKIT.url,
        token,
        roomName,
      });
    } catch (err) {
      return sendJson(res, 500, { ok: false, error: err.message });
    }
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
});

const wss = new WebSocketServer({ server, perMessageDeflate: false });

// Heartbeat to detect and clean up stale mobile/cellular WebSocket connections
setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {}
  }
}, 20000);

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  let boundCode = null;
  let boundPlayerId = null;

  ws.on('message', (raw) => {
    ws.isAlive = true;
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    const type = msg.type;

    if (type === 'ping') {
      return sendWs(ws, { type: 'pong', ts: msg.ts || Date.now() });
    }

    if (type === 'create_room') {
      const name = String(msg.name || 'Player').trim().slice(0, 18) || 'Player';
      const mode = engine.MODE_CONFIGS[msg.mode] ? msg.mode : '2p';
      const defaultLines = engine.MODE_CONFIGS[mode].sequencesToWin;
      const sequencesToWin = msg.sequencesToWin === 1 || msg.sequencesToWin === 2 ? msg.sequencesToWin : defaultLines;
      const code = genCode();
      const playerId = msg.playerId ? String(msg.playerId) : genId();
      const room = {
        code,
        mode,
        sequencesToWin,
        hostId: playerId,
        players: [{ id: playerId, name, team: 0, isObserver: false, isConnected: true }],
      };
      const entry = {
        room,
        doc: null,
        aiTimer: null,
        hostGraceTimer: null,
        aiCounter: 1,
        updatedAt: Date.now(),
        sockets: new Map([[ws, playerId]]),
      };
      rooms.set(code, entry);
      boundCode = code;
      boundPlayerId = playerId;
      broadcastRoom(entry);
      return;
    }

    if (type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const entry = rooms.get(code);
      if (!entry) return sendWs(ws, { type: 'error', error: 'Room not found' });

      const name = String(msg.name || 'Player').trim().slice(0, 18) || 'Player';
      const reqId = msg.playerId ? String(msg.playerId) : genId();

      // Reconnect check
      const existing = entry.room.players.find((p) => p.id === reqId);
      if (existing) {
        existing.isConnected = true;
        if (name) existing.name = name;
        if (entry.hostGraceTimer && entry.room.hostId === existing.id) {
          clearTimeout(entry.hostGraceTimer);
          entry.hostGraceTimer = null;
        }
        entry.sockets.set(ws, existing.id);
        boundCode = code;
        boundPlayerId = existing.id;
        broadcastRoom(entry);
        return;
      }

      const cfg = engine.MODE_CONFIGS[entry.room.mode] || engine.MODE_CONFIGS['2p'];
      const activeCount = getActivePlayers(entry.room).length;
      const wantObserver = Boolean(msg.asObserver) || (entry.doc && entry.doc.phase === 'playing') || activeCount >= cfg.maxPlayers;

      if (wantObserver) {
        entry.room.players.push({ id: reqId, name, team: -1, isObserver: true, isConnected: true });
      } else {
        const team = assignNextTeam(entry.room);
        entry.room.players.push({ id: reqId, name, team, isObserver: false, isConnected: true });
      }
      entry.sockets.set(ws, reqId);
      boundCode = code;
      boundPlayerId = reqId;
      broadcastRoom(entry);
      return;
    }

    if (!boundCode || !boundPlayerId) {
      return sendWs(ws, { type: 'error', error: 'Not in a room' });
    }

    const entry = rooms.get(boundCode);
    if (!entry) return sendWs(ws, { type: 'error', error: 'Room expired' });

    if (type === 'set_mode') {
      if (entry.room.hostId !== boundPlayerId) return;
      if (entry.doc && entry.doc.phase === 'playing') return;
      const mode = engine.MODE_CONFIGS[msg.mode] ? msg.mode : '2p';
      entry.room.mode = mode;
      if (msg.sequencesToWin === 1 || msg.sequencesToWin === 2) {
        entry.room.sequencesToWin = msg.sequencesToWin;
      }
      const cfg = engine.MODE_CONFIGS[mode];
      // Trim excess bots first if new mode has fewer maxPlayers
      while (getActivePlayers(entry.room).length > cfg.maxPlayers) {
        const botIdx = entry.room.players.findIndex((p) => !p.isObserver && engine.isAiId(p.id));
        if (botIdx !== -1) entry.room.players.splice(botIdx, 1);
        else break;
      }
      // If still more active humans than maxPlayers, move excess non-host players to Observer
      let activeSeen = 0;
      for (const p of entry.room.players) {
        if (p.isObserver || p.team < 0) continue;
        if (activeSeen >= cfg.maxPlayers && p.id !== entry.room.hostId) {
          p.isObserver = true;
          p.team = -1;
        } else {
          p.team = activeSeen % cfg.teamCount;
          activeSeen++;
        }
      }
      broadcastRoom(entry);
      return;
    }

    if (type === 'set_win_lines') {
      if (entry.room.hostId !== boundPlayerId) return;
      if (entry.doc && entry.doc.phase === 'playing') return;
      const lines = Number(msg.sequencesToWin);
      if (lines === 1 || lines === 2) {
        entry.room.sequencesToWin = lines;
        broadcastRoom(entry);
      }
      return;
    }

    if (type === 'switch_team') {
      if (entry.doc && entry.doc.phase === 'playing') return;
      const targetId = msg.targetPlayerId && entry.room.hostId === boundPlayerId ? msg.targetPlayerId : boundPlayerId;
      const player = entry.room.players.find((p) => p.id === targetId);
      if (!player) return;
      if (engine.isAiId(player.id) && Number(msg.team) < 0) return;

      const team = Number(msg.team);
      if (team === -1) {
        player.isObserver = true;
        player.team = -1;
        broadcastRoom(entry);
        return;
      }

      const cfg = engine.MODE_CONFIGS[entry.room.mode] || engine.MODE_CONFIGS['2p'];
      if (team >= 0 && team < cfg.teamCount) {
        const teamCap = cfg.maxPlayers / cfg.teamCount;
        const currentInTeam = getActivePlayers(entry.room).filter((p) => p.team === team && p.id !== player.id).length;
        if (currentInTeam >= teamCap) {
          return sendWs(ws, { type: 'error', error: 'That team is already full' });
        }
        player.isObserver = false;
        player.team = team;
        broadcastRoom(entry);
      }
      return;
    }

    if (type === 'add_bot') {
      if (entry.room.hostId !== boundPlayerId) return;
      if (entry.doc && entry.doc.phase === 'playing') return;
      const cfg = engine.MODE_CONFIGS[entry.room.mode] || engine.MODE_CONFIGS['2p'];
      if (getActivePlayers(entry.room).length >= cfg.maxPlayers) return;
      const botName = engine.BOT_NAMES[(entry.aiCounter - 1) % engine.BOT_NAMES.length] + ' (Bot)';
      const botId = `ai_${entry.aiCounter++}_${Date.now().toString(36)}`;
      const team = assignNextTeam(entry.room);
      entry.room.players.push({ id: botId, name: botName, team, isObserver: false, isConnected: true });
      broadcastRoom(entry);
      return;
    }

    if (type === 'remove_player') {
      if (entry.room.hostId !== boundPlayerId) return;
      if (entry.doc && entry.doc.phase === 'playing') return;
      const targetId = String(msg.targetPlayerId || '');
      if (targetId === boundPlayerId) return;
      entry.room.players = entry.room.players.filter((p) => p.id !== targetId);
      broadcastRoom(entry);
      return;
    }

    if (type === 'start_game') {
      if (entry.room.hostId !== boundPlayerId) return;
      const cfg = engine.MODE_CONFIGS[entry.room.mode] || engine.MODE_CONFIGS['2p'];
      // Auto-fill bots if requested or validate exact active player count
      if (msg.autoFillBots) {
        while (getActivePlayers(entry.room).length < cfg.maxPlayers) {
          const botName = engine.BOT_NAMES[(entry.aiCounter - 1) % engine.BOT_NAMES.length] + ' (Bot)';
          const botId = `ai_${entry.aiCounter++}_${Date.now().toString(36)}`;
          const team = assignNextTeam(entry.room);
          entry.room.players.push({ id: botId, name: botName, team, isObserver: false, isConnected: true });
        }
      }
      const activePlayers = getActivePlayers(entry.room);
      if (activePlayers.length !== cfg.maxPlayers) {
        return sendWs(ws, {
          type: 'error',
          error: `Need ${cfg.maxPlayers} players for ${cfg.label} (currently ${activePlayers.length}). Add bots or wait for players.`,
        });
      }
      // Verify each team has equal players
      const counts = Array(cfg.teamCount).fill(0);
      activePlayers.forEach((p) => counts[p.team % cfg.teamCount]++);
      const expectedPerTeam = cfg.maxPlayers / cfg.teamCount;
      if (counts.some((c) => c !== expectedPerTeam)) {
        return sendWs(ws, {
          type: 'error',
          error: `Teams must be balanced (${expectedPerTeam} per team).`,
        });
      }

      entry.doc = engine.startGame(entry.room);
      totalGamesStarted++;
      broadcastRoom(entry);
      scheduleBotTurn(entry);
      return;
    }

    if (type === 'play_card') {
      if (!entry.doc) return;
      const res = engine.applyPlayCard(entry.doc, entry.room, boundPlayerId, msg.cardIndex, msg.r, msg.c);
      if (!res.ok) {
        return sendWs(ws, { type: 'error', error: res.error });
      }
      totalMovesProcessed++;
      if (entry.doc.phase === 'finished') recordHistory(entry);
      broadcastRoom(entry);
      scheduleBotTurn(entry);
      return;
    }

    if (type === 'dead_card') {
      if (!entry.doc) return;
      const res = engine.applyDeadCard(entry.doc, boundPlayerId, msg.cardIndex);
      if (!res.ok) {
        return sendWs(ws, { type: 'error', error: res.error });
      }
      const pl = entry.room.players.find((p) => p.id === boundPlayerId);
      if (entry.doc.lastMove && pl) {
        entry.doc.lastMove.playerName = pl.name;
        entry.doc.lastMove.team = pl.team;
      }
      broadcastRoom(entry);
      return;
    }

    if (type === 'back_to_lobby') {
      if (entry.room.hostId !== boundPlayerId) return;
      if (entry.aiTimer) {
        clearTimeout(entry.aiTimer);
        entry.aiTimer = null;
      }
      entry.doc = null;
      broadcastRoom(entry);
      return;
    }
  });

  ws.on('close', () => {
    if (!boundCode || !boundPlayerId) return;
    const entry = rooms.get(boundCode);
    if (!entry) return;
    entry.sockets.delete(ws);
    // Only mark disconnected if player has no other active socket
    let stillConnected = false;
    for (const pid of entry.sockets.values()) {
      if (pid === boundPlayerId) stillConnected = true;
    }
    if (!stillConnected) {
      const player = entry.room.players.find((p) => p.id === boundPlayerId);
      if (player) player.isConnected = false;
      // Transfer host if host stays disconnected past grace period
      if (entry.room.hostId === boundPlayerId && !entry.hostGraceTimer) {
        entry.hostGraceTimer = setTimeout(() => {
          entry.hostGraceTimer = null;
          const nextHost = entry.room.players.find((p) => !engine.isAiId(p.id) && p.isConnected);
          if (nextHost) {
            entry.room.hostId = nextHost.id;
            broadcastRoom(entry);
          }
        }, HOST_GRACE_MS);
      }
      broadcastRoom(entry);
    }
  });
});

server.listen(PORT, () => {
  console.log(`Sequence server listening on port ${PORT}`);
});
