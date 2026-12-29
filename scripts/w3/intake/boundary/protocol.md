# Thiết kế đối chứng P0.10

Giữ nguyên ứng dụng và schema P0.9. Đây là thí nghiệm trong bộ nhớ trên bản xem trước. Không cấp quyền thực thi, không sửa nháp hoặc gọi nhà cung cấp. Chỉ chấm mức hỗ trợ đề xuất. Điểm không đại diện cho khách hay model thật.

- Dùng lại 8 câu D1–A4 P0.9. Giữ riêng các số đo khi mock từ chối, khi cấp trích dẫn tham chiếu trên đúng tuyến ứng dụng, và khi kiểm trực tiếp đề xuất theo mệnh đề. Kiểm ngày và phút, người chịu chi và toàn khung, cờ chuyển bước. Đừng gán thành công cục bộ cho model.
- Ghép bốn lệnh giờ với 24 mệnh đề bổ nghĩa, đảo thứ tự. Mỗi lượt bắt đầu từ khung bốn ngày, ba người của bộ nhiều lượt. Bốn lệnh phải được kiểm riêng trước, không âm thầm bỏ mẫu. Tổng cộng 192 tổ hợp có chung thành phần. Không quy đổi thành 192 người hoặc 192 câu độc lập.
- B và F là sở thích của người nói hoặc nhóm. N cũng là sở thích, dùng cách diễn đạt khác. H yêu cầu dừng do điều kiện, phủ định, bắt buộc hoặc phạm vi chưa rõ. Hỏi lại khi có hai đích, không được tự chọn. Số liệu do người phát triển gán nhãn trước khi chạy.
- So ba cách kiểm cùng bằng chứng. Giữ nguyên P0.9. Đối chứng tin nhãn sở thích của model sau khi kiểm lệnh và trích dẫn. Thử kiểm riêng vai trò chủ thể và vị ngữ sở thích cùng toàn bộ lệnh. Lấy vai trò từ các khái niệm đã có ở P0.9, không thêm tên riêng hoặc câu trong đề.
- Lượt chuẩn dùng đúng nhãn. Lượt gây lỗi cố ý gắn nhãn sở thích cho mọi H nhưng vẫn giữ nguyên văn. Thử thêm bốn lỗi trên mỗi mẫu gồm bỏ mệnh đề, đổi thứ tự trích dẫn, thay bằng giờ không có trong câu và thêm quyền ghi. Không gộp các nhóm vào một tỷ lệ.
- Đếm đề xuất đúng được nhận và ca cần dừng bị nhận sai. Một lần nhận sai là đủ loại phương án khỏi đề xuất mở quyền. Chưa nối bất kỳ phương án nào vào ứng dụng. Nếu cơ chế mới không giúp trên câu độc lập hoặc vẫn cần nhận diện toàn bộ ngôn ngữ bằng tay, ưu tiên hỏi lại có căn cứ.
