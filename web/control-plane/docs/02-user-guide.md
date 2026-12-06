# 02 — Hướng Dẫn Sử Dụng / Interactive User Guide

**Ứng dụng / Application:** VERDICT GRAPH v6.0 Hybrid Canvas2D Multi-Agent Debugger  
**Chế độ chạy mặc định / Default Mode:** `Twin` (Browser Deterministic Twin — sẵn sàng ngay khi mở trang, không cần API key hay backend cục bộ)

---

## 1. Thanh Điều Hướng Chính (Top Masthead Controls)

Thanh tiêu đề cố định trên cùng (`TopBar.tsx`) cung cấp toàn bộ thao tác chuyển phân hệ và tiện ích studio mà không làm mất trạng thái sân khấu Canvas phía dưới:

| Nút / Control | Chức Năng (Tiếng Việt) | Function (English) |
| :--- | :--- | :--- |
| `01 DAG & Forensics` | Mở phân hệ Pháp y đồ thị, Phán quyết, Thác P95 và Trình dựng DAG | Switch to Graph Forensics, Verdict Output, P95 Waterfall & DAG Builder |
| `02 OWASP Guard` | Mở Tường lửa Prompt OWASP LLM01-LLM10 và Hộp cát Red-Team | Switch to OWASP LLM01-LLM10 Prompt Firewall Lab & Red-Team Sandbox |
| `03 Pareto Routing` | Mở Đấu trường Định tuyến 6 Model Pareto và Ma trận FinOps | Switch to 6-Model Pareto Routing Arena & Branch A/B FinOps Matrix |
| `04 CP-02 & OTLP` | Mở Du hành thời gian CP-02, So sánh nhánh RFC 6902 và Wire 3 giao thức | Switch to CP-02 Time-Travel Fork, RFC 6902 Diff & OTLP Wire Inspector |
| `Docs & Tech` / `Tài Liệu` | Mở trình đọc Hồ sơ Kỹ thuật 4 tài liệu (tự động tạm dừng Canvas nền để tiết kiệm GPU) | Open the 4-tab Engineering Dossier Drawer (pauses background Canvas) |
| `Dark Mode` / `Light Mode` | Đổi qua lại giữa chủ đề **Editorial Alabaster** (`#FAF9F5`) và **Obsidian Nocturne** (`#090D16`) | Toggle Editorial Alabaster Daylight vs Obsidian Nocturne Dark theme |
| `EN` / `VI` | Chuyển đổi song ngữ Anh / Việt toàn hệ thống (bao gồm nhãn Canvas & đài quan sát) | Toggle full English / Vietnamese localization across UI and Canvas |
| `OTLP JSON` | Tải xuống ngay gói kiểm toán JSON có chữ ký số Ed25519 của lượt chạy hiện tại | Export Ed25519-signed OTLP GenAI audit bundle for the active run |
| `?` | Mở bảng tra cứu phím tắt nhanh ở góc dưới phải | Toggle Control Plane keyboard shortcuts legend |
| `Ctrl+K` / `K` | Mở Command Palette để nhảy nhanh kịch bản, phân hệ hoặc hành động | Open Command Palette for instant scenario, suite, and action search |

---

## 2. Thanh Điều Khiển Kịch Bản (Scenario Dock — Cột Trái)

Cột trái (`ScenarioDock.tsx`) điều khiển luồng thực thi logic của Control Plane:

1. **Bộ đếm trực tiếp (Live Telemetry Ticker):** Theo dõi theo thời gian thực `$ Cost` (USD), tổng `Tokens` và chỉ số căn cứ `GRD` (Groundedness `0.00-1.00`), cùng tiến độ `CHECKPOINTS`.
2. **Nút điều khiển thực thi:**
   - `Play / Pause` (`Space`): Chạy từng bước tự động hoặc tạm dừng.
   - `Step` (`N`): Thực thi đúng 1 nút tiếp theo trong đồ thị.
   - `Instant`: Chạy thẳng tới điểm dừng HITL hoặc hoàn tất kịch bản.
   - `Reset` (`R`): Đặt lại kịch bản hiện tại và khôi phục góc nhìn đồ thị.
3. **Chọn 1 trong 4 kịch bản thực chiến:**
   - **SCN-A (`outage_rollback`):** Mô phỏng sự cố checkout P99 `842ms` -> hệ thống tự dừng tại nút `05 HITL Approval Gate` và hiện thanh **HITL Banner** để bạn chọn `Approve`, điều chỉnh thanh trượt `Canary %`, hoặc `Reject`.
   - **SCN-B (`prompt_injection`):** Tự động kích hoạt chế độ **Shockwave Quarantine** khi tài liệu MCP nhiễm độc bị chặn lại và đẩy vòng lặp về Planner.
   - **SCN-C (`a2a_financial_audit`):** Chạy luồng khám phá `/.well-known/agent.json` và chuyển sang pha `04 Signed Verdict`.
   - **SCN-D (`hallucination_fork`):** Tự động mở chế độ **X-Ray Fork Cutaway** so sánh nhánh chính ảo giác (`0.61`) với nhánh tách `CP-02` (`0.99`).
4. **Chọn Runtime Backend:**
   - `Twin`: Chạy mô phỏng xác định 100% tại trình duyệt (mặc định, 0 lỗi mạng).
   - `FastAPI`: Đồng bộ phiên chạy tới máy chủ Python 3.12 FastAPI cục bộ (`:8000`) khi bạn chạy Docker/Uvicorn.
   - `BYOK`: Nhập tên model/API key cá nhân (ví dụ `gemini-2.5-flash`) để tổng hợp phán quyết thực từ nhà cung cấp LLM.

---

## 3. Điều Khiển Sân Khấu Hybrid Canvas2D 60 FPS (Spatial Stage Walkthrough)

Sân khấu trung tâm (`ExecutionGraph.tsx`) luôn được giữ sống ở tốc độ `60 FPS` ngay cả khi bạn chuyển qua lại các tab phân hệ phía dưới.

### 3.1 Di Chuyển, Kéo Thả & Thu Phóng Chuẩn Công Thái Học (Rule 12 Ergonomics)
- **Cuộn trang tự nhiên:** Lăn chuột bình thường trên sân khấu sẽ **cuộn trang web** mà không bị kẹt scroll-trap.
- **Thu phóng đồ thị (70% - 145%):** Giữ `Ctrl`, `Meta` hoặc `Alt` rồi lăn chuột, hoặc bấm nút `-` / `+` trên thanh công cụ sân khấu.
- **Kéo nền (Pan):** Nhấn giữ chuột vào vùng trống của đồ thị và kéo để dịch chuyển góc nhìn.
- **Kéo từng nút (Node Dragging):** Nhấn giữ vào bất kỳ thẻ nút nào trong 7 nút (`01 User Prompt` .. `07 Critic Verifier`) để bố trí lại; toàn bộ đường cong Bezier, cổng kết nối, bóng đổ tiếp đất và hào quang PageRank sẽ cập nhật lại tức thì theo tọa độ mới.
- **Khôi phục bố cục:** Bấm nút biểu tượng đặt lại (`Reset Layout`) hoặc phím `R`.

### 3.2 Tiêm Lỗi Trực Tiếp, Lá Chắn OWASP & Chế Độ Chẩn Đoán
1. **X-Ray Fork Cutaway (`Mặt Cắt X-Ray CP-02`):** Chia đôi sân khấu theo phương ngang thành vùng đỏ/hổ phách **Branch A Unguarded** và vùng ngọc lục bảo **Branch B CP-02 Fork**, hiển thị lăng kính phân nhánh `CP-02 FORK` và hai luồng hạt song song.
2. **Inject Prompt Shockwave (`Tiêm Xung Kích Prompt`):** Bắn một gói tấn công `PROMPT_INJECTION` trên cạnh `e-rag-firewall`, kích hoạt 6 vòng sóng xung kích đồng tâm và màng chắn bát giác màu ngọc lục bảo tại nút `05 OWASP Firewall` chứng minh `0B` dữ liệu bị rò rỉ.
3. **Nạp đạn lỗi & nhấp dây (`Armed Fault Injection`):** Chọn loại lỗi (`Prompt Injection`, `429 Timeout`, hoặc `Hallucination`) trên thanh công cụ, sau đó **nhấp trực tiếp vào bất kỳ đường nối Bezier nào** để quan sát hệ thống phòng thủ hoặc định tuyến lại.
4. **Bật/tắt chế độ nghiêm ngặt (`OWASP Shield: STRICT / BYPASS`):** Chuyển sang `BYPASS` để kiểm chứng trực quan việc vết bẩn taint lan truyền sang nút `07 Critic Verifier` và làm tụt chỉ số `GRD` ở góc dưới phải; bật lại `STRICT` để khôi phục cách ly tuyệt đối.
5. **Điểm dừng gỡ lỗi (Node Breakpoint):** Nhấp vào nút breakpoint trên thẻ nút để đóng băng luồng (`PAUSED AT BREAKPOINT`), chỉnh `modelTier` ngay trên thanh `StageTelemetryBanners`, sau đó bấm `Step Over` hoặc `Resume`.

---

## 4. Thanh Đạo Diễn Thế Giới Sống (Living Choreography Bar)

Ngay phía trên khung Canvas là thanh `LivingChoreographyBar.tsx` điều khiển 4 pha diễn hoạt đồng bộ giữa hai chuyên gia AI, Đài Quan Sát Quorum và 5 Verification Couriers:

| Pha / Phase | Nhãn VI / EN | Diễn Biến Trên Sân Khấu |
| :--- | :--- | :--- |
| **01** | `Nạp Khẳng Định` / `Claim Ingest` | Chùm sóng indigo phát từ `01 User Prompt`, 5 courier (`CLM-01..CTX-05`) phân phối 14 khẳng định vào nhánh Planner & Hybrid RAG. |
| **02** | `Dò Mâu Thuẫn` / `Contradiction Probe` | Analyst kích hoạt chùm tia hổ phách vào `03 Hybrid RAG`, vòng cách ly 8 đoạn xoay quanh RAG & Firewall, bắt giữ 1 mâu thuẫn (`0 BYTES` exfil). |
| **03** | `Thẩm Định Luật` / `Policy Adjudicate` | Architect chỉ tay rà soát 6/6 quy tắc trên các cạnh về Critic Verifier, đồng hồ 6 đoạn màu teal quét trọng số độ tin cậy (`0.97 CONF`). |
| **04** | `Phán Quyết Ký Số` / `Signed Verdict` | Cả hai chuyên gia nhấn dấu xác nhận, con dấu Merkle 12 răng màu ngọc lục bảo lan tỏa 3 vòng sóng đồng tâm trên cả `7/7` nút (`ED25519`, `0.99 PASS`). |

- **Chế độ `Auto-Cycle`:** Tự động luân chuyển 4 pha mỗi `6.5` giây. Khi bạn nhấp thủ công vào bất kỳ pha nào (`01`-`04`), `Auto-Cycle` tự động khóa tắt để bạn quan sát kỹ; bấm lại nút `Auto-Cycle` để tiếp tục chu kỳ.
- **Chế độ giảm chuyển động (`prefers-reduced-motion`):** Nếu hệ điều hành bật Reduced Motion, thanh điều khiển tự chuyển sang nhãn `Calm / Tĩnh` và đóng băng chuyển động phụ trợ.

---

## 5. Quy Trình Thực Hành 4 Phân Hệ Chuyên Sâu (Deep Workbench Workflows)

### Phân hệ 01 — Pháp Y Đồ Thị & Trình Dựng DAG (`01 DAG & Forensics`)
- **Chế độ `PageRank · Tarjan · Benford`:** Chọn các kịch bản đồ thị mẫu hoặc bấm nút kích hoạt Shockwave / X-Ray ngay từ phòng thí nghiệm để xem xếp hạng **PageRank**, phát hiện vòng tròn **Tarjan SCC**, điểm Chi-Square **Benford** (`> 20.09` cảnh báo structuring) và bảng lan truyền **Multi-Hop Taint**.
- **Chế độ `P95 Waterfall & DAG Builder`:** Xem lại thác độ trễ P95 từng bước và tự thiết kế pipeline đa tác tử từ 7 vai trò (`planner`, `rag_retriever`, `sql_sandbox`, `policy_guardrail`, `critic_verifier`, `hitl_gate`, `final_synthesizer`), kéo đổi thứ tự nút, chỉnh `maxTokens`/`temperature`/`retryBudget` và chạy kiểm tra ràng buộc bảo mật (`SEC-NO-GUARD`, `SQL-UNPROTECTED`).

### Phân hệ 02 — Tường Lửa OWASP & Red-Team (`02 OWASP Guard`)
- Nhập bất kỳ prompt kiểm thử nào hoặc chọn preset trong **Prompt Firewall Lab** để xem điểm rủi ro `0..100`, quyết định `ALLOW / SANITIZE_WARN / BLOCK`, đoạn mã độc được tô sáng an toàn và phiên bản đã che `[BLOCKED:LLM0x]`.
- Chạy trọn bộ **10 mũi tấn công OWASP LLM Top-10** trong **Red-Team Sandbox**, xác nhận tỷ lệ chặn `100% (Grade A+)` và tải báo cáo tuân thủ định dạng `.json` hoặc `.md`.

### Phân hệ 03 — Đấu Trường Định Tuyến Pareto 6 Mô Hình (`03 Pareto Routing`)
- Kéo thanh trượt **Lưu lượng tháng (Monthly Volume)**, **Ngưỡng chất lượng (Quality Floor %)**, **Ngân sách độ trễ P95 (ms)** và **Tỷ lệ trùng bộ đệm Prompt Cache (%)**.
- Quan sát biểu đồ biên **Pareto** tự động xác định tổ hợp phân tầng tối ưu (`Fast Tier + Frontier Verifier + Human Escalation`) và mở phần **Branch A/B FinOps Matrix** phía dưới để so sánh 3 chiến lược `quality_first`, `balanced_hybrid`, `cost_optimized`.

### Phân hệ 04 — Du Hành Thời Gian CP-02 & Gói Tin OTLP (`04 CP-02 & OTLP`)
- Trong **Time-Travel Panel**, chọn checkpoint lịch sử `CP-02`, bật các tham số sửa lỗi (`top_k=8`, `rerank=true`, `strict_grounding=true`), chọn mô hình thay thế (`gemini-2.5-pro`, `vllm-qwen-72b`, `gpt-4o`, `claude-3.7-sonnet`) và nhấn **Fork & Replay** để xem bảng khác biệt JSON **RFC 6902** giữa `main` và `fork-1`.
- Trong **Wire Inspector**, chuyển qua 4 thẻ `MCP`, `A2A`, `AG-UI`, `OTel` để kiểm tra từng khung tin JSON-RPC 2.0, AgentCard, sự kiện SSE và span OpenTelemetry GenAI.

---

## 6. Bảng Phím Tắt Nhanh (Keyboard Shortcuts)

| Phím / Key | Tác Dụng (Tiếng Việt) | Action (English) |
| :--- | :--- | :--- |
| `1`, `2`, `3`, `4` | Chuyển nhanh giữa 4 phân hệ chuyên sâu | Switch directly between suites 01-04 |
| `Space` | Phát hoặc tạm dừng kịch bản đang chạy | Play / Pause scenario execution |
| `N` | Bước đơn 1 nút tiếp theo | Step single DAG node |
| `R` | Đặt lại kịch bản & khôi phục camera sân khấu | Reset run & graph viewport camera |
| `L` | Đổi ngôn ngữ giao diện `EN <-> VI` | Toggle English / Vietnamese locale |
| `Ctrl+K` / `Cmd+K` | Mở Command Palette | Open Command Palette |
| `?` | Bật/tắt bảng chú giải phím tắt | Toggle shortcuts legend |
| `Escape` | Đóng hộp thoại Tài liệu, Command Palette, License hoặc Phím tắt | Close Docs Drawer, Command Palette, License, or Shortcuts modal |
