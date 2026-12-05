"""Deterministic Graph Forensics, PageRank Centrality, Tarjan SCC Rings, Benford Structuring & Taint Propagation."""

from __future__ import annotations

import json
import math
from typing import Any, Literal

from pydantic import BaseModel, Field


# ============================================================================
# 1. Power-Iteration PageRank Centrality
# ============================================================================


class DirectedWeightedEdge(BaseModel):
    source: str = Field(..., min_length=1, max_length=64)
    target: str = Field(..., min_length=1, max_length=64)
    weight: float = Field(default=1.0, gt=0.0, le=1_000_000.0)


class PageRankResult(BaseModel):
    scores: dict[str, float]
    top_node: str
    top_score: float
    iterations: int
    converged: bool


def compute_pagerank_centrality(
    nodes: list[str],
    edges: list[DirectedWeightedEdge],
    damping: float = 0.85,
    max_iterations: int = 200,
    tolerance: float = 1e-9,
) -> PageRankResult:
    unique_nodes: list[str] = []
    seen: set[str] = set()
    for nid in nodes:
        if nid not in seen:
            seen.add(nid)
            unique_nodes.append(nid)

    n_count = len(unique_nodes)
    if n_count == 0:
        return PageRankResult(scores={}, top_node="", top_score=0.0, iterations=0, converged=True)

    out_edges: dict[str, list[tuple[str, float]]] = {u: [] for u in unique_nodes}
    out_weight: dict[str, float] = {u: 0.0 for u in unique_nodes}

    for edge in edges:
        if edge.source in seen and edge.target in seen and edge.weight > 0.0:
            out_edges[edge.source].append((edge.target, float(edge.weight)))
            out_weight[edge.source] += float(edge.weight)

    rank: dict[str, float] = {u: 1.0 / n_count for u in unique_nodes}
    converged = False
    iterations = 0

    for it in range(1, max_iterations + 1):
        iterations = it
        dangling_mass = sum(rank[u] for u in unique_nodes if out_weight[u] == 0.0)
        base_val = (1.0 - damping) / n_count + damping * (dangling_mass / n_count)
        next_rank: dict[str, float] = {u: base_val for u in unique_nodes}

        for u in unique_nodes:
            ow = out_weight[u]
            if ow > 0.0:
                ru = rank[u]
                for v, w in out_edges[u]:
                    next_rank[v] += damping * ru * (w / ow)

        l1_diff = sum(abs(next_rank[u] - rank[u]) for u in unique_nodes)
        rank = next_rank
        if l1_diff <= tolerance:
            converged = True
            break

    scores = {u: round(rank[u], 6) for u in unique_nodes}
    top_node = min(unique_nodes, key=lambda u: (-rank[u], u))
    return PageRankResult(
        scores=scores,
        top_node=top_node,
        top_score=round(rank[top_node], 6),
        iterations=iterations,
        converged=converged,
    )


# ============================================================================
# 2. Tarjan Strongly-Connected-Component Circular Ring Detection
# ============================================================================


class TarjanRingResult(BaseModel):
    ring_count: int
    rings: list[list[str]]
    ring_member_nodes: list[str]
    is_acyclic: bool


def detect_tarjan_circular_rings(
    nodes: list[str],
    edges: list[DirectedWeightedEdge],
) -> TarjanRingResult:
    canonical_nodes = sorted(set(nodes))
    node_set = set(canonical_nodes)
    adj: dict[str, list[str]] = {u: [] for u in canonical_nodes}
    self_loops: set[str] = set()

    for e in edges:
        if e.source in node_set and e.target in node_set:
            if e.source == e.target:
                self_loops.add(e.source)
            if e.target not in adj[e.source]:
                adj[e.source].append(e.target)

    for u in canonical_nodes:
        adj[u].sort()

    index_counter = 0
    indices: dict[str, int] = {}
    lowlink: dict[str, int] = {}
    stack: list[str] = []
    on_stack: set[str] = set()
    raw_sccs: list[list[str]] = []

    def strongconnect(u: str) -> None:
        nonlocal index_counter
        indices[u] = index_counter
        lowlink[u] = index_counter
        index_counter += 1
        stack.append(u)
        on_stack.add(u)

        for v in adj[u]:
            if v not in indices:
                strongconnect(v)
                lowlink[u] = min(lowlink[u], lowlink[v])
            elif v in on_stack:
                lowlink[u] = min(lowlink[u], indices[v])

        if lowlink[u] == indices[u]:
            comp: list[str] = []
            while True:
                w = stack.pop()
                on_stack.remove(w)
                comp.append(w)
                if w == u:
                    break
            raw_sccs.append(sorted(comp))

    for u in canonical_nodes:
        if u not in indices:
            strongconnect(u)

    rings: list[list[str]] = [
        comp
        for comp in raw_sccs
        if len(comp) >= 2 or (len(comp) == 1 and comp[0] in self_loops)
    ]
    rings.sort(key=lambda r: (-len(r), r[0]))
    ring_members = sorted({nid for r in rings for nid in r})

    return TarjanRingResult(
        ring_count=len(rings),
        rings=rings,
        ring_member_nodes=ring_members,
        is_acyclic=len(rings) == 0,
    )


# ============================================================================
# 3. Benford's Law First-Digit Chi-Square Structuring Score
# ============================================================================

BENFORD_EXPECTED_PROBS: dict[str, float] = {
    str(d): math.log10(1.0 + 1.0 / d) for d in range(1, 10)
}

BenfordVerdict = Literal[
    "CONFORMING_NATURAL",
    "ELEVATED_SUSPICION",
    "CRITICAL_STRUCTURING",
]


class BenfordResult(BaseModel):
    sample_size: int
    digit_counts: dict[str, int]
    observed_frequencies: dict[str, float]
    chi_square: float
    anomaly_score: float
    verdict: BenfordVerdict


def extract_leading_digit(value: float) -> int | None:
    if not math.isfinite(value):
        return None
    abs_val = abs(value)
    if abs_val <= 0.0:
        return None
    sci = f"{abs_val:.12e}"
    lead = int(sci[0])
    return lead if 1 <= lead <= 9 else None


def compute_benford_structuring_score(values: list[float]) -> BenfordResult:
    counts: dict[str, int] = {str(d): 0 for d in range(1, 10)}
    total = 0
    for v in values:
        d = extract_leading_digit(v)
        if d is not None:
            counts[str(d)] += 1
            total += 1

    if total == 0:
        return BenfordResult(
            sample_size=0,
            digit_counts=counts,
            observed_frequencies={str(d): 0.0 for d in range(1, 10)},
            chi_square=0.0,
            anomaly_score=0.0,
            verdict="CONFORMING_NATURAL",
        )

    chi_sq_raw = 0.0
    obs_freq: dict[str, float] = {}
    for d in range(1, 10):
        key = str(d)
        obs = counts[key]
        exp = total * BENFORD_EXPECTED_PROBS[key]
        chi_sq_raw += ((obs - exp) ** 2) / exp
        obs_freq[key] = round(obs / total, 6)

    chi_sq = round(chi_sq_raw, 4)
    anomaly_score = round(min(100.0, (chi_sq_raw / 20.090) * 50.0), 2)
    if chi_sq >= 20.090:
        verdict: BenfordVerdict = "CRITICAL_STRUCTURING"
    elif chi_sq >= 15.507:
        verdict = "ELEVATED_SUSPICION"
    else:
        verdict = "CONFORMING_NATURAL"

    return BenfordResult(
        sample_size=total,
        digit_counts=counts,
        observed_frequencies=obs_freq,
        chi_square=chi_sq,
        anomaly_score=anomaly_score,
        verdict=verdict,
    )


# ============================================================================
# 4. Multi-Hop Tainted-Payload / Tainted-Funds Propagation
# ============================================================================


class TaintEdgeSpec(BaseModel):
    source: str = Field(..., min_length=1, max_length=64)
    target: str = Field(..., min_length=1, max_length=64)
    transmission: float = Field(default=1.0, ge=0.0, le=1.0)


class TaintPropagationResult(BaseModel):
    taint_scores: dict[str, float]
    quarantined_nodes: list[str]
    compromised_nodes: list[str]
    compromised_count: int
    max_downstream_taint: float


def propagate_multihop_taint(
    nodes: list[str],
    edges: list[TaintEdgeSpec],
    initial_taints: dict[str, float],
    quarantine_nodes: list[str] | None = None,
    decay: float = 0.85,
    max_hops: int = 6,
) -> TaintPropagationResult:
    unique_nodes: list[str] = []
    seen: set[str] = set()
    for nid in nodes:
        if nid not in seen:
            seen.add(nid)
            unique_nodes.append(nid)

    q_set = {q for q in (quarantine_nodes or []) if q in seen}
    seed_nodes = {k for k, v in initial_taints.items() if k in seen and v > 0.0}

    taint: dict[str, float] = {
        u: max(0.0, min(1.0, float(initial_taints.get(u, 0.0))))
        for u in unique_nodes
    }

    valid_edges = [
        e for e in edges if e.source in seen and e.target in seen and e.transmission > 0.0
    ]

    for _ in range(max_hops):
        next_taint = dict(taint)
        changed = False
        for e in valid_edges:
            if e.source in q_set:
                continue
            candidate = taint[e.source] * float(e.transmission) * decay
            if candidate > next_taint[e.target] + 1e-12:
                next_taint[e.target] = min(1.0, candidate)
                changed = True
        taint = next_taint
        if not changed:
            break

    scores = {u: round(taint[u], 6) for u in unique_nodes}
    compromised = sorted(
        u for u in unique_nodes if u not in q_set and scores[u] >= 0.10
    )
    downstream_candidates = [
        scores[u]
        for u in unique_nodes
        if u not in q_set and u not in seed_nodes
    ]
    max_downstream = max(downstream_candidates) if downstream_candidates else 0.0

    return TaintPropagationResult(
        taint_scores=scores,
        quarantined_nodes=sorted(q_set),
        compromised_nodes=compromised,
        compromised_count=len(compromised),
        max_downstream_taint=round(max_downstream, 6),
    )


# ============================================================================
# 5. Immutable CP-02 Fork RFC 6902 State Diff & USD/Token Delta
# ============================================================================


class BranchTelemetryMetrics(BaseModel):
    input_tokens: int = Field(..., ge=0)
    output_tokens: int = Field(..., ge=0)
    cost_usd: float = Field(..., ge=0.0)
    latency_ms: float = Field(..., ge=0.0)
    groundedness: float = Field(..., ge=0.0, le=1.0)


class Rfc6902PatchOp(BaseModel):
    op: Literal["add", "remove", "replace"]
    path: str
    value: Any | None = None


class StructuredDiffEntryModel(BaseModel):
    path: str
    kind: Literal["added", "removed", "changed", "unchanged"]
    before: Any | None = None
    after: Any | None = None


class Cp02ForkDiffRequest(BaseModel):
    checkpoint_id: str = Field(default="CP-02", min_length=1, max_length=32)
    base_state: dict[str, Any]
    fork_overrides: dict[str, Any]
    removed_keys: list[str] = Field(default_factory=list)
    base_metrics: BranchTelemetryMetrics
    fork_metrics: BranchTelemetryMetrics


class Cp02ForkDiffResponse(BaseModel):
    checkpoint_id: str
    merged_fork_state: dict[str, Any]
    rfc6902_patches: list[Rfc6902PatchOp]
    structured_diff: list[StructuredDiffEntryModel]
    token_delta: int
    usd_delta: float
    usd_savings_pct: float
    latency_delta_ms: float
    groundedness_delta: float


def _canonical_json(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def compute_cp02_fork_diff(req: Cp02ForkDiffRequest) -> Cp02ForkDiffResponse:
    merged: dict[str, Any] = dict(req.base_state)
    for rk in req.removed_keys:
        merged.pop(rk, None)
    for k, v in req.fork_overrides.items():
        merged[k] = v

    all_keys = sorted(set(req.base_state.keys()) | set(merged.keys()))
    patches: list[Rfc6902PatchOp] = []
    diff_entries: list[StructuredDiffEntryModel] = []

    for key in all_keys:
        in_base = key in req.base_state
        in_fork = key in merged
        path = f"/{key}"
        if not in_base and in_fork:
            patches.append(Rfc6902PatchOp(op="add", path=path, value=merged[key]))
            diff_entries.append(
                StructuredDiffEntryModel(path=path, kind="added", before=None, after=merged[key])
            )
        elif in_base and not in_fork:
            patches.append(Rfc6902PatchOp(op="remove", path=path))
            diff_entries.append(
                StructuredDiffEntryModel(
                    path=path, kind="removed", before=req.base_state[key], after=None
                )
            )
        else:
            b_val = req.base_state[key]
            f_val = merged[key]
            if _canonical_json(b_val) != _canonical_json(f_val):
                patches.append(Rfc6902PatchOp(op="replace", path=path, value=f_val))
                diff_entries.append(
                    StructuredDiffEntryModel(
                        path=path, kind="changed", before=b_val, after=f_val
                    )
                )
            else:
                diff_entries.append(
                    StructuredDiffEntryModel(
                        path=path, kind="unchanged", before=b_val, after=f_val
                    )
                )

    base_total_tok = req.base_metrics.input_tokens + req.base_metrics.output_tokens
    fork_total_tok = req.fork_metrics.input_tokens + req.fork_metrics.output_tokens
    tok_delta = fork_total_tok - base_total_tok
    usd_delta = round(req.fork_metrics.cost_usd - req.base_metrics.cost_usd, 6)
    usd_savings_pct = (
        round(
            ((req.base_metrics.cost_usd - req.fork_metrics.cost_usd) / req.base_metrics.cost_usd)
            * 100.0,
            2,
        )
        if req.base_metrics.cost_usd > 0.0
        else 0.0
    )
    lat_delta = round(req.fork_metrics.latency_ms - req.base_metrics.latency_ms, 1)
    grd_delta = round(req.fork_metrics.groundedness - req.base_metrics.groundedness, 2)

    return Cp02ForkDiffResponse(
        checkpoint_id=req.checkpoint_id,
        merged_fork_state=merged,
        rfc6902_patches=patches,
        structured_diff=diff_entries,
        token_delta=tok_delta,
        usd_delta=usd_delta,
        usd_savings_pct=usd_savings_pct,
        latency_delta_ms=lat_delta,
        groundedness_delta=grd_delta,
    )


# ============================================================================
# 6. Unified Graph Forensics API Request / Response
# ============================================================================


class ForensicsAnalyzeRequest(BaseModel):
    nodes: list[str] = Field(..., min_length=1, max_length=128)
    edges: list[DirectedWeightedEdge] = Field(default_factory=list)
    damping: float = Field(default=0.85, gt=0.0, lt=1.0)
    amounts: list[float] = Field(default_factory=list)
    initial_taints: dict[str, float] = Field(default_factory=dict)
    quarantine_nodes: list[str] = Field(default_factory=list)
    taint_decay: float = Field(default=0.85, gt=0.0, le=1.0)
    max_taint_hops: int = Field(default=6, ge=1, le=24)


class ForensicsAnalyzeResponse(BaseModel):
    pagerank: PageRankResult
    tarjan_rings: TarjanRingResult
    benford: BenfordResult
    taint: TaintPropagationResult


def analyze_graph_forensics(req: ForensicsAnalyzeRequest) -> ForensicsAnalyzeResponse:
    pr = compute_pagerank_centrality(req.nodes, req.edges, damping=req.damping)
    rings = detect_tarjan_circular_rings(req.nodes, req.edges)
    benford = compute_benford_structuring_score(req.amounts)
    taint_edges = [
        TaintEdgeSpec(
            source=e.source,
            target=e.target,
            transmission=min(1.0, e.weight),
        )
        for e in req.edges
    ]
    taint = propagate_multihop_taint(
        nodes=req.nodes,
        edges=taint_edges,
        initial_taints=req.initial_taints,
        quarantine_nodes=req.quarantine_nodes,
        decay=req.taint_decay,
        max_hops=req.max_taint_hops,
    )
    return ForensicsAnalyzeResponse(
        pagerank=pr,
        tarjan_rings=rings,
        benford=benford,
        taint=taint,
    )
