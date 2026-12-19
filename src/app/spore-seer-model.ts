import * as THREE from 'three';
import type { Sculptor } from './creature-models';
import { curvedTube, leaf, paintedMesh, Point3 } from './model-sculpting';

// Sculpted directly from card 1: a crooked spotted toadstool, cream stem,
// flowing embroidered purple shawl, satchel and twisted golden staff.
export function sculptSporeSeer(s: Sculptor): void {
  const tau = Math.PI * 2;
  const profile = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.83, 1.50, 0.03), new THREE.Vector3(0.85, 1.60, 0.02),
    new THREE.Vector3(0.66, 1.75, -0.055), new THREE.Vector3(0.41, 1.90, -0.15),
    new THREE.Vector3(0.28, 2.08, -0.22), new THREE.Vector3(0.17, 2.22, -0.18),
    new THREE.Vector3(0.075, 2.24, -0.045), new THREE.Vector3(0.003, 2.16, 0.04)
  ]);
  const spots = [
    [0.15, 0.13, 0.16, 0.10], [0.85, 0.19, 0.18, 0.09], [1.5, 0.08, 0.13, 0.08],
    [2.1, 0.24, 0.20, 0.12], [3.0, 0.13, 0.17, 0.085], [3.8, 0.27, 0.13, 0.10],
    [4.72, 0.17, 0.19, 0.09], [5.5, 0.30, 0.22, 0.10], [6.0, 0.48, 0.22, 0.11],
    [1.3, 0.56, 0.22, 0.08], [2.6, 0.66, 0.28, 0.086], [4.1, 0.54, 0.20, 0.09],
    [5.0, 0.77, 0.27, 0.065], [0.7, 0.83, 0.25, 0.045]
  ];
  const red = new THREE.Color('#a73422');
  const orange = new THREE.Color('#e36e39');
  const cream = new THREE.Color('#eed1a3');
  const capPoint = (angle: number, t: number): Point3 => {
    const shape = profile.getPoint(t);
    const ripple = (1 - t) * (Math.sin(angle * 5 + 0.3) * 0.025 + Math.cos(angle * 3) * 0.035);
    const radius = Math.max(0.003, shape.x) * (1 + ripple);
    return [Math.sin(angle) * radius + shape.z, shape.y + (1 - t) * (Math.sin(angle) * 0.05 + Math.cos(angle * 2) * 0.026), Math.cos(angle) * radius * (0.93 + Math.sin(angle * 2) * 0.04)];
  };
  paintedMesh(s, 128, 64, (u, t) => {
    const angle = u * tau;
    const color = red.clone().lerp(orange, 0.22 + 0.15 * Math.sin(angle * 2 + t * 9) + 0.16 * Math.cos(t * 12));
    for (const [center, height, span, length] of spots) {
      const difference = Math.atan2(Math.sin(angle - center), Math.cos(angle - center));
      const distance = Math.hypot(difference / span, (t - height) / length);
      const irregular = 1 + Math.cos(difference * 29 + t * 34) * 0.13 + Math.sin(angle * 17) * 0.065;
      color.lerp(cream, THREE.MathUtils.clamp((irregular - distance) * 7, 0, 1));
    }
    if (t < 0.024) color.lerp(new THREE.Color('#e6a06c'), 0.55);
    return { point: capPoint(angle, t), color };
  }, 'hide', true);

  // Radially sculpted gills remain visible under the broad, uneven brim.
  const gillDark = new THREE.Color('#89603b');
  const gillLight = new THREE.Color('#d0a16a');
  paintedMesh(s, 128, 14, (u, t) => {
    const angle = u * tau;
    const rim = capPoint(angle, 0);
    const rib = Math.pow(Math.max(0, Math.cos(angle * 31)), 4);
    const radius = 0.11 + t * 0.72;
    const point: Point3 = [Math.sin(angle) * radius + 0.03, 1.36 + t * (rim[1] - 1.36) - (1 - rib) * Math.sin(t * Math.PI) * 0.07, Math.cos(angle) * radius * 0.93];
    return { point, color: gillDark.clone().lerp(gillLight, rib * 0.83 + t * 0.12) };
  }, 'wood', true);

  // Warm, lightly shaggy stem fibers are lit separately from the fabric.
  const bodyColor = '#e6bb7f';
  s.sphere(bodyColor, [0, 0.73, 0.02], [0.32, 0.59, 0.29]);
  s.sphere('#ebca96', [0, 1.20, 0.06], [0.32, 0.35, 0.31]);
  for (let i = 0; i < 18; i++) {
    const angle = i * tau / 18;
    const radius = 0.25 + Math.sin(i * 2.4) * 0.015;
    leaf(s, [Math.sin(angle) * radius, 1.17, Math.cos(angle) * radius + 0.055], [Math.sin(angle) * 0.32, 0.98 - (i % 3) * 0.025, Math.cos(angle) * 0.31 + 0.06], 0.047, '#ba8654', '#efd0a1', 0.012);
  }
  for (let i = 0; i < 14; i++) {
    const angle = i * tau / 14;
    leaf(s, [Math.sin(angle) * 0.29, 0.31, Math.cos(angle) * 0.24], [Math.sin(angle) * 0.34, 0.08 + i % 3 * 0.018, Math.cos(angle) * 0.28], 0.048, '#b78753', '#e9bd83', 0.014);
  }
  // Smiling crescent eyes and mouth, as in the illustrated card.
  for (const sign of [-1, 1]) {
    const x = sign * 0.115;
    curvedTube(s, [[x - 0.045, 1.245, 0.338], [x, 1.281, 0.365], [x + 0.044, 1.245, 0.35]], 0.017, '#372720', 'hide');
    s.sphere('#d7966f', [sign * 0.18, 1.17, 0.319], [0.061, 0.034, 0.023]);
  }
  curvedTube(s, [[-0.069, 1.166, 0.362], [0, 1.125, 0.376], [0.069, 1.166, 0.362]], 0.015, '#36251c', 'hide');

  const purple = new THREE.Color('#4c315d');
  const violet = new THREE.Color('#875080');
  const gold = new THREE.Color('#d3a24f');
  const capePoint = (u: number, t: number, shoulder = false): Point3 => {
    const angle = 0.47 + u * (tau - 0.94);
    const radius = (shoulder ? 0.31 + 0.22 * t : 0.30 + 0.29 * t) + Math.sin(angle * 9 + t * 2) * t * 0.039;
    const y = shoulder ? 1.14 - t * 0.29 : 1.085 - t * 0.89 + t * Math.sin(angle * 6) * 0.055;
    return [Math.sin(angle) * radius - 0.052 * t, y, Math.cos(angle) * radius * 0.93 - 0.018];
  };
  for (const shoulder of [false, true]) {
    paintedMesh(s, 90, 40, (u, t) => {
      const color = purple.clone().lerp(violet, 0.28 + 0.23 * Math.sin(u * tau * 9 + t * 1.5));
      const border = t > 0.92 && t < 0.965 || u < 0.017 || u > 0.983;
      const curl = Math.abs(Math.sin(u * tau * 9) * 0.055 + 0.835 - t) < 0.025;
      const stitch = t > 0.73 && t < 0.83 && Math.cos(u * tau * 15) > 0.91;
      if (border || curl || stitch) color.lerp(gold, 0.83);
      return { point: capePoint(u, t, shoulder), color };
    }, 'fabric', true);
    const hem = Array.from({ length: 31 }, (_, i) => capePoint(i / 30, 0.985, shoulder));
    curvedTube(s, hem, 0.013, '#cba155', 'fabric');
  }
  for (const sign of [-1, 1]) {
    const u = sign === 1 ? 0.035 : 0.965;
    const trim = Array.from({ length: 9 }, (_, i) => capePoint(u, i / 8));
    curvedTube(s, trim, 0.013, '#c99b50', 'fabric');
    s.sphere('#72503d', [sign * 0.15, 0.105, 0.12], [0.14, 0.085, 0.18]);
  }
  s.mesh(new THREE.TorusGeometry(0.072, 0.017, 8, 22), '#dfb95e', [0, 1.03, 0.36], [1, 1, 1], false, 'metal');
  s.rock('#b48b48', [0, 1.03, 0.37], [0.045, 0.047, 0.026]);

  // Leather satchel and cross-body strap are prominent details in the art.
  curvedTube(s, [[0.22, 1.02, 0.31], [0.07, 0.82, 0.34], [-0.15, 0.59, 0.31], [-0.26, 0.48, 0.22]], 0.029, '#8b5c35', 'fabric');
  s.mesh(new THREE.SphereGeometry(1, 16, 10), '#925c32', [-0.25, 0.48, 0.30], [0.16, 0.19, 0.095], false, 'fabric');
  s.mesh(new THREE.SphereGeometry(1, 16, 10), '#b47c47', [-0.25, 0.56, 0.36], [0.17, 0.083, 0.06], false, 'fabric');
  s.box('#d6ae5c', [-0.25, 0.51, 0.419], [0.047, 0.066, 0.024]);
  s.sphere('#498c79', [-0.33, 0.41, 0.37], [0.034, 0.071, 0.026]);

  // The curved sleeve is worked into the staff arm, so it can animate when casting.
  s.joint([0.29, 0.98, 0.03], 'arm', 1, () => {
    curvedTube(s, [[0.30, 0.96, 0.02], [0.43, 0.89, 0.09], [0.65, 1.09, 0.14]], 0.14, '#684472', 'fabric');
    s.mesh(new THREE.TorusGeometry(0.105, 0.02, 7, 22), '#d3a653', [0.62, 1.07, 0.14], [1, 1, 1], false, 'fabric').rotation.y = Math.PI / 2;
    s.sphere('#edc998', [0.68, 1.10, 0.13], [0.10, 0.09, 0.075]);
    for (let i = 0; i < 3; i++) s.sphere('#f2d3aa', [0.70, 1.07 + i * 0.042, 0.19], [0.052, 0.027, 0.057]);
    const staff: Point3[] = [[0.68, 0.09, 0.09], [0.68, 0.46, 0.14], [0.73, 0.88, 0.12], [0.66, 1.19, 0.10], [0.78, 1.55, 0.14], [0.73, 1.79, 0.16], [0.88, 2.05, 0.13]];
    curvedTube(s, staff, 0.055, '#76502d', 'wood');
    const vine = Array.from({ length: 22 }, (_, i): Point3 => {
      const t = i / 21;
      const y = 0.12 + t * 1.83;
      return [0.69 + t * 0.14 + Math.sin(t * Math.PI * 12) * 0.047, y, 0.13 + Math.cos(t * Math.PI * 12) * 0.047];
    });
    curvedTube(s, vine, 0.018, '#bf8b42', 'wood');
    s.sphere('#ffdd80', [0.88, 2.07, 0.13], [0.14, 0.16, 0.14], true);
    const heart = s.mesh(new THREE.SphereGeometry(0.082, 16, 12), '#fff3c2', [0.88, 2.08, 0.14], [1, 1, 1], true, 'crystal');
    (heart.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.6;
    for (let j = 0; j < 3; j++) {
      const spiral = Array.from({ length: 16 }, (_, i): Point3 => {
        const angle = i / 15 * Math.PI * 1.45 + j * tau / 3;
        return [0.88 + Math.cos(angle) * 0.20, 2.06 + Math.sin(angle) * 0.18, 0.13 + Math.sin(angle + j) * 0.10];
      });
      curvedTube(s, spiral, 0.013, '#ffbd45', 'crystal', true);
    }
  });
}
