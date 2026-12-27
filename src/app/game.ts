import type { RivalPreference } from './story';

export type Realm = 'grove' | 'ember' | 'tide' | 'wild';
export type Side = 'player' | 'rival';
export type Skill = 'venom' | 'embers' | 'tide' | 'trick' | 'roots' | 'eclipse' | 'rally' | 'flare' | 'frost' | 'drain';

export interface HeroPortrait {
  seed: number;
  colors: readonly [string, string, string];
  skill: Skill;
}

export interface Card {
  id: string;
  name: string;
  realm: Realm;
  cost: number;
  art: number | HeroPortrait;
  attack?: number;
  health?: number;
  effect?: 'damage' | 'heal' | 'reflect' | 'empower';
  amount?: number;
  skills?: readonly Skill[];
  description: string;
}

export interface SignatureCard extends Card {
  skills: readonly Skill[];
  attack: number;
  health: number;
}

export interface Unit {
  card: Card;
  health: number;
  reflectTrap?: boolean;
  empowered?: boolean;
  attackBonus?: number;
}

export interface Fighter {
  health: number;
  energy: number;
  deck: Card[];
  hand: Card[];
  units: (Unit | null)[];
  fatigue: number;
}

export interface BattleEvent { message: string; type: 'player' | 'rival' | 'combat' | 'system'; }
export interface Battle {
  signature?: { card: SignatureCard; used: boolean };
  playerSignature?: { card: SignatureCard; used: boolean };
  player: Fighter;
  rival: Fighter;
  turn: Side;
  round: number;
  winner: Side | null;
  events: BattleEvent[];
}

export const LANES: { name: string; realm: Realm; icon: string; subtitle: string }[] = [
  { name: 'Mosswood', realm: 'grove', icon: '✦', subtitle: 'Grove' },
  { name: 'Cinderlands', realm: 'ember', icon: '♢', subtitle: 'Ember' },
  { name: 'Moonwater', realm: 'tide', icon: '☾', subtitle: 'Tide' },
  { name: 'The Wilds', realm: 'wild', icon: '✧', subtitle: 'Any realm' }
];

export const CARDS: Card[] = [
  { id: 'beetle', name: 'Mossguard', realm: 'grove', cost: 2, attack: 2, health: 4, art: 0, description: 'A steadfast guardian of the deep woods.' },
  { id: 'spore', name: 'Spore Seer', realm: 'grove', cost: 1, attack: 1, health: 3, art: 1, description: 'Small in stature, ancient in spirit.' },
  { id: 'fox', name: 'Thorn Fox', realm: 'grove', cost: 2, attack: 3, health: 2, art: 2, description: 'Swift as a shadow between the trees.' },
  { id: 'ent', name: 'Elderbark', realm: 'grove', cost: 4, attack: 4, health: 7, art: 3, description: 'The forest rises to defend its roots.' },
  { id: 'salamander', name: 'Cinderling', realm: 'ember', cost: 1, attack: 2, health: 2, art: 4, description: 'A tiny spark with a dangerous appetite.' },
  { id: 'golem', name: 'Magma Brute', realm: 'ember', cost: 3, attack: 4, health: 4, art: 5, description: 'Forged in the heart of the mountain.' },
  { id: 'phoenix', name: 'Ashwing', realm: 'ember', cost: 4, attack: 6, health: 3, art: 6, description: 'A blaze on wings of burning gold.' },
  { id: 'remedy', name: 'Sun Elixir', realm: 'ember', cost: 1, effect: 'heal', amount: 4, art: 7, description: 'Restore 4 health to one allied creature.' },
  { id: 'wolf', name: 'Frostfang', realm: 'tide', cost: 2, attack: 3, health: 3, art: 8, description: 'The winter wind given form.' },
  { id: 'elemental', name: 'Tidecaller', realm: 'tide', cost: 3, attack: 3, health: 6, art: 9, description: 'The currents obey its silent command.' },
  { id: 'witch', name: 'Moonweaver', realm: 'tide', cost: 2, attack: 2, health: 4, art: 10, description: 'Draws strength from the silver moon.' },
  { id: 'bolt', name: 'Stormstrike', realm: 'tide', cost: 2, effect: 'damage', amount: 4, art: 11, description: 'Deal 4 damage to one enemy creature.' },
  { id: 'mirror', name: 'Mirror Trap', realm: 'wild', cost: 1, effect: 'reflect', art: 12, description: 'When hit, your creature vanishes and reflects the full hit.' },
  { id: 'pact', name: 'Blood Pact', realm: 'ember', cost: 0, effect: 'empower', amount: 3, art: 13, description: 'Spend hero health to double an ally’s attack and health.' }
];

export const MAX_HEALTH = 30;
export const MAX_HAND = 7;
export const other = (side: Side): Side => side === 'player' ? 'rival' : 'player';
export const maxEnergy = (round: number) => Math.min(6, round + 2);

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function createFighter(): Fighter {
  const deck = shuffle([...CARDS, ...CARDS]);
  // Every opening hand has at least one low-cost creature.
  const starterIndex = deck.findIndex(card => !card.effect && card.cost <= 2);
  const starter = deck.splice(starterIndex, 1)[0];
  return { health: MAX_HEALTH, energy: 3, deck, hand: [starter, ...deck.splice(0, 4)], units: [null, null, null, null], fatigue: 0 };
}

export function newBattle(signature?: SignatureCard, playerSignature?: SignatureCard): Battle {
  return {
    signature: signature && { card: signature, used: false },
    playerSignature: playerSignature && { card: playerSignature, used: false },
    player: createFighter(), rival: createFighter(), turn: 'player', round: 1, winner: null,
    events: [{ message: 'The duel begins. Choose a card to summon your first creature.', type: 'system' }]
  };
}

function log(battle: Battle, message: string, type: BattleEvent['type']): void {
  battle.events.push({ message, type });
  if (battle.events.length > 80) battle.events.shift();
}

export function attackPower(unit: Unit, lane: number): number {
  const affinity = LANES[lane].realm;
  const power = unit.card.attack! + (affinity === unit.card.realm || affinity === 'wild' ? 1 : 0);
  return Math.max(0, (unit.empowered ? power * 2 : power) + (unit.attackBonus ?? 0));
}

export function maxUnitHealth(unit: Unit): number {
  return unit.empowered ? unit.card.health! * 2 : unit.card.health!;
}

export function slotLabel(side: Side, lane: number, unit: Unit | null): string {
  const location = `${side === 'player' ? 'Your' : 'Rival'} ${LANES[lane].name}`;
  if (!unit) return `${location}, empty creature slot`;
  const stats = `${unit.card.name}, ${attackPower(unit, lane)} attack, ${unit.health} of ${maxUnitHealth(unit)} health`;
  const pact = unit.empowered ? ', Blood Pact active' : '';
  const mirror = unit.reflectTrap ? ', Mirror Trap armed' : '';
  return `${location}, ${stats}${pact}${mirror}`;
}

export function summonSignature(battle: Battle): boolean {
  const signature = battle.signature;
  if (!signature || signature.used || battle.turn !== 'rival' || battle.winner) return false;
  const units = battle.rival.units;
  const sacrifices = units.flatMap((unit, lane) => unit ? [{ unit, lane }] : [])
    .sort((a, b) => attackPower(a.unit, a.lane) - attackPower(b.unit, b.lane) || a.unit.health - b.unit.health);
  if (sacrifices.length < 2) return false;

  const [first, second] = sacrifices;
  const card = signature.card;
  const summon = { card, health: card.health };
  const lane = attackPower(summon, first.lane) >= attackPower(summon, second.lane) ? first.lane : second.lane;
  return sacrifice(battle, 'rival', lane, lane === first.lane ? second.lane : first.lane);
}

export function summonPlayerSignature(battle: Battle, firstLane: number, secondLane: number): boolean {
  return sacrifice(battle, 'player', firstLane, secondLane);
}

function sacrifice(battle: Battle, side: Side, firstLane: number, secondLane: number): boolean {
  const signature = side === 'player' ? battle.playerSignature : battle.signature;
  if (!signature || signature.used || battle.turn !== side || battle.winner || firstLane === secondLane) return false;
  const units = battle[side].units;
  const first = units[firstLane];
  const second = units[secondLane];
  if (!first || !second) return false;
  const { card } = signature;
  units[firstLane] = { card, health: card.health };
  units[secondLane] = null;
  signature.used = true;
  const actor = side === 'player' ? 'You sacrifice' : 'Rival sacrifices';
  log(battle, `${actor} ${first.card.name} and ${second.card.name} to summon ${card.name} in ${LANES[firstLane].name}.`, side);
  return true;
}

export function canPlay(battle: Battle, side: Side, handIndex: number, lane: number): boolean {
  const fighter = battle[side];
  const card = fighter.hand[handIndex];
  if (battle.winner || battle.turn !== side || !card || card.cost > fighter.energy || lane < 0 || lane >= LANES.length) return false;
  if (card.effect === 'damage') return !!battle[other(side)].units[lane];
  if (card.effect === 'empower') {
    const ally = fighter.units[lane];
    return fighter.health > card.amount! && !!ally && !ally.empowered;
  }
  if (card.effect === 'reflect') {
    const ally = fighter.units[lane];
    return !!ally && !ally.reflectTrap;
  }
  if (card.effect === 'heal') {
    const ally = fighter.units[lane];
    return !!ally && ally.health < maxUnitHealth(ally);
  }
  return !fighter.units[lane];
}

export function playCard(battle: Battle, side: Side, handIndex: number, lane: number): boolean {
  if (!canPlay(battle, side, handIndex, lane)) return false;
  const fighter = battle[side];
  const card = fighter.hand.splice(handIndex, 1)[0];
  const actor = side === 'player' ? 'You' : 'Rival';
  fighter.energy -= card.cost;
  if (card.effect === 'damage') {
    const enemy = battle[other(side)];
    const target = enemy.units[lane]!;
    log(battle, `${actor} cast${side === 'rival' ? 's' : ''} ${card.name} on ${target.card.name}.`, side);
    damageUnit(battle, enemy, lane, card.amount!);
  } else if (card.effect === 'empower') {
    const target = fighter.units[lane]!;
    fighter.health -= card.amount!;
    target.empowered = true;
    target.health *= 2;
    log(battle, `${actor} sacrifice${side === 'rival' ? 's' : ''} ${card.amount} health to double ${target.card.name}’s attack and health.`, side);
  } else if (card.effect === 'reflect') {
    const target = fighter.units[lane]!;
    target.reflectTrap = true;
    log(battle, `${actor} set${side === 'rival' ? 's' : ''} Mirror Trap on ${target.card.name}.`, side);
  } else if (card.effect === 'heal') {
    const target = fighter.units[lane]!;
    target.health = Math.min(maxUnitHealth(target), target.health + card.amount!);
    log(battle, `${actor} restore${side === 'rival' ? 's' : ''} health to ${target.card.name}.`, side);
  } else {
    fighter.units[lane] = { card, health: card.health! };
    log(battle, `${actor} summon${side === 'rival' ? 's' : ''} ${card.name} in ${LANES[lane].name}.`, side);
  }
  return true;
}

function damageUnit(battle: Battle, fighter: Fighter, lane: number, damage: number): void {
  const unit = fighter.units[lane]!;
  unit.health -= damage;
  if (unit.health <= 0) {
    fighter.units[lane] = null;
    log(battle, `${unit.card.name} was defeated.`, 'combat');
  }
}

function applySkill(battle: Battle, side: Side, attacker: Unit, lane: number, blocked: boolean, skill: Skill): void {
  const ally = battle[side];
  const enemy = battle[other(side)];
  const defender = enemy.units[lane];
  switch (skill) {
    case 'venom':
      enemy.units.forEach((unit, index) => {
        if (unit && attackPower(unit, index) > 0) unit.attackBonus = (unit.attackBonus ?? 0) - 1;
      });
      break;
    case 'embers':
      enemy.units.forEach((unit, index) => {
        if (unit) damageUnit(battle, enemy, index, 1);
      });
      break;
    case 'tide':
      for (const unit of ally.units) {
        if (unit) unit.health = Math.min(maxUnitHealth(unit), unit.health + 2);
      }
      break;
    case 'trick':
      if (blocked) enemy.health = Math.max(0, enemy.health - 2);
      break;
    case 'roots':
      attacker.health = Math.min(maxUnitHealth(attacker), attacker.health + 3);
      break;
    case 'eclipse':
      ally.health = Math.min(MAX_HEALTH, ally.health + 2);
      break;
    case 'rally':
      for (const unit of ally.units) {
        if (unit && unit !== attacker) unit.attackBonus = (unit.attackBonus ?? 0) + 1;
      }
      break;
    case 'frost':
      if (defender) defender.attackBonus = (defender.attackBonus ?? 0) - attackPower(defender, lane);
      break;
    case 'drain': {
      const stolen = Math.min(2, enemy.health);
      enemy.health -= stolen;
      ally.health = Math.min(MAX_HEALTH, ally.health + stolen);
      break;
    }
  }
  if (enemy.health === 0) battle.winner = side;
}

export function resolveLane(battle: Battle, side: Side, lane: number): void {
  if (battle.winner || battle.turn !== side) return;
  const attacker = battle[side].units[lane];
  const enemy = battle[other(side)];
  if (!attacker) return;
  const defender = enemy.units[lane];
  const damage = attackPower(attacker, lane) + (defender && attacker.card.skills?.includes('flare') ? 3 : 0);
  if (!defender) {
    enemy.health = Math.max(0, enemy.health - damage);
    log(battle, `${attacker.card.name} deals ${damage} direct damage.`, 'combat');
    if (enemy.health === 0) battle.winner = side;
  } else if (defender.reflectTrap) {
    enemy.units[lane] = null;
    log(battle, `${defender.card.name} vanishes. Mirror Trap reflects ${damage} damage to ${attacker.card.name}.`, 'combat');
    damageUnit(battle, battle[side], lane, damage);
    return;
  } else {
    log(battle, `${attacker.card.name} hits ${defender.card.name} for ${damage}.`, 'combat');
    damageUnit(battle, enemy, lane, damage);
  }
  if (attacker.card.skills && !battle.winner) {
    for (const skill of attacker.card.skills) {
      applySkill(battle, side, attacker, lane, !!defender, skill);
      if (battle.winner) break;
    }
    log(battle, `${attacker.card.name}: ${attacker.card.description}`, 'combat');
  }
}

export function nextTurn(battle: Battle): void {
  if (battle.winner) return;
  battle.turn = other(battle.turn);
  if (battle.turn === 'player') battle.round++;
  const active = battle[battle.turn];
  active.energy = maxEnergy(battle.round);
  if (active.deck.length === 0) {
    active.health = Math.max(0, active.health - ++active.fatigue);
    log(battle, `${battle.turn === 'player' ? 'You take' : 'Rival takes'} ${active.fatigue} fatigue damage.`, 'combat');
    if (active.health === 0) battle.winner = other(battle.turn);
  } else if (active.hand.length < MAX_HAND) {
    active.hand.push(active.deck.pop()!);
  }
  log(battle, battle.turn === 'player' ? `Round ${battle.round} — your turn.` : 'The rival is planning their move.', 'system');
}

export function chooseAiMove(battle: Battle, preference?: RivalPreference): { handIndex: number; lane: number } | null {
  let best: { handIndex: number; lane: number; score: number } | null = null;
  for (let handIndex = 0; handIndex < battle.rival.hand.length; handIndex++) {
    const card = battle.rival.hand[handIndex];
    for (let lane = 0; lane < LANES.length; lane++) {
      if (!canPlay(battle, 'rival', handIndex, lane)) continue;
      const enemy = battle.player.units[lane];
      const ally = battle.rival.units[lane];
      let score: number;
      if (card.effect === 'damage') {
        score = 2 + Math.min(card.amount!, enemy!.health) + (enemy!.health <= card.amount! ? 5 : 0);
      } else if (card.effect === 'empower') {
        if (enemy?.reflectTrap) continue;
        const power = attackPower(ally!, lane);
        const lethal = !enemy && power * 2 >= battle.player.health;
        if (!lethal && battle.rival.health <= card.amount! + 3) continue;
        score = power + ally!.health - card.amount!;
        if (lethal) score += 100;
        else if (enemy && power < enemy.health && power * 2 >= enemy.health) score += 5;
      } else if (card.effect === 'reflect') {
        if (!enemy || enemy.reflectTrap || attackPower(ally!, lane) >= enemy.health) continue;
        const incoming = attackPower(enemy, lane);
        if (incoming < ally!.health) continue;
        score = incoming + (incoming >= enemy.health ? 5 : 0);
      } else if (card.effect === 'heal') {
        score = Math.min(card.amount!, maxUnitHealth(ally!) - ally!.health) + (ally!.health <= 2 ? 2 : 0);
      } else {
        const power = attackPower({ card, health: card.health! }, lane);
        if (enemy?.reflectTrap && power >= card.health!) continue;
        score = power * 1.6 + card.health! * 0.65 + (enemy ? (attackPower(enemy, lane) * 0.8 + (power >= enemy.health ? 4 : 0)) : 2);
        if (!enemy && power >= battle.player.health) score += 100;
      }
      score -= card.cost * 0.4;
      if (preference) score += preference(card, enemy, lane);
      if (!best || score > best.score) best = { handIndex, lane, score };
    }
  }
  return best;
}
