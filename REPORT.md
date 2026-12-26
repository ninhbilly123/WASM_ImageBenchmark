[ninhbilly123/WASM_ImageBenchmark](https://github.com/ninhbilly123/WASM_ImageBenchmark)

# D5 — Báo cáo seminar

## Câu hỏi nghiên cứu

> For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?

## Thiết lập và hai luồng so sánh

- **Môi trường đo chính thức (`results/reported-benchmark.json`):** Linux `7.3.9-300.fc45.x86_64` (`x64`), Intel Core `i7-12650H` (16 luồng), RAM `16,44 GB`, Node.js `v22.23.4`, Chromium `161.0.8219.4` (headless, Playwright `1.66.1`). Trình duyệt và máy chủ chạy trên cùng một máy.
- **Dữ liệu & mạng:** Lô cố định **10 JPEG** độ phân giải cao từ Wikimedia Commons (`CC BY 3.0`, `CC BY-SA 3.0/4.0`, `Public domain`), tổng **`49.612.481` B (`49,61 MB`)** — nguồn, kích thước và `sha256` tại `dataset/manifest.json`. Giới hạn mạng bằng CDP `Network.emulateNetworkConditions`: `controlled-20mbps` (chính: `2.500.000` B/s = `20 Mbps` up/down, RTT `40 ms`) và `fast-100mbps` (mở rộng: `12.500.000` B/s = `100 Mbps`, RTT `5 ms`).
- **Baseline (`server`):** Gửi 10 JPEG gốc trong 1 `POST /api/benchmark` (`multipart/form-data`); máy chủ đếm byte body, nén tuần tự bằng `compressBatchSequential` trên Wasm đã pre-warm, ghi xuống `tmp/uploads/<runId>/` và trả `200 OK` JSON.
- **Thay đổi (`browser`):** Trình duyệt nén trước lô ảnh bằng cùng `compressBatchSequential` trên Wasm đã pre-warm rồi gửi 1 `POST /api/benchmark`; máy chủ đếm byte body, ghi tệp xuống `tmp/uploads/<runId>/` và trả `200 OK` JSON.
- **Yếu tố giữ cố định:** `@jsquash/jpeg@1.6.0` (ghim ở `package.json`, dùng chung `shared/codec.js` và `mozjpeg_dec.wasm` + `mozjpeg_enc.wasm`, tổng `417.994` B); cùng đường `decode → encode` (không dùng `createImageBitmap`/`<canvas>`); `quality: 75`; tuần tự `concurrency = 1` (`01.jpg → 10.jpg`); pre-warm đối xứng (`initCodec()`); đóng gói 1 `POST multipart/form-data`; cùng mốc xác nhận đã lưu đủ 10 ảnh kèm `sha256`.

## Phép đo và kết quả

- **Lệnh & quy ước:** Chạy `npm run measure -- --profiles controlled-20mbps,fast-100mbps --save-reported` (**5 cặp xen kẽ**: cặp lẻ `server → browser`, cặp chẵn `browser → server`). Payload đếm trực tiếp trên stream HTTP request body tại `server/index.js` (`1 MB = 1.000.000 B`). Độ trễ đầu-cuối đo ở trình duyệt bằng `performance.now()` từ lúc bấm gửi đến khi nhận và parse xong JSON (`ok: true`), bao gồm thời gian nén ở phía tương ứng. Báo cáo **trung vị (*median*)**, khoảng `[min, max]` và chênh lệch `browser − server` (âm = giảm). Đầu ra khớp `sha256` trên **5/5 cặp** ở cả hai cấu hình (`outputTotalBytes = 7.242.131` B, `allMatched: true`).

| Cấu hình mạng | Chỉ số | Đơn vị | Baseline (`server`), median `[min, max]` | Thay đổi (`browser`), median `[min, max]` | Chênh lệch (`browser − server`) | Log đối chiếu |
| --- | --- | --- | --- | --- | --- | --- |
| `controlled-20mbps` | Dung lượng tải lên | MB | `49,61` `[49,61, 49,61]` | `7,24` `[7,24, 7,24]` | **`-42,37`** (`-85,41%`) | `results/reported-benchmark.json` |
| `controlled-20mbps` | Độ trễ đầu-cuối | ms | `33.864,5` `[33.479,2, 34.045,8]` | `15.838,1` `[15.547,9, 16.286,5]` | **`-18.026,4`** (`-53,23%`) | `results/reported-benchmark.json` |
| `fast-100mbps` | Dung lượng tải lên | MB | `49,61` `[49,61, 49,61]` | `7,24` `[7,24, 7,24]` | **`-42,37`** (`-85,41%`) | `results/reported-benchmark.json` |
| `fast-100mbps` | Độ trễ đầu-cuối | ms | `17.820,1` `[16.982,1, 18.489,2]` | `13.130,0` `[12.479,9, 14.061,2]` | **`-4.690,1`** (`-26,32%`) | `results/reported-benchmark.json` |

- **Chi phí phụ quan sát được (tách khỏi độ trễ lượt đo):** Hai tệp `.wasm` nặng **`417.994` B** (`~0,42 MB`); thời gian pre-warm lần đầu là `13,6 ms` (server) và `21,3 ms` (browser). Thời gian nén tuần tự gần tương đương giữa hai môi trường: `controlled-20mbps` là `12.814,3 ms` `[12.501,7, 13.242,8]` (browser) vs `13.512,15 ms` `[13.031,64, 13.639,93]` (server); `fast-100mbps` là `12.463,5 ms` `[11.813,2, 13.401,5]` vs `13.551,98 ms` `[12.602,57, 14.218,77]`. Ghi đĩa server rất nhỏ (`4,23–6,39 ms` ở `20 Mbps`, `4,30–5,79 ms` ở `100 Mbps`).
- **Chạy lại độc lập từ bản clone mới (`results/runs/run-20261225-063217.json`):** Máy Windows `10.0.26300` (`x64`), Intel Core `i5-12500H` (16 luồng), RAM `16,83 GB`, Node.js `v24.11.1`, Chromium `161.0.8219.4`, lệnh `npm run measure -- --profiles controlled-20mbps`:
  - **Payload khớp tuyệt đối:** server `49,61 MB` (`49.614.111 B`) vs browser `7,24 MB` (`7.243.763 B`), giảm **`-42,37 MB` (`-85,41%`)**, khớp `sha256` **5/5 cặp**.
  - **Độ trễ giảm cùng chiều nhưng khác độ lớn tuyệt đối:** server `84.190,3 ms` `[66.727,4, 91.779,6]` vs browser `68.846,2 ms` `[68.533,0, 70.560,0]`, chênh **`-15.344,1 ms` (`-18,23%`)**. Chi phí nén tăng mạnh do khác CPU/OS/tải nền (browser `65.273,1 ms`, server `63.024,22 ms` `[45.765,76, 69.713,88]`; pre-warm `78,14` / `80,4 ms`), trong khi thời gian truyền tiết kiệm được ở `20 Mbps` vẫn quanh `~15–18 s`.

## Nhận định, khuyến nghị và giới hạn

- **Kết quả & chi phí đánh đổi:** Nén Wasm ở trình duyệt giảm cố định **`85,41%` dung lượng tải lên** (`49,61 → 7,24 MB`); băng thông càng hẹp thì lợi ích độ trễ càng lớn (`-53,23%` ở `20 Mbps` vs `-26,32%` ở `100 Mbps`). Chi phí đánh đổi gồm: tải thêm `417.994` B `.wasm`, tiêu thụ CPU/pin và bộ nhớ tuyến tính Wasm (mỗi ảnh phân giải cao khi giải mã sang RGBA chiếm hàng chục MB), khóa luồng chính giao diện nếu chưa tách Web Worker, và tăng độ phức tạp phục vụ tệp `.wasm`. Về **độ phủ trình duyệt**, `WebAssembly` cốt lõi là *Baseline Widely available* từ 10/2017 trên các trình duyệt hiện đại, nhưng nếu mở rộng sang đa luồng Wasm (`SharedArrayBuffer`) cần *secure context* và *cross-origin isolation*.
- **Khi nào nên dùng:** Upload lô ảnh JPEG lớn trên mạng yếu/di động, hoặc cần giảm băng thông đầu vào và tải CPU nén cho máy chủ.
- **Khi nào nên tránh:** Mạng rất nhanh (`>= 100 Mbps`) kèm thiết bị người dùng CPU yếu hơn server đáng kể (thời gian nén chậm xóa sạch lợi ích mạng); thiết bị ít RAM; ứng dụng cần giữ nguyên ảnh gốc/EXIF hoặc đã có pipeline server native (`sharp`/`libvips`) xử lý bất đồng bộ.
- **Giới hạn của phép đo:** (1) Browser và Node.js chạy trên cùng một máy nên chia sẻ CPU/đĩa; thực tế server chuyên dụng thường mạnh hơn máy khách. (2) Nén chạy trên luồng chính trình duyệt, chưa tách Web Worker (nếu tách sẽ tránh đơ UI nhưng thêm chi phí `postMessage`). (3) Không so với codec native phía server (`sharp`/`libvips`) để giữ đúng 1 biến độc lập là vị trí chạy cùng bản Wasm. (4) CDP `Network.emulateNetworkConditions` chỉ giả lập băng thông/RTT, chưa có jitter hay packet loss. (5) Độ trễ tuyệt đối nhạy với tải nền/giảm xung nhiệt máy khách (lần chạy Windows `run-20261225-063217.json` có biên độ nén `45,8–69,7 s`; lần thử đầu bị dừng ở cặp 4/5 chỉ mất `~24–25 s`).

## Nguồn

- **jSquash (`@jsquash/jpeg`):** https://github.com/jamsinclair/jSquash và https://www.npmjs.com/package/@jsquash/jpeg — codec MozJPEG WebAssembly (`1.6.0` ghim ở `package.json`). *(Truy cập `2026-12-24`.)*
- **Node.js Releases:** https://nodejs.org/en/about/previous-releases — Node.js `v22` (*Jod* LTS, phát hành `2024-04-24`, đo chính thức `v22.23.4`) và `v24` (*Krypton* LTS, phát hành `2025-05-06`, chạy lại `v24.11.1`). *(Truy cập `2026-12-25`.)*
- **MDN — `WebAssembly` & `WebAssembly.compile()`:** https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WebAssembly và https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WebAssembly/compile — trạng thái *Baseline Widely available* từ tháng 10/2017 và biên dịch `WebAssembly.Module`. *(Truy cập `2026-12-24` & `2026-12-26`.)*
- **MDN — `SharedArrayBuffer`:** https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer — yêu cầu *secure context* và *cross-origin isolation* cho bộ nhớ dùng chung đa luồng. *(Truy cập `2026-12-26`.)*
- **MDN — `performance.now()` & `FormData`:** https://developer.mozilla.org/en-US/docs/Web/API/Performance/now và https://developer.mozilla.org/en-US/docs/Web/API/FormData — đồng hồ đơn điệu (ms) và đóng gói `multipart/form-data`. *(Truy cập `2026-12-24`.)*
- **Playwright (`CDPSession`) & CDP (`Network.emulateNetworkConditions`):** https://playwright.dev/docs/api/class-cdpsession (`1.66.1`) và https://chromedevtools.github.io/devtools-protocol/tot/Network/#method-emulateNetworkConditions. *(Truy cập `2026-12-25`.)*
- **Bộ ảnh mẫu (`dataset/manifest.json`):** 10 ảnh JPEG từ Wikimedia Commons (`CC BY 3.0`, `CC BY-SA 3.0/4.0`, `Public domain`), truy xuất `2026-12-25`.
