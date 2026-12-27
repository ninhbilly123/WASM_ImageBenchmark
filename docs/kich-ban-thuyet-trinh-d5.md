# Kịch bản thuyết trình & Quay video — Seminar D5

- **Mục tiêu thời lượng:** **7 phút 15 giây – 7 phút 40 giây** *(trần rubric: **8 phút 00 giây**; tốc độ đọc tự nhiên ~145–155 từ/phút, tổng lời thoại ~1.100 từ).*
- **Độ khớp số liệu:** Mọi con số khớp trực tiếp với [`slides.pdf`](../slides.pdf), [`REPORT.md`](../REPORT.md), [`results/reported-benchmark.json`](../results/reported-benchmark.json) và [`results/runs/run-20261225-063217.json`](../results/runs/run-20261225-063217.json).
- **Phân công 3 thành viên (100% thành viên đều trình bày):**
  - **Phạm An Ninh (23120314):** Slide 1 (`00:00–00:50`) & Slide 6–8 (`05:25–07:35`) — ~3 phút 00 giây.
  - **Nguyễn Nhật Duy (23120244):** Slide 2–3 (`00:50–02:55`) — ~2 phút 05 giây.
  - **Huỳnh Đăng Khoa (23120285):** Slide 4–5 (`02:55–05:25`) — ~2 phút 30 giây.

---

## Phần 1 — Mở đầu & Câu hỏi nghiên cứu · Phạm An Ninh (`00:00 – 00:50`)

### Slide 1 · Trang bìa & Câu hỏi nghiên cứu (`00:00 – 00:50` · ~50 giây)

> *[Hiển thị Slide 1]*
>
> Xin chào thầy và các bạn. Nhóm em gồm Nguyễn Nhật Duy, Huỳnh Đăng Khoa và em là Phạm An Ninh, trình bày nghiên cứu seminar **D5** về nén ảnh bằng WebAssembly trên thiết bị người dùng.
>
> Câu hỏi nghiên cứu của nhóm là: *Với một lô cố định 10 ảnh JPEG độ phân giải cao khoảng 50 MB, dung lượng tải lên theo MB và độ trễ từ lúc bấm gửi đến khi máy chủ xác nhận theo ms thay đổi thế nào khi chạy cùng pipeline nén WebAssembly trên trình duyệt trước upload thay vì trên máy chủ Node.js sau upload, dưới điều kiện mạng kiểm soát?*
>
> Ở mạng 20 Mbps, nén trên trình duyệt giảm cố định **85,41%** dung lượng tải lên (49,61 xuống 7,24 MB) và giảm **53,23%** độ trễ đầu-cuối (33,9 xuống 15,8 giây). Mời bạn Duy trình bày thiết kế hai luồng.

---

## Phần 2 — Phương pháp & Thiết kế thực nghiệm · Nguyễn Nhật Duy (`00:50 – 02:55`)

### Slide 2 · Baseline, Thay đổi & Các yếu tố giữ cố định (`00:50 – 02:00` · ~1 phút 10 giây)

> *[Chuyển sang Slide 2]*
>
> Cảm ơn Ninh. Nhóm thiết kế hai luồng đối xứng để chỉ thay đổi duy nhất **vị trí chạy bước nén Wasm**:
>
> Ở **Baseline (`server`)**, trình duyệt gửi nguyên 10 JPEG gốc nặng 49,61 MB lên máy chủ Node.js; máy chủ nén Wasm, ghi đủ 10 tệp xuống đĩa rồi trả 200 OK JSON. Ở luồng **Thay đổi (`browser`)**, trình duyệt nén trước bằng chính pipeline đó, gửi 7,24 MB lên server để lưu và xác nhận 200 OK.
>
> Nhóm giữ cố định **6 yếu tố**: cùng `@jsquash/jpeg@1.6.0` trong `shared/codec.js` và hai tệp `.wasm` (417.994 byte); cùng đường `decode` sang `encode` ở `quality: 75` (không dùng `createImageBitmap` hay `<canvas>`); nén tuần tự `concurrency = 1` theo thứ tự `01.jpg` đến `10.jpg`; pre-warm đối xứng bằng `initCodec()` trước khi bấm giờ; cùng đóng gói 1 request `multipart/form-data`; và cùng mốc xác nhận khi server lưu đủ 10 tệp kèm SHA-256.

### Slide 3 · Bộ ảnh chuẩn, Giả lập mạng CDP & Kiểm chứng đầu ra (`02:00 – 02:55` · ~55 giây)

> *[Chuyển sang Slide 3]*
>
> Bộ ảnh gồm **10 JPEG** độ phân giải cao từ Wikimedia Commons (Creative Commons và Public Domain), tổng đúng **49.612.481 byte** (**49,61 MB**), lưu nguồn, kích thước và SHA-256 trong `dataset/manifest.json`.
>
> Mạng được giả lập bằng code qua CDP (`Network.emulateNetworkConditions`) ở hai cấu hình: **20 Mbps** (2,5 MB/s, RTT 40 ms) và **100 Mbps** (12,5 MB/s, RTT 5 ms).
>
> Mỗi cấu hình chạy **5 cặp xen kẽ** (`server → browser` ở cặp lẻ, `browser → server` ở cặp chẵn) để triệt tiêu nhiễu nhiệt CPU, báo cáo **trung vị** và khoảng `[min, max]`. Đầu ra của cả **5/5 cặp** đạt đúng **7.242.131 byte** và **khớp từng bit SHA-256**, đảm bảo chất lượng giống hệt nhau. Mời bạn Khoa trình bày demo và kết quả.

---

## Phần 3 — Minh họa chạy đo & Kết quả chính · Huỳnh Đăng Khoa (`02:55 – 05:25`)

### Slide 4 · Minh họa thực thi `npm run measure` & Log nguồn (`02:55 – 04:00` · ~1 phút 05 giây)

> *[Chuyển sang Slide 4 — Chèn 25–30 giây cảnh quay màn hình `npm run measure -- --headed --pairs 1` (tua 2× đoạn chờ upload/nén) + mở nhanh `results/reported-benchmark.json`]*
>
> Cảm ơn Duy. Phép đo chạy tự động bằng một lệnh `npm run measure`: script kiểm tra SHA-256 bộ ảnh, tự bật máy chủ Node.js đã pre-warm Wasm, mở Chromium qua Playwright, áp giới hạn mạng CDP rồi bấm chạy từng cặp.
>
> Trên màn hình là chế độ `--headed` minh họa trình duyệt tự nạp 10 ảnh, chuyển đổi giữa hai luồng và ghi log thô vào tệp mới theo timestamp trong `results/runs/` để không ghi đè bộ log chính thức `results/reported-benchmark.json`.
>
> Trước khi đo chính thức, nhóm đã kiểm chứng bộ đếm byte khớp từng byte trên ảnh `01.jpg`, xác nhận vượt 250 MB trả HTTP 413, và thay `Response.formData()` tốn 297,7 ms bằng parser không sao chép chỉ mất 11,3 ms cho 50 MB.

### Slide 5 · Kết quả chính (`20 Mbps` vs `100 Mbps`) (`04:00 – 05:25` · ~1 phút 25 giây)

> *[Chuyển sang Slide 5]*
>
> Đây là kết quả chính thức đo trên Linux Core i7-12650H, RAM 16,44 GB, Node.js 22 và Chromium 161, trích từ `results/reported-benchmark.json`.
>
> Về **dung lượng tải lên**, ở cả hai mạng, `server` luôn là **49,61 MB** và `browser` luôn là **7,24 MB** (biên độ 0) — giảm cố định **42,37 MB**, tức **85,41%**.
>
> Về **độ trễ đầu-cuối**, biểu đồ cột chồng cho thấy rõ hai thành phần:
> - Ở **20 Mbps**, trung vị `server` là **33.864,5 ms** `[33.479,2, 34.045,8]` còn `browser` là **15.838,1 ms** `[15.547,9, 16.286,5]` — giảm **18.026,4 ms** (**53,23%**). Phần truyền mạng giảm từ ~20,4 giây xuống ~3,0 giây, trong khi nén Wasm hai bên gần ngang nhau quanh 12,8–13,5 giây và ghi đĩa chỉ 4–6 ms.
> - Lên **100 Mbps**, thời gian nén Wasm (~12,5–13,6 giây) không đổi và chiếm 76–95% tổng thời gian, còn phần tiết kiệm truyền mạng co lại chỉ còn ~3,6 giây. Do đó trung vị giảm từ **17.820,1 ms** xuống **13.130,0 ms** — chênh lệch thu hẹp còn **−4.690,1 ms** (**−26,32%**). Mời bạn Ninh tiếp tục phần chạy lại và khuyến nghị.

---

## Phần 4 — Chạy lại độc lập, Chi phí, Giới hạn & Khuyến nghị · Phạm An Ninh (`05:25 – 07:35`)

### Slide 6 · Chạy lại độc lập & Chi phí đánh đổi (`05:25 – 06:25` · ~1 phút 00 giây)

> *[Chuyển sang Slide 6]*
>
> Cảm ơn Khoa. Nhóm đã clone mới từ GitHub trên máy khác chạy Windows, Core i5-12500H, Node.js 24 và đo lại 20 Mbps (`run-20261225-063217.json`). Dung lượng tải lên khớp tuyệt đối **49,61 xuống 7,24 MB** và khớp SHA-256 5/5 cặp. Độ trễ vẫn giảm **15,3 giây** (từ 84,2 xuống 68,8 giây, **−18,23%**), nhưng thời gian nén tăng vọt lên 45,8–69,7 giây do tải nền và giảm xung nhiệt — cho thấy tốc độ thực tế rất nhạy với CPU máy khách.
>
> Về chi phí đánh đổi: trình duyệt phải tải thêm **417.994 byte** `.wasm` (pre-warm 21–80 ms), tốn CPU, pin và hàng chục MB Wasm Linear Memory khi giải mã RGBA, có nguy cơ khóa giao diện nếu chạy main thread. Về độ phủ trình duyệt, WebAssembly cốt lõi là *Baseline Widely available* từ 10/2017 (MDN), nhưng mở rộng đa luồng với `SharedArrayBuffer` cần HTTPS và *cross-origin isolation*.

### Slide 7 · Giới hạn thực nghiệm & Khuyến nghị chốt bài (`06:25 – 07:25` · ~1 phút 00 giây)

> *[Chuyển sang Slide 7]*
>
> Phép đo có 5 giới hạn: trình duyệt và Node.js chạy trên cùng một máy nên chia sẻ CPU; nén chạy trên luồng chính chưa tách Web Worker; chưa so với thư viện native server như `sharp` để giữ một biến độc lập; CDP chưa mô phỏng jitter hay mất gói; và độ trễ nhạy với tải nền, nhiệt độ máy khách.
>
> Khuyến nghị chốt bài của nhóm:
> - **Nên nén Wasm ở trình duyệt** khi upload lô ảnh JPEG lớn trên mạng yếu hoặc di động từ 20 Mbps trở xuống, hoặc muốn cắt mạnh băng thông vào và tải CPU nén cho máy chủ — và nên đẩy vào Web Worker ở sản phẩm thật.
> - **Nên tránh** khi mạng rất nhanh từ 100 Mbps trở lên kèm thiết bị khách yếu hơn server, thiết bị ít RAM, ứng dụng cần giữ nguyên ảnh gốc/EXIF, hoặc server đã có pipeline native `sharp`/`libvips` bất đồng bộ.

### Slide 8 · Tái lập & Nguồn chính thức (`07:25 – 07:35` · ~10 giây)

> *[Chuyển sang Slide 8]*
>
> Toàn bộ mã nguồn, bộ ảnh, lệnh tái lập `npm run measure`, báo cáo 3 trang và nguồn chính thức đều công khai trên GitHub. Cảm ơn thầy và các bạn đã lắng nghe!

---

## Phụ lục A — Hướng dẫn quay & ghép video (cho Khoa & Ninh)

1. **Quay màn hình demo cho Slide 4 (Khoa):**
   - Chạy lệnh:
     ```sh
     npm run measure -- --headed --pairs 1
     ```
   - Quay khung terminal + cửa sổ Chromium (~1 phút thực tế), tua nhanh 2× ở đoạn đang chờ upload/nén để ghép gọn vào **25–30 giây** phần Slide 4; giữ tốc độ 1× ở lúc in bảng kết quả và mở nhanh `results/reported-benchmark.json`.
2. **Kiểm tra trước khi xuất video cuối:**
   - Tổng thời lượng **$\le 8$ phút 00 giây** (mục tiêu `7:15 – 7:45`).
   - Âm lượng 3 người cân bằng, số liệu trên Slide 5 & Slide 6 rõ nét ở `1080p`.
   - Upload YouTube **Unlisted** (hoặc Google Drive *Anyone with the link*), **mở thử trong cửa sổ trình duyệt ẩn danh**, rồi điền chính xác mốc `mm:ss` vào [`TALK.md`](../TALK.md) và [`SELF_ASSESSMENT_REPORT.md`](../SELF_ASSESSMENT_REPORT.md).

---

## Phụ lục B — 5 câu hỏi vấn đáp Q&A thường gặp (chuẩn bị nếu thuyết trình trực tiếp)

1. **Tại sao lên mạng 100 Mbps rồi mà `browser` vẫn nhanh hơn `server`?**
   - Vì cắt `42,37 MB` ở `100 Mbps` (`12,5 MB/s`) vẫn tiết kiệm `~3,6 giây` truyền mạng, đồng thời cả hai luồng chạy trên cùng một CPU `i7` (Chromium 161 nén nhanh hơn Node 22 khoảng `~1,1 giây`). Ngoài thực tế, nếu máy khách nén chậm hơn server quá `3,6 giây`, `browser` sẽ đảo chiều thành chậm hơn.
2. **Tại sao không dùng `sharp` (native) trên server cho thực tế hơn?**
   - Để giữ đúng Tiêu chí 1 (*thay đổi duy nhất 1 biến*): so sánh vị trí chạy của **cùng một pipeline WebAssembly**. Dùng `sharp` sẽ thay đổi đồng thời vị trí chạy lẫn codec; nhóm đã nêu rõ ở mục *Giới hạn*.
3. **Tại sao không dùng `<canvas>.toBlob()` trên trình duyệt?**
   - `<canvas>` dùng encoder riêng của từng trình duyệt (Skia/libjpeg-turbo), tạo dung lượng và chất lượng khác MozJPEG trên server $\rightarrow$ không khớp `sha256`.
4. **Sao thời gian nén trên máy Windows chạy lại (63–65 s) chậm gấp ~5 lần máy Linux (12,8–13,5 s)?**
   - Khác CPU (`i5-12500H` vs `i7-12650H`), hệ điều hành, tải nền và giảm xung nhiệt (*thermal throttling*, biên độ `45,8–69,7 s`). Tuy nhiên, payload giảm (`-42,37 MB`, khớp 100% SHA-256) và phần tiết kiệm truyền mạng (`~15–18 s` ở `20 Mbps`) vẫn nhất quán.
5. **Nếu nén trên main thread mất ~12,8 s thì UI có bị đơ không?**
   - Có. Nhóm giữ main thread để đồng bộ thiết lập `concurrency = 1` và tránh overhead `postMessage`, đồng thời khuyến nghị tách sang **Web Worker** (dùng *Transferable Objects*) khi triển khai thực tế.
