import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Original synthesized music and effects. No samples or third-party audio are used.
const sampleRate = 24000;
const tau = Math.PI * 2;
const output = resolve('public/assets/audio');
mkdirSync(output, { recursive: true });
let seed = 74531;
const noise = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};
const frequency = midi => 440 * 2 ** ((midi - 69) / 12);
const envelope = (t, duration, attack, release) => Math.max(0, Math.min(1, t / attack, (duration - t) / release));

class Track {
  constructor(duration, loop = false) {
    this.length = Math.round(duration * sampleRate);
    this.left = new Float32Array(this.length);
    this.right = new Float32Array(this.length);
    this.loop = loop;
  }

  add(start, duration, volume, pan, synth) {
    const offset = Math.round(start * sampleRate);
    const count = Math.round(duration * sampleRate);
    const left = volume * Math.cos((pan + 1) * Math.PI / 4);
    const right = volume * Math.sin((pan + 1) * Math.PI / 4);
    for (let i = 0; i < count; i++) {
      const index = this.loop ? (offset + i) % this.length : offset + i;
      if (index >= this.length) break;
      const value = synth(i / sampleRate, duration);
      this.left[index] += value * left;
      this.right[index] += value * right;
    }
  }

  ambience(wet = 0.2) {
    const left = this.left.slice();
    const right = this.right.slice();
    for (const [seconds, level] of [[0.067, 0.42], [0.113, 0.32], [0.179, 0.27], [0.291, 0.19], [0.437, 0.12]]) {
      const delay = Math.round(seconds * sampleRate);
      for (let i = 0; i < this.length; i++) {
        const index = this.loop ? (i + delay) % this.length : i + delay;
        if (index >= this.length) break;
        this.left[index] += right[i] * level * wet;
        this.right[index] += left[i] * level * wet;
      }
    }
  }

  write(name, peak = 0.72) {
    let loudest = 0.001;
    for (let i = 0; i < this.length; i++) loudest = Math.max(loudest, Math.abs(this.left[i]), Math.abs(this.right[i]));
    const gain = peak / loudest;
    const bytes = Buffer.alloc(44 + this.length * 4);
    bytes.write('RIFF', 0); bytes.writeUInt32LE(bytes.length - 8, 4);
    bytes.write('WAVEfmt ', 8); bytes.writeUInt32LE(16, 16);
    bytes.writeUInt16LE(1, 20); bytes.writeUInt16LE(2, 22);
    bytes.writeUInt32LE(sampleRate, 24); bytes.writeUInt32LE(sampleRate * 4, 28);
    bytes.writeUInt16LE(4, 32); bytes.writeUInt16LE(16, 34);
    bytes.write('data', 36); bytes.writeUInt32LE(this.length * 4, 40);
    for (let i = 0; i < this.length; i++) {
      // A short edge fade on individual effects avoids clicks. The music wraps naturally.
      const edge = this.loop ? 1 : Math.min(1, i / 70, (this.length - 1 - i) / 120);
      bytes.writeInt16LE(Math.round(this.left[i] * gain * edge * 32767), 44 + i * 4);
      bytes.writeInt16LE(Math.round(this.right[i] * gain * edge * 32767), 46 + i * 4);
    }
    writeFileSync(resolve(output, `${name}.wav`), bytes);
    console.log(`${name}: ${(this.length / sampleRate).toFixed(2)} s, ${Math.round(bytes.length / 1024)} KB`);
  }
}

function note(track, start, duration, midi, volume, pan, instrument = 'harp') {
  const f = frequency(midi);
  track.add(start, duration, volume, pan, (t, d) => {
    const phase = tau * f * t;
    if (instrument === 'pad') {
      const shimmer = 0.83 + 0.17 * Math.sin(tau * 0.31 * t + midi);
      return envelope(t, d, 0.42, 0.62) * shimmer * (0.60 * Math.sin(phase) + 0.23 * Math.sin(phase * 1.003) + 0.12 * Math.sin(phase * 2 + 0.18 * Math.sin(tau * 3.3 * t)) + 0.05 * Math.sin(phase * 3));
    }
    if (instrument === 'flute') {
      const vibrato = Math.sin(tau * 4.9 * t) * Math.min(1, t * 4) * 0.22;
      return envelope(t, d, 0.13, 0.19) * (0.82 * Math.sin(phase + vibrato) + 0.17 * Math.sin(phase * 2 + vibrato * 2) + 0.045 * noise());
    }
    if (instrument === 'bass') {
      return envelope(t, d, 0.045, 0.3) * (Math.sin(phase) * 0.86 + Math.sin(phase * 2) * 0.14);
    }
    const decay = Math.exp(-t * (instrument === 'bell' ? 2.5 : 3.8));
    const harmonics = Math.sin(phase) * 0.69 + Math.sin(phase * 2.002) * 0.23 * Math.exp(-t * 3) + Math.sin(phase * 3.01) * 0.13 * Math.exp(-t * 7) + Math.sin(phase * 4.2) * 0.06 * Math.exp(-t * 10);
    return envelope(t, d, 0.009, 0.12) * decay * harmonics;
  });
}

function drum(track, start, volume, pan) {
  track.add(start, 0.31, volume, pan, (t, d) => envelope(t, d, 0.004, 0.08) * Math.exp(-t * 15) * (0.85 * Math.sin(tau * (82 * t - 38 * t * t)) + 0.15 * noise()));
}

// 16-bar original D-minor theme. Harp, sustained strings, flute and frame drum.
const beat = 60 / 86;
const bar = beat * 4;
const music = new Track(bar * 16, true);
const chords = [
  [38, 50, 53, 57, 64], [34, 50, 53, 58, 62], [41, 53, 57, 60, 65], [36, 48, 55, 60, 62],
  [38, 50, 53, 57, 62], [43, 50, 55, 58, 62], [34, 50, 53, 58, 65], [45, 52, 57, 61, 64],
  [38, 50, 53, 57, 64], [34, 50, 53, 58, 62], [41, 53, 57, 60, 65], [36, 48, 55, 60, 67],
  [43, 50, 55, 58, 65], [34, 50, 53, 58, 62], [36, 48, 55, 60, 64], [45, 52, 57, 61, 64]
];
const melody = [
  [[0.5, 69, 0.9], [1.5, 65, 0.5], [2, 62, 1.4]], [[0.5, 65, 0.8], [1.5, 69, 0.5], [2, 70, 1.4]],
  [[0, 72, 1.3], [1.5, 69, 0.8], [2.5, 65, 1]], [[0.5, 67, 0.8], [1.5, 64, 0.8], [2.5, 62, 1.2]],
  [[0, 69, 1.2], [1.5, 72, 0.8], [2.5, 74, 1]], [[0.5, 70, 0.9], [1.5, 67, 0.8], [2.5, 65, 1]],
  [[0, 65, 0.9], [1, 70, 0.8], [2, 69, 1.5]], [[0.5, 64, 0.8], [1.5, 61, 0.8], [2.5, 64, 1]],
  [[0.5, 62, 1], [2, 65, 0.6], [2.75, 69, 1]], [[0.5, 70, 1.1], [2, 69, 0.7], [3, 65, 0.7]],
  [[0, 69, 0.8], [1, 72, 0.8], [2, 77, 1.5]], [[0.5, 74, 0.8], [1.5, 72, 0.8], [2.5, 67, 1.1]],
  [[0, 67, 1.1], [1.5, 70, 0.8], [2.5, 74, 1]], [[0.5, 72, 1], [2, 70, 0.6], [2.75, 65, 1]],
  [[0.5, 67, 1.1], [2, 64, 0.6], [2.75, 67, 1]], [[0, 69, 1], [1.5, 64, 0.8], [2.5, 61, 1.1]]
];
const pattern = [1, 3, 4, 2, 3, 1, 4, 3];
for (let measure = 0; measure < chords.length; measure++) {
  const chord = chords[measure];
  const start = measure * bar;
  note(music, start, bar + 0.15, chord[0], 0.13, 0, 'bass');
  for (let voice = 1; voice <= 3; voice++) note(music, start, bar + 0.45, chord[voice], 0.045, (voice - 2) * 0.58, 'pad');
  for (let i = 0; i < pattern.length; i++) {
    note(music, start + i * beat / 2, beat * 1.24, chord[pattern[i]] + 12, i % 4 === 0 ? 0.16 : 0.105, -0.45 + (i % 3) * 0.38);
  }
  for (const [offset, pitch, length] of melody[measure]) note(music, start + offset * beat, length * beat, pitch, measure < 4 ? 0.065 : 0.085, 0.28, 'flute');
  if (measure % 4 === 0) note(music, start + beat * 3, beat * 2, chord[3] + 24, 0.06, -0.62, 'bell');
  if (measure >= 4) {
    drum(music, start, 0.07, -0.1);
    drum(music, start + beat * 2, 0.047, 0.15);
  }
}
music.ambience(0.38);
music.write('realm-theme', 0.65);

// Effects are short, layered and distinct enough to identify game actions by ear.
function sweep(track, start, duration, from, to, volume, pan = 0, harmonics = 0.15) {
  track.add(start, duration, volume, pan, (t, d) => {
    const phase = tau * (from * t + (to - from) * t * t / (2 * d));
    return envelope(t, d, 0.008, d * 0.65) * (Math.sin(phase) + harmonics * Math.sin(phase * 2.01));
  });
}

function rush(track, start, duration, volume, pan = 0, resonant = false) {
  let previous = 0;
  let low = 0;
  track.add(start, duration, volume, pan, (t, d) => {
    const raw = noise();
    low += (raw - low) * (0.035 + 0.26 * t / d);
    const high = raw - previous;
    previous = raw;
    return Math.sin(Math.PI * Math.min(1, t / d)) ** 1.6 * (resonant ? 0.7 * low + 0.3 * high : 0.68 * low + 0.32 * raw);
  });
}

function effect(name, duration, build, wet = 0.12, peak = 0.7) {
  const track = new Track(duration);
  build(track);
  track.ambience(wet);
  track.write(name, peak);
}

effect('select', 0.22, t => {
  rush(t, 0, 0.1, 0.27);
  note(t, 0.025, 0.14, 81, 0.2, 0, 'harp');
}, 0.05, 0.47);
effect('summon', 0.94, t => {
  rush(t, 0, 0.43, 0.22);
  sweep(t, 0.025, 0.46, 125, 440, 0.18);
  [62, 69, 74, 77, 81].forEach((pitch, i) => note(t, 0.09 + i * 0.07, 0.5, pitch, 0.18, i * 0.25 - 0.5, 'bell'));
  drum(t, 0.38, 0.21, 0);
}, 0.26);
effect('magic', 0.8, t => {
  rush(t, 0.025, 0.53, 0.6, 0, true);
  sweep(t, 0.06, 0.35, 1100, 160, 0.14, -0.25, 0.45);
  sweep(t, 0.13, 0.34, 550, 100, 0.2, 0.25, 0.35);
  drum(t, 0.18, 0.46, 0);
}, 0.2, 0.78);
effect('heal', 1.05, t => {
  sweep(t, 0, 0.55, 230, 530, 0.09, 0);
  [65, 69, 72, 77, 81].forEach((pitch, i) => note(t, i * 0.1, 0.55, pitch, 0.18, i * 0.23 - 0.45, 'bell'));
}, 0.35);
effect('swing', 0.4, t => {
  rush(t, 0.02, 0.31, 0.7, -0.1, true);
  sweep(t, 0.04, 0.27, 680, 105, 0.17, 0.12);
}, 0.06, 0.56);
effect('impact', 0.43, t => {
  drum(t, 0, 0.68, 0);
  rush(t, 0, 0.14, 0.7, 0, true);
  sweep(t, 0.005, 0.19, 280, 65, 0.35);
  note(t, 0, 0.3, 66, 0.09, 0.17, 'bell');
}, 0.06, 0.83);
effect('defeat', 0.82, t => {
  rush(t, 0, 0.32, 0.24, 0, true);
  [74, 70, 65, 57].forEach((pitch, i) => note(t, i * 0.085, 0.5, pitch, 0.14, i * 0.2 - 0.3, 'bell'));
  sweep(t, 0.05, 0.38, 210, 85, 0.17);
}, 0.22);
effect('turn', 0.55, t => {
  note(t, 0, 0.3, 69, 0.21, -0.19, 'harp');
  note(t, 0.11, 0.39, 74, 0.22, 0.19, 'bell');
}, 0.18, 0.56);
effect('victory', 2.4, t => {
  [62, 66, 69, 74, 78, 81].forEach((pitch, i) => note(t, i * 0.15, 0.9, pitch, 0.2, i % 2 ? 0.38 : -0.38, 'bell'));
  [50, 54, 57, 62].forEach(pitch => note(t, 0.64, 1.5, pitch, 0.1, 0, 'pad'));
  drum(t, 0.62, 0.24, 0);
}, 0.3, 0.76);
effect('loss', 1.9, t => {
  [69, 65, 62, 57].forEach((pitch, i) => note(t, i * 0.22, 0.84, pitch, 0.2, i % 2 ? -0.25 : 0.25, 'bell'));
  [38, 50, 53].forEach(pitch => note(t, 0.48, 1.1, pitch, 0.08, 0, 'pad'));
}, 0.28, 0.64);
effect('fire', 0.57, t => {
  rush(t, 0.015, 0.49, 0.64, 0.12, true);
  sweep(t, 0, 0.37, 95, 310, 0.23, 0, 0.41);
  sweep(t, 0.14, 0.32, 400, 88, 0.25, -0.13, 0.22);
}, 0.17, 0.7);
effect('ice', 0.64, t => {
  rush(t, 0.025, 0.37, 0.33, -0.1, true);
  [86, 90, 93, 98].forEach((pitch, i) => note(t, i * 0.04, 0.4, pitch, 0.14, i * 0.25 - 0.38, 'bell'));
  sweep(t, 0.07, 0.31, 825, 340, 0.14, 0.12);
}, 0.3, 0.62);
effect('water', 0.57, t => {
  rush(t, 0, 0.45, 0.58, 0, true);
  for (let i = 0; i < 5; i++) sweep(t, 0.04 + i * 0.06, 0.16, 155 + i * 85, 450 + i * 40, 0.09, (i - 2) * 0.17);
}, 0.22, 0.62);
effect('arcane', 0.65, t => {
  sweep(t, 0, 0.38, 190, 510, 0.23, 0, 0.28);
  sweep(t, 0.02, 0.38, 295, 765, 0.11, -0.23, 0.25);
  [76, 80, 83].forEach((pitch, i) => note(t, 0.12 + i * 0.05, 0.39, pitch, 0.15, i * 0.2 - 0.2, 'bell'));
}, 0.3, 0.65);
effect('nature', 0.55, t => {
  rush(t, 0.015, 0.31, 0.26, 0.15);
  [69, 74, 77].forEach((pitch, i) => note(t, i * 0.06, 0.36, pitch, 0.15, i * 0.3 - 0.3, 'harp'));
  sweep(t, 0, 0.3, 230, 180, 0.16, -0.12);
}, 0.25, 0.6);
effect('slam', 0.75, t => {
  drum(t, 0, 0.75, 0);
  sweep(t, 0, 0.41, 92, 38, 0.71, 0, 0.3);
  rush(t, 0, 0.26, 0.61, 0, true);
  drum(t, 0.095, 0.25, -0.3);
  drum(t, 0.15, 0.2, 0.3);
}, 0.18, 0.85);
