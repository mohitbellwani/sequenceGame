'use strict';

// Official 10x10 Sequence Board Layout (4 FREE corners + 48 non-Jack cards x 2 = 96)
const BOARD_LAYOUT = [
  ['FREE', '2S', '3S', '4S', '5S', '6S', '7S', '8S', '9S', 'FREE'],
  ['6C', '5C', '4C', '3C', '2C', 'AH', 'KH', 'QH', '10H', '10S'],
  ['7C', 'AS', '2D', '3D', '4D', '5D', '6D', '7D', '9H', 'QS'],
  ['8C', 'KS', '6C', '5C', '4C', '3C', '2C', '8D', '8H', 'KS'],
  ['9C', 'QS', '7C', '6H', '5H', '4H', 'AH', '9D', '7H', 'AS'],
  ['10C', '10S', '8C', '7H', '2H', '3H', 'KH', '10D', '6H', '2D'],
  ['QC', '9S', '9C', '8H', '9H', '10H', 'QH', 'QD', '5H', '3D'],
  ['KC', '8S', '10C', 'QC', 'KC', 'AC', 'AD', 'KD', '4H', '4D'],
  ['AC', '7S', '6S', '5S', '4S', '3S', '2S', '2H', '3H', '5D'],
  ['FREE', 'AD', 'KD', 'QD', '10D', '9D', '8D', '7D', '6D', 'FREE'],
];

const SUITS = ['S', 'H', 'D', 'C'];
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

// Two-eyed Jacks (wild): JD, JC
// One-eyed Jacks (remove opponent chip): JS, JH
function isTwoEyedJack(card) {
  return card === 'JD' || card === 'JC';
}

function isOneEyedJack(card) {
  return card === 'JS' || card === 'JH';
}

function isJack(card) {
  return card && card.startsWith('J');
}

function isJoker(card) {
  return card === 'JOKER';
}

function isCorner(r, c) {
  return (r === 0 || r === 9) && (c === 0 || c === 9);
}

const MODE_CONFIGS = {
  '2p': { label: '2 Players (1v1)', maxPlayers: 2, teamCount: 2, handSize: 7, sequencesToWin: 2 },
  '3p': { label: '3 Players (1v1v1)', maxPlayers: 3, teamCount: 3, handSize: 6, sequencesToWin: 2 },
  '4p': { label: '4 Players (2v2)', maxPlayers: 4, teamCount: 2, handSize: 6, sequencesToWin: 2 },
  '6p_2t': { label: '6 Players (3v3)', maxPlayers: 6, teamCount: 2, handSize: 5, sequencesToWin: 2 },
  '6p_3t': { label: '6 Players (2v2v2)', maxPlayers: 6, teamCount: 3, handSize: 5, sequencesToWin: 1 },
};

const TEAM_META = [
  { id: 0, name: 'Emerald', color: '#10b981', chipBg: 'emerald' },
  { id: 1, name: 'Sapphire', color: '#3b82f6', chipBg: 'sapphire' },
  { id: 2, name: 'Crimson', color: '#f43f5e', chipBg: 'crimson' },
];

const BOT_NAMES = ['Aether', 'Vega', 'Orion', 'Nova', 'Kael', 'Lyra'];

function isAiId(id) {
  return typeof id === 'string' && id.startsWith('ai_');
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createDoubleDeck() {
  const deck = [];
  for (let d = 0; d < 2; d++) {
    for (const s of SUITS) {
      for (const r of RANKS) {
        deck.push(r + s);
      }
    }
  }
  // Add 4 Jokers (each Joker claims any open corner)
  for (let j = 0; j < 4; j++) {
    deck.push('JOKER');
  }
  return shuffle(deck);
}

function createEmptyBoard() {
  return Array.from({ length: 10 }, () => Array(10).fill(null));
}

function cellKey(r, c) {
  return `${r},${c}`;
}

function isCardDead(card, chips) {
  if (!card || isJack(card)) return false;
  if (isJoker(card)) {
    return [[0, 0], [0, 9], [9, 0], [9, 9]].every(([r, c]) => chips[r][c] !== null);
  }
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      if (BOARD_LAYOUT[r][c] === card && chips[r][c] === null) {
        return false;
      }
    }
  }
  return true;
}

function getValidTargets(card, playerTeam, chips, lockedCells) {
  const targets = [];
  if (!card) return targets;

  if (isJoker(card)) {
    for (const [r, c] of [[0, 0], [0, 9], [9, 0], [9, 9]]) {
      if (chips[r][c] === null) {
        targets.push({ r, c });
      }
    }
    return targets;
  }

  if (isTwoEyedJack(card)) {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (!isCorner(r, c) && chips[r][c] === null) {
          targets.push({ r, c });
        }
      }
    }
    return targets;
  }

  if (isOneEyedJack(card)) {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        const occupant = chips[r][c];
        if (occupant !== null && occupant !== playerTeam && !lockedCells.has(cellKey(r, c))) {
          targets.push({ r, c });
        }
      }
    }
    return targets;
  }

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      if (BOARD_LAYOUT[r][c] === card && chips[r][c] === null) {
        targets.push({ r, c });
      }
    }
  }
  return targets;
}

// Find all 5-in-a-row segments passing through or anywhere on the board for teamId.
// Official Sequence rule: a newly completed sequence may share at most 1 chip
// with any already-completed sequence of the same team.
const DIRECTIONS = [
  [0, 1],   // horizontal
  [1, 0],   // vertical
  [1, 1],   // diagonal down-right
  [1, -1],  // diagonal down-left
];

function detectNewSequences(chips, existingSequences, teamId) {
  const existingTeamSeqs = existingSequences.filter((s) => s.teamId === teamId);
  const existingCellSets = existingTeamSeqs.map((s) => new Set(s.cells.map(([r, c]) => cellKey(r, c))));

  const candidateWindows = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      for (const [dr, dc] of DIRECTIONS) {
        const endR = r + 4 * dr;
        const endC = c + 4 * dc;
        if (endR < 0 || endR >= 10 || endC < 0 || endC >= 10) continue;

        const cells = [];
        let valid = true;
        for (let k = 0; k < 5; k++) {
          const cr = r + k * dr;
          const cc = c + k * dc;
          if (chips[cr][cc] !== teamId) {
            valid = false;
            break;
          }
          cells.push([cr, cc]);
        }
        if (valid) {
          candidateWindows.push(cells);
        }
      }
    }
  }

  const added = [];
  for (const cells of candidateWindows) {
    const keys = cells.map(([r, c]) => cellKey(r, c));
    // Must share at most 1 cell with every existing sequence of this team (and newly added ones)
    let overlapsTooMuch = false;
    for (const prevSet of existingCellSets) {
      let shared = 0;
      for (const k of keys) {
        if (prevSet.has(k)) shared++;
      }
      if (shared > 1) {
        overlapsTooMuch = true;
        break;
      }
    }
    if (!overlapsTooMuch) {
      const seqObj = { teamId, cells };
      added.push(seqObj);
      existingCellSets.push(new Set(keys));
    }
  }
  return added;
}

function getLockedCellsSet(sequences) {
  const locked = new Set();
  for (const seq of sequences) {
    for (const [r, c] of seq.cells) {
      locked.add(cellKey(r, c));
    }
  }
  return locked;
}

function drawCard(doc) {
  if (doc.deck.length === 0) {
    if (doc.discardPile.length === 0) return null;
    doc.deck = shuffle(doc.discardPile);
    doc.discardPile = [];
  }
  return doc.deck.pop();
}

function startGame(room) {
  const cfg = MODE_CONFIGS[room.mode] || MODE_CONFIGS['2p'];
  const activePlayers = room.players.filter((p) => !p.isObserver && p.team >= 0);
  const deck = createDoubleDeck();
  const hands = {};
  for (const p of activePlayers) {
    hands[p.id] = [];
    for (let i = 0; i < cfg.handSize; i++) {
      hands[p.id].push(deck.pop());
    }
  }

  // Order active players in round-robin team interleaving (e.g. Team0, Team1, Team0, Team1...)
  const byTeam = Array.from({ length: cfg.teamCount }, () => []);
  for (const p of activePlayers) {
    byTeam[p.team % cfg.teamCount].push(p.id);
  }
  const turnOrder = [];
  let added = true;
  let idx = 0;
  while (added) {
    added = false;
    for (let t = 0; t < cfg.teamCount; t++) {
      if (idx < byTeam[t].length) {
        turnOrder.push(byTeam[t][idx]);
        added = true;
      }
    }
    idx++;
  }

  const sequencesToWin = room.sequencesToWin === 1 || room.sequencesToWin === 2 ? room.sequencesToWin : cfg.sequencesToWin;

  return {
    phase: 'playing',
    mode: room.mode,
    teamCount: cfg.teamCount,
    sequencesToWin,
    chips: createEmptyBoard(),
    sequences: [],
    finishedTeams: [],
    deck,
    discardPile: [],
    hands,
    turnOrder,
    turnIndex: 0,
    deadCardUsedThisTurn: false,
    lastMove: null,
    winnerTeam: null,
    moveCount: 0,
    startedAt: Date.now(),
    endedAt: null,
  };
}

function applyDeadCard(doc, playerId, cardIndex) {
  if (doc.phase !== 'playing') return { ok: false, error: 'Game is not active' };
  const currentId = doc.turnOrder[doc.turnIndex];
  if (currentId !== playerId) return { ok: false, error: 'Not your turn' };
  if (doc.deadCardUsedThisTurn) return { ok: false, error: 'Already replaced a dead card this turn' };

  const hand = doc.hands[playerId];
  if (!hand || cardIndex < 0 || cardIndex >= hand.length) return { ok: false, error: 'Invalid card' };
  const card = hand[cardIndex];
  if (!isCardDead(card, doc.chips)) return { ok: false, error: 'Card is not dead' };

  hand.splice(cardIndex, 1);
  doc.discardPile.push(card);
  const replacement = drawCard(doc);
  if (replacement) hand.push(replacement);
  doc.deadCardUsedThisTurn = true;
  doc.moveCount += 1;
  doc.lastMove = {
    playerId,
    playerName: null,
    team: null,
    card,
    actionType: 'dead_card',
    removedTeam: null,
    r: -1,
    c: -1,
    newSequencesCount: 0,
    at: Date.now(),
  };

  return {
    ok: true,
    event: { type: 'dead_card', playerId, card, replacement },
  };
}

function applyPlayCard(doc, room, playerId, cardIndex, row, col) {
  if (doc.phase !== 'playing') return { ok: false, error: 'Game is not active' };
  const currentId = doc.turnOrder[doc.turnIndex];
  if (currentId !== playerId) return { ok: false, error: 'Not your turn' };

  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { ok: false, error: 'Player not found' };

  const hand = doc.hands[playerId];
  if (!hand || cardIndex < 0 || cardIndex >= hand.length) return { ok: false, error: 'Invalid card' };
  const card = hand[cardIndex];

  if (row < 0 || row >= 10 || col < 0 || col >= 10) {
    return { ok: false, error: 'Invalid board cell' };
  }

  const lockedCells = getLockedCellsSet(doc.sequences);
  const validTargets = getValidTargets(card, player.team, doc.chips, lockedCells);
  const isTargetValid = validTargets.some((t) => t.r === row && t.c === col);
  if (!isTargetValid) {
    return { ok: false, error: 'Invalid target cell for this card' };
  }

  let actionType = 'place';
  let removedTeam = null;

  if (isOneEyedJack(card)) {
    actionType = 'remove';
    removedTeam = doc.chips[row][col];
    doc.chips[row][col] = null;
  } else {
    actionType = isJoker(card) ? 'joker' : isTwoEyedJack(card) ? 'wild' : 'place';
    doc.chips[row][col] = player.team;
  }

  hand.splice(cardIndex, 1);
  doc.discardPile.push(card);
  const drawn = drawCard(doc);
  if (drawn) hand.push(drawn);

  let newSequences = [];
  if (actionType !== 'remove') {
    newSequences = detectNewSequences(doc.chips, doc.sequences, player.team);
    if (newSequences.length > 0) {
      doc.sequences.push(...newSequences);
    }
  }

  doc.moveCount += 1;
  doc.deadCardUsedThisTurn = false;
  doc.lastMove = {
    playerId,
    playerName: player.name,
    team: player.team,
    card,
    actionType,
    removedTeam,
    r: row,
    c: col,
    newSequencesCount: newSequences.length,
    at: Date.now(),
  };

  // Check win condition (in 3-team games, 1st winner finishes and remaining 2 teams play for 2nd place)
  const finishedTeams = doc.finishedTeams || (doc.finishedTeams = []);
  const teamSeqCount = doc.sequences.filter((s) => s.teamId === player.team).length;
  let justFinishedTeam = null;

  if (teamSeqCount >= doc.sequencesToWin && !finishedTeams.includes(player.team)) {
    finishedTeams.push(player.team);
    justFinishedTeam = player.team;
    // Return all cards held by the 1st-place team back into the draw deck and shuffle
    let returned = false;
    for (const pl of room.players) {
      if (pl.team === player.team && Array.isArray(doc.hands[pl.id]) && doc.hands[pl.id].length > 0) {
        doc.deck.push(...doc.hands[pl.id]);
        doc.hands[pl.id] = [];
        returned = true;
      }
    }
    if (returned) {
      doc.deck = shuffle(doc.deck);
    }
  }

  doc.lastMove.finishedPlace = justFinishedTeam !== null ? finishedTeams.length : null;

  const activeTeamsRemaining = doc.teamCount - finishedTeams.length;
  if (activeTeamsRemaining <= 1) {
    // All placements decided (2-team game: 1st wins; 3-team game: 1st & 2nd decided, remaining is 3rd)
    doc.phase = 'finished';
    doc.winnerTeam = finishedTeams[0];
    doc.endedAt = Date.now();
  } else {
    const teamOfPlayer = {};
    for (const pl of room.players) teamOfPlayer[pl.id] = pl.team;
    const isEligible = (pid) =>
      !finishedTeams.includes(teamOfPlayer[pid]) && (doc.hands[pid] || []).length > 0;

    if (!doc.turnOrder.some(isEligible)) {
      doc.phase = 'finished';
      doc.winnerTeam = finishedTeams.length > 0 ? finishedTeams[0] : -1;
      doc.endedAt = Date.now();
    } else {
      let nextIdx = (doc.turnIndex + 1) % doc.turnOrder.length;
      let guard = 0;
      while (!isEligible(doc.turnOrder[nextIdx]) && guard < doc.turnOrder.length) {
        nextIdx = (nextIdx + 1) % doc.turnOrder.length;
        guard++;
      }
      doc.turnIndex = nextIdx;
    }
  }

  return {
    ok: true,
    newSequences,
    lastMove: doc.lastMove,
  };
}

// Heuristic AI Bot
function scoreCellForTeam(chips, r, c, teamId) {
  let bestLine = 0;
  let totalWeight = 0;
  for (const [dr, dc] of DIRECTIONS) {
    for (let offset = -4; offset <= 0; offset++) {
      const sr = r + offset * dr;
      const sc = c + offset * dc;
      const er = sr + 4 * dr;
      const ec = sc + 4 * dc;
      if (sr < 0 || sr >= 10 || sc < 0 || sc >= 10 || er < 0 || er >= 10 || ec < 0 || ec >= 10) continue;

      let own = 0;
      let blocked = false;
      for (let k = 0; k < 5; k++) {
        const cr = sr + k * dr;
        const cc = sc + k * dc;
        if (cr === r && cc === c) {
          own++;
        } else if (chips[cr][cc] === teamId) {
          own++;
        } else if (chips[cr][cc] !== null) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        if (own > bestLine) bestLine = own;
        totalWeight += own * own;
      }
    }
  }
  return { bestLine, totalWeight };
}

function chooseBotAction(doc, room, botId) {
  const player = room.players.find((p) => p.id === botId);
  if (!player) return null;
  const hand = doc.hands[botId] || [];
  if (hand.length === 0) return null;

  // 1. Check dead card first
  if (!doc.deadCardUsedThisTurn) {
    const deadIdx = hand.findIndex((c) => isCardDead(c, doc.chips));
    if (deadIdx !== -1) {
      return { type: 'dead_card', cardIndex: deadIdx };
    }
  }

  const lockedCells = getLockedCellsSet(doc.sequences);
  const myTeam = player.team;
  let bestMove = null;
  let bestScore = -1e9;

  for (let i = 0; i < hand.length; i++) {
    const card = hand[i];
    const targets = getValidTargets(card, myTeam, doc.chips, lockedCells);
    for (const { r, c } of targets) {
      let score = 0;
      if (isOneEyedJack(card)) {
        const oppTeam = doc.chips[r][c];
        const oppEval = scoreCellForTeam(doc.chips, r, c, oppTeam);
        score = oppEval.bestLine >= 4 ? 5000 + oppEval.totalWeight : oppEval.bestLine * 120 + oppEval.totalWeight - 100;
      } else {
        const myEval = scoreCellForTeam(doc.chips, r, c, myTeam);
        // Check if it also blocks an opponent
        let blockBonus = 0;
        for (let t = 0; t < doc.teamCount; t++) {
          if (t === myTeam) continue;
          const oppEval = scoreCellForTeam(doc.chips, r, c, t);
          if (oppEval.bestLine >= 4) blockBonus = Math.max(blockBonus, 1800);
          else if (oppEval.bestLine === 3) blockBonus = Math.max(blockBonus, 250);
        }
        if (myEval.bestLine >= 5) score = 10000;
        else score = myEval.bestLine * 220 + myEval.totalWeight * 15 + blockBonus;

        // Save 2-eyed Jack unless it completes a sequence or scores very high
        if (isTwoEyedJack(card) && myEval.bestLine < 5) {
          score -= 420;
        }
      }
      // Natural human-like variance so bot games feel fair & fun
      score += Math.random() * 140;
      if (score > bestScore) {
        bestScore = score;
        bestMove = { type: 'play', cardIndex: i, r, c };
      }
    }
  }

  return bestMove;
}

function sanitizeDocForPlayer(doc, playerId) {
  if (!doc) return null;
  const handCounts = {};
  for (const pid of doc.turnOrder) {
    handCounts[pid] = (doc.hands[pid] || []).length;
  }
  let twoEyedUsed = 0;
  let oneEyedUsed = 0;
  let jokersUsed = 0;
  for (const c of doc.discardPile || []) {
    if (isTwoEyedJack(c)) twoEyedUsed++;
    else if (isOneEyedJack(c)) oneEyedUsed++;
    else if (isJoker(c)) jokersUsed++;
  }
  return {
    phase: doc.phase,
    mode: doc.mode,
    teamCount: doc.teamCount,
    sequencesToWin: doc.sequencesToWin,
    chips: doc.chips,
    sequences: doc.sequences,
    finishedTeams: doc.finishedTeams || [],
    deckCount: doc.deck.length,
    discardTop: doc.discardPile.length > 0 ? doc.discardPile[doc.discardPile.length - 1] : null,
    discardCount: doc.discardPile.length,
    jacksStats: {
      twoEyedUsed,
      twoEyedLeft: Math.max(0, 4 - twoEyedUsed),
      oneEyedUsed,
      oneEyedLeft: Math.max(0, 4 - oneEyedUsed),
      jokersUsed,
      jokersLeft: Math.max(0, 4 - jokersUsed),
    },
    myHand: doc.hands[playerId] || [],
    handCounts,
    turnOrder: doc.turnOrder,
    turnIndex: doc.turnIndex,
    currentTurnPlayerId: doc.turnOrder[doc.turnIndex] || null,
    deadCardUsedThisTurn: doc.deadCardUsedThisTurn,
    lastMove: doc.lastMove,
    winnerTeam: doc.winnerTeam,
    moveCount: doc.moveCount,
    startedAt: doc.startedAt,
    endedAt: doc.endedAt,
  };
}

module.exports = {
  BOARD_LAYOUT,
  MODE_CONFIGS,
  TEAM_META,
  BOT_NAMES,
  isAiId,
  isTwoEyedJack,
  isOneEyedJack,
  isJack,
  isJoker,
  isCorner,
  isCardDead,
  getValidTargets,
  getLockedCellsSet,
  startGame,
  applyDeadCard,
  applyPlayCard,
  chooseBotAction,
  sanitizeDocForPlayer,
};
