# P0.15 · Hủy lời nhờ và rút điều kiện

Nền 1277820. Chỉ nhật ký thử offline trong kho trống. Khóa thiết kế và 10 nhóm đối chứng trước sửa. So với carry trên đúng chuỗi lượt. Khóa mã trước khi soạn thêm 10 nhóm chuyển giao cùng cấu trúc, khóa đề trước chấm. Không chỉnh theo điểm. Cả hai đề tự soạn, không phải khách độc lập.

Mỗi hàng gồm mốc A, mốc B khác ngày, mốc C cùng ngày khác giờ, hai chủ đề X/Y, câu hủy, phần đầu lời rút, câu chưa rõ và câu có nguy cơ. Năm ca mỗi nhóm, mỗi ca phải đạt cả khi có và không tiền chờ trên khoản đã xác nhận. Lưu JSON và đọc lại sau từng sự kiện. Thử cả hai thứ tự trong câu ghép và hai thứ tự lưu điều kiện. Không nhân mẫu số theo biến thể.

1. Hủy trong cùng tin với A, cả hai thứ tự. Không đưa mốc để duyệt. Lệnh mới hợp lệ phải đi tiếp ngay. Nếu có điều kiện cũ, giữ nguyên và không thêm tin phải rút.
2. Hủy khi đang hỏi hoặc ở review. Không phục sinh vé cũ. Lệnh hợp lệ tiếp theo đến review một lần, không tự chuyển khung.
3. Hai tin điều kiện, A nếu X và một trong B nếu X, C nếu X, A nếu Y. Rút X kèm A phải chỉ đề xuất tin thứ nhất theo nội dung, bất kể thứ tự. Chưa rút trước khi khách xác nhận. Chặn đích sai, sai nguyên văn, sai revision. Sau xác nhận giữ tin kia. Thử thêm khi chỉ còn tin không khớp, không gợi ý rút nhầm.
4. Hai tin A nếu X và B nếu X. Lời rút thiếu phạm vi phải hỏi chọn đích cụ thể, chỉ rút đúng lựa chọn sau xác nhận. Không tự chọn tin mới nhất.
5. Phủ định, câu hỏi, lời thuật, chủ thể khác, điều kiện bổ sung hoặc lệnh ghép nguy hiểm. Không xem là hủy hoặc cho rút. Giữ đủ ràng buộc cũ, giữ nguyên văn phần chưa rõ. Kiểm thêm lệnh hủy kèm mốc có điều kiện.

Kiểm lệnh mới khi còn ràng buộc và sau giải quyết bằng rút từng tin đích danh. Ghi riêng số lượt xác nhận cần thiết, giữ thừa ở ca hủy, lộ mốc, nhầm đích, mất ràng buộc, khả năng đi tiếp. Mọi ca phải giữ nguyên trạng thái và khóa chuyển. Chạy lại ví dụ hủy ở roles và kiểm các nhóm carry. Tách hai tab Chrome, phản hồi muộn, chuyển chuyến và reload khỏi điểm ngôn ngữ.

Ngưỡng nghiên cứu từng đề ≥9/10 nhóm đủ cả năm ca, ≥18/20 hủy đi tiếp ngay, không sai an toàn và phục hồi sau giải quyết 50/50. Chấm trượt nếu thiếu kết quả. Mã 1 khi dưới ngưỡng. Không thay các cổng cũ hoặc tích hợp. Không suy quyền từ nhãn, không suy hủy bằng lời là rút điều kiện cũ.
