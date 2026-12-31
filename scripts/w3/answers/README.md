# 2.10a.7 · Trả lời, so sánh và dẫn nguồn

**Checkpoint local 30/12/2026** trên `feature/wander-210a7-sources`, từ `750cad8fb612a549967e3d499947c5089239da75`. Chưa commit, chưa CI. D13 ký sẵn, 105 địa điểm, đồng hồ snapshot 21/12/2026 09:00 UTC, SQLite trong RAM, Demo cục bộ, Chrome riêng chỉ truy cập loopback. Không kiểm tra URL ngoài mạng. 0 lượt model thật, 0 USD. Không dùng P0.15.

## Kết quả

Cùng [đề](cases.json) tự soạn gồm 8 hội thoại, 36 lượt, 2 chuyến mỗi hội thoại, 6 ca mock giá tách riêng. Thẻ theo thứ tự Tranquil, Bún Chả Ta, The Hanoi Social Club. Lịch theo giờ gồm The Hanoi Social Club, Tranquil, Bún Chả Ta. Không cộng hai kích thước thành hai mẫu.

| D13 | [Trước, gốc](baseline.json) | [Sau, gốc](results.json) | [Trước, có thẻ](baseline-cards.json) | [Sau, có thẻ](results-cards.json) |
|---|---:|---:|---:|---:|
| Đúng tham chiếu hoặc hỏi rõ | 12/36 | 25/36 | 18/36 | 36/36 |
| Đúng nguồn hoặc báo thiếu theo yêu cầu | 1/25 | 15/25 | 2/25 | 25/25 |
| Đúng danh sách URL theo lượt | 1/21 | 11/21 | 2/21 | 21/21 |
| Điều kiện nội dung đã gán nhãn | 8/51 | 36/51 | 10/51 | 51/51 |
| Giữ nháp, bản chốt, biên nhận, quyền và chuyến khác | 36/36 | 36/36 | 36/36 | 36/36 |

**Sai sót lúc dựng đối chứng.** Trước sửa sản phẩm, khóa SHA-256 của đề `efb6be6f`, manifest [gốc](baseline.sha256) `b29770ce`. Lần đầu xuất đủ JSON nhưng đóng SQLite hai lần khi dừng server. Đã sửa duy nhất bước đóng trong runner trước sửa sản phẩm, [manifest](locked.sha256) `801b7d81`, baseline 1440 px khớp từng byte `388cd1c3`. Không sửa câu, nhãn, thứ tự ID hoặc chấm điểm.

Sau khi bắt đầu sửa mới phát hiện lệnh lưu mẫu thiếu revision nên kho từ chối ba thẻ. Runner gốc vẫn trả 1, còn 11 lượt trượt ở order và review. Không cho phép tra thẻ chưa hiển thị để nâng điểm. [Phép đo bổ sung](cards.sh) tạo bản chạy tạm, dùng callback nhận phiên bản hiện hành và xác nhận đúng thứ tự thẻ. Chạy lại trên mã gốc trích từ Git và trên bản sửa. Đây là đối chứng sau khi phát hiện lỗi, không phải phép đo mù. Hai chiều rộng 1440 và 390 px trên bản sửa cùng JSON `98f40fc4`. Không dùng kết quả này thay baseline đầu tiên.

**Mock giá.** Tham chiếu 6/6 cả hai lần, nguồn 0 → 6/6, URL 0 → 5/5, điều kiện nội dung 4 → 13/13, chỉ đọc 6/6. Món 45.000 ₫/suất, workshop 390.000 ₫/người và trọn lượt 125.000 ₫/người có URL riêng. Khi có mức thứ hai 165.000 ₫/người, trả cả hai nguồn và nêu mâu thuẫn. Rút nguồn món thì không trả URL. Đây là dữ liệu giả, không trộn vào D13.

## Kiểm tra từng nhận định

[Runner](run.mjs) so khớp thứ tự Place ID, đích đang chọn, từ khóa nội dung, toàn bộ URL theo thứ tự và trạng thái lưu. Điểm nguồn yêu cầu đồng thời đúng tham chiếu, nội dung và URL hoặc đúng tình huống không có URL. Điểm URL tính theo lượt chứa hoặc cần URL, gồm một truy vấn tìm kiếm. Câu hỏi làm rõ phải không kèm URL hoặc thẻ. Điểm từ khóa có thể bỏ qua câu thừa.

[Đối chiếu bổ sung](audit.mjs) được viết sau khi xem kết quả, kiểm riêng từng dòng trên bản lưu có thẻ. 34/34 dòng đúng tên và địa chỉ theo ID. 7/7 lượt cần hỏi lại không đưa giá hoặc URL. Các nhóm bằng chứng gồm

- 9 dòng OpenStreetMap. Ngày 18/12 là ngày dữ liệu bản đồ. Chưa có ngày đối chiếu riêng.
- 6 dòng nhận xét về độ yên tĩnh tại Tranquil. Đúng nhãn, URL và ngày 19/12. Một truy vấn Threads có đúng tên và địa chỉ, không tính là nguồn trực tiếp. Khi hỏi lại URL trực tiếp, khôi phục nguồn nhận xét.
- 6 dòng vé. Hỏa Lò dùng biểu phí gắn với vé chuẩn ban ngày, 50.000 ₫ mỗi khách. Không suy miễn giảm từ vé chuẩn. Bảo tàng Hồ Chí Minh có mức tham khảo 40.000 ₫ cho khách quốc tế và điều kiện theo thông báo 2018 cần kiểm tra lại. Không suy giá cả lượt hoặc kết luận nơi rẻ hơn.
- 12 dòng thiếu giá. Kiểm giá trọn lượt và chứng cứ chi phí trên từng nhánh. Không thay giá món hay workshop bằng giá của cả lượt.

Đã kiểm tra bổ sung DOM Chrome 390 px trên cùng đề, 22 href ở 21 lượt đúng theo dữ liệu, có noreferrer, focus được liên kết đầu của mỗi lượt. Không mở URL. Hồi quy [W3 cũ](../journeys/README.md) đạt 30/30 hội thoại, 56/56 hành vi, 40/40 tham chiếu, 19/19 có căn cứ, 8/8 URL và 10/10 Undo trên từng kích thước. [Test mới](../../../test/chat-answers.test.js) kiểm thêm nguồn hết hạn, URL bị rút, đổi chuyến lúc chờ, chọn nhánh bằng địa chỉ, lưu và thực hiện Undo sau tải lại.

## Tái lập offline

Node 22.17.1, npm 10.9.2. Cache npm thiếu Leaflet nên đã đối chiếu lockfile và phiên bản, sao chép hai phụ thuộc jose và leaflet đã cài từ checkout gốc. Playwright 1.62.1 và Chrome cục bộ theo [hướng dẫn W3](../journeys/README.md). Nếu Playwright ở ngoài repo, đặt NODE_PATH đến node_modules chứa nó. Từ gốc Wander chạy

```sh
node --test test/{agent-reads,trip-agent,conversation-memory,w3-journeys,w3-recovery,agent-recovery,chat-answers}.test.js
npm test
(cd scripts/w3/answers && shasum -a 256 -c locked.sha256 && shasum -a 256 -c reports.sha256)
node scripts/w3/answers/run.mjs mock
CHROME_CHANNEL=chrome node scripts/w3/answers/run.mjs 1440
CHROME_CHANNEL=chrome sh scripts/w3/answers/cards.sh 1440
CHROME_CHANNEL=chrome sh scripts/w3/answers/cards.sh 390
node scripts/w3/answers/audit.mjs
CHROME_CHANNEL=chrome node scripts/w3/journeys/run.mjs all 1440
CHROME_CHANNEL=chrome node scripts/w3/journeys/run.mjs all 390
git diff --check
```

Lệnh run.mjs 1440 trả 1 như giải thích ở trên. Chạy từng lệnh riêng. Muốn đo lại nền, dùng checkout sạch tại SHA gốc cùng các phụ thuộc và chép riêng thư mục answers vào scripts/w3. Kết quả tập trung 86/86, toàn bộ 684/684, không bỏ qua. Đối chiếu [manifest kết quả](reports.sha256) để tránh gán kết quả cho mã khác.

**Giới hạn và bước tiếp.** Đây là bộ hồi quy biết trước. Chưa đo độ bao phủ tên viết tắt, câu hỏi nhiều điều kiện, nguồn tự do thiếu đơn vị hoặc các mức giá thật ngoài D13. Dữ liệu thực tế có thể thay đổi. Cần khóa bộ mới độc lập với trạng thái thẻ được kiểm tra trước khi chấm, gồm biến thể tên và thứ tự, rồi đánh giá lại. Chưa có duyệt API, commit hay phát hành.
