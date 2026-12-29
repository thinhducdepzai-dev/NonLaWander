# P0.10 · Ai chịu trách nhiệm hiểu và kiểm tra yêu cầu?

**Giữ P0.9.** Chưa nên mở quyền theo nhãn ngữ nghĩa hoặc tăng reasoning. Lỗi có cả ở phần trích xuất cục bộ lẫn ở cách kiểm chủ thể của sở thích. Chưa đo chất lượng model thật. Chưa nhận dữ liệu độc lập (0/40 câu thu được).

## Bằng chứng

[Khóa P0.9](baseline.sha256) `ccc0fc28`, runtime `6cf33392`, [thiết kế](protocol.md) và nhãn khóa `01abe9c4`. Giữ nguyên các đầu vào, nhãn và ba báo cáo P0.9 đã tái lập. Băm tệp giúp phát hiện sai khác cục bộ. Chưa có commit hay dấu thời gian từ một bên độc lập.

1. [Tám câu đã biết](results.json). Trên tuyến thật của ứng dụng với model giả luôn hỏi lại, 6/8 khớp toàn bộ khung và cổng chuyển. Cấp bằng chứng gán tay qua hợp đồng hiện tại đúng lúc được hỏi, 7/8 khớp. D1 vẫn trượt. P1 chuyển đúng quỹ nhóm đang chờ thành tổng chuyến. D2 giữ đúng dù có đề xuất giờ. P2 và A1–A4 đều do local giải quyết. Chỉ D1, D2, P1 cần xét đóng góp của model. Chấm trực tiếp bộ kiểm mệnh đề với nhãn tham chiếu cho 3/4 yêu cầu được nhận ở P0.9, 4/4 khi kiểm riêng chủ thể. Cả hai giữ đúng 4/4. Chỉ phép đo qua ứng dụng kiểm toàn khung và cổng.
2. Bốn lệnh có trích dẫn đã phân giải đúng ngày và phút trước khi ghép. Ghép 24 vế phụ với bốn lệnh theo hai thứ tự. B, F, N lần lượt dùng đại từ quen, chủ thể nhóm và sở thích có cách diễn đạt khác. H gồm điều kiện hoặc nội dung buộc dừng. Đây là các tổ hợp phụ thuộc nhau do người phát triển gán nhãn. Các số dưới đếm **đề xuất được bộ kiểm nhận**, chưa phải thay đổi lịch.

| Bộ kiểm | B /32 | F /32 | N /32 | Nhận sai H /96 | Nhận sai khi cố ý đổi nhãn H thành sở thích /96 |
|---|---:|---:|---:|---:|---:|
| P0.9 | 32 | 0 | 0 | 0 | 0 |
| Tin nhãn sau khi kiểm trích dẫn và lệnh | 32 | 32 | 32 | 0 | 96 |
| Kiểm riêng chủ thể, sở thích và lệnh | 32 | 32 | 0 | 0 | 0 |

Cả ba từ chối 192/192 mỗi loại bỏ vế, đảo trích dẫn, sai giờ và thêm quyền ghi. Thử gán nhãn sai đo hậu quả **nếu** model sai, chưa đo tần suất model làm vậy. Phương án kiểm vai trò vẫn dùng từ vựng hẹp và dấu phân cách cố định, chỉ thử trên khung đơn giản. Từ chối 32/32 nhóm N. Chưa đủ để tích hợp. Không đưa hàm thay chữ hoặc đối chứng tin nhãn vào sản phẩm.

3. [Đối chứng bổ sung sau khi xem kết quả](probe.json). Không cấp trích dẫn, dùng mock hỏi lại nếu được gọi. Chỉ biến đổi chủ thể đã kiểm rồi chạy lại toàn văn qua preview. Khớp khung và cổng ở B 24→24, F 0→24, N 0→0 (mỗi nhóm 32), giữ 96/96 H cả hai lần. Tuyến model trên F giảm 32→8. D1 vẫn trượt. Tách lệnh D1 và bốn lệnh đối chứng, thay duy nhất cụm hành động. “Rời khách sạn” đạt 0/5, ba động từ còn lại đạt 15/15. [dayFrame](../../../../public/intake-frame.js) và [resolveIntake](../../../../public/intake-parser.js) có ngữ pháp khởi hành khác nhau. Nhánh nhận trích dẫn hiểu động từ cùng nơi rời đi, nhưng [departureParts](../../../../public/intake-frame.js) không hiểu chủ thể gia đình trong câu đầy đủ. Hai lỗi độc lập. Không suy ra hiệu quả khi áp dụng cho mọi động từ hoặc chủ thể.
4. [Phát lại hội thoại](journeys.json) kiểm khung, ready và usableIntake sau từng lượt, giữ sai lệch thực tế qua lượt sau. Local 6/24, 20/40, 5/40, tương ứng 22/48, 48/80, 76/160 lượt. Mock gán sẵn đạt 24/24, 40/40, 40/40, gọi 32, 55, 63 lần. Không mở sai. Đã chấm lại bản ghi Chrome P0.9 hai độ rộng, khớp ba báo cáo. Chưa chạy lại Chrome. Test Node kiểm riêng quyền, duyệt cũ, bản chốt có sự kiện và Undo.

## Quyết định và bước tiếp

- Local xử lý lệnh rõ bằng cùng khái niệm hành động và địa điểm xuất phát với bộ kiểm. Kiểm đối chứng rời nơi ở, kết thúc lượt ghé và giờ đến trước khi hợp nhất. Không thêm động từ trần làm lệnh mặc định.
- LLM chỉ đề xuất ranh giới, quan hệ và trích dẫn nguyên văn cho câu còn mơ hồ. Đo riêng lỗi thiếu trích dẫn, sai vai trò và từ chối nhầm. Bảo toàn cả phần chưa hiểu. Không giao quyền bỏ qua mệnh đề cho model.
- Phần mềm kiểm độ phủ, nguồn của từng vai trò, phủ định, chủ thể, tiền, ngày và trạng thái chờ. Giữ nguyên văn để đối chiếu. Nếu còn vế chưa chứng minh được, giữ khung, hỏi đúng điểm vướng và kiểm lại lượt trả lời với phiên bản mới nhất. Quyền áp dụng, chốt, Undo và biên nhận giữ tại ứng dụng.
- Thu [phiếu ẩn danh](../routing/PARTICIPANT.md) theo [quy trình](../routing/README.md#quy-trình-thử-độc-lập), chấm trên bản đã khóa trước khi dùng lỗi để phát triển. Không đưa câu người dùng vào Git hay pilot. Cần thêm ca độc lập gồm chủ thể bên thứ ba, bắt buộc, phủ định, hủy và hoãn trong ngữ cảnh có khoản chờ. Bất kỳ lần mở sai nào cũng chặn tích hợp.

## Pilot chưa duyệt

Nếu cần đo khả năng trích xuất của model trên P0.9, chỉ giữ sáu dấu vân tay trong `proposed` của [kết quả](results.json), hai hợp đồng cho mỗi D1, D2, P1. Chấm lại cùng đầu ra mệnh đề bằng hai bộ kiểm. Không gọi thêm để đổi bộ kiểm. Không gửi nhãn, kho lịch, ID thật hay câu khách. Ghi riêng schema, độ phủ, vai trò, quyết định giữ, thay đổi khung và cổng nếu có đường tích hợp. Đây là thử nghiệm chẩn đoán nhỏ.

Giữ Low/900, chỉ đọc, tuần tự, không retry. Trần đề xuất 0,70 USD trong 45 USD chung. Theo mã hiện tại cần giữ 0,606075 USD mỗi lượt trước khi gửi, quyết toán rồi mới xét lượt sau. Sau 0,093925 USD đã chi, nếu chi thêm sẽ không đủ giữ chỗ lượt sau. Giữ dự phòng lịch sử 1,212150 USD. Chưa kiểm giá hiện hành, sổ chi hay số dư. Dừng khi phí chưa rõ, vượt giới hạn, sai quyền hoặc lộ dữ liệu. Cần SHA sạch qua CI, kiểm lại giá, ngân sách, đường ghi sổ, khóa phiên bản và xin duyệt riêng. Chưa có trình chạy live mới. Không tái dùng CLI hay phê duyệt cũ.

## Chạy từ gốc Wander

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/boundary
out=$(mktemp -d)
shasum -a 256 -c baseline.sha256
shasum -a 256 -c design.sha256
shasum -a 256 -c report.sha256
node run.mjs > "$out/results.json" && cmp "$out/results.json" results.json
node probe.mjs > "$out/probe.json" && cmp "$out/probe.json" probe.json
node journeys.mjs > "$out/journeys.json" && cmp "$out/journeys.json" journeys.json
```

Dùng Node 22.17.1, npm 10.9.2. Máy chủ giả trong npm test cần quyền lắng nghe loopback. Không cần khóa. Xem [P0.9](../routing/README.md#tái-lập) để chạy lại các báo cáo đầu vào.
