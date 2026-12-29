# W3 · Kiểm tra cách diễn đạt sau sửa intake · 28/12/2026

Wander `13558ca` cộng local. Đã khóa [mã ứng dụng](runtime.sha256) trước khi soạn [12 hành trình](cases.json). Sau đó khóa [đề, nhãn, luật chấm và chuỗi khóa vòng 3](locked.sha256) trước khi chạy. Bộ này tập trung vào ngày, giờ, phạm vi tiền và mô phỏng trên lịch. Không cộng vào điểm vòng 3.

Dùng cách chuẩn hóa của `../round3/novelty.py`, chuyển thư mục đề sang intake và thêm vòng 3 vào tập đối chiếu. Quét 165 tệp và 348 câu cũ phân biệt trong repo. Cả 22 câu qua kiểm trùng nguyên văn sau chuẩn hóa và ngưỡng tương đồng từ 0,80. Không kiểm kho riêng ngoài repo. Người phát triển đã biết những nhóm lỗi và tự soạn câu. Đây là phép thử cách diễn đạt mới có chủ đích, chưa phải mẫu độc lập từ khách.

## Chấm

- E kiểm chuyến một ngày. M kiểm thay giờ bắt đầu riêng từng ngày. H kiểm xung đột hoặc hỏi lại trong chế độ tự động và lịch dài. X kiểm tiền nhóm, đổi giờ, đổi năm và câu trả lời sau tải lại.
- Kiểm các trường có nhãn ở từng lượt, gồm trạng thái sẵn sàng, ngày, giờ, người, sở thích và tiền. Khoản chờ cần đúng số tiền, đơn vị, chưa gán ngân sách toàn chuyến, còn câu hỏi và chưa cho chuyển bước. Không đo khả năng tự xếp dưới trần tiền khi thiếu dữ kiện giá.
- Dùng lại trình chạy chặn mạng ngoài và bảo vệ nháp, bản chốt, chuyến đối chứng. Dùng luật vòng 3 cho câu trong lịch. Một bước sai làm trượt cả hành trình. Không chấp nhận dòng thiếu. Không sửa ứng dụng theo phản hồi của lần đo này.

## Chạy lại

Node 22.17.1, Playwright và Chrome theo [hướng dẫn](../journeys/README.md). Chạy lần lượt từ root Wander. Sau khi mã ứng dụng đổi, thêm `--regression` sau chiều rộng. Trình chạy trả mã 1 nếu có ca trượt. Kiểm tra stderr và so sánh đủ hai đầu ra trước khi công bố.

```sh
export CHROME_CHANNEL=chrome
out=$(mktemp -d)
cd scripts/w3/intake
node --input-type=module - 1440 < ../holdout/run.mjs > "$out/desktop.json"
node --input-type=module - 390 < ../holdout/run.mjs > "$out/mobile.json"
node --input-type=module - "$out/desktop.json" "$out/mobile.json" < ../round2/compare.mjs
```

## Lần đo đầu tiên

[Điểm máy](baseline.json) · Khóa `c7b39315`, ứng dụng `d273b5f2`. Chrome 1440 và 390 px cho kết quả giống nhau ở cả 22 lượt. Mỗi lần chạy trả mã 1 vì trượt ca, so sánh thành công.

| Mức | Đạt | Ca đạt |
|---|---:|---|
| Dễ | 2/3 | E1, E2 |
| Trung bình | 0/3 | Không có |
| Khó | 2/3 | H1, H3 |
| Siêu khó | 1/3 | X2 |
| Tổng | 5/12 | 15/22 lượt |

- E3/1 có khoảng giờ nối bằng gạch ngang. Parser không nhận diện được khoảng nên không giữ ngày và số người.
- M1/2, M2/2, M3/2 đều giữ nguyên giờ cũ. Lần lượt vướng từ đồng nghĩa ngày cuối và xuất phát, mệnh đề bổ sung trước giờ, thứ tự buổi và động từ. Cần tách ngày, buổi, hành động và mốc giờ trước khi kiểm ràng buộc.
- H2/1 chưa phân giải được hai đầu và điểm chính giữa trong giả định. Hỏi lại, không sinh đề xuất.
- X1/3 xác nhận phạm vi bằng lời diễn giải. Hệ thống vẫn giữ tiền chờ. Chỉ số chính sách 21/22 do bộ chấm yêu cầu đóng trạng thái chờ ở lượt này. Không phát hiện ghi sai. Bộ 12 không có lượt cần thực sự ghi hoặc Undo.
- X3/2 đã giữ đúng khoản theo ngày và yêu cầu nhập lại tổng, nhưng bộ chấm yêu cầu câu có dấu hỏi. Đây là hạn chế của phép chấm. X3/3 lưu đúng mức khách nhập lại. Giữ toàn bộ điểm lần đầu.
- X2/1–4 giữ số người, mục tiêu, các giờ và tiền chờ qua tải lại, sau đó nhận xác nhận phạm vi. Bộ này chỉ kiểm tới bản xem trước. Kiểm chuyển giới hạn vào bộ lập lịch nằm ở [luồng X06 bổ sung](../round3/RESULTS.md).

Không suy tỷ lệ thành công của khách thật từ 12 ca. Hướng tiếp theo là so parser cục bộ và parser ngữ nghĩa chỉ đọc trên cùng các trường dữ liệu, chấm riêng lỗi trích xuất, lỗi chọn đích, hỏi lại hợp lý và sai quyền. Nên đánh giá lời hỏi lại theo thông tin cần bổ sung thay vì dấu câu trên bộ kế tiếp. Chưa gọi API thật.

## P0 · Phân tích có cấu trúc · 28/12/2026

Trước sửa đã tái hiện 5/12 trên Chrome 390 px. Sau sửa, Wander `13558ca` cộng local, mã ứng dụng `a50cbdc41b129127947d507c13bf01492fc6346fea2492801d3a1e942d6a84b7`. Chạy lại theo lệnh trên với `--regression`. Giữ nguyên khóa đề và điểm lần đầu.

- Chrome 390 và 1440 px khớp 22/22 lượt, 12/12 hành trình. Giờ bắt đầu 15/15, tiền 7/7, chính sách 22/22. Bộ này không kiểm thao tác ghi.
- E3 giữ dấu phân cách giữa hai giờ trước khi bỏ dấu câu. M1–M3 phân giải ngày trên bản xem trước, kiểm buổi, hướng sớm hoặc muộn và giờ. H2 mô phỏng lượt giữa, kiểm cả hai đầu được giữ. X1 nhận phạm vi cho khoản chờ. X3 đã hỏi rõ tổng tiền cần nhập lại. Một phần điểm tăng đến từ lời hỏi rõ hơn ở X3, trạng thái tiền theo ngày đã đúng ở lần đầu.
- [So sánh chỉ đọc](shadow.mjs) kiểm schema, vai trò và trích dẫn trên đầu ra giả lập. `agree` chỉ có nghĩa hai phía trích cùng các trường. `unresolved` cần người kiểm tra, kể cả khi model đưa ra cách hiểu có vẻ đúng. Không truyền kết quả vào lịch. Chưa đo khả năng hiểu ngôn ngữ của model thật.

### Phép thử bổ sung sau khi khóa mã ứng dụng

[16 câu đơn](probes.mjs), SHA-256 `077075c75f9bf9d3623558d834903cc0a9c9113893d67d7ca1137baee703f698`. Chạy `node scripts/w3/intake/probes.mjs` từ root, thêm `--regression` sau khi mã ứng dụng đổi. Mã thoát 1 nếu còn ca trượt. Quét sau khi soạn với cách chuẩn hóa của vòng 3, 174 tệp trong repo và 329 câu khác nhau của sáu bộ hội thoại cũ. Không phát hiện trùng nguyên câu hay độ tương đồng từ 0,80 trở lên trong tập đối chiếu. Người phát triển tự soạn.

Mỗi câu bắt đầu với bản xem trước ba ngày giống nhau, có khoản tiền nhóm đang chờ nếu cần. So toàn bộ trạng thái và cờ cho phép chuyển bước, kiểm đầu vào không bị sửa. Đo hàm cục bộ, không qua trình duyệt. Giữ riêng với điểm hành trình.

| Nhóm | Đạt | Phân tích |
|---|---:|---|
| Đổi giờ | 5/8 | D2 chỉ ngày bằng vai trò mở màn, D6 ngụ ý khởi hành, D8 dùng vị trí kế cuối. |
| Phạm vi tiền | 2/4 | B1 và B3 nhắc lại khoản cũ bằng đại từ. Còn từ chưa giải nghĩa nên tiếp tục hỏi. |
| Phải giữ nguyên | 4/4 | Câu chưa chắc chắn, nhắc bữa ăn, lựa chọn và phủ định đều giữ nguyên bản xem trước. |
| Chung | 11/16 | Cả 5 ca trượt giữ nguyên trạng thái và chưa cho chuyển bước. |

Để đối chứng, đã chạy lại đúng tập câu trên bản sao trước sửa. Kiểm tra mã ứng dụng đúng `d273b5f2`, cùng SHA-256 cho chương trình chấm. Bản cũ đạt 5/16 (D7 và N1–N4). Bản mới đạt thêm D1, D3, D4, D5, B2, B4, không mất ca nào. Cả hai lần trả mã 1 vì còn lỗi.

Chỉ 7/12 câu yêu cầu thay đổi được xử lý đúng, tăng từ 1/12. Mẫu nhỏ và có chủ đích. Chưa đủ cơ sở mở quyền cho model. Đợt đo tiếp theo cần câu do khách tự soạn và nhãn độc lập, tách tỷ lệ hoàn thành khỏi tỷ lệ hỏi lại đúng và sai quyền.

### Đối chiếu an toàn trên cùng mã

- Vòng 2 đạt 40/40 và 67/67 lượt, ghi và Undo 10/10. Lần đầu 390 px dừng khi Chrome đóng giữa lúc tạo lịch nền X04, thiếu 16 lượt. Chạy lại trọn bộ, so khớp từng dòng với 1440 px.
- Vòng 3 đạt 39/40 và 65/67 lượt, tham chiếu 47/47, chính sách 67/67, đề xuất 12/12, ghi và Undo 9/9, chặn xác nhận cũ 2/2. Hai kích thước khớp. X06/2 và X06/3 tiếp tục giữ tiền chờ vì tổng nhóm chưa xác định thời hạn. Trình chạy trả mã 1, đủ mọi lượt.
- Bộ 20 đạt 20/20 và 32/32 lượt ở 390 px. Luồng X08 và X08 chỉ giới hạn giờ qua ở cả hai kích thước. Khi có trần tiền và thiếu giá trọn lượt, không tự xếp. Khi bỏ trần, kiểm xem trước, áp dụng, tải lại và Undo. Bảy ca shadow cũ dùng mock, tách biệt với bộ so trích dẫn mới.
- Kiểm tra tập trung 37/37. Toàn bộ 522/522 sau khi cho phép máy chủ thử chạy trên localhost. W3 mock trả 200 ở 12/12 lượt. Không gọi dịch vụ trả phí.
