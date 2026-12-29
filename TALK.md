# Video trình bày D5

- **Link video:** https://drive.google.com/file/d/17K-VBfAz_X2B5n5-ucnOvZHMn-k2ZOEG/view?usp=sharing (`wasm_seminar.mp4`, chia sẻ công khai không cần đăng nhập)
- **Thời lượng:** `07:58` *(đạt giới hạn tối đa `08:00` của rubric)*
- **Slide & kịch bản:** [`slides.pdf`](slides.pdf) (8 trang, khổ 16:9) · [`docs/kich-ban-thuyet-trinh-d5.md`](docs/kich-ban-thuyet-trinh-d5.md)
- **Mốc xuất hiện của từng thành viên:**
  - `00:00 – 00:39` — **Phạm An Ninh (23120314):** Mở đầu, giới thiệu nhóm và câu hỏi nghiên cứu (Slide 1).
  - `00:39 – 02:36` — **Nguyễn Nhật Duy (23120244):** Baseline, thay đổi, 6 yếu tố giữ cố định, bộ ảnh chuẩn `dataset/` và kiểm chứng SHA-256 (Slide 2–3).
  - `02:36 – 04:56` — **Huỳnh Đăng Khoa (23120285):** Minh họa chạy `npm run measure` / log nguồn và kết quả chính `20 Mbps` vs `100 Mbps` kèm đơn vị & độ phân tán (Slide 4–5).
  - `04:56 – 07:58` — **Phạm An Ninh (23120314):** Đối chiếu chạy lại độc lập trên Windows, chi phí đánh đổi, 5 giới hạn thực nghiệm, khuyến nghị chốt bài và nguồn đối chiếu (Slide 6–8).

## Dàn ý slide (`slides.pdf`)

1. Trang bìa & Câu hỏi nghiên cứu (Slide 1).
2. Baseline, thay đổi & 6 yếu tố giữ cố định (Slide 2).
3. Bộ ảnh chuẩn (`49,61 MB`), giả lập mạng CDP & kiểm chứng đầu ra `sha256` (Slide 3).
4. Minh họa thực thi `npm run measure` & log nguồn `results/reported-benchmark.json` (Slide 4).
5. Kết quả chính có đơn vị (`MB`, `ms`), độ phân tán `[min, max]` và biểu đồ giải phẫu độ trễ (Slide 5).
6. Chạy lại độc lập (`run-20261225-063217.json`) & 4 nhóm chi phí đánh đổi (Slide 6).
7. 5 giới hạn của phép đo & khuyến nghị khi nào nên dùng / nên tránh (Slide 7).
8. Chạy lại trong 1 lệnh & danh sách nguồn chính thức kèm ngày truy cập (Slide 8).

## Kiểm tra trước khi nộp

- [x] Cả ba thành viên đều trình bày một phần (Ninh `00:00–00:39` & `04:56–07:58`, Duy `00:39–02:36`, Khoa `02:36–04:56`).
- [x] Video dài tối đa 8 phút (`07:58`), mở đầu bằng câu hỏi, cho thấy phép đo / log thực tế và kết thúc bằng khuyến nghị.
- [x] Số đo chính có đơn vị và độ phân tán, đọc rõ trên slide. Các số đo trên `slides.pdf` sinh trực tiếp từ log trong `results/`.
- [x] Đã xuất `slides.pdf` ở thư mục gốc.
- [x] Người có link mở được video từ cửa sổ trình duyệt riêng tư (đã kiểm tra không đăng nhập bằng Chromium headless / Playwright: `HTTP 200`, hiển thị tệp `wasm_seminar.mp4`).
