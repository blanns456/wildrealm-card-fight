import { AfterViewInit, Component, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, Output, ViewChild, signal } from '@angular/core';
import { Battle, LANES, Side, attackPower } from './game';
import { BattleScene, BoardProjection, LaneTarget } from './battle-scene';
import { CombatCue, ELEMENTAL_EFFECTS } from './battle-effects';

@Component({
  selector: 'app-battlefield-3d',
  standalone: true,
  templateUrl: './battlefield-3d.component.html',
  styleUrl: './battlefield-3d.component.css'
})
export class Battlefield3DComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) battle!: Battle;
  @Input({ required: true }) targets!: LaneTarget[];
  @Input() strike: LaneTarget | null = null;
  @Input() cue: CombatCue | null = null;
  @Output() targetClick = new EventEmitter<LaneTarget>();
  @Output() unavailable = new EventEmitter<void>();
  @ViewChild('viewport', { static: true }) viewport!: ElementRef<HTMLElement>;

  readonly lanes = LANES;
  readonly elements = ELEMENTAL_EFFECTS;
  readonly projection = signal<BoardProjection>({ targets: [], terrains: [], elements: [] });
  readonly power = attackPower;
  private scene: BattleScene | null = null;
  private destroyed = false;

  constructor(private readonly zone: NgZone) {}

  ngAfterViewInit(): void {
    this.zone.runOutsideAngular(() => {
      try {
        this.scene = new BattleScene(this.viewport.nativeElement, projection => {
          queueMicrotask(() => {
            if (!this.destroyed) this.zone.run(() => this.projection.set(projection));
          });
        }, () => this.fallback());
        this.scene.sync(this.battle, this.targets, this.strike, this.cue);
      } catch {
        this.fallback();
      }
    });
  }

  ngOnChanges(): void {
    this.scene?.sync(this.battle, this.targets, this.strike, this.cue);
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.scene?.destroy();
  }

  isValid(side: Side, lane: number): boolean {
    return this.targets.some(target => target.side === side && target.lane === lane);
  }

  label(side: Side, lane: number): string {
    const unit = this.battle[side].units[lane];
    return `${side === 'player' ? 'Your' : 'Rival'} ${LANES[lane].name}: ${unit ? `${unit.card.name}, ${attackPower(unit, lane)} attack, ${unit.health} health` : 'empty creature slot'}`;
  }

  hover(target: LaneTarget | null): void { this.scene?.setHover(target); }

  private fallback(): void {
    queueMicrotask(() => {
      if (!this.destroyed) this.zone.run(() => this.unavailable.emit());
    });
  }
}
