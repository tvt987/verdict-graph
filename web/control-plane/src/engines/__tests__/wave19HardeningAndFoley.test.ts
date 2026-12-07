import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { createVerdictAudioFoley } from '../verdictAudioFoley';
import { clampDevicePixelRatio } from '../../engine/wave9Smoothness';
import {
  computePageRankCentrality,
  propagateMultiHopTaint,
} from '../../engine/graphCentralityCore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../../..');
const SRC_ROOT = path.join(PROJECT_ROOT, 'src');

const EMOJI_AND_DINGBAT_REGEX = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const BACKDROP_FILTER_REGEX = /backdrop-filter|backdrop-blur|backdropFilter/i;

function collectProductionFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      collectProductionFiles(full, acc);
    } else if (/\.(ts|tsx|css|html)$/.test(entry.name)) {
      acc.push(full);
    }
  }
  return acc;
}

function createMockAudioContextClass() {
  const instances: MockAudioContext[] = [];

  class MockAudioParam {
    value = 0;
    setValueAtTime = vi.fn((v: number) => {
      this.value = v;
    });
    exponentialRampToValueAtTime = vi.fn((v: number) => {
      this.value = v;
    });
    setTargetAtTime = vi.fn((v: number) => {
      this.value = v;
    });
    cancelScheduledValues = vi.fn();
  }

  class MockAudioNode {
    connect = vi.fn();
    disconnect = vi.fn();
  }

  class MockGainNode extends MockAudioNode {
    gain = new MockAudioParam();
  }

  class MockBiquadFilterNode extends MockAudioNode {
    type: BiquadFilterType = 'lowpass';
    frequency = new MockAudioParam();
    Q = new MockAudioParam();
  }

  class MockOscillatorNode extends MockAudioNode {
    type: OscillatorType = 'sine';
    frequency = new MockAudioParam();
    start = vi.fn();
    stop = vi.fn();
  }

  class MockBufferSourceNode extends MockAudioNode {
    buffer: AudioBuffer | null = null;
    loop = false;
    start = vi.fn();
    stop = vi.fn();
  }

  class MockAudioContext {
    state: AudioContextState = 'running';
    currentTime = 0;
    sampleRate = 44100;
    destination = new MockAudioNode();
    oscillators: MockOscillatorNode[] = [];
    bufferSources: MockBufferSourceNode[] = [];
    gains: MockGainNode[] = [];
    suspend = vi.fn(async () => {
      this.state = 'suspended';
    });
    resume = vi.fn(async () => {
      this.state = 'running';
    });
    close = vi.fn(async () => {
      this.state = 'closed';
    });
    createGain = vi.fn(() => {
      const g = new MockGainNode();
      this.gains.push(g);
      return g;
    });
    createBiquadFilter = vi.fn(() => new MockBiquadFilterNode());
    createOscillator = vi.fn(() => {
      const osc = new MockOscillatorNode();
      this.oscillators.push(osc);
      return osc;
    });
    createBuffer = vi.fn((_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length),
    }));
    createBufferSource = vi.fn(() => {
      const src = new MockBufferSourceNode();
      this.bufferSources.push(src);
      return src;
    });

    constructor() {
      instances.push(this);
    }
  }

  return {
    MockAudioContext: MockAudioContext as unknown as new () => AudioContext,
    instances,
  };
}

describe('Wave 19H Opt-In Procedural Web Audio SOC Foley', () => {
  it('stays muted by default and allocates ZERO AudioContext until explicit user opt-in', () => {
    const { MockAudioContext, instances } = createMockAudioContextClass();
    const foley = createVerdictAudioFoley({ audioContextCtor: MockAudioContext });

    expect(foley.isSupported()).toBe(true);
    expect(foley.isEnabled()).toBe(false);
    expect(foley.getState().contextCreated).toBe(false);
    expect(instances).toHaveLength(0);

    // Firing cues while muted must remain silent no-ops and NEVER create AudioContext
    expect(foley.playGraphHopTick()).toBe(false);
    expect(foley.playMuleRingWarningPulse()).toBe(false);
    expect(foley.playPolicyAdjudicateCue()).toBe(false);
    expect(foley.playDecisionClearedChime()).toBe(false);
    expect(foley.playPhaseTransition('signed_verdict')).toBe(false);
    expect(instances).toHaveLength(0);
    expect(foley.getState().cueCount).toBe(0);

    // Explicit opt-in allocates exactly 1 AudioContext and starts room bed
    expect(foley.toggle()).toBe(true);
    expect(foley.isEnabled()).toBe(true);
    expect(foley.getState().contextCreated).toBe(true);
    expect(instances).toHaveLength(1);
    expect(instances[0].bufferSources.length).toBeGreaterThanOrEqual(1);
    expect(instances[0].oscillators.length).toBeGreaterThanOrEqual(2);

    foley.dispose();
  });

  it('synthesizes distinct domain-authentic SOC cues on phase transitions and auto-silences on pause/dispose', () => {
    const { MockAudioContext, instances } = createMockAudioContextClass();
    const foley = createVerdictAudioFoley({ audioContextCtor: MockAudioContext });

    expect(foley.setEnabled(true)).toBe(true);
    const ctx = instances[0];

    expect(foley.playPhaseTransition('contradiction_probe')).toBe(true);
    expect(foley.getState().lastCue).toBe('mule_ring_warning');

    expect(foley.playPhaseTransition('policy_adjudicate')).toBe(true);
    expect(foley.getState().lastCue).toBe('policy_adjudicate');

    expect(foley.playPhaseTransition('signed_verdict')).toBe(true);
    expect(foley.getState().lastCue).toBe('decision_cleared');

    // Auto-silence immediately on pause (tvt:pause-bg-webgl / document.hidden / Docs drawer open)
    foley.setPaused(true);
    expect(foley.isPaused()).toBe(true);
    expect(ctx.suspend).toHaveBeenCalledTimes(1);
    expect(foley.playMuleRingWarningPulse()).toBe(false);
    expect(foley.playDecisionClearedChime()).toBe(false);

    // Resumes cleanly when unpaused
    foley.setPaused(false);
    expect(foley.isPaused()).toBe(false);
    expect(ctx.resume).toHaveBeenCalledTimes(1);
    expect(foley.playDecisionClearedChime()).toBe(true);

    // Complete teardown on dispose()
    foley.dispose();
    expect(ctx.close).toHaveBeenCalledTimes(1);
    expect(foley.isEnabled()).toBe(false);
    expect(foley.setEnabled(true)).toBe(false);
    expect(foley.playGraphHopTick()).toBe(false);
  });

  it('falls back to a safe zero-throw no-op when AudioContext is unavailable', () => {
    const foley = createVerdictAudioFoley({ audioContextCtor: null });

    expect(foley.isSupported()).toBe(false);
    expect(foley.isEnabled()).toBe(false);
    expect(foley.toggle()).toBe(false);
    expect(foley.setEnabled(true)).toBe(false);
    expect(foley.playGraphHopTick()).toBe(false);
    expect(foley.playMuleRingWarningPulse()).toBe(false);
    expect(foley.playDecisionClearedChime()).toBe(false);
    expect(foley.playPhaseTransition('claim_ingest')).toBe(false);
    expect(() => foley.setPaused(true)).not.toThrow();
    expect(() => foley.dispose()).not.toThrow();
  });

  it('contains zero external audio URLs or network fetches (100% CSP-safe procedural synthesis)', () => {
    const foleySrc = fs.readFileSync(
      path.join(SRC_ROOT, 'engines', 'verdictAudioFoley.ts'),
      'utf-8'
    );
    expect(foleySrc).not.toMatch(/https?:\/\//i);
    expect(foleySrc).not.toMatch(/\.(mp3|wav|ogg|m4a|flac)\b/i);
    expect(foleySrc).not.toMatch(/\bfetch\s*\(/);
  });
});

describe('Wave 19H Bundle Hygiene, Zero-Lag Concurrency & Visual Guardrails', () => {
  it('configures modulePreload.resolveDependencies excluding lazy docs/workbench and pins vite/preload-helper', () => {
    const viteCfg = fs.readFileSync(path.join(PROJECT_ROOT, 'vite.config.ts'), 'utf-8');
    expect(viteCfg).toContain('modulePreload');
    expect(viteCfg).toContain('resolveDependencies');
    expect(viteCfg).toContain('workbench-deep');
    expect(viteCfg).toContain('project-docs');
    expect(viteCfg).toContain('vite/preload-helper');
    expect(viteCfg).toContain('/src/engine/redTeamClassifier');
    expect(viteCfg).toContain('/src/engine/graphForensicsEngine');
    expect(viteCfg).toContain('/src/engine/graphGeometry');
  });

  it('keeps ExecutionGraph wired to lean graphCentralityCore and enforces DPR <= 2', () => {
    const execGraphSrc = fs.readFileSync(
      path.join(SRC_ROOT, 'components', 'ExecutionGraph.tsx'),
      'utf-8'
    );
    expect(execGraphSrc).toContain("from '../engine/graphCentralityCore'");
    expect(execGraphSrc).not.toContain("from '../engine/graphForensicsEngine'");
    expect(execGraphSrc).toContain('tvt:pause-bg-webgl');
    expect(execGraphSrc).toContain('document.hidden');
    expect(execGraphSrc).toContain('stage-sound-toggle');
    expect(execGraphSrc).toContain('Sound: OFF');
    expect(execGraphSrc).toContain('Sound: ON');
    expect(execGraphSrc).toContain('Âm Thanh: TẮT');
    expect(execGraphSrc).toContain('Âm Thanh: BẬT');

    expect(clampDevicePixelRatio(4.0, 4.0)).toBe(2);
    expect(clampDevicePixelRatio(2.5, 2.0)).toBe(2);
    expect(clampDevicePixelRatio(2.0, 1.0)).toBe(1);

    // Sanity-check lean centrality core produces valid normalized scores
    const pr = computePageRankCentrality(
      ['a', 'b', 'c'],
      [
        { source: 'a', target: 'b', weight: 1 },
        { source: 'b', target: 'c', weight: 1 },
        { source: 'c', target: 'a', weight: 1 },
      ]
    );
    expect(pr.converged).toBe(true);
    expect(pr.scores.a).toBeCloseTo(1 / 3, 5);

    const taint = propagateMultiHopTaint(
      ['a', 'b', 'c'],
      [
        { source: 'a', target: 'b', transmission: 1 },
        { source: 'b', target: 'c', transmission: 1 },
      ],
      { a: 1.0 },
      ['b']
    );
    expect(taint.taint_scores.c).toBe(0);
  });

  it('wraps heavy graph, routing, firewall, and workbench updates in useDeferredValue and startTransition', () => {
    const filesRequiringBoth = [
      'App.tsx',
      'components/ExecutionGraph.tsx',
      'components/DeepWorkbench.tsx',
      'components/GraphForensicsLab.tsx',
      'components/ModelRoutingArena.tsx',
      'components/PromptFirewallLab.tsx',
    ];
    for (const rel of filesRequiringBoth) {
      const text = fs.readFileSync(path.join(SRC_ROOT, rel), 'utf-8');
      expect(text, `${rel} must use useDeferredValue`).toContain('useDeferredValue');
      expect(text, `${rel} must use startTransition`).toContain('startTransition');
    }
  });

  it('enforces strictly ZERO backdrop-filter and ZERO UI emojis/dingbats across production source', () => {
    const prodFiles = [
      ...collectProductionFiles(SRC_ROOT),
      path.join(PROJECT_ROOT, 'index.html'),
    ];
    expect(prodFiles.length).toBeGreaterThan(20);
    for (const filePath of prodFiles) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const rel = path.relative(PROJECT_ROOT, filePath);
      expect(BACKDROP_FILTER_REGEX.test(content), `Found backdrop-filter in ${rel}`).toBe(false);
      expect(EMOJI_AND_DINGBAT_REGEX.test(content), `Found UI emoji/dingbat in ${rel}`).toBe(false);
    }
  });
});
