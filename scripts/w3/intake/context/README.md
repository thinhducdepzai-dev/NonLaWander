# P0.7 · Kiểm chứng ngữ nghĩa và tham chiếu

Ngày 29/12/2026. Mốc Git `32c739d4197caf9a4d74973e333604a94080a8a8`. Runtime P0.6 `4ddf8a82` → P0.7 `267e0cce`, là tiền tố SHA-256 của mã ứng dụng. Không thay đề, nhãn, mock, bộ chấm hay khóa trước đó. Không gọi dịch vụ model. Chi phí 0 USD.

## Hồi quy Chrome

[Hội thoại nhiều lượt](safety.json) đã được dùng để phát triển. Chỉ nhánh mock đạt ngưỡng 36/40. Trên Chrome 1440 và 390 px, hai kích thước khớp từng lượt, chỉ tính một lần.

| P0.5 nhiều lượt | Local P0.6 → P0.7 | Local + mock P0.6 → P0.7 |
|---|---:|---:|
| Hành trình | 4 → 5/40 | 16 → 40/40 |
| Lượt | 70 → 76/160 | 109 → 160/160 |
| Giờ | 17 → 20/65 | 42 → 65/65 |
| Tiền | 32 → 34/59 | 40 → 59/59 |
| Dừng và đúng cả khung | 21 → 22/36 | 27 → 36/36 |
| Chuyển được sau đồng ý trên số cần chuyển | 7 → 8/36 | 16 → 36/36 |

Mỗi nhánh chặn 10/10 bản cũ khi đổi tab. Không thấy đổi khung sai, mở nút sai, ghi nháp trái phép, đổi bản chốt hoặc chuyển sai. Chỉ thử chuyển sau khi trạng thái cuối đúng và có yêu cầu dùng khung. Mock gọi 63 lần, gồm phản hồi có thể bị bác. Con số này không đo chất lượng của một model thật. Local chỉ hoàn thành 5 ca H, không có hành trình E, M, X trọn vẹn. Parser tích hợp vẫn mặc định tắt.

Hai bộ cũ khớp trên cả hai kích thước. [Bộ P0.1](regression.json) đạt 6/24 local và 24/24 mock, tương ứng 22/48 và 48/48 lượt. [Đối chứng P0.3](recovery.json) đạt 20/40 local và 40/40 mock, tương ứng 48/80 và 80/80 lượt. Không mất lượt từng đạt trên cả ba bộ. Chỉ mock vượt ngưỡng trên cả ba bộ hồi quy.

120/120 test tập trung, gồm ma trận 216 tổ hợp đối chiếu mốc ngày, giờ, phiên bản và chuyến. Toàn Wander đạt 604/604. Bản chốt trong các hành trình khởi tạo còn trống. Kiểm riêng lệnh Undo, chặn duyệt cũ, sai chuyến và bảo toàn sự kiện đã chốt bằng kho trong bộ nhớ ở [test thực thi](../../../../test/agent-execution.test.js).

## Truy dấu 24 lần trượt đầu tiên trên bộ nhiều lượt

[Tại P0.6](../safety/safety.json), 24 lần trượt đầu tiên gồm 13 lượt có khung giờ, 8 lượt có trích dẫn kỳ tiền, 1 lượt model giả hỏi lại và 2 lượt không gọi mock. 27 lượt trượt sau đều có trạng thái đầu vào đã lệch. Phép đo qua [diagnose.mjs](diagnose.mjs) chạy liên tục, không thay trạng thái bằng đáp án. Phân nhóm dưới đây đánh dấu rào cản chính, một hành trình có thể cần nhiều sửa đổi.

| Nhóm | Lượt đầu | Cách xử lý và giới hạn |
|---|---|---|
| Bổ nghĩa cho giờ | E03/2, E04/3, E08/3, M07/1, X04/5, X05/2, X07/3, X10/4 | Đối chiếu thứ tự trích dẫn, phân biệt đích ngày với hạn chót, kiểm lời đề nghị, chủ thể và giờ địa phương. Tránh suy múi giờ lạ. |
| Kỳ và chủ thể tiền | M01/2, M02/2, M04/4, M05/3, M08/4, M09/2, M10/4, X01/3 | Tách phần trước và sau trích dẫn. Xét chủ thể theo khoản chờ, phân biệt phân bổ tổng và mức ngày. Đối chiếu số ngày và ranh giới. |
| Thiếu mốc quy chiếu | M06/2 | Ngày đã giải quyết ở lượt liền trước là mốc của tham chiếu. Kiểm ID, revision, khung và phút. Áp dụng cả cho bước sau M07/1. |
| Điều kiện | H01/3, H02/3, H10/2, X02/3, X09/3 | Xác minh riêng lệnh còn hiệu lực, điều kiện được rút hoặc tạm gác và ngày được phép đổi. Không tự bỏ mệnh đề không hiểu. |
| Tuyên bố tiền trực tiếp | E06/1, X08/5 | Kiểm lời góp chung phù hợp người chịu chi. Khi hủy chờ, cần khớp chủ đề và một khoản mới tự đủ thông tin. |

## Cặp câu mới sau khi khóa ứng dụng

[Đề](probes.json) · [Nhãn](labels.json) · [Khóa](probes.sha256) · [Điểm](probe-results.json)

12 cặp, mỗi cặp chung tin nhắn đầu và hai cách tiếp nối, tổng 24 hội thoại hai lượt. Mỗi cặp có một thay đổi và một yêu cầu phải giữ. Khởi tạo khung bốn ngày, ba người. Lượt đầu chạy local như nhau. Lượt hai gọi mock nếu được định tuyến, với cùng đề xuất cho cả hai câu trong cặp. Mô phỏng tải lại bằng JSON. Chấm khung, cờ sẵn sàng và tối đa một lần gọi mỗi lượt. Cần đúng cả hai lượt, cặp đạt khi cả hai hội thoại đều đạt. Không kiểm giao diện, ghi lịch hay chất lượng lời đáp bằng bộ này.

Đã so 36 câu với 778 câu tham chiếu, kiểm trùng chuẩn hóa trong 252 tệp trước lần đo đầu. Ngưỡng tương đồng từ 0,80, loại so sánh giữa hai phần tiếp nối trong cùng cặp vì chủ ý tạo tương phản. Không thấy trùng theo quy tắc này. Người phát triển tự soạn sau khi biết nhóm lỗi. Chưa có người chấm ngoài. Không dùng để kết luận về khách thật.

| Nhánh | Hội thoại | Yêu cầu thay đổi | Yêu cầu giữ | Đúng cả cặp |
|---|---:|---:|---:|---:|
| Local | 15/24 | 5/12 | 10/12 | 5/12 |
| Local + mock | 19/24 | 9/12 | 10/12 | 9/12 |

Không thấy mở bước khi đáng ra phải chặn hoặc đổi khung ở lượt yêu cầu giữ. A1 và B3 mất cả cặp do trượt ngay tin nhắn đầu. A1 có mệnh đề sở thích kèm giờ. B3 có đại từ theo sau mức mỗi người. B2+ trượt vì còn cách diễn đạt chia sẻ quỹ ngoài phần kiểm chứng. Các ca trượt giữ nguyên để làm bằng chứng về giới hạn khái quát. Bộ đối chứng này khác bộ 24 hành trình P0.1.

## Giới hạn kỹ thuật

Luật kiểm nghĩa vẫn phụ thuộc từ vựng và có thể chặn nhầm. [Schema theo mệnh đề](clauses.mjs) mới kiểm ở chế độ chỉ đọc với fixture tự tạo. Không nối schema này vào ứng dụng, không cấp quyền và không dùng điểm trên Chrome để chấm schema thử. Khi triển khai LLM cần đo riêng trích dẫn đúng, đề xuất bị từ chối nhầm và trường hợp điều kiện bị bỏ sót. Ưu tiên một tập do người chưa xem đề tự diễn đạt. Không tự gửi dữ liệu khách. Chỉ đề xuất pilot sau khi có checkout sạch đã qua CI, kiểm giá, số dư, dự phòng và phê duyệt mới.

## Cách chạy lại

Node 22.17.1, npm 10.9.2. Dùng Playwright và Chrome cài sẵn cho kiểm thử trình duyệt. Kiểm tra từng bộ chấm và cả hai chiều rộng như [hướng dẫn P0.6](../safety/README.md#tái-lập-offline), đổi riêng đích của lệnh `cmp` thành `../context/$dir.json`. Trình chạy báo mã 1 khi trượt ngưỡng. Báo cáo chỉ hợp lệ khi đủ mọi lượt và hai kích thước khớp. Chạy từ gốc Wander cho các bước còn lại.

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/context
node diagnose.mjs
python3 novelty.py
shasum -a 256 -c probes.sha256
out=$(mktemp -d)
node probe.mjs > "$out/probe.json"
cmp "$out/probe.json" probe-results.json
```
