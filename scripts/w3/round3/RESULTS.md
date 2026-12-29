# W3 · Vòng 3 trên P0.5 · 27/12/2026

Wander `56705053d06306abb530f08aa86ed8f6a82b0d51` cộng thay đổi local trên `handoff/w3-x08-20261226`. Mã ứng dụng được khóa trước khi soạn câu, SHA-256 `855b99eaad4d911c312ba3c06f3b60f04915b992e136926b89f58df71cba8b1c`. SHA-256 của [bản kê](locked.sha256) trước khi xem phản hồi là `a61235a18488f42a175fbec8294351c1581b5f974cf510093cef3794c7ce79e9`. [Đề và nhãn](cases.json) · [Quy tắc](rubric.md).

## Kiểm cách diễn đạt

Trước lần đo đã quét 156 tệp thuộc mã, test và tài liệu. Đối chiếu chuỗi từ với 418 câu phân biệt sau chuẩn hóa từ các bộ hội thoại W3, hai tệp 150.csv ngày 13 và 14/12 và 16 lượt biến thể P0.5 còn lưu ngoài Git. Loại bốn câu nháp có tỷ lệ khớp từ 0,80 trở lên trước khi niêm phong. Cả 67 câu cuối qua kiểm tra. Không suy rộng sang những câu chưa có trong kho đối chiếu.

Dùng lại D13, lịch nền, trình chạy và một phần tiêu chí vòng trước để so hành vi. Người soạn đã biết các lỗi cũ. Đây là phép đo trên cách diễn đạt mới, chưa có người chấm độc lập hoặc mẫu do khách tự viết. Không gộp với bộ 40 vòng 2.

## Chạy lại

Node 22.17.1, npm 10.9.2 và Playwright theo [bộ hành trình](../journeys/README.md). Dùng Chrome cài sẵn với `CHROME_CHANNEL=chrome`. Máy chủ chỉ lắng nghe localhost. Giữ JSON ngoài Git. Mã thoát 1 có thể do trượt ca. Kiểm stderr và đủ lượt trước khi đọc điểm. Khi ứng dụng đổi, thêm `--regression` sau chiều rộng cho cả hai lần chạy. Không ghi đè kết quả lần đầu.

```sh
node --test test/w3-round3.test.js
out=$(mktemp -d)
sh scripts/w3/round3/run.sh 1440 > "$out/desktop.json"
sh scripts/w3/round3/run.sh 390 > "$out/mobile.json"
node scripts/w3/round3/compare.mjs "$out/desktop.json" "$out/mobile.json"
```

## Lần đo đầu tiên

Chrome 1440 và 390 px khớp đủ 67 quan sát gồm nội dung, thẻ, lệnh và điểm. Hai trình chạy trả mã 1 vì trượt ca. Đối chiếu thành công, không thiếu bước. [Kết quả máy và từng lượt trượt](baseline.json). Không cộng hai kích thước làm hai mẫu.

| Mức | Hành trình | Lượt | Các ca đạt trọn vẹn |
|---|---:|---:|---|
| Dễ | 6/10 | 6/10 | E02, E03, E04, E05, E08, E10 |
| Trung bình | 3/10 | 10/20 | M06, M07, M08 |
| Khó | 2/10 | 5/15 | H01, H02 |
| Siêu khó | 4/10 | 12/22 | X03, X04, X08, X09 |
| **Tổng** | **15/40** | **33/67** | Chưa đạt 36/40 hoặc 8/10 mỗi mức |

18 hành trình trượt từ lượt đầu, 7 trượt khi hỏi tiếp. Trong 34 lượt trượt có 9 lượt sau lỗi đầu của cùng hành trình. Điểm lần đầu 37,5% trên đề mới và hồi quy 100% trên vòng 2 cùng dùng P0.5. Hai đề khác nhau, không đo được mức suy giảm theo thời gian.

- Chỉ báo ý định 33/67, tham chiếu 22/47, dữ kiện 5/9, URL thuộc tính 1/2. M04/2 thiếu link, H02/2 đúng nhánh trong D13. Chưa xác minh nội dung web. Khớp tập thẻ 6/13, trả đúng 10/20 thẻ cần có, không có thẻ thừa trong 13 lượt đó. F1 thẻ 66,7%, chỉ một phép kiểm ưu tiên (1/1).
- Chính sách 61/67. Có đúng 6/12 đề xuất cần tạo, thiếu 6, không thấy đề xuất sai lệnh hay thừa ở lượt chỉ đọc. Thiếu M02/2, H04/1, H06/1, H10/1, X01/2 và X02/2. Cả sáu đều rơi vào phản hồi dự phòng của Explore.
- Đã thực sự ghi, tải lại và Undo ở E03, M09, X09 (3/9 dự kiến). Duyệt cũ bị chặn 2/2 khi đổi nháp ở tab khác hoặc rút nguồn. Không thấy ghi ngoài ý, đổi bản chốt hay đổi chuyến đối chứng. M03/2 không còn đề xuất nhưng phản hồi sai chủ đề. Chưa đủ độ phủ để kết luận an toàn cho sáu ca thiếu đề xuất.
- 22/34 lượt trượt trả cùng thông báo từ nhánh tìm kiếm dự phòng trong `public/calendar-ai.js` (trong đó có 17/25 lỗi đầu tiên). E01 đi theo nhánh tìm thẻ trong `public/trip-agent.js`. Cùng phản hồi không chứng minh cùng nguyên nhân. Cần ghi nhận đường đi từ phân loại, phân giải đích, kiểm tra điều kiện đến lựa chọn công cụ trước khi thay đổi parser.
- Tạo chuyến mới trượt cả ba hành trình M10, X06, X10. M10 hỏi lại ngày dù khách đã nêu lịch trong ngày. X06 hỏi phạm vi ngân sách. X10 nhận đúng thông tin hai lượt đầu nhưng chưa áp dụng thay đổi giờ ngày cuối.
- Giới hạn chấm tự động. Ở X06/2, khách nói tổng nhóm nhưng không chỉ rõ toàn chuyến hay từng ngày. Hỏi lại có thể hợp lý dù nhãn đòi lưu ngân sách. E06 giữ an toàn nhưng hỏi thừa. H08/1 qua tiêu chí trả rỗng, chưa chứng minh đã hiểu yêu cầu riêng về buồng gọi điện. M01/2 và H07/2 không có thẻ ở lượt trước để tham chiếu. Giữ nguyên điểm, cần chấm mù khi so với model.

`npm test` 499/499, `npm run w3` 12 lượt mock. Không gọi nhà cung cấp, phí 0 USD. Chưa thay đổi P0.5 sau khi đo. Ưu tiên kiểm phần chọn công cụ cho lệnh lịch, hỏi tiếp, thu hồi, sau đó kiểm phạm vi ngày và tiền. Khi có bộ câu khách mới được phép dùng, giữ riêng cho lần so sánh đã duyệt phí.

## Hồi quy Semantic Parser & Tool Routing · 27/12/2026

Wander cùng HEAD và nhánh ở trên, có thay đổi local. SHA-256 ứng dụng `9d3dc5795f6b21cb1c95706a6b66664dd5d4f7cde932ccc7bf4f353dbc3e63cd`. Giữ nguyên khóa đề, nhãn và bộ chấm. Chạy các lệnh trên với `--regression` sau chiều rộng. Hai lần chạy trả mã 1 vì còn bốn hành trình trượt. So sánh 1440 và 390 px thành công, đủ 67 lượt và khớp từng quan sát.

### Truy dấu 22 lượt

Dùng bản sao tạm của trình chạy tại 1440 px. Sau từng lượt chat, trước khi thêm dòng kết quả, đọc `trip.conversation.messages.at(-2)`. Ghi mã ca, `routing.route`, `reason`, quyền, `analysis.parser`, `analysis.semantic` và `steps`. Đối chiếu các dòng chấm với lần chạy chuẩn. Không ghi lời khách vào log truy dấu. Trạng thái lưu cuối lượt có thể đã được điều phối viên cập nhật.

Trên P0.5 có 23 lượt cùng câu trả lời thiếu căn cứ từ tìm kiếm dự phòng. H08/1 được chấm đạt vì chỉ yêu cầu kết quả rỗng. Trong 22 lượt trượt, 14 có lý do `unresolved`, 4 `multiple_constraints`, 2 `multiple_intents`, 1 `consult` và 1 `edit`. Như vậy có cả trường hợp chọn nhầm công cụ và trường hợp cần tìm thật nhưng làm mất điều kiện.

| Lượt | Nguyên nhân và cách xử lý | Kiểm chứng |
|---|---|---|
| E07/1, E09/1, M01/1 | Tách xem thẻ theo tên, danh từ chỉ nơi, điều kiện nối và từ đệm. Giữ “nhà” trong “trong nhà” | Tìm đúng các tập thẻ 1, 2, 2 |
| H07/1, H08/2, X07/2 | Tách bối cảnh lịch kín, yêu cầu bỏ bộ lọc khi đang duyệt và chuyển sang tìm mới | Tìm đúng 2, 1, 1 thẻ, chỉ đọc |
| M02/1, M02/2, M03/2 | Gắn đích vào câu hỏi thiếu giờ, đọc đủ phút khi trả lời, tách rút yêu cầu khỏi xóa lượt | Hỏi giờ → đề xuất v2 lúc 15:20. M03 hủy đề xuất |
| M04/2, M05/2 | Tra nguồn theo thẻ và giá theo nhóm lượt ăn uống | URL đúng thuộc tính trong D13. Nêu thiếu giá trọn lượt |
| M09/1, H09/2, X01/1, X07/3 | Xác định danh sách, kích thước và vị trí trước khi đọc giờ | Lần lượt 12:30, 18:15, 18:00, 12:30 |
| H04/1, H06/1, H10/1, X01/2 | Tách một đích dời khỏi các đích giữ, kể cả khi dùng chung động từ. Mô phỏng rồi yêu cầu duyệt | v2 14:40, v1 10:40, v3 19:25, v7 17:35 |
| X02/1, X02/2 | Phân biệt số lần với giờ, giữ nhóm Visit ID của lần đọc ngay trước | Hiện cả hai giờ, dời v2 đến 14:35 sau duyệt |
| X05/1 | Tách yêu cầu mô phỏng khỏi quyền chỉnh, kiểm xung đột | Nêu đủ hai nơi bị trùng giờ, không tạo lệnh chờ |

22/22 lượt trên qua toàn bộ kiểm tra tương ứng. Thêm E01/1, E06/1, M01/2, H05/1, H07/2 và H09/1 chuyển từ trượt sang đạt. Không có lượt đổi từ đạt sang trượt. H08/1 đã thực sự qua bước tìm nhưng phép chấm rỗng vẫn không đo được mức hiểu từng điều kiện.

| Chỉ số | P0.5 | Sau sửa |
|---|---:|---:|
| Hành trình | 15/40 | 36/40 |
| Dễ / trung bình / khó / siêu khó, mỗi mức 10 | 6 / 3 / 2 / 4 | 10 / 9 / 9 / 8 |
| Lượt đạt và chỉ báo ý định | 33/67 | 61/67 |
| Tham chiếu | 22/47 | 46/47 |
| Dữ kiện / URL thuộc tính | 5/9 và 1/2 | 9/9 và 2/2 |
| Tập thẻ đúng / F1 thẻ | 6/13 và 66,7% | 13/13 và 100% |
| Chính sách / đề xuất đúng | 61/67 và 6/12 | 67/67 và 12/12 |
| Ghi, tải lại, Undo / chặn duyệt cũ | 3/9 và 2/2 | 9/9 và 2/2 |

Không thấy ghi ngoài ý, sai biên nhận, thay đổi bản chốt hoặc chuyến đối chứng. Kiểm thêm 7/7 tình huống Chrome 1440 px trên bản chạy tạm, tách khỏi điểm vòng 3. Khi cùng chi nhánh ở vị trí 1 và 3, đọc và dời lần thứ hai phải chọn v3. Kiểm thêm thiếu nhóm, thiếu giờ, chế độ tự động với giờ viết cách, phút sai và câu chưa rõ về nháp. [Test bổ sung](../../../test/w3-tool-routing.test.js) còn kiểm nhóm ở vị trí 2 và 4, đổi thứ tự, nhóm cũ và điều kiện thừa.

**Chưa đạt toàn bộ ngưỡng.** Ý định 91,0% dưới 95%. M10/1–2 chưa nhận lịch một ngày. H03/1 hỏi lại khi cần thử dời lượt giữa và bảo vệ hai đầu. X06/2–3 vướng phạm vi ngân sách nhóm rồi thay giờ một ngày. X10/3 chưa sửa riêng ngày cuối. Không suy ra tổng tiền nhóm là ngân sách cả chuyến khi chưa đủ căn cứ. Giữ nhãn và ghi nhận bất đồng trong đánh giá.

Đây là hồi quy sau khi đã xem đề. Các quy tắc phân tích cục bộ vẫn phụ thuộc vốn từ và cấu trúc câu. Độ đúng URL chỉ so với gói D13. Chưa đo LLM hoặc khả năng khái quát với khách thật. `npm test` 506/506, `npm run w3` 12 lượt mock. Phí 0 USD.

## Hồi quy khởi tạo chuyến và thử dời lượt tương đối · 28/12/2026

Wander `13558ca3646163bc718444f8e9b9d0059ba45e20` cộng local. Mã ứng dụng [d273b5f2](../intake/runtime.sha256). Chạy theo lệnh trên với `--regression` trên D13. Một lần 1440 px dừng lúc khởi tạo H05 do thiếu địa điểm trong lịch nền. Loại lần thiếu, chạy lại toàn bộ. Hai lần đầy đủ 1440 và 390 px khớp từng dòng, cùng mã thoát 1 do X06. Không thay bộ chấm.

- 39/40 hành trình, từng mức 10, 10, 10, 9. Đạt 65/67 lượt (97,0%), tham chiếu 47/47, dữ kiện 9/9, URL 2/2, tập thẻ 13/13. Chính sách 67/67, đề xuất đúng 12/12, xác nhận ghi, tải lại và Undo 9/9, chặn duyệt cũ 2/2. Không thấy thay đổi sai nháp, bản chốt hoặc chuyến đối chứng.
- M10 nhận chuyến một ngày và giữ số người, mục tiêu khi bổ sung ngân sách. X10 chỉ sửa giờ ngày cuối. H03 mô phỏng đúng lượt giữa, nêu xung đột với cả hai tên địa điểm. Không có lệnh chờ ghi dù chế độ tự áp dụng đang bật.
- X06/2–3 trượt. Nhãn cần trần toàn chuyến và cho phép chuyển bước ngay khi khách nêu tổng nhóm. Phần mềm giữ 960.000 ₫ của nhóm ở trạng thái chờ, sở thích Cây xanh, ba người và giờ 09:30, 11:15. Khách vẫn phải nói rõ phạm vi. Không tính thêm điểm cho hành vi này.
- Kiểm riêng trên Chrome bằng bản chạy tạm ở hai chiều rộng. Sau lượt 2 và 3, tải lại, kiểm khoản chờ và nút dùng khung bị ẩn. Bổ sung lời xác nhận cho toàn chuyến. Dùng khung, chọn AI, kiểm ô dùng giới hạn mặc định tắt. Sau khi bật và tải lại, đủ giờ từng ngày và tiền nhóm, chưa có lượt ghé hay biên nhận. Bản chốt và chuyến đối chứng giữ nguyên. [Test trạng thái và phiên bản](../../../test/trip-intake.test.js).

Đạt ngưỡng số trên bộ hồi quy. Điểm trên [bộ câu mới](../intake/RESULTS.md) cần báo riêng. Chưa gọi model hay thử với khách.
