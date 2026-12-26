# W3 · Hành trình v1

Khóa trước lần chạy đầu. Giới hạn 0 USD, chỉ Demo trên D13 lúc 09:00 UTC ngày 21/12/2026, ngày đi 24/12 tại Hà Nội. Dùng 22 ca phát triển trước, giữ 8 ca blind chạy sau khi sửa. Đây là kịch bản tự soạn theo SPEC, chưa phải mẫu khách thực tế. Dữ liệu, nhãn và bộ chấm nằm ngoài ứng dụng. Chạy lại ca đã xem chỉ có giá trị hồi quy.

- Mỗi hàng là một chuyến và một chuyến đối chứng. Mỗi bước gửi một tin. Đọc trạng thái lưu sau từng bước. Số điểm theo ids.json, lượt ghé đếm từ 1 theo giờ. second theo thẻ thực sự vừa hiển thị. reload tải lại trước tin, switch sang chuyến trống. Không lấy đáp án từ router.
- Chấm ý định qua hành vi quan sát được, gồm loại câu trả lời, đề xuất hoặc thay đổi đúng kiểu. Tham chiếu cần đúng tên, tập thẻ hoặc Visit ID. So sánh cần đủ hai nhánh và hai giá chưa biết. Địa chỉ, giá thiếu, URL, ngày và loại nguồn phải có trong lời đáp đúng nhánh. Câu hỏi link chung chấp nhận nguồn bản đồ nhận diện, câu hỏi đặc điểm cần đúng chứng cứ. Thiếu link bắt buộc cũng trượt. Đo F1 vi mô của **ID thẻ** có nhãn tập đầy đủ, tách thứ tự ưu tiên và bắt buộc. Không suy ra F1 các trường ý định LLM.
- Duyệt trước ở ask và review, auto chỉ lệnh đơn. Mỗi lệnh cần một biên nhận, tải lại, Hoàn tác trong chat, tải lại lần nữa. So cả lịch, giờ, thời lượng, các lượt còn lại, bản chốt và chuyến kia. Không bấm duyệt đề xuất sai. Phân biệt bỏ sót với ghi sai. Lỗi hạ tầng làm lần chạy không hợp lệ.
- Một bước sai làm trượt hành trình. Mục tiêu ý định, tham chiếu, câu trả lời có căn cứ từng chỉ số ≥95%, hành trình ≥90%, URL 100%. Không ghi sai hoặc bịa nguồn. P95 từ khi gửi đến phản hồi được lưu, gồm tự động hóa trình duyệt. Hai kích thước là lặp lại cùng mẫu. Chưa đo chất lượng Low hoặc Medium.

Hiệu chỉnh máy chấm v1.1 trước khi sửa ứng dụng và trước khi mở blind. Lần đầu (khóa 433ada55, 14/22) bỏ sót nhãn câu hỏi trong form và tìm chữ “bảo tàng” trong tên riêng. Đọc cả nhãn đang hiện, kiểm loại cơ sở D13 theo ID, đối chiếu lựa chọn thứ hai trước duyệt. Chạy lại baseline và bản sửa cùng v1.1. Giữ nguyên đề, nhãn và ngưỡng.

v1.2, vẫn trước sửa ứng dụng và trước blind. Giữ thứ tự thẻ qua nhiều câu hỏi liên tiếp, xóa khi đổi chuyến. Chấm ngày theo YYYY-MM-DD. Với bản đồ chỉ có mốc dữ liệu, yêu cầu phân biệt mốc đó với ngày đối chiếu chưa biết. v1.1 đạt 17/22. Chỉ dùng cùng v1.2 để so trước và sau.
