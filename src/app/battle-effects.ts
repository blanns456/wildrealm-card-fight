import * as THREE from 'three';
import type { Realm, Side } from './game';

export interface CombatCue {
  action: 'attack' | 'spell';
  cardId: string;
  side: Side;
  lane: number;
  amount: number;
  time: number;
}

type AttackKind = 'slash' | 'claw' | 'slam' | 'fire' | 'ice' | 'water' | 'arcane' | 'nature';
interface AttackStyle { kind: AttackKind; color: string; core: string; ranged: boolean; weight: number; }
const ATTACKS: Record<string, AttackStyle> = {
  'custom-hero': { kind: 'arcane', color: '#c6a3ff', core: '#fff4d4', ranged: true, weight: 1.2 },
  viper: { kind: 'nature', color: '#8dfb39', core: '#e4ff89', ranged: true, weight: 1.2 },
  beetle: { kind: 'slash', color: '#d6e49c', core: '#fff5d6', ranged: false, weight: 0.8 },
  fox: { kind: 'claw', color: '#ffc77c', core: '#fff5d6', ranged: false, weight: 0.65 },
  ent: { kind: 'slam', color: '#a9ce70', core: '#e7f5b3', ranged: false, weight: 1.2 },
  golem: { kind: 'slam', color: '#ff773b', core: '#ffe4a1', ranged: false, weight: 1.5 },
  salamander: { kind: 'fire', color: '#ff6c28', core: '#fff1b0', ranged: true, weight: 1.05 },
  phoenix: { kind: 'fire', color: '#ff8b35', core: '#fffacb', ranged: true, weight: 1.45 },
  wolf: { kind: 'ice', color: '#8edcff', core: '#e9fcff', ranged: true, weight: 1.0 },
  elemental: { kind: 'water', color: '#50cbd7', core: '#d5fff0', ranged: true, weight: 1.1 },
  witch: { kind: 'arcane', color: '#b28cff', core: '#f3eaff', ranged: true, weight: 1.05 },
  spore: { kind: 'nature', color: '#a6ea69', core: '#efffb7', ranged: true, weight: 0.75 }
};

export function attackStyle(cardId: string): AttackStyle { return ATTACKS[cardId] ?? ATTACKS.beetle; }

export const ELEMENTAL_EFFECTS: Record<Realm, { name: string; icon: string; color: string; core: string }> = {
  grove: { name: 'Bloom', icon: '❋', color: '#a6ea69', core: '#efffb7' },
  ember: { name: 'Flare', icon: '✹', color: '#ff8b35', core: '#fff1b0' },
  tide: { name: 'Surge', icon: '≈', color: '#50cbd7', core: '#d5fff0' },
  wild: { name: 'Pulse', icon: '✧', color: '#c5a0ff', core: '#f3eaff' }
};

interface TimedEffect { group: THREE.Group; start: number; duration: number; animate: (progress: number, now: number) => void; cleanup?: () => void; }

// A reusable soft-edged light/smoke texture. Rendering it as particles and
// billboards adds glow around the actual geometry without a full-screen blur pass.
function makeGlowTexture(): THREE.DataTexture {
  const size = 64;
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1);
      const i = (y * size + x) * 4;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255;
      pixels[i + 3] = Math.round(Math.max(0, 1 - r) ** 2.5 * 255);
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function disposeEffect(group: THREE.Group): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  group.traverse(node => {
    if (node instanceof THREE.Mesh || node instanceof THREE.Points) geometries.add(node.geometry);
    if (node instanceof THREE.Mesh || node instanceof THREE.Points || node instanceof THREE.Sprite) {
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) materials.add(material);
    }
  });
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  group.removeFromParent();
}

export class BattleEffects {
  private readonly effects: TimedEffect[] = [];
  private readonly glow = makeGlowTexture();
  private readonly light = new THREE.PointLight('#ffffff', 0, 5, 2);
  private flashTime = -1000;
  private flashPower = 0;
  private shakePower = 0;

  constructor(private readonly scene: THREE.Scene, private readonly reducedMotion: boolean) {
    scene.add(this.light);
  }

  summon(position: THREE.Vector3, color: string, now: number): void {
    if (this.reducedMotion) return;
    const group = this.groupAt(position);
    const outer = this.ring(group, color, 0.88, 1, 0.04);
    const inner = this.ring(group, '#f2e8bb', 0.53, 0.57, 0.06);
    const aura = this.glowSprite(group, color, 2.5, 0.85);
    aura.position.y = 0.37;
    const sparks = this.particles(group, color, 38, 8, 1.15, 1.5);
    this.schedule(group, now, 820, p => {
      outer.scale.setScalar(0.55 + p * 1.25);
      outer.material.opacity = (1 - p) * 0.9;
      inner.rotation.z = p * Math.PI * 1.5;
      inner.material.opacity = (1 - p) * 0.8;
      aura.material.opacity = Math.sin(Math.PI * p) * 0.8;
      sparks(p);
    });
    this.flash(position, color, 4.5, 0, now);
  }

  travel(from: THREE.Vector3, to: THREE.Vector3, cardId: string, now: number): void {
    const style = attackStyle(cardId);
    if (!style.ranged || this.reducedMotion) return;
    const group = new THREE.Group();
    const head = new THREE.Group();
    group.add(head);
    const orb = new THREE.Mesh(style.kind === 'ice' ? new THREE.OctahedronGeometry(0.19) : new THREE.SphereGeometry(0.16 * style.weight, 16, 12), new THREE.MeshBasicMaterial({ color: style.core, toneMapped: false }));
    head.add(orb);
    const halo = this.glowSprite(head, style.color, 1.32 * style.weight, 1);
    const core = this.glowSprite(head, style.core, 0.56 * style.weight, 0.95);
    core.position.z = 0.04;
    const trail: THREE.Sprite[] = [];
    for (let i = 0; i < 12; i++) trail.push(this.glowSprite(group, i % 3 === 0 ? style.core : style.color, 1, 0.8));
    const point = (p: number, target: THREE.Vector3) => {
      target.lerpVectors(from, to, p);
      target.y += Math.sin(p * Math.PI) * (style.kind === 'fire' ? 0.36 : 0.2);
    };
    this.schedule(group, now, 340, (p, time) => {
      point(p, head.position);
      orb.rotation.set(time * 0.012, time * 0.009, p * Math.PI);
      halo.scale.setScalar((1.16 + Math.sin(time / 24) * 0.12) * style.weight);
      trail.forEach((sprite, index) => {
        const past = p - (index + 1) * 0.055;
        sprite.visible = past >= 0;
        if (!sprite.visible) return;
        point(past, sprite.position);
        const spread = (index + 1) * 0.013;
        sprite.position.x += Math.sin(index * 4.1 + time / 60) * spread;
        sprite.position.y += Math.cos(index * 3.7 + time / 67) * spread;
        sprite.scale.setScalar((0.74 - index * 0.047) * style.weight);
        sprite.material.opacity = (1 - index / trail.length) * 0.75;
      });
    });
  }

  elementalSurge(position: THREE.Vector3, realm: Realm, side: Side, now: number): void {
    if (this.reducedMotion) return;
    const { color, core } = ELEMENTAL_EFFECTS[realm];
    const group = this.groupAt(position);
    const outer = this.ring(group, color, 0.57, 0.66, 0.04);
    const inner = this.ring(group, core, 0.4, 0.44, 0.07, realm === 'wild' ? Math.PI * 1.5 : Math.PI * 2);
    const aura = this.glowSprite(group, color, 2.3, 0);
    aura.position.y = 0.48;
    const sparks = this.particles(group, core, 24, 5, 0.9, 1.4);
    const material = new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const geometry = realm === 'ember' ? new THREE.ConeGeometry(0.105, 0.42, 6)
      : realm === 'tide' ? new THREE.SphereGeometry(0.11, 10, 8)
      : realm === 'grove' ? new THREE.SphereGeometry(0.14, 8, 5)
      : new THREE.OctahedronGeometry(0.14);
    const motes = Array.from({ length: 8 }, () => {
      const mote = new THREE.Mesh(geometry, material);
      group.add(mote);
      return mote;
    });
    const direction = side === 'player' ? -1 : 1;
    this.schedule(group, now, 730, p => {
      const pulse = Math.sin(p * Math.PI);
      outer.scale.setScalar(0.8 + p * 1.25);
      outer.material.opacity = pulse * 0.9;
      inner.scale.setScalar(0.8 + p * 0.85);
      inner.rotation.z = p * Math.PI * direction;
      inner.material.opacity = pulse;
      aura.scale.setScalar(1.5 + pulse * 1.5);
      aura.material.opacity = pulse * 0.74;
      material.opacity = pulse;
      sparks(p);
      motes.forEach((mote, i) => {
        const angle = i * Math.PI / 4 + p * direction * Math.PI;
        const radius = 0.24 + p * (realm === 'tide' ? 1.05 : 0.55);
        const rise = realm === 'ember' ? 1.7 : realm === 'tide' ? 0.65 : 1.1;
        mote.position.set(Math.cos(angle) * radius, 0.12 + pulse * rise + (i % 3) * 0.07, Math.sin(angle) * radius + direction * p * 0.65);
        mote.rotation.set(p * 3 + i, angle, p * 2);
        const scale = 0.7 + pulse * 0.65;
        mote.scale.set(scale, realm === 'grove' ? scale * 0.28 : scale, scale);
      });
    });
  }

  resolve(cue: CombatCue, position: THREE.Vector3, now: number): void {
    const healing = cue.cardId === 'remedy';
    if (cue.action === 'spell') {
      if (healing) this.heal(position, now);
      else this.lightning(position, now);
    } else {
      this.impact(position, attackStyle(cue.cardId), now);
    }
    this.damageNumber(position, `${healing ? '+' : '−'}${cue.amount}`, healing ? '#b6ffb0' : '#fff0bd', now);
  }

  defeat(position: THREE.Vector3, color: string, now: number): void {
    if (this.reducedMotion) return;
    const group = this.groupAt(position);
    const sparks = this.particles(group, color, 32, 8, 0.95, 1.1);
    const smoke = Array.from({ length: 5 }, (_, index) => {
      const sprite = this.glowSprite(group, '#293039', 0.6, 0.4, false);
      sprite.position.set(Math.cos(index * 2.4) * 0.24, 0.4, Math.sin(index * 2.4) * 0.24);
      return sprite;
    });
    this.schedule(group, now, 760, p => {
      sparks(p);
      smoke.forEach((sprite, i) => {
        sprite.position.y = 0.35 + p * (0.8 + i * 0.1);
        sprite.scale.setScalar(0.55 + p * 1.4);
        sprite.material.opacity = Math.sin(p * Math.PI) * 0.48;
      });
    });
  }

  private impact(position: THREE.Vector3, style: AttackStyle, now: number): void {
    const group = this.groupAt(position);
    const shock = this.ring(group, style.color, 0.76, 0.93, 0.04);
    const halo = this.glowSprite(group, style.color, 2.7 * style.weight, 0.95);
    halo.position.y = 0.75;
    const center = this.glowSprite(group, style.core, 1.15, 0.95);
    center.position.y = 0.88;
    const sparks = this.particles(group, style.color, this.reducedMotion ? 4 : 34, 7, style.weight * 1.35, 1.3);
    const fine = this.particles(group, style.core, this.reducedMotion ? 3 : 20, 4, 1.65, 1.1);
    const slashes: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];
    if (style.kind === 'slash' || style.kind === 'claw') {
      const count = style.kind === 'claw' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const slash = this.ring(group, style.core, 0.57, 0.72, 0.9, Math.PI * 1.05);
        slash.position.set((i - (count - 1) / 2) * 0.22, 0.97 + i * 0.04, 0.13);
        slash.rotation.set(-0.44, 0.15, -0.5 + i * 0.12);
        slashes.push(slash);
      }
    }
    const shards: THREE.Mesh[] = [];
    if (style.kind === 'ice' || style.kind === 'slam') {
      for (let i = 0; i < 9; i++) {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), new THREE.MeshStandardMaterial({ color: style.kind === 'ice' ? '#a2e4fa' : '#98795e', roughness: style.kind === 'ice' ? 0.3 : 0.86, metalness: 0.1, emissive: style.color, emissiveIntensity: style.kind === 'ice' ? 0.45 : 0.08, flatShading: true }));
        group.add(shard);
        shards.push(shard);
      }
    }
    const duration = this.reducedMotion ? 200 : 630;
    this.schedule(group, now, duration, p => {
      shock.scale.setScalar(0.3 + p * 2.1 * style.weight);
      shock.material.opacity = (1 - p) ** 2 * 0.92;
      halo.scale.setScalar((1.1 + p * 2.0) * style.weight);
      halo.material.opacity = (1 - p) ** 2 * 0.87;
      center.material.opacity = Math.max(0, 1 - p * 5);
      sparks(p); fine(p);
      slashes.forEach((slash, index) => {
        slash.rotation.z = -0.85 + p * 1.43 + index * 0.13;
        slash.scale.setScalar(0.75 + p * 0.75);
        slash.material.opacity = Math.max(0, 1 - p * 2.2);
      });
      shards.forEach((shard, i) => {
        const angle = i * Math.PI * 2 / shards.length;
        const distance = 0.28 + p * 1.24;
        shard.position.set(Math.cos(angle) * distance, 0.18 + Math.sin(p * Math.PI) * (0.55 + i * 0.06), Math.sin(angle) * distance);
        shard.rotation.set(p * 6 + i, p * 9, angle);
        shard.scale.setScalar(Math.max(0.01, 1 - p));
      });
    });
    this.flash(position, style.color, 6.5 * style.weight, style.weight, now);
  }

  private lightning(position: THREE.Vector3, now: number): void {
    const group = this.groupAt(position);
    const color = '#63baff';
    const halo = this.glowSprite(group, color, 3.4, 1);
    halo.position.y = 0.9;
    const shock = this.ring(group, '#b5e8ff', 0.74, 0.85, 0.05);
    const bolts = new THREE.Group();
    group.add(bolts);
    const main: THREE.Vector3[] = [];
    for (let i = 0; i <= 8; i++) {
      const spread = i === 8 ? 0 : 0.28;
      main.push(new THREE.Vector3(Math.sin(i * 2.4) * spread, 4.1 - i * 0.45, Math.cos(i * 1.7) * spread));
    }
    this.boltPath(bolts, main, 0.038, color);
    for (const index of [2, 4, 6]) {
      const root = main[index];
      const sign = index % 3 ? -1 : 1;
      this.boltPath(bolts, [root, root.clone().add(new THREE.Vector3(sign * 0.45, -0.25, 0.1)), root.clone().add(new THREE.Vector3(sign * 0.68, -0.72, -0.2)), root.clone().add(new THREE.Vector3(sign * 0.99, -1.15, 0.12))], 0.018, color);
    }
    const sparks = this.particles(group, '#bde8ff', 40, 6, 1.6, 1.7);
    this.schedule(group, now, this.reducedMotion ? 220 : 640, (p, time) => {
      const opacity = Math.max(0, 1 - p * 2.1);
      bolts.children.forEach(segment => {
        if (segment instanceof THREE.Mesh && segment.material instanceof THREE.MeshBasicMaterial) segment.material.opacity = opacity * Number(segment.material.userData['baseOpacity']);
      });
      if (!this.reducedMotion) bolts.rotation.y = Math.sin(time / 37) * 0.08;
      halo.material.opacity = (1 - p) ** 2 * 0.95;
      shock.scale.setScalar(0.4 + p * 2.15);
      shock.material.opacity = (1 - p) * 0.8;
      sparks(p);
    });
    this.flash(position, color, 9, 1.45, now);
  }

  private heal(position: THREE.Vector3, now: number): void {
    const group = this.groupAt(position);
    const color = '#b5ef8e';
    const ring = this.ring(group, '#f3d982', 0.9, 0.95, 0.05);
    const second = this.ring(group, color, 0.72, 0.78, 0.08);
    const aura = this.glowSprite(group, color, 2.3, 0.85);
    aura.position.y = 0.85;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.65, 2.6, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#f5df91', side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, opacity: 0.15, depthWrite: false, toneMapped: false }));
    beam.position.y = 1.3;
    group.add(beam);
    const motes = Array.from({ length: 16 }, (_, i) => this.glowSprite(group, i % 3 ? color : '#ffe6a2', 0.22, 0.8));
    this.schedule(group, now, 1040, p => {
      const fade = Math.sin(Math.PI * p);
      ring.rotation.z = this.reducedMotion ? 0 : p * Math.PI * 1.3;
      ring.scale.setScalar(this.reducedMotion ? 1 : 0.9 + p * 0.62);
      ring.material.opacity = fade * 0.8;
      second.scale.setScalar(this.reducedMotion ? 1 : 0.7 + p * 1.42);
      second.material.opacity = (1 - p) * 0.8;
      aura.material.opacity = fade * 0.66;
      beam.material.opacity = fade * 0.16;
      motes.forEach((sprite, i) => {
        const phase = ((this.reducedMotion ? 0 : p) + i / motes.length) % 1;
        const angle = i * 2.4 + (this.reducedMotion ? 0 : p * Math.PI * 4);
        const radius = 0.68 - phase * 0.22;
        sprite.position.set(Math.cos(angle) * radius, 0.16 + phase * 2.05, Math.sin(angle) * radius);
        sprite.material.opacity = Math.sin(phase * Math.PI) * (1 - p * 0.6);
      });
    });
    this.flash(position, color, 4.4, 0, now);
  }

  private damageNumber(position: THREE.Vector3, text: string, color: string, now: number): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.font = '800 80px Georgia, serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.lineWidth = 10;
    context.strokeStyle = '#202522';
    context.strokeText(text, 128, 64);
    context.fillStyle = color;
    context.fillText(text, 128, 64);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const group = this.groupAt(position);
    const number = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    number.renderOrder = 20;
    number.scale.set(1.45, 0.72, 1);
    group.add(number);
    this.schedule(group, now, 850, p => {
      number.position.y = 1.76 + (this.reducedMotion ? 0 : p * 0.77);
      const size = this.reducedMotion ? 1 : 1 + Math.sin(Math.min(1, p * 5) * Math.PI) * 0.28;
      number.scale.set(1.45 * size, 0.72 * size, 1);
      number.material.opacity = Math.min(1, (1 - p) * 3.5);
    }, () => texture.dispose());
  }

  private boltPath(group: THREE.Group, points: THREE.Vector3[], thickness: number, color: string): void {
    for (let i = 1; i < points.length; i++) {
      const direction = points[i].clone().sub(points[i - 1]);
      for (const [radius, tint, opacity] of [[thickness * 2.5, color, 0.42], [thickness, '#f2fcff', 1]] as const) {
        const segment = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, direction.length() + radius, 6), new THREE.MeshBasicMaterial({ color: tint, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
        segment.material.userData['baseOpacity'] = opacity;
        segment.position.copy(points[i - 1]).addScaledVector(direction, 0.5);
        segment.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
        group.add(segment);
      }
    }
  }

  private particles(group: THREE.Group, color: string, count: number, size: number, spread: number, rise: number): (p: number) => void {
    const positions = new Float32Array(count * 3);
    const geometry = new THREE.BufferGeometry();
    const attribute = new THREE.BufferAttribute(positions, 3);
    geometry.setAttribute('position', attribute);
    const directions = Array.from({ length: count }, (_, i) => {
      const angle = i * 2.39996;
      const speed = 0.32 + Math.random() * 0.74;
      return new THREE.Vector3(Math.cos(angle) * spread * speed, rise * (0.35 + Math.random() * 0.7), Math.sin(angle) * spread * speed);
    });
    const material = new THREE.PointsMaterial({ color, size, sizeAttenuation: false, map: this.glow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    group.add(points);
    return p => {
      const distance = this.reducedMotion ? 0.4 : 0.13 + p;
      directions.forEach((direction, i) => {
        attribute.setXYZ(i, direction.x * distance, 0.32 + direction.y * distance - p * p * 0.45, direction.z * distance);
      });
      attribute.needsUpdate = true;
      material.opacity = (1 - p) * 0.92;
    };
  }

  private ring(group: THREE.Group, color: string, inner: number, outer: number, y: number, arc = Math.PI * 2): THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> {
    const ring = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 64, 1, 0, arc), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
    return ring;
  }

  private glowSprite(group: THREE.Group, color: string, size: number, opacity: number, additive = true): THREE.Sprite {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color, transparent: true, opacity, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, toneMapped: false }));
    sprite.scale.setScalar(size);
    group.add(sprite);
    return sprite;
  }

  private groupAt(position: THREE.Vector3): THREE.Group {
    const group = new THREE.Group();
    group.position.copy(position);
    return group;
  }

  private schedule(group: THREE.Group, start: number, duration: number, animate: TimedEffect['animate'], cleanup?: () => void): void {
    this.scene.add(group);
    animate(0, start);
    this.effects.push({ group, start, duration, animate, cleanup });
  }

  private flash(position: THREE.Vector3, color: string, power: number, shake: number, now: number): void {
    this.light.position.copy(position).add(new THREE.Vector3(0, 0.8, 0));
    this.light.color.set(color);
    this.flashPower = this.reducedMotion ? power * 0.35 : power;
    this.shakePower = this.reducedMotion ? 0 : shake;
    this.flashTime = now;
  }

  shake(now: number): number {
    return this.shakePower * Math.max(0, 1 - (now - this.flashTime) / 230) ** 2;
  }

  update(now: number): void {
    this.light.intensity = this.flashPower * Math.max(0, 1 - (now - this.flashTime) / 300) ** 2;
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const effect = this.effects[i];
      const progress = (now - effect.start) / effect.duration;
      if (progress >= 1) {
        disposeEffect(effect.group);
        effect.cleanup?.();
        this.effects.splice(i, 1);
      } else {
        effect.animate(Math.max(0, progress), now);
      }
    }
  }

  clear(): void {
    for (const effect of this.effects.splice(0)) {
      disposeEffect(effect.group);
      effect.cleanup?.();
    }
    this.light.intensity = 0;
    this.flashPower = this.shakePower = 0;
  }

  dispose(): void {
    this.clear();
    this.light.removeFromParent();
    this.light.dispose();
    this.glow.dispose();
  }
}
