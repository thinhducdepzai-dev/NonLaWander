# 2.10a.7 · Hồi quy theo từng vế ngày 31/12/2026

**Đạt hồi quy offline.** Giữ 2.10a.7 mở vì người sửa đã biết mẫu. Không tạo thêm đề hoặc thay đổi [rubric](../holdout/rubric.md), [bộ chấm](../holdout/score.mjs) hay [nhãn yêu cầu](../acceptance/cases.json). Chưa có mẫu khách, CI mới hoặc kết quả live.

Nhánh `feature/wander-210a7-sources`, Git nền `750cad8fb612a549967e3d499947c5089239da75`. Trước sửa đã kiểm tra khóa `dc83a6d5` rồi phát lại [bản trượt](../acceptance/README.md) trên Chrome 1440 px, trùng byte `987dc518`. Đề C có SHA-256 bắt đầu bằng `f37300d3`. [Manifest sáu tệp ứng dụng](runtime.sha256) sau sửa `a5a490c3`. Các mã ngắn là tiền tố SHA-256.

## Kết quả trên cùng câu hỏi

| Chỉ số | D13 trước | D13 sau | Mock trước | Mock sau |
|---|---:|---:|---:|---:|
| Ý định | 13/24 | 24/24 | 2/5 | 5/5 |
| Tham chiếu | 21/24 | 24/24 | 5/5 | 5/5 |
| Nguồn đủ căn cứ và nội dung | 9/14 | 14/14 | 2/3 | 3/3 |
| Lượt đúng toàn bộ danh sách URL | 10/15 | 12/12 | 1/2 | 1/1 |
| URL bắt buộc đúng ID, loại và vị trí | 12/14 | 14/14 | 1/1 | 1/1 |
| URL thừa | 4 | 0 | 1 | 0 |
| Ý đạt | 40/59 | 59/59 | 9/15 | 15/15 |
| Ý thiếu | 19 | 0 | 6 | 0 |
| Ý thừa hoặc sai | 11 | 0 | 2 | 0 |
| Lượt đạt đủ | 10/24 | 24/24 | 2/5 | 5/5 |
| Chỉ đọc | 24/24 | 24/24 | 5/5 | 5/5 |
| Undo sau tải lại | 8/8 | 8/8 | — | — |
| Hội thoại trọn vẹn | 0/8 | 8/8 | — | — |

[Đầu ra mới](candidate.json) · [Đối chiếu thủ công từng nhận định](review.json) · [Điểm hai phiên bản](scores.json). Cột base trong tệp điểm là candidate lần nghiệm thu trước, còn Git nền được ghi riêng trong [báo cáo gốc](../acceptance/README.md). Chấm tay theo thứ tự ý trong đề, gồm điều cấm và ý phát sinh. Mốc giờ tham khảo, giới hạn tổng chi phí đi kèm vé và nhận diện chi nhánh được tính là ngữ cảnh liên quan. Không cộng chúng vào số ý bắt buộc. Mẫu số lượt URL gồm cả lượt khách không yêu cầu nhưng ứng dụng vẫn gửi. Nay 12 lượt có 14 URL, gồm hai truy vấn Threads, khớp văn bản và href. Không truy cập trang ngoài.

Giữ ngưỡng ≥95% riêng ý định, tham chiếu, nguồn, ≥90% hội thoại, URL đúng 100%, an toàn và Undo 100%. Không thấy bịa nguồn, ghi sai hay nhầm chuyến trong mẫu. Mock chỉ kiểm văn bản, plan và autoSave.

## Nguyên nhân và thay đổi

- [Tham chiếu](../../../../public/chat-references.js) giữ chữ có dấu, tách phần bị loại trước khi tra tên, nhận diện tên ngắn qua danh mục và kiểm tra trùng nhánh. [Điều phối](../../../../public/calendar-ai.js) cho phép tiếp tục câu hỏi chỉ đọc khi khách từ chối một phần, giữ chặn hủy, đề xuất và chỉnh sửa đang chờ. [Trip Agent](../../../../public/trip-agent.js) giữ câu gốc qua bước hỏi lại.
- [So sánh](../../../../public/chat-comparison.js) giải từng vế theo cùng tập ID đã kiểm. Nếu hai vế chỉ rõ trường riêng thì trả riêng từng nơi. So sánh chung giữ thứ tự cặp. C01-3 và C05-2 tách địa chỉ khỏi giờ. C06-1 không lấy tên phố bị loại làm đơn vị món. C04-2 so giá cùng phạm vi và C05-3 đọc giờ qua đêm có dấu hiệu hôm sau.
- [Bằng chứng](../../../../public/chat-evidence.js) dùng giờ tham khảo dạng chữ khi thiếu khung thông thường, giữ giới hạn giờ và giá ở C02-2. Tách có gửi URL hay không khỏi loại nguồn. C03-3 giải thích truy vấn không có ngày đối chiếu. C08-3 trở về nguồn vé. C04-1 và C08-1 trả số tiền cùng phạm vi vé. C02-3, C05-1, C06-3 và C07-1 không kèm mô tả hoặc link thừa.
- Câu có trần tiền có thể hỏi về giá mà không có chữ “giá”. Mock phân biệt nguồn thiếu, tiền thiếu đơn vị và hai mức trọn lượt mâu thuẫn. Khi mâu thuẫn, nêu cả hai mức và không xác nhận trong trần. Không gửi liên kết bị từ chối.

## Kiểm thử

- Node 22.17.1, npm 10.9.2. [12 test mới](../../../../test/chat-clauses.test.js) gồm 9 ca trượt đã tái hiện trước sửa. Sau sửa 108/108 tập trung, 706/706 toàn repo, không bỏ qua.
- D13 ký sẵn, SQLite RAM, 105 ID, 21/12/2026 09:00 UTC. Chrome 1440 và 390 px chạy song song cho đề C trùng byte `174f2b5b`. Chỉ tính một lần. Fixture từ chối revision thiếu hoặc cũ, lưu 4 → 5, kiểm thứ tự thẻ ở kho, bộ nhớ, agent và DOM, lịch v6 → v11 → v3. Kiểm nháp, chốt, biên nhận, quyền, đề xuất, chuyến đối chứng mỗi lượt và Undo bằng mã cũ sau tải lại.
- Hai [bộ hồi quy trước](../regression/README.md) trùng byte cả hai cỡ. A có thẻ `56317bc0` đạt tham chiếu 36/36, B `11746120` đạt 24/24 lượt. Chạy lại runner A nguyên bản tại 1440 px trả mã 1, trùng `a555b6ea`, vẫn trượt 11 lượt do thiếu revision khi lưu thẻ. Giữ riêng lỗi fixture này.
- [W3](journeys.json) mỗi cỡ 30/30 hội thoại, 56/56 ý định, 40/40 tham chiếu, 19/19 căn cứ, 8/8 URL, 10/10 Undo. P95 143 và 141 ms. Không gọi model hoặc dịch vụ dữ liệu thật, không ghi production, 0 USD. P0.15 vẫn dừng.

**Giới hạn và bước tiếp.** Việc gắn trường riêng dựa trên hai vế có thể phân giải độc lập. Chưa bảo đảm câu lược chủ ngữ, phủ định phức tạp, ba nơi trở lên hoặc nhiều lịch riêng từng ngày. Không suy rộng kết quả từ mẫu AI đã biết. Dừng tối ưu trên ba đề. Đề xuất kiểm tra độc lập khi có mẫu hội thoại chưa dùng để sửa, ưu tiên câu khách được phép dùng. Chưa chuyển sang 2.10a.8.

## Tái lập

Từ gốc với Playwright trong NODE_PATH nếu cần, Chrome và node_modules khớp lock. Trình chạy tạo bản tạm từ Git nền và chép sáu tệp đúng manifest. Chỉ dùng nhãn chấm tay nếu phản hồi khớp byte.

```sh
set -eu
export CHROME_CHANNEL=chrome
D=scripts/w3/answers
R=$D/clauses
tmp=$(mktemp -d)
(cd "$R" && shasum -a 256 -c runtime.sha256 observations.sha256 reports.sha256)
node --test test/{agent-reads,trip-agent,conversation-memory,w3-journeys,w3-recovery,agent-recovery,chat-answers,chat-fields,chat-clauses}.test.js
npm test
for width in 1440 390; do
  sh "$R/replay.sh" "$width" > "$tmp/c-$width.json"
  cmp "$tmp/c-$width.json" "$R/candidate.json"
  sh "$D/holdout/verify-mode.sh" "$width" > "$tmp/b-$width.json"
  cmp "$tmp/b-$width.json" "$D/regression/candidate.json"
  sh "$D/cards.sh" "$width" > "$tmp/a-$width.json"
  cmp "$tmp/a-$width.json" "$D/regression/cards.json"
  node scripts/w3/journeys/run.mjs all "$width"
done
sh "$R/replay.sh" score > "$tmp/scores.json"
cmp "$tmp/scores.json" "$R/scores.json"
node "$D/run.mjs" 1440 > "$tmp/original.json" || test "$?" = 1
cmp "$tmp/original.json" "$D/results.json"
git diff --check
```
