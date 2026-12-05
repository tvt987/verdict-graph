import React from 'react';
import { Activity, AlertTriangle, ShieldCheck, X } from 'lucide-react';
import type {
  DebuggerNode,
  GraphDebuggerState,
  ModelTier,
} from '../engines/interactiveGraphDebuggerEngine';

interface StageTelemetryBannersProps {
  isVi: boolean;
  dbg: GraphDebuggerState;
  pausedNode: DebuggerNode | null;
  onUpdateModelTier: (tier: ModelTier) => void;
  onStepOver: () => void;
  onResumeBp: () => void;
  onDismissBanner: () => void;
  onCloseFork: () => void;
}

export const StageTelemetryBanners: React.FC<StageTelemetryBannersProps> = ({
  isVi,
  dbg,
  pausedNode,
  onUpdateModelTier,
  onStepOver,
  onResumeBp,
  onDismissBanner,
  onCloseFork,
}) => {
  return (
    <>
      {dbg.executionMode === 'PAUSED_AT_BREAKPOINT' && pausedNode && (
        <div
          data-testid="breakpoint-inspector-bar"
          className="flex flex-wrap items-center justify-between gap-2.5 border-t border-rose-500/40 bg-rose-500/[0.08] px-4 py-2 font-mono text-[10.5px]"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded bg-rose-600 px-2 py-0.5 font-bold text-white">
              BP PAUSED // {pausedNode.index} {pausedNode.title}
            </span>
            <span className="text-[var(--vg-text-muted)]">
              Tier: {dbg.checkpointState.modelTier.toUpperCase()} · ragTopK={dbg.checkpointState.ragTopK}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(['frontier', 'balanced', 'fast'] as ModelTier[]).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => onUpdateModelTier(tier)}
                className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                  dbg.checkpointState.modelTier === tier
                    ? 'border-[var(--vg-accent)] bg-[var(--vg-accent)] text-white'
                    : 'border-[var(--vg-border)] bg-[var(--vg-panel)] text-[var(--vg-text)]'
                }`}
              >
                {tier.toUpperCase()}
              </button>
            ))}
            <button
              type="button"
              onClick={onStepOver}
              className="rounded border border-[var(--vg-border)] bg-[var(--vg-panel)] px-2.5 py-0.5 font-bold text-[var(--vg-text)]"
            >
              Step Over
            </button>
            <button
              type="button"
              onClick={onResumeBp}
              className="rounded bg-emerald-600 px-2.5 py-0.5 font-bold text-white"
            >
              Resume
            </button>
          </div>
        </div>
      )}

      {dbg.lastInterceptBanner && (
        <div
          data-testid="debugger-intercept-banner"
          className={`flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2 ${
            dbg.lastInterceptBanner.blocked
              ? 'border-emerald-500/35 bg-emerald-500/[0.08] text-emerald-900 dark:text-emerald-200'
              : 'border-rose-500/45 bg-rose-500/[0.09] text-rose-900 dark:text-rose-200'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2 font-mono text-[10.5px]">
            {dbg.lastInterceptBanner.blocked ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600 dark:text-amber-400" />
            )}
            <span className="font-bold">{dbg.lastInterceptBanner.title}</span>
            <span className="rounded bg-[var(--vg-panel)] px-1.5 py-0.5 text-[9.5px] text-[var(--vg-text)]">
              {dbg.lastInterceptBanner.ruleId}
            </span>
            <span className="hidden text-xs opacity-90 lg:inline">
              — {dbg.lastInterceptBanner.detail}
            </span>
          </div>
          <button
            type="button"
            aria-label="Dismiss intercept alert"
            onClick={onDismissBanner}
            className="rounded p-1 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {dbg.forkRace?.active && (
        <div
          data-testid="dual-fork-race-strip"
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vg-border)] bg-[var(--vg-surface-subtle)] px-4 py-2 font-mono text-[10.5px]"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-bold text-[var(--vg-accent)]">
              <Activity className="h-3.5 w-3.5" />
              <span>CP-02 DUAL FORK RACE:</span>
            </span>
            <span className="text-rose-700 dark:text-rose-300">
              Branch A Frontier: ${dbg.forkRace.mainBranch.cumulativeCostUsd.toFixed(4)} ·{' '}
              {dbg.forkRace.mainBranch.groundedness.toFixed(2)} GRD
            </span>
            <span className="text-emerald-700 dark:text-emerald-300">
              Branch B Guarded: ${dbg.forkRace.forkBranch.cumulativeCostUsd.toFixed(4)} (-
              {dbg.forkRace.costSavingsPct}% USD) ·{' '}
              {dbg.forkRace.forkBranch.groundedness.toFixed(2)} GRD
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseFork}
            className="rounded border border-[var(--vg-border)] bg-[var(--vg-panel)] px-2 py-0.5 text-[10px] font-semibold text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]"
          >
            {isVi ? 'Đóng So Sánh' : 'Close Fork'}
          </button>
        </div>
      )}
    </>
  );
};
