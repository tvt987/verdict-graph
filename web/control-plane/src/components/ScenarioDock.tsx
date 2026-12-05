import React, { useState } from 'react';
import {
  AlertTriangle,
  FastForward,
  GitFork,
  KeyRound,
  Pause,
  Play,
  RefreshCw,
  Server,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import type {
  ControlPlaneRun,
  Locale,
  RuntimeMode,
  ScenarioId,
} from '../types/protocol';
import type { Translations } from '../i18n/translations';
import { SCENARIOS } from '../engine/scenarios';
import type { ByokConfig } from '../engine/remoteBridge';

interface ScenarioDockProps {
  t: Translations;
  locale: Locale;
  run: ControlPlaneRun;
  isPlaying: boolean;
  onSelectScenario: (id: ScenarioId, autoPlay?: boolean) => void;
  onTogglePlay: () => void;
  onStep: () => void;
  onRunInstant: () => void;
  onReset: () => void;
  runtimeMode: RuntimeMode;
  onChangeRuntimeMode: (mode: RuntimeMode) => void;
  clusterOnline: boolean;
  onReprobeCluster: () => void;
  byokConfig: ByokConfig;
  onChangeByokConfig: (cfg: ByokConfig) => void;
}

const SCENARIO_ICON: Record<ScenarioId, React.ReactNode> = {
  outage_rollback: <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />,
  prompt_injection: <ShieldAlert className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />,
  a2a_financial_audit: <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />,
  hallucination_fork: <GitFork className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />,
};

export const ScenarioDock: React.FC<ScenarioDockProps> = ({
  t,
  locale,
  run,
  isPlaying,
  onSelectScenario,
  onTogglePlay,
  onStep,
  onRunInstant,
  onReset,
  runtimeMode,
  onChangeRuntimeMode,
  byokConfig,
  onChangeByokConfig,
}) => {
  const [showByokFields, setShowByokFields] = useState(false);
  const activeBranch = run.branches[run.active_branch_id];
  const completedSteps = activeBranch.checkpoints.length;
  const totalTokens = activeBranch.total_input_tokens + activeBranch.total_output_tokens;
  const isVi = locale === 'vi';

  return (
    <aside className="flex flex-col gap-3">
      <section className="vg-panel rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between gap-1.5">
          <span className="font-mono text-[10px] font-bold tracking-wider text-[var(--vg-text-muted)]">
            {t.controlsHeading}
          </span>
          <span
            className="rounded-full border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] px-2 py-0.5 font-mono text-[9.5px] font-bold text-[var(--vg-accent)]"
            data-testid="run-status-pill"
          >
            {run.status.toUpperCase()}
          </span>
        </div>

        <div className="mb-2.5 grid grid-cols-3 gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] p-2 font-mono text-[10px]">
          <div>
            <span className="block text-[9px] text-[var(--vg-text-dim)]">{t.finopsCost}</span>
            <span className="font-bold text-[var(--vg-text)]" data-testid="ticker-cost">
              ${activeBranch.total_cost_usd.toFixed(4)}
            </span>
          </div>
          <div>
            <span className="block text-[9px] text-[var(--vg-text-dim)]">{t.finopsTokens}</span>
            <span className="font-bold text-[var(--vg-text)]" data-testid="ticker-tokens">
              {totalTokens.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="block text-[9px] text-[var(--vg-text-dim)]">GRD</span>
            <span
              className="font-bold text-emerald-700 dark:text-emerald-400"
              data-testid="ticker-groundedness"
            >
              {activeBranch.groundedness > 0 ? activeBranch.groundedness.toFixed(2) : '--'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            disabled={run.status === 'paused_hitl' || (run.pending_steps.length === 0 && !isPlaying)}
            data-testid="btn-play-pause"
            className="flex items-center justify-center gap-1 rounded-lg border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] px-2 py-1.5 font-mono text-[10.5px] font-bold text-[var(--vg-accent)] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            <span>{isPlaying ? t.pause : t.play}</span>
          </button>

          <button
            type="button"
            onClick={onStep}
            disabled={run.status === 'paused_hitl' || run.pending_steps.length === 0}
            data-testid="btn-step"
            className="flex items-center justify-center gap-1 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] px-2 py-1.5 font-mono text-[10.5px] font-semibold text-[var(--vg-text)] transition-colors hover:border-[var(--vg-accent-border)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <SkipForward className="h-3 w-3" />
            <span>{t.step}</span>
          </button>

          <button
            type="button"
            onClick={onRunInstant}
            disabled={run.status === 'paused_hitl' || run.pending_steps.length === 0}
            data-testid="btn-instant"
            className="flex items-center justify-center gap-1 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] px-2 py-1.5 font-mono text-[10.5px] font-semibold text-[var(--vg-text)] transition-colors hover:border-[var(--vg-accent-border)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FastForward className="h-3 w-3" />
            <span>{t.instant}</span>
          </button>

          <button
            type="button"
            onClick={onReset}
            data-testid="btn-reset"
            className="flex items-center justify-center gap-1 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] px-2 py-1.5 font-mono text-[10.5px] font-semibold text-[var(--vg-text-muted)] transition-colors hover:border-rose-500/45 hover:text-rose-700 dark:hover:text-rose-400"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{t.reset}</span>
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between font-mono text-[10px]">
          <span className="text-[var(--vg-text-dim)]">CHECKPOINTS</span>
          <span className="font-semibold text-[var(--vg-text)]">
            {completedSteps} / {Math.max(run.total_planned_steps, completedSteps)}
          </span>
        </div>
      </section>

      <section className="vg-panel rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-mono text-[10px] font-bold tracking-wider text-[var(--vg-text-muted)]">
            {t.scenariosHeading}
          </h2>
          <span className="font-mono text-[9.5px] font-semibold text-[var(--vg-text-dim)]">
            4 CASES
          </span>
        </div>

        <div className="flex flex-col gap-1.5">
          {SCENARIOS.map((sc) => {
            const active = run.scenario_id === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                data-testid={`scenario-btn-${sc.id}`}
                onClick={() => onSelectScenario(sc.id, true)}
                className={`rounded-lg border p-2.5 text-left transition-colors ${
                  active
                    ? 'border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)]'
                    : 'border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] hover:border-[var(--vg-accent-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    {SCENARIO_ICON[sc.id]}
                    <span className="font-mono text-[10px] font-bold text-[var(--vg-text-dim)]">
                      {sc.code}
                    </span>
                  </div>
                  <span className="font-mono text-[9px] font-semibold text-[var(--vg-accent)]">
                    {sc.tags[0]}
                  </span>
                </div>
                <p className="mt-1 font-display text-xs font-bold leading-snug text-[var(--vg-text)]">
                  {isVi ? sc.titleVi : sc.title}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      <section className="vg-panel rounded-xl p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-mono text-[10px] font-bold tracking-wider text-[var(--vg-text-muted)]">
            {t.runtimeHeading}
          </h2>
          <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
            TWIN READY
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1">
          {(
            [
              {
                id: 'browser',
                label: 'Twin',
                icon: <Sparkles className="h-3 w-3 text-[var(--vg-accent)]" />,
              },
              {
                id: 'python',
                label: 'FastAPI',
                icon: <Server className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />,
              },
              {
                id: 'byok',
                label: 'BYOK',
                icon: <KeyRound className="h-3 w-3 text-amber-600 dark:text-amber-400" />,
              },
            ] as Array<{ id: RuntimeMode; label: string; icon: React.ReactNode }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onChangeRuntimeMode(item.id);
                if (item.id === 'byok') setShowByokFields(true);
              }}
              className={`flex items-center justify-center gap-1 rounded-md border px-1.5 py-1.5 font-mono text-[10px] font-semibold transition-colors ${
                runtimeMode === item.id
                  ? 'border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] text-[var(--vg-text)]'
                  : 'border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] text-[var(--vg-text-muted)]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {runtimeMode === 'byok' && showByokFields && (
          <div className="mt-2 flex flex-col gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/8 p-2">
            <input
              type="text"
              value={byokConfig.model}
              onChange={(e) => onChangeByokConfig({ ...byokConfig, model: e.target.value })}
              placeholder="gemini-2.5-flash"
              className="w-full rounded border border-[var(--vg-border)] bg-[var(--vg-code-bg)] px-2 py-1 font-mono text-[10.5px] text-[var(--vg-text)] outline-none"
            />
          </div>
        )}
      </section>
    </aside>
  );
};
