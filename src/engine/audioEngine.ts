// Procedural Web Audio API comedy slice-of-life piano score, discrete foley SFX,
// and synchronized user Voice Over mixing for Lima Menit Lagi (63s).

import {
  ALL_DIALOG_CUES,
  NarrativeBeat,
  STORYBOARD_SCENES,
  VIDEO_SPECS,
} from '../data/storyboard';

export interface VoiceOverSliceCue {
  sceneId: number;
  videoStart: number;
  srcStart: number;
  srcEnd: number;
}

export interface VoiceOverSyncPlan {
  mode: 'segmented' | 'timeline';
  sliceCues: VoiceOverSliceCue[];
  narrativeBeats: NarrativeBeat[];
}

interface ScheduledNote {
  time: number;
  midi: number;
  duration: number;
  velocity: number;
}

type SfxType =
  | 'alarm_ring'
  | 'blanket_rustle'
  | 'time_whoosh'
  | 'shock_gasp'
  | 'brush_scrub'
  | 'water_splash'
  | 'footstep'
  | 'stop_screech'
  | 'bus_depart'
  | 'lamp_click'
  | 'notif_ding'
  | 'clock_jump';

interface ScheduledSfx {
  time: number;
  type: SfxType;
  gain?: number;
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Curated 63-second lighthearted comedy score (C major -> fast chase -> melancholic bus -> warm night -> abrupt freeze!)
const PIANO_SCORE: ScheduledNote[] = [
  // Scene 01 (0-7s): Light sleepy morning pluck
  { time: 0.3, midi: 60, duration: 0.5, velocity: 0.28 },
  { time: 1.0, midi: 64, duration: 0.45, velocity: 0.26 },
  { time: 1.7, midi: 67, duration: 0.55, velocity: 0.30 },
  { time: 2.6, midi: 64, duration: 0.5, velocity: 0.24 },
  { time: 3.5, midi: 69, duration: 0.6, velocity: 0.28 },
  { time: 4.5, midi: 67, duration: 0.7, velocity: 0.26 },
  { time: 5.7, midi: 64, duration: 0.8, velocity: 0.24 },

  // Scene 02 (7-13s): Rising whimsical snooze loop
  { time: 7.2, midi: 62, duration: 0.45, velocity: 0.28 },
  { time: 7.9, midi: 65, duration: 0.45, velocity: 0.30 },
  { time: 8.6, midi: 69, duration: 0.45, velocity: 0.30 },
  { time: 9.4, midi: 67, duration: 0.5, velocity: 0.32 },
  { time: 10.3, midi: 71, duration: 0.5, velocity: 0.34 },
  { time: 11.4, midi: 72, duration: 0.65, velocity: 0.36 },

  // Scene 03 (13-20s): Panic jump!
  { time: 15.2, midi: 76, duration: 0.25, velocity: 0.44 },
  { time: 15.6, midi: 79, duration: 0.25, velocity: 0.44 },
  { time: 16.0, midi: 72, duration: 0.25, velocity: 0.42 },
  { time: 16.4, midi: 74, duration: 0.25, velocity: 0.42 },
  { time: 16.8, midi: 76, duration: 0.3, velocity: 0.44 },
  { time: 17.6, midi: 79, duration: 0.3, velocity: 0.46 },
  { time: 18.4, midi: 81, duration: 0.35, velocity: 0.44 },

  // Scene 04 (20-29s): Fast comedic morning chaos
  { time: 20.2, midi: 67, duration: 0.22, velocity: 0.38 },
  { time: 20.7, midi: 72, duration: 0.22, velocity: 0.40 },
  { time: 21.2, midi: 74, duration: 0.22, velocity: 0.40 },
  { time: 21.7, midi: 76, duration: 0.22, velocity: 0.42 },
  { time: 22.3, midi: 74, duration: 0.22, velocity: 0.38 },
  { time: 22.9, midi: 72, duration: 0.22, velocity: 0.40 },
  { time: 23.6, midi: 69, duration: 0.24, velocity: 0.40 },
  { time: 24.3, midi: 72, duration: 0.24, velocity: 0.42 },
  { time: 25.0, midi: 74, duration: 0.24, velocity: 0.42 },
  { time: 25.7, midi: 76, duration: 0.26, velocity: 0.44 },
  { time: 26.5, midi: 79, duration: 0.28, velocity: 0.44 },
  { time: 27.4, midi: 76, duration: 0.28, velocity: 0.40 },
  { time: 28.2, midi: 74, duration: 0.28, velocity: 0.40 },

  // Scene 05 (29-36s): Oops! Forgot wallet!
  { time: 29.3, midi: 72, duration: 0.25, velocity: 0.38 },
  { time: 29.9, midi: 76, duration: 0.25, velocity: 0.40 },
  { time: 30.5, midi: 79, duration: 0.28, velocity: 0.42 },
  { time: 31.8, midi: 74, duration: 0.24, velocity: 0.40 },
  { time: 32.3, midi: 76, duration: 0.24, velocity: 0.42 },
  { time: 32.8, midi: 79, duration: 0.24, velocity: 0.42 },
  { time: 33.4, midi: 81, duration: 0.3, velocity: 0.44 },
  { time: 34.4, midi: 76, duration: 0.35, velocity: 0.38 },

  // Scene 06 (36-44s): Missed the bus — comedic melancholic slow-down
  { time: 36.2, midi: 64, duration: 0.32, velocity: 0.36 },
  { time: 36.9, midi: 67, duration: 0.35, velocity: 0.36 },
  { time: 37.8, midi: 65, duration: 0.7, velocity: 0.34 },
  { time: 38.9, midi: 64, duration: 0.85, velocity: 0.32 },
  { time: 40.2, midi: 60, duration: 1.2, velocity: 0.30 },
  { time: 41.8, midi: 57, duration: 1.5, velocity: 0.28 },

  // Scene 07 (44-52s): Gentle warm night reflection piano
  { time: 44.3, midi: 53, duration: 1.6, velocity: 0.26 },
  { time: 45.2, midi: 60, duration: 1.3, velocity: 0.28 },
  { time: 46.2, midi: 64, duration: 1.3, velocity: 0.28 },
  { time: 47.4, midi: 55, duration: 1.6, velocity: 0.26 },
  { time: 48.5, midi: 62, duration: 1.3, velocity: 0.28 },
  { time: 49.6, midi: 67, duration: 1.4, velocity: 0.30 },
  { time: 50.8, midi: 60, duration: 1.5, velocity: 0.26 },

  // Scene 08 (52-63s): Proud cheerful morning -> sudden freeze at 07:10!
  { time: 52.3, midi: 60, duration: 0.4, velocity: 0.34 },
  { time: 52.8, midi: 64, duration: 0.4, velocity: 0.34 },
  { time: 53.3, midi: 67, duration: 0.4, velocity: 0.36 },
  { time: 54.0, midi: 72, duration: 0.5, velocity: 0.38 },
  { time: 55.1, midi: 76, duration: 0.45, velocity: 0.36 },
  // Sudden punchline chord after 07:10 reveal
  { time: 60.4, midi: 60, duration: 1.8, velocity: 0.30 },
  { time: 60.6, midi: 64, duration: 1.7, velocity: 0.28 },
  { time: 60.8, midi: 67, duration: 1.6, velocity: 0.28 },
];

const SFX_CUES: ScheduledSfx[] = [
  { time: 0.4, type: 'alarm_ring', gain: 0.26 },
  { time: 1.8, type: 'alarm_ring', gain: 0.24 },
  { time: 4.1, type: 'blanket_rustle', gain: 0.22 },
  { time: 7.3, type: 'alarm_ring', gain: 0.26 },
  { time: 9.2, type: 'time_whoosh', gain: 0.26 },
  { time: 13.4, type: 'shock_gasp', gain: 0.34 },
  { time: 20.5, type: 'brush_scrub', gain: 0.22 },
  { time: 21.8, type: 'water_splash', gain: 0.24 },
  { time: 25.0, type: 'footstep', gain: 0.20 },
  { time: 25.4, type: 'footstep', gain: 0.20 },
  { time: 25.8, type: 'footstep', gain: 0.20 },
  { time: 30.8, type: 'stop_screech', gain: 0.28 },
  { time: 32.0, type: 'footstep', gain: 0.20 },
  { time: 32.4, type: 'footstep', gain: 0.20 },
  { time: 37.0, type: 'bus_depart', gain: 0.30 },
  { time: 50.4, type: 'lamp_click', gain: 0.28 },
  { time: 52.3, type: 'alarm_ring', gain: 0.22 },
  { time: 54.2, type: 'notif_ding', gain: 0.30 },
  { time: 56.2, type: 'clock_jump', gain: 0.34 },
];

function createPinkNoiseBuffer(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.14;
  }
  return buffer;
}

function schedulePianoNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  startAt: number,
  midi: number,
  duration: number,
  velocity: number,
  _songTime?: number
): void {
  const freq = midiToFreq(midi);
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startAt);
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, startAt);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(Math.min(2800, freq * 5), startAt);
  filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 1.8), startAt + duration);

  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.linearRampToValueAtTime(velocity * 0.42, startAt + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration + 0.12);

  osc.connect(filter);
  const overGain = ctx.createGain();
  overGain.gain.setValueAtTime(0.22, startAt);
  osc2.connect(overGain);
  overGain.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc.start(startAt);
  osc2.start(startAt);
  osc.stop(startAt + duration + 0.16);
  osc2.stop(startAt + duration + 0.16);
}

function scheduleSfx(
  ctx: BaseAudioContext,
  dest: AudioNode,
  noiseBuffer: AudioBuffer,
  startAt: number,
  type: SfxType,
  level = 0.3
): void {
  if (type === 'alarm_ring') {
    for (let i = 0; i < 4; i++) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      const t0 = startAt + i * 0.13;
      osc.frequency.setValueAtTime(i % 2 === 0 ? 1180 : 940, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(level * 0.16, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.1);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.11);
    }
    return;
  }

  if (type === 'notif_ding') {
    [1046.5, 1318.5].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const t0 = startAt + idx * 0.12;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(level * 0.34, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.45);
      osc.connect(g);
      g.connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.48);
    });
    return;
  }

  if (type === 'shock_gasp' || type === 'clock_jump' || type === 'stop_screech') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(type === 'stop_screech' ? 920 : 280, startAt);
    osc.frequency.exponentialRampToValueAtTime(
      type === 'stop_screech' ? 240 : 880,
      startAt + 0.28
    );
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(1400, startAt);
    g.gain.setValueAtTime(0.0001, startAt);
    g.gain.linearRampToValueAtTime(level * 0.28, startAt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.32);
    osc.connect(flt);
    flt.connect(g);
    g.connect(dest);
    osc.start(startAt);
    osc.stop(startAt + 0.35);
    return;
  }

  if (type === 'lamp_click' || type === 'footstep') {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(type === 'lamp_click' ? 1400 : 140, startAt);
    osc.frequency.exponentialRampToValueAtTime(type === 'lamp_click' ? 320 : 52, startAt + 0.07);
    g.gain.setValueAtTime(level * 0.35, startAt);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.08);
    osc.connect(g);
    g.connect(dest);
    osc.start(startAt);
    osc.stop(startAt + 0.09);
    return;
  }

  // Noise-based foley: blanket_rustle, time_whoosh, brush_scrub, water_splash, bus_depart
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const flt = ctx.createBiquadFilter();
  flt.type = 'bandpass';
  const dur =
    type === 'bus_depart' ? 1.8 : type === 'water_splash' ? 0.9 : type === 'time_whoosh' ? 0.75 : 0.45;
  flt.frequency.setValueAtTime(
    type === 'bus_depart' ? 190 : type === 'water_splash' ? 1800 : 900,
    startAt
  );
  if (type === 'time_whoosh') {
    flt.frequency.exponentialRampToValueAtTime(2200, startAt + dur);
  }
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(level * 0.35, startAt + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
  src.connect(flt);
  flt.connect(g);
  g.connect(dest);
  src.start(startAt);
  src.stop(startAt + dur + 0.05);
}

function scheduleDialogSlice(
  ctx: BaseAudioContext,
  dest: AudioNode,
  buffer: AudioBuffer,
  when: number,
  srcStart: number,
  duration: number
): AudioBufferSourceNode | null {
  const safeStart = Math.max(0, Math.min(buffer.duration - 0.02, srcStart));
  const safeDur = Math.max(0.02, Math.min(duration, buffer.duration - safeStart));
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.connect(dest);
  src.start(when, safeStart, safeDur);
  return src;
}

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const arrayBuffer = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    void ctx.close();
  }
}

export async function decodeAudioFromUrl(url: string): Promise<AudioBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Gagal memuat audio (${res.status})`);
  const arrayBuffer = await res.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    void ctx.close();
  }
}

export function analyzeVoiceOverBuffer(buffer: AudioBuffer): VoiceOverSyncPlan {
  const totalDur = buffer.duration;
  const allBeats = STORYBOARD_SCENES.flatMap((s) => s.narrativeBeats);
  if (totalDur >= VIDEO_SPECS.duration - 6) {
    return {
      mode: 'timeline',
      sliceCues: [],
      narrativeBeats: allBeats,
    };
  }
  const count = STORYBOARD_SCENES.length;
  const chunkDur = totalDur / count;
  const sliceCues: VoiceOverSliceCue[] = STORYBOARD_SCENES.map((scene, idx) => ({
    sceneId: scene.id,
    videoStart: scene.narratorStart,
    srcStart: idx * chunkDur,
    srcEnd: Math.min(totalDur, (idx + 1) * chunkDur),
  }));
  return {
    mode: 'segmented',
    sliceCues,
    narrativeBeats: allBeats,
  };
}

export async function renderOfflineAudioMix(options: {
  duration?: number;
  sampleRate?: number;
  includeMusicSfx: boolean;
  voiceOverBuffer?: AudioBuffer | null;
  includeVoiceOver?: boolean;
  voiceOverPlan?: VoiceOverSyncPlan | null;
  dialogVoBuffer?: AudioBuffer | null;
  includeDialogVo?: boolean;
}): Promise<AudioBuffer> {
  const sampleRate = options.sampleRate ?? 44100;
  const duration = options.duration ?? VIDEO_SPECS.duration;
  const length = Math.ceil(duration * sampleRate);
  const offline = new OfflineAudioContext(2, length, sampleRate);
  const noiseBuffer = createPinkNoiseBuffer(offline, 2.2);

  if (options.includeMusicSfx) {
    const musicGain = offline.createGain();
    const hasVo = Boolean(options.voiceOverBuffer && options.includeVoiceOver);
    musicGain.gain.setValueAtTime(hasVo ? 0.34 : 0.72, 0);
    musicGain.connect(offline.destination);

    PIANO_SCORE.forEach((n) => {
      schedulePianoNote(offline, musicGain, n.time, n.midi, n.duration, n.velocity, n.time);
    });
    SFX_CUES.forEach((s) => {
      scheduleSfx(offline, musicGain, noiseBuffer, s.time, s.type, s.gain ?? 0.3);
    });
  }

  if (options.voiceOverBuffer && options.includeVoiceOver) {
    const voGain = offline.createGain();
    voGain.gain.setValueAtTime(1.0, 0);
    voGain.connect(offline.destination);
    const plan = options.voiceOverPlan;
    if (plan?.mode === 'segmented' && plan.sliceCues.length > 0) {
      plan.sliceCues.forEach((cue) => {
        scheduleDialogSlice(
          offline,
          voGain,
          options.voiceOverBuffer!,
          cue.videoStart,
          cue.srcStart,
          cue.srcEnd - cue.srcStart
        );
      });
    } else {
      const src = offline.createBufferSource();
      src.buffer = options.voiceOverBuffer;
      src.connect(voGain);
      src.start(0);
    }
  }

  if (options.dialogVoBuffer && options.includeDialogVo) {
    const dGain = offline.createGain();
    dGain.gain.setValueAtTime(1.05, 0);
    dGain.connect(offline.destination);
    ALL_DIALOG_CUES.forEach((cue) => {
      scheduleDialogSlice(
        offline,
        dGain,
        options.dialogVoBuffer!,
        cue.audioStart,
        cue.srcStart,
        cue.srcEnd - cue.srcStart
      );
    });
  }

  return await offline.startRendering();
}

export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export class StoryboardAudioEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private voGain: GainNode | null = null;
  private dialogGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private voiceOverBuffer: AudioBuffer | null = null;
  private voiceOverPlan: VoiceOverSyncPlan | null = null;
  private dialogVoBuffer: AudioBuffer | null = null;
  private voSource: AudioBufferSourceNode | null = null;
  private activeVoSources = new Set<AudioBufferSourceNode>();
  private activeDialogSources = new Set<AudioBufferSourceNode>();
  private triggeredNotes = new Set<number>();
  private triggeredSfx = new Set<number>();
  private triggeredDialogs = new Set<number>();
  private triggeredVoSlices = new Set<number>();
  private muted = false;
  private voMuted = false;
  private dialogMuted = false;
  private isPlaying = false;

  private getMusicTargetGain(): number {
    if (this.muted) return 0;
    const hasActiveVoice =
      (Boolean(this.voiceOverBuffer) && !this.voMuted) ||
      (Boolean(this.dialogVoBuffer) && !this.dialogMuted);
    return hasActiveVoice ? 0.34 : 0.72;
  }

  private ensureContext(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.voGain = this.ctx.createGain();
      this.dialogGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(this.getMusicTargetGain(), this.ctx.currentTime);
      this.voGain.gain.setValueAtTime(this.voMuted ? 0 : 1, this.ctx.currentTime);
      this.dialogGain.gain.setValueAtTime(this.dialogMuted ? 0 : 1.05, this.ctx.currentTime);
      this.musicGain.connect(this.ctx.destination);
      this.voGain.connect(this.ctx.destination);
      this.dialogGain.connect(this.ctx.destination);
      this.noiseBuffer = createPinkNoiseBuffer(this.ctx, 2.2);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.getMusicTargetGain(), this.ctx.currentTime, 0.04);
    }
  }

  public setVoiceOverBuffer(
    buffer: AudioBuffer | null,
    currentTime = 0,
    plan: VoiceOverSyncPlan | null = null
  ): void {
    this.voiceOverBuffer = buffer;
    this.voiceOverPlan = plan;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.getMusicTargetGain(), this.ctx.currentTime, 0.04);
    }
    if (this.isPlaying && buffer) {
      this.startVoiceOverAt(currentTime);
    } else if (!buffer) {
      this.stopVoiceOver();
    }
  }

  public setVoiceOverMuted(muted: boolean): void {
    this.voMuted = muted;
    if (this.voGain && this.ctx) {
      this.voGain.gain.setTargetAtTime(muted ? 0 : 1, this.ctx.currentTime, 0.04);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.getMusicTargetGain(), this.ctx.currentTime, 0.04);
    }
  }

  public setDialogVoBuffer(buffer: AudioBuffer | null, currentTime = 0): void {
    this.dialogVoBuffer = buffer;
    if (!buffer) {
      this.stopDialogSources();
    } else if (this.isPlaying) {
      this.syncDialogCuesAt(currentTime);
    }
  }

  public setDialogVoMuted(muted: boolean): void {
    this.dialogMuted = muted;
    if (this.dialogGain && this.ctx) {
      this.dialogGain.gain.setTargetAtTime(muted ? 0 : 1.05, this.ctx.currentTime, 0.04);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.getMusicTargetGain(), this.ctx.currentTime, 0.04);
    }
  }

  private startVoiceOverAt(atTime: number): void {
    this.stopVoiceOver();
    this.triggeredVoSlices.clear();
    if (!this.ctx || !this.voGain || !this.voiceOverBuffer) return;

    const plan = this.voiceOverPlan;
    if (plan && plan.mode === 'segmented' && plan.sliceCues.length > 0) {
      const now = this.ctx.currentTime;
      plan.sliceCues.forEach((cue, idx) => {
        const clipLen = cue.srcEnd - cue.srcStart;
        const cueEnd = cue.videoStart + clipLen;
        if (cueEnd <= atTime + 0.03) {
          this.triggeredVoSlices.add(idx);
        } else if (cue.videoStart <= atTime && atTime < cueEnd) {
          this.triggeredVoSlices.add(idx);
          const offset = atTime - cue.videoStart;
          const src = scheduleDialogSlice(
            this.ctx!,
            this.voGain!,
            this.voiceOverBuffer!,
            now,
            cue.srcStart + offset,
            clipLen - offset
          );
          if (src) {
            this.activeVoSources.add(src);
            src.onended = () => this.activeVoSources.delete(src);
          }
        }
      });
      return;
    }

    if (atTime >= this.voiceOverBuffer.duration) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.voiceOverBuffer;
    src.connect(this.voGain);
    src.start(0, Math.max(0, atTime));
    this.voSource = src;
  }

  private stopVoiceOver(): void {
    if (this.voSource) {
      try {
        this.voSource.stop();
      } catch {
        // ignore
      }
      this.voSource.disconnect();
      this.voSource = null;
    }
    this.activeVoSources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
      src.disconnect();
    });
    this.activeVoSources.clear();
  }

  private stopDialogSources(): void {
    this.activeDialogSources.forEach((src) => {
      try {
        src.stop();
      } catch {
        // ignore
      }
      src.disconnect();
    });
    this.activeDialogSources.clear();
  }

  private syncDialogCuesAt(atTime: number): void {
    this.stopDialogSources();
    this.triggeredDialogs.clear();
    if (!this.ctx || !this.dialogGain || !this.dialogVoBuffer) return;

    const now = this.ctx.currentTime;
    ALL_DIALOG_CUES.forEach((cue, idx) => {
      const clipLen = cue.srcEnd - cue.srcStart;
      const cueEnd = cue.audioStart + clipLen;
      if (cueEnd <= atTime + 0.03) {
        this.triggeredDialogs.add(idx);
      } else if (cue.audioStart <= atTime && atTime < cueEnd) {
        this.triggeredDialogs.add(idx);
        const offsetInClip = atTime - cue.audioStart;
        const src = scheduleDialogSlice(
          this.ctx!,
          this.dialogGain!,
          this.dialogVoBuffer!,
          now,
          cue.srcStart + offsetInClip,
          clipLen - offsetInClip
        );
        if (src) {
          this.activeDialogSources.add(src);
          src.onended = () => this.activeDialogSources.delete(src);
        }
      }
    });
  }

  public start(atTime: number): void {
    this.ensureContext();
    this.isPlaying = true;
    this.syncTriggersToTime(atTime);
    this.startVoiceOverAt(atTime);
    this.syncDialogCuesAt(atTime);
  }

  public pause(): void {
    this.isPlaying = false;
    this.stopVoiceOver();
    this.stopDialogSources();
  }

  public seek(atTime: number): void {
    this.syncTriggersToTime(atTime);
    if (this.isPlaying) {
      this.startVoiceOverAt(atTime);
      this.syncDialogCuesAt(atTime);
    } else {
      this.stopDialogSources();
    }
  }

  private syncTriggersToTime(atTime: number): void {
    this.triggeredNotes.clear();
    this.triggeredSfx.clear();
    this.triggeredDialogs.clear();
    this.triggeredVoSlices.clear();
    PIANO_SCORE.forEach((n, idx) => {
      if (n.time < atTime - 0.05) this.triggeredNotes.add(idx);
    });
    SFX_CUES.forEach((s, idx) => {
      if (s.time < atTime - 0.05) this.triggeredSfx.add(idx);
    });
    ALL_DIALOG_CUES.forEach((c, idx) => {
      if (c.audioStart < atTime - 0.05) this.triggeredDialogs.add(idx);
    });
    if (this.voiceOverPlan?.mode === 'segmented') {
      this.voiceOverPlan.sliceCues.forEach((c, idx) => {
        if (c.videoStart < atTime - 0.05) this.triggeredVoSlices.add(idx);
      });
    }
  }

  public update(currentTime: number): void {
    if (!this.isPlaying || !this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    PIANO_SCORE.forEach((note, idx) => {
      if (!this.triggeredNotes.has(idx) && note.time <= currentTime + 0.04) {
        this.triggeredNotes.add(idx);
        schedulePianoNote(
          this.ctx!,
          this.musicGain!,
          now,
          note.midi,
          note.duration,
          note.velocity,
          currentTime
        );
      }
    });

    SFX_CUES.forEach((sfx, idx) => {
      if (!this.triggeredSfx.has(idx) && sfx.time <= currentTime + 0.03) {
        this.triggeredSfx.add(idx);
        scheduleSfx(
          this.ctx!,
          this.musicGain!,
          this.noiseBuffer!,
          now,
          sfx.type,
          sfx.gain ?? 0.3
        );
      }
    });

    if (this.dialogVoBuffer && this.dialogGain) {
      ALL_DIALOG_CUES.forEach((cue, idx) => {
        if (!this.triggeredDialogs.has(idx) && cue.audioStart <= currentTime + 0.03) {
          this.triggeredDialogs.add(idx);
          const src = scheduleDialogSlice(
            this.ctx!,
            this.dialogGain!,
            this.dialogVoBuffer!,
            now,
            cue.srcStart,
            cue.srcEnd - cue.srcStart
          );
          if (src) {
            this.activeDialogSources.add(src);
            src.onended = () => this.activeDialogSources.delete(src);
          }
        }
      });
    }

    if (
      this.voiceOverBuffer &&
      this.voGain &&
      this.voiceOverPlan?.mode === 'segmented'
    ) {
      this.voiceOverPlan.sliceCues.forEach((cue, idx) => {
        if (!this.triggeredVoSlices.has(idx) && cue.videoStart <= currentTime + 0.03) {
          this.triggeredVoSlices.add(idx);
          const src = scheduleDialogSlice(
            this.ctx!,
            this.voGain!,
            this.voiceOverBuffer!,
            now,
            cue.srcStart,
            cue.srcEnd - cue.srcStart
          );
          if (src) {
            this.activeVoSources.add(src);
            src.onended = () => this.activeVoSources.delete(src);
          }
        }
      });
    }
  }

  public dispose(): void {
    this.pause();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
