import React, { startTransition, useDeferredValue, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  FileSearch,
  GitFork,
  Network,
  ShieldAlert,
  Sliders,
} from 'lucide-react';
import type {
  Checkpoint,
  ControlPlaneRun,
  HitlAction,
  Locale,
  NodeId,
  NodeMeta,
  ScenarioId,
  WireTab,
} from '../types/protocol';
import type { Translations } from '../i18n/translations';
import type { WorkspaceTab } from './TopBar';
import type { StageVisualMode } from '../stage/verdictCanvasRenderer';
import type { RedTeamSimulationResult } from '../engine/redTeamClassifier';
import {
  type MultiModelRoutingPolicy,
  computeFinOpsSimulation,
  computeMultiModelFinOpsMatrix,
  extractBranchFinOpsMetrics,
} from '../engine/finopsSimulator';
import {
  buildSignedAuditBundle,
  triggerAuditBundleDownload,
} from '../engine/auditExport';
import { HitlBanner } from './HitlBanner';
import { VerdictOutputPanel } from './VerdictOutputPanel';
import { GraphForensicsLab } from './GraphForensicsLab';
import { DagWaterfallReplay } from './DagWaterfallReplay';
import { WorkflowDagBuilder } from './WorkflowDagBuilder';
import { PromptFirewallLab } from './PromptFirewallLab';
import { RedTeamSandbox } from './RedTeamSandbox';
import { ModelRoutingArena } from './ModelRoutingArena';
import { FinOpsSimulatorPanel } from './FinOpsSimulatorPanel';
import { TimeTravelPanel } from './TimeTravelPanel';
import { WireInspector } from './WireInspector';
import { NodeInspectorModal } from './NodeInspectorModal';
import { CommandPalette } from './CommandPalette';
import { EnterpriseLicenseModal } from './EnterpriseLicenseModal';

interface DeepWorkbenchProps {
  t: Translations;
  locale: Locale;
  theme: 'light' | 'dark';
  activeWorkspace: WorkspaceTab;
  onSelectWorkspace: (tab: WorkspaceTab, scrollBelowFold?: boolean) => void;
  run: ControlPlaneRun;
  selectedNodeMeta: NodeMeta | null;
  selectedNodeCheckpoint: Checkpoint | null;
  onSelectNode: (id: NodeId | null) => void;
  selectedCheckpointId: string | null;
  onSelectCheckpoint: (id: string | null) => void;
  onSelectBranch: (branchId: string) => void;
  onHitlDecide: (action: HitlAction, canaryPercent: number) => void;
  onForkAndReplay: (checkpointId: string, overrides: Record<string, unknown>) => void;
  onLaunchScenarioDFork: () => void;
  wireTab: WireTab;
  onChangeWireTab: (tab: WireTab) => void;
  redTeamResult: RedTeamSimulationResult | null;
  onSetRedTeamResult: (res: RedTeamSimulationResult | null) => void;
  exportTriggerSeq: number;
  onExportCompleted: () => void;
  auditExportedRecently: boolean;
  onRequestExport: () => void;
  cmdOpen: boolean;
  onCloseCmd: () => void;
  licenseOpen: boolean;
  onOpenLicense: () => void;
  onCloseLicense: () => void;
  onSelectScenario: (id: ScenarioId) => void;
  onToggleTheme: () => void;
  onToggleLocale: () => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onRunInstant: () => void;
  onReset: () => void;
  onTriggerStageMode: (mode: StageVisualMode) => void;
  byokVerdictOverride: string | null;
}

export const DeepWorkbench: React.FC<DeepWorkbenchProps> = (props) => {
  const {
    t,
    locale,
    theme,
    activeWorkspace,
    onSelectWorkspace,
    run,
    selectedNodeMeta,
    selectedNodeCheckpoint,
    onSelectNode,
    selectedCheckpointId,
    onSelectCheckpoint,
    onSelectBranch,
    onHitlDecide,
    onForkAndReplay,
    onLaunchScenarioDFork,
    wireTab,
    onChangeWireTab,
    redTeamResult,
    onSetRedTeamResult,
    exportTriggerSeq,
    onExportCompleted,
    auditExportedRecently,
    onRequestExport,
    cmdOpen,
    onCloseCmd,
    licenseOpen,
    onOpenLicense,
    onCloseLicense,
    onSelectScenario,
    onToggleTheme,
    onToggleLocale,
    onTogglePlay,
    onStep,
    onRunInstant,
    onReset,
    onTriggerStageMode,
    byokVerdictOverride,
  } = props;

  const isVi = locale === 'vi';
  const [monthlyCalls, setMonthlyCalls] = useState<number>(2_000_000);
  const [cacheHitRatePct, setCacheHitRatePct] = useState<number>(45);
  const [routerPolicy, setRouterPolicy] = useState<MultiModelRoutingPolicy>('balanced_hybrid');
  const [showLegacyFinOps, setShowLegacyFinOps] = useState<boolean>(false);
  const [orchestratorSub, setOrchestratorSub] = useState<'forensics' | 'builder'>('forensics');
  const [presetTriggerCount, setPresetTriggerCount] = useState<number>(0);

  const activeBranch = run.branches[run.active_branch_id];
  const deferredMonthlyCalls = useDeferredValue(monthlyCalls);
  const deferredCacheHitRatePct = useDeferredValue(cacheHitRatePct);
  const deferredRouterPolicy = useDeferredValue(routerPolicy);
  const deferredRun = useDeferredValue(run);

  const finopsSimulation = useMemo(() => {
    const extracted = extractBranchFinOpsMetrics(deferredRun);
    return computeFinOpsSimulation({
      routingPolicy: deferredRouterPolicy === 'quality_first' ? 'frontier_only' : 'tiered_cascade',
      monthlyRuns: Math.min(5_000_000, deferredMonthlyCalls),
      mainBranch: extracted.mainBranch,
      forkBranch: extracted.forkBranch,
      sourceMode: extracted.sourceMode,
    });
  }, [deferredMonthlyCalls, deferredRouterPolicy, deferredRun]);

  const multiModelMatrix = useMemo(
    () =>
      computeMultiModelFinOpsMatrix({
        monthlyCalls: deferredMonthlyCalls,
        cacheHitRatePct: deferredCacheHitRatePct,
        policy: deferredRouterPolicy,
      }),
    [deferredCacheHitRatePct, deferredMonthlyCalls, deferredRouterPolicy]
  );

  // Execute OTLP + Ed25519 Signed Audit Bundle download when triggered from TopBar or Audit Suite
  useEffect(() => {
    if (exportTriggerSeq === 0) return;
    const bundle = buildSignedAuditBundle(run, {
      redTeamResult,
      finopsResult: finopsSimulation,
    });
    triggerAuditBundleDownload(bundle);
    onExportCompleted();
  }, [exportTriggerSeq, finopsSimulation, onExportCompleted, redTeamResult, run]);

  const suiteTabs: Array<{
    id: WorkspaceTab;
    labelEn: string;
    labelVi: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'orchestrator',
      labelEn: 'Forensics, HITL & DAG Builder',
      labelVi: 'Pháp Y Đồ Thị, HITL & Thiết Kế DAG',
      icon: <Network className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'firewall',
      labelEn: 'OWASP LLM01-10 Firewall & Red-Team',
      labelVi: 'Tường Lửa OWASP LLM01-10 & Red-Team',
      icon: <ShieldAlert className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'routing',
      labelEn: '6-Model Pareto Routing Arena',
      labelVi: 'Đấu Trường Định Tuyến 6 Model Pareto',
      icon: <Sliders className="h-3.5 w-3.5 shrink-0" />,
    },
    {
      id: 'audit',
      labelEn: 'CP-02 Time-Travel Fork & OTLP Wire',
      labelVi: 'Du Hành Thời Gian CP-02 & Gói Tin OTLP',
      icon: <FileSearch className="h-3.5 w-3.5 shrink-0" />,
    },
  ];

  return (
    <div id="coupled-deep-workbench" data-testid="coupled-deep-workbench" className="flex flex-col gap-5">
      {selectedNodeMeta && (
        <NodeInspectorModal
          t={t}
          run={run}
          node={selectedNodeMeta}
          checkpoint={selectedNodeCheckpoint}
          onSelectNode={(id) => onSelectNode(id)}
          onClose={() => onSelectNode(null)}
        />
      )}

      {/* Contextual HITL Interrupt Gate */}
      {run.status === 'paused_hitl' && run.hitl_context && (
        <HitlBanner t={t} context={run.hitl_context} onDecide={onHitlDecide} />
      )}

      {/* Docked Below-the-Fold Coupled Engineering Suites Selector (Hero Canvas Stays 100% Mounted Above!) */}
      <div className="vg-panel flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
        <div>
          <p className="font-mono text-[10px] font-bold tracking-wider text-[var(--vg-accent)]">
            {isVi
              ? 'BÀN LÀM VIỆC CHUYÊN SÂU ĐỒNG BỘ VỚI SÂN KHẤU CANVAS'
              : 'COUPLED DEEP WORKBENCH // PERSISTENT STAGE TELEMETRY'}
          </p>
          <p className="text-xs text-[var(--vg-text-muted)]">
            {isVi
              ? 'Chuyển đổi giữa 4 phân hệ kỹ thuật bên dưới mà không ngắt kết nối đồ thị 60 FPS phía trên'
              : 'Switch across all 4 engineering suites below while keeping the 60 FPS hero stage live'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {suiteTabs.map((st) => {
            const active = activeWorkspace === st.id;
            return (
              <button
                key={st.id}
                type="button"
                data-testid={`workbench-tab-${st.id}`}
                onClick={() => onSelectWorkspace(st.id, false)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] text-[var(--vg-accent)]'
                    : 'border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                }`}
              >
                {st.icon}
                <span>{isVi ? st.labelVi : st.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SUITE 1: GRAPH FORENSICS, VERDICT OUTPUT, WATERFALL REPLAY & CUSTOM DAG BUILDER */}
      {activeWorkspace === 'orchestrator' && (
        <div className="flex flex-col gap-5" data-testid="workspace-orchestrator">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--vg-border)] bg-[var(--vg-surface)] px-3.5 py-2">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--vg-text-muted)]">
              {isVi ? 'CHẾ ĐỘ PHÂN TÍCH ĐỒ THỊ' : 'DAG SUITE VIEW'}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                data-testid="orchestrator-sub-forensics"
                onClick={() => startTransition(() => setOrchestratorSub('forensics'))}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-semibold transition-colors ${
                  orchestratorSub === 'forensics'
                    ? 'border-[var(--vg-accent-border)] bg-[var(--vg-panel)] text-[var(--vg-accent)]'
                    : 'border-transparent text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                }`}
              >
                {isVi ? 'PageRank · Tarjan · Benford' : 'PageRank · Tarjan · Benford'}
              </button>
              <button
                type="button"
                data-testid="orchestrator-sub-builder"
                onClick={() => startTransition(() => setOrchestratorSub('builder'))}
                className={`rounded-lg border px-2.5 py-1 font-mono text-[10.5px] font-semibold transition-colors ${
                  orchestratorSub === 'builder'
                    ? 'border-[var(--vg-accent-border)] bg-[var(--vg-panel)] text-[var(--vg-accent)]'
                    : 'border-transparent text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                }`}
              >
                {isVi ? 'Thác P95 & Trình Dựng DAG' : 'P95 Waterfall & DAG Builder'}
              </button>
            </div>
          </div>

          {orchestratorSub === 'forensics' ? (
            <>
              <GraphForensicsLab
                locale={locale}
                onTriggerStageShockwave={() => onTriggerStageMode('shockwave_intercept')}
                onTriggerStageXray={() => onTriggerStageMode('xray_cutaway')}
              />

              <VerdictOutputPanel
                t={t}
                branch={activeBranch}
                scenarioId={run.scenario_id}
                hasForks={Object.keys(run.branches).length > 1}
                onQuickLoadForkPreset={() => {
                  setPresetTriggerCount((c) => c + 1);
                  onSelectWorkspace('audit', false);
                }}
                byokVerdictOverride={byokVerdictOverride}
              />
            </>
          ) : (
            <>
              <DagWaterfallReplay t={t} run={run} />
              <WorkflowDagBuilder t={t} locale={locale} />
            </>
          )}
        </div>
      )}

      {/* SUITE 2: OWASP PROMPT FIREWALL & RED-TEAM SANDBOX */}
      {activeWorkspace === 'firewall' && (
        <div className="flex flex-col gap-5" data-testid="workspace-firewall">
          <PromptFirewallLab t={t} locale={locale} />

          <RedTeamSandbox
            t={t}
            locale={locale}
            activeResult={redTeamResult}
            onSimulateAttack={(res) => {
              onSetRedTeamResult(res);
              if (!res.passed) onTriggerStageMode('shockwave_intercept');
            }}
            onClearOverlay={() => onSetRedTeamResult(null)}
          />
        </div>
      )}

      {/* SUITE 3: 6-MODEL PARETO ROUTING ARENA & BRANCH FINOPS MATRIX */}
      {activeWorkspace === 'routing' && (
        <div className="flex flex-col gap-5" data-testid="workspace-routing">
          <ModelRoutingArena t={t} locale={locale} theme={theme} />

          <div className="vg-panel overflow-hidden rounded-xl">
            <button
              type="button"
              onClick={() => setShowLegacyFinOps((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[var(--vg-surface-hover)]"
            >
              <div>
                <p className="font-display text-sm font-bold text-[var(--vg-text)]">
                  {isVi
                    ? 'Ma Trận FinOps Nhánh A/B & Bộ Định Tuyến 4 Tầng'
                    : 'Time-Travel Branch A/B FinOps Matrix & 4-Model Cascade Router'}
                </p>
                <p className="text-xs text-[var(--vg-text-muted)]">
                  {isVi
                    ? 'So sánh độ xác thực kịch bản D và tiết kiệm chi phí phân tầng'
                    : 'Compare Scenario D Time-Travel Fork groundedness lift and tiered cascade economics'}
                </p>
              </div>
              {showLegacyFinOps ? (
                <ChevronUp className="h-4 w-4 text-[var(--vg-text-muted)]" />
              ) : (
                <ChevronDown className="h-4 w-4 text-[var(--vg-text-muted)]" />
              )}
            </button>

            {showLegacyFinOps && (
              <div className="border-t border-[var(--vg-border)] p-4">
                <FinOpsSimulatorPanel
                  t={t}
                  monthlyCalls={monthlyCalls}
                  onChangeMonthlyCalls={setMonthlyCalls}
                  cacheHitRatePct={cacheHitRatePct}
                  onChangeCacheHitRatePct={setCacheHitRatePct}
                  routerPolicy={routerPolicy}
                  onChangeRouterPolicy={setRouterPolicy}
                  matrix={multiModelMatrix}
                  branchSimulation={finopsSimulation}
                  onLaunchScenarioDFork={() => {
                    onLaunchScenarioDFork();
                    onTriggerStageMode('xray_cutaway');
                    onSelectWorkspace('audit', false);
                  }}
                  onExportAuditBundle={onRequestExport}
                  auditExportedRecently={auditExportedRecently}
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUITE 4: CP-02 TIME-TRAVEL FORK DIFF, 3-PROTOCOL WIRE & SIGNED OTLP BUNDLE */}
      {activeWorkspace === 'audit' && (
        <div className="flex flex-col gap-5" data-testid="workspace-audit">
          <section className="vg-panel flex flex-wrap items-center justify-between gap-4 rounded-xl px-5 py-4">
            <div>
              <h2 className="font-display text-base font-bold tracking-tight text-[var(--vg-text)]">
                {isVi
                  ? 'Kiểm Toán CP-02 RFC 6902, So Sánh Nhánh & Gói Tin 3 Giao Thức OTLP'
                  : 'Audit Trail, CP-02 RFC 6902 Fork Diff & 3-Protocol Wire Telemetry'}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--vg-text-muted)]">
                {isVi
                  ? 'Soi checkpoint bất biến, chạy lại nhánh từ CP-02 và xuất gói kiểm toán ký số Ed25519'
                  : 'Inspect immutable checkpoints, replay from CP-02, and export Ed25519-signed OTLP bundles'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onLaunchScenarioDFork();
                  onTriggerStageMode('xray_cutaway');
                }}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--vg-accent)] transition-colors hover:opacity-90"
              >
                <GitFork className="h-3.5 w-3.5" />
                <span>{t.finopsLaunchForkBtn}</span>
              </button>
              <button
                type="button"
                onClick={onRequestExport}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-3 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
              >
                {auditExportedRecently ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>{t.exportAuditSaved}</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
                    <span>Export Signed OTLP Bundle</span>
                  </>
                )}
              </button>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-6">
              <TimeTravelPanel
                t={t}
                run={run}
                selectedCheckpointId={selectedCheckpointId}
                onSelectCheckpoint={onSelectCheckpoint}
                onSelectBranch={onSelectBranch}
                onForkAndReplay={(cpId, ov) => {
                  onForkAndReplay(cpId, ov);
                  onTriggerStageMode('xray_cutaway');
                }}
                presetTriggerCount={presetTriggerCount}
              />
            </div>
            <div id="wire-inspector-deck" className="xl:col-span-6">
              <WireInspector
                t={t}
                run={run}
                activeTab={wireTab}
                onChangeTab={onChangeWireTab}
              />
            </div>
          </div>
        </div>
      )}

      <CommandPalette
        open={cmdOpen}
        t={t}
        onClose={onCloseCmd}
        onSelectWorkspace={(tab) => onSelectWorkspace(tab, true)}
        onSelectScenario={onSelectScenario}
        onSelectWireTab={onChangeWireTab}
        onToggleTheme={onToggleTheme}
        onToggleLocale={onToggleLocale}
        onTogglePlay={onTogglePlay}
        onStep={onStep}
        onRunInstant={onRunInstant}
        onReset={onReset}
        onExportAuditBundle={onRequestExport}
        onOpenLicenseModal={onOpenLicense}
      />

      <EnterpriseLicenseModal
        open={licenseOpen}
        t={t}
        locale={locale}
        onClose={onCloseLicense}
      />
    </div>
  );
};

export default DeepWorkbench;
