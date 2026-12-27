import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sculptSporeSeer } from './spore-seer-model';
import { sculptMossguard, sculptThornFox, sculptElderbark, sculptCinderling, sculptMagmaBrute, sculptAshwing, sculptFrostfang, sculptTidecaller, sculptMoonweaver } from './reference-creatures';
import { SurfaceFinish, SurfaceLibrary } from './visual-materials';
import { curvedTube } from './model-sculpting';
import type { HeroPortrait } from './game';
import { sculptHero } from './hero-model';

type Color = THREE.ColorRepresentation;
type Position = [number, number, number];
type JointMotion = 'wing' | 'leg' | 'arm';

export class CreatureModel extends THREE.Group {
  readonly joints: { group: THREE.Group; motion: JointMotion; phase: number }[] = [];
  displayScale = 1;

  pose(time: number, strike: number): void {
    for (const joint of this.joints) {
      const { group, motion, phase } = joint;
      if (motion === 'wing') {
        group.rotation.z = phase * (Math.sin(time / 180) * 0.18 + strike * Math.sin(time / 65) * 0.42);
      } else if (motion === 'leg') {
        group.rotation.x = Math.sin(time / 70 + phase) * strike * 0.45;
      } else {
        group.rotation.x = Math.sin(time / 420 + phase) * 0.045 - strike * (0.42 + phase * 0.12);
      }
    }
  }
}

export class Sculptor {
  readonly group = new CreatureModel();

  constructor(private readonly surfaces?: SurfaceLibrary, private readonly detailed = false) {}

  joint(position: Position, motion: JointMotion, phase: number, build: () => void): void {
    const first = this.group.children.length;
    build();
    const parts = this.group.children.slice(first);
    const pivot = new THREE.Group();
    pivot.position.set(...position);
    this.group.add(pivot);
    for (const part of parts) {
      part.position.sub(pivot.position);
      pivot.add(part);
    }
    this.group.joints.push({ group: pivot, motion, phase });
  }

  mesh(geometry: THREE.BufferGeometry, color: Color, position: Position, scale: Position = [1, 1, 1], glow = false, finish: SurfaceFinish = 'hide', faceted = false): THREE.Mesh {
    const material = this.surfaces?.material(color, finish, glow, faceted) ?? new THREE.MeshStandardMaterial({ color, roughness: 0.76, flatShading: faceted, ...(glow ? { emissive: color, emissiveIntensity: 0.85 } : {}) });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  sphere(color: Color, p: Position, size: Position, glow = false): THREE.Mesh {
    return this.mesh(this.detailed ? new THREE.SphereGeometry(1, 18, 12) : new THREE.IcosahedronGeometry(1, 1), color, p, size, glow, glow ? 'crystal' : 'hide');
  }

  rock(color: Color, p: Position, size: Position, glow = false): THREE.Mesh {
    return this.mesh(new THREE.IcosahedronGeometry(1, this.detailed && !glow ? 1 : 0), color, p, size, glow, glow ? 'crystal' : 'stone', true);
  }

  box(color: Color, p: Position, size: Position, finish: SurfaceFinish = this.detailed ? 'metal' : 'stone'): THREE.Mesh {
    return this.mesh(new THREE.BoxGeometry(...size), color, p, [1, 1, 1], false, finish, true);
  }

}

/** Merge compatible stationary meshes inside each rig joint to keep draw calls low. */
function compactModel(group: THREE.Group): void {
  const batches = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[]>();
  for (const child of [...group.children]) {
    if (child instanceof THREE.Group) {
      compactModel(child);
    } else if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial && !child.material.transparent) {
      const geometry = child.geometry;
      const material = child.material;
      const attributes = Object.keys(geometry.attributes).sort().map(name => `${name}:${geometry.attributes[name].itemSize}:${geometry.attributes[name].array.constructor.name}`).join(',');
      const key = [attributes, !!geometry.index, material.color.getHexString(), material.emissive.getHexString(), material.emissiveIntensity, material.roughness, material.metalness, material.bumpScale, material.map?.uuid, material.bumpMap?.uuid, material.vertexColors, material.flatShading, material.side].join('|');
      const meshes = batches.get(key) ?? [];
      meshes.push(child);
      batches.set(key, meshes);
    }
  }
  for (const meshes of batches.values()) {
    if (meshes.length < 2) continue;
    const fragments = meshes.map(mesh => {
      mesh.updateMatrix();
      return mesh.geometry.clone().applyMatrix4(mesh.matrix);
    });
    const merged = mergeGeometries(fragments);
    fragments.forEach(geometry => geometry.dispose());
    if (!merged) continue;
    const material = meshes[0].material;
    const combined = new THREE.Mesh(merged, material);
    combined.castShadow = true;
    combined.receiveShadow = true;
    group.add(combined);
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      if (mesh.material !== material) mesh.material.dispose();
    }
  }
}

function sculptViper(s: Sculptor): void {
  const scales = '#23834b';
  const coil = new THREE.TorusGeometry(0.74, 0.21, 12, 36);
  s.mesh(coil, scales, [0, 0.21, 0], [1, 1, 0.8]).rotation.x = Math.PI / 2;
  s.mesh(coil, '#166044', [0, 0.54, -0.12], [0.81, 0.82, 0.68]).rotation.x = Math.PI / 2;
  curvedTube(s, [[0.58, 0.54, -0.1], [0.42, 0.85, -0.37], [0, 1.2, -0.3], [0, 1.7, 0.16]], 0.23, scales, 'hide');
  s.sphere('#a9c659', [0, 1.32, -0.07], [0.18, 0.44, 0.18]).rotation.x = 0.68;
  s.sphere(scales, [0, 1.79, 0.28], [0.46, 0.32, 0.5]);
  s.sphere('#172f24', [0, 1.59, 0.59], [0.32, 0.11, 0.32]);
  s.sphere('#77aa45', [0, 1.48, 0.59], [0.33, 0.1, 0.32]);
  for (const side of [-1, 1]) {
    s.sphere('#ffe34a', [side * 0.31, 1.89, 0.56], [0.12, 0.1, 0.09], true);
    s.sphere('#0b1914', [side * 0.31, 1.89, 0.642], [0.025, 0.085, 0.017]);
    s.mesh(new THREE.ConeGeometry(0.055, 0.31, 10), '#fff7cd', [side * 0.21, 1.59, 0.78]).rotation.z = Math.PI;
  }
}

export function createCreatureModel(id: string | HeroPortrait, surfaces?: SurfaceLibrary): CreatureModel {
  const sculptor = new Sculptor(surfaces, true);
  if (typeof id !== 'string') sculptHero(sculptor, id);
  switch (id) {
    case 'viper': sculptViper(sculptor); break;
    case 'beetle': sculptMossguard(sculptor); break;
    case 'spore': sculptSporeSeer(sculptor); break;
    case 'fox': sculptThornFox(sculptor); break;
    case 'ent': sculptElderbark(sculptor); break;
    case 'salamander': sculptCinderling(sculptor); break;
    case 'golem': sculptMagmaBrute(sculptor); break;
    case 'phoenix': sculptAshwing(sculptor); break;
    case 'wolf': sculptFrostfang(sculptor); break;
    case 'elemental': sculptTidecaller(sculptor); break;
    case 'witch': sculptMoonweaver(sculptor); break;
    default:
      if (typeof id === 'string') sculptor.rock('#aebc85', [0, 0.65, 0], [0.48, 0.65, 0.48]);
  }
  compactModel(sculptor.group);
  const bounds = new THREE.Box3().setFromObject(sculptor.group);
  const size = bounds.getSize(new THREE.Vector3());
  sculptor.group.displayScale = Math.min(1, 2.72 / size.x, 2.4 / size.y);
  for (const child of sculptor.group.children) child.position.y -= bounds.min.y;
  return sculptor.group;
}
