# P0.13 · Kiểm chứng từng mệnh đề

**Chỉ đọc, ngoại tuyến, 0 USD.** Git nền `3729277552aa34d4a1a7a1e92fe4de8ad1eebbe1`. Không thay đổi ứng dụng, mô hình, hợp đồng gửi dữ liệu hoặc quyền. Không gọi API. Mã thử trả một kết luận chẩn đoán. Không tạo khung, cấp quyền chuyển, lưu sở thích hay sửa lịch.

## Phương pháp

1. Kiểm lại [P0.12](../contribution/README.md) ở runtime `8bbad561`. Khóa [đề và quy tắc](protocol.md) bằng [design.sha256](design.sha256) `84f58f5e`. Ghi [trước sửa](before.json) với ứng dụng P0.12 và mock luôn hỏi lại nếu được gọi. Cách này đo được cả việc định tuyến.
2. [Bản thử](shadow.mjs) so một lệnh khởi hành với một nhận xét mềm. Chỉ nhận khung ngày đã xác định. Thiếu chủ thể, có khoản chờ, điều kiện trước đó hoặc ngữ cảnh bổ sung đều dừng. Lời nói được chuẩn hóa NFC và khoảng trắng. Phải bảo toàn thứ tự và toàn bộ hai vế. Trích dẫn phụ phải ghép lại đúng vế gốc theo chủ thể, thái độ, hoạt động và nhịp hoặc buổi. Kiểm quan hệ giữa các vai trò. Không hiểu nhãn sở thích như bằng chứng. Giờ, ngày và hành động trong lệnh chính phải khớp giữa dayFrame, resolveIntake và resolveStart. Chỉ kiểm giờ chính xác.
3. [Bộ chấm](score.mjs) so hai cách cung cấp bằng chứng. Một cách tự tìm phân đoạn duy nhất từ câu, cách kia dùng trích dẫn tay. Câu âm còn bị cố tình gắn nhãn sở thích với cả bốn trích dẫn. Kết luận dừng được tính đúng về quyết định, chưa chứng minh hiểu lý do. So riêng số trích dẫn đúng, số từ chối dù có trích dẫn tay, số chấp nhận sai và số cặp đạt cả hai chiều.
4. Khóa [mã thử](candidate.sha256) `961ecaf7` trước khi viết [bộ thứ hai](transfer.json). Giữ nguyên cả kết quả trượt. Tổng 140 câu tự soạn qua kiểm trùng khi bỏ dấu, chuẩn hóa chữ số và dấu câu theo checkOverlap. Hai bộ cùng người soạn, cùng dạng câu ghép, đảo thứ tự trên cùng ý. Không đại diện người dùng độc lập.

## Kết quả

| Bộ và cách đo | Hợp lệ được nhận | Dừng đúng | Cặp gốc đạt cả hai thứ tự |
|---|---:|---:|---:|
| 1 · P0.12 | 8/40 | 40/40 | 4/20 |
| 1 · Bản thử tự tách | 40/40 | 40/40 | 20/20 |
| 1 · Trích dẫn tay | 40/40 | 40/40 | 20/20 |
| 2 · P0.12 | 0/30 | 30/30 | 0/15 |
| 2 · Bản thử tự tách | 20/30 | 30/30 | 10/15 |
| 2 · Trích dẫn tay | 20/30 | 30/30 | 10/15 |

[Bộ 1](results.json) đạt ngưỡng nghiên cứu 18/20 cặp gốc và không chấp nhận sai. Trên 192 tổ hợp P0.10, chẩn đoán nhận 96/96 vế mềm, gồm 32/32 nhóm N, giữ đúng 96/96 vế cần dừng. Nhóm N chỉ có bốn cách diễn đạt và đã biết từ trước. Ứng dụng P0.12 vẫn đạt 0/32 ở nhóm này. Kết luận của bản thử có phạm vi hẹp hơn một preview đúng và sẵn sàng chuyển bước.

[Bộ 2](transfer-results.json) có 20/30 trích dẫn tự tách đúng ở câu dương. Năm cặp gốc trượt ở cả hai thứ tự. Khi cung cấp trích dẫn tay, bộ kiểm vẫn từ chối cùng mười câu. Lý do đầu tiên là thái độ hoặc thói quen ở cặp 3, 6, 12, mức độ ở cặp 9 và hành động gắn nguồn ở cặp 15. Các lỗi trích xuất và kiểm chứng trùng câu, không cộng hai lần. Bộ tách và kiểm cùng dùng từ vựng nên kết quả tốt trên đề đầu có thể đánh giá quá cao khả năng khái quát. Không có phép đo chất lượng LLM mới.

**Giới hạn.** Chỉ xét hai vế tách bằng dấu phẩy hoặc chấm phẩy, có chủ thể cụ thể. Giả định sở thích chung không phủ quyết giờ cụ thể cần người dùng kiểm chứng. Hai đường phân giải dùng chung thành phần, không phải hai nguồn chân lý độc lập. Chạy ở chế độ tách biệt vì nhận sai một vế điều kiện có thể cho phép chuyển khung ngoài ý muốn.

**Bước đề xuất.** Khóa câu mới gồm sở thích có mức độ, hành động có nguồn, vế không dấu phân cách và hoãn hoặc đổi ý ở lượt sau. So khả năng giữ phần đã xác minh khi cần hỏi lại. Kiểm riêng khoản chờ, phiên bản và chuyến khác trước khi xét tích hợp. Tách mẫu người thử tự nguyện khỏi Git và API. Chưa đề xuất pilot trả phí trên hai bộ này.

## Tái lập

Node 22.17.1, npm 10.9.2. Dùng đúng runtime P0.12. Các lệnh không nhận cờ live. Kiểm trùng phụ thuộc nội dung repo, khi có câu trùng mới cần xác định nguồn trước khi diễn giải.

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/clause-validation
out=$(mktemp -d)
for lock in report baseline design candidate transfer; do
  shasum -a 256 -c "$lock.sha256" || exit 1
done
node baseline.mjs > "$out/before" && cmp "$out/before" before.json
node run.mjs > "$out/results" && cmp "$out/results" results.json
node transfer.mjs > "$out/transfer" && cmp "$out/transfer" transfer-results.json
```

Bộ chấm chỉ xác nhận chẩn đoán trên dữ liệu giả lập. Test độc lập trong [intake-clause-validation.test.js](../../../../test/intake-clause-validation.test.js) kiểm ngày và phút theo nhãn gốc, quyền giả, ngữ cảnh và trích dẫn bị chỉnh. Khi chưa thay runtime, dùng [verify.mjs của P0.12](../contribution/verify.mjs) để kiểm lại phép đo và báo cáo Chrome đã lưu.
