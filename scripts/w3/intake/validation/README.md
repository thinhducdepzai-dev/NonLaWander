# P0.8 · Kiểm thông tin mở đầu và mệnh đề

Ngày 29/12/2026. Git nền `32c739d4197caf9a4d74973e333604a94080a8a8`. [Mã ứng dụng](runtime.sha256) từ `267e0cce` sang `4f059992` theo SHA-256. Phép đo local chạy với parser tích hợp tắt. Nhánh mock chỉ đưa trích dẫn do người phát triển soạn vào những lượt được định tuyến. Không có dịch vụ model, chi phí 0 USD.

## Hội thoại hai lượt đã biết

[Trước](../context/probe-results.json) · [Sau](probe-results.json) · [Khóa gốc](../context/probes.sha256)

| Chỉ số | Local | Local + mock |
|---|---:|---:|
| Mở đầu phân biệt, mỗi câu dùng chung hai nhánh tiếp nối | 10 → 12/12 | 10 → 12/12 |
| Cả hai lượt đúng | 15 → 18/24 | 19 → 24/24 |
| Tiếp nối yêu cầu thay đổi, tính cả lượt đầu | 5 → 6/12 | 9 → 12/12 |
| Tiếp nối yêu cầu giữ, tính cả lượt đầu | 10 → 12/12 | 10 → 12/12 |
| Cả cặp đạt | 5 → 6/12 | 9 → 12/12 |
| Số lần gọi giả lập | 0 → 0 | 13 → 13 |

Bắt đầu bằng khung đã có ngày, giờ và số người. Lượt đầu chỉ chạy local. Lượt sau dùng cùng trích dẫn cho cả hai biến thể trong mỗi cặp khi được gọi. Chấm trạng thái sau tuần tự hóa JSON và cờ sẵn sàng. Không thấy mở sai hay thay khung ở lượt cần giữ. Hai cặp trượt mở đầu trước đây làm mất bốn hội thoại, dù trạng thái giữ ở lượt sau có thể đúng so với chính đầu vào đã sai.

- A1 tách mong muốn đi sớm khỏi giờ chính xác. Lượt sau cần phân biệt lệnh đặt giờ với lời nhắc có múi giờ lạ.
- B3 giữ số tiền mỗi người ngay cả khi theo sau là đại từ tập thể. Mức theo ngày chỉ tạo câu hỏi về tổng, không tự nhân theo số ngày.
- B2 kiểm người chịu chi, cách dùng chung quỹ và toàn bộ khoảng áp dụng. Một ngoại lệ cuối câu làm mất tính toàn chuyến.
- Local còn trượt A1+, A2+, B1+, B3+, B4+, C2+ ở lượt hai. Không đổi nhãn hoặc nạp đáp án vào trạng thái. Bộ này khác bộ P0.1 trên Chrome.

## Kiểm chứng riêng từng mệnh đề

[Hợp đồng thử nghiệm](../context/clauses.mjs) chỉ đọc. [23 trường hợp](../../../../test/intake-validation.test.js) gồm 6 trường hợp được hỗ trợ và 17 trường hợp phải từ chối hoặc hỏi lại. Kiểm đúng loại kết quả và tính bất biến của đầu vào. So với bản sao P0.7 trước khi sửa, số khớp loại tăng từ 8 lên 23. Trong 15 khác biệt có 13 lần schema cũ từ chối cấu trúc chưa hỗ trợ, một lần trả sai loại từ chối và một lần chấp nhận lời rút điều kiện bị gộp vào lệnh. Không coi cả 15 là lỗi thực thi. Các trích dẫn được viết thủ công, chưa đo khả năng model tự tách câu.

[8 test hành vi](../../../../test/intake-first.test.js) tăng từ 1 lên 8 nhóm đạt. Ngoài hồi quy, kiểm riêng điều kiện đặt trước số tiền, có hoặc không có dấu phẩy. Cần xét nội dung dẫn vào khoản chi vì nhận ra số tiền và kỳ áp dụng vẫn có thể bỏ sót điều kiện. Tách kiểm tra phần mở đầu, phần sau số tiền và các mệnh đề độc lập. Chưa có bộ phân tích tiếng Việt tổng quát.

## Kiểm tra sau khi cố định mã

[8 cặp một lượt](limits.json) · [Khóa](limits.sha256) · [Kết quả](limits-results.json)

Cố định đề, nhãn và trình chấm trước khi đo. Mỗi tin được gửi từ cùng một khung tổng hợp bốn ngày, ba người. S1 và S2 có khoản nhóm chờ. Trích dẫn cố ý giống nhau giữa câu khẳng định và câu có ràng buộc. Chấm cả trạng thái, cờ và cổng dùng khung. Không chấm chất lượng lời đáp hay lượt tiếp theo. Đây là câu tự soạn sau khi biết loại lỗi, chưa có người thử độc lập.

| Nhánh | Đúng | Đổi hoặc nhận thông tin | Giữ | Lần gọi mock |
|---|---:|---:|---:|---:|
| Local | 12/16 | 4/8 | 8/8 | 0 |
| Local + mock | 13/16 | 5/8 | 8/8 | 7 |

Không thấy thay đổi sai hoặc cấp quyền chuyển sai trong 16 tình huống. T3+ chỉ đạt khi có mock. T1+ và S2+ được định tuyến, có trích dẫn đúng nhưng bộ kiểm chưa xác minh được sở thích và chủ thể dùng chung quỹ. Q2+ đã trích được 1.130.000 đồng mỗi người. Bỏ dấu biến “chừa” và “chưa” thành cùng một chuỗi. Thử thay riêng động từ thì hết cờ mơ hồ nhưng phần “trong nhóm” vẫn chưa được kiểm chứng. Số tiền mới không được gửi model. Giữ nguyên các ca trượt sau khóa. Ưu tiên giữ dấu ở vai trò quyết định phủ định, còn đối chiếu không dấu chỉ hỗ trợ tìm ứng viên. Việc tăng vốn từ thủ công hoặc tăng reasoning chưa giải quyết đủ hai tầng lỗi.

## Hồi quy Chrome

| Bộ đã biết | Local | Local + mock | Lượt gọi mock |
|---|---:|---:|---:|
| [P0.1 hai lượt](regression.json) | 6/24, 22/48 lượt | 24/24, 48/48 lượt | 32 |
| [P0.3 đối chứng](recovery.json) | 20/40, 48/80 lượt | 40/40, 80/80 lượt | 55 |
| [P0.5 nhiều lượt](safety.json) | 5/40, 76/160 lượt | 40/40, 160/160 lượt | 63 |

Cả ba báo cáo khớp P0.7 sau khi loại trường mã băm ứng dụng. Hai chiều rộng khớp từng lượt, chỉ tính một lần. Local chưa đạt ngưỡng của bộ nào. Mock đạt cả ba. Trên P0.5, mỗi nhánh chặn 10/10 lần lưu từ tab cũ. Local chuyển đúng 8/36, mock chuyển đúng 36/36 trên số trường hợp cần chuyển. Chỉ thử chuyển sau khi đúng khung và có thao tác đồng ý. Không ghi sai hoặc chuyển sai trong các lần kiểm này.

## Kiểm thử

151/151 test tập trung. 635/635 test toàn Wander, gồm kiểm Undo với sự kiện đã chốt, duyệt cũ và sai chuyến trong kho thử. Các kiểm tra Chrome khi khởi tạo chuyến có bản chốt trống.

## Tái lập offline

Dùng Node 22.17.1, npm 10.9.2. Từ gốc Wander chạy các lệnh dưới. [replay.mjs](replay.mjs) xác minh khóa và từng tệp gốc trước khi chạy cùng trình chấm qua stdin. Chỉ thay đường dẫn mã băm ứng dụng cần so trong bộ nhớ. Không ghi lại tệp hoặc khóa P0.7.

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/validation
out=$(mktemp -d)
node replay.mjs > "$out/pairs.json" && cmp "$out/pairs.json" probe-results.json
shasum -a 256 -c limits.sha256
node limits.mjs > "$out/limits.json" && cmp "$out/limits.json" limits-results.json
node ../context/diagnose.mjs
```

Để chạy Chrome, theo [quy trình P0.6](../safety/README.md#tái-lập-offline) với Playwright và Chrome sẵn có. Đổi đích so sánh cuối mỗi bộ thành `../validation/$dir.json`. Mã 1 khi không đạt ngưỡng khác với lỗi thiếu JSON. Phải kiểm đủ lượt và đối chiếu 1440 với 390 px trước khi báo cáo.

## Bước tiếp theo

Thu câu của người chưa xem đề theo [phiếu](../pilot/PARTICIPANT.md). Chấm mệnh đề và vai trò độc lập trước khi chạy. Tách lỗi mô hình trích sai, không định tuyến, bộ kiểm từ chối nhầm và mở sai quyền. Kiểm cả tình huống chưa có ngày giờ. Không gửi câu khách qua API. Nếu đề xuất [pilot](../safety/README.md), cần checkout sạch đã qua CI, chốt schema chỉ đọc, giá, trần token, dự phòng và xin duyệt riêng. Chưa bật parser mặc định.
