# VERDICT GRAPH v6.0 — Hybrid Canvas2D Multi-Agent Debugger, Graph Forensics & Pareto Routing Arena

**Author:** Truong Van Tinh ([github.com/tvt987](https://github.com/tvt987))  
**Live Control Plane:** [tvt987.github.io/verdict-graph](https://tvt987.github.io/verdict-graph/)  
**Stack:** `Python 3.12 FastAPI` · `React 19 + TypeScript + Vite 6 + Tailwind v4` · `High-DPI 60 FPS Hybrid Canvas2D Spatial Stage` · `PageRank / Tarjan SCC / Benford Chi-Square / Multi-Hop Taint Forensics` · `OWASP LLM01–LLM10 Shockwave Firewall` · `CP-02 Dual Fork & Race` · `6-Model Pareto Routing Arena` · `MCP JSON-RPC 2.0` · `A2A v0.2.2` · `AG-UI SSE (RFC 6902)` · `OpenTelemetry GenAI` · `Docker + Nginx + Redis + Qdrant`

VERDICT GRAPH v6.0 upgrades the full-stack multi-agent observability, security guardrail, and FinOps routing monorepo with an **Editorial Alabaster (`#FAF9F5`) & Obsidian Nocturne (`#090D16`) High-DPI 60 FPS Hybrid Canvas2D Spatial Debugger** (`web/control-plane/src/stage/`), cross-language **Graph Forensics & Golden Vector Parity** (`tests/golden_vectors.json` verified identically by Vitest and Python 3.12 FastAPI), **CP-02 X-Ray Fork Cutaway**, **OWASP LLM01 Radial Shockwave Quarantine**, and strict Wave 11 Field-Hardening (`18.49 kB` entry JS, `4` eager T=0 chunks, `0` external CDNs, `0` UI emojis, strict OWASP CSP, and native Rule 12 scroll/zoom ergonomics).

---

## System Architecture (v6.0 Full-Stack Monorepo)

```text
+-----------------------------------------------------------------------------------------+
|                         NGINX REVERSE PROXY + STRICT CSP (:4173)                        |
|      React 19 + TS + Tailwind v4 Studio (Entry JS: 18.49 kB / 6.48 kB gzip, <=4 T=0)    |
|  [Persistent 60 FPS Hybrid Canvas2D Stage: Daylight <-> Obsidian | X-Ray | Shockwave]   |
|  [01 DAG & Forensics] [02 OWASP Guard] [03 Pareto Routing] [04 CP-02 & OTLP Wire]       |
+--------------------------------------------+--------------------------------------------+
                                             |  /api/v1/* (HTTP/1.1 JSON)
                                             v
+-----------------------------------------------------------------------------------------+
|                PYTHON 3.12 FASTAPI MULTI-AGENT CONTROL PLANE API (:8000)                |
|  GET  /health                         -> Service & guardrail capability metadata        |
|  POST /api/v1/dag/validate-and-run    -> Kahn+DFS cycle witness (400) + Budget Breaker  |
|  POST /api/v1/dag/cp02-diff           -> RFC 6902 CP-02 Fork State Diff & Groundedness  |
|  POST /api/v1/forensics/analyze       -> PageRank, Tarjan SCC, Benford & Multi-Hop Taint|
|  POST /api/v1/firewall/scan           -> OWASP LLM01-LLM10 scanner + safe redaction     |
|  POST /api/v1/finops/route            -> Single-model SLA Pareto selector               |
|  POST /api/v1/routing/pareto-optimize -> 6-Model Pareto Frontier & Cascade Optimizer    |
+--------------------+-------------------------------------+------------------------------+
                     |                                     |
                     v                                     v
        +------------------------+            +--------------------------+
        |   REDIS 7 (AOF :6379)  |            | QDRANT VECTOR DB (:6333) |
        | Checkpoints & KV Cache |            | Tenant-Scoped Embeddings |
        +------------------------+            +--------------------------+
```

---

## Flagship v6.0 Wave 11 Capabilities

### 1. Persistent 60 FPS Hybrid Canvas2D Multi-Agent Debugger (`verdictCanvasRenderer.ts` + `ExecutionGraph.tsx`)
- **Single-Context Batched Vector Stage:** Persistent `<canvas>` (`1044x560`, `72.5%` hero width, never unmounted across suite switches) rendering architectural blueprint vernier grids, grounded contact shadows, PageRank-sized node centrality halos, photonic Bezier conduits, and 42 ambient token comets at `60 FPS · <2.5ms | SW` (`window.__TVT_STAGE_METRICS__`).
- **X-Ray Fork Cutaway (`CP-02`):** Splits the stage into Upper Branch A Unguarded (`$0.0346 · 24 chunks · 0.61 GRD`) vs Lower Branch B CP-02 Optimal Cascade Fork (`$0.0093 · -73% USD · 0.99 GRD`) with isometric bifurcation prism and dual parallel trajectory streams.
- **OWASP LLM01 Radial Shockwave Quarantine:** Visualizes concentric prompt-injection shockwaves quarantined at Node `05 OWASP LLM10 Firewall` behind an emerald Faraday curtain and octagonal deflection dome (`0B` exfiltration).

### 2. Cross-Language Graph Forensics & Shared Golden Vector Parity (`tests/golden_vectors.json`)
- **Power-Iteration PageRank Centrality (`d = 0.85`):** Exact handling of dangling sinks and weighted edges (`tol = 1e-6` across TypeScript and Python).
- **Tarjan Strongly Connected Components (`O(V + E)`):** Deterministic circular ring / laundering / critic-loop detection sorted canonically.
- **Benford's Law Chi-Square (`df = 8`) Structuring Detector:** Flags synthetic micro-split / smurfing cost or amount distributions (`chi_square = 296.46 > 20.09` critical threshold at `p = 0.01`).
- **Multi-Hop Taint Propagation & Sanitizer Quarantine:** Fixed-point taint attenuation across multi-hop edges with deterministic quarantine (`0.0` downstream taint) at firewall/sandbox nodes.
- **Kahn + 3-Color DFS Minimal Cycle Witness, Diamond Critical-Path P95 (`< Serial Sum`), CP-02 RFC 6902 State Diff, OWASP LLM01–LLM10 Firewall, and 6-Model Pareto Cascade Routing.**

### 3. Wave 11 Field-Hardening (Rules 1–14)
- **Bundle & Startup Discipline:** Entry JS `18.49 kB` (`6.48 kB` gzip `<= 55 kB`), strictly `4` eager `T=0` JS chunks (`index`, `react-vendor`, `engines-core`, `graph-stage`), and deferred `+240ms` `workbench-deep` chunk (`base: './'`, Windows slash normalization).
- **Rule 12 & Rule 7 Ergonomics:** `html { overflow-x: clip }` only, native bare mouse-wheel page scrolling (`0` `preventDefault()`), `Ctrl/Meta/Alt+Wheel` + `+ / -` stage zoom, `0px` horizontal overflow (`1440x900` & `390x844`), and `0` clipped ellipsis controls across English (`EN`) and authentic accented Vietnamese (`VI`).

---

## Quick Start

### 1. Run Python 3.12 FastAPI Backend & Pytest
```bash
pip install -r backend/requirements.txt
python -m pytest backend/tests -q
uvicorn verdict_api.main:app --app-dir backend --host 127.0.0.1 --port 8000 --reload
```

### 2. Run Frontend Control Plane & Vitest
```bash
cd web/control-plane
npm ci
npx vitest run
npm run build
```

### 3. Run Dual-Protocol Agent Runtime Suite
```bash
python -m pytest services/agent-runtime-python -q
```

---

## Verification & Benchmark Matrix (v6.0 Wave 11)

| Verification Gate | Command | Verified Result |
| :--- | :--- | :--- |
| **Frontend Unit & Golden Parity (Vitest)** | `cd web/control-plane && npx vitest run` | **182 / 182 passed** (`9` suites, including `27` shared golden vector parity tests & Wave 11 hardening guards) |
| **Backend Control Plane API (Pytest)** | `python -m pytest backend/tests -q` | **73 / 73 passed** (`test_verdict_api.py` `47` + `test_golden_vectors_parity.py` `26`) |
| **Polyglot Protocol Runtime (Pytest)** | `python -m pytest services/agent-runtime-python -q` | **20 / 20 passed** (MCP JSON-RPC 2.0, A2A, AG-UI SSE, immutable checkpointer, OTel GenAI) |
| **Production Build & Chunk Budget** | `cd web/control-plane && npm run build` | **0 errors** · Entry `index.js`: **18.49 kB** (`6.48 kB` gzip `<= 55 kB`) · `4` eager T=0 chunks + `1` deferred `workbench-deep` |
| **Wave 11 Automated 9-Gate Harness** | `python wave11_gate_runner.py ...` | **9 / 9 PASS** · Hero `1044x560` (`72.5%` w) · `maxMeanPixelDelta = 85.91%` · `60 FPS · 0.5–1.4ms \| SW` · `0` runtime/CSP/HTTP/screenshot errors · `0/93` EN/VI desktop & `0/70` mobile clips |
