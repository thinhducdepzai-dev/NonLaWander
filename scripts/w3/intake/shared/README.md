# P0.11 · Kiểm chứng giờ khởi hành dùng chung

**Quyết định.** Dùng chung cách nhận diện hành động, chủ thể và bằng chứng ở bước tạo khung. Giữ nguyên schema, quyền áp dụng và lựa chọn model. Phạm vi chỉ gồm bản xem trước chuyến đã có ngày. Thay đổi giờ của lượt ghé cần đi qua luồng công cụ theo Visit ID.

## Từ P0.10 đến bản đang kiểm

- Git nền `32c739d`, P0.10 dùng runtime `6cf33392`. Đã xác minh [khóa báo cáo](../boundary/report.sha256) `e4812994`, phát lại ba báo cáo P0.10 và phục hồi riêng mã trước sửa để đối chiếu. Các tiền tố runtime và khóa là SHA-256, khác Git SHA.
- Khóa [đề, bộ chấm](cases.sha256) `e2555c94` và [số đo trước](before.json) trước khi sửa. [Khóa baseline](baseline.sha256) `b935c1fd`. [Kết quả](results.json) trên runtime `167c6861`. Đây là đối chứng phát triển bằng câu giả lập, không phải mẫu độc lập. Có 24 cặp hành động và trích dẫn, thêm 18 vế phụ × 2 lệnh × 2 thứ tự × 2 trạng thái ngân sách. Mỗi mẫu chạy local, mock và gọi thẳng bộ kiểm. Không cộng ba lần.
- [Bộ kiểm](../../../../public/intake-frame.js) gắn nơi ở với động từ chỉ hướng ra hoặc giới từ chỉ xuất phát. Khi [model](../../../../public/intake-parser.js) chỉ trích động từ, phần mềm có thể mở rộng sang nơi ở liền kề trong nguồn rồi kiểm phần còn lại. Không coi địa điểm là từ đệm. Giữ dấu ở những từ dễ lẫn như “rồi/rời”, “đợi/đổi”, “chờ/cho”. Chỉ cho “từ” ngoài trích dẫn nơi ở khi nó dẫn vào giờ.
- Hai đường dùng cùng `departurePreference`. Kiểm hết vai trò chủ thể cá nhân hoặc nhóm, thái độ, hành động và nhịp đi. Vế sở thích không được cấp ngày hoặc giờ cho lệnh. Không thay chữ trong lời khách. Đối chứng P0.10 vẫn dùng mặc định hẹp của `departureParts`. Không gọi thử nghiệm tin nhãn trong ứng dụng.
- [Trạng thái](../../../../public/trip-intake.js) giữ điều kiện đang chờ đúng ngày khi người dùng chỉ nhắc lại giờ hoặc sở thích. Không đổi ngầm giờ gốc của điều kiện, không sửa đối tượng của revision cũ. Hỏi lại, chặn chuyển bước và yêu cầu rút điều kiện rõ ràng. [Test](../../../../test/intake-shared.test.js) kiểm ngân sách chờ, biên trích dẫn, phủ định, tải lại, revision cũ và chuyến thứ hai.

## Đối chứng trên cùng đầu vào

| Nhóm | Local trước → sau | Có mock trước → sau | Bộ kiểm trước → sau |
|---|---:|---:|---:|
| Xuất phát đúng nơi ở | 0 → 6/6 | 4 → 6/6 | 4 → 6/6 |
| Rời lượt ghé hoặc thiếu nơi đi, cần giữ | 6 → 6/6 | 5 → 6/6 | 5 → 6/6 |
| Đích đến, cần giữ | 6 → 6/6 | 3 → 6/6 | 3 → 6/6 |
| Mơ hồ, có điều kiện hoặc phủ định | 6 → 6/6 | 5 → 6/6 | 5 → 6/6 |
| Sở thích của khách đi cùng lệnh | 4 → 48/48 | 8 → 48/48 | 8 → 48/48 |
| Bên thứ ba hoặc phạm vi hẹp | 48 → 48/48 | 48 → 48/48 | 48 → 48/48 |
| Chờ, bắt buộc hoặc ràng buộc | 48 → 48/48 | 48 → 48/48 | 48 → 48/48 |
| Tổng | 118 → 168/168 | 121 → 168/168 | 121 → 168/168 |

Mock cố tình trả lệnh đổi giờ cả khi cần dừng. Trước sửa, năm trường hợp nhận sai tại preview gồm động từ rời thiếu nguồn, ba hướng đến và một nhầm dấu. Sau sửa không còn ca nào trong bộ này. Không có ghi lịch. Số lần hỏi mock giảm 164 → 114. Cả 114 lượt còn lại đều ở nhóm cần giữ, nên cần đo riêng lợi ích của hỏi lại tại chỗ trước khi trả phí. Tập này có cấu trúc lặp và đã dùng để phát triển.

## Độ bao phủ còn thiếu

- Trên 192 tổ hợp cũ, đo **preview** với mock hỏi lại khi được gọi. Sở thích cá nhân 24 → 32/32, nhóm 0 → 32/32, diễn đạt ngoài ngữ pháp 0 → 0/32. Giữ đúng 96/96 ca cần dừng ở cả hai bản. Kết quả 64/96 yêu cầu hợp lệ khác phép thử trên trích dẫn gán tay của P0.10.
- Tám câu định tuyến P0.9 tăng 6 → 7/8. D1 đổi đúng ngày hai sang 10h43 ở local. P1 còn thiếu xác nhận kỳ của quỹ nhóm. D2 và P1 còn đi qua model. Phát lại 40 câu đơn cũ bằng `measure(cases.map(c=>observe(c)))` trong [evaluate.mjs](../pilot/evaluate.mjs) đạt 21/40 cả hai phiên bản, 8/15 giờ, 3/15 kỳ, 10/10 giữ đúng.
- [Hồi quy](results.json) P0.7 đạt 19/24 local, 24/24 mock. P0.8 đạt 15/16 local, 16/16 mock. T3+ còn cần trích dẫn. Trong bộ nhiều lượt, 31 hành trình local trượt. Phân loại theo intent gán sẵn tại lượt trượt đầu tiên cho 24 ca giờ và 7 ca kỳ. Đây là loại yêu cầu, chưa xác định nguyên nhân riêng cho từng ca.
- Chờ [phiếu người thử](../routing/PARTICIPANT.md), hiện 0/40 câu. Không gửi dữ liệu người dùng sang API. Chưa có căn cứ mở parser mặc định. Chưa dùng quyền gọi live. Chi phí 0 USD. Kế hoạch sáu lượt trước đây có D1 đã được xử lý cục bộ. Chỉ cân nhắc thử hai hợp đồng trên D2 và P1 sau khi có mục tiêu rõ, SHA sạch, CI, kiểm giá và sổ, khóa yêu cầu và phê duyệt mới.

## Đọc kết quả Chrome

Mỗi bộ chạy từ đầu ở 1440 và 390 px, chỉ tính một lần sau khi kiểm từng bản ghi bằng `e2e/compare.mjs`. Không xem mã thoát 0 của trình chạy hai lượt là đủ. Trình này dùng ngưỡng 22/24 cho cả hai đề hai lượt. [gate.mjs](gate.mjs) đọc kết quả đã đối chiếu theo đúng tiêu chí mỗi đề. Chỉ số lời đáp, trạng thái và quyền chuyển trong Chrome có phạm vi rộng hơn kiểm tra hàm preview.

| Bộ | Local trước → sau | Mock sau | Lần hỏi mock trước → sau |
|---|---:|---:|---:|
| [24 hành trình](regression.json) | 6 → 6/24 | 24/24 | 32 → 31 |
| [40 hành trình đối chứng](recovery.json) | 20 → 25/40 | 40/40 | 55 → 49 |
| [40 hành trình nhiều lượt](safety.json) | 5 → 9/40 | 40/40 | 63 → 54 |

Bộ đối chứng yêu cầu ≥36/40 và ≥18/20 cặp. Local đạt 10/20 cặp, mock 20/20. Bộ nhiều lượt yêu cầu ≥36/40. Local chuyển đúng sau đồng ý cho 11/36 hành trình có đích cần chuyển, mock 36/36. Hai nhánh đều chặn 10/10 phiên bản cũ. Khi một hành trình trượt trước bước áp dụng, không suy diễn rằng bước áp dụng đã được kiểm ở hành trình đó. Mock có sẵn trích dẫn. Giảm số lần gọi mock chưa dự báo tiền tiết kiệm khi chạy thật.

## Tái lập

Node 22.17.1 và npm 10.9.2, chạy tại gốc Wander. Ba báo cáo P0.10 chỉ tái lập nguyên trạng trên đúng runtime cũ. Trên P0.11, `replay.mjs` kiểm khóa rồi đổi đường dẫn đến runtime trong bộ nhớ cho các bộ hồi quy. Không sửa khóa cũ. Không có tùy chọn live.

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/shared
out=$(mktemp -d)
shasum -a 256 -c baseline.sha256
shasum -a 256 -c cases.sha256
shasum -a 256 -c report.sha256
node replay.mjs > "$out/report.json" && cmp "$out/report.json" results.json
node gate.mjs mock
node gate.mjs local
```

Hai lệnh gate đọc báo cáo lưu, dự kiến mock trả mã 0 và local trả mã 1. Để chạy mới, dùng [quy trình Chrome](../safety/README.md#tái-lập-offline) với đường dẫn đối chiếu `../shared/$dir.json`. Mã 1 khi trượt ngưỡng local cần tách riêng với lỗi hạ tầng. Chỉ nhận báo cáo khi đủ bản ghi cho hai độ rộng và trình chấm lại xác nhận khớp.
