import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, LANES, MAX_HEALTH, attackPower, canPlay, chooseAiMove, newBattle, nextTurn, playCard, resolveLane, summonSignature, summonPlayerSignature } from '../src/app/game.ts';
import { createHero } from '../src/app/hero.ts';
import { CHAPTERS } from '../src/app/story.ts';
import type { Card } from '../src/app/game.ts';

const card = (id: string): Card => CARDS.find(candidate => candidate.id === id)!;

test('opening hands are playable and both sides have equal deck sizes', () => {
  for (let i = 0; i < 100; i++) {
    const battle = newBattle();
    for (const fighter of [battle.player, battle.rival]) {
      assert.equal(fighter.hand.length, 5);
      assert.equal(fighter.hand.length + fighter.deck.length, 28);
      assert.equal([...fighter.hand, ...fighter.deck].filter(card => card.effect === 'empower').length, 2);
      assert.equal([...fighter.hand, ...fighter.deck].filter(card => card.effect === 'reflect').length, 2);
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

test('Blood Pact spends only hero health and doubles the target once, including its healing cap', () => {
  const battle = newBattle();
  const player = battle.player;
  player.hand = [card('pact'), card('pact'), card('remedy')];
  player.energy = 0;
  player.units[0] = { card: card('beetle'), health: 3 };
  player.units[1] = { card: card('beetle'), health: 4 };
  player.health = 3;
  assert.equal(playCard(battle, 'player', 0, 0), false);
  player.health = 10;
  assert.equal(playCard(battle, 'player', 0, 2), false);
  assert.equal(playCard(battle, 'player', 0, 0), true);
  assert.equal(playCard(battle, 'player', 0, 0), false);
  assert.equal(player.health, 7);
  assert.equal(player.energy, 0);
  assert.equal(player.hand.length, 2);
  assert.equal(attackPower(player.units[0]!, 0), 6);
  assert.equal(attackPower(player.units[1]!, 1), 2);
  assert.equal(player.units[0]?.health, 6);
  player.energy = 1;
  assert.equal(playCard(battle, 'player', 1, 0), true);
  assert.equal(player.units[0]?.health, 8);
  resolveLane(battle, 'player', 0);
  assert.equal(battle.rival.health, MAX_HEALTH - 6);
});

test('Mirror Trap reflects the doubled attack of a creature empowered by Blood Pact', () => {
  const battle = newBattle();
  battle.player.hand = [card('pact')];
  battle.player.units[0] = { card: card('beetle'), health: 4 };
  battle.rival.units[0] = { card: card('wolf'), health: 3, reflectTrap: true };
  playCard(battle, 'player', 0, 0);
  resolveLane(battle, 'player', 0);
  assert.equal(battle.player.units[0]?.health, 2);
  assert.equal(battle.rival.units[0], null);
});

test('Mirror Trap attaches once to an ally and reflects the full terrain-boosted attack', () => {
  const battle = newBattle();
  battle.player.hand = [card('mirror'), card('mirror')];
  battle.rival.units[0] = { card: card('beetle'), health: 4 };
  assert.equal(playCard(battle, 'player', 0, 0), false);
  battle.player.units[0] = { card: card('ent'), health: 1 };
  assert.equal(playCard(battle, 'player', 0, 0), true);
  assert.equal(playCard(battle, 'player', 0, 0), false);
  assert.equal(battle.player.energy, 2);
  assert.equal(battle.player.hand.length, 1);
  nextTurn(battle);
  resolveLane(battle, 'rival', 0);
  assert.equal(battle.player.units[0], null);
  assert.equal(battle.rival.units[0]?.health, 1);
  assert.equal(battle.player.health, MAX_HEALTH);
  assert.equal(battle.rival.health, MAX_HEALTH);
});

test('the rival can arm a trap that survives its own attack and defeats the attacker', () => {
  const battle = newBattle();
  battle.turn = 'rival';
  battle.rival.hand = [card('mirror')];
  battle.rival.units[1] = { card: card('spore'), health: 3 };
  battle.player.units[1] = { card: card('golem'), health: 4 };
  const move = chooseAiMove(battle)!;
  assert.equal(playCard(battle, 'rival', move.handIndex, move.lane), true);
  resolveLane(battle, 'rival', 1);
  assert.equal(battle.player.units[1]?.health, 3);
  nextTurn(battle);
  resolveLane(battle, 'player', 1);
  assert.equal(battle.rival.units[1], null);
  assert.equal(battle.player.units[1], null);
  assert.equal(battle.winner, null);
});

test('spell damage can remove a trapped creature without triggering reflection', () => {
  const battle = newBattle();
  battle.player.hand = [card('mirror')];
  battle.player.units[0] = { card: card('beetle'), health: 4 };
  playCard(battle, 'player', 0, 0);
  nextTurn(battle);
  battle.rival.hand = [card('bolt')];
  battle.rival.units[0] = { card: card('wolf'), health: 3 };
  playCard(battle, 'rival', 0, 0);
  assert.equal(battle.player.units[0], null);
  assert.equal(battle.rival.units[0]?.health, 3);
  resolveLane(battle, 'rival', 0);
  assert.equal(battle.player.health, MAX_HEALTH - 3);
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

test('a custom hero requires exactly three distinct skills', () => {
  assert.equal(createHero(['venom', 'embers']), null);
  assert.equal(createHero(['venom', 'venom', 'embers']), null);
  assert.equal(createHero(['venom', 'embers', 'tide', 'trick']), null);
  const hero = createHero(['venom', 'embers', 'tide'])!;
  assert.deepEqual(hero.skills, ['venom', 'embers', 'tide']);
  assert.ok(CHAPTERS.every(chapter => chapter.signature.art !== hero.art && chapter.signature.id !== hero.id));
  assert.ok(CARDS.every(card => card.art !== hero.art && card.id !== hero.id));
  const other = createHero(hero.skills, hero.art.seed + 1)!;
  assert.notDeepEqual(other.art, hero.art);
  assert.deepEqual(createHero(hero.skills, hero.art.seed), hero);
});

test('player sacrifices two chosen allies and all three skills fire on a single strike', () => {
  const hero = createHero(['venom', 'embers', 'tide'])!;
  const battle = newBattle(CHAPTERS[1].signature, hero);
  battle.player.units[0] = { card: card('ent'), health: 4 };
  battle.player.units[1] = { card: card('fox'), health: 2 };
  battle.player.units[3] = { card: card('spore'), health: 2 };
  battle.rival.units[0] = { card: card('ent'), health: 7 };
  assert.equal(summonPlayerSignature(battle, 1, 1), false);
  assert.equal(summonPlayerSignature(battle, 1, 2), false);
  assert.equal(battle.player.units[1]?.card, card('fox'));
  assert.ok(summonPlayerSignature(battle, 3, 1));
  assert.equal(battle.player.units[3]?.card, hero);
  assert.equal(battle.player.units[1], null);
  assert.equal(summonPlayerSignature(battle, 0, 3), false);
  assert.equal(battle.signature?.used, false);
  resolveLane(battle, 'player', 3);
  assert.equal(attackPower(battle.rival.units[0]!, 0), 4);
  assert.equal(battle.rival.units[0]?.health, 6);
  assert.equal(battle.player.units[0]?.health, 6);
});

test('Mirror Trap reflects a signature hit before its other skills activate', () => {
  const hero = createHero(['venom', 'flare', 'embers'])!;
  const battle = newBattle(undefined, hero);
  battle.player.units[0] = { card: hero, health: hero.health };
  battle.rival.units[0] = { card: card('beetle'), health: 4, reflectTrap: true };
  battle.rival.units[1] = { card: card('fox'), health: 2 };
  resolveLane(battle, 'player', 0);
  assert.equal(battle.rival.units[0], null);
  assert.equal(battle.player.units[0], null);
  assert.equal(battle.rival.units[1]?.health, 2);
  assert.equal(attackPower(battle.rival.units[1]!, 1), 3);
});

test('Blood Pact doubles health for signature healing and venom still subtracts one attack', () => {
  const hero = createHero(['venom', 'tide', 'roots'])!;
  const battle = newBattle(CHAPTERS[0].signature, hero);
  battle.player.units[0] = { card: hero, health: 4 };
  battle.player.hand = [card('pact')];
  assert.ok(playCard(battle, 'player', 0, 0));
  resolveLane(battle, 'player', 0);
  assert.equal(battle.player.units[0]?.health, 12);
  nextTurn(battle);
  battle.rival.units[1] = { card: CHAPTERS[0].signature, health: 5 };
  resolveLane(battle, 'rival', 1);
  assert.equal(attackPower(battle.player.units[0]!, 0), 7);
});

test('signature summons consume two allied creatures exactly once per story duel', () => {
  for (const { signature } of CHAPTERS) {
    const battle = newBattle(signature);
    const first = { card: card('spore'), health: 3 };
    const second = { card: card('fox'), health: 2 };
    battle.rival.units[0] = first;
    battle.rival.units[1] = second;
    assert.equal(summonSignature(battle), false);
    nextTurn(battle);
    battle.rival.units[1] = null;
    assert.equal(summonSignature(battle), false);
    assert.equal(battle.rival.units[0], first);
    battle.rival.units[1] = second;
    assert.ok(summonSignature(battle));
    assert.deepEqual(battle.rival.units.filter(Boolean), [{ card: signature, health: signature.health }]);
    battle.rival.units[2] = first;
    battle.rival.units[3] = second;
    assert.equal(summonSignature(battle), false);
  }
});

test('Viper weakens every opposing creature per strike without changing the shared card', () => {
  const battle = newBattle(CHAPTERS[0].signature);
  nextTurn(battle);
  battle.rival.units[0] = { card: card('spore'), health: 3 };
  battle.rival.units[1] = { card: card('spore'), health: 3 };
  assert.ok(summonSignature(battle));
  const viper = battle.rival.units[0]!;
  battle.player.units = LANES.map(() => ({ card: card('ent'), health: 7 }));
  const powers = () => battle.player.units.map((unit, lane) => attackPower(unit!, lane));
  const initial = powers();
  resolveLane(battle, 'rival', 0);
  assert.deepEqual(powers(), initial.map(power => power - 1));
  assert.equal(attackPower(viper, 0), 3);
  battle.player.units[0] = null;
  resolveLane(battle, 'rival', 0);
  assert.equal(attackPower(battle.player.units[1]!, 1), initial[1] - 2);
  for (let i = 0; i < 4; i++) resolveLane(battle, 'rival', 0);
  assert.equal(attackPower(battle.player.units[1]!, 1), 0);
  assert.equal(attackPower({ card: card('ent'), health: 7 }, 1), initial[1]);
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
