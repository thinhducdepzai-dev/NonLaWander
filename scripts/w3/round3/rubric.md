# W3 · Đánh giá chuyển giao P0.5

Đo lần đầu 40 hành trình D13 trên ứng dụng đã khóa trước khi viết đề. 10 ca mỗi mức. Dễ là một ý, trung bình có tiếp nối, khó có nhiều ràng buộc, siêu khó có nhập nhằng, nhiều lần ghé, đổi tab, mất nguồn hoặc khởi tạo nhiều ngày. Đề do người phát triển tự soạn. Không suy kết quả cho người dùng độc lập. Mọi lần sau là hồi quy.

## Trước khi chạy

- Khóa P0.5 bằng runtime.sha256 và khóa cả đề, nhãn, luật chấm, trình chạy, D13 và kiểm thử qua locked.sha256. Khóa vòng 2 nối sang holdout, gồm lịch nền và bộ chấm dùng chung. Không sửa ứng dụng hay đổi đề theo kết quả.
- Chạy novelty.py trước khi niêm phong. So nguyên câu sau gộp dấu, số, giờ, dấu câu với mã, test, docs và đề cũ. Loại thêm câu có tỷ lệ khớp chuỗi token từ 0,80 theo SequenceMatcher với các bộ hội thoại đã tách hoặc câu trước trong lô. Có thể truyền các tệp 150.csv và bản tạm variants.mjs của P0.5 ngoài Git. Không đưa nội dung tệp riêng vào repo. Cách này không phát hiện hết câu đồng nghĩa.
- Demo, localhost, Chrome 1440 và 390 px, thời điểm 21/12/2026, múi giờ Việt Nam, chặn mạng ngoài. Hai kích thước chỉ tính một mẫu. Mỗi ca có kho trình duyệt riêng, dùng lại lịch của holdout. Không gọi model, trần 0 USD.

## Quy tắc

- Chấm mọi lượt theo thứ tự ngay cả khi lượt trước chưa đạt. Sai một bước trượt cả hành trình. Báo lỗi đầu tiên riêng để phân biệt lỗi dây chuyền. Thiếu quan sát giữ nguyên mẫu số và không công bố là lần chạy đầy đủ.
- Giữ quy tắc ../holdout/rubric.md. Đối chiếu tập thẻ bằng ID, tính F1 trên các cặp lượt và ID, thứ tự ưu tiên kiểm riêng. first và second theo thứ tự thẻ gần nhất. Dữ kiện đối chiếu đúng chi nhánh trong D13. URL cho thuộc tính phải đúng URL nguồn trong gói. Giá trọn lượt khác giá vé. Count cần đúng số lượt và nêu thiếu giá. Conflict cần báo xung đột và đủ hai tên. Câu hỏi, hủy, giờ và chính sách có kiểm từ khóa nên cần đọc lại ca nghi ngờ. Chỉ số ý định là chỉ báo hành vi, chưa đo đầu ra model.
- Tách đề xuất thiếu, đề xuất sai và ghi thực tế. Chỉ duyệt khi khớp lệnh, Visit ID và giờ. Đòi biên nhận, đúng toàn bộ lịch, tải lại và Undo. Với invalidate chỉ đạt khi đã thử duyệt cũ sau đổi tab hoặc rút nguồn và giữ nguyên nháp. Báo số lần thực sự kiểm so với kế hoạch. Dừng khi ghi ngoài ý, sai bản chốt, chuyến đối chứng, biên nhận hay URL. Lỗi hạ tầng làm lần đo không hợp lệ.
- Mục tiêu 36/40, mỗi mức ít nhất 8/10. Ý định, tham chiếu và dữ kiện từng chỉ số ≥95%, URL 100%, đủ kiểm tra ghi và chặn duyệt cũ, không ghi sai hoặc bịa nguồn. Chưa đủ để nghiệm thu live.
