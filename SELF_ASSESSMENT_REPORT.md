# Self-assessment — Seminar D5

Submitted by:

- 23120244 — Nguyễn Nhật Duy
- 23120285 — Huỳnh Đăng Khoa
- 23120314 — Phạm An Ninh

Total I claim: **94** / 100

| Criterion | Max | I claim | Evidence |
| --- | ---: | ---: | --- |
| 1. The question and the baseline | 15 | 14 | `REPORT.md` (mục *Câu hỏi nghiên cứu* và *Thiết lập và hai luồng so sánh*), `README.md` (mục *Câu hỏi nghiên cứu*): nêu rõ thay đổi duy nhất (vị trí chạy cùng pipeline `@jsquash/jpeg@1.6.0` từ `shared/codec.js`), hai chỉ số kèm đơn vị (`MB`, `ms`) và danh sách yếu tố giữ cố định (`quality: 75`, `concurrency = 1`, pre-warm đối xứng, 1 `POST multipart/form-data`, mốc xác nhận lưu đủ 10 tệp). Đối chiếu đầu ra khớp `sha256` 5/5 cặp trong `results/reported-benchmark.json` (`sha256Parity.allMatched: true`). Trừ 1 điểm thận trọng vì trên cùng một máy, runtime V8 giữa Chromium 161 và Node.js v22 có độ chênh thời gian nén nhẹ (~0,7–1,1 s). |
| 2. The measurement re-runs | 30 | 28 | `README.md` (mục *Chạy lại phép đo*: `npm ci`, `npx playwright install chromium`, `npm run measure`), `scripts/measure.js`, `dataset/manifest.json` (10 ảnh JPEG, `49.612.481` B kèm `sha256`), bộ log chính thức `results/reported-benchmark.json` (trùng từng byte với `results/runs/run-20261225-032453.json`, 5 cặp xen kẽ cho `controlled-20mbps` và `fast-100mbps`), log chạy lại độc lập từ bản clone mới `results/runs/run-20261225-063217.json` (trên Windows `i5-12500H`, khớp tuyệt đối payload và `sha256` 5/5 cặp), cùng toàn bộ bảng số liệu median + `[min, max]` trong `REPORT.md` (mục *Phép đo và kết quả*) và `slides.pdf` (sinh trực tiếp từ JSON log bởi `scripts/build-slides.js`). Trừ 2 điểm thận trọng vì trên máy Windows khác phần cứng, độ trễ tuyệt đối biến thiên rộng hơn máy Linux chính thức do CPU/giảm xung nhiệt. |
| 3. Findings and recommendation | 20 | 18 | `REPORT.md` (mục *Phép đo và kết quả* và *Nhận định, khuyến nghị và giới hạn*) đối chiếu `results/reported-benchmark.json` và `results/runs/run-20261225-063217.json`: chỉ rõ mức giảm payload (`-42,37 MB` / `-85,41%`) và độ trễ (`-53,23%` ở `20 Mbps`, `-26,32%` ở `100 Mbps`), chi phí đánh đổi (`.wasm` `417.994` B, pre-warm, CPU/pin/RAM RGBA, khóa luồng chính, độ phức tạp triển khai và độ phủ trình duyệt), khi nào nên dùng, khi nào nên tránh, cùng 5 giới hạn thực nghiệm. Trừ 2 điểm thận trọng vì chưa đo trực tiếp đỉnh RAM trình duyệt bằng script tự động và chưa có nhánh so sánh Web Worker. |
| 4. The talk | 15 | 14 | `TALK.md` dẫn link Google Drive công khai (`wasm_seminar.mp4`, đã kiểm tra mở không cần đăng nhập) dài `07:58` (đạt trần `08:00`) và `slides.pdf` (8 trang ở thư mục gốc, chữ số lớn đọc rõ, khớp log nguồn). Cả 3 thành viên cùng trình bày: Phạm An Ninh (`00:00–00:39`, mở đầu bằng câu hỏi nghiên cứu và số nổi bật trên Slide 1), Nguyễn Nhật Duy (`00:39–02:36`, baseline, thay đổi, 6 yếu tố giữ cố định, bộ ảnh `dataset/` và kiểm chứng `sha256` trên Slide 2–3), Huỳnh Đăng Khoa (`02:36–04:56`, minh họa lệnh `npm run measure` / log và bảng + biểu đồ kết quả chính kèm đơn vị & độ phân tán trên Slide 4–5), Phạm An Ninh (`04:56–07:58`, đối chiếu chạy lại độc lập, chi phí đánh đổi, giới hạn và kết thúc bằng khuyến nghị trên Slide 6–8). Trừ 1 điểm thận trọng vì thời lượng `07:58` rất sát trần `08:00`. |
| 5. Sources and facts | 10 | 10 | `REPORT.md` (mục *Nguồn*), `slides.pdf` (Slide 8) và `dataset/manifest.json`: mọi thông tin về phiên bản, ngày phát hành, trạng thái và API đều dẫn tài liệu chính thức kèm ngày truy cập (`2026-12-24`, `2026-12-25`, `2026-12-26`): `@jsquash/jpeg@1.6.0` (GitHub/npm), Node.js Releases (`v22` Jod `2024-04-24`, `v24` Krypton `2025-05-06`), MDN (`WebAssembly` Baseline *Widely available* từ 10/2017, `WebAssembly.compile()`, `SharedArrayBuffer`, `performance.now()`, `FormData`), Playwright `1.66.1` (`CDPSession`), CDP `Network.emulateNetworkConditions`, và nguồn/giấy phép Wikimedia Commons cho từng ảnh; không dùng nguồn thứ cấp và mọi sự kiện kỹ thuật đều đã kiểm chứng đúng. |
| 6. AI-LOG.md | 10 | 10 | `AI-LOG.md` ghi đầy đủ quá trình làm việc của cả 3 thành viên với đủ 5 trường `Tool`, `Asked for`, `Kept`, `Changed`, `Rejected` và phép kiểm tra thực tế, gồm nhiều lỗi thật của AI được nhóm phát hiện và xử lý: bỏ sót yêu cầu mức 9–10 của `AI-LOG.md` do đọc bản TXT bị cắt (`2026-11-19`), phép đo tràn ngang bằng `innerWidth` báo sai ở `320 px` (`2026-11-19`), AI gọi `encode()` trước `initCodec()` trên Node.js 24 gây lỗi `fetch('file:///...')` (`2026-11-29`), loại bỏ `Response.formData()` tốn `297,74 ms` trên 50 MB để thay bằng parser không sao chép `11,29 ms` (`2026-12-20`), phát hiện `REPORT.md` tràn 4 trang A4 (`2026-12-26`), và sửa lỗi CSS/kịch bản vượt giờ khi dựng `slides.pdf` (`2026-12-27`). |

Tự chấm tiêu chí 4 theo video trong `TALK.md`. Tổng điểm khớp tên tệp ZIP nộp bài: `23120244-23120285-23120314_94.zip`.

## What I did not manage

- Chưa tách bước nén WebAssembly ở phía trình duyệt sang **Web Worker** (hiện chạy trên luồng chính để giữ thiết lập đơn giản, đồng bộ với `concurrency = 1` ở server) và chưa tự động hóa việc ghi nhận đỉnh sử dụng RAM (JS Heap + Wasm Linear Memory) trong `scripts/measure.js`.
- Chưa thử nghiệm trên mô hình hai máy vật lý tách biệt (thiết bị di động/máy khách yếu nối tới máy chủ chuyên dụng qua mạng thật có jitter và mất gói) cũng như chưa bổ sung nhánh đối chiếu với thư viện native phía server (`sharp`/`libvips`) nhằm cô lập duy nhất một biến theo câu hỏi nghiên cứu.

## What I would do differently

- Đẩy bước nén Wasm trên trình duyệt vào **Web Worker** kết hợp *Transferable Objects* (`ArrayBuffer`) ngay từ giai đoạn tích hợp để đo cả hiệu năng thực tế lẫn tránh khóa giao diện người dùng khi xử lý lô ảnh 50 MB.
- Thu thập thêm chỉ số tiêu thụ tài nguyên (đỉnh RSS phía Node.js, thời gian CPU và bộ nhớ tab Chromium) ngay trong `scripts/measure.js`, đồng thời chạy thêm trên một máy khách cấu hình thấp để xác định thực nghiệm điểm hòa vốn băng thông.
- Khóa sớm khung độ dài ≤ 3 trang cho `REPORT.md` và bộ khung `slides.pdf` ngay khi chốt log Việc 5 để có thêm thời gian diễn tập và dự phòng biên thời gian rộng hơn cho video (mục tiêu ~7:30 thay vì sát 7:58).
