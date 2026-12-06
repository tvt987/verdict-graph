import React from 'react';
import {
  AlertTriangle,
  Inbox,
  Pause,
  Play,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  LIVING_PHASE_ORDER,
  LIVING_PHASE_SPECS,
  type LivingPhaseAccent,
  type LivingPhaseId,
} from '../engine/livingWorldDirector';

interface LivingChoreographyBarProps {
  isVi: boolean;
  activePhase: LivingPhaseId;
  autoCycle: boolean;
  reducedMotion: boolean;
  onSelectPhase: (phase: LivingPhaseId) => void;
  onToggleAutoCycle: () => void;
}

const PHASE_ICON: Record<LivingPhaseId, React.ReactNode> = {
  claim_ingest: <Inbox className="h-3 w-3 shrink-0" />,
  contradiction_probe: <AlertTriangle className="h-3 w-3 shrink-0" />,
  policy_adjudicate: <Scale className="h-3 w-3 shrink-0" />,
  signed_verdict: <ShieldCheck className="h-3 w-3 shrink-0" />,
};

function getActivePillClasses(accent: LivingPhaseAccent): string {
  if (accent === 'amber') {
    return 'border-amber-600 bg-amber-600 text-white dark:border-amber-500 dark:bg-amber-500 dark:text-slate-950';
  }
  if (accent === 'emerald') {
    return 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 dark:text-slate-950';
  }
  if (accent === 'teal') {
    return 'border-teal-600 bg-teal-600 text-white dark:border-teal-500 dark:bg-teal-500 dark:text-slate-950';
  }
  return 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500 dark:text-white';
}

function getActiveDotClass(accent: LivingPhaseAccent): string {
  if (accent === 'amber') return 'bg-amber-500';
  if (accent === 'emerald') return 'bg-emerald-500';
  if (accent === 'teal') return 'bg-teal-500';
  return 'bg-indigo-500';
}

export const LivingChoreographyBar: React.FC<LivingChoreographyBarProps> = ({
  isVi,
  activePhase,
  autoCycle,
  reducedMotion,
  onSelectPhase,
  onToggleAutoCycle,
}) => {
  const activeSpec = LIVING_PHASE_SPECS[activePhase];

  return (
    <div
      data-testid="living-choreography-bar"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--vg-border)] bg-[var(--vg-panel)] px-3.5 py-1.5 sm:px-4"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1.5 pr-1 font-mono text-[9.5px] font-bold uppercase tracking-wider text-[var(--vg-text-muted)]">
          <span className={`h-2 w-2 shrink-0 rounded-full ${getActiveDotClass(activeSpec.accent)}`} />
          <Users className="h-3 w-3 shrink-0 text-[var(--vg-accent)]" />
          <span>{isVi ? 'Đạo Diễn' : 'Director'}</span>
        </span>

        <div
          role="group"
          aria-label={isVi ? 'Pha hoạt động đồ thị sống' : 'Living graph choreography phases'}
          className="flex flex-wrap items-center gap-1"
        >
          {LIVING_PHASE_ORDER.map((phaseId) => {
            const spec = LIVING_PHASE_SPECS[phaseId];
            const isActive = activePhase === phaseId;
            return (
              <button
                key={phaseId}
                type="button"
                data-testid={`living-phase-${phaseId}`}
                aria-pressed={isActive}
                onClick={() => onSelectPhase(phaseId)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold transition-colors ${
                  isActive
                    ? getActivePillClasses(spec.accent)
                    : 'border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-text-muted)] hover:border-[var(--vg-accent-border)] hover:text-[var(--vg-text)]'
                }`}
              >
                {PHASE_ICON[phaseId]}
                <span className="opacity-75">{spec.index}</span>
                <span>{isVi ? spec.labelVi : spec.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <span
          data-testid="living-phase-summary"
          className="hidden max-w-[300px] truncate font-mono text-[10px] text-[var(--vg-text-muted)] 2xl:inline"
          title={isVi ? activeSpec.summaryVi : activeSpec.summaryEn}
        >
          {isVi ? activeSpec.summaryVi : activeSpec.summaryEn}
        </span>

        <button
          type="button"
          data-testid="living-autocycle-toggle"
          aria-pressed={autoCycle && !reducedMotion}
          disabled={reducedMotion}
          onClick={onToggleAutoCycle}
          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            autoCycle && !reducedMotion
              ? 'border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] text-[var(--vg-accent)]'
              : 'border-[var(--vg-border)] bg-[var(--vg-surface)] text-[var(--vg-text-muted)] hover:border-[var(--vg-accent-border)] hover:text-[var(--vg-text)]'
          }`}
        >
          {autoCycle && !reducedMotion ? (
            <Pause className="h-2.5 w-2.5 shrink-0" />
          ) : (
            <Play className="h-2.5 w-2.5 shrink-0" />
          )}
          <span>
            {reducedMotion
              ? isVi
                ? 'Tĩnh'
                : 'Calm'
              : isVi
                ? 'Tự Động'
                : 'Auto-Cycle'}
          </span>
        </button>
      </div>
    </div>
  );
};
