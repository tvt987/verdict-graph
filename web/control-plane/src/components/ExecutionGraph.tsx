import React, { startTransition, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  GitFork,
  Layers,
  Maximize2,
  Minus,
  Move,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { ControlPlaneRun, Locale, NodeId } from '../types/protocol';
import type { Translations } from '../i18n/translations';
import type { RedTeamSimulationResult } from '../engine/redTeamClassifier';
import {
  clampDevicePixelRatio,
  clampFrameDeltaSeconds,
  prefersReducedMotion,
} from '../engine/wave9Smoothness';
import { createUnifiedPerfGuard } from '../engine/clientPerfTelemetryGuard';
import {
  advanceLivingWorldInPlace,
  createInitialLivingWorldState,
  selectLivingPhase,
  toggleLivingAutoCycle,
  type LivingPhaseId,
} from '../engine/livingWorldDirector';
import {
  computePageRankCentrality,
  propagateMultiHopTaint,
} from '../engine/graphCentralityCore';
import {
  createVerdictAudioFoley,
  type VerdictAudioFoleyEngine,
} from '../engines/verdictAudioFoley';
import {
  createInitialAmbientParticles,
  publishStageMetrics,
  renderVerdictCanvas,
  type StageVisualMode,
} from '../stage/verdictCanvasRenderer';
import { GraphOverlaySvg, type StudioSvgPalette } from '../stage/GraphOverlaySvg';
import { LivingChoreographyBar } from '../stage/LivingChoreographyBar';
import { StageTelemetryBanners } from '../stage/StageTelemetryBanners';
import {
  DEBUGGER_VIEWBOX,
  FAULT_CATALOG,
  completeForkRaceInstant,
  computeDynamicEdgeGeometry,
  createInitialDebuggerState,
  injectFaultOnEdge,
  launchDualForkRace,
  moveDebuggerNode,
  pauseAtNodeBreakpoint,
  resetDebuggerNodePositions,
  resumeFromBreakpoint,
  setArmedFaultKind,
  stepOverBreakpoint,
  toggleNodeBreakpoint,
  updateCheckpointState,
  type DebuggerNode,
  type DebuggerNodeId,
  type FaultKind,
  type GraphDebuggerState,
} from '../engines/interactiveGraphDebuggerEngine';

interface ExecutionGraphProps {
  t: Translations;
  locale?: Locale;
  theme: 'light' | 'dark';
  run: ControlPlaneRun;
  selectedNodeId: NodeId | null;
  onSelectNode: (nodeId: NodeId) => void;
  redTeamOverlay?: RedTeamSimulationResult | null;
  onClearRedTeamOverlay?: () => void;
  externalVisualTrigger?: { mode: StageVisualMode; seq: number } | null;
  docsOpen?: boolean;
}

const FAULT_BUTTONS: Array<{
  kind: FaultKind;
  labelEn: string;
  labelVi: string;
  tone: 'crimson' | 'amber';
}> = [
  { kind: 'PROMPT_INJECTION', labelEn: 'Prompt Injection', labelVi: 'Tiêm Prompt', tone: 'crimson' },
  { kind: 'TOOL_TIMEOUT_429', labelEn: '429 Timeout', labelVi: 'Lỗi 429', tone: 'amber' },
  { kind: 'CONTEXT_HALLUCINATION', labelEn: 'Hallucination', labelVi: 'Ảo Giác RAG', tone: 'amber' },
];

function getStudioPalette(theme: 'light' | 'dark'): StudioSvgPalette {
  if (theme === 'light') {
    return {
      indigo: '#4F46E5',
      emerald: '#059669',
      amber: '#D97706',
      crimson: '#E11D48',
      slate: '#64748B',
      wireIdle: 'rgba(71, 85, 105, 0.42)',
      cardFill: 'rgba(255, 255, 255, 0.94)',
      cardStroke: 'rgba(15, 23, 42, 0.16)',
      portFill: '#FFFFFF',
      packetCore: '#FFFFFF',
      pillBg: '#FFFFFF',
      badgeBg: {
        active: 'rgba(79, 70, 229, 0.10)',
        deflected: 'rgba(5, 150, 105, 0.13)',
        paused: 'rgba(225, 29, 72, 0.13)',
        degraded: 'rgba(225, 29, 72, 0.13)',
        rerouted: 'rgba(217, 119, 6, 0.14)',
        idle: 'rgba(100, 116, 139, 0.10)',
      },
    };
  }
  return {
    indigo: '#818CF8',
    emerald: '#34D399',
    amber: '#FBBF24',
    crimson: '#FB7185',
    slate: '#94A3B8',
    wireIdle: 'rgba(148, 163, 184, 0.34)',
    cardFill: 'rgba(16, 21, 32, 0.93)',
    cardStroke: 'rgba(148, 163, 184, 0.26)',
    portFill: '#121826',
    packetCore: '#FFFFFF',
    pillBg: '#101520',
    badgeBg: {
      active: 'rgba(129, 140, 248, 0.18)',
      deflected: 'rgba(52, 211, 153, 0.20)',
      paused: 'rgba(251, 113, 133, 0.20)',
      degraded: 'rgba(251, 113, 133, 0.20)',
      rerouted: 'rgba(251, 191, 36, 0.20)',
      idle: 'rgba(148, 163, 184, 0.15)',
    },
  };
}

export const ExecutionGraph: React.FC<ExecutionGraphProps> = ({
  t,
  locale = 'en',
  theme,
  run,
  redTeamOverlay = null,
  onClearRedTeamOverlay,
  externalVisualTrigger = null,
  docsOpen = false,
}) => {
  const isVi = locale === 'vi';
  const [dbg, setDbg] = useState<GraphDebuggerState>(() => createInitialDebuggerState());
  const [visualMode, setVisualMode] = useState<StageVisualMode>('standard');
  const [livingPhase, setLivingPhase] = useState<LivingPhaseId>('claim_ingest');
  const [livingAutoCycle, setLivingAutoCycle] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => prefersReducedMotion());
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);

  const stageRef = useRef<HTMLElement | null>(null);
  const viewportBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fpsPillRef = useRef<HTMLSpanElement | null>(null);
  const foleyRef = useRef<VerdictAudioFoleyEngine | null>(null);
  const docsOpenRef = useRef<boolean>(docsOpen);
  docsOpenRef.current = docsOpen;

  if (!foleyRef.current) {
    // Muted by default: allocates ZERO AudioContext until explicit user opt-in click
    foleyRef.current = createVerdictAudioFoley();
  }

  const [dragState, setDragState] = useState<
    | { mode: 'pan'; startClientX: number; startClientY: number; origPanX: number; origPanY: number }
    | {
        mode: 'node';
        nodeId: DebuggerNodeId;
        offsetX: number;
        offsetY: number;
        startClientX: number;
        startClientY: number;
        moved: boolean;
      }
    | null
  >(null);

  const palette = useMemo(() => getStudioPalette(theme), [theme]);
  const isLight = theme === 'light';

  // Defer non-urgent PageRank & multi-hop taint graph recalculations for <16ms INP
  const deferredEdges = useDeferredValue(dbg.edges);
  const deferredNodeOrder = useDeferredValue(dbg.nodeOrder);
  const deferredVisualMode = useDeferredValue(visualMode);
  const deferredFirewallStrict = useDeferredValue(dbg.checkpointState.firewallStrict);

  const pagerankScores = useMemo(
    () =>
      computePageRankCentrality(
        deferredNodeOrder,
        deferredEdges.map((e) => ({ source: e.from, target: e.to, weight: 1.0 })),
        0.85
      ).scores,
    [deferredEdges, deferredNodeOrder]
  );

  const taintScores = useMemo(() => {
    const forward = deferredEdges
      .filter((e) => !e.cyclic)
      .map((e) => ({ source: e.from, target: e.to, transmission: 1.0 }));
    return propagateMultiHopTaint(
      deferredNodeOrder,
      forward,
      deferredVisualMode === 'shockwave_intercept' || deferredVisualMode === 'xray_cutaway'
        ? { hybrid_rag: 1.0, planner_agent: 0.72 }
        : { hybrid_rag: 0.25 },
      deferredFirewallStrict ? ['owasp_firewall', 'code_sql_sandbox'] : [],
      0.85,
      6
    ).taint_scores;
  }, [deferredEdges, deferredFirewallStrict, deferredNodeOrder, deferredVisualMode]);

  const simRef = useRef({
    phaseSec: 0,
    shockwaveAgeSec: 0,
    ambientParticles: createInitialAmbientParticles(10),
    livingWorld: createInitialLivingWorldState('claim_ingest', true),
    dbg,
    theme,
    visualMode,
    isVi,
    reducedMotion,
    pan,
    zoom,
    pagerankScores,
    taintScores,
    cssW: 1060,
    cssH: 560,
  });

  simRef.current.dbg = dbg;
  simRef.current.theme = theme;
  simRef.current.visualMode = visualMode;
  simRef.current.isVi = isVi;
  simRef.current.reducedMotion = reducedMotion;
  simRef.current.pan = pan;
  simRef.current.zoom = zoom;
  simRef.current.pagerankScores = pagerankScores;
  simRef.current.taintScores = taintScores;

  const drawFrameNow = useCallback((perfGuardRef?: ReturnType<typeof createUnifiedPerfGuard>) => {
    const canvas = canvasRef.current;
    const box = viewportBoxRef.current;
    if (!canvas) return;
    if (box && box.clientWidth > 16 && box.clientHeight > 16) {
      simRef.current.cssW = box.clientWidth;
      simRef.current.cssH = box.clientHeight;
    }
    const s = simRef.current;
    const dpr = clampDevicePixelRatio(undefined, perfGuardRef ? perfGuardRef.maxDpr : 1.0);

    const t0 = performance.now();
    const stats = renderVerdictCanvas({
      canvas,
      cssWidth: s.cssW,
      cssHeight: s.cssH,
      dpr,
      theme: s.theme,
      visualMode: s.visualMode,
      phaseSec: s.phaseSec,
      shockwaveAgeSec: s.shockwaveAgeSec,
      pan: s.pan,
      zoom: s.zoom,
      nodes: s.dbg.nodes,
      nodeOrder: s.dbg.nodeOrder,
      edges: s.dbg.edges,
      packets: s.dbg.packets,
      ambientParticles: s.ambientParticles,
      pagerankScores: s.pagerankScores,
      taintScores: s.taintScores,
      firewallStrict: s.dbg.checkpointState.firewallStrict,
      forkActive: Boolean(s.dbg.forkRace?.active),
      livingWorld: s.livingWorld,
      isVi: s.isVi,
      reducedMotion: s.reducedMotion,
    });
    const cpuMs = Math.max(0.4, performance.now() - t0);

    if (perfGuardRef) {
      const snap = perfGuardRef.recordCpuRenderMs(cpuMs);
      if (fpsPillRef.current) fpsPillRef.current.textContent = snap.pillText;
      publishStageMetrics(snap.fps, snap.cpuMs, stats.drawCalls, stats.totalTriangles, false);
    } else {
      publishStageMetrics(60, Number(cpuMs.toFixed(1)), stats.drawCalls, stats.totalTriangles, false);
    }
  }, []);

  const perfGuardInstanceRef = useRef<ReturnType<typeof createUnifiedPerfGuard> | null>(null);
  const requestCoalescedPaintRef = useRef<(() => void) | null>(null);
  const syncDocsPauseRef = useRef<((pausedByDocs: boolean) => void) | null>(null);

  const handleToggleSound = useCallback(() => {
    const engine = foleyRef.current;
    if (!engine) return;
    const nextEnabled = engine.toggle();
    setSoundEnabled(nextEnabled);
  }, []);

  const handleSelectLivingPhase = useCallback((phase: LivingPhaseId) => {
    simRef.current.livingWorld = selectLivingPhase(simRef.current.livingWorld, phase, false);
    foleyRef.current?.playPhaseTransition(phase);
    startTransition(() => {
      setLivingPhase(phase);
      setLivingAutoCycle(false);
      setVisualMode('standard');
    });
    perfGuardInstanceRef.current?.skipTransitionFrames(2);
    requestCoalescedPaintRef.current?.();
  }, []);

  const handleToggleLivingAutoCycle = useCallback(() => {
    simRef.current.livingWorld = toggleLivingAutoCycle(simRef.current.livingWorld);
    foleyRef.current?.playGraphHopTick(simRef.current.livingWorld.autoCycle ? 1.12 : 0.92);
    startTransition(() => {
      setLivingAutoCycle(simRef.current.livingWorld.autoCycle);
    });
    requestCoalescedPaintRef.current?.();
  }, []);

  useEffect(() => {
    syncDocsPauseRef.current?.(docsOpen);
  }, [docsOpen]);

  useEffect(() => {
    perfGuardInstanceRef.current?.skipTransitionFrames(1);
    requestCoalescedPaintRef.current?.();
  }, [dbg, isVi, livingPhase, pan, reducedMotion, theme, visualMode, zoom]);

  useEffect(() => {
    if (!foleyRef.current) {
      foleyRef.current = createVerdictAudioFoley();
    }
    const perfGuard = createUnifiedPerfGuard({ skipFirstN: 5 });
    perfGuardInstanceRef.current = perfGuard;
    if (fpsPillRef.current) fpsPillRef.current.textContent = perfGuard.getLatest().pillText;

    let rafId = 0;
    let dirtyRafId = 0;
    let paceTimerId = 0;
    let disposed = false;
    let bgPaused = false;
    let inView = true;
    let lastTs = performance.now();
    let hopPulseAccumSec = 0;

    const isPausedOrHidden = () =>
      disposed || document.hidden || bgPaused || docsOpenRef.current || !inView;
    const canAnimate = () => !isPausedOrHidden();

    const syncAudioPause = () => {
      foleyRef.current?.setPaused(isPausedOrHidden());
    };

    const stopLoops = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (dirtyRafId) {
        window.cancelAnimationFrame(dirtyRafId);
        dirtyRafId = 0;
      }
      if (paceTimerId) {
        window.clearTimeout(paceTimerId);
        paceTimerId = 0;
      }
    };

    const requestImmediateRaf = () => {
      if (disposed || document.hidden || bgPaused || docsOpenRef.current || dirtyRafId !== 0) return;
      dirtyRafId = window.requestAnimationFrame(() => {
        dirtyRafId = 0;
        if (!disposed && !document.hidden && !bgPaused && !docsOpenRef.current) {
          drawFrameNow(perfGuard);
        }
      });
    };
    requestCoalescedPaintRef.current = requestImmediateRaf;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && viewportBoxRef.current
        ? new ResizeObserver((entries) => {
            const entry = entries[0];
            if (entry && entry.contentRect.width > 16 && entry.contentRect.height > 16) {
              simRef.current.cssW = entry.contentRect.width;
              simRef.current.cssH = entry.contentRect.height;
              requestImmediateRaf();
            }
          })
        : null;
    if (viewportBoxRef.current) resizeObserver?.observe(viewportBoxRef.current);

    const scheduleNext = () => {
      if (!canAnimate() || simRef.current.reducedMotion) return;
      if (perfGuard.isSoftware) {
        paceTimerId = window.setTimeout(() => {
          paceTimerId = 0;
          if (canAnimate() && !simRef.current.reducedMotion) {
            rafId = window.requestAnimationFrame(tick);
          }
        }, 180);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (!canAnimate()) return;
      const dtSec = clampFrameDeltaSeconds(now, lastTs, 0.05);
      lastTs = now;
      const s = simRef.current;
      if (s.dbg.executionMode === 'RUNNING' && !s.reducedMotion) {
        s.phaseSec += dtSec;
        hopPulseAccumSec += dtSec;
        if (s.visualMode === 'shockwave_intercept') s.shockwaveAgeSec += dtSec;
        for (const ap of s.ambientParticles) ap.t = (ap.t + ap.speed * dtSec) % 1;
        const nextAutoPhase = advanceLivingWorldInPlace(s.livingWorld, dtSec, s.reducedMotion);
        if (nextAutoPhase) {
          hopPulseAccumSec = 0;
          foleyRef.current?.playPhaseTransition(nextAutoPhase);
          startTransition(() => {
            setLivingPhase(nextAutoPhase);
          });
        } else if (hopPulseAccumSec >= 2.2) {
          hopPulseAccumSec = 0;
          const phasePitch =
            s.livingWorld.activePhase === 'contradiction_probe'
              ? 0.88
              : s.livingWorld.activePhase === 'signed_verdict'
                ? 1.15
                : 1.0;
          foleyRef.current?.playGraphHopTick(phasePitch);
        }
      }
      drawFrameNow(perfGuard);
      scheduleNext();
    };

    syncDocsPauseRef.current = (pausedByDocs: boolean) => {
      docsOpenRef.current = pausedByDocs;
      syncAudioPause();
      if (pausedByDocs) {
        stopLoops();
      } else if (canAnimate()) {
        lastTs = performance.now();
        requestImmediateRaf();
        scheduleNext();
      }
    };

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined' && stageRef.current
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              const visibleNow = entry ? entry.isIntersecting : true;
              if (visibleNow === inView) return;
              inView = visibleNow;
              syncAudioPause();
              if (!inView) {
                stopLoops();
              } else {
                lastTs = performance.now();
                requestImmediateRaf();
                scheduleNext();
              }
            },
            { threshold: 0.02 }
          )
        : null;
    if (stageRef.current) intersectionObserver?.observe(stageRef.current);

    const onVisibility = () => {
      syncAudioPause();
      if (document.hidden) {
        stopLoops();
      } else {
        lastTs = performance.now();
        requestImmediateRaf();
        scheduleNext();
      }
    };

    const onPauseBgWebgl = (ev: Event) => {
      const detail = (ev as CustomEvent<boolean | { paused?: boolean } | undefined>).detail;
      const nextPaused =
        typeof detail === 'boolean'
          ? detail
          : typeof detail === 'object' && detail !== null && typeof detail.paused === 'boolean'
            ? detail.paused
            : !bgPaused;
      bgPaused = nextPaused;
      syncAudioPause();
      if (bgPaused) {
        stopLoops();
      } else {
        lastTs = performance.now();
        requestImmediateRaf();
        scheduleNext();
      }
    };

    const motionQuery =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const onMotionChange = (ev: MediaQueryListEvent) => {
      simRef.current.reducedMotion = ev.matches;
      setReducedMotion(ev.matches);
      if (ev.matches) {
        stopLoops();
        requestImmediateRaf();
      } else {
        lastTs = performance.now();
        scheduleNext();
      }
    };
    motionQuery?.addEventListener?.('change', onMotionChange);

    const onResetView = () => {
      startTransition(() => {
        setZoom(1);
        setPan({ x: 0, y: 0 });
        setVisualMode('standard');
        simRef.current.livingWorld = createInitialLivingWorldState('claim_ingest', true);
        setLivingPhase('claim_ingest');
        setLivingAutoCycle(true);
      });
    };

    syncAudioPause();
    requestImmediateRaf();
    scheduleNext();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('tvt:pause-bg-webgl', onPauseBgWebgl);
    window.addEventListener('verdict:reset-graph-view', onResetView);

    return () => {
      disposed = true;
      requestCoalescedPaintRef.current = null;
      syncDocsPauseRef.current = null;
      stopLoops();
      foleyRef.current?.dispose();
      foleyRef.current = null;
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      motionQuery?.removeEventListener?.('change', onMotionChange);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('tvt:pause-bg-webgl', onPauseBgWebgl);
      window.removeEventListener('verdict:reset-graph-view', onResetView);
      const latest = perfGuard.getLatest();
      publishStageMetrics(latest.fps, latest.cpuMs, 24, 3840, true);
    };
  }, [drawFrameNow]);

  const prevExtSeqRef = useRef(0);
  useEffect(() => {
    if (!externalVisualTrigger || externalVisualTrigger.seq === prevExtSeqRef.current) return;
    prevExtSeqRef.current = externalVisualTrigger.seq;
    setVisualMode(externalVisualTrigger.mode);
    if (externalVisualTrigger.mode === 'shockwave_intercept') {
      simRef.current.shockwaveAgeSec = 0;
      setDbg((prev) => ({
        ...injectFaultOnEdge(prev, 'e-rag-firewall', 'PROMPT_INJECTION'),
        forkRace: null,
      }));
    } else if (externalVisualTrigger.mode === 'xray_cutaway') {
      setDbg((prev) => completeForkRaceInstant(launchDualForkRace(prev)));
    }
  }, [externalVisualTrigger]);

  const prevScenarioRef = useRef(run.scenario_id);
  useEffect(() => {
    if (prevScenarioRef.current === run.scenario_id) return;
    prevScenarioRef.current = run.scenario_id;
    startTransition(() => {
      if (run.scenario_id === 'prompt_injection') {
        setVisualMode('shockwave_intercept');
        simRef.current.shockwaveAgeSec = 0;
        simRef.current.livingWorld = selectLivingPhase(simRef.current.livingWorld, 'contradiction_probe', true);
        setLivingPhase('contradiction_probe');
        foleyRef.current?.playMuleRingWarningPulse();
        setDbg((prev) => ({
          ...injectFaultOnEdge(prev, 'e-rag-firewall', 'PROMPT_INJECTION'),
          forkRace: null,
        }));
      } else if (run.scenario_id === 'hallucination_fork') {
        setVisualMode('xray_cutaway');
        simRef.current.livingWorld = selectLivingPhase(simRef.current.livingWorld, 'policy_adjudicate', true);
        setLivingPhase('policy_adjudicate');
        foleyRef.current?.playPolicyAdjudicateCue();
        setDbg((prev) => completeForkRaceInstant(launchDualForkRace(prev)));
      } else if (run.scenario_id === 'a2a_financial_audit') {
        setVisualMode('standard');
        simRef.current.livingWorld = selectLivingPhase(simRef.current.livingWorld, 'signed_verdict', true);
        setLivingPhase('signed_verdict');
        foleyRef.current?.playDecisionClearedChime();
      } else if (run.scenario_id === 'outage_rollback') {
        setVisualMode('standard');
        simRef.current.livingWorld = selectLivingPhase(simRef.current.livingWorld, 'claim_ingest', true);
        setLivingPhase('claim_ingest');
        foleyRef.current?.playGraphHopTick(1.0);
        setDbg((prev) => injectFaultOnEdge(prev, 'e-planner-mcp', 'TOOL_TIMEOUT_429'));
      } else {
        setVisualMode('standard');
      }
    });
  }, [run.scenario_id]);

  const prevRedTeamIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!redTeamOverlay) {
      prevRedTeamIdRef.current = null;
      return;
    }
    const key = `${redTeamOverlay.id}:${redTeamOverlay.risk_score}`;
    if (prevRedTeamIdRef.current === key) return;
    prevRedTeamIdRef.current = key;
    if (!redTeamOverlay.passed) {
      setVisualMode('shockwave_intercept');
      simRef.current.shockwaveAgeSec = 0;
      setDbg((prev) => injectFaultOnEdge(prev, 'e-planner-firewall', 'PROMPT_INJECTION'));
    }
  }, [redTeamOverlay]);

  const handleStageWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => Math.max(0.7, Math.min(1.45, Number((z + delta).toFixed(2)))));
  }, []);

  const clientToGraphPoint = useCallback(
    (clientX: number, clientY: number) => {
      const svg = svgRef.current;
      if (!svg) return { x: 0, y: 0 };
      const ctm = svg.getScreenCTM();
      if (!ctm) return { x: 0, y: 0 };
      const inv = ctm.inverse();
      const svgX = clientX * inv.a + clientY * inv.c + inv.e;
      const svgY = clientX * inv.b + clientY * inv.d + inv.f;
      return { x: (svgX - pan.x) / zoom, y: (svgY - pan.y) / zoom };
    },
    [pan.x, pan.y, zoom]
  );

  const handleCanvasPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as Element;
    if (target.closest('[data-debugger-node="true"]') || target.closest('[data-edge-trigger="true"]')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragState({ mode: 'pan', startClientX: e.clientX, startClientY: e.clientY, origPanX: pan.x, origPanY: pan.y });
  };

  const handleNodePointerDown = (e: React.PointerEvent<SVGGElement>, node: DebuggerNode) => {
    if ((e.target as Element).closest('[data-bp-button="true"]')) return;
    e.stopPropagation();
    svgRef.current?.setPointerCapture?.(e.pointerId);
    const pt = clientToGraphPoint(e.clientX, e.clientY);
    setDragState({
      mode: 'node',
      nodeId: node.id,
      offsetX: pt.x - node.x,
      offsetY: pt.y - node.y,
      startClientX: e.clientX,
      startClientY: e.clientY,
      moved: false,
    });
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    if (dragState.mode === 'pan') {
      const svg = svgRef.current;
      const scale = svg ? DEBUGGER_VIEWBOX.width / Math.max(1, svg.clientWidth) : 1;
      setPan({
        x: dragState.origPanX + (e.clientX - dragState.startClientX) * scale,
        y: dragState.origPanY + (e.clientY - dragState.startClientY) * scale,
      });
      return;
    }
    const dist = Math.hypot(e.clientX - dragState.startClientX, e.clientY - dragState.startClientY);
    if (dist > 3 || dragState.moved) {
      if (!dragState.moved) setDragState({ ...dragState, moved: true });
      const pt = clientToGraphPoint(e.clientX, e.clientY);
      setDbg((prev) => moveDebuggerNode(prev, dragState.nodeId, pt.x - dragState.offsetX, pt.y - dragState.offsetY));
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragState) return;
    if (dragState.mode === 'node' && !dragState.moved) {
      const clickedId = dragState.nodeId;
      setDbg((prev) => ({ ...prev, selectedNodeId: prev.selectedNodeId === clickedId ? null : clickedId }));
    }
    if (svgRef.current?.hasPointerCapture?.(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);
    setDragState(null);
  };

  const handleEdgeInject = (edgeId: string) => {
    if (dbg.armedFaultKind === 'PROMPT_INJECTION') {
      simRef.current.shockwaveAgeSec = 0;
      foleyRef.current?.playMuleRingWarningPulse();
    } else {
      foleyRef.current?.playGraphHopTick(0.92);
    }
    startTransition(() => {
      if (dbg.armedFaultKind === 'PROMPT_INJECTION') {
        setVisualMode('shockwave_intercept');
      }
      setDbg((prev) => injectFaultOnEdge(prev, edgeId, prev.armedFaultKind));
    });
  };

  const handleToggleBp = (e: React.MouseEvent, node: DebuggerNode) => {
    e.stopPropagation();
    foleyRef.current?.playGraphHopTick(1.1);
    startTransition(() => {
      setDbg((prev) => (node.hasBreakpoint ? toggleNodeBreakpoint(prev, node.id, false) : pauseAtNodeBreakpoint(prev, node.id)));
    });
  };

  const handleToggleXrayCutaway = () => {
    const nextIsXray = visualMode !== 'xray_cutaway';
    if (nextIsXray) {
      foleyRef.current?.playDecisionClearedChime();
    } else {
      foleyRef.current?.playGraphHopTick(0.95);
    }
    startTransition(() => {
      setVisualMode((prev) => {
        const next = prev === 'xray_cutaway' ? 'standard' : 'xray_cutaway';
        if (next === 'xray_cutaway') setDbg((d) => completeForkRaceInstant(launchDualForkRace(d)));
        return next;
      });
    });
  };

  const handleInjectPromptShockwave = () => {
    simRef.current.shockwaveAgeSec = 0;
    foleyRef.current?.playMuleRingWarningPulse();
    startTransition(() => {
      setVisualMode('shockwave_intercept');
      setDbg((prev) => {
        const injected = injectFaultOnEdge(prev, 'e-rag-firewall', 'PROMPT_INJECTION');
        return {
          ...injected,
          forkRace: null,
          metrics: { ...injected.metrics, blockedAttacks: injected.metrics.blockedAttacks + 1 },
          nodes: {
            ...injected.nodes,
            owasp_firewall: {
              ...injected.nodes.owasp_firewall,
              status: 'deflected',
              shieldPulseTicks: 40,
              lastEventSummary: 'BLOCKED [LLM01] · Radial shockwave quarantined (0B exfil)',
            },
          },
          lastInterceptBanner: {
            id: `shock-${injected.nextPacketSeq}`,
            kind: 'PROMPT_INJECTION',
            blocked: true,
            ruleId: 'FW-LLM01-GUARD',
            edgeId: 'e-rag-firewall',
            targetNodeId: 'owasp_firewall',
            title: 'OWASP LLM01 PROMPT-INJECTION SHOCKWAVE INTERCEPTED',
            detail: 'Quarantined RAG override at Node 05 OWASP Firewall · 0B leaked · Rerouted 07 -> 02.',
          },
        };
      });
    });
  };

  const handleResetLayout = () => {
    foleyRef.current?.playGraphHopTick(1.0);
    startTransition(() => {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      setVisualMode('standard');
      setDbg((prev) => resetDebuggerNodePositions(prev));
    });
  };

  const anyNodeMoved = useMemo(
    () => dbg.nodeOrder.some((id) => dbg.nodes[id].x !== dbg.nodes[id].defaultX || dbg.nodes[id].y !== dbg.nodes[id].defaultY),
    [dbg.nodeOrder, dbg.nodes]
  );

  const edgeGeometries = useMemo(
    () => dbg.edges.map((edge) => ({ edge, geometry: computeDynamicEdgeGeometry(edge, dbg.nodes) })),
    [dbg.edges, dbg.nodes]
  );

  const geomByEdgeId = useMemo(() => {
    const map: Record<string, ReturnType<typeof computeDynamicEdgeGeometry>> = {};
    for (const item of edgeGeometries) map[item.edge.id] = item.geometry;
    return map;
  }, [edgeGeometries]);

  const pausedNode = dbg.pausedNodeId ? dbg.nodes[dbg.pausedNodeId] : null;
  const armedSpec = FAULT_CATALOG[dbg.armedFaultKind];
  const activeDraggingNode = dragState?.mode === 'node' && dragState.moved ? dbg.nodes[dragState.nodeId] : null;

  const modeBadgeLabel =
    visualMode === 'xray_cutaway'
      ? isVi ? 'X-RAY TÁCH NHÁNH CP-02' : 'X-RAY FORK CUTAWAY (CP-02)'
      : visualMode === 'shockwave_intercept'
        ? isVi ? 'CHẶN SÓNG XUNG KÍCH LLM01' : 'SHOCKWAVE QUARANTINE ACTIVE'
        : dbg.executionMode === 'PAUSED_AT_BREAKPOINT'
          ? 'PAUSED AT BREAKPOINT'
          : isVi ? 'LUỒNG 60FPS TRỰC TIẾP' : 'LIVE 60FPS TOKEN STREAM';

  return (
    <div className="flex flex-col gap-3">
      <section ref={stageRef} data-testid="interactive-debugger-stage" className="vg-panel relative overflow-hidden rounded-xl">
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--vg-border)] px-3.5 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor:
                  visualMode === 'shockwave_intercept'
                    ? palette.crimson
                    : visualMode === 'xray_cutaway'
                      ? palette.emerald
                      : palette.indigo,
              }}
            />
            <h1 className="font-display text-xs font-bold tracking-tight text-[var(--vg-text)] sm:text-sm">
              {t.graphTitle}
            </h1>
            <span
              data-testid="debugger-mode-pill"
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold ${
                visualMode === 'shockwave_intercept'
                  ? 'border-rose-500/45 bg-rose-500/12 text-rose-700 dark:text-rose-300'
                  : visualMode === 'xray_cutaway'
                    ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] text-[var(--vg-accent)]'
              }`}
            >
              {modeBadgeLabel}
            </span>
            <span
              data-testid="debugger-fps-pill"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--vg-text)]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span ref={fpsPillRef}>60 FPS · 1.4ms | SW</span>
            </span>
            {dbg.metrics.blockedAttacks > 0 && (
              <span
                data-testid="debugger-blocked-counter"
                className="rounded-full border border-emerald-500/45 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
              >
                OWASP BLOCKED: {dbg.metrics.blockedAttacks}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {redTeamOverlay && !redTeamOverlay.passed && (
              <div
                data-testid="graph-redteam-pill"
                className="flex items-center gap-1 rounded-full border border-rose-500/50 bg-rose-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-700 dark:text-rose-300"
              >
                <ShieldAlert className="h-3 w-3" />
                <span>QUARANTINED ({redTeamOverlay.risk_score.toFixed(2)})</span>
                {onClearRedTeamOverlay && (
                  <button
                    type="button"
                    onClick={onClearRedTeamOverlay}
                    aria-label="Clear Red-Team Graph Overlay"
                    className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              data-testid="stage-sound-toggle"
              aria-pressed={soundEnabled}
              aria-label={
                isVi
                  ? soundEnabled
                    ? 'Tắt âm thanh SOC đồ thị'
                    : 'Bật âm thanh SOC đồ thị'
                  : soundEnabled
                    ? 'Mute fraud-graph SOC audio foley'
                    : 'Enable fraud-graph SOC audio foley'
              }
              title={
                isVi
                  ? 'Âm thanh Web Audio tổng hợp trực tiếp (tắt mặc định, không tải tệp ngoài)'
                  : 'Procedural Web Audio SOC foley (opt-in, zero external audio files)'
              }
              onClick={handleToggleSound}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                soundEnabled
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                  : 'border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-text-muted)] hover:border-[var(--vg-accent-border)] hover:text-[var(--vg-text)]'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <VolumeX className="h-3 w-3 shrink-0" />
              )}
              <span>
                {isVi
                  ? soundEnabled
                    ? 'Âm Thanh: BẬT'
                    : 'Âm Thanh: TẮT'
                  : soundEnabled
                    ? 'Sound: ON'
                    : 'Sound: OFF'}
              </span>
            </button>

            <button
              type="button"
              data-testid="debugger-stream-toggle"
              onClick={() =>
                startTransition(() => {
                  setDbg((prev) =>
                    prev.executionMode === 'PAUSED_AT_BREAKPOINT'
                      ? resumeFromBreakpoint(prev)
                      : { ...prev, executionMode: prev.executionMode === 'RUNNING' ? 'PAUSED_MANUAL' : 'RUNNING' }
                  );
                })
              }
              className="flex items-center gap-1 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2 py-1 font-mono text-[10px] font-semibold text-[var(--vg-text)] transition-colors hover:border-[var(--vg-accent-border)]"
            >
              {dbg.executionMode === 'RUNNING' ? (
                <>
                  <Pause className="h-3 w-3 text-[var(--vg-accent)]" />
                  <span>{isVi ? 'Dừng' : 'Pause'}</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                  <span>{isVi ? 'Chạy' : 'Resume'}</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-0.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] p-0.5">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.12).toFixed(2))))}
                className="rounded p-1 text-[var(--vg-text-muted)] hover:bg-[var(--vg-panel)] hover:text-[var(--vg-text)]"
                aria-label="Zoom Out"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="px-1 font-mono text-[10px] font-medium text-[var(--vg-text-muted)]">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.45, Number((z + 0.12).toFixed(2))))}
                className="rounded p-1 text-[var(--vg-text-muted)] hover:bg-[var(--vg-panel)] hover:text-[var(--vg-text)]"
                aria-label="Zoom In"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleResetLayout}
                data-testid="debugger-reset-layout-btn"
                className={`rounded p-1 hover:bg-[var(--vg-panel)] ${
                  anyNodeMoved || zoom !== 1 || pan.x !== 0 || pan.y !== 0 || visualMode !== 'standard'
                    ? 'text-[var(--vg-accent)]'
                    : 'text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                }`}
                aria-label="Reset Layout"
              >
                {anyNodeMoved || zoom !== 1 || pan.x !== 0 || pan.y !== 0 || visualMode !== 'standard' ? (
                  <RotateCcw className="h-3 w-3" />
                ) : (
                  <Maximize2 className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] px-3.5 py-2 sm:px-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="debugger-xray-cutaway-btn"
              onClick={handleToggleXrayCutaway}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-bold transition-colors ${
                visualMode === 'xray_cutaway'
                  ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                  : 'border-[var(--vg-accent-border)] bg-[var(--vg-panel)] text-[var(--vg-accent)] hover:bg-[var(--vg-surface-hover)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>{isVi ? 'Mặt Cắt X-Ray CP-02' : 'X-Ray Fork Cutaway'}</span>
            </button>

            <button
              type="button"
              data-testid="debugger-shockwave-btn"
              onClick={handleInjectPromptShockwave}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-bold transition-colors ${
                visualMode === 'shockwave_intercept'
                  ? 'border-rose-600 bg-rose-600 text-white dark:border-rose-500 dark:bg-rose-500'
                  : 'border-rose-500/45 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>{isVi ? 'Tiêm Xung Kích Prompt' : 'Inject Prompt Shockwave'}</span>
            </button>

            <div className="hidden items-center gap-1 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-panel)] p-0.5 xl:flex">
              {FAULT_BUTTONS.map((fb) => {
                const armed = dbg.armedFaultKind === fb.kind;
                return (
                  <button
                    key={fb.kind}
                    type="button"
                    data-testid={`arm-fault-${fb.kind}`}
                    onClick={() => {
                      foleyRef.current?.playGraphHopTick(fb.tone === 'crimson' ? 0.85 : 1.0);
                      startTransition(() => {
                        setDbg((prev) => setArmedFaultKind(prev, fb.kind));
                      });
                    }}
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                      armed
                        ? fb.tone === 'crimson'
                          ? 'bg-rose-600 text-white dark:bg-rose-500'
                          : 'bg-amber-600 text-white dark:bg-amber-500'
                        : 'text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                    }`}
                  >
                    {isVi ? fb.labelVi : fb.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="debugger-shield-toggle"
              onClick={() => {
                foleyRef.current?.playGraphHopTick(dbg.checkpointState.firewallStrict ? 0.82 : 1.18);
                startTransition(() => {
                  setDbg((prev) => updateCheckpointState(prev, { firewallStrict: !prev.checkpointState.firewallStrict }));
                });
              }}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition-colors ${
                dbg.checkpointState.firewallStrict
                  ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300'
                  : 'border-rose-500/50 bg-rose-500/12 text-rose-700 hover:bg-rose-500/20 dark:text-rose-300'
              }`}
            >
              {dbg.checkpointState.firewallStrict ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <ShieldOff className="h-3.5 w-3.5" />
              )}
              <span>
                {isVi
                  ? `Lá Chắn: ${dbg.checkpointState.firewallStrict ? 'NGHIÊM NGẶT' : 'BỎ QUA'}`
                  : `OWASP Shield: ${dbg.checkpointState.firewallStrict ? 'STRICT' : 'BYPASS'}`}
              </span>
            </button>

            <button
              type="button"
              data-testid="debugger-launch-fork-btn"
              onClick={() => {
                foleyRef.current?.playDecisionClearedChime();
                startTransition(() => {
                  setVisualMode('xray_cutaway');
                  setDbg((prev) => completeForkRaceInstant(launchDualForkRace(prev)));
                });
              }}
              className="flex items-center gap-1 rounded-lg border border-indigo-600 bg-indigo-600 px-2.5 py-1 font-mono text-[10px] font-bold text-white transition-colors hover:bg-indigo-700 dark:border-indigo-500 dark:bg-indigo-500"
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>{isVi ? 'Đua 2 Nhánh (CP-02)' : 'Fork & Race (CP-02)'}</span>
            </button>
          </div>
        </div>

        <LivingChoreographyBar
          isVi={isVi}
          activePhase={livingPhase}
          autoCycle={livingAutoCycle}
          reducedMotion={reducedMotion}
          onSelectPhase={handleSelectLivingPhase}
          onToggleAutoCycle={handleToggleLivingAutoCycle}
        />

        <div
          ref={viewportBoxRef}
          onWheel={handleStageWheel}
          className="relative h-[280px] w-full select-none bg-[var(--vg-bg)] sm:h-[460px] lg:h-[550px]"
        >
          <canvas ref={canvasRef} data-testid="verdict-gpu-canvas" className="block h-full w-full" />

          <GraphOverlaySvg
            svgRef={svgRef}
            isLight={isLight}
            palette={palette}
            pan={pan}
            zoom={zoom}
            isDragging={Boolean(dragState)}
            draggingNodeId={dragState?.mode === 'node' && dragState.moved ? dragState.nodeId : null}
            hoveredEdgeId={hoveredEdgeId}
            selectedNodeId={dbg.selectedNodeId}
            pausedNodeId={dbg.pausedNodeId}
            armedFaultKind={dbg.armedFaultKind}
            firewallStrict={dbg.checkpointState.firewallStrict}
            visualMode={visualMode}
            nodeOrder={dbg.nodeOrder}
            nodes={dbg.nodes}
            edgeGeometries={edgeGeometries}
            geomByEdgeId={geomByEdgeId}
            packets={dbg.packets}
            pagerankScores={pagerankScores}
            onHoverEdge={setHoveredEdgeId}
            onInjectEdge={handleEdgeInject}
            onCanvasPointerDown={handleCanvasPointerDown}
            onSvgPointerMove={handleSvgPointerMove}
            onSvgPointerUp={handleSvgPointerUp}
            onNodePointerDown={handleNodePointerDown}
            onToggleBp={handleToggleBp}
          />

          <div
            style={{ backgroundColor: isLight ? 'rgba(250, 249, 245, 0.92)' : 'rgba(16, 21, 32, 0.90)' }}
            className="pointer-events-none absolute bottom-2.5 left-3 hidden items-center gap-1.5 rounded-full border border-[var(--vg-border)] px-2.5 py-1 font-mono text-[9.5px] font-semibold text-[var(--vg-text-muted)] sm:flex"
          >
            <Move className="h-3 w-3 text-[var(--vg-accent)]" />
            <span>
              {activeDraggingNode
                ? `Dragging ${activeDraggingNode.title} (${Math.round(activeDraggingNode.x)}, ${Math.round(activeDraggingNode.y)})`
                : isVi
                  ? `Đạn nạp: ${armedSpec.shortLabel} · Nhấp dây tiêm lỗi · Ctrl+Lăn zoom`
                  : `Armed: ${armedSpec.shortLabel} · Click wire to fire · Ctrl+Scroll zoom`}
            </span>
          </div>

          <div
            style={{ backgroundColor: isLight ? 'rgba(250, 249, 245, 0.92)' : 'rgba(16, 21, 32, 0.90)' }}
            className="pointer-events-none absolute bottom-2.5 right-3 hidden items-center gap-2 rounded-full border border-[var(--vg-border)] px-3 py-1 font-mono text-[10px] font-bold md:flex"
          >
            <span className="text-[var(--vg-text-dim)]">GRD</span>
            <span
              data-testid="debugger-live-groundedness"
              className={
                dbg.metrics.groundedness >= 0.9
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }
            >
              {dbg.metrics.groundedness.toFixed(2)}
            </span>
            <span className="text-[var(--vg-border)]">|</span>
            <span className="text-[var(--vg-text-dim)]">EXFIL</span>
            <span
              className={
                dbg.metrics.exfiltratedBytes === 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }
            >
              {dbg.metrics.exfiltratedBytes}B
            </span>
          </div>
        </div>

        <StageTelemetryBanners
          isVi={isVi}
          dbg={dbg}
          pausedNode={pausedNode}
          onUpdateModelTier={(tier) => setDbg((prev) => updateCheckpointState(prev, { modelTier: tier }))}
          onStepOver={() => setDbg((prev) => stepOverBreakpoint(prev))}
          onResumeBp={() => setDbg((prev) => resumeFromBreakpoint(prev))}
          onDismissBanner={() => setDbg((prev) => ({ ...prev, lastInterceptBanner: null }))}
          onCloseFork={() => {
            setVisualMode('standard');
            setDbg((prev) => ({ ...prev, forkRace: null }));
          }}
        />
      </section>
    </div>
  );
};
