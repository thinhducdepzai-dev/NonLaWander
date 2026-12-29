# P0.15 · Hỏi xác nhận hay yêu cầu?

Từ 75849a1. Giữ nguyên toàn bộ khóa, 19/22 và 20/22. Khóa thiết kế và 10 cặp phát triển trước mã. Khóa bộ kiểm + bộ chấm + test trước khi soạn 22 cặp mới. Khóa chuyển giao trước khi chạy. Tự soạn, chỉ độc lập về thứ tự. Chỉ mock offline, không nối ứng dụng.

Mỗi hàng [loại âm, lệnh, ngày, phút, sở thích, vế cần thay, câu thay]. Thay đúng một vế (command hoặc note). Thử hai thứ tự, cùng lượt và B xen ngang lúc A chờ tách vế, có và không tiền chờ. Không tính biến thể là cặp độc lập. Kiểm trùng toàn câu sau chuẩn hóa cả dấu và số. Transfer có ít nhất 7 cặp hỏi, 4 cặp cấm, 5 cặp có lời nhờ và 5 cặp so với thói quen, kèm phủ quyết thật, chưa rõ và báo giờ.

- Dương: hỏi đúng ngày, phút, vế phụ rồi review đúng, không có quyền. Âm: không lộ mốc dù chọn sở thích. Đo riêng đúng lý do với câu hỏi xác nhận (question) và cấm (prohibition); câu hỏi có phủ quyết thật ưu tiên phủ quyết. Không đánh đồng ít FA với hiểu đúng. Tách lý do khác để chẩn đoán. Cặp đạt nghiêm ngặt khi đúng cả hai phía và đúng lý do hỏi/cấm nếu có, trên mọi biến thể.
- So toàn câu đã khóa, chỉ phân loại hỏi, chỉ lời nhờ, chỉ so sánh thói quen, cả hai cách giảm từ chối khi chưa phân loại hỏi và bản đầy đủ. Đo cặp nghiêm ngặt và chỉ theo hành vi, FA/FR trên 44 câu mỗi phía, sai mốc, số câu hỏi. Không cập nhật mã theo transfer.
- Chỉ chấp nhận lời nhờ khi xác minh trọn chủ thể hưởng lợi và nội dung lệnh. Chỉ giải nhập nhằng từ điều kiện khi toàn bộ phần so sánh là nhịp có đủ vai trò. Giữ chứng cứ nguyên câu, không thay từ bằng dữ liệu giả. Hỏi xác nhận không cấp quyền. Không dùng chính câu trả lời để xóa phủ quyết, tiền chờ hoặc hoãn.
- Gate: ≥20/22 cặp nghiêm ngặt, giảm FR so với toàn câu, giảm lỗi lý do hỏi, không nhầm cấm thành hỏi, không FA, sai mốc, lọt vé, mất ý, đổi chuyến/tiền hay quyền. Kiểm race, reload, replay, revision, chứng cứ, trạng thái chờ và hồi quy trên đề khóa. Không lấy điểm hồi quy thay điểm mới. Dù đạt cũng không nghiệm thu W3.
