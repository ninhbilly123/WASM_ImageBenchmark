# Kết quả đo

Thư mục này lưu lệnh đã chạy và đầu ra thô của từng lượt dùng trong báo cáo hoặc slide.

- Ghi lệnh đo và điều kiện áp dụng để người khác chạy lại được.
- Giữ số liệu từng lượt cùng đơn vị đo. Báo cáo ít nhất 5 lượt, trung vị và độ phân tán theo rubric.
- Lưu đầu ra tổng hợp có các số đưa vào báo cáo và slide, kể cả trung vị, độ phân tán và chênh lệch được trích dẫn. Ghi tên tệp hoặc mã lượt để đối chiếu với các log thô nguồn.

## Bộ log chính thức (`REPORT.md` và `slides.pdf`)

- **Tệp chính thức:** [`reported-benchmark.json`](reported-benchmark.json) (trùng từng byte với log thô nguồn [`runs/run-20261225-032453.json`](runs/run-20261225-032453.json)).
- **Lệnh đã chạy:** `npm run measure -- --profiles controlled-20mbps,fast-100mbps --save-reported`
- **Cấu hình:** 5 cặp xen kẽ (`server → browser` / `browser → server`) cho mỗi cấu hình mạng (`controlled-20mbps`: 20 Mbps up/down, RTT 40 ms; `fast-100mbps`: 100 Mbps up/down, RTT 5 ms) trên lô 10 ảnh JPEG cố định (`49.612.481` byte).
- **Chạy lại an toàn:** Lệnh `npm run measure` mặc định chỉ tạo tệp mới trong `results/runs/` và không ghi đè `reported-benchmark.json`.

## Log kiểm thử nhanh (smoke test — không dùng trong báo cáo)

- [`runs/run-20261225-031631.json`](runs/run-20261225-031631.json) — 1 cặp trên `controlled-20mbps` (Việc 3).
- [`runs/run-20261225-031735.json`](runs/run-20261225-031735.json) — 1 cặp trên `fast-100mbps` (Việc 3).

## Log chạy lại độc lập từ bản clone mới (Việc 6)

- [`runs/run-20261225-063217.json`](runs/run-20261225-063217.json) — 5 cặp trên `controlled-20mbps`, máy Windows `10.0.26300` (`i5-12500H`, Node `v24.11.1`, Chromium `161.0.8219.4`), lệnh `npm run measure -- --profiles controlled-20mbps`, khớp `sha256` 5/5 cặp.
