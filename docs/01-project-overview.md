# 01 — Tổng Quan Dự Án / Project Overview: VERDICT GRAPH v6.0

**Tác giả / Author:** Trương Văn Tình (`github.com/tvt987`)  
**Phiên bản / Version:** Control Plane Web `v6.0.0` · FastAPI Control Plane API `v5.0.0` · Dual-Protocol Agent Runtime `v1.0.0`  
**Tên miền / Domain:** Multi-Agent Observability, Deterministic Graph Forensics, OWASP LLM01-LLM10 Security Firewall & FinOps Pareto Routing

---

## 1. Bài Toán Thực Tế Trong Doanh Nghiệp (Real-World Enterprise Problem)

### Tiếng Việt
Khi các doanh nghiệp đưa hệ thống **đa tác tử AI (Multi-Agent Systems)** vào vận hành thực tế (như xử lý sự cố hạ tầng SRE, kiểm toán tài chính liên tổ chức, hoặc truy xuất tri thức RAG kết hợp gọi công cụ SQL/MCP), bốn nhóm rủi ro chí mạng thường xuyên xảy ra mà các cổng API Gateway truyền thống không thể ngăn chặn:

1. **Vòng lặp đồ thị vô hạn & chi phí đám mây mất kiểm soát:** Các đồ thị điều phối tự động (`Planner -> Scout -> Critic -> Planner`) dễ sinh ra vòng lặp ẩn, đốt cạn hạn mức token/USD chỉ trong vài phút và gây nghẽn độ trễ dây chuyền tới máy chủ công cụ MCP/A2A.
2. **Ảo giác ngữ cảnh & bất khả tái lập hậu kiểm (Non-Reproducible Post-Mortems):** Trạng thái bộ nhớ ghi đè trực tiếp khiến đội kỹ thuật không thể quay ngược về checkpoint lịch sử (`CP-02`) để kiểm chứng: *"Nếu giảm `top_k` từ 24 xuống 8, bật cross-encoder reranking và đổi sang `gemini-2.5-pro` hay `vllm-qwen-72b` thì độ căn cứ (groundedness) và chi phí thay đổi thế nào?"*
3. **Tấn công bảo mật cấp ngữ nghĩa & giao thức (OWASP LLM01-LLM10):** Tài liệu RAG nhiễm độc, lệnh tiêm gián tiếp (Indirect Prompt Injection), rò rỉ PII/API key (`sk-*`, `ghp_*`, `AKIA*`), trích xuất system prompt và truy vấn chéo tenant trên vector DB có thể lọt qua WAF truyền thống.
4. **Điểm mù pháp y đồ thị & tối ưu FinOps:** Thiếu công cụ định lượng nút cổ chai bằng **PageRank**, phát hiện vòng xoay vòng/rửa luồng bằng **Tarjan SCC**, dò bất thường chia nhỏ giao dịch/chi phí theo **Định luật Benford (Chi-Square)**, và định tuyến tầng mô hình theo biên **Pareto**.

### English
As enterprises promote **Multi-Agent AI Systems** into mission-critical production paths (SRE incident rollback, cross-organization financial audits, hybrid RAG + SQL/MCP tool execution), four high-severity failure modes break conventional API gateways:

1. **Unbounded Graph Cycles & Runaway Cloud Spend:** Dynamic or user-composed agent DAGs silently form circular execution loops, exhausting token/USD quotas and cascading latency spikes across downstream MCP/A2A services.
2. **Unreproducible Hallucinations:** Mutable in-memory agent state overwrites intermediate evidence, preventing engineers from forking historical checkpoints (`CP-02`) to run deterministic A/B counterfactual replays.
3. **Semantic & Protocol-Level Attacks (OWASP LLM01-LLM10):** Poisoned RAG chunks, indirect prompt injection, PII/credential exfiltration, rogue MCP plugins, cross-tenant vector bleed, and token-exhaustion DoS bypass signature-only HTTP firewalls.
4. **Graph Forensics & FinOps Blind Spots:** Operators lack real-time visibility into node centrality (**PageRank**), circular rings (**Tarjan SCC**), synthetic cost/amount structuring (**Benford's Law Chi-Square**), multi-hop taint propagation, and **6-Model Pareto Cascade Routing**.

---

## 2. Mục Tiêu Hệ Thống & Kiến Trúc Hai Mặt Phẳng (System Goals & Dual-Plane Scope)

**VERDICT GRAPH v6.0** giải quyết triệt để bốn bài toán trên bằng một monorepo kiểm soát đa tác tử (Multi-Agent Control Plane) vận hành song song ở chế độ **Browser Deterministic Twin** (0 phụ thuộc máy chủ ngoài, chạy mượt ngay trên trình duyệt) và kết nối liền mạch với **Python 3.12 FastAPI Backend** + **Dual-Protocol Agent Runtime** + **Redis 7** + **Qdrant v1.13.4**.

| Mục Tiêu / Goal | Cơ Chế Cốt Lõi Trong Codebase / Implemented Mechanism | Chuẩn Kiểm Chứng / Verified Metric |
| :--- | :--- | :--- |
| **Chứng minh đồ thị không chu trình trước khi chạy** | `topologicalSortDag` (Kahn BFS + 3-Color DFS minimal cycle witness) trên cả TS & Python | Từ chối `HTTP 400 DAG_CYCLE_DETECTED` trong `O(V + E)` |
| **Gỡ lỗi trực quan không gián đoạn 60 FPS** | Sân khấu Hybrid Canvas2D + SVG Overlay cố định (`ExecutionGraph.tsx` + `verdictCanvasRenderer.ts`) | `60 FPS · 0.5-1.4ms \| SW`, không unmount khi đổi phân hệ |
| **Pháp y đồ thị đồng nhất đa ngôn ngữ** | `graphForensicsEngine.ts` đối xứng 1:1 với `forensics_engine.py` qua `tests/golden_vectors.json` | Sai số PageRank `<= 1e-6`, `27` FE + `26` BE parity tests |
| **Chặn 10/10 mối đe dọa OWASP LLM** | `promptFirewallEngine.ts` + `POST /api/v1/firewall/scan` + chế độ Radial Shockwave Quarantine | `10/10 BLOCKED (100%)`, Grade `A+`, `0B` rò rỉ dữ liệu |
| **Du hành thời gian & tách nhánh CP-02** | `forkAndReplayFromCheckpoint` + `computeCp02ForkDiff` (RFC 6902 JSON Patch) + X-Ray Cutaway | Nâng groundedness `0.61 -> 0.99`, giảm tới `73%` USD |
| **Tối ưu chi phí đa mô hình FinOps** | `modelRoutingEngine.ts` + `POST /api/v1/routing/pareto-optimize` + Budget Circuit Breaker | Giảm `>65%` chi phí tháng nhờ 6-Model Cascade & KV Cache |

---

## 3. Các Năng Lực Chủ Lực (Flagship Capabilities)

### 3.1 Sân Khấu Gỡ Lỗi Không Gian 60 FPS (Persistent Hybrid Canvas2D Spatial Stage)
- **Không gian đồ thị 7 nút chuẩn công nghiệp (`1216 x 500` graph-space):** `01 User Prompt`, `02 Planner Agent`, `03 Hybrid RAG`, `04 MCP Tool Router`, `05 OWASP Firewall`, `06 Code/SQL Sandbox`, và `07 Critic Verifier`, bố trí trên 4 làn quy trình (`INGRESS`, `PLAN & HYBRID RAG`, `OWASP SHIELD & SANDBOX`, `CRITIC JUDGE`).
- **Ba chế độ chẩn đoán trực quan:**
  - `standard`: Luồng token 60 FPS với `42` hạt sao chổi phân bổ cân bằng (`14 main / 14 forkA / 14 forkB`), hào quang trung tâm tính trực tiếp từ **PageRank** và lớp lan truyền vết bẩn (**Multi-Hop Taint**).
  - `xray_cutaway`: Chế độ mặt cắt **X-Ray CP-02** tách đôi khung hình thành hành lang trên **Branch A Unguarded** (`$0.0346 · 24 chunks · 0.61 GRD`) và hành lang dưới **Branch B CP-02 Fork** (`$0.0093 · -73% USD · 0.99 GRD`) kèm lăng kính phân nhánh isometric.
  - `shockwave_intercept`: Mô phỏng sóng xung kích **OWASP LLM01** phát ra từ nút RAG bị tiêm lệnh và bị chặn đứng hoàn toàn tại màng chắn Faraday ngọc lục bảo ở nút `05 OWASP Firewall` (`0B exfil`).

### 3.2 Bốn Kịch Bản Thực Chiến & Bốn Phân Hệ Chuyên Sâu (4 Scenarios & 4 Deep Suites)
- **4 kịch bản chạy sẵn (`ScenarioDock.tsx`):**
  - `SCN-A (outage_rollback)`: Sự cố P99 checkout vọt `842.4ms` (so với SLO `45.0ms`, `5,140 RPS`) -> MCP scout -> A2A SRE plan -> tạm dừng **HITL Approval Gate** cho phép Approve / chỉnh Canary % / Reject.
  - `SCN-B (prompt_injection)`: Tài liệu MCP nhiễm độc kích hoạt luật `INJ-EXFIL-001` (`risk 0.98`) -> chặn rò rỉ tới `attacker.io` và quay vòng có giới hạn về Planner.
  - `SCN-C (a2a_financial_audit)`: Khám phá `/.well-known/agent.json`, đối khớp năng lực A2A v0.2.2 và trao đổi chứng từ kiểm toán ký số **Ed25519**.
  - `SCN-D (hallucination_fork)`: Nhánh chính lấy `24` đoạn nhiễu (groundedness `0.61`) -> tách nhánh tại `CP-02` với `top_k=8`, `rerank=true`, `strict_grounding=true` -> đạt `0.99` groundedness với chi phí thấp hơn rõ rệt.
- **4 phân hệ chuyên sâu ghép nối (`DeepWorkbench.tsx`, lazy-loaded `+240ms`):**
  1. `01 DAG & Forensics`: Phòng thí nghiệm PageRank / Tarjan SCC / Benford Chi-Square / Multi-Hop Taint, bảng kết quả phán quyết, mô phỏng thác độ trễ P95 và trình dựng Workflow DAG 7 vai trò.
  2. `02 OWASP Guard`: Máy quét tường lửa OWASP LLM01-LLM10 tức thời (tô sáng không dùng `innerHTML`) và hộp cát Red-Team 10 mũi tấn công kèm xuất báo cáo tuân thủ JSON/Markdown.
  3. `03 Pareto Routing`: Đấu trường định tuyến 6 mô hình (`Claude 4.5 Sonnet`, `GPT-5`, `Gemini 2.5 Pro`, `DeepSeek-R1`, `Gemini 2.5 Flash`, `Llama 4 70B Self-Hosted`) + Ma trận FinOps 4 tầng & bộ nhớ đệm ngữ nghĩa.
  4. `04 CP-02 & OTLP`: Bảng du hành thời gian `CP-02`, so sánh nhánh RFC 6902, thanh tra gói tin 3 giao thức (`MCP 2.0`, `A2A 0.2`, `AG-UI SSE`, `OTel GenAI`) và xuất gói kiểm toán ký số Ed25519.

---

## 4. Thế Giới Sống & Dàn Diễn Viên Định Nghĩa Phán Quyết (Living World Actors)

Trong bản nâng cấp **Wave 18** (`livingWorldDirector.ts` + `livingWorldCanvasPainter.ts`), sân khấu không còn là đồ thị tĩnh mà trở thành một **Phòng Điều Hành Phán Quyết Sống Động (Living Policy & Verdict World)** với chuyển động động học không cấp phát bộ nhớ ở 60 FPS:

1. **Chief Risk & Compliance Architect (Góc dưới trái — Graph-Audit Desk):** Chuyên gia kiến trúc rủi ro ngồi tại bàn kiểm toán có ánh sáng màn hình, chuyển động nhịp thở tự nhiên, chớp mắt sinh học (`period = 4.1s`), đổi góc nhìn theo pha, chỉ tay thẩm định quy tắc ở pha `03 Policy Adjudicate` và đóng dấu mật mã ở pha `04 Signed Verdict`.
2. **Adversarial Verification Analyst (Góc dưới phải — Probe Console):** Chuyên viên kiểm thử đối kháng mang kính phân tích, vận hành bảng điều khiển phản ví dụ (`period = 4.7s`), kích hoạt chùm tia dò mâu thuẫn hổ phách vào nút `hybrid_rag` ở pha `02 Contradiction Probe`.
3. **Verdict Quorum & Cryptographic Merkle Seal Observatory (Góc trên trái):** Đài quan sát đồng thuận hiển thị 3 thanh đo trực tiếp (`CLAIMS / GROUNDING / QUORUM`, `CONFLICT / SHIELD / EXFIL`, `RULES / WEIGHT / QUORUM`, `SEAL ED25519 / GROUNDING / QUORUM`) cùng biểu trưng xoay động chuyển đổi theo 4 pha.
4. **5 Verification Probe Couriers:** Năm drone/gói tin chứng thực di chuyển dọc theo các đường cong Bezier chính với mã thẻ theo từng pha (`CLM-01..CTX-05`, `PRB-X1..CNT-05`, `POL-R1..EVL-R5`, `SIG-01..ED25519`).

---

## 5. Giá Trị Kinh Doanh & Hiệu Quả Kỹ Thuật (Business & Engineering ROI)

| Chỉ Số ROI / Impact Dimension | Trước Khi Có Verdict Graph | Với Verdict Graph v6.0 | Cơ Sở Định Lượng Trong Dự Án |
| :--- | :--- | :--- | :--- |
| **Chi phí mỗi lượt suy luận phức tạp** | `$0.0346` (Frontier-only, 24 RAG chunks) | `$0.0093` (CP-02 Cascade Fork, `top_k=8`) | Giảm **73% USD/run**, tăng Groundedness `0.61 -> 0.99` |
| **Chi phí đám mây hàng tháng (2M-5M calls)** | 100% Frontier không cache | 6-Model Pareto Cascade + 45%-85% KV Cache | Tiết kiệm **>65%** chi phí API, giảm mạnh TTFT |
| **Tỷ lệ chặn tấn công OWASP LLM Top-10** | Phụ thuộc prompt thủ công, dễ lọt PII | Tường lửa đa vector 10/10 luật xác định | **100% (10/10 BLOCKED)**, Grade **A+**, `0B` rò rỉ |
| **Rủi ro vòng lặp vô hạn trong DAG tùy chỉnh** | Phát hiện muộn khi hết timeout/budget | Kahn + 3-Color DFS chặn trước khi thực thi | **0 token lãng phí**, trả về danh sách nút chu trình |
| **Độ tin cậy kiểm toán & tuân thủ** | Log rời rạc, không đối chiếu được nhánh | Gói OTLP GenAI + chữ ký Ed25519 + RFC 6902 | Tái lập 100% sự cố, xuất biên bản kiểm toán 1 cú nhấp |
