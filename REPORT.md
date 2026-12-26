[ninhbilly123/WASM_ImageBenchmark](https://github.com/ninhbilly123/WASM_ImageBenchmark)

# D5 — Báo cáo seminar

## Câu hỏi nghiên cứu

> For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?

## Thiết lập và hai luồng so sánh

- **Môi trường đo chính thức (`reported-benchmark.json`):** Linux `7.3.9-300.fc45.x86_64 (x64)`, CPU `12th Gen Intel(R) Core(TM) i7-12650H` (16 luồng), RAM `16,44 GB`; Node.js `v22.23.4` (LTS "Jod", phát hành `2026-10-21`), Playwright `1.66.1`, Chromium `161.0.8219.4` (headless), `@jsquash/jpeg@1.6.0`. Trước khi đo: `load average: 0.92, 1.03, 1.01`, RAM khả dụng `7.3 GiB`. Trình duyệt và máy chủ chạy trên cùng một máy.
- **Dữ liệu, tải thử nghiệm và điều kiện mạng:** Lô cố định **10 ảnh JPEG độ phân giải cao** (`01.jpg` → `10.jpg`, tổng `49.612.481` byte ≈ `49,61 MB`, độ phân giải `3728×2306` đến `7357×3437`) lấy từ Wikimedia Commons với giấy phép `CC BY 3.0`, `CC BY-SA 3.0`, `CC BY-SA 4.0` hoặc `Public domain` (nguồn, tác giả, `bytes` và `sha256` tại [`dataset/manifest.json`](dataset/manifest.json)). Giới hạn mạng bằng code qua CDP `Network.emulateNetworkConditions` sau khi pre-warm Wasm:
  - `controlled-20mbps` (chính): upload/download `2.500.000` B/s (`20 Mbps`), RTT `40 ms`.
  - `fast-100mbps` (mở rộng): upload/download `12.500.000` B/s (`100 Mbps`), RTT `5 ms`.
- **Baseline (luồng `server`):** Trình duyệt đóng gói 10 JPEG gốc vào một `FormData` và gửi `POST /api/benchmark` lên máy chủ Node.js; máy chủ đếm byte body, tách tệp theo thứ tự, nén bằng `compressBatchSequential` trên cùng pipeline Wasm đã pre-warm, ghi ảnh đầu ra xuống `tmp/uploads/<runId>/` và trả `HTTP 200 OK` JSON.
- **Thay đổi (luồng `browser`):** Trình duyệt gọi `compressBatchSequential` để nén lô ảnh bằng cùng pipeline Wasm đã pre-warm trước khi tải lên, đóng gói 10 ảnh đã nén vào một `FormData` và gửi `POST /api/benchmark`; máy chủ đếm byte body, tách tệp, ghi ảnh đầu ra xuống `tmp/uploads/<runId>/` và trả `HTTP 200 OK` JSON.
- **Yếu tố giữ cố định:** `@jsquash/jpeg@1.6.0` (ghim trong `package.json`, dùng chung `shared/codec.js` và hai tệp `mozjpeg_dec.wasm` + `mozjpeg_enc.wasm`, tổng `417.994` byte); cùng đường `decode → encode` (không dùng `createImageBitmap`/`<canvas>`); `quality: 75`; nén tuần tự (`concurrency = 1`, thứ tự `01.jpg` → `10.jpg`); pre-warm đối xứng bằng `initCodec()` trước khi bấm giờ (chi phí phụ tách riêng: `serverCodecInitMs = 13,6 ms`, `browserCodecInitMs = 21,3 ms`); đóng gói 1 HTTP `POST /api/benchmark` `multipart/form-data`; cùng mốc xác nhận server đã lưu đủ 10 tệp kèm `sha256`.

## Phép đo và kết quả

- **Lệnh đo chính thức:** `npm run measure -- --profiles controlled-20mbps,fast-100mbps --save-reported` (tổng `20` lượt đo: **5 cặp xen kẽ** `server → browser` ở cặp 1, 3, 5 và `browser → server` ở cặp 2, 4 cho mỗi cấu hình mạng). Dữ liệu chính thức lưu tại [`results/reported-benchmark.json`](results/reported-benchmark.json) (trùng từng byte với log thô nguồn [`results/runs/run-20261225-032453.json`](results/runs/run-20261225-032453.json)).
- **Quy ước đo & tính toán:** `uploadPayloadBytes` đếm trực tiếp trên stream HTTP request body tại `server/index.js` (`1 MB = 1.000.000 byte`). Độ trễ đầu-cuối đo ở trình duyệt bằng `performance.now()` từ lúc bấm gửi đến khi nhận và parse xong JSON xác nhận (`ok: true`). Báo cáo **trung vị (*median*)**, khoảng **`[min, max]`** (`range = max − min`) và **chênh lệch = `Thay đổi (browser) − Baseline (server)`** (số âm = luồng trình duyệt giảm so với baseline).
- **Kiểm chứng trước & trong benchmark:** `npm run test:integration` xác nhận khớp `sha256` ảnh đơn và lô 10 ảnh; kiểm tra tệp biết trước `dataset/01.jpg` (`4.605.645` B) cho thấy server đếm đúng `4.606.009` B (`364` B framing); streaming `250.000.001` B bị từ chối đúng với `HTTP 413`. Trong toàn bộ phép đo chính thức, **`5/5` cặp ở cả hai cấu hình khớp tuyệt đối `sha256` đầu ra (`7.242.131` B)**.

| Cấu hình mạng | Chỉ số | Đơn vị | Baseline (`server`), trung vị `[min, max]` | Thay đổi (`browser`), trung vị `[min, max]` | Chênh lệch (`browser − server`) | Log đối chiếu |
| --- | --- | --- | --- | --- | --- | --- |
| `controlled-20mbps` (20 Mbps, 40 ms RTT) | Dung lượng tải lên | MB | `49.61` `[49.61, 49.61]` (`range 0`; `49.614.111` B) | `7.24` `[7.24, 7.24]` (`range 0`; `7.243.763` B) | **`-42.37` MB (`-85.41%`)** *(byte: `-85.4%`)* | `reported-benchmark.json` |
| `controlled-20mbps` (20 Mbps, 40 ms RTT) | Độ trễ đầu-cuối | ms | `33864.5` `[33479.2, 34045.8]` (`range 566.6`) | `15838.1` `[15547.9, 16286.5]` (`range 738.6`) | **`-18026.4` ms (`-53.23%`)** | `reported-benchmark.json` |
| `fast-100mbps` (100 Mbps, 5 ms RTT) | Dung lượng tải lên | MB | `49.61` `[49.61, 49.61]` (`range 0`; `49.614.106` B) | `7.24` `[7.24, 7.24]` (`range 0`; `7.243.758` B) | **`-42.37` MB (`-85.41%`)** *(byte: `-85.4%`)* | `reported-benchmark.json` |
| `fast-100mbps` (100 Mbps, 5 ms RTT) | Độ trễ đầu-cuối | ms | `17820.1` `[16982.1, 18489.2]` (`range 1507.1`) | `13130` `[12479.9, 14061.2]` (`range 1581.3`) | **`-4690.1` ms (`-26.32%`)** | `reported-benchmark.json` |

*Phân rã thời gian xử lý trung vị:* nén Wasm trên `server` mất `13512.15 ms` (`[13031.64, 13639.93]`) ở 20 Mbps và `13551.98 ms` (`[12602.57, 14218.77]`) ở 100 Mbps; trên `browser` mất `12814.3 ms` (`[12501.7, 13242.8]`) ở 20 Mbps và `12463.5 ms` (`[11813.2, 13401.5]`) ở 100 Mbps; ghi đĩa server chỉ `4.23–6.39 ms`.

![So sánh dung lượng tải lên và độ trễ đầu-cuối](results/benchmark-summary.svg)

- **Kiểm chứng chạy lại độc lập ([`results/runs/run-20261225-063217.json`](results/runs/run-20261225-063217.json)):** Duy clone repo công khai vào thư mục mới, chỉ làm theo `README.md` và chạy `npm run measure -- --profiles controlled-20mbps` trên Windows `10.0.26300 (x64)`, CPU `12th Gen Intel(R) Core(TM) i5-12500H` (16 luồng), RAM `16,83 GB`, Node.js `v24.11.1`, Chromium `161.0.8219.4`.
  - **Dung lượng tải lên khớp tuyệt đối:** server `49.61 MB` (`49.614.111` B) vs browser `7.24 MB` (`7.243.763` B), chênh **`-42.37 MB` (`-85.41%`)**, khớp **`sha256` 5/5 cặp**.
  - **Độ trễ đầu-cuối cùng xu hướng nhưng thời gian nén cao hơn do khác OS/CPU/tải nền:** server `84190.3 ms` `[66727.4, 91779.6]` (`range 25052.2`) vs browser `68846.2 ms` `[68533, 70560]` (`range 2027`), chênh **`-15344.1 ms` (`-18.23%`)** (nén server `63024.22 ms`, nén browser `65273.1 ms`, pre-warm server `78.14 ms`, browser `80.4 ms`). Phần tiết kiệm từ truyền mạng ở 20 Mbps vẫn giữ quanh `~15–18 s`.

## Nhận định, khuyến nghị và giới hạn

- **Kết quả chính và chi phí đánh đổi:** Chuyển cùng pipeline `@jsquash/jpeg` sang trình duyệt giảm cố định **`42.37 MB` (`-85.41%`)** dung lượng tải lên bất kể tốc độ mạng, đồng thời cắt **`18.03 s` (`-53.23%`)** ở `20 Mbps` và thu hẹp còn **`4.69 s` (`-26.32%`)** ở `100 Mbps`. Đổi lại, phía người dùng phải tải thêm **`417.994` byte** tệp `.wasm`, gánh toàn bộ chi phí CPU/RAM/pin khi nén (trên luồng chính chưa tách Web Worker nên có thể gây khựng giao diện) và tăng độ phức tạp phục vụ `.wasm`/kiểm thử tương thích.
- **Khi nào nên dùng:** Upload lô ảnh JPEG độ phân giải cao trên mạng di động/băng thông hạn chế, hoặc khi chi phí băng thông đi vào và tải CPU máy chủ là nút thắt. Riêng phần truyền tải (`49,61 → 7,24 MB`), `20 Mbps` tiết kiệm `~16,95 s` nhưng `100 Mbps` chỉ còn `~3,39 s`.
- **Khi nào nên tránh:** (1) Mạng nội bộ / cáp quang tốc độ cao (`>= 100 Mbps`) với CPU thiết bị người dùng yếu hơn server đáng kể; (2) Thiết bị di động yếu/ít RAM/pin thấp; (3) Hệ thống cần lưu ảnh gốc/EXIF nguyên bản hoặc có server native tốc độ cao (`sharp`/`libvips`) xử lý bất đồng bộ.
- **Giới hạn của phép đo:**
  - **Mô phỏng mạng qua CDP trên loopback:** `Network.emulateNetworkConditions` chỉ giới hạn băng thông và RTT cơ bản trên `127.0.0.1`, chưa tái lập mất gói (packet loss), jitter hay tắc nghẽn TCP thực tế.
  - **Chênh lệch runtime cùng máy & chung máy vật lý:** Browser và Node.js chia sẻ cùng CPU/ổ đĩa; trên máy Linux chính thức, Chromium `161` nén Wasm nhanh hơn Node.js `v22.23.4` khoảng `0,7–1,1 s`. Ngoài thực tế server chuyên dụng thường mạnh hơn máy khách nên lợi ích độ trễ sẽ hẹp hơn.
  - **Phạm vi và biến thiên phần cứng:** Chỉ đo 1 codec (`@jsquash/jpeg@1.6.0`, `quality: 75`), `concurrency = 1`, nén trên luồng chính (chưa tách Web Worker), chưa so sánh với thư viện native (`sharp`/`libvips`) và chưa đo RAM đỉnh/`INP`. Chênh lệch `5` byte giữa hai profile (`49.614.111` vs `49.614.106` B) chỉ do độ dài chuỗi `runId`; trong mỗi cặp framing giống hệt nhau. Lần chạy lại trên Windows (`run-20261225-063217.json`) ghi nhận biên độ nén lớn (`server`: `45,8–69,7 s`) do biến thiên tải nền/giảm xung nhiệt, cho thấy độ trễ tuyệt đối nhạy cảm với môi trường máy khách.

## Nguồn

- **jSquash (`@jsquash/jpeg`):** https://github.com/jamsinclair/jSquash và https://www.npmjs.com/package/@jsquash/jpeg — codec MozJPEG biên dịch sang WebAssembly cho `decode`/`encode` JPEG (bản `1.6.0`). *(Truy cập `2026-12-24`.)*
- **MDN — `WebAssembly.compile()`, `performance.now()`, `FormData`:** https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WebAssembly/compile, https://developer.mozilla.org/en-US/docs/Web/API/Performance/now, https://developer.mozilla.org/en-US/docs/Web/API/FormData. *(Truy cập `2026-12-24`.)*
- **Node.js `v22.23.4` (LTS "Jod") & `v24.11.1`:** https://nodejs.org/en/blog/release/v22.23.4 (phát hành `2026-10-21`, log chính thức) và https://nodejs.org/en/about/previous-releases (dòng `v24` *Krypton* LTS, log chạy lại độc lập `v24.11.1`). *(Truy cập `2026-12-25`.)*
- **Playwright `1.66.1` — `CDPSession`:** https://playwright.dev/docs/api/class-cdpsession — tạo phiên CDP trên Chromium qua `page.context().newCDPSession(page)`. *(Truy cập `2026-12-25`.)*
- **Chrome DevTools Protocol — `Network.emulateNetworkConditions`:** https://chromedevtools.github.io/devtools-protocol/tot/Network/#method-emulateNetworkConditions — đặc tả tham số `offline`, `latency`, `downloadThroughput`, `uploadThroughput` (byte/giây). *(Truy cập `2026-12-25`.)*
- **Bộ ảnh Wikimedia Commons:** Nguồn, tác giả và giấy phép từng ảnh tại [`dataset/manifest.json`](dataset/manifest.json). *(Tải về `2026-12-25`.)*
