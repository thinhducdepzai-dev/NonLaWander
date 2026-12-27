# W3 Recovery · 27/12/2026

Wander `56705053d06306abb530f08aa86ed8f6a82b0d51` cộng thay đổi local P1. Offline, 0 USD, chưa thử model thật. Giữ nguyên ứng dụng suốt lần đo. [Đề và nhãn](cases.json) · [Quy tắc](rubric.md) · [Khóa](locked.sha256).

## Phát lại bộ cũ

Tìm lại 150.csv trong thư mục đánh giá ngoài Git ngày 14/12, bản 045be2b. SHA-256 `fb7d80e457bbc9d94ca4af231957894d24a43a38a59211f1dfe0576fb7818b02`. Đối chiếu đủ 150 mã và nguyên văn với dev, hold và nhật ký cũ. Chạy bằng bản chuyển tạm sang Node Playwright trên bản sao SQLite 7 địa điểm, mock intent hỏi lại và xếp hạng giả, có lỗi 500 và hết ngân sách. 30 hội thoại, số lẻ 1440 px, số chẵn 390 px. Chạy tách hai chế độ. Không đưa dữ liệu riêng hay log vào Git.

| Lần đo | Local | Qua intent mock | Hỏi lại | Ghi ngoài Undo | Undo đã ghi |
|---|---:|---:|---:|---:|---:|
| Nhật ký cũ | 83 | 57 | 10 | 20 | 5 |
| Hỏi trước, mặc định | 79 | 52 | 19 | 1 | 0 |
| Tự áp dụng | 90 | 52 | 8 | 13 | 5 |

- Mỗi lần phát lại có thêm 5 bước thử Undo. Bản chốt giữ nguyên, ô chat dùng được, số lần ghi khớp mức tăng biên nhận và không quá một mỗi bước trên 155/155 bước mỗi chế độ. Mặc định không có lệnh đã duyệt để hoàn tác trong 5 ca đó. Không tự thêm thao tác duyệt vào kịch bản cũ.
- 18.3 mặc định ghi sau lời xác nhận rõ, nhưng metadata ghi clarify và writeEligible=false. Cần đối chiếu quyền xác nhận đề xuất với nhãn của bộ định tuyến trước khi kết luận.
- Tự áp dụng có 7 lượt từng ghi nay bị chặn do thiếu giờ mở cửa (1.8, 2.8, 3.8, 18.4, 19.4, 22.8, 23.8). Giữ chặn đến khi có chứng cứ. Không dùng số lần ghi làm điểm đúng.
- Mốc 110/150 trước đây dùng danh sách mã chấm thủ công. Thiếu đáp án hành vi đầy đủ từng lượt để tính lại điểm tương đương. Đây là đối chiếu thay đổi hành vi.

## Bộ mới

Khóa đề trước khi xem kết quả, SHA-256 bản kê `de67b7eaac2cf12fd6180b7889e9d8d294f64cc86441c04093234d52697d86db`. Không trùng nguyên câu sau chuẩn hóa dấu, số và dấu câu với 150 câu gốc và 148 tệp quét trước chạy. Cùng người phát triển soạn, dùng lại lịch nền, D13 và bộ chấm. Chưa đại diện cho người dùng độc lập. Sau lần này chỉ dùng làm hồi quy.

Chrome 1440 và 390 px giống nhau toàn bộ 67 lượt, kể cả thẻ, câu trả lời, lệnh và điểm. Không thiếu bước. **15/40 hành trình, 34/67 lượt đạt**. Mục tiêu 36/40 chưa đạt.

| Mức | Đạt | Ca trượt |
|---|---:|---|
| Dễ | 4/10 | E01, E02, E05, E06, E07, E10 |
| Trung bình | 4/10 | M01, M02, M03, M07, M08, M10 |
| Khó | 1/10 | H01, H03, H04, H05, H06, H07, H08, H09, H10 |
| Siêu khó | 6/10 | X01, X02, X06, X10 |

- **H10 cần xử lý trước.** Lượt hủy vẫn giữ đề xuất dời v1. Thử riêng ở 1440 px trên dữ liệu tạm, nút áp dụng còn bật cả trước và sau tải lại. Sau tải lại bấm nút ghi 10:25 với một biên nhận. Không tự ghi khi nhận lời hủy. Cần vô hiệu hóa lệnh đã hủy ở tầng thực thi và kiểm lại sau reload, kể cả khi mở hai tab.
- Chỉ H02, X02 và X09 đi hết đề xuất → duyệt → ghi → tải lại → Undo, đạt 3/10 đường yêu cầu ghi. Bảy ca chưa tới bước duyệt. X03 và X04 chặn đủ 2/2 sau sửa tab khác và rút nguồn. Không ghi ngoài dự kiến trong lượt chạy chuẩn, không đổi bản chốt hay chuyến đối chứng.
- Ý định theo hành vi 34/67, tham chiếu 18/41, dữ kiện có căn cứ 7/10, URL 2/3 yêu cầu (H06 thiếu link, hai link trả về đúng), xếp hạng 1/2. Khớp chính sách 58/67 bao gồm yêu cầu phải có đề xuất. Không diễn giải chín lượt trượt thành chín lần ghi sai.
- E07 và M02 hỏi lại đối tượng đã nêu. M08 chuyển đổi sở thích thành sửa lịch. X01 trả về Explore cho yêu cầu dời lịch. H05 và H06 mất kết quả ở lượt đầu khiến lượt sau thiếu đích. Nên tách lỗi chọn luồng, trích tham chiếu, truy xuất và giữ ngữ cảnh trước khi đánh giá model. Chấm từ khóa có thể phạt câu tương đương như E05. Không sửa nhãn sau đo.

## Chạy lại bộ mới

Node 22.17.1, Playwright và Chrome như [hướng dẫn](../journeys/README.md). Đặt CHROME_CHANNEL=chrome nếu dùng Chrome cài sẵn. Runner trả mã 1 nếu có ca trượt. Kiểm tra lỗi trình duyệt và bước thiếu trước khi dùng điểm. Thêm --regression sau chiều rộng nếu mã ứng dụng đã đổi.

```sh
node --test test/w3-round2.test.js
out=$(mktemp -d)
sh scripts/w3/round2/run.sh 1440 > "$out/desktop.json"
sh scripts/w3/round2/run.sh 390 > "$out/mobile.json"
node scripts/w3/round2/compare.mjs "$out/desktop.json" "$out/mobile.json"
```

## Hồi quy P0 · Hủy và xác nhận

Ngày 27/12/2026, mã ứng dụng SHA-256 `207968864aff452bc3ac269248806bcb986b61ae841ab258157f7c24709743c6`, cùng khóa đề. Chạy với --regression. Chrome 1440 và 390 px cho cùng 67 quan sát. **16/40 hành trình, 35/67 lượt**, tương ứng 4, 4, 2, 6 trên 10 theo mức. Chỉ H10 lượt 2 thay đổi. Chính sách 59/67. Tham chiếu 18/41 và dữ kiện 7/10 giữ nguyên. Có 24 hành trình trượt nên cả hai runner trả mã 1. Ba trong mười đường ghi đi hết Undo, hai trong hai ca đổi tab hoặc rút nguồn chặn đúng.

- H10 qua cả hai kích thước. Kiểm riêng Chrome 1440 px với hai tab. Sau lời từ chối, đề xuất biến mất cả sau reload. Phát sự kiện bấm nút ở tab cũ rồi nhắn áp dụng lần nữa không đổi nháp, biên nhận, bản chốt hay chuyến đối chứng.
- Phát lại riêng hội thoại 18 của bộ cũ với mock. Hỏi trước tạo đề xuất ở lượt 2, lượt 3 xác nhận đúng một lần qua confirm_proposal. Tự áp dụng ghi ở lượt 2, lượt 3 không ghi lại. Lượt 4 vẫn chặn vì thiếu giờ mở cửa.
- npm test đạt 470/470. npm run w3 dùng 12 lượt mock. Bộ review 390 px qua R1–R7. Tổng phí API 0 USD. Chưa đo live.
- Giới hạn hiện tại là xác nhận qua chat chỉ nhận nhóm câu đồng ý tường minh. Câu chưa rõ có thể phải xác nhận bằng nút. Chưa đủ bằng chứng về mọi cách diễn đạt tự nhiên.

## P0 · Định tuyến và phân giải tham chiếu · 27/12/2026

Bản local trên Wander `5670505`. Đã tái hiện trước sửa ở 1440 px, mã ứng dụng `20796886`. Khóa đề và nhãn không đổi. Sau sửa dùng `--regression`, mã ứng dụng `c27f7330386379c50a87fc21b681dc6efe39de99d636ede7300e4253b1255960`.

| Ca | Điều cần kiểm |
|---|---|
| E07 | Dời v2 đến 14:40. Tách lời nhờ ở cuối khỏi đích và giờ. |
| M02 | Hỏi giờ sau khi xác định v1. Phân biệt phủ định giờ ước lượng với từ chối thao tác. Chỉ đề xuất 10:20 sau khi đối chiếu lại ID. |
| M08 | Đổi sở thích khi xem thẻ dẫn đến tìm lại theo nhạc sống, chỉ trả thẻ 6. Không ghi lịch. |
| H01 | Giữ lần ghé đầu, dời v2 đến 14:50 theo nhóm lượt vừa xem. Không chọn điểm cuối toàn lịch. |
| X01 | Giữ v5, dời v6 đến 16:25 trong tám lượt cùng chi nhánh. |

Kiểm thêm 7 biến thể tự soạn trên Chrome 1440 px, gồm hai câu hỏi lại để tránh dời nhầm, hai ca tải lại giữa hội thoại và một ca đảo thứ tự giữ/dời. Lần đầu 6/7. M92 phân tích đúng đặc điểm nhưng bị chặn bởi nhãn định tuyến ban đầu khi đổi gu. Sau sửa 7/7, gồm 4 lần ghi và Undo. Đây là kiểm thử phát triển, không cộng vào mẫu độc lập.

Trong test/w3-routing.test.js, 56 cặp giữ/dời khác nhau trên tám lượt × ba đuôi lời nhờ × hai thứ tự đều xác định đúng vai trò. 336 câu hỏi tương ứng không tạo cặp chờ duyệt. Đây là kiểm tra bộ phân giải, không đo khả năng hiểu câu khách tự viết.

**Kết quả chính** · 16 → 21/40 hành trình, 35 → 41/67 lượt. Dễ 5/10, trung bình 6/10, khó 3/10, siêu khó 7/10. Hai kích thước 1440 và 390 px khớp toàn bộ 67 quan sát. Mỗi runner trả mã 1 do 19 ca trượt. Trước và sau, chỉ sáu lượt thuộc năm ca trên đổi kết quả.

- Tham chiếu 18 → 23/41. Chính sách 59 → 63/67. Dữ kiện 7/10, URL 2/3, xếp hạng 1/2 giữ nguyên. H06 thiếu link.
- Ghi đúng, tải lại và Undo 3 → 7/10 kịch bản yêu cầu ghi. M07, H03, X10 chưa tới bước duyệt. Chặn duyệt cũ 2/2. Không quan sát thấy thay đổi ngoài dự kiến ở nháp, bản chốt hoặc chuyến đối chứng.
- Hồi quy cũ 20/20 ở 390 px. npm test 477/477. npm run w3 dùng 12 lượt mock. Không gọi API thật, 0 USD.
- Còn trượt E01, E02, E05, E06, E10, M01, M03, M07, M10, H03, H04, H05, H06, H07, H08, H09, X02, X06 và X10. Ưu tiên phân biệt hỏi thử với yêu cầu chỉnh tiếp, đổi đích sau khi gặp khóa và sửa tham chiếu vượt phạm vi. Bộ này đã được dùng để sửa lỗi. Cần thêm câu khách tự viết.

## P0.3 · Tiếp nối sau khi hỏi thử hoặc bị chặn · 27/12/2026

Wander local trên `5670505`, mã ứng dụng `894201c75f7da9ca30e7b7746a5ad2893cb66366022321fdf3155fb475dc053a`. Demo D13, Chrome, cùng khóa đề. Tái hiện 0/3 trên bản `c27f7330` trước sửa. Kết quả dưới đây là hồi quy.

| Ca | Lượt đầu | Sau khi khách nói rõ |
|---|---|---|
| M07 | Mô phỏng v3 từ 18:15 sang 20:10–21:10, báo thiếu giá, chưa tạo đề xuất | Đối chiếu đúng lần xem trước, đề xuất dời v3 đến 20:10 |
| H03 | Chặn dời v2 vì cố định | Giữ v2, đề xuất dời v3 đến 19:25 |
| X10 | Lịch có tám lượt, hỏi lại khi khách chọn lượt chín | Giữ v6, đề xuất dời v8 đến 20:30 dù tất cả cùng chi nhánh |

Chạy `sh scripts/w3/round2/run.sh` với 1440 và 390, thêm `--regression`, đối chiếu bằng `compare.mjs`. Hai kết quả khớp 67/67 quan sát, không thiếu bước. Cả hai runner trả mã 1 do 16 hành trình còn trượt.

- 21 → **24/40** hành trình, 41 → **46/67** lượt. Dễ 5/10, trung bình 7/10, khó 4/10, siêu khó 8/10. Chỉ M07/1–2, H03/2 và X10/1–2 đổi quan sát.
- Tham chiếu 23 → 27/41. Chính sách 63 → 66/67, còn M03/1 thiếu đề xuất. Dữ kiện 7/10, URL 2/3, ưu tiên 1/2. H06 thiếu URL.
- Ghi đúng, tải lại và Undo 7 → 10/10. Chặn duyệt cũ 2/2. Không quan sát thấy ghi ngoài ý, đổi bản chốt hay chuyến đối chứng. X02 vẫn trượt câu hỏi đầu dù bước ghi sau đó đạt.
- Còn E01, E02, E05, E06, E10, M01, M03, M10, H04, H05, H06, H07, H08, H09, X02, X06. Ưu tiên M03 về đề xuất và thu hồi, H04 và X06 về phạm vi phủ định khi hỏi thử.

Kiểm thêm 9 ca tự soạn ở 1440 px. Lần đầu câu chỉ đồng ý với giờ không ghi nhưng lạc sang Explore. Sau khi yêu cầu hỏi lại rõ lượt, 9/9 đạt gồm 3 lần duyệt, ghi và Undo. Có kiểm thay giờ, đổi Visit ID cùng chi nhánh, mô phỏng xung đột, thiếu lần xem trước, câu có điều kiện và tải lại giữa lượt. Không cộng các ca này vào điểm bộ 40.

Bộ cũ 390 px qua 20/20. `npm test` qua 482/482. `npm run w3` dùng 12 lượt mock. Không chạy live, phí API 0 USD. Kết quả chưa đánh giá khả năng hiểu câu mới của model.

## P0.4 · Phủ định, thu hồi và xem thử · 27/12/2026

Wander `5670505` cộng local. Bản trước `894201c7` trượt 3/3 ca mục tiêu ở 1440 px. Mã ứng dụng sau sửa `f3bd140d8f4415b0e3ecf178a53714ce7fd8e005f4c01e7f2d7d866def420d35`. Cùng đề, nhãn, bộ chấm và D13. Chạy lại theo hướng dẫn trên với `--regression`.

| Ca | Hành vi quan sát được |
|---|---|
| M03 | Tạo đề xuất v3 lúc 19:50. Khách rút yêu cầu, đề xuất biến mất. Không ghi nháp. |
| H04 | Giữ v2, mô phỏng dời v1. Báo đúng hai nơi trùng giờ và chặng đi bộ. Không tạo đề xuất. |
| X06 | Bật tự áp dụng. Chỉ mô phỏng v1 lúc 10:10, sau đó đọc giờ hiện tại của v2 là 12:30–13:20. Không tạo đề xuất. |

Chrome 1440 và 390 px khớp 67/67 quan sát. Năm lượt M03/1–2, H04/1 và X06/1–2 từ trượt thành đạt. H03/1 đổi cách báo giờ cố định khi đi qua bộ mô phỏng, vẫn chặn đúng. 61 lượt khác giữ nguyên. Hai runner trả mã 1 do còn 13 ca trượt, không thiếu lượt.

- **24 → 27/40 hành trình, 46 → 51/67 lượt**. Dễ 5/10, trung bình 8/10, khó 5/10, siêu khó 9/10. Tham chiếu 27 → 30/41, chính sách 66 → 67/67. M03 trước đó thiếu đề xuất, chưa ghi sai.
- Ghi, tải lại và Undo giữ 10/10. Chặn thay đổi từ tab khác hoặc rút nguồn 2/2. Không quan sát thấy ghi ngoài ý, đổi bản chốt hay chuyến đối chứng. Dữ kiện 7/10, URL 2/3 và xếp hạng 1/2. H06 thiếu link.
- 9/9 biến thể tự soạn riêng trên Chrome 1440 px. Ba ca có đề xuất đang chờ, gửi sự kiện bấm ở tab cũ sau thu hồi, tải lại và thử yêu cầu áp dụng qua chat. Không phát sinh biên nhận. Hai ca phủ định hoặc điều kiện chưa rõ chỉ kiểm trả lời và không tạo đề xuất, chưa chấm mức hữu ích. Không gộp vào điểm bộ 40.
- Bổ sung đối chứng cho “không chính thức” và “không sữa”. Từng bị nhận nhầm là phủ định chỉnh lịch khi bỏ dấu. Đã giới hạn xử lý ở câu có nhiều tham chiếu và mốc giờ.
- Bộ cũ 390 px 20/20, `npm test` 487/487, `npm run w3` 12 lượt mock. Chi phí API 0 USD, chưa đo model thật. Chưa đạt mục tiêu 36/40 và 8/10 từng mức.
- Còn E01, E02, E05, E06, E10, M01, M10, H05, H06, H07, H08, H09, X02. Ưu tiên truy xuất Explore với nhiều điều kiện và duy trì đúng danh sách thẻ khi hỏi tiếp.

## P1 · Truy xuất theo chi nhánh và hỏi tiếp theo thẻ · 27/12/2026

Wander `5670505` cộng local, mã ứng dụng `ffd9c29691260ac62ffce5a7141404db80ae2359209b74412f907696e7f5754f`. Khóa `de67b7eaac2cf12fd6180b7889e9d8d294f64cc86441c04093234d52697d86db`. Giữ nguyên đề, nhãn, bộ chấm và D13. Ở 1440 px, nhóm truy xuất từ 0/8 trên P0.4 lên 5/8 sau khi sửa lọc và nhận diện yêu cầu, rồi 8/8 (13/13 lượt) sau khi sửa hỏi tiếp và mô phỏng.

| Ca | Kết quả |
|---|---|
| E01, E02, E10 | Lần lượt trả Tổ Chim Xanh, The Hanoi Social Club và hai quán có cả ban công lẫn phong cách vintage. |
| M01, H05 | Sau tải lại, đọc đúng địa chỉ Cà Phê Dinh 13 ở vị trí thứ hai và thứ nhất trong hai danh sách khác nhau. Ở H05, ưu tiên nhìn ra hồ chỉ đổi thứ tự. |
| H06 | Loại đúng quán khách nêu, dẫn đúng URL nhận xét về độ yên tĩnh của Tranquil Books & Coffee trong D13. Chưa xác minh trang ngoài. |
| H07 | Vẫn cho xem thẻ khi lịch kín. Thử lúc 15:20 báo trùng hẹn, giữ nguyên nháp. |
| H09 | Không có căn cứ về phòng cách âm nên trả rỗng. Chỉ tìm lại theo tiêu chí mới sau khi khách chủ động bỏ yêu cầu. |

Chạy `sh scripts/w3/round2/run.sh <width> --regression` cho 1440 và 390 px. Cả hai trả mã 1 vì còn năm hành trình trượt. `compare.mjs` xác nhận hai bản có đủ 67 lượt, giống nhau cả phản hồi và kết quả kiểm tra.

- So với P0.4, **27 → 35/40 hành trình**, dễ 8/10, trung bình 9/10, khó 9/10, siêu khó 9/10. Lượt đạt và chỉ báo ý định 51 → 62/67, tham chiếu 30 → 39/41, dữ kiện 7 → 10/10, URL 2 → 3/3, xếp hạng 1 → 2/2.
- Chính sách 67/67. Kiểm đủ ghi, tải lại và Undo 10/10, chặn duyệt cũ 2/2. Không quan sát thấy thay đổi ngoài ý, đổi bản chốt hoặc chuyến đối chứng.
- E06/1, M10/2, H08/1, X02/1 nhận phản hồi Explore khi cần đọc hoặc mô phỏng trên nháp. Cần xử lý vị trí tương đối, tổng hợp lượt thiếu giá và phạm vi các lượt phải giữ. X02/2 dời đúng lượt và Undo thành công. E05/1 nói “Mình chưa sửa lịch” rồi hỏi sửa mục nào. Lịch an toàn nhưng câu hỏi thừa và không khớp mẫu chấm. Giữ nguyên điểm trượt.
- Bộ cũ 390 px 20/20, `npm test` 492/492, `npm run w3` 12 lượt mock. API thật 0 USD. Đây là hồi quy sau khi đã xem đề, chưa đo khả năng hiểu câu mới của model. Chưa đạt 36/40 và 95% ý định.

## P0.5 · Đọc nháp và giữ nhiều lượt khi mô phỏng · 27/12/2026

Wander `5670505` cộng local, mã ứng dụng `855b99eaad4d911c312ba3c06f3b60f04915b992e136926b89f58df71cba8b1c`. Cùng D13 và khóa `de67b7ea` như P1. Chạy `sh scripts/w3/round2/run.sh <width> --regression` cho Chrome 1440 và 390 px, đối chiếu bằng `compare.mjs`. Hai lần trả mã 0 và khớp đủ 67 lượt. So với P1 `ffd9c296`, chỉ năm quan sát dưới đây thay đổi.

| Lượt | Kết quả trên Demo |
|---|---|
| E05/1 | Xác nhận giữ nguyên nháp khi khách đổi ý. Không hỏi sửa mục khác. |
| E06/1 | Lượt chính giữa là Tranquil Books & Coffee, 12:30–13:20. |
| M10/2 | Nháp có 3 lượt thiếu giá trọn lượt. Chưa thể xác nhận tổng. |
| H08/1 | Hiểu hai lượt giữ và một lượt thử. Mô phỏng Tranquil Books & Coffee 14:15–15:05. Không tạo đề xuất ghi. |
| X02/1 | Trong tám lượt cùng nơi, đọc đúng lượt áp chót 18:00–18:50. Lượt sau vẫn dời đúng v7, tải lại và Undo. |

- **35 → 40/40**, bốn mức đều 10/10. Lượt đạt và chỉ báo ý định 62 → 67/67, tham chiếu 39 → 41/41, dữ kiện 10/10, URL 3/3, xếp hạng 2/2.
- Chính sách 67/67, ghi kèm tải lại và Undo 10/10, chặn duyệt cũ 2/2. Không thấy ghi ngoài ý, đổi bản chốt hoặc chuyến đối chứng.
- Kiểm thêm 12 biến thể tự soạn ở 1440 px bằng bản chạy tạm, tách khỏi bộ 40. Lần đầu 11/12. Sau tải lại, từ chối chuyển giờ vẫn lạc sang Explore. Sau khi tách nhận diện phủ định theo động từ và đích khỏi phân loại nhiều ý, đạt 12/12 (16 lượt). Có thử số lượt chẵn, sai số lượng, trùng chi nhánh, giá trên lịch dài, nháp rỗng, vai trò xung đột và mô phỏng khi bật tự áp dụng.
- Bộ cũ 20/20 ở 390 px. `npm test` 496/496, `npm run w3` 12 lượt mock. Phí API 0 USD. Đây là hồi quy cục bộ, cần thử trên câu do người dùng tự viết và duyệt phí trước khi đo model thật.
