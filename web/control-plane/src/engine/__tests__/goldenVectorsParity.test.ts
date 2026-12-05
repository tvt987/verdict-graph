import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scanPromptFirewall } from '../promptFirewallEngine';
import {
  BENFORD_EXPECTED_PROBS,
  DagCycleValidationError,
  computeBenfordStructuringScore,
  computeCp02ForkDiff,
  computePageRankCentrality,
  detectTarjanCircularRings,
  extractLeadingDigit,
  propagateMultiHopTaint,
  topologicalSortDag,
  validateAndRunDagParity,
} from '../graphForensicsEngine';

const GOLDEN_PATH = resolve(__dirname, '../../../../../tests/golden_vectors.json');
const GOLDEN = JSON.parse(readFileSync(GOLDEN_PATH, 'utf-8'));

describe('Wave 11 Shared Golden Vectors Cross-Language Parity (FE == FastAPI BE)', () => {
  it('loads shared tests/golden_vectors.json v11 schema cleanly', () => {
    expect(GOLDEN.schema_version).toBe('verdict-graph.golden-vectors.v11');
    expect(GOLDEN.pagerank_vectors.length).toBeGreaterThanOrEqual(3);
    expect(GOLDEN.tarjan_ring_vectors.length).toBeGreaterThanOrEqual(3);
    expect(GOLDEN.benford_vectors.length).toBeGreaterThanOrEqual(2);
    expect(GOLDEN.taint_propagation_vectors.length).toBeGreaterThanOrEqual(4);
  });

  it('matches linear DAG topological order, levels, P95, tokens, and USD cost', () => {
    const res = validateAndRunDagParity(GOLDEN.linear_dag.input);
    const exp = GOLDEN.linear_dag.expected;
    expect(res.acyclic).toBe(exp.acyclic);
    expect(res.topological_order).toEqual(exp.topological_order);
    expect(res.dag_levels).toEqual(exp.dag_levels);
    expect(res.critical_path_p95_ms).toBeCloseTo(exp.critical_path_p95_ms, 4);
    expect(res.total_tokens).toBe(exp.total_tokens);
    expect(res.total_cost_usd).toBeCloseTo(exp.total_cost_usd, 6);
  });

  it('matches parallel diamond DAG and proves critical-path P95 < serial P95 sum', () => {
    const res = validateAndRunDagParity(GOLDEN.diamond_dag.input);
    const exp = GOLDEN.diamond_dag.expected;
    expect(res.acyclic).toBe(true);
    expect(res.topological_order).toEqual(exp.topological_order);
    expect(res.dag_levels).toEqual(exp.dag_levels);
    expect(res.critical_path_p95_ms).toBeCloseTo(exp.critical_path_p95_ms, 4);
    expect(res.serial_p95_sum_ms).toBeCloseTo(exp.serial_p95_sum_ms, 4);
    expect(res.critical_path_p95_ms).toBeLessThan(res.serial_p95_sum_ms);
    expect(res.total_tokens).toBe(exp.total_tokens);
    expect(res.total_cost_usd).toBeCloseTo(exp.total_cost_usd, 6);
  });

  for (const vec of GOLDEN.cycle_witnesses) {
    it(`reconstructs exact 3-color DFS minimal cycle witness (${vec.id})`, () => {
      const nodes = vec.nodes.map((id: string) => ({ id }));
      let caught: DagCycleValidationError | null = null;
      try {
        topologicalSortDag(nodes, vec.edges);
      } catch (err) {
        caught = err as DagCycleValidationError;
      }
      expect(caught).not.toBeNull();
      expect(caught?.code).toBe(vec.error_code);
      expect(caught?.cycle_nodes).toEqual(vec.cycle_nodes);
    });
  }

  it('rejects duplicate node IDs and unknown edge references deterministically', () => {
    expect(() =>
      topologicalSortDag([{ id: 'dup' }, { id: 'dup' }], [])
    ).toThrowError(/Duplicate node id/);

    expect(() =>
      topologicalSortDag([{ id: 'planner' }], [{ source: 'planner', target: 'ghost' }])
    ).toThrowError(/unknown target node/);
  });

  it('matches immutable CP-02 fork RFC 6902 JSON Patch state diff and USD/token deltas', () => {
    const res = computeCp02ForkDiff(GOLDEN.cp02_fork_diff.input);
    const exp = GOLDEN.cp02_fork_diff.expected;
    expect(res.checkpoint_id).toBe(exp.checkpoint_id);
    expect(res.merged_fork_state).toEqual(exp.merged_fork_state);
    expect(res.rfc6902_patches).toEqual(exp.rfc6902_patches);
    expect(res.structured_diff).toEqual(exp.structured_diff);
    expect(res.token_delta).toBe(exp.token_delta);
    expect(res.usd_delta).toBeCloseTo(exp.usd_delta, 6);
    expect(res.usd_savings_pct).toBeCloseTo(exp.usd_savings_pct, 2);
    expect(res.latency_delta_ms).toBeCloseTo(exp.latency_delta_ms, 2);
    expect(res.groundedness_delta).toBeCloseTo(exp.groundedness_delta, 3);
  });

  for (const vec of GOLDEN.owasp_firewall_vectors) {
    it(`matches OWASP firewall decision, risk score, redaction & coverage (${vec.id})`, () => {
      const res = scanPromptFirewall(vec.prompt);
      const exp = vec.expected;
      expect(res.decision).toBe(exp.decision);
      expect(res.riskScore).toBe(exp.riskScore ?? exp.risk_score);
      expect(res.severity).toBe(exp.severity);
      expect(res.sanitizedPrompt).toBe(exp.sanitized_prompt);
      expect(res.owaspCoverageMatrix).toEqual(exp.owasp_matrix);
      expect(res.estimatedPromptTokens).toBe(exp.estimated_tokens);
    });
  }

  for (const vec of GOLDEN.pagerank_vectors) {
    it(`matches power-iteration PageRank centrality to 1e-6 (${vec.id})`, () => {
      const res = computePageRankCentrality(vec.nodes, vec.edges, vec.damping);
      const exp = vec.expected;
      expect(res.top_node).toBe(exp.top_node);
      expect(res.top_score).toBeCloseTo(exp.top_score, 6);
      expect(res.converged).toBe(exp.converged);
      expect(res.iterations).toBe(exp.iterations);
      let mass = 0;
      for (const [nid, expectedScore] of Object.entries(exp.scores as Record<string, number>)) {
        expect(res.scores[nid]).toBeCloseTo(expectedScore, 6);
        mass += res.scores[nid];
      }
      expect(mass).toBeCloseTo(1.0, 4);
    });
  }

  it('handles empty PageRank graph cleanly', () => {
    const empty = computePageRankCentrality([], []);
    expect(empty.converged).toBe(true);
    expect(empty.top_node).toBe('');
    expect(empty.scores).toEqual({});
  });

  for (const vec of GOLDEN.tarjan_ring_vectors) {
    it(`matches Tarjan SCC circular ring detection (${vec.id})`, () => {
      const res = detectTarjanCircularRings(vec.nodes, vec.edges);
      expect(res).toEqual(vec.expected);
    });
  }

  it('detects single-node self-loop as a circular ring in Tarjan SCC', () => {
    const res = detectTarjanCircularRings(
      ['self_ring', 'sink'],
      [
        { source: 'self_ring', target: 'self_ring' },
        { source: 'self_ring', target: 'sink' },
      ]
    );
    expect(res.ring_count).toBe(1);
    expect(res.rings).toEqual([['self_ring']]);
    expect(res.is_acyclic).toBe(false);
  });

  for (const vec of GOLDEN.benford_vectors) {
    it(`matches Benford first-digit chi-square structuring score (${vec.id})`, () => {
      const res = computeBenfordStructuringScore(vec.values);
      const exp = vec.expected;
      expect(res.sample_size).toBe(exp.sample_size);
      expect(res.digit_counts).toEqual(exp.digit_counts);
      expect(res.chi_square).toBeCloseTo(exp.chi_square, 4);
      expect(res.anomaly_score).toBeCloseTo(exp.anomaly_score, 2);
      expect(res.verdict).toBe(exp.verdict);
    });
  }

  it('verifies Benford probabilities sum to 1.0 and handles sub-unit & zero values', () => {
    const probSum = Object.values(BENFORD_EXPECTED_PROBS).reduce((a, b) => a + b, 0);
    expect(probSum).toBeCloseTo(1.0, 10);
    expect(extractLeadingDigit(0.00482)).toBe(4);
    expect(extractLeadingDigit(9850)).toBe(9);
    expect(extractLeadingDigit(0)).toBeNull();
    expect(computeBenfordStructuringScore([0, -0]).sample_size).toBe(0);
  });

  for (const vec of GOLDEN.taint_propagation_vectors) {
    it(`matches multi-hop tainted-funds / tainted-context propagation (${vec.id})`, () => {
      const res = propagateMultiHopTaint(
        vec.nodes,
        vec.edges,
        vec.initial_taints,
        vec.quarantine_nodes,
        vec.decay,
        vec.max_hops
      );
      const exp = vec.expected;
      expect(res.quarantined_nodes).toEqual(exp.quarantined_nodes);
      expect(res.compromised_nodes).toEqual(exp.compromised_nodes);
      expect(res.compromised_count).toBe(exp.compromised_count);
      expect(res.max_downstream_taint).toBeCloseTo(exp.max_downstream_taint, 6);
      for (const [nid, expectedTaint] of Object.entries(exp.taint_scores as Record<string, number>)) {
        expect(res.taint_scores[nid]).toBeCloseTo(expectedTaint, 6);
      }
    });
  }
});
