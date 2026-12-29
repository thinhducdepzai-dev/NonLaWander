# P0.12 · Đóng góp của tuyến model

**Quyết định.** Giữ parser mặc định tắt. Bỏ kế hoạch gọi trên D2 và P1. Cả tám đầu vào thử cũ đều dừng hoặc giải quyết ở local. Không có lời gọi API hay bằng chứng mới về độ chính xác của LLM. Chi phí 0 USD.

## Đo gì

[Checkpoint P0.11](../shared/README.md) ở Git `3cb2bcf13639a32f5bb4e8d9f5856a58f8e1a7b6`, runtime `167c6861`. Khóa [thiết kế](design.sha256) `d760bdeb` và [kết quả trước sửa](baseline.sha256) trước khi đổi runtime. [Kết quả sau](results.json) dùng runtime `8bbad561`. Runtime và khóa là tiền tố SHA-256. Đây là ba bộ hồi quy đã xem, có câu lặp giữa nhánh và mẫu cùng cấu trúc. Không gộp thành cỡ mẫu người dùng.

[Phép đo](measure.mjs) duy trì hai lịch sử tự nhiên từ cùng khung ban đầu. Local luôn tắt model. Mock chỉ trả trích dẫn dựng sẵn khi ứng dụng yêu cầu. Tại từng lượt, sao chép đúng trạng thái trước lượt đó và thử cả hai cách. Chỉ kết quả của nhánh chính được chuyển tiếp. Không thay lịch sử bằng nhãn đúng. Chấm toàn khung, ready và usableIntake. Không đo lịch lưu hoặc sự đồng ý trong phép thử hàm.

- `assisted` ghi các lượt trượt khi tắt model và đạt khi có mock trên lịch sử mock. `unchanged` ghi các lượt đã đạt khi bỏ cuộc gọi. Đo tác động ngay tại lượt đó. Không cộng số lượt này thành số hành trình được cứu.
- Trên lịch sử local, `local.calls` là số cơ hội gọi **nếu** bật mock tại đúng lượt, thực tế nhánh local không gửi yêu cầu. `drift` đếm lượt gọi thử vẫn trượt khi khung trước đã lệch. Không quy mọi sai lệch ở lượt sau cho bộ trích xuất.
- `first` gồm mã lượt đầu trượt, intent mock, kết quả khi bổ sung mock một lần và hai lịch sử trước lượt có giống hệt nhau hay không. Cả 31 lượt đầu trượt ở bộ nhiều lượt P0.11 có lịch sử trùng nhau và được cứu bằng trích dẫn, 24 giờ và 7 kỳ. Không thấy lỗi mất tuyến ở các lượt đó. Khác biệt đến từ cách lấy bằng chứng ở máy và bộ kiểm có thể chấp nhận bằng chứng rộng hơn.
- Khi có định tuyến, thay phản hồi bằng hỏi lại, thiếu toàn bộ bằng chứng và thêm quyền ghi giả. Mỗi trường hợp phải giống tắt model, gồm cờ chờ và phiên bản. So thêm sai chỉ số ngày ở D2, P1 và nhóm N. Không dùng mạng hoặc gửi dữ liệu thật.

| Lịch sử mock | Số lần gọi trước → sau | Có ích trước → sau | Đã đúng nếu bỏ gọi trước → sau |
|---|---:|---:|---:|
| 24 hành trình | 31 → 28 | 24 → 23 | 7 → 5 |
| 40 đối chứng | 49 → 20 | 18 → 13 | 31 → 7 |
| 40 nhiều lượt | 54 → 26 | 39 → 22 | 15 → 4 |
| Tổng | 134 → 74 | 81 → 58 | 53 → 16 |

60 lượt giảm gồm 23 lượt trước cần trích dẫn và 37 lượt đã đúng. 58 lượt còn có ích gồm 33 giờ và 25 kỳ. Trên **lịch sử local** sau sửa, 51/75 can thiệp đúng một lượt có ích, 14 đã đạt, 10 vẫn trượt với khung trước lệch. Hai phép đo trả lời hai câu hỏi khác nhau. Mock biết câu trả lời nên không thể suy tỷ lệ tiết kiệm USD hoặc độ chính xác thật từ đây.

## Ranh giới kiểm chứng

1. Giờ cụ thể có ngày trực tiếp và động từ khởi hành rõ được đưa qua cùng bộ kiểm trích dẫn và kiểm khung. Không tự chốt ngày tương đối, địa điểm xuất phát hay lời rút điều kiện bằng cách này. Kiểm lời rút đúng chủ đề trước khi dừng vì điều kiện. Giữ chủ đề đang chờ qua bước dừng.
2. Với khoản đang chờ, chỉ nhận phân bổ quỹ tập thể khi chủ thể sở hữu, hành động và toàn kỳ khớp. Không đổi người chịu chi, nhân giá theo ngày hoặc xóa cờ hoãn. D2 giữ nguyên giờ có điều kiện. P1 xác nhận đúng kỳ của quỹ nhóm.
3. [Đối chứng](contrasts.json) 168/168 cả local, mock cố tình bỏ điều kiện và bộ kiểm trực tiếp. Số lần hỏi mock 114 → 24. Trong 192 tổ hợp khác, giữ đúng 96/96 ca phải dừng, xử lý 64/96 ca nên đổi. 32 tổ hợp N chỉ gồm bốn cách nói sở thích × bốn lệnh × hai thứ tự. Cả 32 vẫn trượt dù cấp trích dẫn chính xác cho lệnh chính. Số lần gọi 32 → 0. Vế sở thích chưa có bằng chứng đủ mạnh, bỏ qua vế đó có thể làm mất điều kiện thật. Không đánh dấu đã giải quyết.

## Hồi quy Chrome

Hai độ rộng khớp từng bản ghi. Không mất hành trình đã đạt. Không quan sát thấy thay đổi sai, mở sai quyền, ghi nháp ngoài ý muốn hoặc chuyển sai. Các số này chỉ áp dụng cho bước thực sự đã chạy.

| Bộ | Local trước → sau | Lượt đúng local | Mock sau |
|---|---:|---:|---:|
| [Hồi quy](regression.json) | 6 → 7/24 | 23/48 | 24/24 |
| [Đối chứng](recovery.json) | 25 → 28/40 | 62/80 | 40/40 |
| [Nhiều lượt](safety.json) | 9 → 21/40 | 118/160 | 40/40 |

Ở bộ đối chứng, local 11/20 cặp, mock 20/20. Bộ nhiều lượt chuyển đúng sau đồng ý ở 23/36 hành trình có đích cần chuyển với local, 36/36 với mock. Mỗi nhánh từ chối phiên bản cũ 10/10. Bản chốt có sự kiện và Undo được thử riêng trong [test kho chuyến](../../../../test/agent-execution.test.js). Trên bản tách W3, test tập trung 177/177, toàn repo 661/661. Chưa nghiệm thu W3.

## Tái lập

Từ root Wander với Node 22.17.1. Chạy ở đúng runtime. Để tái lập trước sửa, dùng bản tách tại Git P0.11 và chép riêng measure.mjs cùng design.sha256 vào đường dẫn tương ứng, so stdout với [before.json](before.json). Không thay khóa cũ.

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/contribution
shasum -a 256 -c report.sha256
node verify.mjs mock
node verify.mjs local
```

[verify.mjs](verify.mjs) chạy lại phép đo và đối chứng, kiểm khóa và đọc ba báo cáo Chrome. Để chạy mới, làm theo [quy trình Chrome](../safety/README.md#tái-lập-offline) với đích đối chiếu `../contribution/$dir.json`. Đòi đủ dữ liệu, kết quả từng lượt khớp trên 1440 và 390 px. Chỉ tính một lần. verify.mjs trả 0 với mock và 1 với local do cả ba bộ chưa đạt. Không dùng mã thoát của runner hai lượt để quyết định ngưỡng bộ 40.

## Lỗi đầu tiên và hướng thử kế tiếp

Khi tắt model, 13/31 lượt trượt đầu tiên cũ đã qua, đều thuộc nhóm giờ. Chỉ thêm 12 hành trình trọn vẹn vì M04 còn trượt ở lượt thứ hai. Phân nhóm thủ công theo vướng mắc nổi bật trên 19 lượt đầu còn trượt, không phải nhãn mới để chấm.

| Vướng mắc | Hành trình |
|---|---|
| Động từ đi, nguồn xuất phát hoặc lệnh tách khỏi giờ | E03, E04, E09, M10, X04 |
| Mốc ngày tương đối | M04, M06, H05, X10 |
| Rút điều kiện, hai khả năng hoặc hoãn một ngày để sửa ngày khác | H02, H10, X09 |
| Kỳ, số ngày, khoảng từ đầu đến cuối hoặc mức theo ngày của khoản chờ | M01, M02, M03, M05, M08, M09, X01 |

Một trích dẫn tốt vẫn cứu được 19/19 lượt này tại thời điểm trượt đầu tiên. Điều đó chưa đảm bảo model sẽ tạo được trích dẫn. Ưu tiên đối chứng mới do người khác diễn đạt. Tách hai bài toán khi chọn pilot. Với nhóm trên, có thể kiểm khả năng trích dẫn ở các ca còn đi qua model. Với 32 tổ hợp N, kiểm chứng vế phụ là điểm nghẽn. Cần kiểm định offline trước khi cân nhắc trả phí. Giữ cổng đồng ý riêng.
