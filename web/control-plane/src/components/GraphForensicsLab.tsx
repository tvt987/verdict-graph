import React, { startTransition, useDeferredValue, useMemo, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  CheckCircle2,
  FileText,
  GitCompare,
  Network,
  ShieldCheck,
} from 'lucide-react';
import type { Locale } from '../types/protocol';
import {
  DagCycleValidationError,
  computeBenfordStructuringScore,
  computeCp02ForkDiff,
  computePageRankCentrality,
  detectTarjanCircularRings,
  propagateMultiHopTaint,
  topologicalSortDag,
  validateAndRunDagParity,
} from '../engine/graphForensicsEngine';

interface GraphForensicsLabProps {
  locale: Locale;
  onTriggerStageShockwave?: () => void;
  onTriggerStageXray?: () => void;
}

const VG_NODES = [
  'user_prompt',
  'planner_agent',
  'hybrid_rag',
  'mcp_tool_router',
  'owasp_firewall',
  'code_sql_sandbox',
  'critic_verifier',
];

const VG_EDGES = [
  { source: 'user_prompt', target: 'planner_agent', weight: 1.0 },
  { source: 'user_prompt', target: 'hybrid_rag', weight: 1.0 },
  { source: 'planner_agent', target: 'mcp_tool_router', weight: 1.0 },
  { source: 'planner_agent', target: 'owasp_firewall', weight: 1.0 },
  { source: 'hybrid_rag', target: 'owasp_firewall', weight: 1.0 },
  { source: 'hybrid_rag', target: 'code_sql_sandbox', weight: 1.0 },
  { source: 'mcp_tool_router', target: 'critic_verifier', weight: 1.0 },
  { source: 'owasp_firewall', target: 'critic_verifier', weight: 1.0 },
  { source: 'code_sql_sandbox', target: 'critic_verifier', weight: 1.0 },
  { source: 'critic_verifier', target: 'planner_agent', weight: 1.0 },
];

const NATURAL_SPEND = [
  108.5, 1240.0, 149.2, 1780.0, 192.4, 115.0, 215.0, 2480.0, 289.0, 312.5,
  3640.0, 418.0, 492.0, 525.0, 618.0, 742.0, 835.0, 912.0, 134.0, 205.0,
];

const SMURFING_SPEND = [
  9850.0, 9910.0, 9940.0, 9880.0, 9960.0, 9790.0, 9925.0, 9870.0, 9955.0, 9815.0,
  9930.0, 9895.0, 8950.0, 9905.0, 9840.0, 9975.0, 9860.0, 9920.0, 9830.0, 9950.0,
];

type DagTopologyPreset = 'diamond_valid' | 'cycle_3_node' | 'cycle_2_node' | 'self_loop';

export const GraphForensicsLab: React.FC<GraphForensicsLabProps> = ({
  locale,
  onTriggerStageShockwave,
  onTriggerStageXray,
}) => {
  const [quarantineStrict, setQuarantineStrict] = useState(true);
  const [benfordMode, setBenfordMode] = useState<'natural' | 'smurfing'>('natural');
  const [dagPreset, setDagPreset] = useState<DagTopologyPreset>('diamond_valid');

  const deferredQuarantineStrict = useDeferredValue(quarantineStrict);
  const deferredBenfordMode = useDeferredValue(benfordMode);
  const deferredDagPreset = useDeferredValue(dagPreset);

  const isVi = locale === 'vi';

  const pagerank = useMemo(
    () => computePageRankCentrality(VG_NODES, VG_EDGES, 0.85),
    []
  );

  const tarjan = useMemo(
    () => detectTarjanCircularRings(VG_NODES, VG_EDGES),
    []
  );

  const taint = useMemo(() => {
    const forwardEdges = VG_EDGES.filter(
      (e) => !(e.source === 'critic_verifier' && e.target === 'planner_agent')
    ).map((e) => ({ source: e.source, target: e.target, transmission: 1.0 }));
    return propagateMultiHopTaint(
      VG_NODES,
      forwardEdges,
      { hybrid_rag: 1.0, planner_agent: 0.8 },
      deferredQuarantineStrict ? ['owasp_firewall', 'code_sql_sandbox'] : [],
      0.85,
      6
    );
  }, [deferredQuarantineStrict]);

  const benford = useMemo(
    () =>
      computeBenfordStructuringScore(
        deferredBenfordMode === 'natural' ? NATURAL_SPEND : SMURFING_SPEND
      ),
    [deferredBenfordMode]
  );

  const cp02Diff = useMemo(
    () =>
      computeCp02ForkDiff({
        checkpoint_id: 'CP-02',
        base_state: {
          top_k: 24,
          rerank: false,
          strict_grounding: false,
          model: 'claude-sonnet-4',
          stale_drafts_2022: true,
        },
        fork_overrides: {
          top_k: 8,
          rerank: true,
          strict_grounding: true,
          model: 'gemini-2.5-pro',
          citation_gate: 'SPEC-2026',
        },
        removed_keys: ['stale_drafts_2022'],
        base_metrics: {
          input_tokens: 6820,
          output_tokens: 940,
          cost_usd: 0.03456,
          latency_ms: 812.4,
          groundedness: 0.61,
        },
        fork_metrics: {
          input_tokens: 3630,
          output_tokens: 475,
          cost_usd: 0.009338,
          latency_ms: 412.2,
          groundedness: 0.99,
        },
      }),
    []
  );

  const dagValidation = useMemo(() => {
    if (deferredDagPreset === 'diamond_valid') {
      const res = validateAndRunDagParity({
        nodes: [
          { id: 'planner', role: 'planner', model: 'gemini-2.5-pro', estimated_input_tokens: 1000, estimated_output_tokens: 300 },
          { id: 'rag_scout', role: 'rag', model: 'vllm-qwen-72b', estimated_input_tokens: 1800, estimated_output_tokens: 360 },
          { id: 'sql_scout', role: 'sql', model: 'gpt-4o', estimated_input_tokens: 1200, estimated_output_tokens: 280 },
          { id: 'synthesizer', role: 'synth', model: 'claude-3.7-sonnet', estimated_input_tokens: 2200, estimated_output_tokens: 480 },
        ],
        edges: [
          { source: 'planner', target: 'rag_scout' },
          { source: 'planner', target: 'sql_scout' },
          { source: 'rag_scout', target: 'synthesizer' },
          { source: 'sql_scout', target: 'synthesizer' },
        ],
        budget: { max_tokens: 50000, max_usd: 0.5, mode: 'HARD_STOP' },
      });
      return { ok: true as const, res };
    }

    const spec =
      deferredDagPreset === 'cycle_3_node'
        ? {
            nodes: ['planner', 'scout', 'critic', 'synth'],
            edges: [
              { source: 'planner', target: 'scout' },
              { source: 'scout', target: 'critic' },
              { source: 'critic', target: 'planner' },
              { source: 'critic', target: 'synth' },
            ],
          }
        : deferredDagPreset === 'cycle_2_node'
          ? {
              nodes: ['node_a', 'node_b'],
              edges: [
                { source: 'node_a', target: 'node_b' },
                { source: 'node_b', target: 'node_a' },
              ],
            }
          : {
              nodes: ['loop_node'],
              edges: [{ source: 'loop_node', target: 'loop_node' }],
            };

    try {
      topologicalSortDag(
        spec.nodes.map((id) => ({ id })),
        spec.edges
      );
      return { ok: true as const, res: null };
    } catch (err) {
      const cycleErr = err as DagCycleValidationError;
      return {
        ok: false as const,
        code: cycleErr.code,
        witness: cycleErr.cycle_nodes,
        message: cycleErr.message,
      };
    }
  }, [deferredDagPreset]);

  const handlePrintGovernancePdf = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  return (
    <section
      data-testid="graph-forensics-lab"
      className="vg-panel rounded-xl p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--vg-border)] pb-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Network className="h-4 w-4 text-[var(--vg-accent)]" />
            <h2 className="font-display text-sm font-bold tracking-tight text-[var(--vg-text)] sm:text-base">
              {isVi
                ? 'PHÁP Y ĐỒ THỊ (PAGERANK · TARJAN SCC · BENFORD · TAINT) & KIỂM ĐỊNH KAHN DAG'
                : 'GRAPH FORENSICS (PAGERANK · TARJAN SCC · BENFORD · TAINT) & KAHN DAG VALIDATOR'}
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-[var(--vg-text-muted)]">
            {isVi
              ? 'Đối xứng toán học 1:1 giữa TypeScript FE và FastAPI BE qua tests/golden_vectors.json'
              : '1:1 cross-language parity between TypeScript FE and FastAPI BE locked by tests/golden_vectors.json'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onTriggerStageXray && (
            <button
              type="button"
              onClick={onTriggerStageXray}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--vg-accent-border)] bg-[var(--vg-accent-soft)] px-2.5 py-1.5 font-mono text-[10.5px] font-bold text-[var(--vg-accent)] transition-colors hover:opacity-90"
            >
              <GitCompare className="h-3.5 w-3.5" />
              <span>{isVi ? 'Bật X-Ray CP-02' : 'Sync Stage X-Ray'}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="print-a4-governance-btn"
            onClick={handlePrintGovernancePdf}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-surface)] px-2.5 py-1.5 font-mono text-[10.5px] font-semibold text-[var(--vg-text)] transition-colors hover:border-[var(--vg-accent-border)]"
          >
            <FileText className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{isVi ? 'Báo Cáo A4 PDF' : 'A4 Governance PDF'}</span>
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1: Kahn + 3-Color DFS Cycle Witness Validator */}
        <div className="vg-surface flex flex-col justify-between rounded-xl p-3.5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold text-[var(--vg-accent)]">
                {isVi ? 'KIỂM ĐỊNH CHU TRÌNH KAHN + DFS' : 'KAHN + 3-COLOR DFS DAG VALIDATOR'}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                  dagValidation.ok
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {dagValidation.ok ? '200 ACYCLIC' : '400 DAG_CYCLE_DETECTED'}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'diamond_valid', label: isVi ? 'Kim Cương Hợp Lệ' : 'Diamond DAG' },
                  { id: 'cycle_3_node', label: isVi ? 'Vòng 3 Node' : '3-Node Cycle' },
                  { id: 'cycle_2_node', label: isVi ? 'Vòng 2 Node' : '2-Node Cycle' },
                  { id: 'self_loop', label: isVi ? 'Tự Lặp 1 Node' : 'Self-Loop' },
                ] as Array<{ id: DagTopologyPreset; label: string }>
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`dag-preset-${item.id}`}
                  onClick={() => startTransition(() => setDagPreset(item.id))}
                  className={`rounded-md border px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                    dagPreset === item.id
                      ? 'border-[var(--vg-accent-border)] bg-[var(--vg-panel)] text-[var(--vg-accent)]'
                      : 'border-[var(--vg-border)] text-[var(--vg-text-muted)] hover:text-[var(--vg-text)]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-panel)] p-2.5 font-mono text-[10.5px]">
            {dagValidation.ok && dagValidation.res ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[var(--vg-text-muted)]">Critical-Path P95:</span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {dagValidation.res.critical_path_p95_ms}ms &lt; {dagValidation.res.serial_p95_sum_ms}ms
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[var(--vg-text-muted)]">Topo Order:</span>
                  <span className="text-[var(--vg-text)]">
                    {dagValidation.res.topological_order.join(' -> ')}
                  </span>
                </div>
              </div>
            ) : !dagValidation.ok ? (
              <div className="space-y-1 text-rose-700 dark:text-rose-300">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertOctagon className="h-3.5 w-3.5 shrink-0" />
                  <span>{dagValidation.code}</span>
                </div>
                <p className="text-[10px]">
                  Witness: {dagValidation.witness.join(' -> ')}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Card 2: PageRank Centrality + Tarjan SCC Circular Rings + Multi-Hop Taint */}
        <div className="vg-surface flex flex-col justify-between rounded-xl p-3.5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold text-[var(--vg-accent)]">
                {isVi ? 'PAGERANK · TARJAN SCC · LAN TRUYỀN TAINT' : 'PAGERANK · TARJAN SCC · TAINT SHIELD'}
              </span>
              <button
                type="button"
                data-testid="forensics-quarantine-toggle"
                onClick={() => {
                  startTransition(() => setQuarantineStrict((v) => !v));
                  onTriggerStageShockwave?.();
                }}
                className={`rounded px-2 py-0.5 font-mono text-[9.5px] font-bold transition-colors ${
                  quarantineStrict
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {quarantineStrict
                  ? isVi
                    ? 'CÁCH LY: BẬT'
                    : 'QUARANTINE: ON'
                  : isVi
                    ? 'CÁCH LY: TẮT'
                    : 'QUARANTINE: OFF'}
              </button>
            </div>

            <div className="mt-2.5 space-y-1.5 font-mono text-[10.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--vg-text-muted)]">Top PageRank Hub:</span>
                <span className="font-bold text-[var(--vg-text)]">
                  {pagerank.top_node} ({pagerank.top_score.toFixed(4)})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--vg-text-muted)]">Tarjan Feedback SCC:</span>
                <span className="font-bold text-amber-700 dark:text-amber-300">
                  {tarjan.ring_count} ring ({tarjan.ring_member_nodes.length} nodes)
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--vg-text-muted)]">Critic Downstream Taint:</span>
                <span
                  className={`font-bold ${
                    taint.taint_scores.critic_verifier === 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {taint.taint_scores.critic_verifier.toFixed(4)} (
                  {taint.compromised_count} exposed)
                </span>
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-panel)] p-2 font-mono text-[10px] text-[var(--vg-text-muted)]">
            <span className="font-bold text-[var(--vg-text)]">CP-02 RFC 6902:</span>{' '}
            {cp02Diff.rfc6902_patches.length} ops · {cp02Diff.token_delta} tok · -
            {cp02Diff.usd_savings_pct}% USD (+{cp02Diff.groundedness_delta} GRD)
          </div>
        </div>

        {/* Card 3: Benford's Law Chi-Square Token/Spend Structuring Detector */}
        <div className="vg-surface flex flex-col justify-between rounded-xl p-3.5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] font-bold text-[var(--vg-accent)]">
                {isVi ? 'KIỂM ĐỊNH BENFORD CHI-SQUARE' : 'BENFORD CHI-SQUARE ANOMALY'}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                  benford.verdict === 'CONFORMING_NATURAL'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                }`}
              >
                {benford.verdict}
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => startTransition(() => setBenfordMode('natural'))}
                className={`rounded-md border px-2 py-1 font-mono text-[10px] font-semibold ${
                  benfordMode === 'natural'
                    ? 'border-[var(--vg-accent-border)] bg-[var(--vg-panel)] text-[var(--vg-accent)]'
                    : 'border-[var(--vg-border)] text-[var(--vg-text-muted)]'
                }`}
              >
                {isVi ? 'Phân Phối Tự Nhiên' : 'Natural Spend'}
              </button>
              <button
                type="button"
                onClick={() => startTransition(() => setBenfordMode('smurfing'))}
                className={`rounded-md border px-2 py-1 font-mono text-[10px] font-semibold ${
                  benfordMode === 'smurfing'
                    ? 'border-rose-500/50 bg-[var(--vg-panel)] text-rose-700 dark:text-rose-300'
                    : 'border-[var(--vg-border)] text-[var(--vg-text-muted)]'
                }`}
              >
                {isVi ? 'Chia Nhỏ Né Trần 9K' : '9K Smurfing'}
              </button>
            </div>
          </div>

          <div className="mt-3 rounded-lg border border-[var(--vg-border)] bg-[var(--vg-panel)] p-2.5 font-mono text-[10.5px]">
            <div className="flex items-center justify-between">
              <span className="text-[var(--vg-text-muted)]">Chi-Square (df=8):</span>
              <span className="font-bold text-[var(--vg-text)]">
                {benford.chi_square.toFixed(4)}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-[var(--vg-text-muted)]">Structuring Score:</span>
              <span className="flex items-center gap-1 font-bold text-[var(--vg-accent)]">
                {benford.verdict === 'CONFORMING_NATURAL' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Activity className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                )}
                {benford.anomaly_score.toFixed(1)} / 100
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1 text-[10px] text-[var(--vg-text-dim)]">
              <ShieldCheck className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Digit-1: {(benford.observed_frequencies['1'] * 100).toFixed(0)}% vs Digit-9:{' '}
                {(benford.observed_frequencies['9'] * 100).toFixed(0)}%
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default GraphForensicsLab;
