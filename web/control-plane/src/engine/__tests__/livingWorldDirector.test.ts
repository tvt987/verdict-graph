import { describe, expect, it } from 'vitest';
import {
  LIVING_PHASE_DURATION_SEC,
  LIVING_PHASE_ORDER,
  LIVING_PHASE_SPECS,
  advanceLivingWorld,
  computeLivingWorldKinematics,
  createInitialLivingWorldState,
  getNextLivingPhase,
  selectLivingPhase,
  toggleLivingAutoCycle,
} from '../livingWorldDirector';
import {
  createInitialDebuggerState,
  DEFAULT_DEBUGGER_EDGES,
} from '../../engines/interactiveGraphDebuggerEngine';
import {
  createInitialAmbientParticles,
  renderVerdictCanvas,
} from '../../stage/verdictCanvasRenderer';

function createMockCanvas2D(): { canvas: HTMLCanvasElement; callCount: () => number } {
  let ops = 0;
  const noop = () => {
    ops += 1;
  };
  const gradStub = { addColorStop: noop };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    lineDashOffset: 0,
    font: '',
    textAlign: 'left',
    globalAlpha: 1,
    save: noop,
    restore: noop,
    setTransform: noop,
    translate: noop,
    scale: noop,
    rotate: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    bezierCurveTo: noop,
    quadraticCurveTo: noop,
    arc: noop,
    ellipse: noop,
    rect: noop,
    roundRect: noop,
    fillRect: noop,
    fill: noop,
    stroke: noop,
    clip: noop,
    fillText: noop,
    setLineDash: noop,
    createLinearGradient: () => gradStub,
    createRadialGradient: () => gradStub,
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement;
  return { canvas, callCount: () => ops };
}

describe('Wave 18 Living Policy & Verdict World Choreography Director', () => {
  it('defines all 4 choreography phases with valid DAG nodes, edges, bilingual labels, and zero UI emojis', () => {
    const dbg = createInitialDebuggerState();
    const validNodeIds = new Set(dbg.nodeOrder);
    const validEdgeIds = new Set(DEFAULT_DEBUGGER_EDGES.map((e) => e.id));
    const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

    expect(LIVING_PHASE_ORDER).toEqual([
      'claim_ingest',
      'contradiction_probe',
      'policy_adjudicate',
      'signed_verdict',
    ]);

    for (const phaseId of LIVING_PHASE_ORDER) {
      const spec = LIVING_PHASE_SPECS[phaseId];
      expect(spec.labelEn.length).toBeGreaterThan(4);
      expect(spec.labelVi.length).toBeGreaterThan(4);
      expect(validNodeIds.has(spec.architectTarget)).toBe(true);
      expect(validNodeIds.has(spec.analystTarget)).toBe(true);
      for (const nid of spec.focusNodes) expect(validNodeIds.has(nid)).toBe(true);
      for (const eid of spec.primaryEdges) expect(validEdgeIds.has(eid)).toBe(true);

      const allText = [
        spec.labelEn,
        spec.labelVi,
        spec.summaryEn,
        spec.summaryVi,
        spec.architectCalloutEn,
        spec.architectCalloutVi,
        spec.analystCalloutEn,
        spec.analystCalloutVi,
      ].join(' ');
      expect(emojiPattern.test(allText)).toBe(false);
    }
  });

  it('transitions deterministically via selectLivingPhase and locks autoCycle off on manual selection', () => {
    const init = createInitialLivingWorldState('claim_ingest', true);
    expect(init.activePhase).toBe('claim_ingest');
    expect(init.autoCycle).toBe(true);
    expect(init.couriers).toHaveLength(5);
    expect(init.couriers.every((c) => c.role === 'claim')).toBe(true);

    const probed = selectLivingPhase(init, 'contradiction_probe');
    expect(probed.activePhase).toBe('contradiction_probe');
    expect(probed.autoCycle).toBe(false);
    expect(probed.phaseElapsedSec).toBe(0);
    expect(probed.transitionSeq).toBe(1);
    expect(probed.couriers.every((c) => c.role === 'probe')).toBe(true);

    const reEnabled = toggleLivingAutoCycle(probed);
    expect(reEnabled.autoCycle).toBe(true);

    const verdict = selectLivingPhase(reEnabled, 'signed_verdict', true);
    expect(verdict.activePhase).toBe('signed_verdict');
    expect(verdict.autoCycle).toBe(true);
    expect(verdict.couriers.every((c) => c.role === 'seal')).toBe(true);
  });

  it('cycles through all 4 phases in order when autoCycle is active and clamps dtSec <= 0.05', () => {
    let state = createInitialLivingWorldState('claim_ingest', true);

    // Passing huge dtSec=10 must clamp strictly to 0.05s per step
    const clamped = advanceLivingWorld(state, 10.0, false);
    expect(clamped.clockSec - state.clockSec).toBeCloseTo(0.05, 5);
    expect(clamped.phaseElapsedSec).toBeCloseTo(0.05, 5);

    // Negative / NaN dt must be ignored safely
    const safeNan = advanceLivingWorld(state, Number.NaN, false);
    expect(safeNan.clockSec).toBe(state.clockSec);
    const safeNeg = advanceLivingWorld(state, -0.5, false);
    expect(safeNeg.clockSec).toBe(state.clockSec);

    // Advance cleanly through all 4 full phases
    const stepsPerPhase = Math.ceil(LIVING_PHASE_DURATION_SEC / 0.05) + 1;
    for (const expectedNext of [
      'contradiction_probe',
      'policy_adjudicate',
      'signed_verdict',
      'claim_ingest',
    ] as const) {
      const current = state.activePhase;
      expect(getNextLivingPhase(current)).toBe(expectedNext);
      for (let i = 0; i < stepsPerPhase; i += 1) {
        state = advanceLivingWorld(state, 0.05, false);
      }
      expect(state.activePhase).toBe(expectedNext);
      for (const c of state.couriers) {
        expect(c.t).toBeGreaterThanOrEqual(0);
        expect(c.t).toBeLessThan(1);
      }
    }
  });

  it('respects prefers-reduced-motion by freezing time progression and returning calm kinematics', () => {
    const start = createInitialLivingWorldState('contradiction_probe', true);
    const frozen = advanceLivingWorld(start, 0.04, true);
    expect(frozen.clockSec).toBe(start.clockSec);
    expect(frozen.phaseElapsedSec).toBe(0);
    expect(frozen.couriers[0].t).toBe(start.couriers[0].t);

    const calmKin = computeLivingWorldKinematics(frozen, true);
    expect(calmKin.architect.breathY).toBe(0);
    expect(calmKin.architect.blinkAmount).toBe(0);
    expect(calmKin.analyst.breathY).toBe(0);
    expect(calmKin.analyst.blinkAmount).toBe(0);
    expect(calmKin.quarantinePulse).toBeGreaterThan(0);
  });

  it('computes phase-distinct actor kinematics across all 4 choreography phases', () => {
    const ingestKin = computeLivingWorldKinematics(createInitialLivingWorldState('claim_ingest'));
    expect(ingestKin.quarantinePulse).toBe(0);
    expect(ingestKin.verdictSealPulse).toBe(0);

    const probeKin = computeLivingWorldKinematics(createInitialLivingWorldState('contradiction_probe'));
    expect(probeKin.quarantinePulse).toBeGreaterThan(0);
    expect(probeKin.analyst.pointingIntensity).toBe(1);
    expect(probeKin.verdictSealPulse).toBe(0);

    const adjKin = computeLivingWorldKinematics(createInitialLivingWorldState('policy_adjudicate'));
    expect(adjKin.architect.pointingIntensity).toBe(1);
    expect(adjKin.quarantinePulse).toBe(0);

    const verdictKin = computeLivingWorldKinematics(createInitialLivingWorldState('signed_verdict'));
    expect(verdictKin.verdictSealPulse).toBeGreaterThan(0);
    expect(verdictKin.architect.sealPressIntensity).toBe(1);
    expect(verdictKin.analyst.sealPressIntensity).toBe(1);
    expect(verdictKin.architect.smileAmount).toBe(1);
    expect(verdictKin.analyst.smileAmount).toBe(1);
  });

  it('renders Living World Canvas2D layer cleanly across all 4 phases, themes, and locales', () => {
    const dbg = createInitialDebuggerState();
    const particles = createInitialAmbientParticles(dbg.edges.length);

    for (const phase of LIVING_PHASE_ORDER) {
      for (const theme of ['light', 'dark'] as const) {
        const { canvas, callCount } = createMockCanvas2D();
        const lw = createInitialLivingWorldState(phase, true);
        const stats = renderVerdictCanvas({
          canvas,
          cssWidth: 1040,
          cssHeight: 550,
          dpr: 1,
          theme,
          visualMode: 'standard',
          phaseSec: 2.4,
          shockwaveAgeSec: 0,
          pan: { x: 0, y: 0 },
          zoom: 1,
          nodes: dbg.nodes,
          nodeOrder: dbg.nodeOrder,
          edges: dbg.edges,
          packets: dbg.packets,
          ambientParticles: particles,
          pagerankScores: { owasp_firewall: 0.24, critic_verifier: 0.21 },
          taintScores: { hybrid_rag: 0.45 },
          firewallStrict: true,
          forkActive: false,
          livingWorld: lw,
          isVi: theme === 'dark',
          reducedMotion: false,
        });
        expect(stats.drawCalls).toBeGreaterThanOrEqual(12);
        expect(stats.drawCalls).toBeLessThanOrEqual(48);
        expect(stats.totalTriangles).toBe(3840);
        expect(callCount()).toBeGreaterThan(80);
      }
    }
  });
});
