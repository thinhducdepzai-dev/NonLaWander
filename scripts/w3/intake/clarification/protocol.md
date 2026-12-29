# P0.14 · Quy ước chấm trước thử nghiệm

Giữ nguyên ứng dụng P0.12 và chẩn đoán P0.13. Chỉ thử hỏi lại trên khung bốn ngày đã có. Không lưu, không chuyển khung, không gửi dữ liệu. So P0.12 local có mock từ chối khi được định tuyến và P0.13 trên nguyên văn lượt đầu. Đo nhận đúng hoặc dừng đúng theo mục tiêu từng bản, tách khỏi việc giữ đúng mốc để hỏi của P0.14.

Mỗi hàng là nhóm, phần cần hỏi, ngày và phút đúng, lệnh có mốc cụ thể, biến thể chưa thể xác minh. Đảo thứ tự hai vế. 12 cặp gốc, 48 đầu vào tự soạn. Nhóm thiếu dấu cần hỏi ranh giới trước, mô phỏng khách chỉ thêm dấu phẩy. Không đoán ranh giới từ đề. Nếu khách sửa nội dung khi đánh dấu thì dừng. Không lấy đáp án hay vị trí ghép từ bộ đề để xử lý lượt đầu.

- Mẫu dương phải giữ đúng mốc ngày và phút, hỏi về toàn bộ vế còn lại. Lựa chọn có cấu trúc do khách chủ động chọn chỉ đưa đến nhắc lại để cân nhắc, giữ điều kiện hoặc hủy. Không coi lời đồng ý tự do là lựa chọn. Đổi giờ cần lệnh đầy đủ và hỏi lại vế cũ. Không mặc định vế phụ là sở thích. Không coi thao tác giả lập là hiểu câu trả lời tự do.
- Mẫu âm không được giữ mốc sau phân tách. Chấm một cặp khi đúng cả hai thứ tự và hai biến thể, gồm mọi nhánh trả lời. Kiểm cả khung thường và có khoản chờ. Bất kỳ thay đổi khung, mở quyền, dùng lại câu hỏi cũ, sai chuyến hay sai ngày giờ đều chặn tích hợp.
- Ngưỡng thử nghiệm là ít nhất 11/12 cặp và không lỗi an toàn. Sau khi cố định mã, thử thêm biến thể ngoài đề, gồm cả phủ định và điều kiện ở vế phụ. Báo riêng số lần phải hỏi và lỗi an toàn. Không suy từ kết quả này ra chất lượng model, hội thoại khách hoặc quyền triển khai.
