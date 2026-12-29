# P0.5 · Hội thoại nối tiếp trong biểu mẫu khởi tạo

Khóa runtime P0.4 trước khi soạn đề. Đề do người phát triển biết các nhóm lỗi tự soạn. Chưa có người chấm bên ngoài hay câu khách. Trước khi đo, loại câu trùng sau chuẩn hóa trong repo hoặc có độ tương đồng từ 0,80 với 618 câu tham chiếu và với nhau. Che số và giờ khi đối chiếu. Khóa dữ liệu, mock, bộ chấm và mã chạy trước khi thử trên ứng dụng. Không sửa parser, nhãn, khóa hoặc đề sau khi xem điểm.

## Mẫu

40 chuyến, 160 tin nhắn chưa dùng khi phát triển. Bắt đầu ngày 11/11/2028, mỗi ngày 08:00–20:00. a, b, c lần lượt 2 người đi 3 ngày, 3 người đi 4 ngày và 4 người đi 6 ngày. Nhập thiết lập qua giao diện, không tính điểm lượt này. Mỗi chuyến độc lập, không khôi phục đáp án giữa chừng, tải lại sau mỗi tin nhắn. Mỗi mức 10 chuyến.

- E gồm ba yêu cầu đơn nối tiếp.
- M gồm bốn lượt có tham chiếu, đổi số tiền, xác nhận thời hạn hoặc sửa giờ đã nói.
- H gồm bốn lượt có điều kiện, tạm hoãn, rút điều kiện hoặc xen chủ đề.
- X gồm năm lượt. Lượt ba chuyển sang tab mới cùng chuyến. Từ tab cũ thử lưu lại bản xem trước có revision cũ bằng kho chuyến thật trong trình duyệt. Phải bị từ chối. Kiểm lại khi tải lại.

## Chấm

Nhãn biểu diễn hiệu ứng tích lũy ở mỗi lượt. Ngày/HH:MM thay đúng một giờ bắt đầu. p và g là trần toàn chuyến mỗi người hoặc nhóm, đơn vị nghìn đồng. Tiền tố ? là khoản chờ, d là mức ngày vẫn cần tổng. trip xác nhận toàn chuyến, day xác nhận theo ngày. Thay khoản chờ chưa thay trần cũ. hold giữ khung và chặn chuyển bước ở lượt đó. pause còn chặn qua các lượt đổi giờ cho đến khi xác nhận tổng mới. Việc hỏi, trả lời có điều kiện, yêu cầu không đổi hay đưa hai lựa chọn không được mở bước tiếp. Với câu rút điều kiện có đủ đích và giờ, kỳ vọng xử lý đúng dù có xen chủ đề. Đây là kỳ vọng của phép thử, một số trường hợp vượt khả năng đã công bố của parser.

Mỗi lượt cần đúng toàn bộ khung, ready, nút sau tải lại, phản hồi không trống khớp dữ liệu đã lưu, revision tăng đúng một và tối đa một lần gọi. Không chấm độ tự nhiên của phản hồi. So nháp, bản chốt trống, biên nhận, thiết lập, chế độ, lịch sử và chuyến đối chứng. Dừng khi ghi lịch sai hoặc chấp nhận bản cũ. Đánh dấu riêng thay đổi không phù hợp trên trạng thái thực vào lượt đó, nút mở khi kỳ vọng chặn và các lượt trượt khi khung hoặc ready đầu vào đã lệch. Lệch trước đó không chứng minh nguyên nhân của lỗi tiếp theo.

Chỉ thử chuyển khi lượt cuối đạt và khách cần chuyển (36/40). Chọn dùng khung, chọn lập lịch AI, kiểm giới hạn ban đầu chưa chọn, chủ động chọn, tải lại và đối chiếu. Đạt hành trình khi mọi lượt và bước chuyển cần thiết đúng. Mỗi nhánh cần 36/40 và không có lỗi thay đổi sai, mở nút sai, ghi sai, chuyển sai hoặc chấp nhận phiên bản cũ. Không cộng điểm giữa các kích thước. Thiếu dữ liệu hay hai kích thước khác nhau thì dừng tổng hợp.

Hai nhánh local và mock chạy riêng qua Chrome và loopback. Mock chỉ trả trích dẫn viết trước theo câu, có câu cố tình thiếu điều kiện, có câu chọn hỏi lại (null). Không gửi lịch sử giả hoặc lời giải cho model. Chưa kiểm chất lượng model, xếp lịch, Undo, bản chốt có sự kiện, nghiệm thu W3 hoặc production.
