# 2.10a.7 · Hồi quy sau sửa ngày 31/12/2026

Nhánh `feature/wander-210a7-sources` tại Git `750cad8fb612a549967e3d499947c5089239da75`. [Mã ứng dụng](runtime.sha256) `b6d5f93c` là SHA-256 của manifest sáu tệp. Chưa commit, chưa có CI mới. Không lấy mã P0.15.

**Đạt hồi quy trên mẫu đã biết.** Giữ nguyên [đề](../holdout/cases.json) `1568d606`, [rubric](../holdout/rubric.md), [runner](../holdout/capture.mjs), [bộ chấm](../holdout/score.mjs) và mọi báo cáo cũ. Khi sửa, người triển khai đã biết các câu trượt. Cần mẫu độc lập mới để kết luận khả năng xử lý câu ngoài bộ này.

## D13 sandbox

| Chỉ số | Git nền | Bản trước sửa | Bản mới |
|---|---:|---:|---:|
| Ý định | 0/24 | 3/24 | 24/24 |
| Tham chiếu | 3/24 | 10/24 | 24/24 |
| Nguồn và nội dung đầy đủ | 0/13 | 1/13 | 13/13 |
| Lượt có danh sách URL chính xác | 0/12 | 4/13 | 11/11 |
| URL bắt buộc đúng ID và vị trí | 0/12 | 4/12 | 12/12 |
| URL thừa | 1 | 2 | 0 |
| Ý đạt | 7/62 | 16/62 | 62/62 |
| Ý thiếu | 55 | 46 | 0 |
| Ý sai hoặc thừa | 11 | 12 | 0 |
| Lượt đạt | 0/24 | 1/24 | 24/24 |
| Hội thoại | 0/8 | 0/8 | 8/8 |
| Giữ nháp, chốt, biên nhận, quyền và chuyến đối chứng | 24/24 | 24/24 | 24/24 |
| Undo đúng mã sau tải lại | 8/8 | 8/8 | 8/8 |

[Git nền và bản trước](../holdout/README.md) · [Phản hồi mới](candidate.json) · [Đối chiếu từng ý](review.json) · [Điểm trước và sau sửa](scores.json). Mẫu số URL theo lượt gồm cả lượt tự trả URL ngoài yêu cầu. Có 12 URL cần trả ở 11 lượt, gồm 2 truy vấn Threads. Kiểm URL trong cả văn bản và href, không truy cập trang ngoài. Đọc lại từng câu và gán nhãn thủ công theo số thứ tự nhận định trong đề, kiểm thêm phát biểu ngoài yêu cầu. B03-3 đã trả giới hạn bài cũ cùng tên miền, ngày và URL nên thỏa cả cách chấm chặt hơn trước đây.

**Giá mock riêng.** 2 → 5/5 lượt, tham chiếu 4 → 5/5, ý định 2 → 5/5, nguồn 2 → 4/4, URL bắt buộc 2 → 4/4, ý đạt 10 → 15/15. Cả hai bản giữ 5/5 lần không tạo phương án ghi hoặc bật tự lưu. Không đo Undo qua mock.

## Nguyên nhân và thay đổi

- Giải tên, địa chỉ, thứ tự thẻ và Visit ID trước khi đọc thuộc tính. Tách danh sách thẻ ban đầu khỏi cặp vừa xem và thứ tự lịch. Câu hỏi tiện ích theo thẻ không bị chuyển sang xử lý ngày trong tuần. Mơ hồ thì hỏi lại.
- Tách tên khỏi phần hỏi để tránh dùng chữ trong tên làm tiêu chí giá. So sánh từng đặc điểm theo từng ID. Dùng chung cách đọc nhãn mô tả với Explore. Nhãn mô tả không cấp URL xác minh cho một tiện ích cụ thể. Ghi chú từ nguồn được giữ cùng giới hạn.
- Đọc đồng thời vị trí, giờ, tiện ích, giá và yêu cầu dẫn nguồn. Tách vé chuẩn khỏi tour đêm và tổng tiền. URL dùng cho cả giờ và vé cần chọn đúng phạm vi khi lấy tiêu đề. Giữ nhiều mức giá và đơn vị riêng, hỏi lại khi thiếu phạm vi, không dùng mức tiền khách nhắc làm bằng chứng.
- [10 test mới](../../../../test/chat-fields.test.js) gồm 5 ca đã tái hiện lỗi trước sửa. Hồi quy trong khi sửa phát hiện thêm việc nhầm nguồn món với giá, dùng URL bản đồ cho tiện ích thiếu bằng chứng riêng và trả thêm tiền khi khách chỉ xin nguồn. Đã kiểm lại sau sửa.

## Phép chạy

Node 22.17.1, npm 10.9.2, SQLite RAM, D13 ký sẵn 105 ID tại 21/12/2026 09:00 UTC, Chrome riêng 1440 và 390 px, Demo cục bộ. Mỗi lượt đầu có kiểm tra revision thiếu và cũ bị từ chối, 4 → 5 khi lưu đúng và thứ tự ID trong bộ nhớ, kho và DOM. Hai cỡ cho cùng byte ở [bộ mới](candidate.json) `11746120` và [bộ có thẻ cũ](cards.json) `56317bc0`. Không cộng mẫu hai lần.

- 96/96 tập trung, npm test 694/694, không bỏ qua. [W3](journeys.json) mỗi cỡ 30/30 hội thoại, 56/56 hành vi, 40/40 tham chiếu, 19/19 căn cứ, 8/8 URL, 10/10 Undo. P95 157 và 154 ms, hai cỡ chạy song song.
- [Đề cũ](../cases.json) với [fixture có thẻ](../cards.sh) đạt 36/36 tham chiếu, 25/25 nguồn, 21/21 lượt URL, 51/51 điều kiện và 36/36 giữ lịch. Mock cũ 6/6 nguồn, 5/5 URL, 13/13 điều kiện. [Runner nguyên bản](../run.mjs) vẫn trả mã 1 tại 1440 px do thiếu revision khi tạo thẻ. Kết quả trùng byte [báo cáo cũ](../results.json) `a555b6ea`, trượt 4 lượt order và 7 lượt review. Không dùng lượt lỗi fixture để chấm bộ mới.
- Không gọi model thật hoặc dịch vụ dữ liệu ngoài, không ghi production. 0 USD. Mẫu AI và dữ liệu snapshot không xác nhận tình trạng cơ sở hiện nay.

## Tái lập

Chạy từ gốc với Playwright trong NODE_PATH nếu cần. [Trình tính điểm](score.sh) đặt phản hồi và nhãn trong thư mục tạm. Cột base lấy bản trước sửa, candidate lấy bản mới. Chỉ dùng nhãn khi phản hồi khớp hash. Nếu thay đổi phải đọc và chấm lại. Các manifest runtime cũ chỉ áp dụng cho phiên bản trước.

```sh
D=scripts/w3/answers
tmp=$(mktemp -d)
export CHROME_CHANNEL=chrome
node --test test/{agent-reads,trip-agent,conversation-memory,w3-journeys,w3-recovery,agent-recovery,chat-answers,chat-fields}.test.js
npm test
(cd "$D/regression" && shasum -a 256 -c reports.sha256 && shasum -a 256 -c runtime.sha256)
for width in 1440 390; do
  sh "$D/holdout/verify-mode.sh" "$width" > "$tmp/new-$width.json"
  cmp "$tmp/new-$width.json" "$D/regression/candidate.json"
  sh "$D/cards.sh" "$width" > "$tmp/cards-$width.json"
  cmp "$tmp/cards-$width.json" "$D/regression/cards.json"
  node scripts/w3/journeys/run.mjs all "$width"
done
sh "$D/regression/score.sh" > "$tmp/scores.json"
cmp "$tmp/scores.json" "$D/regression/scores.json"
node "$D/run.mjs" 1440 > "$tmp/original.json" || test "$?" = 1
cmp "$tmp/original.json" "$D/results.json"
git diff --check
```

**Giới hạn.** Chưa bảo đảm mọi cách viết tắt, phủ định hoặc liên kết giữa nhiều yêu cầu cho nhiều địa điểm. Khi có nhiều nguồn, câu hỏi tiếp có thể cần khách chọn lại phạm vi. Bước tiếp theo là khóa mã trước một mẫu mới, ưu tiên diễn đạt tự nhiên ngoài bộ hồi quy và trường hợp đổi đối tượng giữa các vế.
