import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild, computed, signal } from '@angular/core';
import { Battle, CARDS, Card, LANES, Side, Unit, attackPower, canPlay, newBattle, playCard, resolveLane } from './game';
import { ELEMENTAL_EFFECTS } from './battle-effects';

const LESSONS = [
  { title: 'Welcome to Wildrealm', description: 'Reduce your rival’s health to zero to win. Both guardians begin with 30 health. Choose Story to play through ten levels.' },
  { title: 'Summon your first creature', description: 'Select Mossguard, then choose a glowing empty slot on your side. Matching terrain and the Wilds give your creature +1 attack.' },
  { title: 'Cast your spells', description: 'Try Stormstrike on the enemy and Sun Elixir on your injured ally. Spells cost energy just like creatures.' },
  { title: 'End your turn to attack', description: 'Your creatures attack automatically and the center tiles release elemental effects. An enemy in the same lane takes the hit. An empty enemy slot means direct damage to your rival.' },
  { title: 'You’re ready for battle', description: 'Use your energy wisely, protect your health, and keep pressure on the enemy across all four lands.' }
];

function card(id: string): Card {
  return CARDS.find(candidate => candidate.id === id)!;
}

function unit(id: string, health?: number): Unit {
  const creature = card(id);
  return { card: creature, health: health ?? creature.health! };
}

function practiceBattle(step: number): Battle {
  const battle = newBattle();
  battle.events = [];
  battle.player.hand = [];
  if (step === 1) {
    battle.player.hand = [card('beetle')];
  } else if (step === 2) {
    battle.player.hand = [card('bolt'), card('remedy')];
    battle.player.units[0] = unit('beetle', 1);
    battle.rival.units[1] = unit('salamander');
  } else if (step === 3) {
    battle.player.units[0] = unit('beetle');
    battle.player.units[2] = unit('elemental');
    battle.rival.units[2] = unit('wolf');
  }
  return battle;
}

@Component({
  selector: 'app-tutorial',
  standalone: true,
  templateUrl: './tutorial.component.html',
  styleUrl: './tutorial.component.css'
})
export class TutorialComponent implements AfterViewInit {
  @Input() firstVisit = false;
  @Output() dismissed = new EventEmitter<void>();
  @ViewChild('dialog', { static: true }) dialog!: ElementRef<HTMLDialogElement>;
  @ViewChild('heading', { static: true }) heading!: ElementRef<HTMLHeadingElement>;

  readonly lanes = LANES;
  readonly elements = ELEMENTAL_EFFECTS;
  readonly lessons = LESSONS;
  readonly step = signal(0);
  readonly lesson = computed(() => this.lessons[this.step()]);
  readonly practice = signal(practiceBattle(0));
  readonly selected = signal<number | null>(null);
  readonly feedback = signal('');
  readonly attacked = signal(false);
  readonly power = attackPower;
  readonly complete = computed(() => {
    const step = this.step();
    if (step === 1 || step === 2) return this.practice().player.hand.length === 0;
    if (step === 3) return this.attacked();
    return true;
  });

  ngAfterViewInit(): void {
    this.dialog.nativeElement.showModal();
  }

  move(step: number): void {
    if (step < 0 || step >= this.lessons.length) return;
    this.practice.set(practiceBattle(step));
    this.selected.set(null);
    this.feedback.set('');
    this.attacked.set(false);
    this.step.set(step);
    this.heading.nativeElement.focus();
  }

  select(index: number): void {
    this.selected.set(index === this.selected() ? null : index);
    this.feedback.set('');
  }

  validTarget(side: Side, lane: number): boolean {
    const index = this.selected();
    if (index === null) return false;
    const selectedCard = this.practice().player.hand[index];
    return !!selectedCard && side === (selectedCard.effect === 'damage' ? 'rival' : 'player')
      && canPlay(this.practice(), 'player', index, lane);
  }

  target(side: Side, lane: number): void {
    if (!this.validTarget(side, lane)) return;
    const battle = this.practice();
    const index = this.selected()!;
    const played = battle.player.hand[index];
    if (!playCard(battle, 'player', index, lane)) return;
    this.selected.set(null);
    this.practice.set({ ...battle });
    if (played.effect === 'damage') {
      this.feedback.set('Stormstrike defeated Cinderling with 4 damage.');
    } else if (played.effect === 'heal') {
      this.feedback.set('Sun Elixir restored Mossguard to full health.');
    } else {
      const attack = attackPower(battle.player.units[lane]!, lane);
      this.feedback.set(`Mossguard is summoned with ${attack} attack and 4 health. You spent 2 energy.${attack > played.attack! ? ' Terrain granted +1 attack!' : ' Mosswood or the Wilds would grant +1 attack.'}`);
    }
  }

  attack(): void {
    if (this.step() !== 3 || this.attacked()) return;
    const battle = this.practice();
    for (let lane = 0; lane < LANES.length; lane++) resolveLane(battle, 'player', lane);
    this.practice.set({ ...battle });
    this.attacked.set(true);
    this.feedback.set('Mossguard dealt 3 direct damage and Tidecaller defeated Frostfang. In a real duel, the rival now takes its turn.');
  }

  label(side: Side, lane: number): string {
    const creature = this.practice()[side].units[lane];
    return `${side === 'player' ? 'Your' : 'Rival'} ${LANES[lane].name}, ${creature ? `${creature.card.name}, ${attackPower(creature, lane)} attack, ${creature.health} health` : 'empty slot'}`;
  }

  dismiss(event?: Event): void {
    event?.preventDefault();
    this.dialog.nativeElement.close();
    this.dismissed.emit();
  }
}
