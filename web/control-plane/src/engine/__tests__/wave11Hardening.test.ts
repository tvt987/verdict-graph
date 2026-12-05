import { describe, expect, it } from 'vitest';
import {
  computeConsistentPerfSnapshot,
  createUnifiedPerfGuard,
} from '../clientPerfTelemetryGuard';
import {
  createInitialAmbientParticles,
  renderVerdictCanvas,
} from '../../stage/verdictCanvasRenderer';
import { createInitialDebuggerState } from '../../engines/interactiveGraphDebuggerEngine';
import { clampDevicePixelRatio, createFrameTelemetryMeter } from '../wave9Smoothness';
import {
  probePythonCluster,
  syncRunToPythonCluster,
  DEFAULT_PYTHON_CLUSTER_URL,
} from '../remoteBridge';

describe('Wave 11 Field-Hardening Guards (Rules 1-14)', () => {
  it('Rule 14: computeConsistentPerfSnapshot enforces intra-pill FPS/ms invariant across all CPU budgets', () => {
    const samples = [0.2, 1.4, 3.8, 12.5, 16.6, 20.0, 28.4, 45.2, 85.0, 180.0];
    for (const ms of samples) {
      const snap = computeConsistentPerfSnapshot(ms, 'SW');
      expect(snap.fps).toBeGreaterThanOrEqual(1);
      expect(snap.fps).toBeLessThanOrEqual(60);
      const upperBound = Math.min(60, Math.ceil(1000 / Math.max(0.1, snap.cpuMs)) + 2);
      expect(snap.fps).toBeLessThanOrEqual(upperBound);
      expect(snap.pillText).toBe(`${snap.fps} FPS · ${snap.cpuMs.toFixed(1)}ms | SW`);
    }
    expect(computeConsistentPerfSnapshot(1.4, 'SW').fps).toBe(60);
  });

  it('Rule 3 & 14: createUnifiedPerfGuard skips first 3 warmup frames + transition frames and paces SW at DPR 1.0', () => {
    const guard = createUnifiedPerfGuard({
      skipFirstN: 3,
      emaAlpha: 0.25,
      backendOverride: 'SW',
    });
    expect(guard.isSoftware).toBe(true);
    expect(guard.maxDpr).toBe(1.0);
    expect(guard.targetFrameIntervalMs).toBeGreaterThanOrEqual(100);

    expect(guard.recordCpuRenderMs(92.0).fps).toBe(60);
    expect(guard.recordCpuRenderMs(64.0).fps).toBe(60);
    expect(guard.recordCpuRenderMs(48.0).fps).toBe(60);

    const f4 = guard.recordCpuRenderMs(2.2);
    expect(f4.fps).toBe(60);
    expect(f4.cpuMs).toBeCloseTo(2.2, 1);

    guard.skipTransitionFrames(1);
    const fSkip = guard.recordCpuRenderMs(55.0);
    expect(fSkip.fps).toBe(60);

    const fHeavy = guard.recordCpuRenderMs(40.0);
    expect(fHeavy.fps).toBeLessThanOrEqual(Math.min(60, Math.ceil(1000 / fHeavy.cpuMs) + 2));
  });

  it('Rule 11: GPU perf guard allows DPR 2.0 and 16ms frame target', () => {
    const gpuGuard = createUnifiedPerfGuard({ backendOverride: 'GPU' });
    expect(gpuGuard.isSoftware).toBe(false);
    expect(gpuGuard.maxDpr).toBe(2.0);
    expect(gpuGuard.targetFrameIntervalMs).toBe(16);
    expect(clampDevicePixelRatio(2.5, gpuGuard.maxDpr)).toBe(2.0);
    expect(clampDevicePixelRatio(2.5, 1.0)).toBe(1.0);
  });

  it('Rule 14: createFrameTelemetryMeter clamps high-refresh timestamps strictly to <= 60 FPS', () => {
    const meter = createFrameTelemetryMeter(100);
    expect(meter.recordFrame(0)).toBeNull();
    let sample = null;
    for (let i = 1; i <= 20; i += 1) {
      const next = meter.recordFrame(i * 6);
      if (next) sample = next;
    }
    expect(sample).not.toBeNull();
    expect(sample!.fps).toBeLessThanOrEqual(60);
  });

  it('Ambient particle pool initializes 42 balanced main/forkA/forkB streams and handles headless canvas fallback', () => {
    const dbg = createInitialDebuggerState();
    const particles = createInitialAmbientParticles(dbg.edges.length);
    expect(particles).toHaveLength(42);
    expect(particles.filter((p) => p.branch === 'main')).toHaveLength(14);
    expect(particles.filter((p) => p.branch === 'forkA')).toHaveLength(14);
    expect(particles.filter((p) => p.branch === 'forkB')).toHaveLength(14);

    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => null,
    } as unknown as HTMLCanvasElement;

    const stats = renderVerdictCanvas({
      canvas: mockCanvas,
      cssWidth: 1040,
      cssHeight: 560,
      dpr: 1,
      theme: 'light',
      visualMode: 'standard',
      phaseSec: 1.0,
      shockwaveAgeSec: 0,
      pan: { x: 0, y: 0 },
      zoom: 1,
      nodes: dbg.nodes,
      nodeOrder: dbg.nodeOrder,
      edges: dbg.edges,
      packets: dbg.packets,
      ambientParticles: particles,
      pagerankScores: { owasp_firewall: 0.22 },
      taintScores: { hybrid_rag: 0.4 },
      firewallStrict: true,
      forkActive: false,
    });
    expect(stats.totalTriangles).toBe(3840);
    expect(stats.drawCalls).toBe(8);
  });

  it('Gate A Hygiene: probePythonCluster & syncRunToPythonCluster use deterministic twin by default (0 blind localhost fetches)', async () => {
    expect(DEFAULT_PYTHON_CLUSTER_URL).toBe('deterministic://verdict-twin');
    const health = await probePythonCluster();
    expect(health.online).toBe(true);
    expect(health.url).toContain('DETERMINISTIC TWIN');
    expect(health.protocols).toContain('OTLP');

    const sync = await syncRunToPythonCluster(DEFAULT_PYTHON_CLUSTER_URL, 'prompt_injection');
    expect(sync.ok).toBe(true);
    expect(sync.remoteRunId).toBe('twin-prompt_injection');
  });
});
