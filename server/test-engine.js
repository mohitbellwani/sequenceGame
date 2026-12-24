'use strict';
const assert = require('assert');
const engine = require('./seq-engine');

// 1. Validate 10x10 board layout: 4 FREE corners + 48 cards x 2 = 96
const counts = {};
let freeCount = 0;
assert.strictEqual(engine.BOARD_LAYOUT.length, 10);
for (let r = 0; r < 10; r++) {
  assert.strictEqual(engine.BOARD_LAYOUT[r].length, 10);
  for (let c = 0; c < 10; c++) {
    const card = engine.BOARD_LAYOUT[r][c];
    if (card === 'FREE') {
      freeCount++;
      assert(engine.isCorner(r, c), `FREE at non-corner ${r},${c}`);
    } else {
      assert(!engine.isJack(card), `Jack found on board: ${card}`);
      counts[card] = (counts[card] || 0) + 1;
    }
  }
}
assert.strictEqual(freeCount, 4, 'Must have 4 FREE corners');
assert.strictEqual(Object.keys(counts).length, 48, 'Must have 48 unique non-Jack cards');
for (const [card, cnt] of Object.entries(counts)) {
  assert.strictEqual(cnt, 2, `Card ${card} appears ${cnt} times instead of 2`);
}

// 2. Test Two-Eyed Jack (wild) and One-Eyed Jack (remove, cannot remove locked)
const room = {
  code: 'TEST01',
  mode: '2p',
  hostId: 'p1',
  players: [
    { id: 'p1', name: 'Alice', team: 0 },
    { id: 'p2', name: 'Bob', team: 1 },
  ],
};
const doc = engine.startGame(room);
assert.strictEqual(doc.hands.p1.length, 7);
assert.strictEqual(doc.hands.p2.length, 7);

// Force p1 to complete a sequence along row 0 by placing a chip on corner [0,0] via JOKER + [0,1..4]
doc.chips[0][1] = 0;
doc.chips[0][2] = 0;
doc.chips[0][3] = 0;
doc.chips[0][4] = 0;
doc.hands.p1[0] = 'JOKER'; // claims corner [0,0]
const res1 = engine.applyPlayCard(doc, room, 'p1', 0, 0, 0);
assert(res1.ok, 'Play JOKER on corner should succeed');
assert.strictEqual(res1.newSequences.length, 1, 'Should complete 1 sequence with 5 placed chips including corner');
assert.strictEqual(doc.sequences.length, 1);

// Now p2 tries One-Eyed Jack (JS) on locked chip [0,2] -> must fail
doc.hands.p2[0] = 'JS';
const resLocked = engine.applyPlayCard(doc, room, 'p2', 0, 0, 2);
assert.strictEqual(resLocked.ok, false, 'Cannot remove chip in completed sequence');

// Place unlocked p1 chip at [5,5] and let p2 remove it with JH
doc.chips[5][5] = 0;
doc.hands.p2[0] = 'JH';
const resUnlock = engine.applyPlayCard(doc, room, 'p2', 0, 5, 5);
assert(resUnlock.ok, 'Should remove unlocked opponent chip');
assert.strictEqual(doc.chips[5][5], null);

// 3. Test Dead Card replacement
doc.chips[1][0] = 1; // 6C
doc.chips[3][2] = 1; // 6C
assert.strictEqual(engine.isCardDead('6C', doc.chips), true);
doc.hands.p1[0] = '6C';
const resDead = engine.applyDeadCard(doc, 'p1', 0);
assert(resDead.ok, 'Dead card replacement should succeed');
assert.strictEqual(doc.hands.p1.length, 7, 'Hand size stays 7 after dead card draw');

// 4. Test 2nd sequence overlap rule (max 1 shared chip) and win
// Existing sequence is [0,0],[0,1],[0,2],[0,3],[0,4].
// Extending [0,5]..[0,8] shares 0 cells with [0,0..4]? Actually [0,4] is shared if [0,4..8] -> 1 shared cell!
doc.chips[0][5] = 0;
doc.chips[0][6] = 0;
doc.chips[0][7] = 0;
doc.hands.p1[0] = 'JD'; // two-eyed jack wild at [0,8] -> [0,4..8] shares only [0,4]!
const resWin = engine.applyPlayCard(doc, room, 'p1', 0, 0, 8);
assert(resWin.ok, '2-eyed Jack should succeed');
assert.strictEqual(resWin.newSequences.length, 1, 'Should detect 2nd sequence sharing 1 chip');
assert.strictEqual(doc.phase, 'finished');
assert.strictEqual(doc.winnerTeam, 0);

// 5. Test 3-team (1v1v1) continues for 2nd place after 1st team finishes
const room3 = {
  code: 'TEST3P',
  mode: '3p',
  sequencesToWin: 1,
  hostId: 'p1',
  players: [
    { id: 'p1', name: 'A', team: 0 },
    { id: 'p2', name: 'B', team: 1 },
    { id: 'p3', name: 'C', team: 2 },
  ],
};
const doc3 = engine.startGame(room3);
assert.strictEqual(doc3.sequencesToWin, 1);
doc3.chips[1][1] = 0; doc3.chips[1][2] = 0; doc3.chips[1][3] = 0; doc3.chips[1][4] = 0;
doc3.hands.p1[0] = 'AH'; // [1,5]
const r3_1 = engine.applyPlayCard(doc3, room3, 'p1', 0, 1, 5);
assert(r3_1.ok);
assert.strictEqual(doc3.finishedTeams.length, 1);
assert.strictEqual(doc3.finishedTeams[0], 0);
assert.strictEqual(doc3.hands.p1.length, 0, '1st place team hand must be returned to deck');
assert.strictEqual(doc3.phase, 'playing', '3-team game must continue for 2nd place');
assert.strictEqual(doc3.turnOrder[doc3.turnIndex], 'p2', 'Turn advances to remaining team');

// Team 1 finishes 2nd place -> game ends
doc3.chips[2][1] = 1; doc3.chips[2][2] = 1; doc3.chips[2][3] = 1; doc3.chips[2][4] = 1;
doc3.hands.p2[0] = '5D'; // [2,5]
const r3_2 = engine.applyPlayCard(doc3, room3, 'p2', 0, 2, 5);
assert(r3_2.ok);
assert.deepStrictEqual(doc3.finishedTeams, [0, 1]);
assert.strictEqual(doc3.phase, 'finished');
assert.strictEqual(doc3.winnerTeam, 0);

console.log('ALL SEQUENCE ENGINE TESTS PASSED!');
