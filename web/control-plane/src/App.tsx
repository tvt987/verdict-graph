import { Suspense, lazy, startTransition, useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { Award, Keyboard, X } from 'lucide-react';
import { isEditableKeyboardTarget } from './engine/wave9Smoothness';
import type {
  ControlPlaneRun,
  HitlAction,
  Locale,
  NodeId,
  RuntimeMode,
  ScenarioId,
  SpeedMode,
  WireTab,
} from './types/protocol';
import { TRANSLATIONS } from './i18n/translations';
import { GRAPH_NODES } from './engine/scenarios';
import {
  applyHitlDecision,
  createInitialRun,
  forkAndReplayFromCheckpoint,
  getLatestNodeCheckpoint,
  runUntilPauseOrComplete,
  stepRun,
} from './engine/protocolEngine';
import {
  type ByokConfig,
  DEFAULT_PYTHON_CLUSTER_URL,
  probePythonCluster,
  syncRunToPythonCluster,
  synthesizeWithByok,
} from './engine/remoteBridge';
import type { RedTeamSimulationResult } from './engine/redTeamClassifier';
import type { StageVisualMode } from './stage/verdictCanvasRenderer';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import { ScenarioDock } from './components/ScenarioDock';
import { ExecutionGraph } from './components/ExecutionGraph';

// Single deferred below-the-fold chunk (`workbench-deep`, mounted +240ms after hero paint)
const DeepWorkbench = lazy(() => import('./components/DeepWorkbench'));
// On-demand lazy documentation dossier chunk (`project-docs`, mounted only when opened)
const ProjectDocsDrawer = lazy(() => import('./components/ProjectDocsDrawer'));

const SPEED_DELAY_MS: Record<SpeedMode, number> = {
  '0.5x': 1250,
  '1x': 720,
  '2x': 360,
  instant: 40,
};

export function App() {
  const [locale, setLocale] = useState<Locale>('en');
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceTab>('orchestrator');
  const [speed] = useState<SpeedMode>('1x');
  const [runtimeMode, setRuntimeMode] = useState<RuntimeMode>('browser');
  const [clusterOnline, setClusterOnline] = useState<boolean>(true);
  const [byokConfig, setByokConfig] = useState<ByokConfig>({
    provider: 'gemini',
    apiKey: '',
    model: 'gemini-2.5-flash',
  });
  const [byokVerdictOverride, setByokVerdictOverride] = useState<string | null>(null);

  const [run, setRun] = useState<ControlPlaneRun>(() =>
    runUntilPauseOrComplete(createInitialRun('outage_rollback'))
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [selectedNodeId, setSelectedNodeId] = useState<NodeId | null>(null);
  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string | null>(null);
  const [wireTab, setWireTab] = useState<WireTab>('mcp');
  const [cmdOpen, setCmdOpen] = useState<boolean>(false);
  const [licenseOpen, setLicenseOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [docsOpen, setDocsOpen] = useState<boolean>(false);

  const [redTeamResult, setRedTeamResult] = useState<RedTeamSimulationResult | null>(null);
  const [exportTriggerSeq, setExportTriggerSeq] = useState<number>(0);
  const [auditExportedRecently, setAuditExportedRecently] = useState<boolean>(false);
  const [externalVisualTrigger, setExternalVisualTrigger] = useState<{
    mode: StageVisualMode;
    seq: number;
  } | null>(null);

  // Rule 5: Defer mounting DeepWorkbench +240ms after hero stage paints (<= 4 T=0 JS chunks!)
  const [deepReady, setDeepReady] = useState<boolean>(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setDeepReady(true), 240);
    return () => window.clearTimeout(timer);
  }, []);

  const t = TRANSLATIONS[locale];
  const activeBranch = run.branches[run.active_branch_id];
  const deferredRun = useDeferredValue(run);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }
  }, [theme]);

  const reprobeCluster = useCallback(() => {
    probePythonCluster(DEFAULT_PYTHON_CLUSTER_URL).then((health) => {
      setClusterOnline(health.online);
    });
  }, []);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      if (prev) return false;
      if (run.status === 'paused_hitl' || run.pending_steps.length === 0) return false;
      return true;
    });
  }, [run.pending_steps.length, run.status]);

  const handleStep = useCallback(() => {
    setIsPlaying(false);
    startTransition(() => {
      setRun((prev) => stepRun(prev));
    });
  }, []);

  const handleRunInstant = useCallback(() => {
    setIsPlaying(false);
    startTransition(() => {
      setRun((prev) => runUntilPauseOrComplete(prev));
    });
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    startTransition(() => {
      setSelectedNodeId(null);
      setSelectedCheckpointId(null);
      setByokVerdictOverride(null);
      setRedTeamResult(null);
      setRun((prev) => createInitialRun(prev.scenario_id));
    });
  }, []);

  // Rule 12: Explicit navigation scroll ONLY inside click handler (never inside useEffect!)
  const handleSelectWorkspace = useCallback((tab: WorkspaceTab, scrollBelowFold = false) => {
    startTransition(() => {
      setActiveWorkspace(tab);
      setDeepReady(true);
    });
    if (scrollBelowFold && typeof document !== 'undefined') {
      window.requestAnimationFrame(() => {
        const el = document.getElementById('coupled-deep-workbench');
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, []);

  useEffect(() => {
    const WORKSPACE_KEYS: readonly WorkspaceTab[] = ['orchestrator', 'firewall', 'routing', 'audit'];
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setDeepReady(true);
        setCmdOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
        setLicenseOpen(false);
        setShortcutsOpen(false);
        setDocsOpen(false);
        return;
      }
      if (
        cmdOpen ||
        licenseOpen ||
        docsOpen ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        isEditableKeyboardTarget(e.target)
      ) {
        return;
      }
      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.key >= '1' && e.key <= '4') {
        const target = WORKSPACE_KEYS[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          setActiveWorkspace(target);
          setDeepReady(true);
        }
        return;
      }
      const lower = e.key.toLowerCase();
      if (e.code === 'Space') {
        const tag = (e.target as HTMLElement | null)?.tagName?.toUpperCase();
        if (tag !== 'BUTTON' && tag !== 'A') {
          e.preventDefault();
          handleTogglePlay();
        }
      } else if (lower === 'n') {
        e.preventDefault();
        handleStep();
      } else if (lower === 'r') {
        e.preventDefault();
        handleReset();
        window.dispatchEvent(new CustomEvent('verdict:reset-graph-view'));
      } else if (lower === 'l') {
        e.preventDefault();
        setLocale((l) => (l === 'en' ? 'vi' : 'en'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cmdOpen, docsOpen, licenseOpen, handleReset, handleStep, handleTogglePlay]);

  useEffect(() => {
    if (!isPlaying) return;
    if (run.status === 'paused_hitl' || run.pending_steps.length === 0) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setRun((prev) => {
        const stepped = speed === 'instant' ? runUntilPauseOrComplete(prev) : stepRun(prev);
        if (stepped.status === 'paused_hitl' || stepped.pending_steps.length === 0) {
          setIsPlaying(false);
        }
        return stepped;
      });
    }, SPEED_DELAY_MS[speed]);
    return () => window.clearTimeout(timer);
  }, [isPlaying, run.pending_steps.length, run.status, speed]);

  useEffect(() => {
    if (runtimeMode !== 'byok' || !byokConfig.apiKey.trim() || run.status !== 'completed') {
      setByokVerdictOverride(null);
      return;
    }
    const summaryPrompt = `Scenario: ${run.scenario_id}. Summarize verified verdict cleanly in 2 sentences based on state: ${JSON.stringify(
      activeBranch.checkpoints[activeBranch.checkpoints.length - 1]?.state_snapshot ?? {}
    )}`;
    synthesizeWithByok(byokConfig, summaryPrompt).then((res) => {
      if (res.ok && res.text) {
        setByokVerdictOverride(`[BYOK ${byokConfig.provider.toUpperCase()}] ${res.text}`);
      }
    });
  }, [activeBranch.checkpoints, byokConfig, run.run_id, run.scenario_id, run.status, runtimeMode]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSelectScenario = useCallback(
    (scenarioId: ScenarioId, autoPlay = true) => {
      const fresh = createInitialRun(scenarioId);

      if (runtimeMode === 'python' && clusterOnline) {
        void syncRunToPythonCluster(DEFAULT_PYTHON_CLUSTER_URL, scenarioId);
      }

      setIsPlaying(false);
      startTransition(() => {
        setByokVerdictOverride(null);
        setSelectedNodeId(null);
        setSelectedCheckpointId(null);
        setRedTeamResult(null);

        if (scenarioId === 'a2a_financial_audit') setWireTab('a2a');
        else if (scenarioId === 'prompt_injection') setWireTab('agui');
        else if (scenarioId === 'hallucination_fork') setWireTab('otel');
        else setWireTab('mcp');

        setRun(autoPlay ? runUntilPauseOrComplete(fresh) : fresh);
      });
    },
    [clusterOnline, runtimeMode]
  );

  const handleHitlDecide = useCallback((action: HitlAction, canaryPercent: number) => {
    setIsPlaying(false);
    startTransition(() => {
      setRun((prev) => applyHitlDecision(prev, action, canaryPercent));
    });
  }, []);

  const handleForkAndReplay = useCallback(
    (checkpointId: string, overrides: Record<string, unknown>) => {
      setIsPlaying(false);
      startTransition(() => {
        setRun((prev) => forkAndReplayFromCheckpoint(prev, checkpointId, overrides).run);
      });
    },
    []
  );

  const handleLaunchScenarioDFork = useCallback(() => {
    setIsPlaying(false);
    startTransition(() => {
      setRedTeamResult(null);
      setSelectedNodeId(null);
      const completedMain = runUntilPauseOrComplete(createInitialRun('hallucination_fork'));
      const { run: forkedRun } = forkAndReplayFromCheckpoint(completedMain, 'CP-02', {
        top_k: 8,
        rerank: true,
        strict_grounding: true,
        model: 'gemini-2.5-pro',
        prompt_override: 'Strict grounding mode: cite verified SPEC-2026 & BENCH-2026 chunks.',
      });
      setWireTab('otel');
      setRun(forkedRun);
    });
  }, []);

  const handleSelectBranch = useCallback((branchId: string) => {
    startTransition(() => {
      setRun((prev) => (prev.branches[branchId] ? { ...prev, active_branch_id: branchId } : prev));
    });
  }, []);

  const handleRequestExport = useCallback(() => {
    setDeepReady(true);
    setExportTriggerSeq((s) => s + 1);
  }, []);

  const handleExportCompleted = useCallback(() => {
    setAuditExportedRecently(true);
    window.setTimeout(() => setAuditExportedRecently(false), 2000);
  }, []);

  const handleTriggerStageMode = useCallback((mode: StageVisualMode) => {
    startTransition(() => {
      setExternalVisualTrigger((prev) => ({ mode, seq: (prev?.seq ?? 0) + 1 }));
    });
  }, []);

  const selectedNodeMeta = useMemo(
    () => (selectedNodeId ? GRAPH_NODES.find((n) => n.id === selectedNodeId) ?? null : null),
    [selectedNodeId]
  );

  const selectedNodeCheckpoint = useMemo(
    () => (selectedNodeId ? getLatestNodeCheckpoint(run, selectedNodeId) : null),
    [run, selectedNodeId]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--vg-bg)] text-[var(--vg-text)]">
      <TopBar
        t={t}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'en' ? 'vi' : 'en'))}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={handleSelectWorkspace}
        onOpenCommandPalette={() => {
          setDeepReady(true);
          setCmdOpen(true);
        }}
        onExportAuditBundle={handleRequestExport}
        auditExportedRecently={auditExportedRecently}
        shortcutsOpen={shortcutsOpen}
        onToggleShortcuts={() => setShortcutsOpen((v) => !v)}
        docsOpen={docsOpen}
        onOpenDocs={() => setDocsOpen(true)}
      />

      <main className="mx-auto flex w-full max-w-[1520px] flex-1 flex-col gap-5 px-3.5 py-3.5 sm:px-5 sm:py-4">
        {/* PERSISTENT HERO 12-COL COCKPIT (Canvas NEVER Unmounts Across Suite Switches!) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="order-2 lg:order-1 lg:col-span-3">
            <ScenarioDock
              t={t}
              locale={locale}
              run={run}
              isPlaying={isPlaying}
              onSelectScenario={handleSelectScenario}
              onTogglePlay={handleTogglePlay}
              onStep={handleStep}
              onRunInstant={handleRunInstant}
              onReset={handleReset}
              runtimeMode={runtimeMode}
              onChangeRuntimeMode={setRuntimeMode}
              clusterOnline={clusterOnline}
              onReprobeCluster={reprobeCluster}
              byokConfig={byokConfig}
              onChangeByokConfig={setByokConfig}
            />
          </div>

          <div id="execution-graph-deck" className="order-1 lg:order-2 lg:col-span-9">
            <ExecutionGraph
              t={t}
              locale={locale}
              theme={theme}
              run={run}
              selectedNodeId={selectedNodeId}
              onSelectNode={(id) => setSelectedNodeId((cur) => (cur === id ? null : id))}
              redTeamOverlay={redTeamResult}
              onClearRedTeamOverlay={() => setRedTeamResult(null)}
              externalVisualTrigger={externalVisualTrigger}
              docsOpen={docsOpen}
            />
          </div>
        </div>

        {/* DEFERRED BELOW-THE-FOLD COUPLED WORKBENCH (+240ms) */}
        {deepReady ? (
          <Suspense
            fallback={
              <div className="vg-panel flex min-h-[540px] items-center justify-center rounded-xl px-5 py-8 font-mono text-xs text-[var(--vg-text-dim)]">
                <span>LOADING COUPLED WORKBENCH...</span>
              </div>
            }
          >
            <DeepWorkbench
              t={t}
              locale={locale}
              theme={theme}
              activeWorkspace={activeWorkspace}
              onSelectWorkspace={handleSelectWorkspace}
              run={deferredRun}
              selectedNodeMeta={selectedNodeMeta}
              selectedNodeCheckpoint={selectedNodeCheckpoint}
              onSelectNode={setSelectedNodeId}
              selectedCheckpointId={selectedCheckpointId}
              onSelectCheckpoint={setSelectedCheckpointId}
              onSelectBranch={handleSelectBranch}
              onHitlDecide={handleHitlDecide}
              onForkAndReplay={handleForkAndReplay}
              onLaunchScenarioDFork={handleLaunchScenarioDFork}
              wireTab={wireTab}
              onChangeWireTab={setWireTab}
              redTeamResult={redTeamResult}
              onSetRedTeamResult={setRedTeamResult}
              exportTriggerSeq={exportTriggerSeq}
              onExportCompleted={handleExportCompleted}
              auditExportedRecently={auditExportedRecently}
              onRequestExport={handleRequestExport}
              cmdOpen={cmdOpen}
              onCloseCmd={() => setCmdOpen(false)}
              licenseOpen={licenseOpen}
              onOpenLicense={() => {
                setDeepReady(true);
                setLicenseOpen(true);
              }}
              onCloseLicense={() => setLicenseOpen(false)}
              onSelectScenario={handleSelectScenario}
              onToggleTheme={handleToggleTheme}
              onToggleLocale={() => setLocale((l) => (l === 'en' ? 'vi' : 'en'))}
              onTogglePlay={handleTogglePlay}
              onStep={handleStep}
              onRunInstant={handleRunInstant}
              onReset={handleReset}
              onTriggerStageMode={handleTriggerStageMode}
              byokVerdictOverride={byokVerdictOverride}
            />
          </Suspense>
        ) : (
          <div
            id="coupled-deep-workbench"
            className="vg-panel flex min-h-[540px] items-center justify-center rounded-xl px-5 py-8 font-mono text-xs text-[var(--vg-text-dim)]"
          >
            <span>INITIALIZING DEEP FORENSICS &amp; PARETO WORKBENCH...</span>
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--vg-border)] bg-[var(--vg-panel)] px-4 py-3 font-mono text-[11px] text-[var(--vg-text-dim)] sm:px-6">
        <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-2">
          <span>
            VERDICT GRAPH v6.0 // HYBRID CANVAS2D MULTI-AGENT DEBUGGER &amp; FORENSICS BY TRUONG VAN TINH (GITHUB.COM/TVT987)
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span className="hidden md:inline">
              60FPS CANVAS2D · X-RAY CP-02 FORK · OWASP LLM10 SHOCKWAVE · PAGERANK &amp; TARJAN SCC
            </span>
            <button
              type="button"
              onClick={() => {
                setDeepReady(true);
                setLicenseOpen(true);
              }}
              data-testid="footer-license-btn"
              className="flex items-center gap-1 font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              <Award className="h-3.5 w-3.5" />
              <span>Enterprise License</span>
            </button>
          </div>
        </div>
      </footer>

      {shortcutsOpen && (
        <div
          data-testid="shortcuts-legend-panel"
          role="dialog"
          aria-label={locale === 'vi' ? 'Bảng phím tắt Studio' : 'Studio Keyboard Shortcuts'}
          className="vg-panel fixed bottom-4 right-4 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl p-3.5 shadow-2xl"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[var(--vg-border)] pb-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-[var(--vg-accent)]">
              <Keyboard className="h-3.5 w-3.5" />
              {locale === 'vi' ? 'Phím Tắt Control Plane' : 'Control Plane Shortcuts'}
            </span>
            <button
              type="button"
              onClick={() => setShortcutsOpen(false)}
              className="rounded border border-[var(--vg-border)] p-0.5 text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]"
              aria-label="Close shortcuts"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-1.5 font-mono text-[11px]">
            {[
              { k: '1-4', d: locale === 'vi' ? 'Chuyển phân hệ chuyên sâu' : 'Switch deep suite' },
              { k: 'Space', d: locale === 'vi' ? 'Chạy / Tạm dừng kịch bản' : 'Play / Pause execution' },
              { k: 'N', d: locale === 'vi' ? 'Chạy từng bước đơn' : 'Step single node' },
              { k: 'R', d: locale === 'vi' ? 'Đặt lại kịch bản & góc đồ thị' : 'Reset run & graph camera' },
              { k: 'L', d: locale === 'vi' ? 'Đổi ngôn ngữ EN / VI' : 'Toggle EN / VI language' },
              { k: 'Ctrl+K', d: locale === 'vi' ? 'Mở Command Palette' : 'Open Command Palette' },
            ].map((item) => (
              <div key={item.k} className="flex items-center justify-between gap-2">
                <span className="text-[var(--vg-text-muted)]">{item.d}</span>
                <kbd className="rounded border border-[var(--vg-border)] bg-[var(--vg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--vg-text)]">
                  {item.k}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      )}
      {docsOpen && (
        <Suspense fallback={null}>
          <ProjectDocsDrawer
            open={docsOpen}
            locale={locale}
            theme={theme}
            onClose={() => setDocsOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
