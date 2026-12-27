import * as THREE from 'three';
import type { Sculptor } from './creature-models';
import type { HeroPortrait } from './game';
import { dragonFeatures } from './hero-portrait';
import { curvedTube, leaf, paintedMesh, taperedForm } from './model-sculpting';

type Features = ReturnType<typeof dragonFeatures>;

function sculptHead(s: Sculptor, features: Features): void {
  const { scales, power, wing, horn, hornLength, hornCurl, muzzle, crest } = features;
  const nose = 0.68 + muzzle;
  s.sphere(scales, [0, 1.59, 0.62], [0.39, 0.34, 0.37]);
  s.sphere(wing, [0, 1.43, 0.84], [0.255, 0.13, muzzle]);
  s.sphere(scales, [0, 1.56, 0.85], [0.275, 0.175, muzzle]);
  s.sphere(scales, [0, 1.56, nose], [0.237, 0.133, 0.12]);
  for (const side of [-1, 1]) {
    s.sphere('#0b0e1d', [side * 0.118, 1.616, nose + 0.092], [0.038, 0.029, 0.027]);
    s.sphere('#0b0e1d', [side * 0.275, 1.664, 0.824], [0.104, 0.073, 0.085]);
    s.sphere(power, [side * 0.291, 1.67, 0.86], [0.082, 0.055, 0.063], true);
    s.sphere('#161427', [side * 0.315, 1.67, 0.911], [0.014, 0.049, 0.013]);
    leaf(s, [side * 0.12, 1.719, 0.913], [side * 0.45, 1.83, 0.56], 0.097, scales, horn, 0.04);
    leaf(s, [side * 0.27, 1.51, 0.679], [side * 0.53, 1.68, 0.16], 0.135, scales, wing, 0.05);
    taperedForm(s, [
      [side * 0.213, 1.805, 0.57], [side * 0.32, 1.94, 0.34],
      [side * (0.36 + hornCurl), 1.88 + hornLength * 0.68, 0.47 - hornLength]
    ], [[0.106, 0.112], [0.066, 0.069], [0.005, 0.005]], horn, '#fff5d8', 'crystal', 0, 0.08);
    for (let i = 0; i < 2; i++) {
      const fang = s.mesh(new THREE.ConeGeometry(0.035, 0.13 - i * 0.026, 9), '#fff4d6',
        [side * 0.211, 1.451, nose - i * 0.105]);
      fang.rotation.z = Math.PI;
    }
  }
  for (let i = 0; i < crest; i++) {
    const t = i / crest;
    const y = 1.855 - 0.7 * t;
    const z = 0.56 - 0.85 * t;
    leaf(s, [0, y, z], [0, y + 0.265, z - 0.244], 0.084, scales, power, 0.05, 'crystal');
  }
}

function sculptWing(s: Sculptor, features: Features, side: number): void {
  const { scales, wing, power, wingSpan } = features;
  const root: [number, number, number] = [side * 0.28, 1.02, -0.18];
  const span = side * wingSpan;
  s.joint(root, 'wing', side, () => {
    const shoulder: [number, number, number] = [span * 0.63, 1.64, -0.28];
    const finger: [number, number, number] = [span * 0.85, 1.86, -0.42];
    const tips: [number, number, number][] = [
      [span, 2.02, -0.64], [span * 1.09, 1.32, -0.64],
      [span * 0.93, 0.88, -0.72], [span * 0.61, 0.73, -0.76], [span * 0.29, 0.79, -0.68], root
    ];
    const dark = new THREE.Color(scales);
    const light = new THREE.Color(wing);
    for (let i = 0; i < tips.length - 1; i++) {
      const start = tips[i];
      const end = tips[i + 1];
      paintedMesh(s, 10, 12, (u, v) => {
        const edge = Math.sin(u * Math.PI);
        const point: [number, number, number] = [
          THREE.MathUtils.lerp(finger[0], THREE.MathUtils.lerp(start[0], end[0], u), v),
          THREE.MathUtils.lerp(finger[1], THREE.MathUtils.lerp(start[1], end[1], u), v) + edge * v * 0.18,
          THREE.MathUtils.lerp(finger[2], THREE.MathUtils.lerp(start[2], end[2], u), v) - edge * v * 0.075
        ];
        return { point, color: dark.clone().lerp(light, 0.22 + 0.58 * edge + 0.16 * v) };
      }, 'hide', true);
    }
    curvedTube(s, [root, shoulder, finger, tips[0]], 0.066, scales, 'hide');
    for (const tip of tips.slice(1, -1)) curvedTube(s, [finger, tip], 0.024, scales, 'hide');
    curvedTube(s, [root, shoulder, finger], 0.034, power, 'crystal', true);
    s.rock(power, finger, [0.076, 0.084, 0.07], true);
  });
}

export function sculptHero(s: Sculptor, art: HeroPortrait): void {
  const features = dragonFeatures(art);
  const { scales, wing, power, horn, tailSide } = features;
  s.sphere(scales, [0, 0.78, -0.08], [0.415, 0.42, 0.613]);
  taperedForm(s, [[0, 0.82, 0.14], [0, 1.13, 0.31], [0, 1.51, 0.54]],
    [[0.35, 0.32], [0.28, 0.255], [0.23, 0.243]], scales, wing, 'hide', 0.025);
  for (let i = 0; i < 5; i++) {
    const y = 0.69 + i * 0.151;
    const z = 0.525 + 0.059 * i;
    const plate = s.sphere(i % 2 ? wing : horn, [0, y, z], [0.243 - i * 0.013, 0.113, 0.095]);
    plate.rotation.x = 0.31;
  }
  for (const side of [-1, 1]) {
    sculptWing(s, features, side);
    for (const front of [-1, 1]) {
      const x = side * (front > 0 ? 0.295 : 0.33);
      const z = front > 0 ? 0.325 : -0.405;
      s.sphere(scales, [x, 0.57, z], [0.19, 0.256, 0.205]);
      s.sphere(scales, [x, 0.308, z + 0.085], [0.122, 0.207, 0.129]);
      s.sphere(wing, [x, 0.37, z + 0.156], [0.108, 0.127, 0.083]);
      s.sphere(scales, [x, 0.111, z + 0.149], [0.17, 0.11, 0.205]);
      for (let toe = -1; toe <= 1; toe++) {
        const claw = s.mesh(new THREE.ConeGeometry(0.045, 0.136, 9), '#f2ebc8', [x + toe * 0.077, 0.074, z + 0.345]);
        claw.rotation.x = Math.PI * 0.61;
      }
    }
  }
  sculptHead(s, features);
  taperedForm(s, [[0, 0.73, -0.48], [tailSide * 0.42, 0.45, -0.93], [tailSide * 0.87, 0.36, -0.82], [tailSide * 1.02, 0.64, -0.37]],
    [[0.245, 0.229], [0.159, 0.151], [0.091, 0.089], [0.039, 0.04]], scales, wing, 'hide', 0.04, 0.06);
  leaf(s, [tailSide * 1.01, 0.6, -0.41], [tailSide * 1.13, 0.95, -0.14], 0.117, power, horn, 0.075, 'crystal');
}
