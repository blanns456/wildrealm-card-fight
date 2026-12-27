import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCreatureModel, CreatureModel, Sculptor } from './creature-models';
import { Battle, Realm, Side, Unit, LANES } from './game';
import { attackStyle, BattleEffects, CombatCue, ELEMENTAL_EFFECTS } from './battle-effects';
import { SurfaceLibrary } from './visual-materials';
import { coloredStone, curvedTube, leaf } from './model-sculpting';
import { portraitUrl } from './hero-portrait';

export interface LaneTarget { side: Side; lane: number; }
export interface TargetPosition extends LaneTarget { x: number; top: number; width: number; height: number; }
export interface TerrainPosition { x: number; y: number; }
export interface BoardProjection { targets: TargetPosition[]; terrains: TerrainPosition[]; elements: TerrainPosition[]; }

const LANE_SPACING = 3.08;
const SLOT_DEPTH = 2.55;
const SURFACE = 0.2;
const CAMERA_Y = 12.3;
const CAMERA_Z = 14.8;
const SIDES: Side[] = ['rival', 'player'];
const COLORS: Record<Realm, { surface: string; edge: string; accent: string; stone: string }> = {
  grove: { surface: '#3c5735', edge: '#283a27', accent: '#a8bf72', stone: '#536b43' },
  ember: { surface: '#6a3b30', edge: '#3c2b2a', accent: '#f59c43', stone: '#52342d' },
  tide: { surface: '#35586f', edge: '#2a3d53', accent: '#9adbee', stone: '#497088' },
  wild: { surface: '#796444', edge: '#4a4034', accent: '#d1bc85', stone: '#766b55' }
};

interface CreatureVisual {
  root: THREE.Group;
  model: CreatureModel;
  card: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  unit: Unit;
  health: number;
  born: number;
  hit: number;
}

interface BoardSlot extends LaneTarget {
  x: number;
  z: number;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  visual: CreatureVisual | null;
  valid: boolean;
}

interface Departing { visual: CreatureVisual; born: number; }
interface ElementTile {
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  crystal: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshStandardMaterial>;
}

function laneX(lane: number): number { return (lane - 1.5) * LANE_SPACING; }

function disposeObject(object: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  object.traverse(node => {
    if (node instanceof THREE.Mesh) {
      geometries.add(node.geometry);
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
    }
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  object.removeFromParent();
}

export class BattleScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-7, 7, 4, -4, 0.1, 60);
  private readonly slots: BoardSlot[] = [];
  private readonly elementTiles: ElementTile[] = [];
  private readonly textures = new Map<number | string, THREE.Texture>();
  private readonly departing: Departing[] = [];
  private readonly surfaces = new SurfaceLibrary();
  private readonly effects: BattleEffects;
  private readonly environment: THREE.WebGLRenderTarget;
  private readonly resizeObserver: ResizeObserver;
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private frame = 0;
  private attack: (LaneTarget & { started: number }) | null = null;
  private lastEvents: Battle['events'] | null = null;
  private lastCue: CombatCue | null = null;
  private hover: LaneTarget | null = null;
  private destroyed = false;

  constructor(private readonly viewport: HTMLElement, private readonly onProjection: (projection: BoardProjection) => void, private readonly onError: () => void) {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.domElement.className = 'battle-canvas';
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLost);
    this.viewport.prepend(this.renderer.domElement);

    this.camera.position.set(0, CAMERA_Y, CAMERA_Z);
    this.camera.lookAt(0, 0.25, 0);
    this.scene.fog = new THREE.Fog('#101d21', 21, 45);
    const studio = new RoomEnvironment();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.environment = pmrem.fromScene(studio, 0.12);
    this.scene.environment = this.environment.texture;
    this.scene.environmentIntensity = 0.52;
    studio.dispose();
    pmrem.dispose();
    this.effects = new BattleEffects(this.scene, this.reducedMotion);
    this.addLighting();
    this.addBattlefield();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.viewport);
    this.resize();
    this.frame = requestAnimationFrame(this.render);
  }

  sync(battle: Battle, targets: LaneTarget[], strike: LaneTarget | null, cue: CombatCue | null): void {
    const now = performance.now();
    if (this.lastEvents && this.lastEvents !== battle.events) this.reset();
    for (const slot of this.slots) {
      const unit = battle[slot.side].units[slot.lane];
      slot.valid = targets.some(target => target.side === slot.side && target.lane === slot.lane);
      const old = slot.visual;
      if (old && old.unit !== unit) {
        this.effects.defeat(this.position(slot), COLORS[old.unit.card.realm].accent, now);
        this.departing.push({ visual: old, born: now });
        slot.visual = null;
      }
      if (unit && !slot.visual) this.summon(slot, unit, now);
      if (unit && slot.visual && unit.health !== slot.visual.health) {
        if (unit.health < slot.visual.health) slot.visual.hit = now;
        slot.visual.health = unit.health;
      }
    }
    if (strike && (strike.lane !== this.attack?.lane || strike.side !== this.attack?.side)) {
      this.attack = { ...strike, started: now };
      const slot = this.slots.find(candidate => candidate.side === strike.side && candidate.lane === strike.lane);
      if (slot?.visual) {
        this.effects.elementalSurge(new THREE.Vector3(slot.x, 0.27, 0), LANES[strike.lane].realm, strike.side, now);
        const id = slot.visual.unit.card.id;
        const direction = strike.side === 'player' ? -1 : 1;
        const heights: Record<string, number> = { 'custom-hero': 1.56, viper: 1.65, salamander: 0.76, phoenix: 1.76, spore: 2.05, wolf: 1.53, witch: 1.36, elemental: 1.2 };
        const height = heights[id] ?? 1.1;
        const x = slot.x + (id === 'spore' ? direction * 0.67 : 0);
        const reach = id === 'custom-hero' ? 1.05 * slot.visual.model.displayScale : 0.42;
        this.effects.travel(new THREE.Vector3(x, SURFACE + height * slot.visual.model.displayScale, slot.z + direction * reach), new THREE.Vector3(slot.x, SURFACE + 0.95, -slot.z), id, now);
      }
    } else if (!strike) {
      this.attack = null;
    }
    if (cue && cue !== this.lastCue) {
      if (now - cue.time < 500) {
        const target = this.slots.find(slot => slot.side === cue.side && slot.lane === cue.lane);
        if (target) this.effects.resolve(cue, this.position(target), now);
        if (cue.cardId === 'viper') {
          for (const slot of this.slots) {
            if (slot.side === cue.side && slot !== target && slot.visual) {
              this.effects.summon(this.position(slot), '#8dfb39', now);
            }
          }
        }
      }
      this.lastCue = cue;
    }
    this.lastEvents = battle.events;
  }

  setHover(target: LaneTarget | null): void { this.hover = target; }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLost);
    this.effects.dispose();
    disposeObject(this.scene);
    this.textures.forEach(texture => texture.dispose());
    this.surfaces.dispose();
    this.environment.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private readonly contextLost = (event: Event): void => {
    event.preventDefault();
    this.onError();
  };

  private addLighting(): void {
    const sky = new THREE.HemisphereLight('#b7d6ed', '#354436', 0.72);
    const sun = new THREE.DirectionalLight('#ffe2b1', 2.3);
    sun.position.set(-7, 12, 7);
    sun.castShadow = true;
    const shadowSize = window.innerWidth < 700 ? 1024 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 0.5, far: 34 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.025;
    const fill = new THREE.DirectionalLight('#97caff', 1.0);
    fill.position.set(5, 5, -6);
    const rim = new THREE.DirectionalLight('#e1b37f', 0.55);
    rim.position.set(4, 3, 8);
    this.scene.add(sky, sun, fill, rim);
  }

  private addBattlefield(): void {
    const base = new Sculptor(this.surfaces);
    base.box('#263b38', [0, -0.72, 0], [12.85, 0.3, 8.85]);
    base.box('#43534a', [0, -0.52, 0], [12.7, 0.15, 8.68]);
    base.box('#26312f', [0, -0.82, 0], [13.0, 0.13, 8.94]);
    this.scene.add(base.group);
    for (const [lane, terrain] of LANES.entries()) {
      const palette = COLORS[terrain.realm];
      const x = laneX(lane);
      const island = new Sculptor(this.surfaces);
      island.box(palette.edge, [0, -0.3, 0], [2.91, 0.54, 8.45]);
      island.box(palette.surface, [0, 0.005, 0], [2.91, 0.14, 8.45]);
      for (const sign of [-1, 1]) {
        island.box(palette.stone, [sign * 1.4, 0.05, 0], [0.08, 0.1, 8.36]);
        island.box(palette.stone, [0, 0.06, sign * 4.15], [2.79, 0.1, 0.09]);
      }
      this.decorate(island, terrain.realm);
      island.group.position.x = x;
      this.scene.add(island.group);
      this.addElementTile(x, terrain.realm);
      for (const side of SIDES) {
        const z = side === 'player' ? SLOT_DEPTH : -SLOT_DEPTH;
        const pad = new Sculptor(this.surfaces);
        pad.mesh(new THREE.CylinderGeometry(0.92, 1.0, 0.15, 12), palette.edge, [x, 0.125, z]);
        pad.mesh(new THREE.CylinderGeometry(0.83, 0.88, 0.035, 12), palette.stone, [x, SURFACE, z]);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.78, 0.87, 40), new THREE.MeshBasicMaterial({ color: side === 'player' ? '#c0dc94' : '#e5a196', transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(x, SURFACE + 0.026, z);
        this.scene.add(pad.group, ring);
        this.slots.push({ side, lane, x, z, ring, visual: null, valid: false });
      }
    }
  }

  private addElementTile(x: number, realm: Realm): void {
    const palette = COLORS[realm];
    const { color, core } = ELEMENTAL_EFFECTS[realm];
    const tile = new Sculptor(this.surfaces);
    tile.box(palette.edge, [x, 0.12, 0], [2.55, 0.17, 1.43]);
    tile.box(palette.stone, [x, 0.22, 0], [2.39, 0.045, 1.32]);
    tile.box(color, [x, 0.25, -0.61], [2.15, 0.025, 0.035], 'crystal');
    tile.box(color, [x, 0.25, 0.61], [2.15, 0.025, 0.035], 'crystal');
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.55, 12), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.27, 0);
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshStandardMaterial({ color: core, emissive: color, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.2, flatShading: true }));
    crystal.scale.set(0.2, 0.28, 0.2);
    crystal.position.set(x, 0.51, 0);
    crystal.rotation.y = Math.PI / 4;
    this.scene.add(tile.group, ring, crystal);
    this.elementTiles.push({ ring, crystal });
  }

  private decorate(s: Sculptor, realm: Realm): void {
    const palette = COLORS[realm];
    for (const sign of [-1, 1]) {
      const x = sign * 1.03;
      const z = sign * 0.71;
      for (const edgeZ of [-3.72, 3.68]) {
        s.rock(palette.stone, [sign * 1.12, 0.17, edgeZ], [0.2, 0.17, 0.28]);
      }
      if (realm === 'grove') {
        curvedTube(s, [[x, 0.08, z], [x - sign * 0.045, 0.42, z + 0.045], [x + sign * 0.025, 0.85, z]], 0.073, '#705031', 'wood');
        curvedTube(s, [[x, 0.40, z], [x - sign * 0.22, 0.67, z + 0.03]], 0.037, '#705031', 'wood');
        for (const [offsetX, height, offsetZ, size] of [[0, 0.95, 0, 0.28], [-0.17, 0.76, 0.06, 0.24], [0.17, 0.78, -0.05, 0.23], [0.0, 0.74, 0.18, 0.23]]) {
          coloredStone(s, height > 0.8 ? '#638246' : '#405f35', [x + offsetX, height, z + offsetZ], [size, size * 0.82, size], height * 7);
        }
        for (let i = 0; i < 5; i++) {
          leaf(s, [x * 0.85, 0.09, z + i * 0.065], [x * 0.79 + Math.sin(i * 2.2) * 0.12, 0.19 + i % 2 * 0.05, z + i * 0.065], 0.049, '#426135', '#86a65b');
        }
        curvedTube(s, [[x * 0.82, 0.1, -z], [x * 0.82, 0.24, -z]], 0.022, '#d5b888', 'wood');
        s.sphere('#b9613d', [x * 0.82, 0.25, -z], [0.095, 0.052, 0.095]);
      } else if (realm === 'ember') {
        coloredStone(s, '#362d2d', [x, 0.27, z], [0.31, 0.32, 0.28], sign * 13);
        coloredStone(s, '#4d3634', [x * 0.82, 0.16, z + 0.2], [0.20, 0.15, 0.19], sign * 9);
        curvedTube(s, [[x - sign * 0.1, 0.45, z + 0.15], [x + sign * 0.08, 0.32, z + 0.2], [x, 0.16, z + 0.29]], 0.023, '#ef8c30', 'crystal', true);
        curvedTube(s, [[sign * 0.95, 0.083, z * 0.52], [sign * 0.58, 0.083, z * 0.7], [sign * 0.32, 0.083, z * 0.43], [sign * 0.07, 0.083, z * 0.64]], 0.018, '#dc642c', 'crystal', true);
      } else if (realm === 'tide') {
        s.mesh(new THREE.OctahedronGeometry(1), '#8bd0dd', [x, 0.40, z], [0.18, 0.42, 0.17], true, 'crystal', true).rotation.z = sign * 0.2;
        s.rock('#a7e4df', [x * 0.77, 0.23, z + 0.18], [0.12, 0.28, 0.13]);
        for (let i = 0; i < 3; i++) s.sphere('#6ca6b6', [sign * 0.5, 0.09, z + i * 0.15], [0.26, 0.025, 0.075]);
      } else {
        s.mesh(new THREE.CylinderGeometry(0.12, 0.24, 0.65, 5), '#aaa48b', [x, 0.39, z]);
        s.rock('#c7a86f', [x, 0.76, z], [0.17, 0.17, 0.17], true);
        s.rock('#999479', [x * 0.78, 0.15, -z], [0.23, 0.15, 0.19]);
      }
    }
  }

  private summon(slot: BoardSlot, unit: Unit, now: number): void {
    const root = new THREE.Group();
    root.position.set(slot.x, SURFACE + 0.05, slot.z);
    const art = unit.card.art;
    const source = typeof art === 'number' ? `assets/card-${art}.jpg` : portraitUrl(art);
    let texture = this.textures.get(source);
    if (!texture) {
      texture = new THREE.TextureLoader().load(source);
      texture.colorSpace = THREE.SRGBColorSpace;
      this.textures.set(source, texture);
    }
    const model = createCreatureModel(typeof art === 'number' ? unit.card.id : art, this.surfaces);
    model.scale.setScalar(this.reducedMotion ? model.displayScale : 0.01);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.18), new THREE.MeshBasicMaterial({ map: texture, color: '#fff1d0', transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    card.position.set(0, 0.58, 0.76);
    card.rotation.x = -0.48;
    root.add(model, card);
    this.scene.add(root);
    slot.visual = { root, model, card, unit, health: unit.health, born: now, hit: 0 };
    this.effects.summon(this.position(slot), COLORS[unit.card.realm].accent, now);
  }

  private position(slot: BoardSlot): THREE.Vector3 { return new THREE.Vector3(slot.x, SURFACE + 0.05, slot.z); }

  private reset(): void {
    for (const slot of this.slots) {
      if (slot.visual) disposeObject(slot.visual.root);
      slot.visual = null;
    }
    for (const item of this.departing.splice(0)) disposeObject(item.visual.root);
    this.effects.clear();
    this.lastCue = null;
    this.attack = null;
  }

  private resize(): void {
    if (this.destroyed) return;
    const { width, height } = this.viewport.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const aspect = width / height;
    const viewHeight = Math.max(7.5, 13.5 / aspect);
    this.camera.top = viewHeight / 2;
    this.camera.bottom = -viewHeight / 2;
    this.camera.left = -viewHeight * aspect / 2;
    this.camera.right = viewHeight * aspect / 2;
    this.camera.position.set(0, CAMERA_Y, CAMERA_Z);
    this.camera.lookAt(0, 0.25, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.renderer.setSize(width, height, false);
    const targets = this.slots.map(slot => {
      const center = this.project(slot.x, 0.2, slot.z);
      const top = this.project(slot.x, 2.48, slot.z - 0.32).y;
      const bottom = this.project(slot.x, 0.15, slot.z + 0.9).y;
      const left = this.project(slot.x - 1.33, 0.2, slot.z).x;
      const right = this.project(slot.x + 1.33, 0.2, slot.z).x;
      return { side: slot.side, lane: slot.lane, x: center.x, top, width: right - left, height: bottom - top + 2.0 };
    });
    const terrains = LANES.map((_, i) => ({ x: this.project(laneX(i), 0.25, 0).x, y: 93 }));
    const elements = LANES.map((_, i) => this.project(laneX(i), 0.27, -0.61));
    this.onProjection({ targets, terrains, elements });
  }

  private project(x: number, y: number, z: number): TerrainPosition {
    const point = new THREE.Vector3(x, y, z).project(this.camera);
    return { x: (point.x + 1) * 50, y: (1 - point.y) * 50 };
  }

  private readonly render = (now: number): void => {
    if (this.destroyed) return;
    for (const [lane, tile] of this.elementTiles.entries()) {
      const active = this.attack?.lane === lane;
      const glow = active ? (this.reducedMotion ? 1 : 0.65 + Math.sin(Math.min(1, (now - this.attack!.started) / 840) * Math.PI) * 0.35) : 0;
      tile.ring.material.opacity = 0.5 + glow * 0.5;
      tile.crystal.material.emissiveIntensity = 0.35 + glow * 2.4;
      tile.crystal.position.y = 0.51 + (this.reducedMotion ? 0 : glow * 0.18);
    }
    for (const slot of this.slots) {
      const highlighted = slot.valid || (this.hover?.lane === slot.lane && this.hover.side === slot.side);
      slot.ring.material.color.set(highlighted ? '#ffdc7d' : slot.side === 'player' ? '#c0dc94' : '#e5a196');
      slot.ring.material.opacity = highlighted ? 0.85 + Math.sin(now / 180) * 0.15 : 0.64;
      const visual = slot.visual;
      if (!visual) continue;
      const born = Math.min(1, (now - visual.born) / 570);
      const floating = visual.unit.card.id === 'phoenix' || visual.unit.card.id === 'elemental';
      const idle = this.reducedMotion ? 0 : Math.sin(now / 450 + slot.lane * 1.7) * (floating ? 0.055 : 0.018) + (floating ? 0.08 : 0);
      const growth = visual.model.displayScale * (this.reducedMotion ? 1 : Math.max(0.01, 1 - (1 - born) ** 3 + Math.sin(born * Math.PI) * 0.09));
      const breathing = this.reducedMotion ? 0 : Math.sin(now / 600 + slot.lane) * 0.013;
      visual.model.scale.set(growth * (1 - breathing * 0.5), growth * (1 + breathing), growth * (1 - breathing * 0.5));
      visual.model.position.y = idle;
      visual.card.visible = born < 1 && !this.reducedMotion;
      visual.card.material.opacity = Math.max(0, 1 - born * 1.25);
      visual.card.position.y = 0.48 + born * 0.8;
      visual.card.rotation.y = born * 0.7;
      visual.root.position.set(slot.x, SURFACE + 0.05, slot.z);
      const quadruped = ['fox', 'wolf', 'salamander', 'custom-hero'].includes(visual.unit.card.id);
      const idleYaw = (slot.side === 'player' ? 1 : -1) * (quadruped ? 0.73 : 0.23);
      visual.model.rotation.set(0, idleYaw, 0);
      const hit = (now - visual.hit) / 360;
      if (visual.hit && hit < 1 && !this.reducedMotion) visual.model.rotation.z = Math.sin(hit * Math.PI * 4) * (1 - hit) * 0.18;
      let lunge = 0;
      if (this.attack?.side === slot.side && this.attack.lane === slot.lane && !this.reducedMotion) {
        const elapsed = now - this.attack.started;
        const style = attackStyle(visual.unit.card.id);
        lunge = elapsed < 90 ? 0 : elapsed < 340 ? Math.sin(Math.min(1, (elapsed - 90) / 250) * Math.PI / 2) : Math.max(0, 1 - (elapsed - 340) / 500) ** 1.5;
        const direction = slot.side === 'player' ? -1 : 1;
        const windup = elapsed < 90 ? Math.sin(elapsed / 90 * Math.PI) * 0.2 : 0;
        const facing = elapsed < 340 ? Math.min(1, elapsed / 120) : Math.max(0, 1 - (elapsed - 340) / 500);
        visual.root.position.z += direction * (lunge * (style.ranged ? 0.34 : SLOT_DEPTH + 1) - windup);
        visual.model.position.y += lunge * (style.kind === 'slam' ? 0.5 : style.ranged ? 0.18 : 0.33);
        const attackYaw = slot.side === 'player' ? Math.PI : 0;
        visual.model.rotation.y = THREE.MathUtils.lerp(idleYaw, attackYaw, facing);
        visual.model.rotation.x = direction * (lunge * 0.23 - windup);
      }
      if (!this.reducedMotion) visual.model.pose(now, lunge);
    }
    for (let index = this.departing.length - 1; index >= 0; index--) {
      const item = this.departing[index];
      const progress = (now - item.born) / 630;
      if (progress >= 1 || this.reducedMotion) {
        disposeObject(item.visual.root);
        this.departing.splice(index, 1);
      } else {
        item.visual.card.visible = false;
        item.visual.model.scale.setScalar(item.visual.model.displayScale * (1 - progress * 0.67));
        item.visual.model.rotation.z += 0.025;
        item.visual.model.position.y = -progress * 0.38;
        item.visual.model.traverse(node => {
          if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
            if (progress > 0.3) {
              node.material.transparent = true;
              node.material.depthWrite = false;
              node.material.opacity = (1 - progress) / 0.7;
            }
          }
        });
      }
    }
    this.effects.update(now);
    const shake = this.effects.shake(now);
    this.camera.position.set(Math.sin(now * 0.07) * shake * 0.11, CAMERA_Y + Math.cos(now * 0.051) * shake * 0.065, CAMERA_Z);
    this.camera.lookAt(0, 0.25, 0);
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.render);
  };
}
