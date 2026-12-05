# Tài liệu Tìm hiểu Kiến thức Nền tảng — Seminar D5

> **Đề tài:** *D5 — Image and PDF processing in WebAssembly on the user's device* (Phạm vi nhóm chọn: **nén ảnh JPEG**).
> **Mục đích tài liệu:** Hệ thống hóa đầy đủ các khái niệm kỹ thuật, nguyên lý đo lường, công cụ và bẫy thực nghiệm mà cả 3 thành viên (Duy, Khoa, Ninh) cần nắm vững trước khi triển khai code, chạy benchmark, viết báo cáo (`REPORT.md`), phản biện Red-team và trả lời câu hỏi vấn đáp.

---

## Mục lục

1. [Bức tranh tổng thể của bài toán D5](#1-bức-tranh-tổng-thể-của-bài-toán-d5)
2. [WebAssembly (Wasm), Pre-warm và Bộ nhớ (JS Heap vs. Wasm Linear Memory)](#2-webassembly-wasm-pre-warm-và-bộ-nhớ-js-heap-vs-wasm-linear-memory)
3. [Xử lý ảnh số, Nén JPEG và Pipeline dùng chung `@jsquash/jpeg`](#3-xử-lý-ảnh-số-nén-jpeg-và-pipeline-dùng-chung-jsquashjpeg)
4. [Dữ liệu nhị phân & Luồng thực thi trên Browser vs. Node.js](#4-dữ-liệu-nhị-phân--luồng-thực-thi-trên-browser-vs-nodejs)
5. [HTTP Upload (`multipart/form-data`) & Cách đo Dung lượng tải lên](#5-http-upload-multipartform-data--cách-đo-dung-lượng-tải-lên)
6. [Giải phẫu Độ trễ Đầu-Cuối (End-to-End Latency) & Điểm hòa vốn băng thông](#6-giải-phẫu-độ-trễ-đầu-cuối-end-to-end-latency--điểm-hòa-vốn-băng-thông)
7. [Tự động hóa Benchmark với Playwright & Giả lập mạng bằng CDP](#7-tự-động-hóa-benchmark-với-playwright--giả-lập-mạng-bằng-cdp)
8. [Khoa học Thực nghiệm, Thống kê Benchmark & Kiểm soát nhiễu](#8-khoa-học-thực-nghiệm-thống-kê-benchmark--kiểm-soát-nhiễu)
9. [Các bẫy dễ bị Red-team bắt lỗi & Câu hỏi vấn đáp (Q&A)](#9-các-bẫy-dễ-bị-red-team-bắt-lỗi--câu-hỏi-vấn-đáp-qa)
10. [Từ điển thuật ngữ nhanh & Tài liệu chính thức cần đối chiếu](#10-từ-điển-thuật-ngữ-nhanh--tài-liệu-chính-thức-cần-đối-chiếu)

---

## 1. Bức tranh tổng thể của bài toán D5

### 1.1. Câu hỏi nghiên cứu chốt của nhóm

> *"For a fixed batch of 10 high-resolution JPEGs (~50 MB), how do upload payload (MB) and submit-to-server-confirmation latency (ms) change when the same WebAssembly compression pipeline runs in the browser before upload instead of on the Node.js server after upload, under controlled network conditions?"*

Theo cấu trúc của rubric seminar, một câu hỏi nghiên cứu tốt luôn gồm 4 trụ cột:
1. **Baseline (Mốc đối chiếu — Luồng A):** Tải 10 ảnh JPEG gốc lên mạng → máy chủ Node.js chạy pipeline Wasm để nén và lưu ảnh.
2. **Change (Thay đổi duy nhất — Luồng B):** Chạy **chính pipeline Wasm đó** trong trình duyệt trước khi tải lên → tải 10 ảnh đã nén lên máy chủ Node.js để lưu.
3. **Metrics (Chỉ số đo kèm đơn vị):**
   - **Upload payload (`MB`):** Tổng dung lượng HTTP request body gửi từ trình duyệt lên máy chủ.
   - **End-to-end latency (`ms`):** Thời gian từ lúc người dùng bấm nút gửi đến khi trình duyệt nhận xác nhận máy chủ đã xử lý và lưu đủ 10 ảnh.
4. **Costs (Chi phí đánh đổi):** Dung lượng tệp nhị phân `.wasm` phải tải về máy khách (`wasmBinaryBytes`), thời gian khởi tạo codec lần đầu (`codecInitMs`), tiêu tốn CPU/RAM trên thiết bị người dùng (kể cả JS Heap và Wasm Linear Memory), độ phức tạp kiến trúc và khả năng tương thích trình duyệt.

*(Lưu ý đồng bộ: Bản nháp câu hỏi ban đầu từng đưa Browser Heap Memory vào làm chỉ số chính thứ 3, nhưng bản chốt hiện hành trong `README.md`, `REPORT.md` và `docs/benchmark-spec.md` giữ 2 chỉ số chính là `MB` và `ms`, còn bộ nhớ/dung lượng `.wasm`/thời gian khởi tạo được xét như **chi phí đánh đổi (cost)** để phép đo sạch và tái lập chính xác bằng 1 lệnh.)*

### 1.2. Hai luồng xử lý đặt cạnh nhau

```text
LUỒNG A — BASELINE (Nén tại máy chủ Node.js)
[10 JPEG gốc ~50 MB] ──(Upload ~50 MB qua mạng)──▶ [Node.js Server]
                                                        │
                                                        ├─ 1. Đếm byte HTTP body
                                                        ├─ 2. Giải mã & nén Wasm (10 ảnh)
                                                        ├─ 3. Lưu 10 ảnh xuống đĩa
                                                        ▼
[Trình duyệt dừng đồng hồ] ◀──(HTTP 200 JSON xác nhận)──┘


LUỒNG B — THAY ĐỔI (Nén tại trình duyệt bằng Wasm)
[10 JPEG gốc ~50 MB]
       │
       ├─ 1. Giải mã & nén Wasm trên trình duyệt (10 ảnh)
       ▼
[10 JPEG đã nén ~12 MB] ──(Upload ~12 MB qua mạng)──▶ [Node.js Server]
                                                        │
                                                        ├─ 1. Đếm byte HTTP body
                                                        ├─ 2. Lưu 10 ảnh xuống đĩa
                                                        ▼
[Trình duyệt dừng đồng hồ] ◀──(HTTP 200 JSON xác nhận)──┘
```

---

## 2. WebAssembly (Wasm), Pre-warm và Bộ nhớ (JS Heap vs. Wasm Linear Memory)

### 2.1. WebAssembly là gì và vì sao chạy được ở cả Browser lẫn Node.js?

- **WebAssembly (Wasm)** là một định dạng mã nhị phân cấp thấp (`.wasm`) chạy trên một máy ảo dạng ngăn xếp (*stack-based virtual machine*), được tiêu chuẩn hóa bởi W3C.
- Wasm cho phép biên dịch mã viết bằng C, C++, Rust (như thư viện nén ảnh **MozJPEG**) sang tệp `.wasm` để chạy với hiệu năng tiệm cận mã máy (*near-native speed*) trong môi trường cô lập an toàn (*sandbox*).
- **Điểm then chốt cho D5:** Cả trình duyệt Chromium và **Node.js** đều dùng chung engine thực thi **V8** hỗ trợ chuẩn WebAssembly. Nhờ đó, nhóm có thể chạy **cùng một tệp `.wasm`** ở cả trình duyệt lẫn máy chủ Node.js, đảm bảo hai luồng không bị sai lệch do khác thư viện nén (ví dụ so sánh `sharp` viết bằng C++ native trên server với một thư viện JS khác trên trình duyệt sẽ làm sai lệch biến kiểm soát).

### 2.2. Vòng đời nạp một module Wasm và khái niệm Pre-warm

Một module `.wasm` trước khi gọi được hàm nén phải đi qua 4 bước:
1. **Fetch / Read bytes:** Trình duyệt tải tệp `.wasm` qua HTTP (hoặc Node.js đọc từ ổ đĩa).
2. **Compile:** Engine V8 biên dịch bytecode `.wasm` thành mã máy của CPU hiện tại (`WebAssembly.compile` / `WebAssembly.compileStreaming`).
3. **Instantiate:** Khởi tạo một instance thực thi kèm vùng nhớ riêng (`WebAssembly.instantiate`).
4. **Execute:** Gọi hàm xử lý ảnh (decode/encode).

- **Cold start (Khởi động nguội):** Lần gọi đầu tiên phải gánh thêm chi phí của bước 1, 2 và 3.
- **Warm start / Pre-warm (Khởi động nóng):** Gọi trước `initCodec()` để hoàn tất bước 1–3 trước khi bấm giờ đo.
- **Tại sao nhóm chốt Pre-warm đối xứng?** Nếu server Node.js đã nạp sẵn `.wasm` lúc khởi động còn trình duyệt lại phải tính thêm thời gian tải/biên dịch `.wasm` trong lượt đo, hai luồng sẽ khác nhau ở **2 yếu tố** (vị trí chạy + trạng thái khởi tạo). Vì vậy, nhóm pre-warm đối xứng ở cả 2 phía trước khi đo độ trễ gửi-nhận, đồng thời **đo riêng `wasmBinaryBytes` và `codecInitMs`** để ghi nhận trung thực vào phần chi phí (*cost*) của báo cáo.

### 2.3. Phân biệt JS Heap và Wasm Linear Memory

Đây là khái niệm rất dễ nhầm lẫn khi giải thích chi phí RAM:

| Vùng nhớ | Bản chất | Chứa gì trong bài toán D5? | Công cụ quan sát |
| --- | --- | --- | --- |
| **JS Heap** | Vùng nhớ do Garbage Collector của JavaScript quản lý. | Đối tượng `File`, `FormData`, mảng `Uint8Array` bọc ngoài, biến trạng thái UI, kết quả JSON. | Chrome DevTools → Memory / Performance (`JS Heap`), `performance.memory` (phi chuẩn, chỉ trên Chromium). |
| **Wasm Linear Memory** | Một khối mảng byte liên tục (`WebAssembly.Memory` — bản chất là một `ArrayBuffer` lớn) do module Wasm tự cấp phát (như `malloc`/`free` trong C/C++). | Dữ liệu ảnh JPEG đưa vào, **bộ đệm pixel thô sau khi giải mã (RGBA)**, bộ đệm tạm của thuật toán MozJPEG. | `wasmInstance.exports.memory.buffer.byteLength` hoặc Task Manager của trình duyệt (tổng Memory Footprint của tab). |

**Lưu ý quan trọng:** Khi truyền dữ liệu ảnh từ JavaScript vào Wasm (và ngược lại), dữ liệu phải được sao chép vào vùng Wasm Linear Memory (và sao chép ngược ra JS). Do đó, trong khoảnh khắc cao điểm xử lý 1 ảnh lớn, bộ nhớ tạm thời có thể giữ đồng thời: bản gốc JPEG + mảng pixel thô RGBA + bản JPEG đầu ra.

### 2.4. Khái niệm mở rộng cần biết cho phần Giới hạn & Q&A: Wasm SIMD và Wasm Threads

- **WebAssembly SIMD (128-bit):** Cho phép 1 lệnh CPU xử lý song song nhiều pixel/byte cùng lúc (rất hiệu quả cho biến đổi màu và DCT trong nén ảnh). Nhiều bản build hiện đại của `@jsquash/jpeg` có hỗ trợ SIMD nếu trình duyệt cho phép.
- **Wasm Threads (`SharedArrayBuffer`):** Cho phép Wasm chạy đa luồng thật sự bằng Web Workers dùng chung bộ nhớ, nhưng trình duyệt bắt buộc trang web phải gửi 2 HTTP header bảo mật là **COOP** (`Cross-Origin-Opener-Policy: same-origin`) và **COEP** (`Cross-Origin-Embedder-Policy: require-corp`) để bật *Cross-Origin Isolation*. Nhóm chọn nén tuần tự (`concurrency = 1`) để giữ thiết lập đơn giản, công bằng và dễ tái lập; còn việc bật đa luồng / SIMD có thể nêu ở phần *Giới hạn & Hướng mở rộng*.

---

## 3. Xử lý ảnh số, Nén JPEG và Pipeline dùng chung `@jsquash/jpeg`

### 3.1. Tại sao 1 file JPEG 5 MB khi xử lý lại bung thành ~48 MB trong RAM?

Tệp `.jpg` lưu trên đĩa là dữ liệu **đã nén**. Bộ xử lý ảnh không thể thay đổi chất lượng nén trực tiếp trên chuỗi byte nén đó mà phải trải qua 2 giai đoạn bắt buộc:

1. **Decode (Giải mã):** Biến chuỗi byte JPEG thành ma trận pixel thô **RGBA** (mỗi pixel gồm 4 kênh: Red, Green, Blue, Alpha — mỗi kênh 1 byte = 4 byte/pixel).
   - Ví dụ ảnh độ phân giải `4.000 × 3.000` pixel (12 Megapixel):
     $$\text{Dung lượng pixel thô} = 4.000 \times 3.000 \times 4\text{ byte} = 48.000.000\text{ byte} = 48\text{ MB}$$
   - Dù tệp `.jpg` đầu vào chỉ nặng ~5 MB, ngay khi `decode()`, nó lập tức chiếm **48 MB** bộ nhớ pixel thô!
2. **Encode (Mã hóa lại):** Nhận đối tượng `ImageData { data: Uint8ClampedArray, width, height }` và nén lại thành tệp `.jpg` mới với mức chất lượng mục tiêu (`quality: 75`).

### 3.2. Bên trong bước nén JPEG (Lossy Compression) diễn ra việc gì?

Hiểu ngắn gọn 4 bước bên trong encoder MozJPEG để giải thích vì sao bước nén lại **tốn CPU**:
1. **Chuyển không gian màu (`RGB → YCbCr`):** Tách độ sáng (`Y`) và màu sắc (`Cb`, `Cr`) vì mắt người nhạy với độ sáng hơn màu sắc.
2. **Chroma Subsampling (Giảm mẫu màu, thường là `4:2:0`):** Giữ nguyên độ phân giải kênh sáng `Y`, giảm độ phân giải kênh màu `Cb/Cr` để tiết kiệm dữ liệu mà mắt khó nhận ra.
3. **Biến đổi DCT (Discrete Cosine Transform) trên từng khối `8 × 8` pixel:** Tách thông tin tần số thấp (mảng màu chính) và tần số cao (chi tiết rất mịn/nhiễu).
4. **Lượng tử hóa (Quantization) & Mã hóa Entropy (Huffman):** Chia các hệ số tần số cao theo bảng lượng tử quyết định bởi tham số **`quality` (0–100)** rồi làm tròn về `0`, sau đó nén chuỗi hệ số bằng mã Huffman. Tham số `quality: 75` là mức cân bằng phổ biến giữa dung lượng nhỏ và chất lượng thị giác tốt.

### 3.3. Tại sao chọn `@jsquash/jpeg` (MozJPEG) và không dùng `<canvas>` / `createImageBitmap()`?

- **MozJPEG** là bộ mã hóa JPEG mã nguồn mở tối ưu hóa tỷ lệ nén cao hơn libjpeg tiêu chuẩn ở cùng mức chất lượng nhìn thấy. **`@jsquash/jpeg`** đóng gói sẵn bộ giải mã và mã hóa MozJPEG biên dịch sang WebAssembly để gọi dễ dàng từ JavaScript.
- **Bẫy nếu dùng API trình duyệt:** Nếu trên trình duyệt nhóm dùng `createImageBitmap()` để decode hoặc `<canvas>.toBlob('image/jpeg', 0.75)` để encode, trong khi server Node.js dùng `@jsquash/jpeg`:
  - Hai môi trường dùng **hai bộ codec khác nhau** (Skia/libjpeg-turbo trong Chrome vs. MozJPEG trong Node.js).
  - Dung lượng tệp đầu ra và chất lượng ảnh của A và B sẽ khác nhau → vi phạm nghiêm trọng Tiêu chí 1 (*"The baseline differs from the change in that one thing only"*).
- **Giải pháp chốt của nhóm:** Cả Browser và Node.js đều gọi đúng cặp `decode(jpegBytes)` → `encode(imageData, { quality: 75 })` từ **cùng một phiên bản `@jsquash/jpeg`** (cùng file `.wasm`).

### 3.4. Kiểm chứng đầu ra tương đương bằng SHA-256 Checksum

- **SHA-256** là hàm băm mật mã tạo ra chuỗi hex 64 ký tự duy nhất cho một mảng byte; chỉ cần lệch 1 bit trong tệp ảnh đầu ra thì mã SHA-256 sẽ thay đổi hoàn toàn.
- Khi thử 1 ảnh ở Việc 2 (và trên 10 ảnh ở Việc 4), nếu ảnh server lưu được ở Luồng A và Luồng B có **cùng `savedBytes` và cùng `sha256`**, nhóm có **bằng chứng tuyệt đối** rằng hai luồng tạo ra kết quả giống hệt nhau từng byte (deterministic).

---

## 4. Dữ liệu nhị phân & Luồng thực thi trên Browser vs. Node.js

### 4.1. Các kiểu dữ liệu nhị phân bạn sẽ làm việc trực tiếp

- **`File` & `Blob` (Browser):** Đại diện cho tệp người dùng chọn từ `<input type="file">` hoặc kéo-thả. Để đưa vào Wasm, cần chuyển thành byte thô qua `await file.arrayBuffer()` → `new Uint8Array(arrayBuffer)`.
- **`ArrayBuffer`:** Vùng nhớ nhị phân thô có kích thước cố định (không đọc/ghi trực tiếp từng byte được).
- **`Uint8Array`:** "Cửa sổ" (*TypedArray view*) nhìn vào `ArrayBuffer`, mỗi phần tử là 1 byte nguyên không dấu (`0..255`). Đây là kiểu dữ liệu trao đổi chính giữa JS và `@jsquash/jpeg`.
- **`ImageData`:** Cấu trúc `{ data: Uint8ClampedArray, width: number, height: number }` chứa mảng pixel RGBA sau khi `decode()`.
- **`Buffer` (Node.js):** Lớp kế thừa `Uint8Array` trong Node.js. Khi truyền `Buffer` vào hàm nhận `Uint8Array` (hoặc tạo view `new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)`), cần chú ý `byteOffset` và `byteLength` vì Node.js thường dùng chung một `ArrayBuffer` pool cho nhiều `Buffer` nhỏ! *(Đây là lỗi thực tế rất hay gặp khi dùng `buf.buffer` trực tiếp trong Node.js.)*

### 4.2. Bản chất CPU-bound: Main Thread vs. Web Worker / Event Loop

Nén ảnh là tác vụ **CPU-bound** (chạy tính toán liên tục trên CPU, không phải chờ I/O):

- **Trên Trình duyệt (Browser):**
  - Nếu gọi Wasm nén 10 ảnh (50 MB) trực tiếp trên **Main Thread**, toàn bộ giao diện (cuộn trang, bấm nút, animation) sẽ bị **đóng băng (jank / block main thread)** trong suốt thời gian nén.
  - Dùng **Web Worker** đẩy việc nén sang luồng nền giúp UI vẫn mượt, nhưng có thể phát sinh thêm một chút chi phí truyền `ArrayBuffer` (nên dùng **Transferable Objects** để chuyển quyền sở hữu bộ nhớ không tốn công copy).
- **Trên Máy chủ (Node.js):**
  - Node.js chạy JavaScript trên **1 luồng Event Loop duy nhất**. Nếu nén Wasm đồng bộ trực tiếp trong HTTP handler, server sẽ tạm thời không phục vụ được các request khác trong lúc đang nén (tăng độ trễ đuôi cho người dùng khác khi có nhiều người dùng đồng thời).
  - Trong hệ thống thực tế, server sẽ đẩy nén ảnh sang **Worker Threads** hoặc hàng đợi bất đồng bộ (queue).
- **Tại sao trong D5 nhóm chạy tuần tự 1 ảnh/lần (`concurrency = 1`)?**
  - Để loại bỏ biến nhiễu do khác biệt số lõi CPU hay cơ chế lập lịch đa luồng giữa Browser và Node.js, đảm bảo so sánh 1-vs-1 công bằng cho đúng câu hỏi về *vị trí chạy pipeline*. Trong `REPORT.md`, nhóm ghi rõ điểm này ở mục *Yếu tố giữ cố định* và *Giới hạn* (tải 1 người dùng đồng thời).

---

## 5. HTTP Upload (`multipart/form-data`) & Cách đo Dung lượng tải lên

### 5.1. Cấu trúc gói tin `multipart/form-data`

Khi trình duyệt tạo `FormData`, thêm trường `mode`, `runId` và `append('files', blob, filename)` cho 10 ảnh rồi gửi `POST /api/benchmark`:

```http
POST /api/benchmark HTTP/1.1
Content-Type: multipart/form-data; boundary=----WebKitFormBoundaryABC123
Content-Length: 50241890

------WebKitFormBoundaryABC123
Content-Disposition: form-data; name="mode"

server
------WebKitFormBoundaryABC123
Content-Disposition: form-data; name="files"; filename="01.jpg"
Content-Type: image/jpeg

<dữ liệu nhị phân ảnh 01.jpg>
------WebKitFormBoundaryABC123
... (9 ảnh còn lại) ...
------WebKitFormBoundaryABC123--
```

- **Overhead đóng gói:** Phần `boundary` và các dòng header `Content-Disposition` của 10 ảnh cộng thêm khoảng vài KB vào tổng dung lượng HTTP request body.
- Vì cả Luồng A và Luồng B đều đóng gói **đúng 10 tệp vào 1 request `multipart/form-data` duy nhất**, phần overhead đóng gói là tương đương ở cả hai luồng.

### 5.2. Đếm số byte tải lên ở Server & Quy ước đơn vị `MB` vs. `MiB`

- **Cách đếm chính xác:** Server Node.js cộng dồn `chunk.length` (tính theo byte) của mọi chunk đọc được từ `IncomingMessage` stream (`req`) trước khi parser (như `busboy` / `multer`) tách file. Cách này đếm chính xác tổng byte thực sự đi qua tầng HTTP body, không bị ảnh hưởng kể cả khi request dùng `Transfer-Encoding: chunked` (không có `Content-Length`).
- **Tránh bẫy `MB` vs. `MiB`:**
  - Hệ thập phân (SI — chuẩn mạng & lưu trữ): $1\text{ MB} = 1.000.000\text{ byte}$ ($10^6$).
  - Hệ nhị phân (IEC): $1\text{ MiB} = 1.048.576\text{ byte}$ ($2^{20}$).
  - Sai lệch giữa hai đơn vị là **~4.86%** (50.000.000 byte là `50.00 MB` nhưng chỉ là `47.68 MiB`).
  - Nhóm đã chốt cứng quy ước **`1 MB = 1.000.000 byte`** ở cả `demo.js`, server, log và `REPORT.md`, đồng thời **luôn lưu số byte nguyên (`uploadPayloadBytes`) trong log**.

---

## 6. Giải phẫu Độ trễ Đầu-Cuối (End-to-End Latency) & Điểm hòa vốn băng thông

### 6.1. Công thức tách nhỏ độ trễ hai luồng

Gọi $S_{\text{raw}}$ là dung lượng 10 ảnh gốc (~50 MB), $S_{\text{comp}}$ là dung lượng 10 ảnh sau nén (ví dụ ~12 MB), $B_{\text{up}}$ là băng thông upload thực tế (MB/giây), và $T_{\text{comp}}$ là thời gian nén Wasm 10 ảnh:

- **Luồng A (Baseline — Server nén):**
  $$T_{\text{total}}(A) \approx \frac{S_{\text{raw}}}{B_{\text{up}}} + T_{\text{comp}}(\text{Server}) + T_{\text{write}} + T_{\text{overhead}}$$
- **Luồng B (Thay đổi — Browser nén):**
  $$T_{\text{total}}(B) \approx T_{\text{comp}}(\text{Browser}) + \frac{S_{\text{comp}}}{B_{\text{up}}} + T_{\text{write}} + T_{\text{overhead}}$$

Lấy hiệu hai luồng ($\Delta T = T_{\text{total}}(B) - T_{\text{total}}(A)$):
$$\Delta T \approx \underbrace{\Big(T_{\text{comp}}(\text{Browser}) - T_{\text{comp}}(\text{Server})\Big)}_{\text{Chênh lệch CPU nén}} - \underbrace{\frac{S_{\text{raw}} - S_{\text{comp}}}{B_{\text{up}}}}_{\text{Thời gian mạng tiết kiệm được}}$$

### 6.2. Ý nghĩa thực tiễn & Điểm hòa vốn (Break-even Point)

Công thức trên giải thích trọn vẹn **khi nào nên dùng và khi nào KHÔNG nên dùng** (ăn trọn Tiêu chí 3):
- **Khi mạng upload chậm / trung bình (ví dụ 5–20 Mbps):** Số byte tiết kiệm được (~38 MB) đổi ra rất nhiều giây thời gian truyền (ở 20 Mbps = 2.5 MB/s, tiết kiệm được tới **~15.2 giây**!). Dù trình duyệt nén chậm hơn server vài trăm ms hay vài giây, Luồng B vẫn **nhanh hơn đáng kể**.
- **Khi mạng upload rất nhanh (ví dụ LAN / 100+ Mbps) HOẶC máy khách CPU yếu (điện thoại giá rẻ):** Thời gian truyền tiết kiệm được rất nhỏ (ở 100 Mbps = 12.5 MB/s chỉ tiết kiệm ~3 giây; ở localhost không giới hạn mạng gần như 0 giây). Nếu CPU máy khách nén chậm hơn server (ví dụ máy khách mất 8 giây, server mạnh chỉ mất 1.5 giây), Luồng B tuy giảm mạnh `uploadPayload` nhưng lại làm **độ trễ đầu-cuối tăng lên (chậm hơn)**!
- **Khi server bắt buộc giữ ảnh gốc chưa nén** (ví dụ hệ thống lưu trữ ảnh y tế, kho ảnh RAW/in ấn): Không được nén mất dữ liệu ở trình duyệt.

### 6.3. Tại sao dùng `performance.now()` thay vì `Date.now()`?

- `Date.now()` lấy thời gian đồng hồ tường (*wall-clock time*), độ phân giải 1 ms và **có thể bị nhảy lùi hoặc nhảy vọt** nếu hệ điều hành tự đồng bộ giờ hệ thống (NTP) giữa lúc đo.
- `performance.now()` trả về thời gian tính bằng millisecond (có phần thập phân sub-millisecond) dựa trên **đồng hồ đơn điệu (*monotonic clock*)** luôn tăng đều kể từ lúc trang mở — đây là chuẩn đo hiệu năng được khuyến nghị trên MDN.

### 6.4. Bẫy mốc kết thúc (Confirmation Trap)

- Nếu ở Luồng A, server nhận đủ 10 ảnh gốc rồi trả ngay `200 OK` sau đó mới nén ngầm (background job), thì trình duyệt dừng đồng hồ ở lúc mới upload xong, **chưa có ảnh nén trên đĩa**.
- So sánh như vậy là **không công bằng** vì ở Luồng B ảnh đã nén xong rồi mới nhận `200 OK`.
- **Quy tắc bắt buộc:** Cả hai luồng đều chỉ trả HTTP `200 OK` sau khi **đủ 10 tệp ảnh đã nén được ghi hoàn tất xuống ổ đĩa**.

---

## 7. Tự động hóa Benchmark với Playwright & Giả lập mạng bằng CDP

### 7.1. Tại sao phải dùng Playwright cho `npm run measure`?

Tiêu chí 2 (30 điểm — nặng nhất rubric) yêu cầu: từ bản clone sạch, người chấm chỉ chạy theo `README.md` và **1 lệnh duy nhất** (`npm run measure`) để thu được kết quả khớp log trong `results/`.
- Nếu chỉ dựng trang `demo/index.html` rồi mở tay bằng Chrome, bấm DevTools throttle mạng và ghi số liệu vào Excel thì **không tái lập được bằng 1 lệnh**.
- **Playwright** cho phép viết 1 script Node.js tự động:
  1. Khởi chạy server Node.js local và chờ `GET /api/health` báo sẵn sàng (đã pre-warm Wasm).
  2. Mở trình duyệt **Chromium headless** (trình duyệt thật chạy engine V8/Blink thật, không phải mô phỏng DOM như jsdom).
  3. Truy cập `http://localhost:<port>`, chờ trang pre-warm Wasm xong.
  4. Áp dụng giới hạn băng thông mạng bằng code qua **CDP**.
  5. Nạp 10 ảnh từ `dataset/` vào `<input type="file">` bằng `page.setInputFiles()`.
  6. Chạy đủ 5 cặp lượt đo xen kẽ, thu thập số liệu, đóng trình duyệt + tắt server và ghi log JSON vào `results/`.

### 7.2. Chrome DevTools Protocol (CDP) & Công thức quy đổi tốc độ mạng

Playwright hỗ trợ mở phiên CDP trực tiếp tới tab Chromium:

```js
const cdp = await page.context().newCDPSession(page);
await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions', {
  offline: false,
  latency: 40,                  // ms (RTT giả lập)
  downloadThroughput: 2500000,  // byte/giây (20 Mbps)
  uploadThroughput: 2500000     // byte/giây (20 Mbps)
});
```

- **Bẫy đơn vị rất hay nhầm (`Mbps` vs. `byte/giây`):**
  - Tốc độ mạng thường nói theo **Megabit/giây (`Mbps`)**, còn tham số của CDP nhận **byte/giây (`B/s`)**.
  - $1\text{ byte} = 8\text{ bit}$, nên:
    $$\text{uploadThroughput (B/s)} = \frac{\text{Mbps} \times 1.000.000}{8}$$
  - Ví dụ:
    - `20 Mbps` $\rightarrow 20 \times 1.000.000 / 8 = 2.500.000\text{ B/s}$ (`2.5 MB/s`).
    - `100 Mbps` $\rightarrow 100 \times 1.000.000 / 8 = 12.500.000\text{ B/s}$ (`12.5 MB/s`).
- **Bắt buộc kiểm chứng throttling (Sanity check):** Trước khi đo chính thức (Việc 5), gửi 1 tệp biết trước dung lượng (ví dụ `10 MB`) ở cấu hình `20 Mbps` (`2.5 MB/s`): thời gian upload phải xấp xỉ **4.000 ms** (+ RTT). Nếu chỉ mất 50 ms thì nghĩa là CDP throttling chưa tác động lên request đó (cần kiểm tra lại `cdp` session gắn đúng `page` và đã gọi `Network.enable` chưa).

### 7.3. Thiết kế DOM Hooks cho script tự động

Thay vì dùng `setTimeout(5000)` (chậm và dễ lỗi) hoặc đọc chuỗi tiếng Việt trên màn hình (dễ vỡ khi đổi câu chữ), trang `demo/` cung cấp hợp đồng rõ ràng:
- Thuộc tính trạng thái trên `#main`: `data-benchmark-state="initializing | ready | running | done | error"`. Playwright chỉ cần dùng `page.waitForSelector('#main[data-benchmark-state="done"]')`.
- Biến kết quả có cấu trúc: `window.__lastBenchmarkResult` chứa đầy đủ số byte gốc, `endToEndLatencyMs`, `browserCompressMs`, `serverCompressMs`, `serverWriteMs`, `savedFiles`...

---

## 8. Khoa học Thực nghiệm, Thống kê Benchmark & Kiểm soát nhiễu

### 8.1. Kiểm soát biến số (Fair Comparison)

- **Biến độc lập (duy nhất thay đổi):** Vị trí thực thi pipeline Wasm (`server` vs. `browser`).
- **Biến phụ thuộc (đo đạc):** `uploadPayloadMB` và `endToEndLatencyMs`.
- **Biến kiểm soát (giữ cố định tuyệt đối):**
  - Cùng bộ 10 tệp JPEG gốc (`dataset/01.jpg` → `10.jpg`) và cùng thứ tự nạp.
  - Cùng phiên bản `@jsquash/jpeg`, cùng tệp `.wasm`, cùng đường `decode → encode`, cùng `quality: 75`.
  - Cùng mức song song (`concurrency = 1`) và cùng trạng thái pre-warm Wasm.
  - Cùng cách đóng gói HTTP (`1 POST multipart/form-data`), cùng mốc xác nhận (lưu xong 10 file xuống đĩa).
  - Cùng máy đo, cùng hệ điều hành, cùng cấu hình mạng giả lập cho từng cặp lượt đo.

### 8.2. Tại sao phải chạy xen kẽ (`A → B` rồi `B → A`)?

Nếu bạn chạy 5 lượt A liên tiếp rồi mới chạy 5 lượt B liên tiếp:
- Ở các lượt sau, CPU laptop có thể nóng lên và tự hạ xung nhịp (**thermal throttling**), hoặc tiến trình nền Windows Update/Antivirus chợt chạy vào đúng lúc đo B, hoặc hệ thống cache đĩa/JIT của V8 đã ấm hơn.
- **Kỹ thuật xen kẽ (Interleaving / Counterbalancing):**
  - Cặp 1, 3, 5: chạy `server` trước → `browser` sau.
  - Cặp 2, 4: chạy `browser` trước → `server` sau.
  - Cách này phân bổ đều các nhiễu hệ thống theo thời gian cho cả hai luồng.

### 8.3. Trung vị (`Median`), Độ phân tán (`Spread`) và Quy ước dấu (`Delta`)

- **Vì sao dùng Trung vị (`Median`) thay vì Trung bình (`Mean`)?**
  - Trong đo hiệu năng phần mềm, chỉ cần 1 lượt bị trình thu gom rác (GC) hoặc hệ điều hành chen ngang tạo ra 1 giá trị ngoại lai (*outlier*), giá trị trung bình sẽ bị kéo lệch mạnh.
  - Ví dụ 5 lượt đo: `[6210, 6350, 6420, 6480, 9800] ms`:
    - Trung bình (`Mean`) = `7052 ms` (bị lệch bởi lượt 9800 ms).
    - **Trung vị (`Median`)** = `6420 ms` (phần tử thứ 3 sau khi sắp xếp tăng dần — phản ánh đúng hiệu năng điển hình).
- **Độ phân tán (`Spread`):** Báo cáo cả khoảng `[min, max]` và biên độ `range = max - min` (trong ví dụ trên là `6210–9800 ms`, `range = 3590 ms`) để người đọc thấy độ ổn định của phép đo, **tuyệt đối không chỉ chọn lượt đẹp nhất (best run)**.
- **Quy ước dấu thống nhất (`delta = browserMedian - serverMedian`):**
  - Dấu **âm (`-`)**: Luồng Browser **giảm** dung lượng hoặc **nhanh hơn (giảm độ trễ)** so với Server.
  - Dấu **dương (`+`)**: Luồng Browser **tăng** dung lượng hoặc **chậm hơn (tăng độ trễ)** so với Server.
  - Ghi rõ quy ước này ngay đầu bảng kết quả trong `REPORT.md` và `slides.pdf`.

---

## 9. Các bẫy dễ bị Red-team bắt lỗi & Câu hỏi vấn đáp (Q&A)

### 9.1. Checklist 8 lỗi kinh điển Red-team hay soi

1. **Lệch hơn 1 yếu tố:** Browser dùng `<canvas>` còn Server dùng `@jsquash/jpeg`, hoặc Server đã pre-warm còn Browser tính cả thời gian tải `.wasm`.
2. **Throttling mạng "giả":** Cấu hình CDP nhưng quên `Network.enable` hoặc upload trên localhost không bị giới hạn tốc độ thật sự.
3. **Số liệu trong báo cáo/slide không có trong log:** Làm tròn tay khác log hoặc tính nhẩm bên ngoài mà không xuất ra file `results/reported-benchmark.json`.
4. **Chạy lại lệnh đo làm ghi đè mất log gốc:** Người chấm chạy `npm run measure` xong thì file log trích dẫn trong `REPORT.md` bị ghi đè mất. *(Nhóm đã phòng ngừa bằng cách tách `results/runs/` và `results/reported-benchmark.json`.)*
5. **Sai lệch đơn vị `MB` vs. `MiB` hoặc `Mbps` vs. `MB/s`:** UI hiện MB (chia $10^6$), script đo lại chia $2^{20}$.
6. **Chạy cả Client và Server trên cùng 1 máy nhưng quên nêu giới hạn:** Khi Browser và Node.js chạy trên cùng 1 laptop, cả hai chia sẻ chung 1 CPU và ổ đĩa (dù chạy tuần tự theo luồng nhưng sức mạnh CPU của client lúc này ngang bằng server). Phải ghi rõ điều này trong phần *Giới hạn của phép đo* ở `REPORT.md`.
7. **Chỉ khen mà không nêu chi phí & khi nào không nên dùng:** Bỏ qua phần *when not to use* sẽ bị rớt từ khung 17–20đ xuống 10–16đ ở Tiêu chí 3.
8. **Trích dẫn nguồn sai hoặc dẫn blog cá nhân:** Mọi phiên bản, ngày phát hành, API phải dẫn tới **official docs / GitHub releases** kèm **ngày truy cập**; một lỗi sự thật sai ở Tiêu chí 5 có thể kéo điểm tiêu chí đó xuống khung 0–4đ.

### 9.2. 5 câu hỏi giảng viên thường hỏi ngẫu nhiên thành viên trong buổi Live Q&A

1. **Hỏi:** *"Tại sao nhóm dùng `@jsquash/jpeg` ở cả trình duyệt lẫn Node.js thay vì dùng `sharp` (native) trên server cho nhanh hơn?"*
   - **Hướng trả lời:** Câu hỏi nghiên cứu của nhóm cô lập duy nhất 1 biến là **vị trí chạy cùng một pipeline WebAssembly** (Browser vs. Node.js). Nếu server dùng `sharp` (native C++) còn browser dùng Wasm, hai luồng sẽ khác nhau cả về môi trường lẫn bản build codec, không tách riêng được tác động của việc chuyển bước nén sang phía người dùng. Việc so sánh với native server (`sharp`/`libvips`) được nhóm ghi nhận rõ ở phần *Giới hạn phép đo*.
2. **Hỏi:** *"Nếu chạy trên mạng cáp quang 1 Gbps nội bộ, kết quả độ trễ có còn giảm như trên mạng 20 Mbps không?"*
   - **Hướng trả lời:** Không chắc giảm, thậm chí có thể chậm hơn. Khi băng thông rất lớn, thời gian truyền 50 MB rất ngắn nên lượng thời gian mạng tiết kiệm được không đủ bù nếu CPU máy khách nén chậm hơn server (hoặc có thêm overhead truyền dữ liệu sang Wasm/Worker). Đó cũng là lý do nhóm khuyến nghị chỉ nên nén phía client khi băng thông upload hạn chế hoặc chi phí băng thông/CPU server cao.
3. **Hỏi:** *"Nếu server nhận ảnh gốc xong trả `200 OK` liền rồi đưa vào hàng đợi nén ngầm thì sao?"*
   - **Hướng trả lời:** Cách đó thay đổi **định nghĩa hoàn thành** (người dùng chỉ mới được xác nhận đã tải lên, chưa có tệp đã nén trên hệ thống, và nếu bước nén gặp lỗi sau đó người dùng không biết ngay). Để so sánh công bằng cùng đầu ra cuối, cả hai luồng trong nghiên cứu đều kết thúc khi server đã lưu đủ 10 tệp đầu ra.
4. **Hỏi:** *"Chạy nén 50 MB JPEG trên trình duyệt có tốn RAM và làm đơ trang web không?"*
   - **Hướng trả lời:** Có. Một ảnh JPEG 5 MB khi decode sang RGBA có thể chiếm ~48 MB trong Wasm Linear Memory (chưa kể bản gốc và bản đầu ra), nên xử lý tuần tự 1 ảnh/lần giúp giới hạn đỉnh RAM so với xử lý song song 10 ảnh cùng lúc. Ngoài ra, nếu chạy trên Main Thread sẽ làm đơ UI trong lúc nén; khi triển khai thực tế nên đẩy bước nén Wasm vào **Web Worker** (đổi lấy độ phức tạp triển khai).
5. **Hỏi:** *"Làm sao nhóm chắc chắn ảnh nén ở trình duyệt và ảnh nén ở server có chất lượng như nhau?"*
   - **Hướng trả lời:** Cả hai luồng chạy cùng phiên bản `@jsquash/jpeg`, cùng tệp `.wasm`, cùng đường `decode → encode` với `quality: 75`, và server tính `savedBytes` cùng mã băm `sha256` của từng tệp đầu ra ở cả hai luồng để kiểm chứng độ khớp.

---

## 10. Từ điển thuật ngữ nhanh & Tài liệu chính thức cần đối chiếu

### 10.1. Từ điển thuật ngữ

| Thuật ngữ | Giải thích ngắn gọn |
| --- | --- |
| **Baseline** | Phương án mốc dùng để so sánh (Luồng A: upload ảnh gốc → server Node.js nén Wasm). |
| **Wasm Linear Memory** | Khối bộ nhớ byte liên tục riêng của module WebAssembly, tách biệt với JS Heap. |
| **Pre-warm** | Nạp và khởi tạo sẵn module Wasm trước khi bấm giờ để tránh trộn chi phí khởi động lần đầu vào thời gian xử lý. |
| **Decode / Encode** | Giải mã tệp nén sang mảng pixel thô (RGBA) / Mã hóa mảng pixel thành tệp JPEG mới. |
| **Upload Payload** | Tổng số byte của phần thân (body) HTTP request gửi từ client lên server. |
| **End-to-End Latency** | Tổng độ trễ người dùng cảm nhận từ lúc bấm gửi đến lúc nhận xác nhận hoàn tất từ server. |
| **CDP (Chrome DevTools Protocol)** | Giao thức điều khiển trình duyệt Chromium từ bên ngoài, dùng để giả lập băng thông và độ trễ mạng bằng code. |
| **RTT (Round-Trip Time)** | Thời gian một gói tin đi từ client tới server và quay về (tham số `latency` trong CDP). |
| **Deterministic Output** | Cùng đầu vào + cùng cấu hình luôn cho ra đầu ra giống hệt nhau từng byte (cùng mã SHA-256). |
| **Median & Spread** | Trung vị (giá trị giữa sau khi sắp xếp) và độ phân tán (`min–max`, `range`) giúp đánh giá kết quả benchmark khách quan, ít bị nhiễu bởi outlier. |

### 10.2. Danh sách tài liệu chính thức (Official Sources cho Tiêu chí 5)

*(Khi trích dẫn bất kỳ thông tin nào về phiên bản, API hoặc trạng thái tính năng vào `REPORT.md`, thành viên phụ trách cần mở trực tiếp các trang chính thức dưới đây để xác minh thông số mới nhất và ghi rõ **ngày truy cập**.)*

- **WebAssembly Core Specification & Docs:** https://webassembly.org/ và https://developer.mozilla.org/en-US/docs/WebAssembly
- **jSquash (`@jsquash/jpeg`) Repository & Releases:** https://github.com/jamsinclair/jSquash
- **MozJPEG Repository:** https://github.com/mozilla/mozjpeg
- **Node.js Official Documentation & Releases:** https://nodejs.org/docs/latest/api/
- **MDN — `performance.now()`:** https://developer.mozilla.org/en-US/docs/Web/API/Performance/now
- **MDN — `FormData` & `multipart/form-data`:** https://developer.mozilla.org/en-US/docs/Web/API/FormData
- **MDN — `ImageData` & Pixel manipulation:** https://developer.mozilla.org/en-US/docs/Web/API/ImageData
- **MDN — Web Workers API:** https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API
- **Playwright Documentation (`CDPSession` & `setInputFiles`):** https://playwright.dev/docs/api/class-cdpsession
- **Chrome DevTools Protocol — `Network.emulateNetworkConditions`:** https://chromedevtools.github.io/devtools-protocol/tot/Network/#method-emulateNetworkConditions
- **Chrome for Developers — Memory Terminology (JS Heap vs. Native/Wasm Memory):** https://developer.chrome.com/docs/devtools/memory-problems/memory-101
