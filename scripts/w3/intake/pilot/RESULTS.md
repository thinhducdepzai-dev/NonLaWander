# W3 Recovery · Đối chứng phân tích câu trước khi tạo lịch

28/12/2026 · Wander `70fb83a`, ứng dụng `a50cbdc4`, mã khóa yêu cầu `a58d392c`. [Điểm máy](baseline.json) · [Quy tắc đã khóa](RUBRIC.md) · [Phiếu riêng cho người thử](PARTICIPANT.md).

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

Trên checkout sạch, baseline offline khớp từng byte và hai tệp test W3 cùng pilot đạt 20/20. Bộ đầy đủ đã qua 535/535 trước commit.

## Pilot thật đã kết thúc

Checkout sạch `70fb83ac7009ba063913db1696f26eae8e7cb646`, [manifest](manifest.sha256) khớp. Đã đối chiếu 12 hash yêu cầu riêng biệt với sổ. GPT-5.4 mini snapshot `2026-03-17`, Low/900, tuần tự, không retry, không tool, `store:false`. Toàn bộ trả HTTP 200, đã quyết toán, không kích hoạt điều kiện dừng. Không ghi chuyến. Đã hết 12 lượt được duyệt, không chạy lại.

| Nhánh | Schema | Trích xuất | Qua validator | Đạt đủ | p50 / p95 (ms) | USD |
|---|---:|---:|---:|---:|---:|---:|
| V1 | 4/4 | 1/4 | 3/4 | 1/4 | 2530 / 5150 | 0,007592 |
| Có cấu trúc | 8/8 | 8/8 | 8/8 | 8/8 | 1419 / 3099 | 0,006674 |

Trên bốn cặp giờ cùng đề, khung mới thắng 3, hòa 1, thua 0 theo trích xuất qua validation. Phí bốn lượt mới 0,003386 USD. Bốn câu tiền chỉ thử khung mới vì V1 cần số tiền ngay trong câu. Mẫu quá nhỏ để kết luận ưu thế chung hay ước lượng độ trễ production.

| Ca | Nhánh | Đạt đủ | Chẩn đoán | ms | Vào | Ra (gồm suy luận) | Suy luận | Phí (phần triệu USD) |
|---|---|---|---|---:|---:|---:|---:|---:|
| E01 | v1 | Không | validated | 5150 | 658 | 364 | 281 | 2132 |
| E01 | structured | Có | agree | 3099 | 441 | 91 | 32 | 741 |
| M01 | structured | Có | unresolved | 1518 | 448 | 153 | 85 | 1025 |
| M01 | v1 | Không | unsupported-normalization | 3492 | 665 | 415 | 295 | 2367 |
| H01 | v1 | Không | validated | 2530 | 668 | 336 | 190 | 2013 |
| H01 | structured | Có | unresolved | 1417 | 451 | 111 | 48 | 838 |
| X01 | structured | Có | clarify | 1419 | 448 | 99 | 72 | 782 |
| X01 | v1 | Có | validated | 1690 | 665 | 129 | 83 | 1080 |
| E06 | structured | Có | unresolved | 1456 | 443 | 63 | 19 | 616 |
| M06 | structured | Có | unresolved | 2057 | 444 | 230 | 192 | 1368 |
| H06 | structured | Có | unresolved | 1199 | 452 | 69 | 19 | 650 |
| X06 | structured | Có | clarify | 1245 | 451 | 70 | 43 | 654 |

E01 và H01 qua validator V1 nhưng trượt tiêu chí trích xuất. M01 còn bị từ chối chuẩn hóa. Không lưu phản hồi thô nên chưa xác định trường sai cụ thể. Khung mới nhận đúng ba ngày và giờ, ba phạm vi tiền và hai ca cần hỏi lại. Năm ca M01, H01, E06, M06, H06 là `unresolved` khi so với luật cục bộ. Điểm đạt theo nhãn không chứng minh ứng dụng áp dụng được. Tiếp theo kiểm offline bước chuyển sang bản xem trước, giữ phạm vi theo ngày và không mở quyền ghi.

### Đối soát

[Giá OpenAI](https://developers.openai.com/api/docs/models/gpt-5.4-mini) theo triệu token là 0,75 USD đầu vào, 0,075 USD cache và 4,50 USD đầu ra. Tổng 6.234 token vào, 0 cache, 2.130 ra gồm 1.359 suy luận. Sổ làm tròn lên từng lượt đến phần triệu USD, ghi 0,014266 USD trên trần 0,70 USD. Sổ chung đã quyết toán 0,547537 USD. Hai khoản lịch sử chưa rõ vẫn giữ 1,212150 USD. Còn 43,240313 USD trong trần chung 45 USD. Đây là đối chiếu usage với sổ, chưa đối chiếu hóa đơn.
