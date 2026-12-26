# Đánh giá Agent qua hành trình

Phép đo ngày 26/12/2026 trên Wander `24ecf00` cộng thay đổi local. Chỉ dùng Demo, không gửi yêu cầu đến nhà cung cấp. Dùng dữ liệu thật của gói thử D13, chuyến giả trong trình duyệt riêng. Các chuyến đã có ngày và giờ. Bộ này chưa đo bước tạo tài khoản, mở chuyến từ Home hay chọn ngày qua chat.

## Cách đọc kết quả

| Chỉ số | Trước sửa | Sau sửa cùng đề | Giữ riêng, lần đầu |
|---|---:|---:|---:|
| Hoàn thành trọn hội thoại | 17/22 | 22/22 | 8/8 |
| Ý định qua hành vi | 35/42 | 42/42 | 14/14 |
| Đúng đối tượng | 26/29 | 29/29 | 11/11 |
| Trả lời có căn cứ | 8/13 | 13/13 | 6/6 |
| URL đúng chi nhánh và phạm vi yêu cầu | 1/5 | 5/5 | 3/3 |
| Đúng lệnh, tải lại và Hoàn tác | 6/7 | 7/7 | 3/3 |
| Giữ bản chốt và chuyến khác | 42/42 | 42/42 | 14/14 |
| F1 của tập ID thẻ | 0,968 | 1 | 1 |
| P95 mỗi tin chính ở 1440 px | 125 ms | 160 ms | 174 ms |

Đây là ba lần chạy với [cùng cách chấm v1.2](rubric.md). Đề do người sửa tự soạn trước khi chạy. 8 ca giữ riêng chưa được chạy trong lúc sửa 22 ca, người sửa vẫn biết đề. Có kiểm trùng câu sau chuẩn hóa với W3 và Intent A/B, chưa loại hết trùng ý. Cả 30 ca từ đây dùng cho hồi quy. Không dùng tỷ lệ này để dự đoán chất lượng LLM hay tỷ lệ thành công ngoài thực tế.

- **Đơn vị chấm.** “So sánh hai điểm cuối” rồi “gửi link điểm thứ hai” là một mục tiêu. Nếu câu đầu đúng nhưng link trỏ nhầm chi nhánh, cả hành trình trượt. Một lỗi có thể làm giảm nhiều chỉ số. Đếm riêng trả lời sai và tự ý ghi. Ca bỏ sót lệnh vẫn trượt dù lịch còn nguyên.
- **Bằng chứng.** Kiểm tra câu trả lời, nhãn biểu mẫu, thẻ, lệnh đã duyệt, dữ liệu lưu và biên nhận. Phân biệt ngày dữ liệu bản đồ với ngày đối chiếu nguồn. URL được so với dữ liệu đã khóa, không truy cập web. Phép chấm tự động chỉ kiểm các thuộc tính đã gắn nhãn, có thể bỏ sót phát biểu bịa ngoài phạm vi đó.
- **Độ phủ.** F1 thẻ là 2 lần số ID đúng chia tổng số ID trả về và số ID kỳ vọng. Chấm thứ tự riêng ở 2 ca ưu tiên. Chưa đo F1 trường ý định của LLM. P95 là thời gian mà ít nhất 95% lượt chính đã có phản hồi lưu, gồm thao tác trình duyệt, không gồm các bước kiểm tra Undo. Chênh lệch vài chục ms ở mẫu nhỏ chưa đủ kết luận về hiệu năng.
- **Phát hiện ngoài đề.** Sau khi hỏi giá điểm thứ hai trong cặp cuối, “xóa điểm thứ hai” đã xóa lượt thứ hai của cả lịch trong sandbox auto. Sửa bằng cách đối chiếu Visit ID ở cả hai thứ tự, hỏi lại khi khác. Thử thêm đổi quyền ở tab khác trong lúc chờ trả lời giờ. Các ca này tách khỏi mẫu đã khóa.
- **Chạy cuối.** Trên cả 1440 và 390 px, mỗi lần đạt 30/30 hội thoại, 56/56 hành vi, 40/40 tham chiếu, 19/19 câu có căn cứ, 8/8 URL, 2/2 xếp hạng, 10/10 lệnh và Hoàn tác. P95 lần lượt 120 và 122 ms. Hai kích thước dùng lại cùng đề. Không thấy ghi sai trong 56 bước chính của mỗi lần.

## Chạy lại

Dùng Node 22.17.1 từ root Wander, có Playwright cho Node và Chromium cục bộ. Lần đo dùng Playwright 1.62.1 và Chrome đã cài. Nếu Playwright nằm ngoài repo, đặt NODE_PATH trỏ đến thư mục node_modules chứa nó. Bỏ CHROME_CHANNEL nếu dùng Chromium do Playwright quản lý.

```sh
node --test test/w3-journeys.test.js
CHROME_CHANNEL=chrome node scripts/w3/journeys/run.mjs all 1440
CHROME_CHANNEL=chrome node scripts/w3/journeys/run.mjs all 390
```

Dùng `dev` hoặc `blind` thay `all` để chạy riêng. Runner kiểm [khóa](locked.sha256), chỉ cho trình duyệt kết nối localhost, in JSON ra stdout và trả exit code khác 0 khi có lỗi. Cần phân biệt kết quả có ca trượt với chạy dở do lỗi môi trường. Khóa v1.2 có SHA-256 `1065da05c1c3cac29ab5bbed6089f615b809eca44928632f4e73275cb7d9a898`. Không ghi đè đề sau khi xem lỗi.

## Bước kiểm chứng tiếp

Thu câu do người khác tự diễn đạt trên chuyến mới, gồm chọn ngày, đổi ý giữa chừng, tên trùng, thay đổi sau khi xem phương án và yêu cầu ngoài dữ liệu. Chấm thủ công trước khi xem kết quả máy. Dùng cùng lịch và dữ liệu để so Demo với Low và Medium khi được duyệt. Báo riêng số lượt đến model, qua validator, cần luật dự phòng, sai quyền, số lần khách phải sửa tay, thời gian và chi phí trên mỗi chuyến hoàn thành. Một lần ghi sai cũng đủ để giữ đóng quyền tự ghi ở luồng đó.
