export const BOARD_LAYOUT = [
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

export const MODE_OPTIONS = [
  { id: '2p', label: '2 Players', sub: '1 vs 1 • 7 cards • 2 Sequences', maxPlayers: 2, teamCount: 2 },
  { id: '3p', label: '3 Players', sub: '1 vs 1 vs 1 • 6 cards • 1 Sequence', maxPlayers: 3, teamCount: 3 },
  { id: '4p', label: '4 Players', sub: '2 vs 2 • 6 cards • 2 Sequences', maxPlayers: 4, teamCount: 2 },
  { id: '6p_2t', label: '6 Players (3v3)', sub: '2 Teams of 3 • 5 cards • 2 Sequences', maxPlayers: 6, teamCount: 2 },
  { id: '6p_3t', label: '6 Players (2v2v2)', sub: '3 Teams of 2 • 5 cards • 1 Sequence', maxPlayers: 6, teamCount: 3 },
];

export const TEAM_META = [
  { id: 0, name: 'Emerald', color: '#10b981', glow: 'rgba(16, 185, 129, 0.5)', bg: 'linear-gradient(135deg, #10b981, #047857)' },
  { id: 1, name: 'Sapphire', color: '#3b82f6', glow: 'rgba(59, 130, 246, 0.5)', bg: 'linear-gradient(135deg, #3b82f6, #1d4ed8)' },
  { id: 2, name: 'Crimson', color: '#f43f5e', glow: 'rgba(244, 63, 94, 0.5)', bg: 'linear-gradient(135deg, #f43f5e, #be123c)' },
];

export const THEMES = [
  { id: 'emerald', name: 'Emerald Casino', bg: 'radial-gradient(circle at 50% 25%, #134a39, #081e18 65%, #04090c)', accent: '#34d399' },
  { id: 'midnight', name: 'Midnight Velvet', bg: 'radial-gradient(circle at 50% 25%, #14335c, #09162e 65%, #040710)', accent: '#38bdf8' },
  { id: 'royal', name: 'Royal Amethyst', bg: 'radial-gradient(circle at 50% 25%, #2f1b4e, #160c29 65%, #06040d)', accent: '#c084fc' },
  { id: 'crimson', name: 'Crimson Club', bg: 'radial-gradient(circle at 50% 25%, #4c1724, #220911 65%, #090406)', accent: '#fb7185' },
  { id: 'obsidian', name: 'Obsidian Gold', bg: 'radial-gradient(circle at 50% 25%, #252a36, #11151d 65%, #050608)', accent: '#fbbf24' },
];

export const SUIT_SYMBOLS = {
  S: '♠',
  H: '♥',
  D: '♦',
  C: '♣',
};

export function parseCard(card) {
  if (!card || card === 'FREE') return { rank: 'FREE', suit: '', symbol: '★', isRed: false, isJack: false, jackType: null };
  const suit = card.slice(-1);
  const rank = card.slice(0, -1);
  const isRed = suit === 'H' || suit === 'D';
  const isJack = rank === 'J';
  const jackType = isJack ? (suit === 'D' || suit === 'C' ? 'two-eyed' : 'one-eyed') : null;
  return { rank, suit, symbol: SUIT_SYMBOLS[suit] || '', isRed, isJack, jackType };
}

export function isCorner(r, c) {
  return (r === 0 || r === 9) && (c === 0 || c === 9);
}

export function getValidTargetsClient(card, myTeam, chips, sequences) {
  if (!card) return new Set();
  const locked = new Set();
  for (const seq of sequences || []) {
    for (const [r, c] of seq.cells) {
      if (!isCorner(r, c)) locked.add(`${r},${c}`);
    }
  }
  const { isJack, jackType } = parseCard(card);
  const targets = new Set();

  if (isJack && jackType === 'two-eyed') {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (!isCorner(r, c) && chips[r][c] === null) targets.add(`${r},${c}`);
      }
    }
    return targets;
  }

  if (isJack && jackType === 'one-eyed') {
    for (let r = 0; r < 10; r++) {
      for (let c = 0; c < 10; c++) {
        if (isCorner(r, c)) continue;
        const occ = chips[r][c];
        if (occ !== null && occ !== myTeam && !locked.has(`${r},${c}`)) {
          targets.add(`${r},${c}`);
        }
      }
    }
    return targets;
  }

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      if (BOARD_LAYOUT[r][c] === card && chips[r][c] === null) {
        targets.add(`${r},${c}`);
      }
    }
  }
  return targets;
}

export function isCardDeadClient(card, chips) {
  if (!card || card.startsWith('J')) return false;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      if (BOARD_LAYOUT[r][c] === card && chips[r][c] === null) return false;
    }
  }
  return true;
}
