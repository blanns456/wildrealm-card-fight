import { Component, computed, HostListener, signal } from '@angular/core';
import { Battle, Card, Side, Skill, LANES, MAX_HEALTH, MAX_HAND, attackPower, canPlay, chooseAiMove, maxEnergy, newBattle, nextTurn, playCard, resolveLane, slotLabel, summonSignature, summonPlayerSignature } from './game';
import { Battlefield3DComponent } from './battlefield-3d.component';
import { LaneTarget } from './battle-scene';
import { GameAudioService } from './game-audio.service';
import { attackStyle, CombatCue, ELEMENTAL_EFFECTS } from './battle-effects';
import { TutorialComponent } from './tutorial.component';
import { CHAPTERS, clearedChapters, saveProgress } from './story';
import { createHero, HERO_SKILLS, loadHero, saveHero } from './hero';
import { portraitUrl } from './hero-portrait';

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
  readonly hero = signal(loadHero());
  readonly battle = signal<Battle>(newBattle(undefined, this.hero() ?? undefined));
  readonly heroSkills = HERO_SKILLS;
  readonly chosenSkills = computed(() => this.hero()?.skills.map(id => HERO_SKILLS.find(skill => skill.id === id)!) ?? []);
  readonly heroDialog = signal<'builder' | 'card' | null>(null);
  readonly picks = signal<readonly Skill[]>([]);
  readonly sacrifices = signal<number[]>([]);
  readonly heroStatus = computed(() => {
    const { player, playerSignature } = this.battle();
    if (playerSignature?.used) return player.units.some(unit => unit?.card === playerSignature.card) ? 'Active' : 'Spent';
    const count = player.units.filter(Boolean).length;
    return count >= 2 ? 'Ready' : `${count}/2 creatures`;
  });
  readonly selected = signal<number | null>(null);
  readonly busy = signal(false);
  readonly striking = signal<{ side: Side; lane: number } | null>(null);
  readonly combatCue = signal<CombatCue | null>(null);
  firstTutorial = !hasSeenTutorial();
  readonly rulesOpen = signal(this.firstTutorial);
  readonly audioOpen = signal(false);
  readonly chapters = CHAPTERS;
  readonly cleared = signal(clearedChapters());
  readonly level = signal(0);
  readonly chapter = computed(() => this.level() ? CHAPTERS[this.level() - 1] : null);
  readonly preview = signal(0);
  readonly previewChapter = computed(() => this.preview() ? CHAPTERS[this.preview() - 1] : null);
  readonly view3d = signal(true);
  readonly rendererUnavailable = signal(false);
  readonly selectedCard = computed(() => {
    const index = this.selected();
    return index === null ? null : this.battle().player.hand[index] ?? null;
  });
  readonly energyLimit = computed(() => maxEnergy(this.battle().round));
  readonly events = computed(() => [...this.battle().events].reverse());
  readonly signatureStatus = computed(() => {
    const { signature, rival } = this.battle();
    if (signature?.used) return rival.units.some(unit => unit?.card === signature.card) ? 'Active' : 'Spent';
    const count = rival.units.filter(Boolean).length;
    return count >= 2 ? 'Ready' : `${count}/2 creatures`;
  });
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
    return typeof card.art === 'number' ? `url('assets/card-${card.art}.jpg')` : `url("${portraitUrl(card.art)}")`;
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

  openStory(level = this.level() || Math.min(this.cleared() + 1, CHAPTERS.length)): void {
    this.preview.set(level);
  }

  openHero(build = !this.hero()): void {
    this.picks.set(this.hero()?.skills ?? []);
    this.sacrifices.set([]);
    this.heroDialog.set(build ? 'builder' : 'card');
  }

  toggleSkill(skill: Skill): void {
    const picks = this.picks();
    if (picks.includes(skill)) this.picks.set(picks.filter(id => id !== skill));
    else if (picks.length < 3) this.picks.set([...picks, skill]);
  }

  generateHero(): void {
    const hero = createHero(this.picks());
    if (!hero || this.busy() || this.battle().playerSignature?.used) return;
    this.hero.set(hero);
    saveHero(hero);
    this.battle.update(battle => ({ ...battle, playerSignature: { card: hero, used: false } }));
    this.heroDialog.set('card');
  }

  selectSacrifice(lane: number): void {
    const selected = this.sacrifices();
    if (selected.includes(lane)) this.sacrifices.set(selected.filter(index => index !== lane));
    else if (selected.length < 2) this.sacrifices.set([...selected, lane]);
  }

  summonHero(): void {
    const [first, second] = this.sacrifices();
    if (this.busy() || !summonPlayerSignature(this.battle(), first, second)) return;
    this.heroDialog.set(null);
    this.selected.set(null);
    this.refresh();
    this.audio.play('summon');
  }

  startNewMatch(level = this.level()): void {
    this.heroDialog.set(null);
    this.level.set(level);
    this.preview.set(0);
    this.matchId++;
    this.selected.set(null);
    this.busy.set(false);
    this.striking.set(null);
    this.combatCue.set(null);
    this.rulesOpen.set(false);
    this.audioOpen.set(false);
    this.battle.set(newBattle(this.chapter()?.signature, this.hero() ?? undefined));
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

    const preference = this.chapter()?.preference;
    let move = chooseAiMove(this.battle(), preference);
    while (move && !this.battle().winner) {
      this.playCardWithSound(this.battle(), 'rival', move.handIndex, move.lane);
      this.refresh();
      if (!await this.pause(650, matchId)) return;
      move = chooseAiMove(this.battle(), preference);
    }
    if (summonSignature(this.battle())) {
      this.audio.play('summon');
      this.refresh();
      if (!await this.pause(850, matchId)) return;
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
    if (winner === 'player' && this.level() === this.cleared() + 1) {
      this.cleared.set(this.level());
      saveProgress(this.level());
    }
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
    else if (this.heroDialog()) this.heroDialog.set(null);
    else if (this.preview()) this.preview.set(0);
    else this.selected.set(null);
  }

  @HostListener('document:pointerdown')
  @HostListener('document:click')
  @HostListener('document:keydown')
  unlockAudio(): void {
    this.audio.unlock();
  }
}
