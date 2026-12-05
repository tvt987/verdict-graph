"""Cross-language Golden Vector Parity & Graph Forensics pytest suite for Verdict Graph."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from verdict_api.dag_engine import (  # noqa: E402
    CyclicDagError,
    DagEdgeSpec,
    DagNodeSpec,
    DagRunRequest,
    FirewallScanRequest,
    scan_prompt_owasp,
    topological_sort_dag,
    validate_and_run_dag,
)
from verdict_api.forensics_engine import (  # noqa: E402
    Cp02ForkDiffRequest,
    DirectedWeightedEdge,
    TaintEdgeSpec,
    compute_benford_structuring_score,
    compute_cp02_fork_diff,
    compute_pagerank_centrality,
    detect_tarjan_circular_rings,
    propagate_multihop_taint,
)
from verdict_api.main import app  # noqa: E402

client = TestClient(app)

GOLDEN_PATH = REPO_ROOT / "tests" / "golden_vectors.json"
GOLDEN: dict[str, Any] = json.loads(GOLDEN_PATH.read_text(encoding="utf-8"))


def test_golden_vectors_file_exists_and_has_v11_schema() -> None:
    assert GOLDEN_PATH.exists()
    assert GOLDEN["schema_version"] == "verdict-graph.golden-vectors.v11"


def test_golden_linear_dag_parity() -> None:
    vec = GOLDEN["linear_dag"]
    res = validate_and_run_dag(DagRunRequest(**vec["input"]))
    exp = vec["expected"]
    assert res.acyclic is exp["acyclic"]
    assert res.topological_order == exp["topological_order"]
    assert res.dag_levels == exp["dag_levels"]
    assert res.critical_path_p95_ms == pytest.approx(exp["critical_path_p95_ms"], abs=1e-4)
    assert res.total_tokens == exp["total_tokens"]
    assert res.total_cost_usd == pytest.approx(exp["total_cost_usd"], abs=1e-6)


def test_golden_diamond_dag_critical_path_strictly_below_serial_sum() -> None:
    vec = GOLDEN["diamond_dag"]
    res = validate_and_run_dag(DagRunRequest(**vec["input"]))
    exp = vec["expected"]
    serial_sum = round(sum(t.p95_latency_ms for t in res.node_traces), 1)
    assert res.acyclic is True
    assert res.topological_order == exp["topological_order"]
    assert res.dag_levels == exp["dag_levels"]
    assert res.critical_path_p95_ms == pytest.approx(exp["critical_path_p95_ms"], abs=1e-4)
    assert serial_sum == pytest.approx(exp["serial_p95_sum_ms"], abs=1e-4)
    assert res.critical_path_p95_ms < serial_sum
    assert res.total_tokens == exp["total_tokens"]
    assert res.total_cost_usd == pytest.approx(exp["total_cost_usd"], abs=1e-6)


@pytest.mark.parametrize("vec", GOLDEN["cycle_witnesses"], ids=lambda v: v["id"])
def test_golden_kahn_dfs_minimal_cycle_witness_parity(vec: dict[str, Any]) -> None:
    nodes = [DagNodeSpec(id=n) for n in vec["nodes"]]
    edges = [DagEdgeSpec(**e) for e in vec["edges"]]
    with pytest.raises(CyclicDagError) as exc_info:
        topological_sort_dag(nodes, edges)
    assert exc_info.value.code == vec["error_code"]
    assert exc_info.value.cycle_nodes == vec["cycle_nodes"]

    http_res = client.post(
        "/api/v1/dag/validate-and-run",
        json={"nodes": [{"id": n} for n in vec["nodes"]], "edges": vec["edges"]},
    )
    assert http_res.status_code == 400
    assert http_res.json()["detail"]["error_code"] == "DAG_CYCLE_DETECTED"
    assert http_res.json()["detail"]["cycle_nodes"] == vec["cycle_nodes"]


def test_golden_cp02_fork_rfc6902_state_diff_and_http_endpoint() -> None:
    vec = GOLDEN["cp02_fork_diff"]
    req = Cp02ForkDiffRequest(**vec["input"])
    res = compute_cp02_fork_diff(req)
    exp = vec["expected"]

    assert res.checkpoint_id == exp["checkpoint_id"]
    assert res.merged_fork_state == exp["merged_fork_state"]
    assert [p.model_dump() for p in res.rfc6902_patches] == exp["rfc6902_patches"]
    assert [d.model_dump() for d in res.structured_diff] == exp["structured_diff"]
    assert res.token_delta == exp["token_delta"]
    assert res.usd_delta == pytest.approx(exp["usd_delta"], abs=1e-6)
    assert res.usd_savings_pct == pytest.approx(exp["usd_savings_pct"], abs=1e-2)
    assert res.latency_delta_ms == pytest.approx(exp["latency_delta_ms"], abs=1e-2)
    assert res.groundedness_delta == pytest.approx(exp["groundedness_delta"], abs=1e-3)

    http_res = client.post("/api/v1/dag/cp02-diff", json=vec["input"])
    assert http_res.status_code == 200
    assert http_res.json() == exp


@pytest.mark.parametrize("vec", GOLDEN["owasp_firewall_vectors"], ids=lambda v: v["id"])
def test_golden_owasp_firewall_parity(vec: dict[str, Any]) -> None:
    res = scan_prompt_owasp(FirewallScanRequest(prompt=vec["prompt"]))
    exp = vec["expected"]
    assert res.decision == exp["decision"]
    assert res.risk_score == exp["risk_score"]
    assert res.severity == exp["severity"]
    assert res.sanitized_prompt == exp["sanitized_prompt"]
    assert res.owasp_matrix == exp["owasp_matrix"]
    assert res.estimated_tokens == exp["estimated_tokens"]


@pytest.mark.parametrize("vec", GOLDEN["pagerank_vectors"], ids=lambda v: v["id"])
def test_golden_pagerank_centrality_parity(vec: dict[str, Any]) -> None:
    edges = [DirectedWeightedEdge(**e) for e in vec["edges"]]
    res = compute_pagerank_centrality(vec["nodes"], edges, damping=vec["damping"])
    exp = vec["expected"]
    assert res.top_node == exp["top_node"]
    assert res.top_score == pytest.approx(exp["top_score"], abs=1e-6)
    assert res.converged is exp["converged"]
    assert res.iterations == exp["iterations"]
    for nid, score in exp["scores"].items():
        assert res.scores[nid] == pytest.approx(score, abs=1e-6)
    assert sum(res.scores.values()) == pytest.approx(1.0, abs=1e-5)


@pytest.mark.parametrize("vec", GOLDEN["tarjan_ring_vectors"], ids=lambda v: v["id"])
def test_golden_tarjan_scc_circular_ring_parity(vec: dict[str, Any]) -> None:
    edges = [DirectedWeightedEdge(**e) for e in vec["edges"]]
    res = detect_tarjan_circular_rings(vec["nodes"], edges)
    assert res.model_dump() == vec["expected"]


def test_tarjan_self_loop_detected_as_single_node_ring() -> None:
    res = detect_tarjan_circular_rings(
        ["solo_loop", "downstream"],
        [
            DirectedWeightedEdge(source="solo_loop", target="solo_loop"),
            DirectedWeightedEdge(source="solo_loop", target="downstream"),
        ],
    )
    assert res.ring_count == 1
    assert res.rings == [["solo_loop"]]
    assert res.is_acyclic is False


@pytest.mark.parametrize("vec", GOLDEN["benford_vectors"], ids=lambda v: v["id"])
def test_golden_benford_chi_square_structuring_parity(vec: dict[str, Any]) -> None:
    res = compute_benford_structuring_score(vec["values"])
    exp = vec["expected"]
    assert res.sample_size == exp["sample_size"]
    assert res.digit_counts == exp["digit_counts"]
    assert res.chi_square == pytest.approx(exp["chi_square"], abs=1e-4)
    assert res.anomaly_score == pytest.approx(exp["anomaly_score"], abs=1e-2)
    assert res.verdict == exp["verdict"]


def test_benford_handles_empty_or_nonpositive_inputs_cleanly() -> None:
    res = compute_benford_structuring_score([0.0, -0.0])
    assert res.sample_size == 0
    assert res.chi_square == 0.0
    assert res.verdict == "CONFORMING_NATURAL"


@pytest.mark.parametrize("vec", GOLDEN["taint_propagation_vectors"], ids=lambda v: v["id"])
def test_golden_multihop_taint_propagation_parity(vec: dict[str, Any]) -> None:
    edges = [TaintEdgeSpec(**e) for e in vec["edges"]]
    res = propagate_multihop_taint(
        nodes=vec["nodes"],
        edges=edges,
        initial_taints=vec["initial_taints"],
        quarantine_nodes=vec["quarantine_nodes"],
        decay=vec["decay"],
        max_hops=vec["max_hops"],
    )
    exp = vec["expected"]
    assert res.quarantined_nodes == exp["quarantined_nodes"]
    assert res.compromised_nodes == exp["compromised_nodes"]
    assert res.compromised_count == exp["compromised_count"]
    assert res.max_downstream_taint == pytest.approx(exp["max_downstream_taint"], abs=1e-6)
    for nid, val in exp["taint_scores"].items():
        assert res.taint_scores[nid] == pytest.approx(val, abs=1e-6)


def test_forensics_analyze_fastapi_endpoint_full_contract() -> None:
    payload = {
        "nodes": ["user_prompt", "planner_agent", "hybrid_rag", "owasp_firewall", "critic_verifier"],
        "edges": [
            {"source": "user_prompt", "target": "planner_agent", "weight": 1.0},
            {"source": "user_prompt", "target": "hybrid_rag", "weight": 1.0},
            {"source": "planner_agent", "target": "owasp_firewall", "weight": 1.0},
            {"source": "hybrid_rag", "target": "owasp_firewall", "weight": 1.0},
            {"source": "owasp_firewall", "target": "critic_verifier", "weight": 1.0},
            {"source": "critic_verifier", "target": "planner_agent", "weight": 1.0},
        ],
        "damping": 0.85,
        "amounts": [9910.0, 9880.0, 9945.0, 9920.0, 9865.0, 9970.0, 9890.0, 9930.0, 9840.0, 9955.0],
        "initial_taints": {"hybrid_rag": 1.0},
        "quarantine_nodes": ["owasp_firewall"],
        "taint_decay": 0.85,
        "max_taint_hops": 6,
    }
    res = client.post("/api/v1/forensics/analyze", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert body["pagerank"]["converged"] is True
    assert body["tarjan_rings"]["ring_count"] == 1
    assert body["benford"]["verdict"] == "CRITICAL_STRUCTURING"
    assert body["taint"]["taint_scores"]["critic_verifier"] == 0.0
    assert body["taint"]["quarantined_nodes"] == ["owasp_firewall"]
