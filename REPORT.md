[ninhbilly123/WASM_ImageBenchmark](https://github.com/ninhbilly123/WASM_ImageBenchmark)

# D5 — Báo cáo seminar

## Câu hỏi nghiên cứu

> For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?

## Thiết lập và hai luồng so sánh

- **Môi trường, phiên bản và cấu hình máy** — **[Điền theo máy chạy phép đo chính thức]**
- **Dữ liệu, tải thử nghiệm và điều kiện mạng** — **[Điền sau khi chốt bộ 10 ảnh JPEG (~50 MB) và cấu hình mạng ở Việc 3 & 5]**
- **Baseline (luồng `server`)** — Trình duyệt đóng gói JPEG gốc vào một `FormData` và gửi `POST /api/benchmark` lên máy chủ Node.js; máy chủ đếm byte body, tách tệp theo thứ tự, nén bằng `compressBatchSequential` trên cùng pipeline Wasm đã pre-warm, ghi ảnh đầu ra xuống thư mục tạm và trả `HTTP 200 OK` JSON.
- **Thay đổi (luồng `browser`)** — Trình duyệt gọi `compressBatchSequential` để nén lô ảnh bằng cùng pipeline Wasm đã pre-warm trước khi tải lên, đóng gói ảnh đã nén vào một `FormData` và gửi `POST /api/benchmark`; máy chủ đếm byte body, tách tệp, ghi ảnh đầu ra xuống thư mục tạm và trả `HTTP 200 OK` JSON.
- **Yếu tố giữ cố định:**
  - **Codec và bản build `.wasm`:** Ghim `@jsquash/jpeg@1.6.0` trong `package.json`, dùng chung `shared/codec.js` và cùng hai tệp nhị phân `mozjpeg_dec.wasm` + `mozjpeg_enc.wasm` (tổng `417.994` byte).
  - **Đường xử lý ảnh:** Cả hai môi trường đều chạy `decode → encode` của `@jsquash/jpeg` (không dùng `createImageBitmap` hay `<canvas>` ở trình duyệt).
  - **Cấu hình nén:** `quality: 75` (`DEFAULT_QUALITY = 75`), các tham số còn lại giữ mặc định của `@jsquash/jpeg`.
  - **Mức song song và thứ tự:** Nén tuần tự từng ảnh một (`concurrency = 1`) theo đúng thứ tự danh sách đầu vào (`01` → `10`).
  - **Khởi tạo Wasm (pre-warm đối xứng):** Gọi `initCodec()` trước khi bấm giờ ở cả trình duyệt lẫn máy chủ (tải `.wasm`, `WebAssembly.compile`, khởi tạo `initDecode`/`initEncode` và chạy thử ảnh 1×1 pixel). Dung lượng `.wasm` (`wasmBinaryBytes`) và thời gian khởi tạo (`codecInitMs`) được tách riêng khỏi độ trễ lượt đo để theo dõi như chi phí phụ.
  - **Đóng gói tải lên:** Gửi toàn bộ lô ảnh trong **1 HTTP `POST /api/benchmark`** dạng `multipart/form-data` với trường `mode` và các trường `files` theo đúng thứ tự.
  - **Mốc hoàn tất ở server:** Cả hai luồng chỉ trả `HTTP 200 OK` (`ok: true`) sau khi máy chủ đã ghi đủ ảnh đầu ra vào `tmp/uploads/<runId>/` kèm `savedFiles` và mã băm `sha256`.

## Phép đo và kết quả

- **Lệnh đo và số lượt chạy:** **[Điền sau khi hoàn thiện `npm run measure` và chốt log chính thức ở Việc 3 & 5; thiết kế tối thiểu 5 cặp lượt xen kẽ `server → browser` và `browser → server` cho mỗi cấu hình mạng.]**
- **Cách tính dung lượng tải lên (MB):** Tại `server/index.js`, đếm tổng số byte thực tế nhận được trên stream HTTP request body (`uploadPayloadBytes`, gồm cả phần biên `multipart/form-data`), lưu số nguyên gốc trong log và quy đổi theo hệ thập phân `1 MB = 1.000.000 byte` (`uploadPayloadMB = uploadPayloadBytes / 1_000_000`).
- **Mốc độ trễ đầu-cuối (ms):** Đo ở trình duyệt bằng `performance.now()` từ lúc bắt đầu xử lý nút gửi đến khi nhận và parse xong JSON xác nhận (`response.ok && data.ok === true`). Luồng `browser` tính cả thời gian đọc và nén trước khi upload (`browserCompressMs`); luồng `server` tính cả thời gian nén trên server (`serverCompressMs`) và ghi tệp trước khi trả xác nhận.
- **Độ phân tán và quy ước dấu:** Báo cáo trung vị (*median*), khoảng `[min, max]` và biên độ `range = max - min`. Chênh lệch tính theo `Thay đổi (browser) − Baseline (server)` (số âm nghĩa là luồng trình duyệt giảm so với baseline).
- **Kiểm tra tương đương trước benchmark:** Lệnh `npm run test:integration` (`scripts/verify-integration.js`, chạy ngày `2026-12-24` trên Node.js `v24.11.1`) xác nhận hai luồng khớp `sha256` trên cả ảnh đơn (`singleSha256Match: true`) và lô 10 ảnh giả lập (`batch10AllSha256Match: true`) với `wasmBinaryBytes: 417994`. *(Đây là kiểm thử tích hợp API/codec, không thay thế số đo chính thức trên bộ 10 JPEG ~50 MB.)*

| Chỉ số | Đơn vị | Baseline, trung vị và độ phân tán | Thay đổi, trung vị và độ phân tán | Chênh lệch | Log đối chiếu |
| --- | --- | --- | --- | --- | --- |
| Dung lượng tải lên | MB | — | — | — | — |
| Độ trễ từ lúc bấm gửi đến khi nhận xác nhận từ máy chủ | ms | — | — | — | — |

## Nhận định, khuyến nghị và giới hạn

- Kết quả chính và chi phí quan sát được — **[Điền kèm số đo]**
- Khi nào nên dùng và khi nào nên tránh — **[Điền dựa trên bằng chứng]**
- Giới hạn của phép đo và điều kiện có thể làm thay đổi kết quả — **[Điền]**

## Nguồn

- **jSquash (`@jsquash/jpeg`):** https://github.com/jamsinclair/jSquash và https://www.npmjs.com/package/@jsquash/jpeg — codec MozJPEG biên dịch sang WebAssembly cho `decode`/`encode` JPEG (dùng bản `1.6.0` ghim trong `package.json`). *(Truy cập `2026-12-24`.)*
- **MDN — `WebAssembly.compile()`:** https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WebAssembly/compile — biên dịch trước mã nhị phân WebAssembly thành `WebAssembly.Module` trước khi khởi tạo. *(Truy cập `2026-12-24`.)*
- **MDN — `performance.now()`:** https://developer.mozilla.org/en-US/docs/Web/API/Performance/now — đồng hồ đơn điệu độ phân giải cao (ms) dùng đo độ trễ đầu-cuối. *(Truy cập `2026-12-24`.)*
- **MDN — `FormData`:** https://developer.mozilla.org/en-US/docs/Web/API/FormData — đóng gói các trường và tệp dạng `multipart/form-data` khi gửi bằng `fetch()`. *(Truy cập `2026-12-24`.)*
- **[Bổ sung sau Việc 3 & 5]:** Phiên bản Node.js, trình duyệt, Playwright (`CDPSession`), và Chrome DevTools Protocol (`Network.emulateNetworkConditions`) theo máy chạy phép đo chính thức kèm ngày truy cập.
