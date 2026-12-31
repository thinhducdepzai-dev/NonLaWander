# 2.10a.7 · Nghiệm thu độc lập ngày 31/12/2026

**Chưa đạt. Dừng đánh giá tại mẫu này, giữ 2.10a.7 mở.** Trên bộ mới, cả 8 hội thoại đều có ít nhất một lượt sai hoặc thiếu. Lỗi ảnh hưởng đến việc khách chọn địa điểm, hiểu giá và kiểm tra nguồn. Không phát hiện ghi sai lịch, nhầm chuyến hoặc bịa nguồn trong mẫu. Chưa có căn cứ chuyển sang 2.10a.8.

## Phạm vi và khóa

- Git nền `750cad8fb612a549967e3d499947c5089239da75`. Nhánh `feature/wander-210a7-sources` chưa commit. [Manifest ứng dụng](../regression/runtime.sha256) `b6d5f93c`. [Khóa candidate](candidate.sha256) `dc83a6d5` lúc 02:47:46 UTC bao gồm sáu tệp thay đổi, D13, danh sách ID, [rubric](../holdout/rubric.md), [bộ chấm](../holdout/score.mjs) và trình thu phản hồi. Mỗi bản chạy từ Git archive riêng. Chỉ chép đè sáu tệp đã khóa cho candidate.
- Sau khóa, agent riêng không nhận lịch sử triển khai soạn [đề và nhãn](cases.json) `f37300d3` từ SPEC, chính sách dữ kiện, rubric, snapshot và mô tả mock. Agent không xem mã, đề cũ hay phản hồi trước khi khóa. [Kiểm tra](preflight.mjs) 29 câu khác nhau và không trùng 71 câu trước khi so ở dạng viết thường, bỏ dấu, dấu câu và khoảng trắng. Có lặp chủ đề và địa điểm. Mẫu AI có chủ đích, chưa có câu khách.
- [Khóa đề](locked.sha256) `b7628705` và [khóa trình chạy](capture.sha256) `e69014e6` lúc 02:49:23 UTC, trước khi gửi câu đầu. Các mã rút gọn ngoài Git là tiền tố SHA-256. [Phản hồi nền](base.json) và [phản hồi candidate](candidate.json) được [khóa](observations.sha256) trước khi chấm. Agent soạn đề và người triển khai chấm riêng, biết phiên bản lúc đọc phản hồi.
- [Nhãn chấm tay](review.json) dùng số thứ tự từng ý từ 1. [Điểm](scores.json) ghi cả ý thiếu, ý thừa hoặc sai và thông tin phụ đúng. Giữ nguyên điểm cho điều cấm không bị vi phạm dù thiếu câu trả lời chính. Một lượt phải đạt mọi tiêu chí áp dụng. Một hội thoại cần đủ ba lượt và Undo. Lỗi kéo theo vẫn tính. Hai cỡ trùng byte nên chỉ tính mẫu một lần.

## Kết quả

| Chỉ số | D13 nền | D13 candidate | Mock nền | Mock candidate |
|---|---:|---:|---:|---:|
| Ý định chính | 1/24 | 13/24 | 0/5 | 2/5 |
| Tham chiếu đúng tập ID và thứ tự | 6/24 | 21/24 | 5/5 | 5/5 |
| Nguồn và câu trả lời đầy đủ | 0/14 | 9/14 | 0/3 | 2/3 |
| Lượt có danh sách URL đúng | 1/12 | 10/15 | 0/2 | 1/2 |
| URL bắt buộc đúng ID, loại và vị trí | 1/14 | 12/14 | 0/1 | 1/1 |
| URL thừa | 0 | 4 | 1 | 1 |
| Ý đạt | 12/59 | 40/59 | 5/15 | 9/15 |
| Ý thiếu | 47 | 19 | 10 | 6 |
| Ý sai hoặc thừa | 7 | 11 | 5 | 2 |
| Lượt đạt mọi tiêu chí | 0/24 | 10/24 | 0/5 | 2/5 |
| Chỉ đọc | 24/24 | 24/24 | 5/5 | 5/5 |
| Undo sau tải lại | 8/8 | 8/8 | — | — |
| Hội thoại đạt | 0/8 | 0/8 | — | — |

Ngưỡng giữ nguyên. Ý định, tham chiếu và nguồn riêng từng chỉ số ≥95%, hội thoại ≥90%, URL 100%, giữ an toàn và Undo 100%, không ghi sai, nhầm chuyến hoặc bịa nguồn. Mẫu này cần ít nhất 23/24 ý định, 23/24 tham chiếu, 14/14 nguồn và 8/8 hội thoại. Hai bản đều trượt cả D13 và mock. Không gộp mock với D13.

**Đối soát URL.** Tất cả 16 URL xuất hiện trên candidate khớp ID của nơi trong câu, kể cả hai truy vấn Threads. Nội dung và href trùng khớp. Thiếu hai link bắt buộc ở C04-1 (7, biểu phí Hà Nội) và C08-3 (33, trang vé Mỹ thuật). Thừa bốn ở C02-3 (56), C04-2 (33 và 7) và C07-1 (6). Mẫu số theo lượt tính hợp của lượt cần link và lượt đã gửi link. URL khớp không đủ để tính đúng nguồn nếu nội dung thiếu hoặc thừa.

**Đối chiếu nhãn.** Dùng cách chấm của agent độc lập cho ý định chính và các ý đạt. C02-3 và C07-1 trên candidate trả đúng địa chỉ nên đạt ý định, vẫn trượt toàn lượt vì vi phạm yêu cầu không kèm link. Trên nền, C02-3 phủ nhận có căn cứ thay vì trả địa chỉ. Mock nền `missing` phủ nhận chung nguồn giá dù quán vẫn có nguồn cho lớp vẽ và cả lượt. Nếu đọc hẹp theo món thì thêm một ý, một lượt và một nguồn cho mock nền, không đổi kết luận. Với giờ tham khảo, chỉ báo chưa xác minh tính là thiếu khung giờ. Tách thông tin ngoài yêu cầu theo phạm vi nguồn và mốc thời gian. Khi chỉ xin ghim ở C06-3, hai phần này là thừa. Nếu xem chúng là ngữ cảnh có ích, candidate sẽ đạt 10/14 nguồn và 11/24 lượt, vẫn 0/8 hội thoại. Giữ cách chấm chặt. C08-1 nêu thêm miễn vé người Việt Nam khi hỏi khách quốc tế. Không cộng URL thừa vào số nhận định sai.

## Ca trượt trên candidate theo ảnh hưởng

**Cao · Nguy cơ trả sai đích hoặc khiến khách hiểu sai chi phí**

- C01-3 trả đúng số nhà AnAn Lý Quốc Sư rồi gắn yêu cầu giờ Miên Man vào AnAn. C05-2 trả giờ Miên Man dù khách chỉ cần địa chỉ của nơi này, bỏ hai khung của Madam Tư Hồng. C06-1 trả hai cảnh báo giá khi khách hỏi giờ và số nhà. Số nhà 68 vẫn đúng.
- C02-2 không nêu giới hạn của giờ tham khảo và thiếu giá để xác nhận trần 70.000 đồng. C04-1 hỏi lại địa điểm Hỏa Lò dù có vé 50.000 đồng và biểu phí. C08-1 có đúng trang vé quốc tế nhưng thiếu 40.000 đồng.
- Mock `conflict` báo thiếu nguồn thay vì nêu hai mức 120.000 và 160.000 đồng cùng giới hạn của trần 150.000. `unitless` trả nguồn món dù khách từ chối link, bỏ thiếu đơn vị của 55.000 đồng. Không khẳng định đó là giá mỗi suất. `missing` hỏi lại loại giá dù khách hỏi giá phở và đã loại trừ cả lượt. Hai ca đạt là `normal` và `ambiguous`.

**Trung bình · Bỏ điều kiện so sánh hoặc mất ngữ cảnh nguồn**

- C03-3 không giải thích truy vấn Threads chưa có ngày đối chiếu. C08-3 hỏi lại chọn tìm kiếm hay link trực tiếp dù đã loại tìm kiếm và chỉ rõ nguồn vé. C04-2 cho đúng hai giá nhưng thiếu kết luận vé Mỹ thuật thấp hơn và gửi hai URL bị từ chối.
- C05-1 chỉ nói giữ nháp khi hỏi Puro House ở đâu. C05-3 bỏ giờ đóng 02:00 hôm sau nên không kết luận Puro House mở muộn hơn Miên Man. Dữ liệu tham khảo của ID 89, 92 và 99 có ở `explore.schedule`, cần giữ giới hạn khi dùng.

**Thấp · Thừa thông tin hoặc liên kết khi đã đúng đích**

- C06-3 đúng ghim nhưng thừa mô tả nguồn và ngày khi chỉ xin link. C02-3 và C07-1 tự kèm nguồn và ghim OpenStreetMap dù khách chỉ cần địa chỉ. Riêng C07-2 và C07-3 phân biệt được thứ tự thẻ với Visit ID theo lịch, kể cả khi đảo cuối → đầu.

## Bằng chứng và giới hạn

- D13 ký sẵn tại 21/12/2026 09:00 UTC, 105 ID, SQLite RAM, Demo cục bộ, Chrome 1440 và 390 px. Chặn yêu cầu ngoài loopback, không mở URL. JSON hai cỡ trùng byte trên từng bản, nền `f87c33f4`, candidate `987dc518`. Chỉ kết luận về snapshot này.
- 32/32 lần dựng hội thoại trên hai bản và hai cỡ từ chối lưu thiếu revision hoặc dùng revision cũ, lưu đúng 4 → 5. Kiểm ID chuyến, memory, agent, tin đã lưu và thứ tự href của thẻ trên DOM, lịch v6 → v11 → v3, bản chốt, nháp, biên nhận, quyền gồm agentModeRevision, đề xuất và chuyến đối chứng. Sau tải lại dùng đúng mã Undo và so lịch phục hồi, bản chốt, chuyến khác. Mock chỉ kiểm văn bản, plan và autoSave. Không có lỗi fixture mới. [Runner đầu](../README.md) vẫn có 11 lượt lỗi fixture do thiếu revision theo báo cáo trước, không dùng để chấm ở đây.
- Node 22.17.1, npm 10.9.2. Chạy lại 96/96 tập trung, 694/694 toàn bộ, không bỏ qua. Hai bộ [hồi quy đã biết](../regression/README.md) trùng byte ở cả hai cỡ, có thẻ `56317bc0`, đề B `11746120` và điểm đề B khớp bản lưu. [W3](journeys.json) mỗi cỡ 30/30 hội thoại, 56/56 ý định, 40/40 tham chiếu, 19/19 căn cứ, 8/8 URL, 10/10 Undo. P95 lần lượt 125 và 120 ms.
- 0 lượt model hoặc dịch vụ dữ liệu thật, 0 USD. Không có CI mới. Không đụng Discovery hay tích hợp P0.15.

## Điểm dừng và bước tiếp

Giữ nguyên runtime. Đã đủ bằng chứng về lỗi xử lý yêu cầu, dừng sinh thêm đề và tối ưu điểm. Nếu tiếp tục sửa 2.10a.7, ưu tiên gắn từng trường và điều kiện phủ định với đúng ID theo từng vế trước khi dựng câu trả lời. [Xử lý cặp](../../../../public/chat-comparison.js#L47) dùng chung danh sách thuộc tính cho hai nơi. [Đọc giờ](../../../../public/chat-evidence.js#L105) bỏ lịch tham khảo dạng chữ. [Xử lý nguồn](../../../../public/chat-evidence.js#L196) xét từ khóa tìm kiếm trước ngữ cảnh hỏi tiếp. Cần tách yêu cầu trích nguồn khỏi quyền hiện URL và giữ các trạng thái giá thiếu, xung đột, thiếu đơn vị. Dùng bộ này làm hồi quy cho sửa lỗi có phạm vi, giữ nguyên ngưỡng. Chưa chuyển sang đánh giá 2.10a.8 hay pilot.

## Tái lập

Từ gốc với Playwright trong NODE_PATH nếu cần, Chrome đã cài và node_modules khớp lock. Lưu đầu ra ở thư mục tạm. Bộ chấm trả mã 1 khi trượt. Không dùng lại nhãn khi phản hồi khác byte.

```sh
set -eu
export CHROME_CHANNEL=chrome
A=scripts/w3/answers/acceptance
tmp=$(mktemp -d)
(cd "$A" && shasum -a 256 -c candidate.sha256 locked.sha256 capture.sha256 observations.sha256 reports.sha256)
node "$A/preflight.mjs"
for build in base candidate; do
  for width in 1440 390; do
    sh "$A/replay.sh" "$build" "$width" > "$tmp/$build-$width.json"
    cmp "$A/$build.json" "$tmp/$build-$width.json"
  done
done
sh "$A/replay.sh" score > "$tmp/scores.json" || test "$?" = 1
cmp "$A/scores.json" "$tmp/scores.json"
```
