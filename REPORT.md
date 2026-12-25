[ninhbilly123/WASM_ImageBenchmark](https://github.com/ninhbilly123/WASM_ImageBenchmark)

# D5 — Báo cáo seminar

## Câu hỏi nghiên cứu

> For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?

## Thiết lập và hai luồng so sánh

- **Môi trường đo chính thức (`reported-benchmark.json`):** Linux `7.3.9-300.fc45.x86_64` (`x64`), CPU `12th Gen Intel(R) Core(TM) i7-12650H` (16 luồng), RAM `16,44 GB`, Node.js `v22.23.4`, Chromium `161.0.8219.4` (headless, Playwright `1.66.1`). Cả trình duyệt và máy chủ chạy trên cùng một máy.
- **Dữ liệu và điều kiện mạng:** Lô cố định **10 ảnh JPEG** độ phân giải cao từ Wikimedia Commons (`CC BY 3.0`, `CC BY-SA 3.0`, `CC BY-SA 4.0`, `Public domain`), tổng **`49.612.481` byte (`49,61 MB`)**, chi tiết nguồn, kích thước và `sha256` tại `dataset/manifest.json`. Giới hạn mạng bằng code qua CDP `Network.emulateNetworkConditions` ở hai cấu hình:
  - `controlled-20mbps` (chính): upload/download `2.500.000` B/s (`20 Mbps`), RTT `40 ms`.
  - `fast-100mbps` (mở rộng): upload/download `12.500.000` B/s (`100 Mbps`), RTT `5 ms`.
- **Baseline (luồng `server`):** Trình duyệt đóng gói 10 JPEG gốc vào một `FormData` và gửi `POST /api/benchmark` lên máy chủ Node.js; máy chủ đếm byte body, tách tệp theo thứ tự, nén bằng `compressBatchSequential` trên cùng pipeline Wasm đã pre-warm, ghi ảnh đầu ra xuống `tmp/uploads/<runId>/` và trả `HTTP 200 OK` JSON.
- **Thay đổi (luồng `browser`):** Trình duyệt gọi `compressBatchSequential` để nén lô ảnh bằng cùng pipeline Wasm đã pre-warm trước khi tải lên, đóng gói ảnh đã nén vào một `FormData` và gửi `POST /api/benchmark`; máy chủ đếm byte body, tách tệp, ghi ảnh đầu ra xuống `tmp/uploads/<runId>/` và trả `HTTP 200 OK` JSON.
- **Yếu tố giữ cố định:** `@jsquash/jpeg@1.6.0` (ghim trong `package.json`, dùng chung `shared/codec.js` và hai tệp `mozjpeg_dec.wasm` + `mozjpeg_enc.wasm`, tổng `417.994` byte); cùng đường `decode → encode` (không dùng `createImageBitmap`/`<canvas>`); `quality: 75`; nén tuần tự (`concurrency = 1`, thứ tự `01.jpg` → `10.jpg`); pre-warm đối xứng bằng `initCodec()` trước khi bấm giờ; đóng gói 1 HTTP `POST /api/benchmark` `multipart/form-data`; cùng mốc xác nhận server đã lưu đủ 10 tệp kèm `sha256`.

## Phép đo và kết quả

- **Lệnh đo chính thức:** `npm run measure -- --profiles controlled-20mbps,fast-100mbps --save-reported` (`scripts/measure.js`), chạy **5 cặp xen kẽ** (cặp lẻ `server → browser`, cặp chẵn `browser → server`) cho mỗi cấu hình mạng.
- **Quy ước đo:** Dung lượng tải lên đếm trực tiếp trên stream HTTP request body tại `server/index.js` (`uploadPayloadBytes`, gồm phần biên `multipart/form-data`) và quy đổi `1 MB = 1.000.000 byte`. Độ trễ đầu-cuối đo ở trình duyệt bằng `performance.now()` từ lúc bấm gửi đến khi nhận và parse xong JSON xác nhận (`ok: true`); luồng `browser` tính cả thời gian đọc và nén trước upload, luồng `server` tính cả thời gian nén và ghi tệp trên server. Trình bày **trung vị (*median*)**, khoảng `[min, max]`, và chênh lệch `browser − server` (số âm = giảm).
- **Kiểm chứng đầu ra tương đương:** Đầu ra hai luồng khớp `sha256` trên **5/5 cặp** ở cả hai cấu hình (`outputTotalBytes = 7.242.131` byte, `allMatched: true`).

| Cấu hình mạng | Chỉ số | Đơn vị | Baseline (`server`), median `[min, max]` | Thay đổi (`browser`), median `[min, max]` | Chênh lệch (`browser − server`) | Log đối chiếu |
| --- | --- | --- | --- | --- | --- | --- |
| `controlled-20mbps` | Dung lượng tải lên | MB | `49,61` `[49,61, 49,61]` | `7,24` `[7,24, 7,24]` | **`-42,37`** (`-85,41%`) | `results/reported-benchmark.json` |
| `controlled-20mbps` | Độ trễ đầu-cuối | ms | `33.864,5` `[33.479,2, 34.045,8]` | `15.838,1` `[15.547,9, 16.286,5]` | **`-18.026,4`** (`-53,23%`) | `results/reported-benchmark.json` |
| `fast-100mbps` | Dung lượng tải lên | MB | `49,61` `[49,61, 49,61]` | `7,24` `[7,24, 7,24]` | **`-42,37`** (`-85,41%`) | `results/reported-benchmark.json` |
| `fast-100mbps` | Độ trễ đầu-cuối | ms | `17.820,1` `[16.982,1, 18.489,2]` | `13.130,0` `[12.479,9, 14.061,2]` | **`-4.690,1`** (`-26,32%`) | `results/reported-benchmark.json` |

- **Chi phí phụ quan sát được (tách khỏi độ trễ lượt đo):**
  - Dung lượng hai tệp `.wasm`: **`417.994` byte** (`~0,42 MB`). Thời gian pre-warm lần đầu: server `13,6 ms`, browser `21,3 ms` (máy Linux).
  - Thời gian nén tuần tự (`quality: 75`) gần tương đương giữa hai môi trường: ở `controlled-20mbps`, browser `12.814,3 ms` `[12.501,7, 13.242,8]` vs server `13.512,15 ms` `[13.031,64, 13.639,93]`; ở `fast-100mbps`, browser `12.463,5 ms` `[11.813,2, 13.401,5]` vs server `13.551,98 ms` `[12.602,57, 14.218,77]`.
  - Thời gian ghi tệp tại server rất nhỏ: median `4,23–6,39 ms` (`20 Mbps`) và `4,30–5,79 ms` (`100 Mbps`).
- **Chạy lại độc lập từ bản clone mới (`results/runs/run-20261225-063217.json`):** Thực hiện trên máy khác — Windows `10.0.26300` (`x64`), CPU `12th Gen Intel(R) Core(TM) i5-12500H` (16 luồng), RAM `16,83 GB`, Node.js `v24.11.1`, Chromium `161.0.8219.4`, lệnh `npm run measure -- --profiles controlled-20mbps`:
  - **Dung lượng tải lên khớp tuyệt đối:** server `49,61 MB` (`49.614.111 B`) vs browser `7,24 MB` (`7.243.763 B`), giảm **`-42,37 MB` (`-85,41%`)**, khớp `sha256` **5/5 cặp**.
  - **Độ trễ đầu-cuối giảm cùng chiều nhưng khác độ lớn tuyệt đối:** server `84.190,3 ms` `[66.727,4, 91.779,6]` vs browser `68.846,2 ms` `[68.533,0, 70.560,0]`, chênh **`-15.344,1 ms` (`-18,23%`)**. Chi phí nén tăng mạnh do khác CPU/OS/tải nền (browser `65.273,1 ms`, server `63.024,22 ms` `[45.765,76, 69.713,88]`; pre-warm server `78,14 ms`, browser `80,4 ms`), trong khi thời gian truyền mạng tiết kiệm được vẫn quanh ~15–18 s ở `20 Mbps`.

## Nhận định, khuyến nghị và giới hạn

- **Kết quả chính và chi phí đánh đổi:** Chuyển cùng pipeline `@jsquash/jpeg` sang trình duyệt giảm cố định **`85,41%` dung lượng tải lên** (`49,61 → 7,24 MB`). Khi băng thông càng hẹp, lợi ích độ trễ càng lớn (`-53,23%` ở `20 Mbps` nhưng chỉ còn `-26,32%` ở `100 Mbps`). Đổi lại, phía người dùng phải tải thêm `417.994` byte `.wasm`, tốn CPU/pin để nén (đặc biệt trên máy yếu hoặc khi chạy trên luồng chính sẽ gây đơ giao diện nếu không tách Web Worker), và gánh thêm độ phức tạp khi phục vụ `.wasm` / quản lý bộ nhớ.
- **Khi nào nên dùng:** Upload ảnh JPEG độ phân giải cao trên mạng yếu/không ổn định (di động, vùng sóng yếu) hoặc khi muốn tiết kiệm băng thông đi vào và CPU nén trên máy chủ.
- **Khi nào nên tránh:** Mạng rất nhanh (`>= 100 Mbps` nội bộ/cáp quang) với CPU thiết bị người dùng yếu hơn server đáng kể (thời gian nén chậm hơn có thể xóa sạch lợi ích truyền mạng); thiết bị di động ít RAM; ứng dụng cần giữ nguyên ảnh gốc/metadata EXIF hoặc cần server native tốc độ cao (`sharp`/`libvips`) xử lý bất đồng bộ.
- **Giới hạn của phép đo:**
  - Browser và Node.js chạy trên cùng một máy vật lý nên chia sẻ CPU/ổ đĩa; ngoài thực tế, server chuyên dụng thường mạnh hơn máy khách nên lợi ích độ trễ của luồng `browser` sẽ hẹp hơn.
  - Phép nén đang chạy trên luồng chính của trình duyệt, chưa tách Web Worker; nếu tách Worker sẽ tránh khóa UI nhưng phát sinh chi phí truyền dữ liệu qua `postMessage`.
  - Chưa so sánh với thư viện native phía server (`sharp`/`libvips`) để giữ biến độc lập duy nhất là vị trí chạy cùng một bản Wasm.
  - Giới hạn mạng bằng CDP `Network.emulateNetworkConditions` chỉ mô phỏng băng thông/RTT ở tầng trình duyệt, chưa phản ánh jitter, mất gói (packet loss) hay giới hạn TCP thực tế.
  - Lần chạy lại độc lập trên Windows (`run-20261225-063217.json`) ghi nhận biên độ nén lớn (`server`: `45,8–69,7 s`) do biến thiên tải nền/giảm xung nhiệt, cho thấy độ trễ tuyệt đối nhạy cảm với môi trường máy khách (trong lần chạy đầu bị dừng giữa cặp 4/5, nén mất ~24–25 s).

## Nguồn

- **jSquash (`@jsquash/jpeg`):** https://github.com/jamsinclair/jSquash và https://www.npmjs.com/package/@jsquash/jpeg — codec MozJPEG biên dịch sang WebAssembly cho `decode`/`encode` JPEG (phiên bản `1.6.0` ghim trong `package.json`). *(Truy cập `2026-12-24`.)*
- **Node.js Releases:** https://nodejs.org/en/about/previous-releases — Node.js `v22` (*Jod*, LTS, phát hành lần đầu `2024-04-24`) dùng cho log chính thức (`v22.23.4`); Node.js `v24` (*Krypton*, LTS, phát hành lần đầu `2025-05-06`) dùng cho lần chạy lại độc lập (`v24.11.1`). *(Truy cập `2026-12-25`.)*
- **MDN — `WebAssembly.compile()`:** https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WebAssembly/compile — biên dịch trước mã nhị phân WebAssembly thành `WebAssembly.Module`. *(Truy cập `2026-12-24`.)*
- **MDN — `performance.now()`:** https://developer.mozilla.org/en-US/docs/Web/API/Performance/now — đồng hồ đơn điệu độ phân giải cao (ms). *(Truy cập `2026-12-24`.)*
- **MDN — `FormData`:** https://developer.mozilla.org/en-US/docs/Web/API/FormData — đóng gói `multipart/form-data` khi gửi bằng `fetch()`. *(Truy cập `2026-12-24`.)*
- **Playwright — `CDPSession`:** https://playwright.dev/docs/api/class-cdpsession — giao tiếp trực tiếp với Chrome DevTools Protocol qua `page.context().newCDPSession(page)` và `client.send()` (Playwright `1.66.1`). *(Truy cập `2026-12-25`.)*
- **Chrome DevTools Protocol — `Network.emulateNetworkConditions`:** https://chromedevtools.github.io/devtools-protocol/tot/Network/#method-emulateNetworkConditions — giả lập `offline`, `latency` (ms), `downloadThroughput` và `uploadThroughput` (byte/giây). *(Truy cập `2026-12-25`.)*
- **Bộ ảnh mẫu (`dataset/manifest.json`):** 10 ảnh JPEG từ Wikimedia Commons (`CC BY 3.0`, `CC BY-SA 3.0`, `CC BY-SA 4.0`, `Public domain`), truy xuất ngày `2026-12-25`.
