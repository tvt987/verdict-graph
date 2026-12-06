# 04 — Kỹ Năng Kỹ Thuật Đã Dùng / Engineering Skills Matrix

Hồ sơ năng lực kỹ thuật cấp **Solution Architect / Principal Full-Stack & AI Systems Engineer** được chứng minh trực tiếp qua từng module đang vận hành trong dự án **VERDICT GRAPH v6.0** (không liệt kê lý thuyết chung chung — mọi kỹ năng đều gắn với mã nguồn thực và kết quả kiểm chứng).

---

## 1. Kiến Trúc Hệ Thống Phân Tán & Giao Thức Đa Tác Tử (Solution Architecture & Agent Protocols)

### Tiếng Việt
- **Thiết kế Dual-Plane Control Plane & Deterministic Browser Twin:** Xây dựng kiến trúc cho phép ứng dụng hoạt động đầy đủ ngay trên client (`remoteBridge.ts` -> `deterministic://verdict-twin`, 0 lỗi kết nối mù tới localhost) nhưng sẵn sàng chuyển sang cụm sản xuất **Python 3.12 FastAPI + Redis 7 AOF + Qdrant v1.13.4 + Nginx 1.27** qua `docker-compose.yml`.
- **Triển khai chuẩn mở đa giao thức AI:** Cài đặt đầy đủ **MCP JSON-RPC 2.0** (`services/agent-runtime-python/app/protocols/mcp.py`), **A2A v0.2.2** khám phá `/.well-known/agent.json` & quản lý vòng đời tác vụ (`a2a.py`), **AG-UI SSE** phát dòng sự kiện RFC 6902 (`ag_ui.py`), và **OpenTelemetry GenAI** (`telemetry.py`).
- **Kiến trúc Checkpoint Bất Biến & HITL Gate:** Thiết kế mô hình cây nhánh cha-con (`checkpointer.py` & `protocolEngine.ts`) cho phép tạm dừng an toàn tại các thao tác thay đổi hạ tầng (`HITL Approval Gate`) và tách nhánh du hành thời gian (`CP-02 Fork & Replay`) mà không làm hỏng dữ liệu gốc `main`.
- **FinOps Circuit Breaker chịu tải:** Thiết kế cầu dao ngân sách 2 chế độ `HARD_STOP` và `DOWNGRADE_MODEL` giúp hạ cấp mượt từ mô hình Frontier sang Flash/vLLM nội bộ khi chạm ngưỡng mềm, bảo toàn 100% tỷ lệ hoàn tất luồng mà vẫn chặn trần chi phí.

### English
- **Dual-Plane Control Plane Design:** Engineered a zero-friction browser deterministic twin mirrored 1:1 by containerized FastAPI control plane and protocol runtime microservices backed by Redis 7 and Qdrant v1.13.4.
- **Open Multi-Agent Protocol Implementation:** Authored working MCP JSON-RPC 2.0, A2A v0.2.2 AgentCard/task exchange, AG-UI SSE streaming, and OpenTelemetry GenAI span telemetry pipelines.
- **Immutable State Checkpointing & FinOps Resilience:** Modeled non-destructive checkpoint branching with RFC 6902 diffs, HITL interrupt approvals, and graceful-degradation token/USD circuit breakers.

---

## 2. Lý Thuyết Đồ Thị, Toán Ứng Dụng & Đối Chứng Đa Ngôn Ngữ (Graph Theory, Math & Cross-Language Parity)

- **Thuật toán đồ thị tuyến tính `O(V + E)`:** Tự cài đặt đồng bộ **Kahn Topological Sort**, **3-Color DFS Minimal Cycle Witness**, **Critical-Path P95 Scheduling** trên đồ thị song song hình thoi, và **Tarjan Strongly Connected Components (SCC)** phát hiện vòng lặp/vòng luân chuyển khép kín (gồm cả self-loop).
- **Giải tích số & thống kê pháp y:**
  - **Power-Iteration PageRank (`d = 0.85`):** Phân phối lại khối lượng nút treo (dangling sinks), chuẩn hóa L1 hội tụ dưới `1e-9` với tổng xác suất `1.0`.
  - **Benford's Law Chi-Square (`df = 8`):** Trích xuất chữ số có nghĩa đầu tiên cả với giá trị `< 1` (`0.00482 -> 4`), tính thống kê Chi-Square dò hành vi chia nhỏ giao dịch (structuring/smurfing).
  - **Multi-Hop Taint Propagation:** Tính điểm bất động suy giảm đa chặng (`decay = 0.85`) và chứng minh tính chất cách ly triệt để tại nút firewall/sandbox.
- **Tối ưu đa mục tiêu (Pareto Frontier Optimization):** Xây dựng bộ giải biên Pareto 6 mô hình (`modelRoutingEngine.ts` & `routing_engine.py`) kết hợp hàm chiết khấu Prompt Cache và phân bổ tầng `Fast + Frontier + Human Escalation`.
- **Kỷ luật Golden Vector Parity (TS == Python):** Thiết kế bộ dữ liệu chuẩn chung `tests/golden_vectors.json` (`v11`) kèm thuật toán làm tròn Banker's rounding (`roundTo`) để đảm bảo TypeScript và Python cho ra kết quả khớp nhau đến `1e-6`.

---

## 3. Đồ Họa Hiệu Năng Cao, Canvas2D & Kỹ Thuật UI/UX Không Gian (Graphics & Performance Engineering)

- **Kiến trúc Hybrid Canvas2D + SVG Registration:** Đồng bộ hệ tọa độ `1216 x 500` graph-space chính xác tuyệt đối giữa lớp nền vector Canvas2D và lớp SVG tương tác thông qua phép nghịch đảo ma trận `svg.getScreenCTM().inverse()`, hỗ trợ kéo thả nút, pan/zoom `70%-145%` và cập nhật đường cong Cubic Bezier thời gian thực.
- **Động học Living World 0 cấp phát rác (`livingWorldDirector.ts` & `livingWorldCanvasPainter.ts`):** Mô hình hóa nhịp thở sin/cos, chớp mắt sinh học, cử chỉ chỉ tay/đóng dấu và 5 verification couriers chạy bằng hàm đột biến tại chỗ (`advanceLivingWorldInPlace`) với kẹp thời gian `dtSec <= 0.05s`.
- **Kỹ nghệ chống giật SwiftShader (`clientPerfTelemetryGuard.ts`):** Nhận diện trình kết xuất phần mềm `SW` vs phần cứng `GPU`, tự động điều chỉnh `maxDpr`, bỏ qua khung hình warmup/chuyển pha, giữ `0` texture upload mỗi khung, và ngắt toàn bộ vòng lặp khi khuất tầm nhìn (`IntersectionObserver`), ẩn tab, bật `prefers-reduced-motion`, hoặc nhận tín hiệu `tvt:pause-bg-webgl`.
- **Công thái học & WCAG-AAA (`index.css`, `TopBar.tsx`):** Thiết kế hai bảng màu Editorial Alabaster (`#FAF9F5`) và Obsidian Nocturne (`#090D16`) đạt độ tương phản cao, song ngữ EN/VI không cắt chữ (`0` ellipsis, `0px` tràn ngang cả `1440x900` và `390x844`), và chống bẫy cuộn chuột (`Rule 12`: chỉ zoom khi giữ `Ctrl/Meta/Alt`).

---

## 4. An Toàn Thông Tin AI & Phòng Thủ Ứng Dụng Web (AI Security & OWASP Defense)

- **Tường lửa OWASP LLM01-LLM10 xác định (`promptFirewallEngine.ts`):** Độ phủ 10/10 hạng mục OWASP LLM 2025, kết hợp luật đa biểu thức và bộ phát hiện lũ cấu trúc token (`FW-LLM10-STRUCTURAL-FLOOD`), đạt `100%` tỷ lệ chặn trên 10 mũi Red-Team với độ trễ dưới 15ms.
- **Hiển thị văn bản và Markdown không XSS:** Cài đặt bộ cắt đoạn bảo toàn 100% chuỗi gốc (`FirewallHighlightSegment[]`) và bộ phân tích Markdown thuần React JSX trong `ProjectDocsDrawer.tsx` (hỗ trợ bảng, khối mã, danh sách, định dạng nội tuyến và kiểm lọc URL `http/https`), **tuyệt đối không dùng `dangerouslySetInnerHTML`, `innerHTML`, `eval` hay `backdrop-filter`**.
- **Gia cố tầng biên & bằng chứng mật mã:** Cấu hình `Content-Security-Policy` nghiêm ngặt (`script-src 'self'; object-src 'none'`), header bảo mật Nginx, bộ lọc ký tự đặc biệt chống tiêm mã (`sanitizeTransferReference`), và xuất gói kiểm toán OTLP ký số Ed25519 (`auditExport.ts`).

---

## 5. Kiểm Thử Tự Động, Phân Mảnh Bundle & Tư Duy Kiến Trúc (Testing Rigor & Production Craft)

- **Chiến lược kiểm thử 3 tầng tự động:**
  - Frontend Vitest: kiểm thử toàn diện thuật toán đồ thị, tường lửa OWASP, định tuyến Pareto, trình dựng DAG, đạo diễn Living World, chuẩn bảo vệ Wave 9/Wave 11 và toàn vẹn tài liệu `projectDocs.test.ts`.
  - Backend Pytest: `73` bài kiểm thử Control Plane API + Golden Vectors Parity (`backend/tests/`) và `20` bài kiểm thử giao thức Runtime (`services/agent-runtime-python/tests/`).
  - Trình duyệt thực Playwright (Chromium + SwiftShader): xác minh trực quan 1440x900 & 390x844, `0` lỗi console/pageerror, `0px` tràn ngang, chuyển pha/tab sống và kiểm tra ảnh chụp thực tế.
- **Quản trị ngân sách tải trang (`vite.config.ts`):** Phân tách `manualChunks` chuẩn hóa đường dẫn Windows/POSIX, giữ đúng `4` chunk eager tại `T=0`, đẩy `workbench-deep` (+240ms) và `project-docs` (on-demand) ra khỏi `modulePreload`.
- **Tài liệu kiến trúc chuẩn doanh nghiệp:** Duy trì đầy đủ **ADR-001**, **ADR-002**, đặc tả **OpenAPI (`docs/openapi.yaml`)** và bộ 4 hồ sơ song ngữ tích hợp trực tiếp vào giao diện sống.

---

## 6. Bảng Tổng Hợp Ma Trận Kỹ Năng (Competency Matrix Summary)

| Lĩnh Vực Kỹ Năng / Domain | Mức Độ / Level | Tệp Mã Nguồn Chứng Minh / Concrete Files | Bằng Chứng Định Lượng / Proof |
| :--- | :--- | :--- | :--- |
| **Multi-Agent Control Plane & Protocols** | Solution Architect | `services/agent-runtime-python/app/protocols/*`, `protocolEngine.ts`, `docker-compose.yml` | MCP 2.0 + A2A 0.2 + AG-UI SSE + OTel + Redis/Qdrant |
| **Graph Theory & Forensic Math Parity** | Principal / Master | `graphForensicsEngine.ts`, `backend/verdict_api/forensics_engine.py`, `tests/golden_vectors.json` | Kahn+DFS, PageRank (`1e-6`), Tarjan SCC, Benford, Taint |
| **FinOps Multi-Model Optimization** | Solution Architect | `modelRoutingEngine.ts`, `finopsSimulator.ts`, `backend/verdict_api/routing_engine.py` | 6-Model Pareto Frontier + Cascade + Budget Circuit Breaker |
| **60 FPS Canvas2D & Living World UI** | Staff Frontend | `verdictCanvasRenderer.ts`, `livingWorldDirector.ts`, `livingWorldCanvasPainter.ts`, `clientPerfTelemetryGuard.ts` | `60 FPS · <1.4ms \| SW`, 0 PointLights, 0% bg GPU pause |
| **OWASP LLM Security & Zero-XSS Web** | Principal Security | `promptFirewallEngine.ts`, `ProjectDocsDrawer.tsx`, `index.html`, `nginx.conf` | 10/10 OWASP LLM Grade A+, Strict CSP, 0 `innerHTML` |
| **Testing, Bundle & CI/CD Rigor** | Principal Engineer | `vite.config.ts`, `src/**/__tests__/*.test.ts`, `backend/tests/*`, `Dockerfile` | `190+` FE + `93` Python tests, 4 T=0 chunks, 0px overflow |
