/**
 * Opt-In Procedural Web Audio Fraud-Graph Control-Plane SOC Foley Engine
 *
 * Strictly zero external audio assets or CDN URLs ($0, 100% CSP-safe).
 * Muted by default (`enabled = false`): allocates ZERO AudioContext until explicit user opt-in.
 * Synthesizes domain-authentic anti-fraud risk control-plane acoustics:
 *  - Quiet Tier-1 SOC command-desk ambient room bed (low-passed noise floor + 64/128 Hz console hum)
 *  - Crisp transaction-graph hop ticks (bandpass relay impulse + high-precision sine transient)
 *  - High-risk mule-ring / contradiction warning pulse (controlled low-passed dual-tone radar)
 *  - Policy gate verification cadence (precision rule-weight ascending pulses)
 *  - Clean decision-cleared harmonic chime (Ed25519 attestation major-7th glass triad)
 *
 * Auto-silences immediately on `tvt:pause-bg-webgl`, `document.hidden`, Docs drawer open,
 * or `dispose()`, with a safe no-op fallback when Web Audio API is unavailable.
 */

import type { LivingPhaseId } from '../engine/livingWorldDirector';

export type FoleyCueKind =
  | 'graph_hop'
  | 'mule_ring_warning'
  | 'policy_adjudicate'
  | 'decision_cleared';

export interface VerdictAudioFoleyState {
  supported: boolean;
  enabled: boolean;
  paused: boolean;
  contextCreated: boolean;
  lastCue: FoleyCueKind | null;
  cueCount: number;
}

export interface VerdictAudioFoleyOptions {
  audioContextCtor?: (new () => AudioContext) | null;
  masterVolume?: number;
}

export interface VerdictAudioFoleyEngine {
  isSupported(): boolean;
  isEnabled(): boolean;
  isPaused(): boolean;
  getState(): VerdictAudioFoleyState;
  setEnabled(nextEnabled: boolean): boolean;
  toggle(): boolean;
  setPaused(paused: boolean): void;
  playGraphHopTick(pitchScale?: number): boolean;
  playMuleRingWarningPulse(): boolean;
  playPolicyAdjudicateCue(): boolean;
  playDecisionClearedChime(): boolean;
  playPhaseTransition(phase: LivingPhaseId): boolean;
  dispose(): void;
}

interface WebkitAudioWindow {
  AudioContext?: new () => AudioContext;
  webkitAudioContext?: new () => AudioContext;
}

function resolveDefaultAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as WebkitAudioWindow;
  return win.AudioContext ?? win.webkitAudioContext ?? null;
}

function createSoftNoiseBuffer(ctx: AudioContext, durationSec = 2.0): AudioBuffer | null {
  if (typeof ctx.createBuffer !== 'function') return null;
  const sampleRate = Math.max(8000, ctx.sampleRate || 44100);
  const frameCount = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < frameCount; i += 1) {
    // Deterministic pseudo-white seed for CSP/test reproducibility, integrated into warm brown noise
    const s = Math.sin((i + 1) * 12.9898) * 43758.5453;
    const white = (s - Math.floor(s)) * 2 - 1;
    last = (last + 0.03 * white) / 1.03;
    // Gentle cosine crossfade near boundaries for seamless looping
    const edge = Math.min(i, frameCount - 1 - i);
    const fade = edge < 256 ? edge / 256 : 1;
    data[i] = last * 2.4 * fade;
  }
  return buffer;
}

export function createVerdictAudioFoley(
  options: VerdictAudioFoleyOptions = {}
): VerdictAudioFoleyEngine {
  const ctor =
    options.audioContextCtor !== undefined
      ? options.audioContextCtor
      : resolveDefaultAudioContextCtor();
  const masterVolume = Math.min(0.45, Math.max(0.05, options.masterVolume ?? 0.24));

  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let bedGain: GainNode | null = null;
  let bedNoiseSource: AudioBufferSourceNode | null = null;
  let bedHumOsc: OscillatorNode | null = null;
  let bedHarmonicOsc: OscillatorNode | null = null;
  let bedNodesStarted = false;

  let enabled = false;
  let paused = false;
  let disposed = false;
  let lastHopMs = 0;
  let lastCue: FoleyCueKind | null = null;
  let cueCount = 0;
  const activeTimers = new Set<ReturnType<typeof setTimeout>>();

  const clearTimers = () => {
    for (const tid of activeTimers) {
      clearTimeout(tid);
    }
    activeTimers.clear();
  };

  const scheduleSafe = (fn: () => void, delayMs: number) => {
    const tid = setTimeout(() => {
      activeTimers.delete(tid);
      if (!disposed && enabled && !paused && ctx) {
        fn();
      }
    }, delayMs);
    activeTimers.add(tid);
  };

  const setGainSmooth = (node: GainNode | null, target: number, tauSec: number) => {
    if (!node || !ctx) return;
    const now = ctx.currentTime;
    const safeTarget = Math.max(0.0001, target);
    try {
      node.gain.cancelScheduledValues(now);
      if (typeof node.gain.setTargetAtTime === 'function') {
        node.gain.setTargetAtTime(safeTarget, now, tauSec);
      } else {
        node.gain.setValueAtTime(safeTarget, now);
      }
    } catch {
      // Ignore audio param timing edge cases during teardown
    }
  };

  const ensureContext = (): boolean => {
    if (disposed || !ctor) return false;
    if (ctx) return true;
    try {
      const nextCtx = new ctor();
      const mGain = nextCtx.createGain();
      mGain.gain.setValueAtTime(0.0001, nextCtx.currentTime);
      mGain.connect(nextCtx.destination);

      const bGain = nextCtx.createGain();
      bGain.gain.setValueAtTime(0.0001, nextCtx.currentTime);
      bGain.connect(mGain);

      ctx = nextCtx;
      masterGain = mGain;
      bedGain = bGain;
      return true;
    } catch {
      ctx = null;
      masterGain = null;
      bedGain = null;
      return false;
    }
  };

  const startCommandDeskRoomBed = () => {
    if (!ctx || !bedGain || bedNodesStarted) return;
    try {
      const now = ctx.currentTime;
      const bedFilter = ctx.createBiquadFilter();
      bedFilter.type = 'lowpass';
      bedFilter.frequency.setValueAtTime(220, now);
      bedFilter.Q.setValueAtTime(0.7, now);
      bedFilter.connect(bedGain);

      const noiseBuf = createSoftNoiseBuffer(ctx, 2.0);
      if (noiseBuf && typeof ctx.createBufferSource === 'function') {
        const noiseSrc = ctx.createBufferSource();
        noiseSrc.buffer = noiseBuf;
        noiseSrc.loop = true;
        const noiseTrim = ctx.createGain();
        noiseTrim.gain.setValueAtTime(0.32, now);
        noiseSrc.connect(noiseTrim);
        noiseTrim.connect(bedFilter);
        noiseSrc.start(now);
        bedNoiseSource = noiseSrc;
      }

      // Ultra-subtle 64 Hz + 128 Hz SOC desk ventilation / console floor
      const hum = ctx.createOscillator();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(64, now);
      const humTrim = ctx.createGain();
      humTrim.gain.setValueAtTime(0.18, now);
      hum.connect(humTrim);
      humTrim.connect(bedFilter);
      hum.start(now);
      bedHumOsc = hum;

      const harmonic = ctx.createOscillator();
      harmonic.type = 'sine';
      harmonic.frequency.setValueAtTime(128, now);
      const harmonicTrim = ctx.createGain();
      harmonicTrim.gain.setValueAtTime(0.06, now);
      harmonic.connect(harmonicTrim);
      harmonicTrim.connect(bedFilter);
      harmonic.start(now);
      bedHarmonicOsc = harmonic;

      bedNodesStarted = true;
    } catch {
      // Safe fallback if mock context omits optional filter/buffer nodes
    }
  };

  const syncGainAndSuspend = () => {
    if (!ctx || !masterGain || !bedGain) return;
    const audible = enabled && !paused && !disposed;
    if (audible) {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => {});
      }
      startCommandDeskRoomBed();
      setGainSmooth(masterGain, masterVolume, 0.045);
      setGainSmooth(bedGain, 0.065, 0.14);
    } else {
      clearTimers();
      setGainSmooth(bedGain, 0.0001, 0.02);
      setGainSmooth(masterGain, 0.0001, 0.02);
      if (ctx.state === 'running' && typeof ctx.suspend === 'function') {
        void ctx.suspend().catch(() => {});
      }
    }
  };

  const canEmitCue = (): boolean => {
    return !disposed && enabled && !paused && Boolean(ctx) && Boolean(masterGain);
  };

  const triggerTone = (
    freqStart: number,
    freqEnd: number,
    durationSec: number,
    peakGain: number,
    wave: OscillatorType,
    delaySec = 0,
    filterHz?: number
  ) => {
    if (!ctx || !masterGain) return;
    try {
      const t0 = ctx.currentTime + delaySec;
      const t1 = t0 + durationSec;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(freqStart, t0);
      if (freqEnd !== freqStart && typeof osc.frequency.exponentialRampToValueAtTime === 'function') {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t1);
      }

      env.gain.setValueAtTime(0.0001, t0);
      if (typeof env.gain.exponentialRampToValueAtTime === 'function') {
        env.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), t0 + Math.min(0.012, durationSec * 0.25));
        env.gain.exponentialRampToValueAtTime(0.0001, t1);
      } else {
        env.gain.setValueAtTime(peakGain, t0);
      }

      if (filterHz && typeof ctx.createBiquadFilter === 'function') {
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(filterHz, t0);
        osc.connect(flt);
        flt.connect(env);
      } else {
        osc.connect(env);
      }

      env.connect(masterGain);
      osc.start(t0);
      osc.stop(t1 + 0.015);
    } catch {
      // Never throw on Web Audio scheduling edge cases
    }
  };

  const playGraphHopTick = (pitchScale = 1.0): boolean => {
    if (!canEmitCue()) return false;
    const nowMs = Date.now();
    if (nowMs - lastHopMs < 110) return false;
    lastHopMs = nowMs;

    const scale = Math.min(1.5, Math.max(0.7, pitchScale));
    // Crisp transaction-graph relay tick + harmonic verification ping
    triggerTone(1240 * scale, 1680 * scale, 0.036, 0.14, 'sine', 0);
    triggerTone(2480 * scale, 1960 * scale, 0.022, 0.055, 'triangle', 0.008, 3200);
    lastCue = 'graph_hop';
    cueCount += 1;
    return true;
  };

  const playMuleRingWarningPulse = (): boolean => {
    if (!canEmitCue()) return false;
    // Domain-authentic anti-fraud mule-ring / contradiction flag dual-pulse radar
    triggerTone(440, 311.13, 0.14, 0.19, 'triangle', 0, 1250);
    triggerTone(220, 155.56, 0.16, 0.11, 'sine', 0.01);
    scheduleSafe(() => {
      triggerTone(466.16, 311.13, 0.17, 0.16, 'triangle', 0, 1180);
      triggerTone(233.08, 155.56, 0.19, 0.09, 'sine', 0.01);
    }, 155);
    lastCue = 'mule_ring_warning';
    cueCount += 1;
    return true;
  };

  const playPolicyAdjudicateCue = (): boolean => {
    if (!canEmitCue()) return false;
    // Precision rule-predicate cadence (6/6 rules check)
    triggerTone(659.25, 783.99, 0.065, 0.12, 'sine', 0);
    triggerTone(880.0, 987.77, 0.085, 0.12, 'sine', 0.075);
    triggerTone(1174.66, 1318.51, 0.09, 0.085, 'triangle', 0.15, 2800);
    lastCue = 'policy_adjudicate';
    cueCount += 1;
    return true;
  };

  const playDecisionClearedChime = (): boolean => {
    if (!canEmitCue()) return false;
    // Clean Ed25519 cryptographic attestation harmonic triad (C5 - E5 - G5 - B5)
    triggerTone(523.25, 523.25, 0.28, 0.15, 'sine', 0);
    triggerTone(659.25, 659.25, 0.30, 0.13, 'sine', 0.055);
    triggerTone(783.99, 783.99, 0.34, 0.13, 'sine', 0.11);
    triggerTone(987.77, 1046.5, 0.38, 0.10, 'triangle', 0.165, 2900);
    lastCue = 'decision_cleared';
    cueCount += 1;
    return true;
  };

  const playPhaseTransition = (phase: LivingPhaseId): boolean => {
    if (!canEmitCue()) return false;
    if (phase === 'contradiction_probe') {
      return playMuleRingWarningPulse();
    }
    if (phase === 'policy_adjudicate') {
      return playPolicyAdjudicateCue();
    }
    if (phase === 'signed_verdict') {
      return playDecisionClearedChime();
    }
    // claim_ingest
    const emitted = playGraphHopTick(1.0);
    if (emitted) {
      scheduleSafe(() => {
        triggerTone(1480, 1860, 0.04, 0.11, 'sine', 0);
      }, 125);
    }
    return emitted;
  };

  const setEnabled = (nextEnabled: boolean): boolean => {
    if (disposed) return false;
    if (!nextEnabled) {
      enabled = false;
      syncGainAndSuspend();
      return false;
    }
    if (!ensureContext()) {
      enabled = false;
      return false;
    }
    enabled = true;
    syncGainAndSuspend();
    if (!paused) {
      // Subtle confirmation tick so user immediately hears opt-in activation
      playGraphHopTick(1.08);
    }
    return true;
  };

  const toggle = (): boolean => setEnabled(!enabled);

  const setPaused = (nextPaused: boolean): void => {
    if (disposed || paused === nextPaused) return;
    paused = nextPaused;
    syncGainAndSuspend();
  };

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    enabled = false;
    paused = true;
    clearTimers();
    try {
      bedNoiseSource?.stop();
      bedNoiseSource?.disconnect();
    } catch {
      // ignore already stopped
    }
    try {
      bedHumOsc?.stop();
      bedHumOsc?.disconnect();
    } catch {
      // ignore already stopped
    }
    try {
      bedHarmonicOsc?.stop();
      bedHarmonicOsc?.disconnect();
    } catch {
      // ignore already stopped
    }
    try {
      bedGain?.disconnect();
      masterGain?.disconnect();
    } catch {
      // ignore
    }
    if (ctx && typeof ctx.close === 'function') {
      void ctx.close().catch(() => {});
    }
    bedNoiseSource = null;
    bedHumOsc = null;
    bedHarmonicOsc = null;
    bedGain = null;
    masterGain = null;
    ctx = null;
    bedNodesStarted = false;
  };

  return {
    isSupported: () => Boolean(ctor),
    isEnabled: () => enabled,
    isPaused: () => paused,
    getState: () => ({
      supported: Boolean(ctor),
      enabled,
      paused,
      contextCreated: ctx !== null,
      lastCue,
      cueCount,
    }),
    setEnabled,
    toggle,
    setPaused,
    playGraphHopTick,
    playMuleRingWarningPulse,
    playPolicyAdjudicateCue,
    playDecisionClearedChime,
    playPhaseTransition,
    dispose,
  };
}
