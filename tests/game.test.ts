import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, LANES, MAX_HEALTH, attackPower, canPlay, chooseAiMove, newBattle, nextTurn, playCard, resolveLane } from '../src/app/game.ts';
import type { Card } from '../src/app/game.ts';

const card = (id: string): Card => CARDS.find(candidate => candidate.id === id)!;

test('opening hands are playable and both sides have equal deck sizes', () => {
  for (let i = 0; i < 100; i++) {
    const battle = newBattle();
    for (const fighter of [battle.player, battle.rival]) {
      assert.equal(fighter.hand.length, 5);
      assert.equal(fighter.hand.length + fighter.deck.length, 24);
      assert.equal(fighter.health, MAX_HEALTH);
      assert.ok(fighter.hand.some(candidate => !candidate.effect && candidate.cost <= fighter.energy));
    }
  }
});

test('summoning consumes energy and only allows empty friendly lanes', () => {
  const battle = newBattle();
  battle.player.hand = [card('beetle'), card('wolf')];
  assert.equal(playCard(battle, 'player', 0, 0), true);
  assert.equal(battle.player.energy, 1);
  assert.equal(battle.player.hand.length, 1);
  assert.equal(attackPower(battle.player.units[0]!, 0), 3);
  assert.equal(attackPower(battle.player.units[0]!, 1), 2);
  assert.equal(attackPower(battle.player.units[0]!, 3), 3);
  assert.equal(canPlay(battle, 'player', 0, 1), false);
  assert.equal(playCard(battle, 'rival', 0, 2), false);
  battle.player.energy = 6;
  assert.equal(playCard(battle, 'player', 0, 0), false);
  assert.equal(battle.player.hand.length, 1);
});

test('spells require valid targets and apply damage or capped healing', () => {
  const battle = newBattle();
  battle.player.energy = 6;
  battle.player.hand = [card('remedy'), card('bolt')];
  assert.equal(playCard(battle, 'player', 1, 0), false);
  battle.player.units[0] = { card: card('beetle'), health: 1 };
  battle.rival.units[1] = { card: card('wolf'), health: 3 };
  assert.equal(playCard(battle, 'player', 0, 0), true);
  assert.equal(battle.player.units[0]?.health, 4);
  assert.equal(playCard(battle, 'player', 0, 1), true);
  assert.equal(battle.rival.units[1], null);
  assert.equal(battle.player.energy, 3);
});

test('lane attacks defeat creatures and unblocked damage can end a match', () => {
  const battle = newBattle();
  battle.player.units[1] = { card: card('golem'), health: 4 };
  battle.rival.units[1] = { card: card('wolf'), health: 3 };
  resolveLane(battle, 'player', 1);
  assert.equal(battle.rival.units[1], null);
  assert.equal(battle.rival.health, MAX_HEALTH);
  battle.rival.health = 5;
  resolveLane(battle, 'player', 1);
  assert.equal(battle.rival.health, 0);
  assert.equal(battle.winner, 'player');
  nextTurn(battle);
  assert.equal(battle.turn, 'player');
});

test('turn changes refill energy, draw a card and increase fatigue', () => {
  const battle = newBattle();
  nextTurn(battle);
  assert.equal(battle.turn, 'rival');
  assert.equal(battle.rival.hand.length, 6);
  battle.player.deck = [];
  nextTurn(battle);
  assert.equal(battle.round, 2);
  assert.equal(battle.player.energy, 4);
  assert.equal(battle.player.health, 29);
  nextTurn(battle);
  nextTurn(battle);
  assert.equal(battle.player.health, 27);
});

test('AI moves stay legal and complete matches end within 100 turns', () => {
  for (let game = 0; game < 100; game++) {
    const battle = newBattle();
    let turns = 0;
    while (!battle.winner && turns++ < 100) {
      const side = battle.turn;
      let move = chooseAiMove(side === 'rival' ? battle : { ...battle, player: battle.rival, rival: battle.player, turn: 'rival' });
      while (move) {
        assert.ok(playCard(battle, side, move.handIndex, move.lane));
        assert.ok(battle[side].energy >= 0);
        move = chooseAiMove(side === 'rival' ? battle : { ...battle, player: battle.rival, rival: battle.player, turn: 'rival' });
      }
      for (let lane = 0; lane < LANES.length; lane++) resolveLane(battle, side, lane);
      nextTurn(battle);
    }
    assert.ok(battle.winner, `Game ${game} did not finish`);
    assert.equal(battle[battle.winner === 'player' ? 'rival' : 'player'].health, 0);
  }
});
