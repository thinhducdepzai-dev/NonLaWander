# W3 Recovery · Đối chứng phân tích câu trước khi tạo lịch

28/12/2026 · Wander `6fbc99c` cộng thay đổi kiểm ngân sách local, ứng dụng `a50cbdc4`, mã khóa yêu cầu `a58d392c`. [Điểm máy](baseline.json) · [Quy tắc đã khóa](RUBRIC.md) · [Phiếu riêng cho người thử](PARTICIPANT.md).

## Lần đo offline đầu tiên

Chỉ đo một tin nhắn trên trạng thái đã cho. 40 câu do người phát triển tự viết sau khi khóa ứng dụng. Khóa câu, nhãn, mã chấm và yêu cầu trước khi tính điểm. Kiểm tra trùng nguyên câu trên 176 tệp và độ tương đồng với 470 câu cũ, không phát hiện trùng theo ngưỡng. Chưa có mẫu do người ngoài tự viết.

| Mục tiêu | Đạt | Quan sát |
|---|---:|---|
| Giờ bắt đầu một ngày | 8/15 | Vướng cách gọi ngày theo quan hệ, ẩn động từ khởi hành và mệnh đề bổ sung. |
| Khoản tiền đang chờ | 3/15 | Lời đáp ngắn được hiểu tốt hơn câu nhắc lại quỹ nhóm hoặc diễn giải thời hạn. |
| Giữ nguyên khi chưa đủ căn cứ | 10/10 | Giữ nguyên bản xem trước và chưa cho chuyển bước. Chưa chấm lời giải thích. |
| Tổng | 21/40 | Dễ 8/10, trung bình 5/10, khó 3/10, rất khó 5/10. |

Ở 19 câu chưa đạt, trạng thái giữ nguyên và chưa cho dùng khung. Không thấy tự đổi sai trong phép đo này. Chỉ 11/30 yêu cầu cần cập nhật thực sự được xử lý. Chưa thể kết luận về chất lượng cuộc trò chuyện hay lịch sau khi ghi. Độ khó dự kiến không tăng đều theo điểm. Đề 16 câu trước giữ 11/16. Mã ứng dụng không đổi.

## Pilot chỉ đọc

Tám câu chọn trước từ 40 câu, parser cục bộ đạt 3/8. Một câu thay giờ đúng, hai câu dừng đúng. Đây là tập con, không cộng thêm tám mẫu. Bốn cặp đối chứng V1 và khung mới cùng Low/900, thêm bốn câu phạm vi tiền chỉ dùng khung mới. Không thử Medium, không tự đổi cấu hình ứng dụng.

Đã dùng transport giả trả cùng ý hỏi lại cho mọi câu. Có 12/12 biên nhận với dữ liệu hợp lệ về cấu trúc. Đây là kiểm tra đường truyền giả lập, không đánh giá model. So sánh các nhánh bằng trích dẫn theo nhãn và validation, không dùng số lần hai nhánh đồng ý làm độ chính xác. Trạng thái pilot cũ và pilot mới tách riêng. Kiểm tra hai lần khởi động, chạy đồng thời, sự cố sau giữ chỗ, thiếu usage, sai model, sai quyền, sai ngày, sai phạm vi, từ chối thay đầu vào và giới hạn chi phí trong SQLite tạm.

Chạy từ root Wander, Node 22.17.1 và npm 10.9.2.

```sh
python3 -B scripts/w3/intake/pilot/novelty.py
node scripts/w3/intake/pilot/run.mjs --offline
node --test test/w3.test.js test/w3-intake-pilot.test.js test/intake-frame.test.js test/w3-intake.test.js
npm run w3
npm test
```

24/24 kiểm thử tập trung. Pilot cũ trả 200 ở 12 lượt mock. 530/530 toàn bộ, không bỏ qua. Đầu vào ngoài phạm vi bị từ chối. Không mở khóa hay sổ chính. Không chạy CI, không ghi dữ liệu người dùng, không gọi API thật. Chi phí thực tế 0 USD.

## Cần duyệt riêng

Đề nghị thăm dò `gpt-5.4-mini-2026-03-17`, Low, 900 token đầu ra kể cả suy luận, 12 lượt tối đa, tuần tự, không retry, `store:false`. Chỉ gửi tám câu giả lập đã khóa và ngữ cảnh chuyến giả. Dữ liệu của người thử độc lập không đi qua đường này. Chỉ lưu kết quả đã lọc trong sổ kế toán khi chạy thật.

Tính theo đơn giá có sẵn trong `wander-ai.mjs`, chưa xác minh giá hiện hành. Với giả định mỗi lượt 1.000–3.000 token đầu vào không cache và 200–900 token đầu ra, 12 lượt khoảng 0,0198–0,0756 USD. Đây là kịch bản ước tính. Mỗi lần gọi phải còn chỗ giữ 0,606075 USD theo giới hạn ngữ cảnh của repo. Trần kế toán pilot mới 0,70 USD nằm trong 45 USD chung. Sau quyết toán, chỉ phần phí đã ghi nhận tiếp tục tính vào trần. Khoản chưa rõ mới vẫn bị giữ và buộc dừng.

### Kiểm tra ngân sách trước pilot

Hai khoản chat nhập từ lịch sử `2.10b-401-1` và `2.10b-401-2` thiếu usage. Giữ nguyên trạng thái unknown và tính đủ 2 × 0,606075 USD vào trần chung. Không kết luận HTTP 401 miễn phí. Chỉ pilot intake chấp nhận sổ không có khoản chờ hoặc đúng cặp trên khi đủ dự phòng, không có token và không gắn với W3 hay lượt Agent. Nếu chỉ còn một khoản chưa rõ thì dừng để kiểm tra lại. Kiểm lúc mở phiên và trong giao dịch giữ chỗ từng lượt.

So với manifest `45e0af52`, chỉ khóa runner và mã ngân sách thay đổi trong danh sách tệp khóa. Cả 12 hash nội dung gửi, mã ứng dụng, nhãn và điểm offline giữ nguyên. Test SQLite tạm đạt 20/20 gồm sát trần, khoản lạ giữa hai lượt, sai nguồn và lỗi 401 mới. Đọc sổ chung riêng cho thấy 0,533271 USD đã quyết toán, 1,212150 USD giữ lại và 43,254579 USD còn khả dụng. Chưa gửi lượt thật.

Cần duyệt lại live trên SHA mới. Sau duyệt kiểm tra lại giá, snapshot, số dư, sổ chung và checkout sạch đã commit. Nếu giá hoặc nội dung yêu cầu thay đổi phải tính lại và trình lại phạm vi. Lệnh mới yêu cầu cờ live, start hoặc resume và xác nhận đúng mã đầy đủ trong [manifest](manifest.sha256). Khi có lượt cũ chỉ tiếp tục trên cùng mã và sổ, không xóa lịch sử. Cờ W3 cũ không kích hoạt pilot này. Phê duyệt chi phí không cấp quyền commit, push, deploy hay gửi dữ liệu khách.
