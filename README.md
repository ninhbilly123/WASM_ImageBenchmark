# D5 — Image and PDF processing in WebAssembly on the user's device

Seminar CSC13114 CQ2023/3. Nhóm chọn nén ảnh làm phạm vi khảo sát.

## Thành viên

| MSSV | Họ và tên |
| --- | --- |
| 23120244 | Nguyễn Nhật Duy |
| 23120285 | Huỳnh Đăng Khoa |
| 23120314 | Phạm An Ninh |

## Câu hỏi nghiên cứu

> For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?

## Chạy từ bản clone mới

### Tải repo và mở demo

Cần Git, Node.js (khuyến nghị bản LTS 22+ hoặc 24+) và một trình duyệt hỗ trợ WebAssembly. Chạy các lệnh sau trong thư mục bạn muốn lưu dự án:

```sh
git clone https://github.com/ninhbilly123/WASM_ImageBenchmark.git
cd WASM_ImageBenchmark
npm ci
npm start
```

Mở `http://127.0.0.1:3000/` trong trình duyệt (tự chuyển sang `/demo/`). Máy chủ Node.js sẽ pre-warm sẵn `@jsquash/jpeg@1.6.0` trước khi nhận kết nối; trên giao diện bạn có thể chọn vị trí nén (**Máy chủ** hoặc **Trình duyệt**), chọn/kéo thả ảnh JPEG và bấm **Chạy phép đo** để xem dung lượng tải lên (`MB`), độ trễ đầu-cuối (`ms`) và chi tiết xử lý.

Để kiểm tra nhanh hợp đồng API (`/api/health`, `/api/benchmark`), bộ đếm byte tải lên và độ khớp SHA-256 giữa hai luồng trên 1 ảnh và lô 10 ảnh:

```sh
npm run test:integration
```

### Chạy lại phép đo

Bộ ảnh cố định gồm **10 ảnh JPEG độ phân giải cao** (`49.612.481` byte ≈ `49,61 MB`) được lưu trực tiếp trong `dataset/` (`01.jpg` → `10.jpg`) kèm nguồn gốc, giấy phép (Creative Commons / Public Domain từ Wikimedia Commons), kích thước pixel, số byte và checksum `sha256` tại [`dataset/manifest.json`](dataset/manifest.json).

Từ bản clone mới, cài dependency và trình duyệt Chromium cho Playwright rồi chạy lệnh đo duy nhất:

```sh
git clone https://github.com/ninhbilly123/WASM_ImageBenchmark.git
cd WASM_ImageBenchmark
npm ci
npx playwright install chromium
npm run measure
```

Lệnh `npm run measure` (`scripts/measure.js`) sẽ tự động:
1. Kiểm tra tính toàn vẹn (`bytes` và `sha256`) của 10 ảnh theo `dataset/manifest.json`.
2. Khởi chạy máy chủ Node.js local và chờ `/api/health` xác nhận đã pre-warm codec Wasm.
3. Mở Chromium headless qua Playwright, chờ trang `demo/` sẵn sàng (`#main[data-benchmark-state="ready"]`), nạp đủ 10 ảnh và áp dụng giới hạn mạng bằng CDP `Network.emulateNetworkConditions` (mặc định `controlled-20mbps`: 20 Mbps = `2.500.000` B/s up/down, RTT `40` ms).
4. Chạy **5 cặp lượt đo xen kẽ** (cặp lẻ `server → browser`, cặp chẵn `browser → server`), đối chiếu `sha256` đầu ra giữa hai luồng trên từng cặp, in bảng tổng hợp ra terminal và lưu log thô vào tệp mới `results/runs/run-<YYYYMMDD-HHmmss>.json` (không ghi đè `results/reported-benchmark.json`).

Một số tùy chọn hữu ích:

```sh
# Chạy thử nhanh 1 cặp trên cấu hình mạng mặc định (20 Mbps, RTT 40 ms)
npm run measure -- --pairs 1

# Chạy cả hai cấu hình mạng: 20 Mbps (40 ms RTT) và 100 Mbps (5 ms RTT)
npm run measure -- --profiles controlled-20mbps,fast-100mbps

# Mở cửa sổ trình duyệt để quay video minh họa
npm run measure -- --headed --pairs 1

# Lưu đồng thời vào bộ log chính thức results/reported-benchmark.json (chỉ dùng khi chốt kết quả)
npm run measure -- --save-reported
```

Bộ log chính thức dùng cho báo cáo nằm tại [`results/reported-benchmark.json`](results/reported-benchmark.json) (trùng từng byte với log thô [`results/runs/run-20261225-032453.json`](results/runs/run-20261225-032453.json)); log chạy lại độc lập từ bản clone mới nằm tại [`results/runs/run-20261225-063217.json`](results/runs/run-20261225-063217.json). Xem thêm mô tả danh sách log tại [`results/README.md`](results/README.md).

## Hồ sơ seminar

| Tệp | Nội dung |
| --- | --- |
| [REPORT.md](REPORT.md) | Báo cáo tối đa 3 trang (URL GitHub ở dòng đầu, số liệu đối chiếu log nguồn). |
| [results/](results/) | Lệnh đã chạy, log chính thức và đầu ra thô từng lượt. |
| `slides.pdf` | Tệp slide xuất từ bản trình bày hoàn chỉnh ở thư mục gốc (dàn ý trong `TALK.md`). |
| [TALK.md](TALK.md) | Link video tối đa 8 phút và dàn ý trình bày. |
| [AI-LOG.md](AI-LOG.md) | Nhật ký sử dụng AI, phần đã sửa/loại bỏ và bằng chứng kiểm tra. |
| [SELF_ASSESSMENT_REPORT.md](SELF_ASSESSMENT_REPORT.md) | Điểm tự chấm và minh chứng theo 6 tiêu chí rubric. |

## Nộp bài

- **29/11/2026, 22:00** — Một thành viên nộp ZIP của repo, gồm cả `.git`, bằng tài khoản sinh viên `@student.hcmus.edu.vn`. Tên tệp là `23120244-23120285-23120314_<tổng_điểm_tự_chấm>.zip`.
- **29/11/2026, 22:00** — Nếu tham gia bình chọn, đăng trong nhóm AWAD FIT HCMUS. Bài đăng mở đầu bằng `#AWADSeminar23_3` và có tiêu đề, câu hỏi, một số đo chính và link video.
- **30/11/2026** — Xem phân cặp red team trên Classroom.
- **01/12/2026, 22:00** — Đóng bình chọn.
- **02/12/2026, 22:00** — Mở issue `[red-team] 23120244 23120285 23120314` trên repo đội được giao. Ghi lệnh đã chạy, đối chiếu số đo và nêu ít nhất một phát hiện có bằng chứng. Thiếu issue đúng hạn bị trừ 10 điểm seminar.

### Kiểm tra trước khi nộp ZIP

- [x] Clone repo GitHub công khai vào thư mục mới, chỉ làm theo README và kiểm tra kết quả chạy lại (đã đối chiếu độc lập tại [`results/runs/run-20261225-063217.json`](results/runs/run-20261225-063217.json) và nêu rõ khác biệt CPU/OS trong [`REPORT.md`](REPORT.md)).
- [x] `REPORT.md` có URL GitHub ở dòng đầu, dài tối đa 3 trang và mọi số đo trong báo cáo lẫn [`slides.pdf`](slides.pdf) đều xuất hiện trong log [`results/reported-benchmark.json`](results/reported-benchmark.json) và [`results/runs/run-20261225-063217.json`](results/runs/run-20261225-063217.json).
- [x] Hoàn thành phần kiểm tra trong [TALK.md](TALK.md), gồm quyền xem video công khai (`07:58`) và tệp [`slides.pdf`](slides.pdf) ở thư mục gốc.
- [ ] Mở ZIP `23120244-23120285-23120314_94.zip` để kiểm tra có `.git` và đủ hồ sơ (không đóng gói `node_modules/` và `tmp/`). Tổng điểm trong tên ZIP khớp `94 / 100` trong [SELF_ASSESSMENT_REPORT.md](SELF_ASSESSMENT_REPORT.md).
