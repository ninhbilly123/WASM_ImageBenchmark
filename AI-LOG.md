# Nhật ký seminar D5

Bốn mục đầu được bổ sung từ lịch sử trao đổi ngày 19/11/2026.

## 2026-11-19 — Đánh giá đề tài D5 (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Đọc rubric và đánh giá câu hỏi so sánh nén ảnh trong trình duyệt với nén trên server.
Kept: Phạm vi một lô 10 ảnh khoảng 50 MB và ba chỉ số trong câu hỏi gốc của nhóm.
Changed: Codex đề xuất cách hỏi trung lập về độ trễ và đưa bộ nhớ thành chỉ số phụ sau khi đối chiếu rubric và tài liệu đo bộ nhớ của Chrome. README.md và REPORT.md vẫn ghi câu hỏi gốc.
Rejected: Giả định độ trễ chắc chắn giảm. Rubric công nhận cả kết quả không cải thiện.

## 2026-11-19 — Lập kế hoạch ngày đầu (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Xem repo mới và đề xuất các bước đến hạn nộp seminar.
Kept: Đề xuất thử một ảnh ở cả hai luồng trước, rồi mới mở rộng phép đo và thử chạy từ bản clone mới.
Changed: Đặt việc dựng khung trước các mốc triển khai và đo sau khi git status và git remote xác nhận repo chưa có commit và chưa cấu hình remote.
Rejected: Không có. Đã kiểm tra môi trường bằng node --version và npm.cmd --version.

## 2026-11-19 — Dựng khung tài liệu repo (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Dựng khung hồ sơ theo rubric và điền thông tin ba thành viên.
Kept: README.md, REPORT.md, TALK.md và results/README.md, gồm câu hỏi gốc, thông tin nhóm và phần chờ điền kết quả.
Changed: Nhóm tạo lại AI-LOG.md và SELF_ASSESSMENT_REPORT.md theo mẫu nhóm cung cấp. Bản khung ban đầu đã được đối chiếu về MSSV, liên kết nội bộ và sáu thang điểm trong rubric.
Rejected: Mẫu tự soạn cho hai tệp trên được thay bằng mẫu nhóm đưa vào repo.

## 2026-11-19 — Đọc lại hai mẫu của nhóm (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Đọc hai tệp AI-LOG và SELF_ASSESSMENT_REPORT mới để dùng đúng format ở các lần cập nhật sau.
Kept: Các trường Tool, Asked for, Kept, Changed, Rejected và cấu trúc bảng tự chấm của mẫu.
Changed: Ghi rõ rằng khi điền bảng tự chấm sẽ áp dụng sáu tiêu chí D5 theo rubric.
Rejected: Các tiêu chí và số điểm IA#1 trong ví dụ, vì đó là mẫu của bài khác. Đã đối chiếu với rubric D5.

## 2026-11-19 — Cập nhật nhật ký sử dụng AI (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Ghi vào AI-LOG.md mỗi lần Codex hỗ trợ một task của dự án.
Kept: Nội dung hướng dẫn và ví dụ có sẵn trong mẫu.
Changed: Thêm các mục theo từng task đã làm, dùng năm trường của mẫu và ghi rõ các mục được bổ sung từ lịch sử trao đổi.
Rejected: Không có. Đã đối chiếu mỗi mục với format và xác nhận nội dung mẫu gốc được giữ nguyên.

## 2026-11-19 — Đối chiếu hồ sơ D5 với rubric PDF (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Đọc kỹ rubric PDF và kiểm tra các phần còn thiếu trong repo.
Kept: Câu hỏi D5, cấu trúc hồ sơ và các mục của mẫu tự chấm nhóm cung cấp.
Changed: Khi viết quy tắc trước đó dựa trên bản TXT bị cắt, Codex bỏ sót yêu cầu mức 9–10 của AI-LOG. Đối chiếu tiêu chí 6 ở trang 7 bản PDF cho thấy phải ghi ít nhất một lỗi thật của AI và cách phát hiện. Đã bổ sung vào AGENTS.md và làm rõ cách lưu log theo tiêu chí 2 ở trang 6.
Rejected: Năm tiêu chí và điểm 82/100 của ví dụ IA#1, vì trang 6 và 8 yêu cầu tự chấm theo sáu tiêu chí seminar và có minh chứng. Khung D5 để trống điểm thực tế.

## 2026-11-19 — Thiết lập quy ước Git và nhánh hồ sơ seminar (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Thêm quy ước đặt tên nhánh, commit và PR, đồng bộ link GitHub rồi đưa khung repo lên qua PR.
Kept: Câu hỏi D5 và nội dung hồ sơ hiện có.
Changed: Thêm quy ước vào AGENTS.md và cập nhật README.md cùng dòng đầu REPORT.md theo repo mới. Git ls-remote cho thấy chưa có nhánh từ xa, nên tạo commit khởi tạo rỗng trên main làm đích cho nhánh docs/repo-setup.
Rejected: Hướng dẫn clone LeeTKOB_AWAD và vào thư mục con, vì nhóm đã chỉ định repo riêng. Đã đối chiếu hai link trong Markdown và kiểm tra tên nhánh bằng git check-ref-format.

## 2026-11-19 — Dựng giao diện demo benchmark D5 (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Dựng trang HTML demo dễ dùng, có trình bày chuyên nghiệp và cập nhật kế hoạch tích hợp.
Kept: Demo HTML/CSS/JS có hai vị trí nén, bộ chọn/kéo thả JPEG và hai ô chỉ số chờ phép đo thực tế.
Changed: Giữ nút chạy ở trạng thái chờ codec và server, rồi cập nhật đầu việc tích hợp trong kế hoạch. Sửa lỗi tải favicon phát hiện trong lần mở preview đầu tiên. Đã kiểm tra chọn JPEG, bỏ qua tệp sai loại, kéo thả, xóa lô và đổi chế độ trong trình duyệt.
Rejected: Phép kiểm tra tràn ngang dựa trên innerWidth báo sai ở 320 px vì thanh cuộn dọc. Đối chiếu lại với clientWidth cho thấy không có phần tử tràn, rồi kiểm tra ở 320, 390 và 1366 px.

## 2026-11-19 — Commit, push và mở PR cho demo (Phạm An Ninh)
Tool: OpenAI Codex.
Asked for: Commit trang demo, checkout main, push nhánh feat/benchmark-demo và mở PR.
Kept: Commit 1bc31c6 chứa giao diện demo, hướng dẫn mở trang và mục nhật ký phát triển giao diện.
Changed: Codex đã mở PR #2 vào main nhưng bỏ sót mục nhật ký riêng cho bước Git. Nhóm nhắc bổ sung, rồi Codex đối chiếu commit và trạng thái PR để ghi lại bước này.
Rejected: Không đưa file kế hoạch trong research vào commit vì file nằm ngoài repo Git. Đã kiểm tra danh sách tệp được stage và git diff --cached --check.

## 2026-11-20 — Rà soát rubric, cập nhật kế hoạch và quy tắc repo (Phạm An Ninh)
Tool: Antigravity (Gemini).
Asked for: Đánh giá hiện trạng project, đối chiếu `docs/ke-hoach-seminar-d5.md` và `AGENTS.md` với `docs/seminar_rubric.md`, sau đó commit và push lên nhánh `docs/fresh-clone-guide`.
Kept: Cấu trúc 7 đầu việc, phân công 3 thành viên và 5 nhóm quy ước trong `AGENTS.md`.
Changed: Bổ sung quy ước pre-warm Wasm đối xứng, tự động hóa trình duyệt và giới hạn mạng bằng code trong `npm run measure`, tách log chạy lại trong `results/` để không ghi đè log chính thức, nêu rõ chi phí đánh đổi và trường hợp nên tránh trong `REPORT.md`, kiểm chứng nguồn chính thức kèm ngày truy cập, và thêm context pointers cùng quy tắc cập nhật Google Sheets vào `AGENTS.md`. Đã commit `5c6c0bc` và push lên `origin/docs/fresh-clone-guide`.
Rejected: Câu hướng dẫn chung chung (no-op) ở mục `Làm việc trong repo` của `AGENTS.md` sau khi đối chiếu `.agents/skills/writing-for-agents/SKILL.md`. Đã kiểm tra lại bằng `git diff --cached --check` và đối chiếu từng tiêu chí của rubric.

## 2026-11-20 — Hoàn thành Việc 1 (đặc tả phép đo) và cập nhật Google Sheets (Phạm An Ninh)
Tool: Antigravity (Gemini) và CLI `gsheets`.
Asked for: Lập kế hoạch và tạo đặc tả kỹ thuật cho Việc 1 (`docs/benchmark-spec.md`), đồng thời thêm cột `Bằng chứng` và cập nhật task `D5-04` trên Google Sheets.
Kept: Năm hợp đồng bàn giao cho Việc 2–4 gồm `@jsquash/jpeg` (`quality: 75`, tuần tự, pre-warm đối xứng), 1 HTTP POST `multipart/form-data` lên `/api/benchmark`, DOM hooks trên `demo/`, Playwright + CDP (`20 Mbps / 40 ms RTT`) và schema log trong `results/`.
Changed: Tạo `docs/benchmark-spec.md`, dẫn link từ `docs/ke-hoach-seminar-d5.md`, thêm cột `Bằng chứng` (cột `L`) và dòng `D5-04` trên Google Sheets (`Trang tính1`). Khi ghi bảng tính, AI ban đầu gọi `gsheets mutate write` sai dấu phân tách cột (`|` thay vì `,`) và thiếu escape dấu phẩy nên lệnh báo lỗi; sau đó chuyển sang `gsheets mutate batch` với mảng JSON 2 chiều và đọc lại dải `B13:L18` để xác nhận. Ngoài ra AI bỏ sót bước tự ghi `AI-LOG.md` sau khi hoàn thành task cho đến khi nhóm nhắc, nên đã siết lại quy tắc bắt buộc tự động ghi `AI-LOG.md` trong `AGENTS.md`.
Rejected: Lệnh `gsheets mutate write` dạng chuỗi inline dễ lỗi khi ô có dấu phẩy; không ghi đè cột `J` (`% Tiến độ`) để giữ nguyên công thức sẵn có trên Google Sheets.

## 2026-11-29 — Hoàn thành Việc 2: Pipeline nén Wasm dùng chung (Nguyễn Nhật Duy)
Tool: Antigravity (Gemini 4 Hydrogen).
Asked for: Tạo `package.json` ghim cố định phiên bản `@jsquash/jpeg` và viết module codec dùng chung cho cả Browser và Node.js (`initCodec`, `compressJpeg`, `compressBatchSequential`) trên nhánh `feat/wasm-codec`.
Kept: Hợp đồng chữ ký hàm trong `docs/benchmark-spec.md`, tham số cố định `quality: 75`, xử lý tuần tự `concurrency = 1`, đường `decode -> encode` và pre-warm đối xứng cả `mozjpeg_dec.wasm` lẫn `mozjpeg_enc.wasm`.
Changed: Khởi tạo `.gitignore`, `package.json` (ghim `@jsquash/jpeg` bản `1.6.0` và `package-lock.json`), tạo `shared/codec.js` tự chọn `node:fs/promises` trên Node.js và `fetch` trên Browser để nạp cùng 2 tệp nhị phân `.wasm` (`wasmBinaryBytes: 417994`). Khi viết script kiểm thử đối chiếu, AI ban đầu gọi `encode()` trực tiếp trước `initCodec()` trên Node.js 24 khiến `@jsquash/jpeg` tự gọi `fetch('file:///...')` và văng lỗi `fetch failed` (`not implemented... yet...`); sau khi sửa gọi `initCodec()` trước và thêm `--user-data-dir` khi chạy Edge headless, kết quả kiểm thử trên ảnh JPEG mẫu 64×64 cho thấy Node.js và trình duyệt Edge đều ra `outputBytes: 560` và khớp `sha256` (`f726e041340e2f29f3d07d4dd45ac9d95819207ca3c395269fbf385e600e519d`).
Rejected: Không dùng `createImageBitmap` hay `<canvas>` ở phía trình duyệt và không để `@jsquash/jpeg` tự `fetch` đường dẫn `file://` trên Node.js.

## 2026-12-05 — Biên soạn tài liệu kiến thức nền tảng seminar D5 (Phạm An Ninh)
Tool: Antigravity (Gemini).
Asked for: Tổng hợp tài liệu kiến thức nền tảng đầy đủ trước khi triển khai benchmark D5 (`docs/khai-niem-nen-tang-d5.md`).
Kept: Cấu trúc 10 phần bám sát `docs/benchmark-spec.md` và `docs/seminar_rubric.md`, gồm cơ chế WebAssembly, JS Heap vs. Wasm Linear Memory, pipeline `@jsquash/jpeg`, `multipart/form-data`, giải phẫu độ trễ và điểm hòa vốn, Playwright + CDP, thống kê median/spread, checklist red-team và danh sách tài liệu chính thức.
Changed: Đối chiếu bản nháp câu hỏi cũ trong `research/timhieu.txt` và `research/timhieu2.txt` (từng coi Browser Heap Memory là chỉ số chính thứ 3) với câu hỏi chốt hiện hành trong `README.md` và `REPORT.md`, rồi chuẩn hóa lại thành 2 chỉ số chính (`MB`, `ms`) còn bộ nhớ và dung lượng/khởi tạo `.wasm` xếp vào nhóm chi phí đánh đổi (`cost`). Đồng thời chuyển tài liệu từ bản nháp ngoài repo vào `docs/khai-niem-nen-tang-d5.md` trên nhánh `docs/background-concepts` tách từ `main` (`b322cf8`) sau khi phát hiện nhánh cũ `docs/benchmark-spec` đã được merge.
Rejected: Gộp trực tiếp lên nhánh cũ `docs/benchmark-spec` và giữ nguyên định nghĩa 3 chỉ số chính từ ghi chú nháp cũ. Đã đối chiếu lại câu hỏi nghiên cứu trong `README.md` và `docs/benchmark-spec.md`.

## 2026-12-20 — Triển khai Việc 4: Máy chủ Node.js và tích hợp hai luồng demo web (Phạm An Ninh)
Tool: Antigravity (Gemini) và Playwright MCP.
Asked for: Review và merge PR #7 (`feat/wasm-codec`), sau đó tạo nhánh `feat/web-server-integration` để xây dựng máy chủ Node.js (`/api/health`, `/api/benchmark`) và nối giao diện `demo/` với hai luồng nén Wasm theo đúng hợp đồng trong `docs/benchmark-spec.md`.
Kept: Hợp đồng 1 HTTP POST `multipart/form-data` lên `/api/benchmark`, đếm chính xác `uploadPayloadBytes` trực tiếp trên request stream (`1 MB = 1.000.000 byte`), pre-warm đối xứng ở cả server và browser, mốc xác nhận lưu đủ tệp xuống `tmp/uploads/<runId>/`, cùng DOM hooks (`data-benchmark-state`, `#metric-payload`, `#metric-latency`, `window.__lastBenchmarkResult`).
Changed: Tạo `server/multipart.js`, `server/index.js` (phục vụ tĩnh giới hạn theo allowlist, dọn `tmp/uploads/` giữa các lượt, `requestTimeout = 0` và `closeIdleConnections()`), nối ES module trên `demo/index.html`, `demo/styles.css` và `demo/demo.js` (chuyển `data-benchmark-state="running"` đồng bộ trước `await` để tránh Playwright đọc nhầm trạng thái `"done"` cũ), thêm script `scripts/verify-integration.js`, cập nhật `package.json` và `README.md`. Đã kiểm thử bằng `npm run test:integration` và chạy thực tế trên Chromium qua Playwright MCP cho cả 1 ảnh lẫn lô 10 ảnh (10/10 ảnh khớp tuyệt đối `savedBytes` và `sha256` giữa Wasm trên trình duyệt và Wasm trên Node.js, 0 lỗi console, không tràn ngang ở 320 / 390 / 1366 px).
Rejected: Bỏ phương án tách `multipart/form-data` bằng `new Response(raw, ...).formData()` có sẵn của Node.js sau khi đo thử trên payload 50 MB (10 × 5 MB) thấy tốn tới `297,74 ms` và sao chép thêm bộ đệm, có thể gây sai lệch nhân tạo ~230 ms bất lợi cho luồng `server`; thay bằng parser không sao chép dựa trên `Buffer.indexOf()` trong `server/multipart.js` chỉ mất `11,29 ms` trên cùng payload 50 MB. Không tính thời gian nhận luồng mạng chậm vào `serverTotalMs` mà chỉ đo từ khi nhận đủ body để khớp với schema mục 2.4 của `docs/benchmark-spec.md`.

## 2026-12-24 — Cập nhật phương pháp và nguồn trong báo cáo seminar (Nguyễn Nhật Duy)
Tool: Antigravity (Gemini Helium) và web search.
Asked for: Đồng bộ `main` mới nhất, kiểm tra các phần việc có thể hoàn thành chắc chắn mà không phụ thuộc Việc 3/5, cập nhật `REPORT.md` và tách commit riêng.
Kept: Dòng URL GitHub ở đầu `REPORT.md`, câu hỏi nghiên cứu gốc, và các ô chờ số liệu đo chính thức (`—`) cùng mục *Nhận định, khuyến nghị và giới hạn* để điền sau khi có log ở Việc 5.
Changed: Đã pull `origin/main` (`42ff902`), tạo nhánh `docs/report-methodology` và chạy `npm run test:integration` trên Node.js `v24.11.1` (kết quả `singleSha256Match: true`, `batch10AllSha256Match: true`, `wasmBinaryBytes: 417994`). Cập nhật `REPORT.md` với mô tả chính xác hai luồng, các yếu tố giữ cố định đối chiếu trực tiếp từ `shared/codec.js`, `server/index.js`, `demo/demo.js`, quy ước tính `MB`/`ms`/độ phân tán/quy ước dấu và danh sách nguồn chính thức (`@jsquash/jpeg`, MDN `WebAssembly.compile()`, `performance.now()`, `FormData`) kèm ngày truy cập `2026-12-24`.
Rejected: Không điền trước thông số máy đo chính thức, bộ ảnh 50 MB, kết quả bảng benchmark, khuyến nghị hoặc trích dẫn Playwright/CDP chưa gắn với bản triển khai thực tế của Việc 3 & 5.

## 2026-12-25 — Hoàn thành Việc 3: Bộ ảnh 10 JPEG và lệnh đo tự động `npm run measure` (Huỳnh Đăng Khoa)
Tool: Antigravity (Gemini Helium).
Asked for: Cập nhật bổ sung các dòng task còn thiếu lên Google Sheets theo tiến độ thực tế trên `main`, sau đó thực hiện Việc 3 (chuẩn bị lô 10 ảnh JPEG ~50 MB có quyền phân phối, `dataset/manifest.json`, lệnh đo tự động `npm run measure` bằng Playwright + CDP và cập nhật `README.md`).
Kept: Hợp đồng đặc tả trong `docs/benchmark-spec.md`: cấu hình mạng chính `controlled-20mbps` (20 Mbps = `2.500.000` B/s up/down, RTT `40` ms) và mở rộng `fast-100mbps` (100 Mbps = `12.500.000` B/s, RTT `5` ms), mặc định 5 cặp xen kẽ (`server → browser` / `browser → server`), pre-warm đối xứng trước khi bật throttling, tách riêng log từng lần chạy vào `results/runs/run-<YYYYMMDD-HHmmss>.json` để không ghi đè `results/reported-benchmark.json`, và giữ nguyên cột `J` (`% Tiến độ`) trên Google Sheets.
Changed: Bổ sung 8 dòng task (`D5-05` đến `D5-12`) vào `Trang tính1` trên Google Sheets (chỉ ghi phạm vi `B18:I25` và `K18:L25`). Tạo nhánh `feat/dataset-and-measure` từ `main` (`55bba69`), ghim `playwright@1.66.1` trong `package.json`, cài Chromium v1260 (`161.0.8219.4`), tải 10 ảnh JPEG độ phân giải cao từ Wikimedia Commons (`CC BY 3.0`, `CC BY-SA 3.0`, `CC BY-SA 4.0`, `Public domain`) vào `dataset/01.jpg` → `10.jpg` (tổng `49.612.481` byte ≈ `49,61 MB`) kèm `dataset/manifest.json` (nguồn, giấy phép, tác giả, `width`, `height`, `bytes`, `sha256`). Viết `scripts/measure.js` (kiểm tra checksum dataset trước khi đo, tự bật/tắt server Node.js, kiểm tra `/api/health`, áp dụng CDP `Network.emulateNetworkConditions`, kiểm chứng khớp `sha256` đầu ra giữa hai luồng trên từng cặp, hỗ trợ `--pairs`, `--profiles`, `--headed`, `--save-reported`), nối script `measure` trong `package.json` và cập nhật `README.md`. Kiểm thử thực tế: `npm run test:integration` PASS; `npm run measure -- --pairs 1` (`controlled-20mbps`, log `results/runs/run-20261225-031631.json`) cho thấy server `49,61 MB` / `33.060,6 ms` (nén `12.629,88 ms`), browser `7,24 MB` / `15.588,7 ms` (nén `12.567,9 ms`), khớp lý thuyết băng thông `2,5 MB/s` (~19,8 s vs ~2,9 s) và khớp SHA-256 10/10 ảnh; `npm run measure -- --pairs 1 --profiles fast-100mbps` (log `results/runs/run-20261225-031735.json`) cho server `17.198,8 ms` vs browser `13.365 ms`, khớp SHA-256 10/10 ảnh.
Rejected: Bỏ các ứng viên tranh vẽ/ảnh có người rõ mặt khi lọc Wikimedia Commons để bộ ảnh thiên về phong cảnh, kiến trúc, thiên nhiên và phương tiện; bỏ gọi lệnh `import` không kèm `--input-type=module` khi chạy `node -e` tải ảnh (đã sửa chạy ESM); chưa chạy đo chính thức 5 cặp và chưa tạo `results/reported-benchmark.json` vì thuộc Việc 5.

## 2026-12-25 — Hoàn thành Việc 5: Kiểm tra giới hạn upload và chạy đo chính thức 5 cặp (Huỳnh Đăng Khoa)
Tool: Antigravity (Gemini Helium).
Asked for: Thực hiện Việc 5 — kiểm tra bộ đếm byte/giới hạn upload bằng tệp có số byte biết trước, chạy phép đo chính thức tối thiểu 5 cặp cho mỗi cấu hình mạng và chốt `results/reported-benchmark.json`.
Kept: Bộ ảnh `dataset/` (`49.612.481` byte), pipeline `shared/codec.js` (`@jsquash/jpeg@1.6.0`, `quality: 75`, `concurrency = 1`, pre-warm đối xứng), 5 cặp xen kẽ `server → browser` / `browser → server`, hai cấu hình mạng CDP (`controlled-20mbps` và `fast-100mbps`), và giữ nguyên log smoke test của Việc 3 tách biệt khỏi log chính thức.
Changed: Tách nhánh `test/official-benchmark` từ `feat/dataset-and-measure` (`a6fa194`) để có sẵn `dataset/` và `scripts/measure.js` (cần merge PR Việc 3 trước khi merge nhánh này vào `main`). Kiểm chứng upload bằng tệp `dataset/01.jpg` biết trước (`4.605.645` byte → server đếm đúng `4.606.009` byte gồm `364` byte framing `multipart/form-data`, `4,61 MB`) và kiểm chứng streaming `250.000.001` byte bị từ chối đúng với `HTTP 413`. Chạy `npm run measure -- --profiles controlled-20mbps,fast-100mbps --save-reported` trên Linux `x64`, `Intel i7-12650H` (16 luồng), `16,44 GB` RAM, Node.js `v22.23.4`, Chromium `161.0.8219.4` (load average trước khi đo `0.92`, RAM khả dụng `7.3 GiB`). Kết quả lưu tại `results/runs/run-20261225-032453.json` và bản chốt `results/reported-benchmark.json` (đã xác nhận khớp từng byte):
- `controlled-20mbps` (5/5 cặp khớp SHA-256): payload server `49,61 MB` (`49.614.111` B) vs browser `7,24 MB` (`7.243.763` B), chênh lệch `-42,37 MB` (`-85,41%` / `-85,40%` theo byte gốc); độ trễ server trung vị `33.864,5 ms` (`[33.479,2, 34.045,8]`, nén `13.512,15 ms`) vs browser `15.838,1 ms` (`[15.547,9, 16.286,5]`, nén `12.814,3 ms`), chênh lệch `-18.026,4 ms` (`-53,23%`).
- `fast-100mbps` (5/5 cặp khớp SHA-256): payload server `49,61 MB` (`49.614.106` B) vs browser `7,24 MB` (`7.243.758` B), chênh lệch `-42,37 MB` (`-85,41%`); độ trễ server trung vị `17.820,1 ms` (`[16.982,1, 18.489,2]`, nén `13.551,98 ms`) vs browser `13.130 ms` (`[12.479,9, 14.061,2]`, nén `12.463,5 ms`), chênh lệch `-4.690,1 ms` (`-26,32%`).
Cập nhật `results/README.md` chỉ rõ log chính thức, lệnh đã chạy và hai log smoke test.
Rejected: Không chạy trực tiếp trên `main` và không ghi đè hai log smoke test trong `results/runs/`. Ghi nhận thêm yếu tố cần nêu trung thực trong `REPORT.md`: thời gian nén Wasm trên Chromium (`~12,5–12,8 s`) nhanh hơn nhẹ so với Node.js (`~13,5 s`) trên cùng máy do khác phiên bản V8/runtime.

## 2026-12-25 — Hoàn thành Việc 6: Chạy lại độc lập từ bản clone mới và hoàn thiện `REPORT.md` (Nguyễn Nhật Duy)
Tool: Antigravity (Gemini Helium) và web search.
Asked for: Clone repo công khai vào thư mục mới, làm đúng theo `README.md` để chạy lại phép đo độc lập đối chiếu với `results/reported-benchmark.json`, và hoàn thiện toàn bộ `REPORT.md`.
Kept: Bộ log chính thức `results/reported-benchmark.json` (không ghi đè), dòng URL GitHub ở dòng đầu `REPORT.md`, câu hỏi nghiên cứu gốc, và toàn bộ số liệu/công thức đối chiếu khớp với log nguồn.
Changed: Clone công khai vào thư mục scratch tách biệt, chạy `npm ci`, `npx playwright install chromium` (`161.0.8219.4`) và `npm run measure -- --profiles controlled-20mbps` trên máy Windows `10.0.26300` (`x64`), CPU `i5-12500H` (16 luồng), RAM `16,83 GB`, Node.js `v24.11.1`. Lưu log chạy lại vào `results/runs/run-20261225-063217.json` và ghi tham chiếu vào `results/README.md`: dung lượng tải lên khớp tuyệt đối `49,61 MB` (`49.614.111 B`) vs `7,24 MB` (`7.243.763 B`, giảm `-42,37 MB` / `-85,41%`, `sha256` khớp 5/5 cặp); độ trễ trung vị `84.190,3 ms` (`[66.727,4, 91.779,6]`) vs `68.846,2 ms` (`[68.533,0, 70.560,0]`, chênh `-15.344,1 ms` / `-18,23%`). Hoàn thiện `REPORT.md` (môi trường đo, bảng cả hai cấu hình mạng từ `reported-benchmark.json`, chi phí phụ `.wasm`/pre-warm/nén, đối chiếu chạy lại độc lập, chi phí đánh đổi, khi nào nên dùng/nên tránh, giới hạn thực tế và nguồn chính thức Playwright `CDPSession`, CDP `Network.emulateNetworkConditions`, Node.js Releases kèm ngày truy cập `2026-12-25`).
Rejected: Lần chạy thử đầu với `--profiles controlled-20mbps,fast-100mbps` bị treo sau cặp 4/5 (khi đó nén mất ~24–25 s) nên đã hủy và chạy lại riêng cấu hình chính `controlled-20mbps`; không dùng số từ lần chạy bị hủy làm kết quả chính thức và đã ghi rõ nguyên nhân biến thiên CPU/nhiệt trên máy Windows vào mục *Giới hạn của phép đo* trong `REPORT.md`.

## 2026-12-26 — Rà soát và hoàn thiện `REPORT.md`, `README.md` và `SELF_ASSESSMENT_REPORT.md` (Phạm An Ninh)
Tool: Antigravity (Gemini) và Chrome headless in PDF kiểm tra số trang.
Asked for: Đối chiếu `REPORT.md`, `README.md` và `SELF_ASSESSMENT_REPORT.md` với `docs/seminar_rubric.md`, `results/reported-benchmark.json` và `results/runs/run-20261225-063217.json`, sau đó hoàn thiện cả ba tệp trên nhánh riêng.
Kept: Toàn bộ số liệu đo chính thức (`reported-benchmark.json`), log chạy lại độc lập (`run-20261225-063217.json`), lệnh tái lập từ bản clone mới trong `README.md`, câu hỏi nghiên cứu gốc và cấu trúc bảng 6 tiêu chí + hai mục phản tư trong `SELF_ASSESSMENT_REPORT.md`.
Changed: Tạo nhánh `docs/finalize-seminar-docs` từ `main` (`090f730`). Khi kiểm tra xuất A4 bằng Chrome headless (`--print-to-pdf`), phát hiện bản `REPORT.md` cũ (`62` dòng, `1.477` từ) bị tràn sang **4 trang A4** (vượt giới hạn tối đa 3 trang của rubric) và mục chi phí đánh đổi chưa nêu *browser coverage*; đã cô đọng văn phong còn `49` dòng / `1.256` từ, kiểm tra lại xác nhận vừa trọn **3 trang A4**, đồng thời đọc trực tiếp tài liệu chính thức MDN (`WebAssembly` — Baseline *Widely available* từ 10/2017 và `SharedArrayBuffer` — yêu cầu *secure context* + *cross-origin isolation*, truy cập `2026-12-26`) để bổ sung vào `REPORT.md`. Cập nhật `README.md` (dẫn liên kết trực tiếp tới `results/reported-benchmark.json`, `results/runs/run-20261225-063217.json` và cập nhật trung thực checklist trước khi nộp). Hoàn thiện `SELF_ASSESSMENT_REPORT.md` theo mức tự chấm thận trọng (`78/85` cho 5 tiêu chí đã có minh chứng đầy đủ + `13/15` dự kiến cho Tiêu chí 4, tổng tạm tính `91/100`), điền đủ *What I did not manage* và *What I would do differently*.
Rejected: Không tick sẵn các ô checklist liên quan tới `slides.pdf`, video `TALK.md` và gói ZIP trong `README.md`, và không bịa mốc thời gian `mm:ss` cho Tiêu chí 4 trong `SELF_ASSESSMENT_REPORT.md` khi nhóm chưa quay video. Đã đối chiếu lại 100% số liệu trong `REPORT.md` với `results/reported-benchmark.json` và kiểm tra `git diff --check`.

## 2026-12-27 — Tạo bộ slide `slides.pdf` và kịch bản thuyết trình 8 phút (Phạm An Ninh)
Tool: Antigravity (Gemini), Google Chrome Headless (`--print-to-pdf`), `pdfinfo`, `pdftoppm`.
Asked for: Lên kế hoạch, dựng script tạo slide 8 trang từ dữ liệu log nguồn, xuất `slides.pdf` ở thư mục gốc và biên soạn kịch bản thuyết trình $\le 8$ phút chia đều cho 3 thành viên.
Kept: Cấu trúc 8 slide tỷ lệ 16:9 (`960 × 540 pt`) đồng bộ bảng màu với `demo/`, phân vai Ninh (Slide 1, 6–8) – Duy (Slide 2–3) – Khoa (Slide 4–5), toàn bộ số liệu và biểu đồ cột chồng SVG đọc trực tiếp từ `results/reported-benchmark.json`, `results/runs/run-20261225-063217.json` và `dataset/manifest.json`.
Changed: Tạo `scripts/build-slides.js`, thêm lệnh `npm run build:slides` vào `package.json`, xuất `slides.pdf` (`8` trang, `661 KB`) và viết `docs/kich-ban-thuyet-trinh-d5.md` kèm hướng dẫn quay cảnh `npm run measure -- --headed --pairs 1` cùng 5 câu Q&A. Khi kiểm định trực quan toàn bộ 8 ảnh PNG xuất bằng `pdftoppm`, phát hiện 4 lỗi hiển thị trên bản đầu: selector `.cost-card strong` áp cả vào thẻ `<strong>` bên trong đoạn văn làm rớt dòng sai ở Slide 6 (đã thu hẹp thành `.cost-card > strong`), thanh mạng `3,0 s` ở Slide 5 bị ẩn nhãn do ngưỡng độ rộng `56 px` (đã hạ xuống `34 px`), dòng lệnh dài bị ngắt dòng ở Slide 4 & 8 và ngày trích dẫn bị tách dòng ở Slide 8 (đã chỉnh cỡ chữ terminal và thêm `white-space: nowrap`), sau đó xuất lại và kiểm tra trực quan xác nhận đạt. Đồng thời đo số từ bản kịch bản nháp đầu (`1.452` từ ≈ `9,7` phút @ 150 từ/phút, có nguy cơ vượt trần 8 phút của rubric) nên đã cô đọng xuống còn `1.066` từ (~`7,1` phút đọc + chuyển cảnh ≈ `7:30–7:40`).
Rejected: Không gõ tay rời rạc số liệu lên slide để tránh lệch log, không giữ bản kịch bản `1.452` từ dễ quá giờ 8 phút, và không lưu thư mục ảnh QA tạm `tmp/slide-qa/` vào repo. Đã kiểm tra lại `pdfinfo slides.pdf`, đối chiếu ảnh 8/8 trang và chạy `git diff --check`.

## 2026-12-29 — Chốt `TALK.md`, `SELF_ASSESSMENT_REPORT.md` và checklist `README.md` (Phạm An Ninh)
Tool: Antigravity (Gemini), `curl` và Playwright MCP (kiểm tra mở link video không đăng nhập).
Asked for: Kiểm tra quyền truy cập công khai của link video Google Drive (`wasm_seminar.mp4`), điền đủ thời lượng và mốc `mm:ss` vào `TALK.md`, chốt điểm tự chấm (`TC4: 14/15`, `TC5: 10/10`, `TC6: 10/10`, tổng `94/100`) trong `SELF_ASSESSMENT_REPORT.md` và cập nhật checklist `README.md`.
Kept: Toàn bộ minh chứng các tiêu chí đã hoàn tất trong `SELF_ASSESSMENT_REPORT.md`, cấu trúc `TALK.md` và hướng dẫn chạy lại trong `README.md`.
Changed: Kiểm tra link Google Drive trong phiên trình duyệt chưa đăng nhập xác nhận trả `HTTP 200`, mở công khai `wasm_seminar.mp4` và đã hoàn tất xử lý phát trực tiếp (hiển thị nút `Phát (k)`). Tạo nhánh `docs/finalize-submission` từ `main` (`5c5ac48`), cập nhật `TALK.md` (link video, thời lượng `07:58`, mốc từng thành viên Ninh `00:00–00:39` & `04:56–07:58`, Duy `00:39–02:36`, Khoa `02:36–04:56` và tick đủ 5 mục kiểm tra), chốt `SELF_ASSESSMENT_REPORT.md` với tổng điểm `94/100` (khớp tên tệp `23120244-23120285-23120314_94.zip`), sửa tên khóa JSON `parity.allMatched` → `sha256Parity.allMatched` ở dòng Tiêu chí 1 sau khi đối chiếu lại `results/reported-benchmark.json`, bỏ ghi chú chưa quay video khỏi *What I did not manage*, và tick các mục hoàn tất trong `README.md`.
Rejected: Không tự bịa thời lượng/mốc `mm:ss` khi Google Drive đang xử lý playback mà hỏi xác nhận số đo thực tế từ thành viên; giữ nguyên ô cuối về mở kiểm tra tệp ZIP trong `README.md` ở trạng thái chưa tick cho đến khi đóng gói và mở kiểm tra thực tế `23120244-23120285-23120314_94.zip`. Đã chạy kiểm tra tự động toàn bộ repo (`npm run test:integration`, checksum `dataset/`, `pdfinfo slides.pdf`, tổng điểm 6 tiêu chí, 0 placeholder, 0 broken link, `git diff --check`).
