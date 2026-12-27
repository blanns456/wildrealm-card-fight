import { Component, computed, HostListener, signal } from '@angular/core';
import { Battle, Card, Side, LANES, MAX_HEALTH, MAX_HAND, attackPower, canPlay, chooseAiMove, maxEnergy, newBattle, nextTurn, playCard, resolveLane, slotLabel } from './game';
import { Battlefield3DComponent } from './battlefield-3d.component';
import { LaneTarget } from './battle-scene';
import { GameAudioService } from './game-audio.service';
import { attackStyle, CombatCue, ELEMENTAL_EFFECTS } from './battle-effects';
import { TutorialComponent } from './tutorial.component';

const TUTORIAL_SEEN_KEY = 'wildrealm-tutorial-seen';

function hasSeenTutorial(): boolean {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [Battlefield3DComponent, TutorialComponent],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  readonly lanes = LANES;
  readonly elements = ELEMENTAL_EFFECTS;
  readonly maxHealth = MAX_HEALTH;
  readonly maxHand = MAX_HAND;
  readonly battle = signal<Battle>(newBattle());
  readonly selected = signal<number | null>(null);
  readonly busy = signal(false);
  readonly striking = signal<{ side: Side; lane: number } | null>(null);
  readonly combatCue = signal<CombatCue | null>(null);
  firstTutorial = !hasSeenTutorial();
  readonly rulesOpen = signal(this.firstTutorial);
  readonly audioOpen = signal(false);
  readonly view3d = signal(true);
  readonly rendererUnavailable = signal(false);
  readonly selectedCard = computed(() => {
    const index = this.selected();
    return index === null ? null : this.battle().player.hand[index] ?? null;
  });
  readonly energyLimit = computed(() => maxEnergy(this.battle().round));
  readonly events = computed(() => [...this.battle().events].reverse());
  readonly handHint = computed(() => {
    const card = this.selectedCard();
    if (!card) return 'Choose a card to see where you can play it.';
    if (card.cost > this.battle().player.energy) return 'You need more energy to play this card.';
    if (card.effect === 'empower') {
      if (this.battle().player.health <= card.amount!) return `You need more than ${card.amount} hero health to play Blood Pact.`;
      return LANES.some((_, lane) => this.validTarget('player', lane))
        ? `Select an ally to spend ${card.amount} hero health and double its attack and health.`
        : 'Blood Pact needs an ally without a Blood Pact.';
    }
    if (card.effect === 'reflect') {
      return LANES.some((_, lane) => this.validTarget('player', lane))
        ? 'Select a highlighted ally to set Mirror Trap.'
        : 'Mirror Trap needs an ally without a trap.';
    }
    const side = card.effect === 'damage' ? 'rival' : 'player';
    if (!LANES.some((_, lane) => this.validTarget(side, lane))) return 'There are no valid targets for this card.';
    return 'Select a highlighted lane to play your card.';
  });
  readonly energyPips = [1, 2, 3, 4, 5, 6];
  readonly validTargets = computed<LaneTarget[]>(() => {
    const result: LaneTarget[] = [];
    for (const side of ['player', 'rival'] as const) {
      for (let lane = 0; lane < LANES.length; lane++) {
        if (this.validTarget(side, lane)) result.push({ side, lane });
      }
    }
    return result;
  });
  private matchId = 0;

  constructor(readonly audio: GameAudioService) {}

  readonly power = attackPower;

  artImage(card: Card): string {
    return `url('assets/card-${card.art}.jpg')`;
  }

  selectCard(index: number): void {
    if (this.busy() || this.battle().turn !== 'player' || this.battle().winner) return;
    this.selected.set(this.selected() === index ? null : index);
    this.audio.play('select');
  }

  validTarget(side: Side, lane: number): boolean {
    const index = this.selected();
    const card = this.selectedCard();
    if (this.busy() || index === null || !card) return false;
    if (side !== (card.effect === 'damage' ? 'rival' : 'player')) return false;
    return canPlay(this.battle(), 'player', index, lane);
  }

  selectLane(side: Side, lane: number): void {
    if (!this.validTarget(side, lane)) return;
    const battle = this.battle();
    if (this.playCardWithSound(battle, 'player', this.selected()!, lane)) {
      this.selected.set(null);
      this.refresh();
    }
  }

  readonly slotLabel = slotLabel;

  closeTutorial(): void {
    this.rulesOpen.set(false);
    this.firstTutorial = false;
    try {
      localStorage.setItem(TUTORIAL_SEEN_KEY, 'true');
    } catch {
      // The tutorial can still be dismissed when browser storage is unavailable.
    }
  }

  startNewMatch(): void {
    this.matchId++;
    this.selected.set(null);
    this.busy.set(false);
    this.striking.set(null);
    this.combatCue.set(null);
    this.rulesOpen.set(false);
    this.audioOpen.set(false);
    this.battle.set(newBattle());
    this.audio.play('turn');
  }

  switchView(view3d: boolean): void {
    this.rendererUnavailable.set(false);
    this.view3d.set(view3d);
  }

  fallbackTo2d(): void {
    this.rendererUnavailable.set(true);
    this.view3d.set(false);
  }

  async endTurn(): Promise<void> {
    if (this.busy() || this.battle().turn !== 'player' || this.battle().winner) return;
    this.busy.set(true);
    this.selected.set(null);
    const matchId = this.matchId;
    if (!await this.attackRow('player', matchId)) return;
    if (this.battle().winner) {
      this.finishResolution();
      return;
    }
    nextTurn(this.battle());
    this.refresh();
    if (this.battle().winner) {
      this.finishResolution();
      return;
    }
    this.audio.play('turn');
    if (!await this.pause(550, matchId)) return;

    let move = chooseAiMove(this.battle());
    while (move && !this.battle().winner) {
      this.playCardWithSound(this.battle(), 'rival', move.handIndex, move.lane);
      this.refresh();
      if (!await this.pause(650, matchId)) return;
      move = chooseAiMove(this.battle());
    }
    if (!await this.attackRow('rival', matchId)) return;
    nextTurn(this.battle());
    this.refresh();
    this.finishResolution();
  }

  private playCardWithSound(battle: Battle, side: Side, index: number, lane: number): boolean {
    const card = battle[side].hand[index];
    const previousHealth = battle[side].units[lane]?.health ?? 0;
    if (!playCard(battle, side, index, lane)) return false;
    if (card.effect === 'damage') {
      this.audio.play('magic');
      const opponent = side === 'player' ? 'rival' : 'player';
      this.combatCue.set({ action: 'spell', cardId: card.id, side: opponent, lane, amount: card.amount!, time: performance.now() });
      if (!battle[opponent].units[lane]) this.audio.play('defeat');
    } else if (card.effect === 'reflect' || card.effect === 'empower') {
      this.audio.play('magic');
    } else if (card.effect === 'heal') {
      this.audio.play('heal');
      const healed = battle[side].units[lane]!.health - previousHealth;
      this.combatCue.set({ action: 'spell', cardId: card.id, side, lane, amount: healed, time: performance.now() });
    } else {
      this.audio.play('summon');
    }
    return true;
  }

  private async attackRow(side: Side, matchId: number): Promise<boolean> {
    for (let lane = 0; lane < this.lanes.length; lane++) {
      if (this.battle().winner) break;
      const attacker = this.battle()[side].units[lane];
      if (!attacker) continue;
      this.striking.set({ side, lane });
      const style = attackStyle(attacker.card.id);
      switch (style.kind) {
        case 'fire': case 'ice': case 'water': case 'arcane': case 'nature': this.audio.play(style.kind); break;
        default: this.audio.play('swing');
      }
      if (!await this.pause(340, matchId)) return false;
      const opponent = side === 'player' ? 'rival' : 'player';
      const defender = this.battle()[opponent].units[lane];
      resolveLane(this.battle(), side, lane);
      const reflected = defender?.reflectTrap;
      this.combatCue.set({
        action: 'attack', cardId: attacker.card.id, side: reflected ? side : opponent,
        lane, amount: attackPower(attacker, lane), time: performance.now()
      });
      this.audio.play(reflected ? 'magic' : style.kind === 'slam' ? 'slam' : 'impact');
      if (defender && !this.battle()[opponent].units[lane]) this.audio.play('defeat');
      this.refresh();
      if (!await this.pause(500, matchId)) return false;
      this.striking.set(null);
    }
    return matchId === this.matchId;
  }

  private refresh(): void {
    this.battle.update(battle => ({ ...battle }));
  }

  private finishResolution(): void {
    this.busy.set(false);
    const winner = this.battle().winner;
    this.audio.play(winner ? winner === 'player' ? 'victory' : 'loss' : 'turn');
  }

  private async pause(ms: number, matchId: number): Promise<boolean> {
    await new Promise<void>(resolve => setTimeout(resolve, ms));
    return matchId === this.matchId;
  }

  @HostListener('document:keydown.escape')
  escape(): void {
    if (this.rulesOpen()) return; // The tutorial dialog handles Escape.
    if (this.audioOpen()) this.audioOpen.set(false);
    else this.selected.set(null);
  }

  @HostListener('document:pointerdown')
  @HostListener('document:click')
  @HostListener('document:keydown')
  unlockAudio(): void {
    this.audio.unlock();
  }
}
