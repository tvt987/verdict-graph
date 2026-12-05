/**
 * Deterministic Cross-Language Parity Engine:
 *   1. Kahn Topological Sort + 3-Color DFS Minimal Cycle Witness + Diamond Critical-Path P95
 *   2. Immutable CP-02 Checkpoint Fork RFC 6902 JSON Patch & USD/Token/Latency Delta
 *   3. Power-Iteration PageRank Centrality (damping=0.85, dangling mass redistribution)
 *   4. Tarjan Strongly-Connected-Component Circular Loop / Laundering Ring Detection
 *   5. Benford's Law First-Digit Chi-Square Structuring / Smurfing Anomaly Score
 *   6. Multi-Hop Tainted-Payload / Tainted-Funds Quarantine Propagation
 *
 * Verified 1:1 against backend/verdict_api/{dag_engine,forensics_engine}.py via tests/golden_vectors.json.
 */

export interface ParityDagNodeSpec {
  id: string;
  role?: string;
  model?: string;
  estimated_input_tokens?: number;
  estimated_output_tokens?: number;
  prompt_snippet?: string;
}

export interface ParityDagEdgeSpec {
  source: string;
  target: string;
}

export interface ParityBudgetConfig {
  max_tokens?: number;
  max_usd?: number;
  soft_threshold_ratio?: number;
  mode?: 'HARD_STOP' | 'DOWNGRADE_MODEL';
  fallback_model?: string;
}

export interface ParityDagRunRequest {
  nodes: ParityDagNodeSpec[];
  edges?: ParityDagEdgeSpec[];
  budget?: ParityBudgetConfig;
}

export interface ParityDagNodeTrace {
  step_index: number;
  node_id: string;
  role: string;
  dag_level: number;
  requested_model: string;
  executed_model: string;
  status: 'COMPLETED' | 'DOWNGRADED' | 'HALTED_BUDGET' | 'SKIPPED_CIRCUIT_OPEN';
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  node_cost_usd: number;
  latency_ms: number;
  p95_latency_ms: number;
}

export interface ParityDagRunResult {
  acyclic: boolean;
  topological_order: string[];
  dag_levels: Record<string, number>;
  node_traces: ParityDagNodeTrace[];
  total_tokens: number;
  total_cost_usd: number;
  critical_path_p95_ms: number;
  serial_p95_sum_ms: number;
}

export class DagCycleValidationError extends Error {
  public readonly code: string;
  public readonly cycle_nodes: string[];

  constructor(code: string, message: string, cycleNodes: string[] = []) {
    super(message);
    this.name = 'DagCycleValidationError';
    this.code = code;
    this.cycle_nodes = cycleNodes;
  }
}

interface ParityModelSpec {
  model_id: string;
  input_usd_per_1m: number;
  output_usd_per_1m: number;
  ttft_ms: number;
  p95_latency_ms: number;
  tokens_per_sec: number;
}

const PARITY_MODEL_CATALOG: Record<string, ParityModelSpec> = {
  'claude-3.7-sonnet': {
    model_id: 'claude-3.7-sonnet',
    input_usd_per_1m: 3.0,
    output_usd_per_1m: 15.0,
    ttft_ms: 410.0,
    p95_latency_ms: 920.0,
    tokens_per_sec: 88.0,
  },
  'gemini-2.5-pro': {
    model_id: 'gemini-2.5-pro',
    input_usd_per_1m: 1.25,
    output_usd_per_1m: 10.0,
    ttft_ms: 325.0,
    p95_latency_ms: 740.0,
    tokens_per_sec: 112.0,
  },
  'gpt-4o': {
    model_id: 'gpt-4o',
    input_usd_per_1m: 2.5,
    output_usd_per_1m: 10.0,
    ttft_ms: 310.0,
    p95_latency_ms: 690.0,
    tokens_per_sec: 104.0,
  },
  'gemini-2.5-flash': {
    model_id: 'gemini-2.5-flash',
    input_usd_per_1m: 0.15,
    output_usd_per_1m: 0.6,
    ttft_ms: 135.0,
    p95_latency_ms: 290.0,
    tokens_per_sec: 195.0,
  },
  'vllm-qwen-72b': {
    model_id: 'vllm-qwen-72b',
    input_usd_per_1m: 0.18,
    output_usd_per_1m: 0.42,
    ttft_ms: 142.0,
    p95_latency_ms: 315.0,
    tokens_per_sec: 148.0,
  },
  'policy-classifier-v3': {
    model_id: 'policy-classifier-v3',
    input_usd_per_1m: 0.05,
    output_usd_per_1m: 0.05,
    ttft_ms: 22.0,
    p95_latency_ms: 48.0,
    tokens_per_sec: 650.0,
  },
};

function roundTo(val: number, decimals: number): number {
  const factor = 10 ** decimals;
  const scaled = val * factor;
  const floorVal = Math.floor(scaled);
  const diff = scaled - floorVal;
  if (Math.abs(diff - 0.5) <= 1e-9) {
    const even = floorVal % 2 === 0 ? floorVal : floorVal + 1;
    return Number((even / factor).toFixed(decimals));
  }
  return Number((Math.round(scaled) / factor).toFixed(decimals));
}

function findMinimalCyclePath(nodeIds: string[], adj: Record<string, string[]>): string[] {
  const state: Record<string, number> = {};
  const parent: Record<string, string | null> = {};
  for (const nid of nodeIds) {
    state[nid] = 0;
    parent[nid] = null;
  }

  const dfs = (u: string): string[] | null => {
    state[u] = 1;
    for (const v of adj[u] ?? []) {
      if (state[v] === 1) {
        const cycle: string[] = [v];
        let cur: string | null = u;
        while (cur !== null && cur !== v) {
          cycle.push(cur);
          cur = parent[cur] ?? null;
        }
        cycle.push(v);
        cycle.reverse();
        return cycle;
      }
      if (state[v] === 0) {
        parent[v] = u;
        const found = dfs(v);
        if (found) return found;
      }
    }
    state[u] = 2;
    return null;
  };

  for (const nid of nodeIds) {
    if (state[nid] === 0) {
      const found = dfs(nid);
      if (found) return found;
    }
  }
  return [];
}

export function topologicalSortDag(
  nodes: ParityDagNodeSpec[],
  edges: ParityDagEdgeSpec[]
): { topological_order: string[]; dag_levels: Record<string, number> } {
  const nodeIds: string[] = [];
  const seen = new Set<string>();
  for (const node of nodes) {
    if (seen.has(node.id)) {
      throw new DagCycleValidationError(
        'DUPLICATE_NODE_ID',
        `Duplicate node id '${node.id}' in workflow DAG.`
      );
    }
    seen.add(node.id);
    nodeIds.push(node.id);
  }

  const adj: Record<string, string[]> = {};
  const indegree: Record<string, number> = {};
  for (const nid of nodeIds) {
    adj[nid] = [];
    indegree[nid] = 0;
  }

  for (const edge of edges) {
    if (!seen.has(edge.source)) {
      throw new DagCycleValidationError(
        'INVALID_DAG_EDGE',
        `Edge references unknown source node '${edge.source}'.`
      );
    }
    if (!seen.has(edge.target)) {
      throw new DagCycleValidationError(
        'INVALID_DAG_EDGE',
        `Edge references unknown target node '${edge.target}'.`
      );
    }
    if (edge.source === edge.target) {
      throw new DagCycleValidationError(
        'DAG_CYCLE_DETECTED',
        `Cyclic dependency detected in workflow DAG: ${edge.source} -> ${edge.target}`,
        [edge.source, edge.target]
      );
    }
    adj[edge.source].push(edge.target);
    indegree[edge.target] += 1;
  }

  const queue: string[] = nodeIds.filter((nid) => indegree[nid] === 0);
  const levels: Record<string, number> = {};
  for (const nid of queue) {
    levels[nid] = 0;
  }

  const order: string[] = [];
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    order.push(current);
    for (const nxt of adj[current]) {
      levels[nxt] = Math.max(levels[nxt] ?? 0, levels[current] + 1);
      indegree[nxt] -= 1;
      if (indegree[nxt] === 0) {
        queue.push(nxt);
      }
    }
  }

  if (order.length !== nodeIds.length) {
    const witness = findMinimalCyclePath(nodeIds, adj);
    const cycleNodes = witness.length > 0 ? witness : nodeIds.filter((nid) => indegree[nid] > 0);
    throw new DagCycleValidationError(
      'DAG_CYCLE_DETECTED',
      `Cyclic dependency detected in workflow DAG: ${cycleNodes.join(' -> ')}`,
      cycleNodes
    );
  }

  return { topological_order: order, dag_levels: levels };
}

export function validateAndRunDagParity(req: ParityDagRunRequest): ParityDagRunResult {
  const edges = req.edges ?? [];
  const { topological_order, dag_levels } = topologicalSortDag(req.nodes, edges);
  const nodeMap: Record<string, ParityDagNodeSpec> = {};
  for (const n of req.nodes) {
    nodeMap[n.id] = n;
  }

  const maxTokens = req.budget?.max_tokens ?? 12_000;
  const maxUsd = req.budget?.max_usd ?? 0.05;
  const softRatio = req.budget?.soft_threshold_ratio ?? 0.7;
  const mode = req.budget?.mode ?? 'DOWNGRADE_MODEL';
  const fallbackSpec =
    PARITY_MODEL_CATALOG[req.budget?.fallback_model ?? 'gemini-2.5-flash'] ??
    PARITY_MODEL_CATALOG['gemini-2.5-flash'];

  let cumTokens = 0;
  let cumCostUsd = 0;
  const levelMaxP95: Record<number, number> = {};
  let circuitOpen = false;
  let downgraded = false;
  const traces: ParityDagNodeTrace[] = [];

  topological_order.forEach((nid, idx) => {
    const node = nodeMap[nid];
    const reqSpec =
      PARITY_MODEL_CATALOG[node.model ?? 'claude-3.7-sonnet'] ??
      PARITY_MODEL_CATALOG['claude-3.7-sonnet'];
    const inTok = node.estimated_input_tokens ?? 1400;
    const outTok = node.estimated_output_tokens ?? 380;
    const nodeTokens = inTok + outTok;
    const lvl = dag_levels[nid];

    if (circuitOpen) {
      traces.push({
        step_index: idx + 1,
        node_id: nid,
        role: node.role ?? 'agent',
        dag_level: lvl,
        requested_model: reqSpec.model_id,
        executed_model: reqSpec.model_id,
        status: 'SKIPPED_CIRCUIT_OPEN',
        input_tokens: 0,
        output_tokens: 0,
        total_tokens: 0,
        node_cost_usd: 0,
        latency_ms: 0,
        p95_latency_ms: 0,
      });
      return;
    }

    let activeSpec = downgraded ? fallbackSpec : reqSpec;
    let projectedCost = roundTo(
      (inTok / 1_000_000) * activeSpec.input_usd_per_1m +
        (outTok / 1_000_000) * activeSpec.output_usd_per_1m,
      6
    );
    const projectedTokens = cumTokens + nodeTokens;
    let projectedUsd = roundTo(cumCostUsd + projectedCost, 6);

    if (mode === 'HARD_STOP') {
      if (projectedTokens > maxTokens || projectedUsd > maxUsd) {
        circuitOpen = true;
        traces.push({
          step_index: idx + 1,
          node_id: nid,
          role: node.role ?? 'agent',
          dag_level: lvl,
          requested_model: reqSpec.model_id,
          executed_model: reqSpec.model_id,
          status: 'HALTED_BUDGET',
          input_tokens: 0,
          output_tokens: 0,
          total_tokens: 0,
          node_cost_usd: 0,
          latency_ms: 0,
          p95_latency_ms: 0,
        });
        return;
      }
    } else {
      const approaching =
        projectedTokens >= maxTokens * softRatio ||
        projectedUsd >= maxUsd * softRatio ||
        projectedUsd > maxUsd;
      if (!downgraded && approaching && activeSpec.model_id !== fallbackSpec.model_id) {
        downgraded = true;
        activeSpec = fallbackSpec;
        projectedCost = roundTo(
          (inTok / 1_000_000) * activeSpec.input_usd_per_1m +
            (outTok / 1_000_000) * activeSpec.output_usd_per_1m,
          6
        );
        projectedUsd = roundTo(cumCostUsd + projectedCost, 6);
      }
      if (projectedTokens > maxTokens || projectedUsd > maxUsd) {
        circuitOpen = true;
        traces.push({
          step_index: idx + 1,
          node_id: nid,
          role: node.role ?? 'agent',
          dag_level: lvl,
          requested_model: reqSpec.model_id,
          executed_model: activeSpec.model_id,
          status: 'HALTED_BUDGET',
          input_tokens: 0,
          output_tokens: 0,
          total_tokens: 0,
          node_cost_usd: 0,
          latency_ms: 0,
          p95_latency_ms: 0,
        });
        return;
      }
    }

    const genMs = (outTok / Math.max(1.0, activeSpec.tokens_per_sec)) * 1000.0;
    const meanMs = roundTo(activeSpec.ttft_ms + genMs * 0.3, 1);
    const p95Ms = roundTo(
      Math.max(meanMs * 1.18, activeSpec.p95_latency_ms * 0.65 + genMs * 0.35),
      1
    );

    cumTokens += nodeTokens;
    cumCostUsd = roundTo(cumCostUsd + projectedCost, 6);
    levelMaxP95[lvl] = Math.max(levelMaxP95[lvl] ?? 0, p95Ms);

    traces.push({
      step_index: idx + 1,
      node_id: nid,
      role: node.role ?? 'agent',
      dag_level: lvl,
      requested_model: reqSpec.model_id,
      executed_model: activeSpec.model_id,
      status: activeSpec.model_id !== reqSpec.model_id ? 'DOWNGRADED' : 'COMPLETED',
      input_tokens: inTok,
      output_tokens: outTok,
      total_tokens: nodeTokens,
      node_cost_usd: projectedCost,
      latency_ms: meanMs,
      p95_latency_ms: p95Ms,
    });
  });

  const criticalPathP95 = roundTo(
    Object.values(levelMaxP95).reduce((acc, v) => acc + v, 0),
    1
  );
  const serialP95Sum = roundTo(
    traces.reduce((acc, t) => acc + t.p95_latency_ms, 0),
    1
  );

  return {
    acyclic: true,
    topological_order,
    dag_levels,
    node_traces: traces,
    total_tokens: cumTokens,
    total_cost_usd: cumCostUsd,
    critical_path_p95_ms: criticalPathP95,
    serial_p95_sum_ms: serialP95Sum,
  };
}

// ============================================================================
// 2. Immutable CP-02 Fork RFC 6902 State Diff
// ============================================================================

export interface BranchTelemetryMetrics {
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  latency_ms: number;
  groundedness: number;
}

export interface Rfc6902PatchOp {
  op: 'add' | 'remove' | 'replace';
  path: string;
  value: unknown;
}

export interface ParityStructuredDiffEntry {
  path: string;
  kind: 'added' | 'removed' | 'changed' | 'unchanged';
  before: unknown;
  after: unknown;
}

export interface Cp02ForkDiffRequest {
  checkpoint_id?: string;
  base_state: Record<string, unknown>;
  fork_overrides: Record<string, unknown>;
  removed_keys?: string[];
  base_metrics: BranchTelemetryMetrics;
  fork_metrics: BranchTelemetryMetrics;
}

export interface Cp02ForkDiffResponse {
  checkpoint_id: string;
  merged_fork_state: Record<string, unknown>;
  rfc6902_patches: Rfc6902PatchOp[];
  structured_diff: ParityStructuredDiffEntry[];
  token_delta: number;
  usd_delta: number;
  usd_savings_pct: number;
  latency_delta_ms: number;
  groundedness_delta: number;
}

function canonicalJson(val: unknown): string {
  if (val === null || typeof val !== 'object') {
    return JSON.stringify(val);
  }
  if (Array.isArray(val)) {
    return `[${val.map(canonicalJson).join(',')}]`;
  }
  const obj = val as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

export function computeCp02ForkDiff(req: Cp02ForkDiffRequest): Cp02ForkDiffResponse {
  const checkpointId = req.checkpoint_id ?? 'CP-02';
  const merged: Record<string, unknown> = { ...req.base_state };
  for (const rk of req.removed_keys ?? []) {
    delete merged[rk];
  }
  for (const [k, v] of Object.entries(req.fork_overrides)) {
    merged[k] = v;
  }

  const allKeys = Array.from(
    new Set([...Object.keys(req.base_state), ...Object.keys(merged)])
  ).sort();

  const patches: Rfc6902PatchOp[] = [];
  const diffEntries: ParityStructuredDiffEntry[] = [];

  for (const key of allKeys) {
    const inBase = Object.prototype.hasOwnProperty.call(req.base_state, key);
    const inFork = Object.prototype.hasOwnProperty.call(merged, key);
    const path = `/${key}`;

    if (!inBase && inFork) {
      patches.push({ op: 'add', path, value: merged[key] });
      diffEntries.push({ path, kind: 'added', before: null, after: merged[key] });
    } else if (inBase && !inFork) {
      patches.push({ op: 'remove', path, value: null });
      diffEntries.push({ path, kind: 'removed', before: req.base_state[key], after: null });
    } else {
      const bVal = req.base_state[key];
      const fVal = merged[key];
      if (canonicalJson(bVal) !== canonicalJson(fVal)) {
        patches.push({ op: 'replace', path, value: fVal });
        diffEntries.push({ path, kind: 'changed', before: bVal, after: fVal });
      } else {
        diffEntries.push({ path, kind: 'unchanged', before: bVal, after: fVal });
      }
    }
  }

  const baseTok = req.base_metrics.input_tokens + req.base_metrics.output_tokens;
  const forkTok = req.fork_metrics.input_tokens + req.fork_metrics.output_tokens;
  const tokDelta = forkTok - baseTok;
  const usdDelta = roundTo(req.fork_metrics.cost_usd - req.base_metrics.cost_usd, 6);
  const usdSavingsPct =
    req.base_metrics.cost_usd > 0
      ? roundTo(
          ((req.base_metrics.cost_usd - req.fork_metrics.cost_usd) / req.base_metrics.cost_usd) *
            100.0,
          2
        )
      : 0.0;
  const latDelta = roundTo(req.fork_metrics.latency_ms - req.base_metrics.latency_ms, 1);
  const grdDelta = roundTo(req.fork_metrics.groundedness - req.base_metrics.groundedness, 2);

  return {
    checkpoint_id: checkpointId,
    merged_fork_state: merged,
    rfc6902_patches: patches,
    structured_diff: diffEntries,
    token_delta: tokDelta,
    usd_delta: usdDelta,
    usd_savings_pct: usdSavingsPct,
    latency_delta_ms: latDelta,
    groundedness_delta: grdDelta,
  };
}

// ============================================================================
// 3. Power-Iteration PageRank Centrality
// ============================================================================

export interface DirectedWeightedEdge {
  source: string;
  target: string;
  weight?: number;
}

export interface PageRankResult {
  scores: Record<string, number>;
  top_node: string;
  top_score: number;
  iterations: number;
  converged: boolean;
}

export function computePageRankCentrality(
  nodes: string[],
  edges: DirectedWeightedEdge[],
  damping = 0.85,
  maxIterations = 200,
  tolerance = 1e-9
): PageRankResult {
  const uniqueNodes: string[] = [];
  const seen = new Set<string>();
  for (const nid of nodes) {
    if (!seen.has(nid)) {
      seen.add(nid);
      uniqueNodes.push(nid);
    }
  }

  const nCount = uniqueNodes.length;
  if (nCount === 0) {
    return { scores: {}, top_node: '', top_score: 0, iterations: 0, converged: true };
  }

  const outEdges: Record<string, Array<{ target: string; weight: number }>> = {};
  const outWeight: Record<string, number> = {};
  for (const u of uniqueNodes) {
    outEdges[u] = [];
    outWeight[u] = 0;
  }

  for (const e of edges) {
    const w = e.weight ?? 1.0;
    if (seen.has(e.source) && seen.has(e.target) && w > 0) {
      outEdges[e.source].push({ target: e.target, weight: w });
      outWeight[e.source] += w;
    }
  }

  let rank: Record<string, number> = {};
  for (const u of uniqueNodes) {
    rank[u] = 1.0 / nCount;
  }

  let converged = false;
  let iterations = 0;

  for (let it = 1; it <= maxIterations; it += 1) {
    iterations = it;
    let danglingMass = 0;
    for (const u of uniqueNodes) {
      if (outWeight[u] === 0) {
        danglingMass += rank[u];
      }
    }

    const baseVal = (1.0 - damping) / nCount + damping * (danglingMass / nCount);
    const nextRank: Record<string, number> = {};
    for (const u of uniqueNodes) {
      nextRank[u] = baseVal;
    }

    for (const u of uniqueNodes) {
      const ow = outWeight[u];
      if (ow > 0) {
        const ru = rank[u];
        for (const edge of outEdges[u]) {
          nextRank[edge.target] += damping * ru * (edge.weight / ow);
        }
      }
    }

    let l1Diff = 0;
    for (const u of uniqueNodes) {
      l1Diff += Math.abs(nextRank[u] - rank[u]);
    }
    rank = nextRank;
    if (l1Diff <= tolerance) {
      converged = true;
      break;
    }
  }

  const scores: Record<string, number> = {};
  for (const u of uniqueNodes) {
    scores[u] = roundTo(rank[u], 6);
  }

  let topNode = uniqueNodes[0];
  for (const u of uniqueNodes) {
    if (rank[u] > rank[topNode] || (rank[u] === rank[topNode] && u < topNode)) {
      topNode = u;
    }
  }

  return {
    scores,
    top_node: topNode,
    top_score: roundTo(rank[topNode], 6),
    iterations,
    converged,
  };
}

// ============================================================================
// 4. Tarjan Strongly-Connected-Component Circular Ring Detection
// ============================================================================

export interface TarjanRingResult {
  ring_count: number;
  rings: string[][];
  ring_member_nodes: string[];
  is_acyclic: boolean;
}

export function detectTarjanCircularRings(
  nodes: string[],
  edges: DirectedWeightedEdge[]
): TarjanRingResult {
  const canonicalNodes = Array.from(new Set(nodes)).sort();
  const nodeSet = new Set(canonicalNodes);
  const adj: Record<string, string[]> = {};
  for (const u of canonicalNodes) {
    adj[u] = [];
  }
  const selfLoops = new Set<string>();

  for (const e of edges) {
    if (nodeSet.has(e.source) && nodeSet.has(e.target)) {
      if (e.source === e.target) {
        selfLoops.add(e.source);
      }
      if (!adj[e.source].includes(e.target)) {
        adj[e.source].push(e.target);
      }
    }
  }
  for (const u of canonicalNodes) {
    adj[u].sort();
  }

  let indexCounter = 0;
  const indices: Record<string, number> = {};
  const lowlink: Record<string, number> = {};
  const stack: string[] = [];
  const onStack = new Set<string>();
  const rawSccs: string[][] = [];

  const strongConnect = (u: string): void => {
    indices[u] = indexCounter;
    lowlink[u] = indexCounter;
    indexCounter += 1;
    stack.push(u);
    onStack.add(u);

    for (const v of adj[u]) {
      if (indices[v] === undefined) {
        strongConnect(v);
        lowlink[u] = Math.min(lowlink[u], lowlink[v]);
      } else if (onStack.has(v)) {
        lowlink[u] = Math.min(lowlink[u], indices[v]);
      }
    }

    if (lowlink[u] === indices[u]) {
      const comp: string[] = [];
      while (stack.length > 0) {
        const w = stack.pop()!;
        onStack.delete(w);
        comp.push(w);
        if (w === u) break;
      }
      comp.sort();
      rawSccs.push(comp);
    }
  };

  for (const u of canonicalNodes) {
    if (indices[u] === undefined) {
      strongConnect(u);
    }
  }

  const rings = rawSccs.filter(
    (comp) => comp.length >= 2 || (comp.length === 1 && selfLoops.has(comp[0]))
  );
  rings.sort((a, b) => {
    if (b.length !== a.length) return b.length - a.length;
    return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  });

  const ringMemberNodes = Array.from(new Set(rings.flat())).sort();

  return {
    ring_count: rings.length,
    rings,
    ring_member_nodes: ringMemberNodes,
    is_acyclic: rings.length === 0,
  };
}

// ============================================================================
// 5. Benford's Law First-Digit Chi-Square Structuring Score
// ============================================================================

export type BenfordVerdict =
  | 'CONFORMING_NATURAL'
  | 'ELEVATED_SUSPICION'
  | 'CRITICAL_STRUCTURING';

export interface BenfordResult {
  sample_size: number;
  digit_counts: Record<string, number>;
  observed_frequencies: Record<string, number>;
  chi_square: number;
  anomaly_score: number;
  verdict: BenfordVerdict;
}

export const BENFORD_EXPECTED_PROBS: Record<string, number> = {
  '1': Math.log10(1 + 1 / 1),
  '2': Math.log10(1 + 1 / 2),
  '3': Math.log10(1 + 1 / 3),
  '4': Math.log10(1 + 1 / 4),
  '5': Math.log10(1 + 1 / 5),
  '6': Math.log10(1 + 1 / 6),
  '7': Math.log10(1 + 1 / 7),
  '8': Math.log10(1 + 1 / 8),
  '9': Math.log10(1 + 1 / 9),
};

export function extractLeadingDigit(value: number): number | null {
  if (!Number.isFinite(value)) return null;
  const absVal = Math.abs(value);
  if (absVal <= 0) return null;
  const sci = absVal.toExponential(12);
  const lead = Number(sci[0]);
  return lead >= 1 && lead <= 9 ? lead : null;
}

export function computeBenfordStructuringScore(values: number[]): BenfordResult {
  const counts: Record<string, number> = {
    '1': 0,
    '2': 0,
    '3': 0,
    '4': 0,
    '5': 0,
    '6': 0,
    '7': 0,
    '8': 0,
    '9': 0,
  };
  let total = 0;

  for (const v of values) {
    const d = extractLeadingDigit(v);
    if (d !== null) {
      counts[String(d)] += 1;
      total += 1;
    }
  }

  if (total === 0) {
    return {
      sample_size: 0,
      digit_counts: counts,
      observed_frequencies: {
        '1': 0,
        '2': 0,
        '3': 0,
        '4': 0,
        '5': 0,
        '6': 0,
        '7': 0,
        '8': 0,
        '9': 0,
      },
      chi_square: 0,
      anomaly_score: 0,
      verdict: 'CONFORMING_NATURAL',
    };
  }

  let chiSqRaw = 0;
  const obsFreq: Record<string, number> = {};
  for (let d = 1; d <= 9; d += 1) {
    const key = String(d);
    const obs = counts[key];
    const exp = total * BENFORD_EXPECTED_PROBS[key];
    chiSqRaw += (obs - exp) ** 2 / exp;
    obsFreq[key] = roundTo(obs / total, 6);
  }

  const chiSquare = roundTo(chiSqRaw, 4);
  const anomalyScore = roundTo(Math.min(100.0, (chiSqRaw / 20.09) * 50.0), 2);
  const verdict: BenfordVerdict =
    chiSquare >= 20.09
      ? 'CRITICAL_STRUCTURING'
      : chiSquare >= 15.507
        ? 'ELEVATED_SUSPICION'
        : 'CONFORMING_NATURAL';

  return {
    sample_size: total,
    digit_counts: counts,
    observed_frequencies: obsFreq,
    chi_square: chiSquare,
    anomaly_score: anomalyScore,
    verdict,
  };
}

// ============================================================================
// 6. Multi-Hop Tainted-Payload / Tainted-Funds Quarantine Propagation
// ============================================================================

export interface TaintEdgeSpec {
  source: string;
  target: string;
  transmission?: number;
}

export interface TaintPropagationResult {
  taint_scores: Record<string, number>;
  quarantined_nodes: string[];
  compromised_nodes: string[];
  compromised_count: number;
  max_downstream_taint: number;
}

export function propagateMultiHopTaint(
  nodes: string[],
  edges: TaintEdgeSpec[],
  initialTaints: Record<string, number>,
  quarantineNodes: string[] = [],
  decay = 0.85,
  maxHops = 6
): TaintPropagationResult {
  const uniqueNodes: string[] = [];
  const seen = new Set<string>();
  for (const nid of nodes) {
    if (!seen.has(nid)) {
      seen.add(nid);
      uniqueNodes.push(nid);
    }
  }

  const qSet = new Set(quarantineNodes.filter((q) => seen.has(q)));
  const seedSet = new Set(
    Object.entries(initialTaints)
      .filter(([k, v]) => seen.has(k) && v > 0)
      .map(([k]) => k)
  );

  let taint: Record<string, number> = {};
  for (const u of uniqueNodes) {
    const raw = initialTaints[u] ?? 0;
    taint[u] = Math.max(0, Math.min(1, raw));
  }

  const validEdges = edges.filter(
    (e) => seen.has(e.source) && seen.has(e.target) && (e.transmission ?? 1.0) > 0
  );

  for (let hop = 0; hop < maxHops; hop += 1) {
    const nextTaint: Record<string, number> = { ...taint };
    let changed = false;
    for (const e of validEdges) {
      if (qSet.has(e.source)) continue;
      const trans = Math.max(0, Math.min(1, e.transmission ?? 1.0));
      const candidate = taint[e.source] * trans * decay;
      if (candidate > nextTaint[e.target] + 1e-12) {
        nextTaint[e.target] = Math.min(1.0, candidate);
        changed = true;
      }
    }
    taint = nextTaint;
    if (!changed) break;
  }

  const scores: Record<string, number> = {};
  for (const u of uniqueNodes) {
    scores[u] = roundTo(taint[u], 6);
  }

  const compromised = uniqueNodes
    .filter((u) => !qSet.has(u) && scores[u] >= 0.1)
    .sort();

  const downstreamScores = uniqueNodes
    .filter((u) => !qSet.has(u) && !seedSet.has(u))
    .map((u) => scores[u]);
  const maxDownstream = downstreamScores.length > 0 ? Math.max(...downstreamScores) : 0;

  return {
    taint_scores: scores,
    quarantined_nodes: Array.from(qSet).sort(),
    compromised_nodes: compromised,
    compromised_count: compromised.length,
    max_downstream_taint: roundTo(maxDownstream, 6),
  };
}
