import * as THREE from 'three';
import type { Sculptor } from './creature-models';
import { coloredStone, curvedTube, leaf, paintedMesh, Point3, taperedForm } from './model-sculpting';

const TAU = Math.PI * 2;

function ellipse(s: Sculptor, color: string, position: Point3, size: Point3, finish: 'metal' | 'fabric' | 'hide' | 'crystal' = 'hide', glow = false): THREE.Mesh {
  return s.mesh(new THREE.SphereGeometry(1, 24, 16), color, position, size, glow, finish);
}

function moss(s: Sculptor, center: Point3, size: number, count: number): void {
  for (let i = 0; i < count; i++) {
    const angle = i * 2.39996;
    const r = size * Math.sqrt((i + 1) / count);
    const x = center[0] + Math.sin(angle) * r;
    const z = center[2] + Math.cos(angle) * r;
    const y = center[1] + (1 - r / size) * 0.08;
    const colors = ['#658233', '#8f9b3f', '#455e2e', '#b0af58'];
    leaf(s, [x, y, z], [x + Math.sin(angle) * 0.10, y + 0.07 + (i % 4) * 0.027, z + Math.cos(angle) * 0.1], 0.042, colors[i % colors.length], '#b1bf6a', 0.025);
  }
}

function shield(s: Sculptor, x: number, y: number, z: number): void {
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, 0.37); shape.quadraticCurveTo(-0.1, 0.46, 0, 0.53);
  shape.quadraticCurveTo(0.12, 0.46, 0.34, 0.37); shape.lineTo(0.29, -0.17);
  shape.quadraticCurveTo(0.26, -0.34, 0, -0.5); shape.quadraticCurveTo(-0.26, -0.34, -0.29, -0.17); shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.022, bevelSegments: 2, steps: 1 });
  const outer = s.mesh(geometry, '#bc8d44', [x, y, z], [1, 1, 1], false, 'metal');
  outer.rotation.y = -0.18;
  const inset = s.mesh(geometry.clone(), '#547244', [x, y, z + 0.045], [0.84, 0.86, 0.7], false, 'metal');
  inset.rotation.y = -0.18;
  leaf(s, [x - 0.04, y - 0.28, z + 0.13], [x + 0.03, y + 0.34, z + 0.13], 0.11, '#c1a058', '#d9be7b', 0.01, 'metal');
  curvedTube(s, [[x - 0.05, y - 0.23, z + 0.13], [x + 0.02, y + 0.03, z + 0.135], [x + 0.05, y + 0.32, z + 0.13]], 0.012, '#e0c37f', 'metal');
}

export function sculptMossguard(s: Sculptor): void {
  const armor = '#34342f';
  const bronze = '#a97b3e';
  taperedForm(s, [[0, 0.46, 0], [0, 0.84, 0], [0, 1.04, 0], [0, 1.27, 0]], [[0.28, 0.27], [0.40, 0.33], [0.36, 0.3], [0.23, 0.19]], '#292f2a', '#4b5245', 'metal');
  ellipse(s, '#45473e', [0, 0.9, -0.24], [0.49, 0.60, 0.29], 'metal');
  // Individual overlapping armor plates and brass seams.
  for (let i = 0; i < 4; i++) {
    const height = 0.56 + i * 0.17;
    const width = 0.27 + i * 0.028;
    const plate = ellipse(s, i % 2 ? '#4e5045' : armor, [0, height, 0.29], [width, 0.12, 0.105], 'metal');
    plate.rotation.x = 0.09;
    curvedTube(s, [[-width * 0.9, height + 0.026, 0.34], [0, height + 0.10, 0.38], [width * 0.9, height + 0.026, 0.34]], 0.018, bronze, 'metal');
  }
  for (const sign of [-1, 1]) {
    s.joint([sign * 0.23, 0.48, 0], 'leg', sign, () => {
      taperedForm(s, [[sign * 0.23, 0.48, 0], [sign * 0.32, 0.25, 0.06], [sign * 0.34, 0.12, 0.16]], [[0.145, 0.145], [0.12, 0.13], [0.1, 0.12]], armor, '#4d5842', 'metal');
      ellipse(s, armor, [sign * 0.35, 0.11, 0.21], [0.22, 0.12, 0.25], 'metal');
      ellipse(s, bronze, [sign * 0.31, 0.31, 0.17], [0.14, 0.14, 0.08], 'metal');
      moss(s, [sign * 0.34, 0.20, 0.20], 0.10, 7);
    });
    s.joint([sign * 0.34, 1.05, 0], 'arm', sign, () => {
      taperedForm(s, [[sign * 0.34, 1.05, 0], [sign * 0.54, 0.88, 0.1], [sign * 0.58, 0.62, 0.23]], [[0.17, 0.16], [0.15, 0.15], [0.11, 0.11]], armor, '#7a784f', 'metal');
      coloredStone(s, '#474b3e', [sign * 0.42, 1.11, 0], [0.26, 0.24, 0.23], sign, 'metal');
      curvedTube(s, [[sign * 0.31, 1.18, 0.14], [sign * 0.49, 1.22, 0.14], [sign * 0.59, 1.07, 0.13]], 0.024, bronze, 'metal');
      ellipse(s, '#8f7b48', [sign * 0.58, 0.62, 0.23], [0.14, 0.14, 0.12], 'metal');
      moss(s, [sign * 0.44, 1.26, 0.02], 0.21, 15);
      if (sign < 0) shield(s, -0.67, 0.70, 0.31);
      else {
        const blade = new THREE.Shape();
        blade.moveTo(-0.067, 0.36); blade.lineTo(0.067, 0.36); blade.lineTo(0.086, -0.25); blade.lineTo(0, -0.46); blade.lineTo(-0.086, -0.25); blade.closePath();
        s.mesh(new THREE.ExtrudeGeometry(blade, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.013, bevelSize: 0.013, bevelSegments: 1 }), '#bec5b1', [0.61, 0.57, 0.34], [1, 1, 1], false, 'metal');
        s.box(bronze, [0.61, 0.6, 0.36], [0.31, 0.075, 0.12]);
        curvedTube(s, [[0.61, 0.60, 0.36], [0.61, 0.86, 0.36]], 0.038, '#57432e', 'fabric');
      }
    });
    // Long, hooked stag-beetle mandibles rather than short decorative antennae.
    taperedForm(s, [[sign * 0.18, 1.5, 0.04], [sign * 0.39, 1.72, 0.04], [sign * 0.49, 1.98, 0.00], [sign * 0.38, 2.13, 0.07]], [[0.13, 0.09], [0.12, 0.06], [0.065, 0.04], [0.006, 0.005]], '#282923', '#76603b', 'metal');
    taperedForm(s, [[sign * 0.35, 1.73, 0.06], [sign * 0.23, 1.89, 0.14]], [[0.065, 0.05], [0.006, 0.006]], '#3b3a2f', '#a0834b', 'metal');
  }
  ellipse(s, '#3c3e32', [0, 1.38, 0.08], [0.30, 0.25, 0.29], 'metal');
  for (const sign of [-1, 1]) {
    ellipse(s, bronze, [sign * 0.14, 1.40, 0.315], [0.111, 0.11, 0.055], 'metal');
    ellipse(s, '#9b682c', [sign * 0.14, 1.40, 0.355], [0.081, 0.082, 0.037], 'crystal');
    ellipse(s, '#221b15', [sign * 0.14, 1.40, 0.384], [0.052, 0.055, 0.025], 'hide');
    s.sphere('#fff0b9', [sign * 0.14 - 0.02, 1.433, 0.397], [0.021, 0.021, 0.013]);
  }
  moss(s, [0, 1.55, -0.02], 0.27, 22);
  moss(s, [0, 1.35, -0.38], 0.34, 20);
  for (const [x, z, height] of [[-0.33, -0.20, 0.20], [-0.42, -0.12, 0.14], [0.28, -0.24, 0.18]]) {
    curvedTube(s, [[x, 1.29, z], [x + 0.015, 1.29 + height, z]], 0.017, '#d9ba88', 'wood');
    ellipse(s, '#cbaa7e', [x + 0.015, 1.29 + height, z], [0.075, 0.037, 0.075]);
  }
}

export function sculptThornFox(s: Sculptor): void {
  // Russet fox, white bib, black stockings, sweeping brush and layered leaf mantle.
  const orange = '#be5524', bright = '#e58f42', cream = '#ebd4ac';
  taperedForm(s, [[0, 0.69, -0.51], [0, 0.87, -0.19], [0, 1.0, 0.23], [0, 1.22, 0.43]], [[0.34, 0.32], [0.32, 0.35], [0.28, 0.31], [0.19, 0.20]], orange, bright, 'hide', 0.035);
  for (const sign of [-1, 1]) {
    for (const z of [-0.40, 0.30]) {
      const hip: Point3 = [sign * 0.22, z < 0 ? 0.73 : 0.91, z];
      s.joint(hip, 'leg', z * sign > 0 ? 0 : Math.PI, () => {
        taperedForm(s, [hip, [sign * 0.26, 0.43, z - 0.02], [sign * 0.24, 0.18, z + 0.10]], [[0.14, 0.16], [0.085, 0.095], [0.065, 0.07]], orange, bright, 'hide');
        ellipse(s, '#4e3027', [sign * 0.24, 0.14, z + 0.13], [0.11, 0.09, 0.17]);
      });
    }
  }
  taperedForm(s, [[0, 1.12, 0.27], [0, 1.49, 0.48], [0, 1.53, 0.76], [0, 1.51, 1.0]], [[0.24, 0.22], [0.28, 0.25], [0.19, 0.16], [0.068, 0.058]], orange, bright, 'hide', 0.03);
  ellipse(s, cream, [0, 1.37, 0.73], [0.19, 0.14, 0.28]);
  ellipse(s, '#30231e', [0, 1.50, 0.99], [0.076, 0.065, 0.058]);
  for (const sign of [-1, 1]) {
    const outer = leaf(s, [sign * 0.145, 1.60, 0.50], [sign * 0.30, 2.02, 0.40], 0.17, '#a74b28', '#e6a15a', 0.045);
    outer.rotation.z += sign * 0.03;
    leaf(s, [sign * 0.15, 1.64, 0.54], [sign * 0.285, 1.94, 0.45], 0.10, '#7b4d3b', '#d4ad8b', 0.025);
    for (let i = 0; i < 5; i++) leaf(s, [sign * (0.22 - i * 0.015), 1.43 - i * 0.035, 0.62], [sign * (0.36 - i * 0.025), 1.29 - i * 0.06, 0.48], 0.066, '#c56a34', cream, 0.02);
    ellipse(s, '#572a1b', [sign * 0.196, 1.56, 0.72], [0.067, 0.046, 0.031]);
    ellipse(s, '#d9a65b', [sign * 0.202, 1.56, 0.747], [0.040, 0.036, 0.019]);
    ellipse(s, '#241f16', [sign * 0.202, 1.56, 0.762], [0.025, 0.027, 0.009]);
  }
  curvedTube(s, [[-0.11, 1.38, 0.88], [0, 1.36, 0.95], [0.11, 1.38, 0.88]], 0.012, '#663521', 'hide');
  for (let i = 0; i < 10; i++) {
    const angle = -1.05 + i * 0.23;
    leaf(s, [Math.sin(angle) * 0.18, 1.16, 0.54 + Math.cos(angle) * 0.08], [Math.sin(angle) * 0.34, 0.66 + (i % 3) * 0.04, 0.51], 0.075, '#bca279', cream, 0.07);
  }
  taperedForm(s, [[0, 0.73, -0.52], [0.43, 0.61, -0.79], [0.67, 0.34, -0.46], [0.66, 0.26, -0.05], [0.46, 0.22, 0.20]], [[0.16, 0.17], [0.28, 0.25], [0.29, 0.25], [0.20, 0.18], [0.015, 0.02]], orange, bright, 'hide', 0.055);
  taperedForm(s, [[0.63, 0.32, -0.39], [0.68, 0.26, -0.08], [0.46, 0.22, 0.20]], [[0.22, 0.20], [0.18, 0.17], [0.007, 0.007]], '#c9ad84', cream, 'hide', 0.045);
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 13; i++) {
      const angle = 0.18 + i * (TAU - 0.36) / 12;
      const radius = 0.22 + layer * 0.09;
      const root: Point3 = [Math.sin(angle) * radius, 1.19 - layer * 0.075, 0.23 + Math.cos(angle) * 0.18];
      const tip: Point3 = [Math.sin(angle) * (0.55 + layer * 0.10), 0.87 - layer * 0.15 + Math.sin(i * 2) * 0.07, 0.23 + Math.cos(angle) * (0.51 + layer * 0.17)];
      leaf(s, root, tip, 0.115, layer ? '#556431' : '#6d843a', i % 3 === 0 ? '#c3ae56' : '#a2ae51', 0.10);
    }
  }
  s.mesh(new THREE.TorusGeometry(0.09, 0.023, 8, 24), '#d3a350', [0, 1.15, 0.55], [1, 1, 1], false, 'metal');
  s.rock('#c9a55c', [0, 1.15, 0.57], [0.064, 0.07, 0.032]);
}

export function sculptElderbark(s: Sculptor): void {
  const bark = '#523d26', light = '#927048';
  taperedForm(s, [[0, 0.22, 0], [-0.13, 0.78, 0], [0, 1.21, -0.02], [0.02, 1.64, 0.02], [0, 1.98, -0.04]], [[0.40, 0.35], [0.49, 0.37], [0.46, 0.38], [0.35, 0.31], [0.16, 0.15]], bark, light, 'wood', 0.16, 0.025);
  for (let i = 0; i < 10; i++) {
    const angle = i * TAU / 10;
    taperedForm(s, [[Math.sin(angle) * 0.22, 0.56, Math.cos(angle) * 0.18], [Math.sin(angle) * 0.43, 0.22, Math.cos(angle) * 0.35], [Math.sin(angle) * 0.72, 0.08, Math.cos(angle) * 0.52]], [[0.12, 0.15], [0.10, 0.09], [0.005, 0.005]], bark, light, 'wood', 0.13);
  }
  for (const sign of [-1, 1]) {
    s.joint([sign * 0.35, 1.21, 0], 'arm', sign, () => {
      taperedForm(s, [[sign * 0.32, 1.28, 0], [sign * 0.67, 1.11, 0.11], [sign * 0.86, 0.76, 0.22], [sign * 0.76, 0.64, 0.50]], [[0.24, 0.22], [0.22, 0.18], [0.16, 0.14], [0.22, 0.16]], bark, light, 'wood', 0.17);
      for (let i = 0; i < 4; i++) {
        const x = sign * (0.60 + i * 0.1);
        taperedForm(s, [[x, 0.68, 0.53], [x, 0.45, 0.62], [x - sign * 0.035, 0.34 + i * 0.02, 0.57]], [[0.075, 0.065], [0.059, 0.055], [0.025, 0.025]], bark, light, 'wood', 0.09);
      }
      moss(s, [sign * 0.54, 1.28, 0.06], 0.25, 18);
    });
    taperedForm(s, [[sign * 0.23, 1.65, 0], [sign * 0.49, 1.94, -0.08], [sign * 0.75, 2.14, -0.10], [sign * 0.88, 2.39, -0.12]], [[0.15, 0.14], [0.11, 0.10], [0.065, 0.06], [0.006, 0.006]], bark, light, 'wood', 0.12);
    taperedForm(s, [[sign * 0.51, 1.97, -0.08], [sign * 0.64, 2.26, 0.12]], [[0.09, 0.08], [0.005, 0.005]], bark, light, 'wood');
    for (let i = 0; i < 4; i++) curvedTube(s, [[sign * (0.10 + i * 0.07), 0.68, 0.31], [sign * (0.18 + i * 0.05), 1.06, 0.34], [sign * (0.20 + i * 0.035), 1.52, 0.29]], 0.035 - i * 0.004, i % 2 ? '#78613d' : '#aa8754', 'wood');
  }
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.052;
    const length = 0.35 + 0.18 * Math.cos(x * 7) + Math.sin(i * 3) * 0.12;
    taperedForm(s, [[x, 1.50, 0.29], [x * 1.1, 1.28, 0.43], [x * 1.18 + Math.sin(i) * 0.036, 1.50 - length, 0.41]], [[0.057, 0.048], [0.048, 0.044], [0.006, 0.004]], '#59462b', '#a18b49', 'wood', 0.12);
  }
  ellipse(s, '#6a5030', [0, 1.62, 0.21], [0.28, 0.24, 0.19]);
  for (const sign of [-1, 1]) {
    ellipse(s, '#292b20', [sign * 0.119, 1.65, 0.37], [0.091, 0.059, 0.036]);
    ellipse(s, '#efcb63', [sign * 0.119, 1.65, 0.398], [0.062, 0.032, 0.022], 'crystal', true);
    coloredStone(s, '#78613a', [sign * 0.12, 1.73, 0.37], [0.15, 0.07, 0.054], sign, 'wood');
  }
  moss(s, [0, 1.91, 0], 0.37, 30);
  moss(s, [-0.52, 2.01, -0.1], 0.24, 17);
  moss(s, [0.55, 2.05, -0.08], 0.24, 17);
  moss(s, [0, 0.8, 0.25], 0.28, 20);
  for (let i = 0; i < 7; i++) {
    const x = Math.sin(i * 2.4) * 0.38;
    const z = Math.cos(i * 2.4) * 0.24;
    leaf(s, [x, 1.8, z], [x * 1.3, 1.22 + Math.sin(i) * 0.15, z + 0.10], 0.058, '#526b29', '#97ab4b', 0.08);
  }
}

export function sculptCinderling(s: Sculptor): void {
  const lava = '#b5381d', ember = '#e65b1c', gold = '#ffad36';
  taperedForm(s, [[0, 0.43, -0.53], [0, 0.54, -0.18], [0, 0.58, 0.29], [0, 0.72, 0.53]], [[0.20, 0.23], [0.34, 0.27], [0.29, 0.21], [0.18, 0.16]], lava, ember, 'hide', 0.065, 0.03);
  taperedForm(s, [[0, 0.51, -0.48], [0.28, 0.34, -0.88], [0.61, 0.31, -0.88], [0.75, 0.43, -0.57], [0.67, 0.64, -0.38]], [[0.21, 0.19], [0.16, 0.15], [0.105, 0.10], [0.055, 0.05], [0.003, 0.004]], lava, gold, 'hide', 0.065);
  taperedForm(s, [[0, 0.60, 0.35], [0, 0.77, 0.66], [0, 0.76, 0.91]], [[0.22, 0.20], [0.30, 0.23], [0.20, 0.135]], '#bb401f', '#f27b29', 'hide', 0.04);
  ellipse(s, '#ec8d32', [0, 0.65, 0.83], [0.21, 0.105, 0.19]);
  for (const sign of [-1, 1]) {
    for (const z of [-0.38, 0.29]) {
      const hip: Point3 = [sign * 0.24, 0.52, z];
      s.joint(hip, 'leg', sign * z > 0 ? 0 : Math.PI, () => {
        taperedForm(s, [hip, [sign * 0.47, 0.32, z - 0.02], [sign * 0.47, 0.12, z + 0.18]], [[0.14, 0.11], [0.095, 0.085], [0.075, 0.055]], lava, ember, 'hide', 0.035);
        for (let toe = 0; toe < 4; toe++) {
          const x = sign * (0.37 + toe * 0.065);
          curvedTube(s, [[sign * 0.47, 0.12, z + 0.16], [x, 0.07, z + 0.26], [x + sign * 0.02, 0.075, z + 0.32]], 0.018, '#d1602c', 'hide');
        }
      });
    }
    ellipse(s, '#ad622e', [sign * 0.22, 0.86, 0.75], [0.096, 0.095, 0.075]);
    ellipse(s, '#241c1b', [sign * 0.26, 0.87, 0.78], [0.074, 0.074, 0.065]);
    ellipse(s, '#ffdc82', [sign * 0.285, 0.9, 0.818], [0.028, 0.028, 0.023], 'crystal', true);
    curvedTube(s, [[sign * 0.20, 0.69, 0.97], [sign * 0.27, 0.67, 0.82], [sign * 0.21, 0.63, 0.66]], 0.012, '#732411', 'hide');
    for (let i = 0; i < 6; i++) {
      const z = -0.47 + i * 0.15;
      curvedTube(s, [[sign * 0.15, 0.73, z], [sign * 0.32, 0.62, z + 0.055], [sign * 0.27, 0.47, z + 0.12]], 0.018 + (i % 2) * 0.003, gold, 'crystal', true);
    }
  }
  for (let i = 0; i < 7; i++) {
    const z = 0.38 - i * 0.14;
    leaf(s, [0, 0.7, z], [Math.sin(i) * 0.07, 0.93 + (i % 3) * 0.09, z - 0.16], 0.10 - i * 0.004, '#e66122', '#ffcf55', 0.08, 'crystal');
  }
  curvedTube(s, [[0, 0.67, -0.48], [0.27, 0.48, -0.83], [0.57, 0.43, -0.86], [0.72, 0.49, -0.61]], 0.021, '#ffc34c', 'crystal', true);
}

export function sculptMagmaBrute(s: Sculptor): void {
  const dark = '#343032', copper = '#f96b24', yellow = '#ffc249';
  ellipse(s, copper, [0, 1.08, 0], [0.49, 0.57, 0.38], 'crystal', true);
  ellipse(s, yellow, [0, 1.06, 0.28], [0.24, 0.30, 0.16], 'crystal', true);
  for (const sign of [-1, 1]) {
    coloredStone(s, dark, [sign * 0.23, 1.24, 0.23], [0.26, 0.32, 0.25], sign * 11);
    coloredStone(s, '#514143', [sign * 0.23, 0.90, 0.24], [0.23, 0.25, 0.21], sign * 12);
    coloredStone(s, '#352e32', [sign * 0.37, 1.10, -0.04], [0.24, 0.39, 0.29], sign * 13);
    for (let i = 0; i < 3; i++) {
      curvedTube(s, [[sign * 0.08, 0.88 + i * 0.2, 0.37], [sign * 0.19, 0.96 + i * 0.2, 0.41], [sign * 0.32, 0.91 + i * 0.2, 0.33]], 0.024, i % 2 ? copper : yellow, 'crystal', true);
    }
    s.joint([sign * 0.27, 0.72, 0], 'leg', sign, () => {
      ellipse(s, copper, [sign * 0.30, 0.49, 0.03], [0.20, 0.28, 0.20], 'crystal', true);
      coloredStone(s, '#3a3336', [sign * 0.32, 0.55, 0.02], [0.29, 0.31, 0.27], sign * 8);
      coloredStone(s, '#403638', [sign * 0.37, 0.17, 0.15], [0.32, 0.23, 0.36], sign * 9);
      curvedTube(s, [[sign * 0.28, 0.58, 0.26], [sign * 0.38, 0.42, 0.29], [sign * 0.28, 0.31, 0.27]], 0.023, yellow, 'crystal', true);
    });
    s.joint([sign * 0.42, 1.33, 0], 'arm', sign, () => {
      ellipse(s, copper, [sign * 0.63, 1.03, 0.12], [0.23, 0.29, 0.23], 'crystal', true);
      coloredStone(s, dark, [sign * 0.53, 1.36, -0.03], [0.37, 0.36, 0.34], sign * 21);
      coloredStone(s, '#4d4040', [sign * 0.73, 1.07, 0.12], [0.31, 0.30, 0.29], sign * 22);
      coloredStone(s, '#393237', [sign * 0.77, 0.64, 0.38], [0.37, 0.31, 0.33], sign * 23);
      for (let i = 0; i < 3; i++) coloredStone(s, '#49403e', [sign * (0.58 + i * 0.18), 0.55, 0.58], [0.11, 0.18, 0.14], i * 3 + sign);
      curvedTube(s, [[sign * 0.46, 1.44, 0.24], [sign * 0.62, 1.18, 0.33], [sign * 0.54, 1.04, 0.31]], 0.035, copper, 'crystal', true);
      curvedTube(s, [[sign * 0.68, 0.82, 0.60], [sign * 0.78, 0.67, 0.64], [sign * 0.91, 0.76, 0.53]], 0.023, yellow, 'crystal', true);
    });
    taperedForm(s, [[sign * 0.23, 1.74, 0], [sign * 0.43, 1.94, -0.04], [sign * 0.53, 2.15, -0.12]], [[0.13, 0.12], [0.10, 0.08], [0.006, 0.006]], '#2e282b', '#81503b', 'stone', 0.13);
  }
  coloredStone(s, dark, [0, 1.67, 0.04], [0.34, 0.32, 0.29], 41);
  for (const sign of [-1, 1]) {
    ellipse(s, '#241e20', [sign * 0.125, 1.68, 0.29], [0.105, 0.06, 0.04]);
    ellipse(s, yellow, [sign * 0.12, 1.68, 0.33], [0.075, 0.035, 0.022], 'crystal', true);
    coloredStone(s, '#4b3e3d', [sign * 0.12, 1.76, 0.29], [0.16, 0.08, 0.065], sign * 33);
  }
  curvedTube(s, [[-0.09, 1.55, 0.32], [0, 1.52, 0.36], [0.09, 1.55, 0.32]], 0.021, copper, 'crystal', true);
}

export function sculptAshwing(s: Sculptor): void {
  const red = '#bb3d19', orange = '#e86a20', gold = '#ffb943', light = '#ffe099';
  taperedForm(s, [[0, 0.51, -0.36], [0, 0.92, -0.10], [0, 1.22, 0.12], [0, 1.55, 0.28]], [[0.11, 0.10], [0.31, 0.30], [0.27, 0.23], [0.14, 0.14]], red, gold, 'hide');
  taperedForm(s, [[0, 1.40, 0.20], [0, 1.68, 0.34], [0, 1.82, 0.48]], [[0.16, 0.16], [0.18, 0.17], [0.13, 0.13]], orange, gold, 'hide');
  ellipse(s, gold, [0, 1.78, 0.42], [0.18, 0.18, 0.20]);
  taperedForm(s, [[0, 1.76, 0.51], [0, 1.77, 0.66], [0, 1.67, 0.72]], [[0.095, 0.085], [0.075, 0.065], [0.004, 0.004]], '#9d5324', '#f7ca63', 'hide');
  for (const sign of [-1, 1]) {
    ellipse(s, '#61281a', [sign * 0.13, 1.82, 0.49], [0.050, 0.047, 0.027]);
    ellipse(s, '#fff0a5', [sign * 0.138, 1.82, 0.512], [0.034, 0.034, 0.014], 'crystal', true);
    for (let i = 0; i < 4; i++) leaf(s, [sign * 0.09, 1.87, 0.32 - i * 0.035], [sign * (0.15 + i * 0.045), 2.16 - i * 0.045, 0.03 - i * 0.05], 0.07, orange, light, 0.05, 'crystal');
    s.joint([sign * 0.22, 1.20, 0], 'wing', sign, () => {
      taperedForm(s, [[sign * 0.18, 1.18, 0], [sign * 0.61, 1.42, -0.04], [sign * 0.94, 1.60, -0.12]], [[0.19, 0.18], [0.16, 0.13], [0.06, 0.07]], red, orange, 'hide');
      for (let layer = 0; layer < 3; layer++) {
        const count = layer === 0 ? 8 : 7;
        for (let i = 0; i < count; i++) {
          const t = i / (count - 1);
          const root: Point3 = [sign * (0.28 + t * 0.68), 1.18 + t * 0.40 - layer * 0.075, 0.02 - layer * 0.08];
          const tip: Point3 = [sign * (0.57 + t * 0.87 - layer * 0.12), 0.96 + t * (1.12 - layer * 0.17) - layer * 0.13, -0.26 - layer * 0.075 - t * 0.11];
          leaf(s, root, tip, 0.105 - layer * 0.008, layer === 0 ? '#e97820' : orange, layer === 0 ? light : gold, 0.10, 'hide');
        }
      }
    });
    for (let i = 0; i < 4; i++) leaf(s, [sign * (0.05 + i * 0.065), 0.79, -0.2], [sign * (0.17 + i * 0.13), 0.16 + i * 0.08, -0.96 - i * 0.065], 0.105, red, i % 2 ? gold : orange, 0.16, 'crystal');
    curvedTube(s, [[sign * 0.10, 0.64, 0.02], [sign * 0.15, 0.42, 0.10], [sign * 0.20, 0.30, 0.19]], 0.035, '#be8647', 'hide');
    for (let i = 0; i < 3; i++) curvedTube(s, [[sign * 0.19, 0.3, 0.17], [sign * (0.13 + i * 0.06), 0.24, 0.29]], 0.018, '#bc8a43', 'hide');
  }
  for (let i = 0; i < 8; i++) leaf(s, [0, 1.15 - i * 0.06, 0.22], [Math.sin(i * 2.5) * 0.13, 0.88 - i * 0.07, 0.37], 0.082, orange, gold, 0.035);
}

export function sculptFrostfang(s: Sculptor): void {
  const blue = '#4f83aa', ice = '#a5d2e9', pale = '#d5edf4';
  taperedForm(s, [[0, 0.78, -0.53], [0, 0.99, -0.23], [0, 1.02, 0.26], [0, 1.30, 0.49]], [[0.28, 0.31], [0.34, 0.34], [0.27, 0.34], [0.21, 0.23]], blue, ice, 'hide', 0.07);
  for (const sign of [-1, 1]) {
    for (const z of [-0.42, 0.31]) {
      const hip: Point3 = [sign * 0.22, 0.91, z];
      s.joint(hip, 'leg', sign * z > 0 ? 0 : Math.PI, () => {
        taperedForm(s, [hip, [sign * 0.25, 0.53, z + (z < 0 ? -0.10 : 0.015)], [sign * 0.23, 0.17, z + 0.10]], [[0.15, 0.14], [0.10, 0.095], [0.067, 0.07]], '#82b3d0', pale, 'hide', 0.05);
        ellipse(s, '#82adcb', [sign * 0.23, 0.12, z + 0.17], [0.12, 0.09, 0.17]);
        for (let i = 0; i < 3; i++) s.rock('#ccf1f7', [sign * (0.17 + i * 0.055), 0.11, z + 0.30], [0.025, 0.033, 0.05], true);
      });
    }
  }
  taperedForm(s, [[0, 1.23, 0.34], [0, 1.55, 0.54], [0, 1.60, 0.82], [0, 1.60, 1.0]], [[0.22, 0.25], [0.27, 0.24], [0.16, 0.15], [0.068, 0.055]], '#86b9d5', pale, 'hide', 0.055);
  ellipse(s, pale, [0, 1.48, 0.78], [0.17, 0.125, 0.23]);
  ellipse(s, '#33495d', [0, 1.59, 1.01], [0.075, 0.065, 0.055]);
  for (const sign of [-1, 1]) {
    leaf(s, [sign * 0.15, 1.68, 0.51], [sign * 0.25, 2.01, 0.36], 0.14, '#6396bb', pale, 0.03);
    leaf(s, [sign * 0.16, 1.73, 0.55], [sign * 0.23, 1.95, 0.43], 0.075, '#416c94', '#a5d6ef');
    ellipse(s, '#355673', [sign * 0.187, 1.64, 0.75], [0.064, 0.050, 0.029]);
    ellipse(s, '#c6f7ff', [sign * 0.195, 1.64, 0.777], [0.037, 0.031, 0.019], 'crystal', true);
    for (let i = 0; i < 7; i++) leaf(s, [sign * 0.19, 1.48 - i * 0.07, 0.49], [sign * (0.37 + i * 0.01), 1.27 - i * 0.095, 0.18 - i * 0.06], 0.09, blue, i % 3 ? ice : pale, 0.07, 'crystal');
    for (let i = 0; i < 6; i++) {
      const z = 0.21 - i * 0.15;
      const shard = s.mesh(new THREE.OctahedronGeometry(1), i % 2 ? '#8ed1e9' : '#bee8f6', [sign * 0.20, 1.16 - i * 0.038, z], [0.115, 0.23 + (i % 3) * 0.05, 0.12], false, 'crystal', true);
      shard.rotation.set(-0.42, 0.2, -sign * 0.36);
    }
  }
  for (let i = 0; i < 9; i++) leaf(s, [(i - 4) * 0.042, 1.31, 0.57], [(i - 4) * 0.09, 0.69 + (i % 2) * 0.04, 0.48], 0.075, '#91bdcc', pale, 0.07, 'crystal');
  taperedForm(s, [[0, 0.84, -0.54], [0.07, 0.75, -0.85], [0.18, 0.52, -1.0], [0.28, 0.41, -1.19]], [[0.17, 0.16], [0.22, 0.23], [0.18, 0.16], [0.006, 0.006]], blue, pale, 'hide', 0.1);
  for (let i = 0; i < 4; i++) leaf(s, [0.08, 0.73 - i * 0.06, -0.80 - i * 0.08], [0.22, 0.55 - i * 0.045, -1.0 - i * 0.075], 0.10, ice, pale, 0.04, 'crystal');
}

export function sculptTidecaller(s: Sculptor): void {
  const deep = '#256b84', turquoise = '#43a7b6', foam = '#c9f2e5';
  // A wave-shaped lower body, curved torso, human-like face, and streaming water hair.
  taperedForm(s, [[-0.36, 0.17, -0.03], [-0.10, 0.24, 0.06], [0.18, 0.50, 0.04], [0.03, 0.82, -0.04], [-0.03, 1.16, 0.04], [0, 1.44, 0.10]], [[0.32, 0.27], [0.47, 0.40], [0.34, 0.29], [0.26, 0.24], [0.32, 0.23], [0.15, 0.14]], deep, turquoise, 'crystal', 0.10, 0.025);
  for (let i = 0; i < 3; i++) {
    const ring = Array.from({ length: 22 }, (_, j): Point3 => {
      const t = j / 21, angle = i * 2.1 + t * Math.PI * 1.75;
      const radius = 0.38 + 0.25 * Math.sin(t * Math.PI) * (1 - i * 0.15);
      return [Math.cos(angle) * radius, 0.13 + Math.sin(t * Math.PI) * (0.45 + i * 0.11), Math.sin(angle) * radius];
    });
    taperedForm(s, ring, [[0.055, 0.04], [0.14, 0.10], [0.11, 0.09], [0.004, 0.004]], deep, foam, 'crystal', 0.14);
    curvedTube(s, ring.map(([x, y, z]) => [x, y + 0.07, z] as Point3), 0.020, foam, 'crystal');
  }
  ellipse(s, '#80c9d0', [0, 1.52, 0.14], [0.23, 0.28, 0.20], 'crystal');
  ellipse(s, '#a9e6de', [0, 1.42, 0.20], [0.17, 0.16, 0.15], 'crystal');
  for (const sign of [-1, 1]) {
    s.joint([sign * 0.25, 1.22, 0], 'arm', sign, () => {
      taperedForm(s, [[sign * 0.23, 1.25, 0], [sign * 0.44, 1.03, 0.11], [sign * 0.65, 1.11, 0.25], [sign * 0.73, 1.05, 0.38]], [[0.13, 0.12], [0.09, 0.085], [0.075, 0.07], [0.047, 0.05]], '#46a0b5', '#acdfd4', 'crystal', 0.06);
      for (let i = 0; i < 4; i++) curvedTube(s, [[sign * 0.7, 1.05, 0.36], [sign * (0.78 + i * 0.018), 1.01 + i * 0.025, 0.43]], 0.018, '#b5e7de', 'crystal');
    });
    ellipse(s, '#377389', [sign * 0.084, 1.56, 0.318], [0.059, 0.043, 0.025], 'crystal');
    ellipse(s, '#ebfff1', [sign * 0.084, 1.56, 0.337], [0.036, 0.022, 0.014], 'crystal', true);
    for (let i = 0; i < 5; i++) {
      leaf(s, [sign * 0.10, 1.68, 0.04 - i * 0.028], [sign * (0.32 + i * 0.1), 1.84 - i * 0.15, -0.32 - i * 0.09], 0.12, turquoise, foam, 0.13, 'crystal');
      curvedTube(s, [[sign * 0.14, 1.64, -0.01], [sign * (0.29 + i * 0.05), 1.75 - i * 0.11, -0.19 - i * 0.05], [sign * (0.38 + i * 0.07), 1.60 - i * 0.13, -0.42 - i * 0.06]], 0.022, foam, 'crystal');
    }
    leaf(s, [sign * 0.21, 1.04, 0.1], [sign * 0.47, 0.45, 0.32], 0.14, deep, foam, 0.09, 'crystal');
  }
  curvedTube(s, [[-0.06, 1.42, 0.345], [0, 1.40, 0.36], [0.05, 1.42, 0.345]], 0.012, '#4b999f', 'crystal');
  for (let i = 0; i < 4; i++) {
    const angle = i * 2.4;
    leaf(s, [Math.sin(angle) * 0.25, 0.5, Math.cos(angle) * 0.25], [Math.sin(angle) * 0.64, 0.96, Math.cos(angle) * 0.48], 0.12, turquoise, foam, 0.18, 'crystal');
  }
}

export function sculptMoonweaver(s: Sculptor): void {
  const indigo = new THREE.Color('#393251');
  const violet = new THREE.Color('#6b4c88');
  const gold = new THREE.Color('#c7a15a');
  const gownPoint = (u: number, t: number): Point3 => {
    const angle = u * TAU;
    const waist = 0.19 + 0.34 * t ** 1.4 + Math.sin(angle * 10 + t * 2) * t * 0.047;
    return [Math.sin(angle) * waist, 1.04 - t * 0.91 + t * Math.sin(angle * 4) * 0.035, Math.cos(angle) * waist * 0.82];
  };
  paintedMesh(s, 96, 44, (u, t) => {
    const color = indigo.clone().lerp(violet, 0.32 + Math.sin(u * TAU * 10 + t * 3) * 0.24);
    const border = t > 0.92 && t < 0.97 || t > 0.58 && t < 0.62;
    const star = Math.abs(Math.sin(u * TAU * 9)) < 0.08 && Math.abs(Math.sin(t * TAU * 3)) < 0.27;
    const lattice = t > 0.62 && Math.abs(Math.sin(u * TAU * 7 + t * 9)) < 0.085;
    if (border || star || lattice) color.lerp(gold, 0.89);
    return { point: gownPoint(u, t), color };
  }, 'fabric', true);
  paintedMesh(s, 66, 22, (u, t) => {
    const angle = 0.42 + u * (TAU - 0.84);
    const radius = 0.23 + t * 0.36 + Math.cos(angle * 7) * t * 0.05;
    const color = indigo.clone().lerp(violet, 0.35 + 0.25 * Math.cos(angle * 8 + t * 5));
    if (t > 0.92 || u < 0.018 || u > 0.982 || Math.abs(Math.cos(angle * 8 + t * 6)) < 0.09 && t > 0.3) color.lerp(gold, 0.88);
    return { point: [Math.sin(angle) * radius, 1.35 - t * 0.78, Math.cos(angle) * radius * 0.75 - 0.03], color };
  }, 'fabric', true);
  ellipse(s, '#614a74', [0, 1.16, 0], [0.25, 0.29, 0.18], 'fabric');
  ellipse(s, '#e4c1a5', [0, 1.45, 0.065], [0.12, 0.18, 0.12]);
  ellipse(s, '#e6c3a9', [0, 1.69, 0.08], [0.205, 0.29, 0.185]);
  ellipse(s, '#dab5a1', [0, 1.68, 0.252], [0.045, 0.085, 0.047]);
  curvedTube(s, [[-0.065, 1.605, 0.246], [0, 1.587, 0.265], [0.065, 1.605, 0.246]], 0.013, '#9f655f', 'hide');
  for (const sign of [-1, 1]) {
    ellipse(s, '#aa8986', [sign * 0.088, 1.728, 0.235], [0.057, 0.031, 0.025]);
    ellipse(s, '#e4d7e9', [sign * 0.088, 1.726, 0.254], [0.045, 0.019, 0.015]);
    ellipse(s, '#736c9e', [sign * 0.088, 1.726, 0.266], [0.022, 0.021, 0.012], 'crystal');
    curvedTube(s, [[sign * 0.045, 1.773, 0.235], [sign * 0.09, 1.788, 0.242], [sign * 0.13, 1.776, 0.231]], 0.010, '#736677', 'hide');
    ellipse(s, '#ddb69c', [sign * 0.188, 1.67, 0.063], [0.043, 0.073, 0.043]);
    s.sphere('#d4af66', [sign * 0.205, 1.60, 0.09], [0.027, 0.036, 0.026], true);
    s.joint([sign * 0.21, 1.28, 0], 'arm', sign, () => {
      taperedForm(s, [[sign * 0.18, 1.28, 0.02], [sign * 0.37, 1.07, 0.12], [sign * 0.55, 1.20, 0.24], [sign * 0.61, 1.36, 0.27]], [[0.125, 0.13], [0.105, 0.105], [0.085, 0.08], [0.045, 0.04]], '#695080', '#9280a5', 'fabric');
      leaf(s, [sign * 0.36, 1.14, 0.10], [sign * 0.69, 0.75, 0.24], 0.22, '#40345f', '#856ba0', 0.16, 'fabric');
      curvedTube(s, [[sign * 0.42, 1.12, 0.18], [sign * 0.53, 0.92, 0.31], [sign * 0.69, 0.75, 0.26]], 0.018, '#c8a25b', 'fabric');
      ellipse(s, '#e6c1a7', [sign * 0.64, 1.39, 0.27], [0.045, 0.085, 0.044]);
      for (let i = 0; i < 4; i++) curvedTube(s, [[sign * 0.63, 1.40, 0.27], [sign * (0.65 + i * 0.014), 1.49 + (i % 2) * 0.017, 0.28]], 0.012, '#e6c1a7', 'hide');
    });
  }
  ellipse(s, '#b9b5cf', [0, 1.81, 0.015], [0.23, 0.22, 0.19]);
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const offset = i * 0.039;
      leaf(s, [sign * (0.09 + i * 0.012), 1.90 - offset * 0.24, 0.02], [sign * (0.37 + i * 0.062), 1.25 + Math.sin(i) * 0.105, -0.10 - offset], 0.09, '#a7a3c6', i % 2 ? '#eee7ee' : '#d2cce4', 0.14);
      curvedTube(s, [[sign * 0.13, 1.90 - offset * 0.13, 0.02], [sign * (0.25 + i * 0.025), 1.63, -0.04 - offset * 0.4], [sign * (0.37 + i * 0.06), 1.28 + Math.sin(i) * 0.10, -0.1 - offset]], 0.014, '#d8d3e5', 'hide');
    }
  }
  curvedTube(s, [[-0.17, 1.86, 0.14], [0, 1.91, 0.17], [0.17, 1.86, 0.14]], 0.018, '#ceb46b', 'metal');
  s.mesh(new THREE.TorusGeometry(0.106, 0.023, 9, 26), '#e2bc66', [0, 1.28, 0.212], [1, 1, 1], false, 'metal');
  ellipse(s, '#b2b4ed', [0, 1.28, 0.235], [0.075, 0.083, 0.042], 'crystal', true);
  s.mesh(new THREE.TorusGeometry(0.19, 0.026, 7, 25), '#ba944e', [0, 1.015, 0], [1, 1, 1], false, 'metal').rotation.x = Math.PI / 2;
  for (const sign of [-1, 1]) {
    const crescent = s.mesh(new THREE.TorusGeometry(0.09, 0.025, 7, 22, Math.PI * 1.35), '#e4be65', [sign * 0.20, 0.66, 0.30], [1, 1.12, 1], false, 'metal');
    crescent.rotation.z = -0.5;
    for (let i = 0; i < 3; i++) {
      s.rock('#dab568', [sign * (0.105 + i * 0.025), 0.88 - i * 0.09, 0.25], [0.025, 0.039, 0.023]);
    }
  }
}
