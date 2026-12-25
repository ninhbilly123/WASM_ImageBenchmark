[ninhbilly123/WASM_ImageBenchmark](https://github.com/ninhbilly123/WASM_ImageBenchmark)

# D5 — Báo cáo seminar

## Câu hỏi nghiên cứu

> For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?

## Thiết lập và hai luồng so sánh

- **Môi trường, phiên bản và cấu hình máy:** Chạy trên Linux `7.3.9-300.fc45.x86_64 (x64)`, CPU `12th Gen Intel(R) Core(TM) i7-12650H` (16 luồng), RAM `16,44 GB`; Node.js `v22.23.4` (LTS "Jod", phát hành `2026-10-21`), Playwright `1.66.1`, Chromium `161.0.8219.4` (headless), `@jsquash/jpeg@1.6.0`. Trước khi chạy phép đo chính thức: `load average: 0.92, 1.03, 1.01`, RAM khả dụng `7.3 GiB`.
- **Dữ liệu, tải thử nghiệm và điều kiện mạng:** Lô cố định **10 ảnh JPEG độ phân giải cao** (`01.jpg` → `10.jpg`, tổng `49.612.481` byte ≈ `49,61 MB`, độ phân giải `3728×2306` đến `7357×3437`) lấy từ Wikimedia Commons với giấy phép `CC BY 3.0`, `CC BY-SA 3.0`, `CC BY-SA 4.0` hoặc `Public domain` (nguồn, tác giả, `bytes` và `sha256` ghi tại [`dataset/manifest.json`](dataset/manifest.json)). Giới hạn mạng áp dụng bằng code qua Chrome DevTools Protocol `Network.emulateNetworkConditions` sau khi pre-warm Wasm:
  - `controlled-20mbps` (cấu hình chính): `2.500.000` B/s (`20 Mbps`) up/down, RTT `40 ms`.
  - `fast-100mbps` (cấu hình mở rộng): `12.500.000` B/s (`100 Mbps`) up/down, RTT `5 ms`.
- **Baseline (luồng `server`)** — Trình duyệt đóng gói 10 JPEG gốc vào một `FormData` và gửi `POST /api/benchmark` lên máy chủ Node.js; máy chủ đếm byte body, tách tệp theo thứ tự, nén bằng `compressBatchSequential` trên cùng pipeline Wasm đã pre-warm, ghi ảnh đầu ra xuống `tmp/uploads/<runId>/` và trả `HTTP 200 OK` JSON.
- **Thay đổi (luồng `browser`)** — Trình duyệt gọi `compressBatchSequential` để nén lô ảnh bằng cùng pipeline Wasm đã pre-warm trước khi tải lên, đóng gói 10 ảnh đã nén vào một `FormData` và gửi `POST /api/benchmark`; máy chủ đếm byte body, tách tệp, ghi ảnh đầu ra xuống `tmp/uploads/<runId>/` và trả `HTTP 200 OK` JSON.
- **Yếu tố giữ cố định:**
  - **Codec và `.wasm`:** Ghim `@jsquash/jpeg@1.6.0`, dùng chung `shared/codec.js` và cùng hai tệp `mozjpeg_dec.wasm` + `mozjpeg_enc.wasm` (tổng `417.994` byte).
  - **Đường xử lý & cấu hình:** Cả hai môi trường đều chạy `decode → encode` của `@jsquash/jpeg` (không dùng `createImageBitmap` hay `<canvas>`), `quality: 75`, tuần tự `concurrency = 1` theo đúng thứ tự `01.jpg` → `10.jpg`.
  - **Pre-warm đối xứng:** Gọi `initCodec()` trước khi bấm giờ ở cả server và trình duyệt. Chi phí phụ được tách khỏi lượt đo: `wasmBinaryBytes = 417.994` B, `serverCodecInitMs = 13,6 ms`, `browserCodecInitMs = 21,3 ms`.
  - **Đóng gói & mốc hoàn tất:** Toàn bộ 10 ảnh gửi trong **1 HTTP `POST /api/benchmark`** dạng `multipart/form-data`; cả hai luồng chỉ trả `HTTP 200 OK` (`ok: true`) sau khi máy chủ ghi đủ ảnh xuống đĩa kèm `sha256`.

## Phép đo và kết quả

- **Lệnh đo và số lượt chạy:** `npm run measure -- --profiles controlled-20mbps,fast-100mbps --save-reported` (tổng `20` lượt đo: **5 cặp xen kẽ** `server → browser` ở cặp 1, 3, 5 và `browser → server` ở cặp 2, 4 cho mỗi cấu hình mạng). Dữ liệu chính thức lưu tại [`results/reported-benchmark.json`](results/reported-benchmark.json) (trùng từng byte với log thô nguồn [`results/runs/run-20261225-032453.json`](results/runs/run-20261225-032453.json)).
- **Quy ước đo & tính toán:** `uploadPayloadBytes` đếm trực tiếp trên stream HTTP request body tại `server/index.js` (`1 MB = 1.000.000 byte`). Độ trễ đầu-cuối đo ở trình duyệt bằng `performance.now()` từ lúc bấm gửi đến khi nhận và parse xong JSON xác nhận. Báo cáo **trung vị (*median*)**, khoảng **`[min, max]`** (`range = max − min`) và **chênh lệch = `Thay đổi (browser) − Baseline (server)`** (số âm nghĩa là luồng trình duyệt giảm so với baseline).
- **Kiểm tra trước benchmark:** `npm run test:integration` xác nhận khớp `sha256` ảnh đơn và lô 10 ảnh; kiểm tra tệp biết trước `dataset/01.jpg` (`4.605.645` B) cho thấy server đếm đúng `4.606.009` B (`364` B framing); streaming `250.000.001` B bị từ chối đúng với `HTTP 413`. Trong toàn bộ phép đo chính thức, **`5/5` cặp ở cả hai cấu hình mạng khớp tuyệt đối `sha256` đầu ra (`7.242.131` B)**.

| Cấu hình mạng | Chỉ số | Đơn vị | Baseline (`server`), trung vị `[min, max]` | Thay đổi (`browser`), trung vị `[min, max]` | Chênh lệch (`browser − server`) | Log đối chiếu |
| --- | --- | --- | --- | --- | --- | --- |
| `controlled-20mbps` (20 Mbps, 40 ms RTT) | Dung lượng tải lên | MB | `49.61` `[49.61, 49.61]` (`range 0`; `49.614.111` B) | `7.24` `[7.24, 7.24]` (`range 0`; `7.243.763` B) | **`-42.37` MB (`-85.41%`)** *(byte: `-85.4%`)* | `reported-benchmark.json` |
| `controlled-20mbps` (20 Mbps, 40 ms RTT) | Độ trễ đầu-cuối | ms | `33864.5` `[33479.2, 34045.8]` (`range 566.6`) | `15838.1` `[15547.9, 16286.5]` (`range 738.6`) | **`-18026.4` ms (`-53.23%`)** | `reported-benchmark.json` |
| `fast-100mbps` (100 Mbps, 5 ms RTT) | Dung lượng tải lên | MB | `49.61` `[49.61, 49.61]` (`range 0`; `49.614.106` B) | `7.24` `[7.24, 7.24]` (`range 0`; `7.243.758` B) | **`-42.37` MB (`-85.41%`)** *(byte: `-85.4%`)* | `reported-benchmark.json` |
| `fast-100mbps` (100 Mbps, 5 ms RTT) | Độ trễ đầu-cuối | ms | `17820.1` `[16982.1, 18489.2]` (`range 1507.1`) | `13130` `[12479.9, 14061.2]` (`range 1581.3`) | **`-4690.1` ms (`-26.32%`)** | `reported-benchmark.json` |

*Phân rã thời gian xử lý trung vị:* nén Wasm trên `server` mất `13512.15 ms` (`[13031.64, 13639.93]`) ở 20 Mbps và `13551.98 ms` (`[12602.57, 14218.77]`) ở 100 Mbps; trên `browser` mất `12814.3 ms` (`[12501.7, 13242.8]`) ở 20 Mbps và `12463.5 ms` (`[11813.2, 13401.5]`) ở 100 Mbps; ghi đĩa server chỉ `4.23–6.39 ms`.

![So sánh dung lượng tải lên và độ trễ đầu-cuối](results/benchmark-summary.svg)

- **Kiểm chứng chạy lại độc lập:** *[Đang chờ Duy clone mới và gửi log `results/runs/run-*.json` để đối chiếu.]*

## Nhận định, khuyến nghị và giới hạn

- **Kết quả chính và chi phí đánh đổi:** Nén Wasm ở trình duyệt giảm cố định **`42.37 MB` (`-85.41%`)** dung lượng tải lên bất kể tốc độ mạng, đồng thời cắt giảm **`18.03 s` (`-53.23%`)** ở mạng 20 Mbps (nơi thời gian truyền `~19,8 s` chi phối) và thu hẹp còn **`4.69 s` (`-26.32%`)** ở mạng 100 Mbps. Đổi lại, phía người dùng phải tải thêm **`417.994` byte** tệp `.wasm` (khởi tạo `21,3 ms` trên máy đo), gánh **`~12,5–12,8 s`** tính toán CPU tuần tự trên trình duyệt (chưa tách vào Web Worker nên có thể gây khựng giao diện khi không xử lý nền), tiêu hao RAM/pin và tăng độ phức tạp triển khai/kiểm thử tương thích.
- **Khi nào nên dùng:** Upload lô ảnh JPEG lớn từ thiết bị khá khỏe qua mạng di động/băng thông hạn chế, hoặc khi chi phí egress/ingress băng thông và tải CPU máy chủ là nút thắt. Với lô ảnh 49,61 MB → 7,24 MB, mức tiết kiệm thời gian truyền tỉ lệ nghịch với băng thông upload: chỉ tính riêng truyền tải, 20 Mbps tiết kiệm `~16,95 s` nhưng 100 Mbps chỉ còn `~3,39 s`.
- **Khi nào nên tránh:** (1) Mạng nội bộ / cáp quang tốc độ cao nơi thời gian truyền `42 MB` nhỏ hơn chênh lệch CPU giữa máy khách và máy chủ; (2) Thiết bị người dùng yếu/cũ, pin thấp (thời gian nén Wasm có thể tăng gấp nhiều lần so với laptop i7-12650H); (3) Hệ thống cần lưu ảnh gốc nguyên bản (phục vụ lưu trữ, hậu kỳ, kiểm toán hoặc xuất nhiều kích thước/định dạng từ một nguồn).
- **Giới hạn của phép đo:**
  - **Mô phỏng mạng qua CDP trên loopback:** `Network.emulateNetworkConditions` giới hạn thông lượng và độ trễ cơ bản trên `127.0.0.1`, không tái lập mất gói (packet loss), jitter hay tắc nghẽn TCP thực tế của mạng di động/Wi-Fi.
  - **Chênh lệch runtime cùng máy:** Trên cùng CPU `i7-12650H`, Chromium `161` nén Wasm nhanh hơn Node.js `v22.23.4` khoảng `0,7–1,1 s`, đóng góp một phần nhỏ vào chênh lệch độ trễ (đặc biệt dễ thấy hơn ở 100 Mbps).
  - **Phạm vi hẹp:** Chỉ đo trên 1 máy laptop, 1 trình duyệt headless, 1 codec (`@jsquash/jpeg@1.6.0`, `quality: 75`), `concurrency = 1`, không đo mức sử dụng bộ nhớ đỉnh hay độ mượt UI (`INP`/long task). Chênh lệch `5` byte giữa hai cấu hình mạng (`49.614.111` vs `49.614.106` B) chỉ do độ dài chuỗi `runId` khác nhau; trong mỗi cặp, cách đóng gói hai luồng hoàn toàn giống nhau.

## Nguồn

- **jSquash (`@jsquash/jpeg`):** https://github.com/jamsinclair/jSquash và https://www.npmjs.com/package/@jsquash/jpeg — codec MozJPEG biên dịch sang WebAssembly cho `decode`/`encode` JPEG (bản `1.6.0`). *(Truy cập `2026-12-24`.)*
- **MDN — `WebAssembly.compile()`, `performance.now()`, `FormData`:** https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WebAssembly/compile, https://developer.mozilla.org/en-US/docs/Web/API/Performance/now, https://developer.mozilla.org/en-US/docs/Web/API/FormData. *(Truy cập `2026-12-24`.)*
- **Node.js `v22.23.4` (LTS "Jod") release notes:** https://nodejs.org/en/blog/release/v22.23.4 — bản phát hành ngày `2026-10-21` dùng chạy server Node.js trong phép đo chính thức. *(Truy cập `2026-12-25`.)*
- **Playwright `1.66.1` — `CDPSession` & `browserContext.newCDPSession`:** https://playwright.dev/docs/api/class-cdpsession — tạo phiên CDP trên Chromium để áp dụng giới hạn mạng bằng code. *(Truy cập `2026-12-25`.)*
- **Chrome DevTools Protocol — `Network.emulateNetworkConditions`:** https://chromedevtools.github.io/devtools-protocol/tot/Network/#method-emulateNetworkConditions — đặc tả tham số `offline`, `latency`, `downloadThroughput`, `uploadThroughput` (byte/giây). *(Truy cập `2026-12-25`.)*
- **Bộ ảnh Wikimedia Commons:** Nguồn, tác giả và giấy phép từng ảnh được liệt kê đầy đủ trong [`dataset/manifest.json`](dataset/manifest.json). *(Tải về `2026-12-25`.)*
