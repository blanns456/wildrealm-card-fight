import { Injectable, OnDestroy, signal } from '@angular/core';

export type SoundEffect = 'select' | 'summon' | 'magic' | 'heal' | 'swing' | 'impact' | 'defeat' | 'turn' | 'victory' | 'loss' | 'fire' | 'ice' | 'water' | 'arcane' | 'nature' | 'slam';
type AudioAsset = SoundEffect | 'realm-theme';
type VolumeChannel = 'master' | 'music' | 'effects';

interface AudioSettings {
  master: number;
  music: number;
  effects: number;
  muted: boolean;
}

const DEFAULT_SETTINGS: AudioSettings = { master: 75, music: 45, effects: 75, muted: false };
const STORAGE_KEY = 'wildrealm.audio.v1';
const AUDIO_ASSETS: AudioAsset[] = ['realm-theme', 'select', 'summon', 'magic', 'heal', 'swing', 'impact', 'defeat', 'turn', 'victory', 'loss', 'fire', 'ice', 'water', 'arcane', 'nature', 'slam'];

function normalizedVolume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(Math.max(0, Math.min(100, value))) : fallback;
}

function readSettings(): AudioSettings {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Partial<AudioSettings> | null;
    return {
      master: normalizedVolume(stored?.master, DEFAULT_SETTINGS.master),
      music: normalizedVolume(stored?.music, DEFAULT_SETTINGS.music),
      effects: normalizedVolume(stored?.effects, DEFAULT_SETTINGS.effects),
      muted: stored?.muted === true
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

@Injectable({ providedIn: 'root' })
export class GameAudioService implements OnDestroy {
  private readonly preferences = signal(readSettings());
  readonly settings = this.preferences.asReadonly();
  private readonly files = new Map<AudioAsset, Promise<ArrayBuffer | null>>();
  private readonly decoded = new Map<AudioAsset, Promise<AudioBuffer | null>>();
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private effectsGain: GainNode | null = null;
  private music: AudioBufferSourceNode | null = null;
  private loadingMusic = false;

  constructor() {
    // Fetch the local files ahead of the first interaction to avoid delaying early sound effects.
    for (const asset of AUDIO_ASSETS) this.files.set(asset, this.fetchAudio(asset));
  }

  unlock(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.context) {
      try {
        this.context = new AudioContext();
        this.masterGain = this.context.createGain();
        this.musicGain = this.context.createGain();
        this.effectsGain = this.context.createGain();
        const limiter = this.context.createDynamicsCompressor();
        limiter.threshold.value = -5;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.15;
        this.musicGain.connect(this.masterGain);
        this.effectsGain.connect(this.masterGain);
        this.masterGain.connect(limiter).connect(this.context.destination);
        this.applyGains(true);
      } catch {
        return;
      }
    }
    if (this.context.state !== 'running') void this.context.resume().catch(() => undefined);
    if (!this.music && !this.loadingMusic) this.startMusic(this.context);
  }

  play(effect: SoundEffect): void {
    this.unlock();
    const context = this.context;
    const bus = this.effectsGain;
    const settings = this.settings();
    if (!context || !bus || settings.muted || !settings.master || !settings.effects) return;
    void this.loadBuffer(effect, context).then(buffer => {
      if (!buffer || this.context !== context || context.state === 'closed') return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(bus);
      source.addEventListener('ended', () => source.disconnect(), { once: true });
      source.start();
    });
  }

  setVolume(channel: VolumeChannel, value: number): void {
    this.preferences.update(settings => ({ ...settings, [channel]: normalizedVolume(value, settings[channel]) }));
    this.saveSettings();
  }

  toggleMute(): void {
    this.preferences.update(settings => ({ ...settings, muted: !settings.muted }));
    this.saveSettings();
  }

  resetSettings(): void {
    this.preferences.set({ ...DEFAULT_SETTINGS });
    this.saveSettings();
  }

  ngOnDestroy(): void {
    this.music?.stop();
    this.music = null;
    const context = this.context;
    this.context = null;
    if (context) void context.close().catch(() => undefined);
  }

  private startMusic(context: AudioContext): void {
    this.loadingMusic = true;
    void this.loadBuffer('realm-theme', context).then(buffer => {
      this.loadingMusic = false;
      if (!buffer || !this.musicGain || this.context !== context || context.state === 'closed') return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(this.musicGain);
      source.start();
      this.music = source;
    });
  }

  private fetchAudio(asset: AudioAsset): Promise<ArrayBuffer | null> {
    return fetch(`assets/audio/${asset}.wav`).then(response => response.ok ? response.arrayBuffer() : null).catch(() => null);
  }

  private loadBuffer(asset: AudioAsset, context: AudioContext): Promise<AudioBuffer | null> {
    const existing = this.decoded.get(asset);
    if (existing) return existing;
    const file = this.files.get(asset) ?? this.fetchAudio(asset);
    const decoded = file.then(bytes => bytes ? context.decodeAudioData(bytes.slice(0)) : null).catch(() => null);
    this.decoded.set(asset, decoded);
    void decoded.then(buffer => {
      if (!buffer) {
        this.decoded.delete(asset);
        this.files.delete(asset);
      }
    });
    return decoded;
  }

  private applyGains(immediate = false): void {
    if (!this.context || !this.masterGain || !this.musicGain || !this.effectsGain) return;
    const settings = this.settings();
    const values = [settings.muted ? 0 : settings.master / 100, settings.music / 100, settings.effects / 100];
    [this.masterGain, this.musicGain, this.effectsGain].forEach((node, index) => {
      if (immediate) node.gain.value = values[index];
      else node.gain.setTargetAtTime(values[index], this.context!.currentTime, 0.025);
    });
  }

  private saveSettings(): void {
    this.applyGains();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings()));
    } catch {
      // Volume controls still function when browser storage is unavailable.
    }
  }
}
