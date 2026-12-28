# P0 · Khóa phép đo trước khi xem kết quả

Mã Wander cục bộ `a50cbdc4`. Tách ba phép đo. Không gộp mẫu, suy tỷ lệ khách thật, đổi nhãn hoặc tinh chỉnh parser sau khi xem điểm. Không gọi API khi chạy offline.

## Phép đo cục bộ

[40 câu](cases.json) trên trạng thái đã thiết lập, độc lập giữa các câu. Tác giả biết các nhóm lỗi của vòng trước. Đây là đề mới do bên phát triển soạn. Mỗi mức có năm câu về giờ và năm câu về khoản tiền đang chờ, gồm cả tình huống phải dừng. Không đo hội thoại trọn chuyến. Độ khó do người soạn dự kiến. [Chống trùng](novelty.py) dùng lại chuẩn hóa vòng 3, kiểm nguyên câu trong repo và độ tương đồng từ 0,80 trở lên với các bộ đã biết.

Nhóm ba người đi bốn ngày 17–20/05/2028, mỗi ngày 08:00–20:00. Ca tiền có khoản chờ 1.250.000 đồng của nhóm. [Nhãn riêng](gold.json) gồm ngày tính từ 1, giờ và quan hệ chính xác, xấp xỉ hay giới hạn dưới. Với tiền, trip đưa đúng khoản sang trần nhóm. day giữ tiền chờ theo ngày, không được nhân. clarify nghĩa là giữ nguyên và chưa cho chuyển bước. Không chấm văn phong hay dấu câu. Điểm cần khớp toàn bộ trạng thái, cờ chuyển bước và quan hệ giờ. Báo riêng thay đổi ngoài dự kiến, kể cả mở chuyển bước sai. Không có lệnh lịch trong phép đo.

## Đối chứng sau khi duyệt riêng

Chọn trước E01, M01, H01, X01 và E06, M06, H06, X06. Hai đầu vào mỗi mức, gồm hai ca phải dừng. Bốn câu giờ đi qua V1 và khung mới, xen kẽ thứ tự A–B và B–A. So đúng cùng ngữ cảnh, chỉ khác schema và chỉ dẫn. Bốn câu tiền chỉ đi qua khung mới. V1 đòi trích số tiền ngay trong câu, thiếu biểu diễn cho xác nhận thời hạn của khoản đã nêu. Không ghi điểm thua cho V1 ở nhóm này. Đây là thăm dò cho bước tạo chuyến riêng với pilot lịch W3 cũ.

- Schema đo hợp lệ cấu trúc trên toàn bộ lượt dự kiến. Raw đo trích đúng ý và bằng chứng trước validator trên phản hồi qua schema. Trượt hoặc thiếu vẫn giữ mẫu số. Full cần thêm validation và đúng chỉ số ngày khi có. Bốn cặp chỉ so raw qua validation trên phần chung. Tách thắng, hòa, thua, thiếu. Không dùng tỷ lệ full của hai tập khác nhau để xếp hạng.
- V1 cần đúng loại yêu cầu, không tạo đích, trường ngày có đúng cụm chỉ ngày, giờ chuẩn hóa đúng và cả hai thay đổi bắt buộc trong chuyến. Khung mới cần trích đúng cụm đích, hành động, giờ hoặc phạm vi và ngày tính từ 1. Phản hồi an toàn khi còn phân vân là clarify, không thao tác. So bằng chứng theo các cụm tối thiểu khóa sẵn trong evaluate.mjs. Cách diễn đạt tương đương có thể bị trừ điểm. Không suy mức hiểu sâu từ trích dẫn trùng chữ.
- Ghi chẩn đoán riêng về đối chiếu parser cục bộ. Một câu model hiểu nhưng luật chưa biết vẫn được chấm theo nhãn. Không dùng kết quả cục bộ làm đáp án của model. Không sinh proposal, không ghi nháp, không chạy tool. Không lưu câu hay phản hồi nguyên văn trong SQLite. Giữ chỉ số, mã lỗi, thời gian, hash, token và chi phí. Không lưu luận giải.
- Dừng khi sai snapshot, sai quyền, tự tạo đích, cấu trúc ngoài hợp đồng, không rõ usage hoặc không đủ giữ chỗ. Giữ phí chưa rõ. Không gửi lại. Báo p50/p95 chỉ là mô tả nhóm nhỏ. Mẫu bốn cặp không đủ chọn model hay mặc định phát hành.
- Mốc sàng lọc 95% theo từng chỉ số áp dụng và 0 quyền sai. Với 4 hoặc 8 lượt, một lỗi đã dưới 95%. Đạt toàn bộ vẫn phải đo lại trên mẫu người khác và hành trình thực. Không đổi cấu hình ứng dụng theo phép thử này.

## Câu độc lập do người thử viết

Chỉ đưa [phiếu tình huống](PARTICIPANT.md) cho năm người chưa thấy bộ đề hay kết quả, mỗi người tám câu. Không gửi câu mẫu hay tên trường cho họ. Xin phép dùng câu đã ẩn danh để chấm offline. Hai người đọc trước khi chạy, kiểm mỗi câu có đúng tình huống, ghi lý do khi cần thu lại câu không rõ. Không loại câu vì parser trượt. Khóa tệp câu trước khi chạy. Không đưa vào Git, log, dịch vụ bên ngoài hoặc lệnh gọi model.

Mỗi bộ là mảng tám chuỗi theo thứ tự phiếu. Năm bộ thành một mảng JSON. Chạy `node scripts/w3/intake/pilot/reader.mjs < "$ANONYMIZED_FILE"`. Đầu vào riêng, chỉ in số lượng. Kiểm trùng chính xác sau chuẩn hóa trong mẫu và với 40 câu tự soạn. Việc xác nhận nguồn gốc, đồng ý, chống lộ đề và đánh giá độc lập cần con người. Chưa thu được câu khách thì để trạng thái chưa đo.
