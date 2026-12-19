import * as THREE from 'three';
import type { Sculptor } from './creature-models';
import type { SurfaceFinish } from './visual-materials';

export type Point3 = [number, number, number];

/** A sampled, smooth mesh with painted vertex colors and UVs for surface grain. */
export function paintedMesh(
  s: Sculptor,
  columns: number,
  rows: number,
  sample: (u: number, v: number) => { point: Point3; color: THREE.Color },
  finish: SurfaceFinish = 'hide',
  doubleSided = false
): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const u = column / columns;
      const v = row / rows;
      const { point, color } = sample(u, v);
      positions.push(...point);
      colors.push(color.r, color.g, color.b);
      uv.push(u, v);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column;
        const b = a + 1;
        const c = a + columns + 1;
        indices.push(a, b, c, b, c + 1, c);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = s.mesh(geometry, '#ffffff', [0, 0, 0], [1, 1, 1], false, finish);
  const material = mesh.material as THREE.MeshStandardMaterial;
  material.vertexColors = true;
  if (doubleSided) material.side = THREE.DoubleSide;
  return mesh;
}

export function curvedTube(s: Sculptor, points: Point3[], radius: number, color: string, finish: SurfaceFinish = 'wood', glow = false): THREE.Mesh {
  const path = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  return s.mesh(new THREE.TubeGeometry(path, Math.max(8, points.length * 5), radius, 6, false), color, [0, 0, 0], [1, 1, 1], glow, finish);
}

/** A curved, pointed feather or leaf, sculpted in 3D with a central raised vein. */
export function leaf(s: Sculptor, base: Point3, tip: Point3, width: number, color: string, highlight: string, curl = 0.12, finish: SurfaceFinish = 'hide'): THREE.Mesh {
  const a = new THREE.Vector3(...base);
  const b = new THREE.Vector3(...tip);
  const axis = b.clone().sub(a);
  const side = new THREE.Vector3(0, 0, 1).cross(axis).normalize();
  if (side.lengthSq() < 0.01) side.set(1, 0, 0);
  const normal = axis.clone().cross(side).normalize();
  const dark = new THREE.Color(color);
  const light = new THREE.Color(highlight);
  return paintedMesh(s, 8, 10, (u, v) => {
    const taper = Math.sin(v * Math.PI) ** 0.82;
    const lateral = u * 2 - 1;
    const point = a.clone().addScaledVector(axis, v).addScaledVector(side, lateral * width * taper).addScaledVector(normal, (1 - Math.abs(lateral)) * width * 0.38 + Math.sin(v * Math.PI) * curl);
    const tone = dark.clone().lerp(light, Math.max(0, 1 - Math.abs(lateral) * 1.6) * 0.6 + v * 0.13);
    return { point: [point.x, point.y, point.z], color: tone };
  }, finish, true);
}

export function coloredStone(s: Sculptor, color: string, p: Point3, size: Point3, seed: number, finish: SurfaceFinish = 'stone'): THREE.Mesh {
  const geometry = new THREE.IcosahedronGeometry(1, 1);
  const position = geometry.getAttribute('position');
  const colors: number[] = [];
  const base = new THREE.Color(color);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const factor = 0.85 + Math.sin(x * 9 + y * 5 + z * 3 + seed) * 0.17 + Math.cos(y * 11 + seed) * 0.11;
    position.setXYZ(i, x * factor, y * factor, z * factor);
    const tint = base.clone().multiplyScalar(0.83 + factor * 0.18);
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = s.mesh(geometry, '#ffffff', p, size, false, finish, true);
  (mesh.material as THREE.MeshStandardMaterial).vertexColors = true;
  return mesh;
}

/** Curved organic or armored volume with a changing elliptical cross section. */
export function taperedForm(
  s: Sculptor, points: Point3[], radii: [number, number][], color: string, highlight: string,
  finish: SurfaceFinish = 'hide', ridges = 0, bands = 0
): THREE.Mesh {
  const rows = Math.max(24, points.length * 7);
  const curve = new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point)));
  const frames = curve.computeFrenetFrames(rows, false);
  const dark = new THREE.Color(color);
  const light = new THREE.Color(highlight);
  return paintedMesh(s, 32, rows, (u, t) => {
    const angle = u * Math.PI * 2;
    const segment = Math.min(radii.length - 2, Math.floor(t * (radii.length - 1)));
    const blend = t * (radii.length - 1) - segment;
    const radiusX = THREE.MathUtils.lerp(radii[segment][0], radii[segment + 1][0], blend);
    const radiusY = THREE.MathUtils.lerp(radii[segment][1], radii[segment + 1][1], blend);
    const row = Math.min(rows, Math.round(t * rows));
    const corrugation = 1 + ridges * Math.sin(angle * 7 + t * 4) + bands * Math.cos(t * 48 + angle * 2);
    const point = curve.getPointAt(t).addScaledVector(frames.normals[row], Math.cos(angle) * radiusX * corrugation).addScaledVector(frames.binormals[row], Math.sin(angle) * radiusY * corrugation);
    const shade = 0.24 + 0.14 * Math.cos(angle * 2 - t * 7) + 0.09 * Math.sin(angle * 7 + t * 12);
    return { point: [point.x, point.y, point.z], color: dark.clone().lerp(light, shade) };
  }, finish, true);
}
