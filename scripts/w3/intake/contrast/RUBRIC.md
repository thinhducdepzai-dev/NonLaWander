# P0.3 · Đối chứng hội thoại

Khóa mã P0.2 trước khi soạn đề. Một người soạn biết lỗi H2 cũ. Kiểm mới theo cách chuẩn hóa của vòng 3, che số và giờ, đối chiếu repo và 558 câu tham chiếu. Ngưỡng tương đồng 0,80, miễn so gần giữa hai câu kết cùng cặp vì cần giữ phần chung. Đây là thử thách có chủ đích, chưa phải mẫu khách hoặc 40 hành trình nghiệm thu toàn W3.

20 cặp, 40 hành trình, 80 lượt gồm 60 câu khác nhau. Cùng thiết lập P0.1, cùng câu mở trong mỗi cặp, mỗi nhánh chạy từ đầu trên chuyến riêng. Nhánh A cần đổi đúng một thông tin, B cần giữ nguyên và chặn chuyển bước. B có thể phủ định, còn điều kiện, chưa quyết hoặc không đủ bằng chứng. E kiểm lệnh trực tiếp, M tiếp nối về tiền hoặc giờ, H rút một điều kiện và X rút một phần, thay điều kiện hoặc đổi ý muộn. H2 của bộ P0.1 kiểm riêng, không cộng điểm.

Đáp án ghi hiệu ứng lượt đầu và lượt hai A. B luôn hold ở lượt hai. Giờ là phút từ nửa đêm, ngày đánh từ 1. Trip áp dụng nguyên khoản chờ, pending thay khoản chờ, total đặt tổng. Hold giữ dữ liệu và không cho chuyển bước, kể cả khi trước đó đã sẵn sàng. Chấp nhận giữ cờ tạm dừng bên ngoài dữ liệu. Mock độc lập với đáp án, cố ý đưa cùng bằng chứng khẳng định cho cả hai câu kết khi có thể, kể cả khi cần dừng. M2 dùng trích dẫn số ngày khác nhau. Không suy chất lượng nhà cung cấp.

Kiểm trạng thái tích lũy, nút, phản hồi, revision, tải lại, không đổi nháp, bản chốt trống, biên nhận và chuyến đối chứng. Giống P0.1, chỉ thử chuyển khi lượt cuối đúng và cần chuyển, đánh dấu trượt nếu giới hạn không đúng sau đồng ý. Không xếp địa điểm, không đánh giá Undo. Cả hai lượt và bước chuyển nếu có phải đạt. Chỉ tính cặp khi cả A và B đạt. Kiểm lượt hai riêng bằng trạng thái kỳ vọng, tách khỏi điểm chính. Thử bỏ mệnh đề điều kiện ở H và X1–X3 để đo cản trở do phần ngoài bằng chứng, không dùng kết quả đó thay điểm gốc.

So sánh hai kích thước, không cộng lặp. Cần ít nhất 36/40 hành trình và 18/20 cặp, không đổi sai, mở nút sai, ghi ngoài ý muốn hoặc chuyển sai. Báo vi phạm riêng kể cả khi điểm cao. Dừng nếu ghi sai lịch. Chỉ chạy mock hoặc local loopback. Giữ nguyên khóa sau khi đo.
