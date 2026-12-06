# Baseline 2.6 · NonLa Wander

Đo trước redesign trên commit `fc1f44c07917da291ff3bfdc86b379f085f1d99e`. Máy Apple M1, 8 GiB RAM, macOS 27.0.1 (26A434), arm64. Node.js 22.17.1, npm 10.9.2, Python 3.13.5, Playwright 1.56.0 và Google Chrome headless 158.0.8127.108. Viewport 1440 × 900 CSS px, density 1, reduced motion bật.

## Cách đo

- Máy chủ Wander chạy trên loopback với cổng riêng và SQLite mới trong thư mục tạm. Library dùng dữ liệu demo. Mỗi lượt dùng browser context mới, giữ tiến trình Chrome và máy chủ. Chạy một lượt làm nóng rồi lấy 5 lượt theo thứ tự Library → bản đồ → Agent.
- **Library** đo từ navigation start khi mở trực tiếp `/#library` đến frame đầu có ô tìm và liên kết địa điểm nhìn thấy, với 11 thẻ địa điểm. Sau mốc này, nhập `ca phe dinh` để chuẩn bị ca bản đồ.
- **Ghim** đo từ click Bản đồ đến frame đầu có ghim Cà phê Đinh nhìn thấy, có thể focus và nhận được con trỏ. Sau hai mốc bản đồ, bấm ghim để xác nhận mở đúng thẻ xem nhanh.
- **Nền bản đồ** dùng cùng mốc click, đo đến frame cả 15 tile đầu có trạng thái đã tải. Playwright trả tile PNG 1×1 cục bộ. Trình duyệt giữ mỗi yêu cầu tile thêm 150 ms để kiểm tra mốc ghim độc lập với nền. Số này đo đường tải và hiển thị tile thử dưới độ trễ cố định. Độ trễ mạng và kích thước tile OpenStreetMap ngoài thực tế chưa được đo.
- **Agent** đo từ submit trong Hỏi ý kiến AI đến frame đầu có nút **Chọn Cà phê Đinh** dùng được cho mục đầu của phương án ba mục. Chuyến mới ngày 18/12/2026, 08:00–23:00 giờ Hà Nội, lịch nháp trống. Yêu cầu “Xếp Cà phê Đinh 14–15h → Chụp ảnh lúc 16h → Phở lúc 19h, 200–300k/người”. Việc chuẩn bị chuyến, chọn model và các lượt chọn sau câu trả lời đầu nằm ngoài phép đo. Nháp giữ nguyên sau phản hồi.

Agent chạy qua endpoint thực với `NONLA_LLM_MODE=mock` và mock mặc định của Wander. Mỗi lượt có một request model mock. Sổ ghi sáu lượt kể cả làm nóng, chi phí 0 USD. Chrome chặn tài nguyên ngoài app và thay tile bằng fixture. Độ trễ model live và mobile chưa được đo. Các mốc dùng đồng hồ trình duyệt với kiểm tra ở từng frame. Bộ nhớ đệm đĩa của hệ điều hành có thể còn ấm giữa các lượt.

## Kết quả

Đơn vị ms, làm tròn đến 0,1 ms.

| Lượt | Library dùng được | Ghim tương tác được | Nền tile thử tải xong | Agent có lựa chọn đầu |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 192,2 | 106,7 | 279,1 | 33,2 |
| 2 | 177,6 | 91,4 | 263,1 | 47,8 |
| 3 | 166,7 | 103,4 | 280,0 | 33,5 |
| 4 | 162,8 | 106,3 | 280,1 | 33,7 |
| 5 | 145,9 | 106,8 | 280,1 | 34,8 |
| Trung vị | 166,7 | 106,3 | 280,0 | 33,7 |
| Min–max | 145,9–192,2 | 91,4–106,8 | 263,1–280,1 | 33,2–47,8 |

Nền tile thử là mốc lâu nhất với độ trễ giả lập cố định. Trong cả năm lượt, ghim sẵn sàng trước nền khoảng 172–177 ms. Mở thẳng Library là mốc lâu nhất trong các thao tác không chờ tile thử, với biên độ 46,3 ms. Ca này chưa tách thời gian khởi động tài nguyên trang khỏi thời gian dựng danh sách.

## Chạy lại

Từ thư mục gốc Wander, cài npm dependencies và Playwright như CI. Dùng Chrome cùng phiên bản để so sánh với bảng.

```sh
npm ci
python -m pip install playwright==1.56.0
CHROMIUM_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' python scripts/benchmark-26.py --runs 5
```

Có thể dùng Chromium do Playwright cài trên máy khác bằng cách chạy `python -m playwright install chromium` rồi chạy benchmark không truyền `CHROMIUM_PATH`. JSON ghi phiên bản trình duyệt, số lượt và từng mẫu. Script tự dọn SQLite thử.
