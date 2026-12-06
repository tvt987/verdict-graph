# 03 — Công Nghệ Bên Trong / Tech Stack & System Architecture

Tài liệu này phân tích chính xác ngăn xếp công nghệ, kiến trúc module, thuật toán lõi, chiến lược chống giật `60 FPS` trên SwiftShader và hàng rào bảo mật OWASP CSP đang chạy thực tế trong mã nguồn **VERDICT GRAPH v6.0**.

---

## 1. Ngăn Xếp Công Nghệ Chính Xác (Verified Tech Stack Versions)

### 1.1 Frontend Control Plane (`web/control-plane/package.json`)
| Thành Phần / Package | Phiên Bản Thực Tế | Vai Trò Kiến Trúc |
| :--- | :--- | :--- |
| **React & React DOM** | `^19.1.0` | Giao diện Control Plane khai báo, `createPortal`, `React.lazy` & `Suspense` |
| **TypeScript** | `~5.8.3` | Kiểm tra kiểu nghiêm ngặt (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) |
| **Vite + `@vitejs/plugin-react`** | `^6.3.5` / `^4.4.1` | Đóng gói Rollup phân mảnh thủ công (`manualChunks`), `base: './'`, `?raw` markdown |
| **Tailwind CSS v4 (`@tailwindcss/vite`)** | `^4.1.4` | Hệ thống utility + biến CSS theme Editorial Alabaster & Obsidian Nocturne |
| **Lucide React** | `^0.511.0` | Bộ biểu tượng vector chuẩn (0 UI emoji, 0 font icon từ CDN ngoài) |
| **Vitest** | `^3.1.2` (runtime `3.2.7`) | Kiểm thử đơn vị & đối chứng Golden Vector đa ngôn ngữ |

### 1.2 Backend Services & Container Infrastructure
| Dịch Vụ / Thư Mục | Ngăn Xếp & Phiên Bản | Cổng & Trách Nhiệm |
| :--- | :--- | :--- |
| **Control Plane API (`backend/verdict_api` v5.0.0)** | `Python 3.12+`, `FastAPI >=0.115.0`, `Uvicorn >=0.30.0`, `Pydantic >=2.9.0`, `Pytest >=8.3.0`, `HTTPX >=0.27.0` | `:8000` — DAG validation, CP-02 RFC 6902 diff, Forensics, OWASP Firewall, Pareto Routing |
| **Agent Runtime (`services/agent-runtime-python` v1.0.0)** | `Python >=3.12`, FastAPI ASGI StreamingResponse | MCP JSON-RPC 2.0 (`/mcp`), A2A v0.2.2 (`/.well-known/agent.json`), AG-UI SSE (`/ag-ui/stream`), OTel GenAI |
| **Reverse Proxy (`Dockerfile` + `nginx.conf`)** | `node:22-alpine` builder -> `nginx:1.27-alpine` runtime | `:4173 -> :80` — Gzip, immutable `/assets/` cache 1 năm, Strict CSP & security headers |
| **State & Vector Stores (`docker-compose.yml`)** | `redis:7-alpine` (`--appendonly yes`), `qdrant/qdrant:v1.13.4` | `:6379` (Checkpoints & KV cache), `:6333/:6334` (Tenant-scoped embeddings) |

---

## 2. Kiến Trúc Toàn Hệ Thống (Full-Stack Monorepo Topology)

```text
+-----------------------------------------------------------------------------------------+
|                   NGINX 1.27 REVERSE PROXY + STRICT SECURITY HEADERS                    |
|   React 19 + TS 5.8 + Tailwind v4 Studio (4 eager T=0 chunks + 2 lazy chunks)          |
|   - Persistent 60 FPS Hybrid Canvas2D + Registered SVG Overlay (ExecutionGraph.tsx)     |
|   - Living World Choreography Engine (livingWorldDirector.ts + livingWorldCanvasPainter)|
|   - Coupled Deep Workbench (+240ms) & On-Demand ProjectDocsDrawer (lazy project-docs)   |
+--------------------------------------------+--------------------------------------------+
                                             |  HTTP/1.1 JSON (/api/v1/*) or Browser Twin
                                             v
+-----------------------------------------------------------------------------------------+
|                PYTHON 3.12 FASTAPI CONTROL PLANE API (:8000, v5.0.0)                    |
|  GET  /health                         -> Service metadata & rule/model counts           |
|  POST /api/v1/dag/validate-and-run    -> Kahn+DFS cycle witness (400) + Budget Breaker  |
|  POST /api/v1/dag/cp02-diff           -> CP-02 Fork RFC 6902 JSON Patch & USD deltas    |
|  POST /api/v1/forensics/analyze       -> PageRank, Tarjan SCC, Benford & Multi-Hop Taint|
|  POST /api/v1/firewall/scan           -> OWASP LLM01-LLM10 scanner + lossless redaction |
|  POST /api/v1/finops/route            -> Single-model SLA Pareto selector               |
|  POST /api/v1/routing/pareto-optimize -> 6-Model Pareto Frontier & Cascade Optimizer    |
+--------------------+-------------------------------------+------------------------------+
                     |                                     |
                     v                                     v
        +------------------------+            +--------------------------+
        |   REDIS 7-ALPINE AOF   |            |   QDRANT v1.13.4 (:6333) |
        | Checkpoints & KV Cache |            | Tenant-Scoped Embeddings |
        +------------------------+            +--------------------------+
```

Song song đó, thư mục `services/agent-runtime-python` triển khai đầy đủ máy chủ giao thức tác tử mở:
- `POST /mcp` — **Model Context Protocol (JSON-RPC 2.0)** gọi công cụ & tài nguyên.
- `GET /.well-known/agent.json`, `POST /a2a/tasks/send`, `GET /a2a/tasks/{task_id}` — **Agent-to-Agent (A2A v0.2.2)** khám phá AgentCard & chuyển giao tác vụ.
- `GET /ag-ui/stream` — **AG-UI Server-Sent Events (SSE)** truyền sự kiện cập nhật giao diện theo chuẩn RFC 6902.
- `POST /api/runs`, `/api/runs/{run_id}/resume`, `/api/runs/{run_id}/fork`, `/api/guardrails/evaluate` — Vòng đời HITL và checkpoint bất biến.

---

## 3. Phân Rã Kiến Trúc Module Frontend (`web/control-plane/src/`)

| Tầng / Layer | Tệp Mã Nguồn Chính | Trách Nhiệm Chuyên Biệt |
| :--- | :--- | :--- |
| **Rendering Stage (`src/stage/`)** | `verdictCanvasRenderer.ts`, `livingWorldCanvasPainter.ts`, `GraphOverlaySvg.tsx`, `LivingChoreographyBar.tsx`, `StageTelemetryBanners.tsx` | Vẽ sân khấu Hybrid Canvas2D 1 ngữ cảnh duy nhất, đồng bộ 1:1 với lớp SVG tương tác kéo thả và 4 pha Living World |
| **Core Deterministic Engines (`src/engine/`, `src/engines/`)** | `graphForensicsEngine.ts`, `interactiveGraphDebuggerEngine.ts`, `livingWorldDirector.ts`, `protocolEngine.ts`, `promptFirewallEngine.ts`, `modelRoutingEngine.ts`, `finopsSimulator.ts`, `workflowBuilder.ts`, `auditExport.ts` | Toàn bộ thuật toán đồ thị, tường lửa OWASP, tách nhánh CP-02, mô phỏng FinOps Pareto và xuất gói kiểm toán ký số |
| **Perf & Hardening (`src/engine/`)** | `clientPerfTelemetryGuard.ts`, `wave9Smoothness.ts`, `remoteBridge.ts` | Giám sát 60 FPS đồng nhất, nhận diện SwiftShader vs GPU, làm mượt khung hình và cầu nối Deterministic Twin / FastAPI / BYOK |
| **UI & Lazy Suites (`src/components/`)** | `TopBar.tsx`, `ScenarioDock.tsx`, `ExecutionGraph.tsx` (eager) · `DeepWorkbench.tsx` (deferred `+240ms`) · `ProjectDocsDrawer.tsx` (on-demand lazy) | Phân tách nghiêm ngặt vùng hero T=0 với 4 phân hệ chuyên sâu và trình đọc tài liệu dự án |

---

## 4. Động Cơ Thuật Toán & Đối Chứng Đa Ngôn Ngữ (`tests/golden_vectors.json`)

Cả TypeScript (`graphForensicsEngine.ts`, `promptFirewallEngine.ts`, `modelRoutingEngine.ts`) và Python (`dag_engine.py`, `forensics_engine.py`, `routing_engine.py`) cùng chia sẻ tệp kiểm chuẩn **`tests/golden_vectors.json`** (`schema_version: verdict-graph.golden-vectors.v11`):

1. **Kahn Topological Sort + 3-Color DFS Minimal Cycle Witness (`O(V + E)`):** Kiểm tra trùng mã nút, kiểm tra tham chiếu cạnh hợp lệ, tính tầng song song `dag_levels[v] = max(dag_levels[v], dag_levels[u] + 1)`, tính độ trễ đường găng **Critical-Path P95** (`<` tổng nối tiếp trên đồ thị hình thoi) và trích xuất chính xác chu trình nhỏ nhất khi phát hiện vòng lặp.
2. **Power-Iteration PageRank Centrality (`d = 0.85`):** Xử lý chuẩn nút treo (dangling sinks) bằng phân phối lại khối lượng xác suất (`dangling_mass / N`), hội tụ dưới ngưỡng `1e-9` (làm tròn 6 chữ số với Banker's rounding khớp tuyệt đối TS/Python).
3. **Tarjan Strongly Connected Components (`O(V + E)`):** Phát hiện các vòng lặp/vòng luân chuyển khép kín (bao gồm cả self-loop 1 nút), sắp xếp chuẩn hóa theo thứ tự từ điển để kết quả xác định tuyệt đối.
4. **Benford's Law First-Digit Chi-Square (`df = 8`):** Kiểm định phân phối chữ số đầu tiên của chuỗi chi phí/giá trị giao dịch theo định luật Benford; cảnh báo structuring/smurfing khi `chi_square > 20.09` (`p = 0.01`, ví dụ golden vector đạt `296.46`).
5. **Multi-Hop Taint Propagation & Quarantine:** Lan truyền trọng số nhiễm độc theo suy giảm `decay = 0.85` tối đa `max_hops`, chặn đứng tuyệt đối (`0.0` downstream taint) khi đi qua nút cách ly (`owasp_firewall`, `code_sql_sandbox`).
6. **Budget Circuit Breaker (`HARD_STOP` vs `DOWNGRADE_MODEL`):** Trước mỗi nút trong thứ tự topo, dự báo tổng token và USD; tự động hạ cấp mềm từ Frontier sang `gemini-2.5-flash` (`$0.15/$0.60` / 1M tokens) hoặc `vllm-qwen-72b` khi chạm `soft_threshold_ratio`, kèm khóa cứng an toàn tuyệt đối.
7. **6-Model Pareto Frontier & Cascade Optimizer:** Đánh giá 6 mô hình (`Claude 4.5 Sonnet`, `GPT-5`, `Gemini 2.5 Pro`, `DeepSeek-R1`, `Gemini 2.5 Flash`, `Llama 4 70B Self-Hosted`) cùng chiết khấu Prompt Cache (`88%` đầu vào, `52%` tăng tốc TTFT, `34%` tăng tốc P95) để loại mô hình bị thống trị và tối ưu tỷ lệ phân luồng `Fast + Frontier + Human Escalation`.

---

## 5. Chiến Lược 60 FPS Chống Giật Trên SwiftShader (Zero PointLights & Batched Canvas2D)

Khác với các scene WebGL nặng nhiều `PointLight` và shadow map gây tụt FPS nghiêm trọng trên trình duyệt không có GPU rời hoặc môi trường headless SwiftShader, **VERDICT GRAPH v6.0** thiết kế kiến trúc **Single-Context Batched Hybrid Canvas2D**:

- **0 WebGL PointLights · 0 Offscreen Auxiliary `<canvas>` Textures:** Mọi lưới kiến trúc, bóng đổ tiếp đất, hào quang PageRank, cung Bezier, 42 hạt sao chổi và 2 nhân vật Living World đều được vẽ trực tiếp trong 1 ngữ cảnh `CanvasRenderingContext2D ({ alpha: false })` duy nhất -> **0 lượt tải lên Skia SharedImage texture mỗi khung hình**, chỉ `12-48` batched draw calls với thời gian CPU `< 1.4ms` (`window.__TVT_STAGE_METRICS__`).
- **Tối ưu đường nét chống nghẽn Skia:** Thay vì dùng `setLineDash` trên đường tròn/cung xoay (tốn CPU trên software rasterizer), vòng cách ly hổ phách và đồng hồ thẩm định vẽ bằng các phân đoạn cung toán học (`8` đoạn / `6` đoạn).
- **Cập nhật động học 0 cấp phát rác (`advanceLivingWorldInPlace`):** Vòng lặp animation cập nhật tại chỗ tọa độ courier và đồng hồ pha với `dtSec` kẹp trần `<= 0.05s`, không tạo rác GC giữa khung hình.
- **Bộ bảo vệ đồng hồ đơn (`clientPerfTelemetryGuard.ts`):**
  - Dò trình kết xuất `SW` hay `GPU` **duy nhất 1 lần khi khởi động** (giải phóng ngay WebGL context qua `WEBGL_lose_context`).
  - Bỏ qua `skipFirstN = 5` khung hình khởi động + khung hình chuyển pha (`skipTransitionFrames`).
  - Tự động giới hạn `maxDpr = 1.0` và giãn nhịp `180ms` trên `SW` (so với `maxDpr = 2.0`, `16ms` trên `GPU`).
  - Đảm bảo bất biến thống nhất nội bộ pill telemetry: `0 < fps <= min(60, ceil(1000 / max(0.1, cpuMs)) + 2)`.
- **Ngủ đông 0% GPU/CPU ở nền:** Lắng nghe đồng thời `IntersectionObserver` (tắt vòng lặp khi cuộn khuất màn hình), `document.visibilitychange` (tắt khi đổi tab), `prefers-reduced-motion` và sự kiện tùy chỉnh **`tvt:pause-bg-webgl`** (được `ProjectDocsDrawer` tự động phát khi mở tài liệu).

---

## 6. Bảo Mật OWASP Strict CSP & Kỷ Luật Đóng Gói Bundle (Security & Chunk Budget)

### 6.1 Bảo Mật Tuyệt Đối (Zero XSS, Strict CSP)
- **HTML & Nginx `Content-Security-Policy` (`index.html` & `nginx.conf`):**
  ```text
  default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline';
  font-src 'self' data:; img-src 'self' data: blob: https://img.vietqr.io;
  connect-src 'self' blob:; object-src 'none'; base-uri 'self';
  ```
- **Nginx Hardening Headers:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Zero Unsafe DOM Sinks:** Toàn bộ mã nguồn React (bao gồm cả bộ tô sáng tường lửa `FirewallHighlightSegment[]` và trình đọc Markdown `ProjectDocsDrawer.tsx`) dùng **100% pure React JSX**, tuyệt đối **0 `dangerouslySetInnerHTML`**, **0 `innerHTML`**, **0 `eval`**, **0 `backdrop-filter`** và **0 UI emojis/dingbats**.

### 6.2 Kỷ Luật Phân Mảnh T=0 (`vite.config.ts`)
- **Đúng 4 chunk eager tại `T=0`:** `index` (~19 kB raw / ~6.5 kB gzip, thấp hơn rất nhiều ngưỡng `55 kB` gzip), `react-vendor`, `engines-core`, `graph-stage`.
- **2 chunk trì hoãn / tải theo nhu cầu (bị loại khỏi `modulePreload`):**
  - `workbench-deep`: Gắn sau hero paint `+240ms` (hoặc ngay lập tức khi người dùng bấm tab).
  - `project-docs`: Chỉ tải khi người dùng nhấp nút `Docs & Tech` (`ProjectDocsDrawer.tsx` + 4 tệp Markdown `?raw`), giữ nguyên ngân sách T=0 không đổi.
