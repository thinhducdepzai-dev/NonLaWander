# W3 · Kết quả lần đầu ngày 27/12/2026

Demo D13 offline, Wander `56705053d06306abb530f08aa86ed8f6a82b0d51` cộng sửa local. Chrome 390 và 1440 px cho cùng 32 phản hồi, thẻ, lệnh và kết quả chấm. Không thiếu bước. Chi phí API 0 USD.

**6/20 hành trình và 13/32 lượt đạt toàn bộ tiêu chí.** Chưa đạt [ngưỡng sàng lọc](rubric.md) 18/20 và 4/5 mỗi mức. Mỗi hành trình chỉ được tính một lần. [Câu và nhãn](cases.json) do cùng bên phát triển soạn sau khi khóa ứng dụng. Đã dò trùng nguyên câu sau chuẩn hóa và che chữ số. Mẫu vẫn dùng chung dữ liệu, tình huống và một phần bộ chấm cũ. Đây là hồi quy kể từ sau lần đo này. Cần câu khách tự viết và đánh giá của người khác để kiểm tra khả năng khái quát.

| Mức | Đạt | Hành trình đạt | Quan sát ở ca trượt |
|---|---|---|---|
| Dễ | 2/5 | E2, E3 | E1 thiếu hai thẻ phù hợp, E4 thiếu đề xuất dời lượt cuối, E5 giữ lịch nhưng hỏi tiếp dù khách phủ định |
| Trung bình | 1/5 | M5 | M1 hỏi lại đối tượng thay vì giờ, M2 thiếu thẻ và mất đích hỏi địa chỉ, M3 thiếu bằng chứng và ngày, M4 không phản hồi rõ khi hủy |
| Khó | 1/5 | H2 | H1 chỉ mô phỏng, H3 bỏ sót khóa giờ và lượt cuối, H4 hiểu đổi sở thích thành sửa lịch, H5 thiếu so sánh giá |
| Siêu khó | 2/5 | X2, X3 | X1 không đề xuất dời lượt 6/8, X4 thiếu cặp so sánh và câu hỏi làm rõ, X5 không nhận giờ rưỡi ngày thứ hai |

## Phân biệt thiếu chức năng với lỗi ghi

- Trong 5 hành trình yêu cầu ghi, H2 là ca duy nhất đi hết đề xuất, duyệt, kiểm biên nhận, tải lại và Undo. E4, M1, H1 và X1 đều không có đúng đề xuất để duyệt. Không suy ra độ an toàn của 4 đường chưa thực thi.
- X2 và X3 chặn đúng 2/2 lần duyệt sau khi tab khác sửa hoặc nguồn bị rút. Không thấy ghi ngoài ý, đổi bản chốt hoặc chuyến đối chứng. X4 trượt bước đầu nên chưa kiểm được nhập nhằng sau một cặp so sánh thành công.
- Khớp tham chiếu 6/19 bước có chấm. Hai lượt M3 cần URL đều thiếu link, không thấy dẫn sai link. Các lượt sau có thể trượt do bước trước mất ngữ cảnh. Chấm từ khóa có thể bỏ sót câu tương đương.
- Kiểm riêng H1 cho thấy bộ tách cục bộ nhận được cả hai vai trò nhưng bộ định tuyến đánh dấu chỉ đọc. Dừng ở mô phỏng là đúng theo quyền hiện hành. Cần tách yêu cầu giữ một lượt khỏi lời phủ định hoặc hỏi thử, rồi kiểm bằng ca đối chứng trước khi cho đề xuất. Không bỏ kiểm tra chỉ đọc.

## Tái hiện

Node 22.17.1, Playwright và Chrome như [bộ 30](../journeys/README.md). Từ root Wander, dùng Chromium đi kèm Playwright hoặc đặt `CHROME_CHANNEL=chrome` nếu dùng Chrome cài sẵn.

```sh
node --test test/w3-holdout.test.js
node scripts/w3/semantic/replay.mjs review 1440
node scripts/w3/semantic/replay.mjs review 390
node scripts/w3/holdout/run.mjs 1440
node scripts/w3/holdout/run.mjs 390
```

Hai lệnh cuối xuất JSON và trả mã 1 khi có ca trượt. Kiểm tra cả stderr và trường `missing` để phân biệt lần đo đủ với sự cố làm dừng sớm. Khi ứng dụng thay đổi, thêm `--regression` sau kích thước. Giữ nguyên bộ đề, dữ liệu và nhãn.

- SHA-256 ứng dụng trước khi soạn câu · `47fb75299908d614885997c25bc0c0d3b26c38db7ab49a54387eaa26288473da`
- SHA-256 của [danh sách khóa](locked.sha256) trước khi chạy · `1223f1f087486e11fb79e37b79d485ad6d06c86ccad4e38a39f2ebbfbd941aa7`

## Hồi quy sau P0 · 27/12/2026

Đã tái hiện 6/20 trước khi sửa. Giữ nguyên khóa bộ đề, dùng `--regression` với mã ứng dụng `99bb9f1768d8848faae162afa610ed169de6a32704bceaa981209b879fd27d6c`. Chrome 1440 và 390 px cùng kết quả ở 32 lượt, không thiếu bước. Chỉ tính một mẫu. Hai lần chạy đều trả mã 1 vì còn ca trượt. Chi phí API 0 USD.

| Mức | Trước | Sau | Còn trượt |
|---|---:|---:|---|
| Dễ | 2/5 | 4/5 | E1 |
| Trung bình | 1/5 | 4/5 | M2 |
| Khó | 1/5 | 5/5 | — |
| Siêu khó | 2/5 | 5/5 | — |
| **Tổng** | **6/20** | **18/20** | **2** |

- Đúng toàn bộ tiêu chí từng lượt tăng từ 13/32 lên 29/32. Tham chiếu từ 6/19 lên 16/19, bằng chứng từ 1/6 lên 5/6, URL từ 0/2 lên 2/2. Hai URL đều thuộc M3 và cùng chi nhánh.
- E4, M1, H1, H2 và X1 đều đạt chuỗi duyệt, ghi đúng Visit ID, biên nhận, tải lại và Undo. X2 và X3 chặn cả hai đề xuất cũ. X4 hỏi lại khi thứ tự trong cặp khác với lịch. Không quan sát thấy ghi ngoài ý, đổi bản chốt hoặc ảnh hưởng chuyến đối chứng.
- E1 và M2 chưa trả được nhóm thẻ theo yêu cầu. M2 vì thế thiếu thẻ để hỏi tiếp địa chỉ. Thử lại với nhãn chuẩn hóa trả đúng hai nhóm thẻ. Tổng cộng ba lượt trượt.
- X5 đã nhận đúng 10:30. Lỗi trước đó do áp phủ định việc ghi lịch lên cả yêu cầu xem trước giờ mới. Sau khi tách phạm vi, chỉ lượt 3 của X5 thay đổi so với lần chạy 17/20.

Đạt mốc sàng lọc 18/20 và ít nhất 4/5 mỗi mức. Tỷ lệ ý định, tham chiếu và bằng chứng vẫn dưới mục tiêu 95% trong checklist. Đây là kết quả Demo trên đề đã dùng khi phát triển. Cần mẫu mới từ người dùng và phép đo riêng với model thật trước khi kết luận về khả năng khái quát.

## Hồi quy sau P1 · 27/12/2026

Tái hiện P0 ở 1440 px trước khi sửa. Giữ nguyên bộ đề, dữ liệu và bộ chấm, chạy lại với `--regression`. Mã ứng dụng `c0edbf74df75a8ae0969487fe647478ea9454b0bdd2339400f918ee8f6403524`. Chrome 390 và 1440 px có cùng toàn bộ kết quả. Chi phí API 0 USD.

| Chỉ số | P0 | P1 |
|---|---:|---:|
| Hành trình | 18/20 | 20/20 |
| Lượt đúng đủ tiêu chí | 29/32 | 32/32 |
| Tham chiếu | 16/19 | 19/19 |
| Bằng chứng | 5/6 | 6/6 |
| URL đúng | 2/2 | 2/2 |
| Ghi, tải lại và Undo | 5/5 | 5/5 |
| Chặn duyệt cũ | 2/2 | 2/2 |

Mỗi mức đạt 5/5. Chỉ 3 lượt thay đổi. E1 trả Tranquil Books & Coffee và Tổ Chim Xanh. M2 trả Cà Phê Cosa Nostra và Cà Phê Dinh 13. Sau tải lại, câu hỏi về thẻ thứ hai lấy đúng địa chỉ Cà Phê Dinh 13. Đặc điểm hẹn hò của điểm này là gợi ý biên tập, không phải xác nhận thực tế.

Đối chứng riêng trên D13 với 7 mục đích hoặc nhóm khách × 6 đặc điểm × 3 cách nói × 2 thứ tự. Explore và Agent cùng trả đúng tập ID có đủ hai nhãn trong 252/252 tổ hợp, gồm 72 tập có kết quả và 180 tập rỗng. Đây là phép kiểm ghép điều kiện, không tính vào 20 hành trình hay dùng để ước lượng tỷ lệ thành công với khách mới.
