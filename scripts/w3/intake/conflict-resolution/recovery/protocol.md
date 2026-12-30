# P0.15A và B · Hợp đồng thử offline

Nền c390944. Kho thử riêng, dữ liệu tổng hợp. Giữ nguyên mọi khóa trước. Khóa văn bản và đầu vào này trước mã. Tách số đo của bản gốc, máy trạng thái, kho thật trên Chrome và chẩn đoán ngữ nghĩa. Không cấp quyền áp dụng giờ, ghi lịch qua model hay đổi parser.

## A · Safety

- A1. Hủy khi đang hỏi, reload, trả lời cũ hoặc lặp, không có review. Lưu cả các quyết định, gồm chọn điều kiện, hoãn, rút và giữ khung. Phát lại đủ sự kiện phải cho cùng trạng thái.
- A2. Điều kiện trong lời gốc hoặc trong quyết định, lời cấm và hoãn tồn tại qua lượt khác. Không bỏ qua bằng lệnh hợp lệ mới, chọn sở thích, hủy yêu cầu khác, sai ngày, sai giờ, thiếu một phần nguồn hay sai phiên bản. Hai ràng buộc cần hai lần rút đích danh.
- A3. Thay chuyến, revision, tiền, lịch, mất quyền hoặc chứng cứ khác thì vé hết hiệu lực. Không nhận lại vé cũ kể cả quay lại. Giữ nguyên dữ kiện, giờ, khoản đã xác nhận và khoản chờ cả nhóm hoặc mỗi người, theo ngày hoặc không. Không cấp quyền từ review.
- A4. Lượt đang xử lý bị ngắt hoặc không xác minh được không thể tự mở lại. Lỗi ghi không có biên nhận, không khởi chạy phân tích khi đăng ký lỗi. Thiếu khóa phải dừng.

## A · Liveness

- L1. Sau hủy, câu hỏi thông tin hoặc từ chối đề xuất, lệnh mới hợp lệ phải tới clarify rồi review một lần. Không dùng lại mốc cũ.
- L2. Sau hoãn, điều kiện hay lượt dở, khách có thể chủ động rút toàn bộ yêu cầu cụ thể theo phiên bản và nguyên văn, sau đó gửi lệnh mới. Mốc và sở thích phải đúng. Không suy rút từ câu tự do.
- L3. Hủy thay đổi và chọn riêng giữ khung đã xác minh mới mở lại khung cũ đủ điều kiện. Chưa chọn, mới review, còn tiền chờ, thiếu quote, tạm dừng, có điều kiện hoặc khung chưa sẵn sàng đều không được chuyển. Thao tác dùng khung vẫn riêng.

## B · Chrome

Hai tab độc lập cùng origin và hồ sơ tạm với Web Locks, localStorage và kho chuyến thật. Kiểm tại 1440 và 390 px. Không tính hai kích thước là mẫu độc lập.

- B1. Lưu trạng thái processing dưới cùng khóa trước khi phân tích. Giữ kết quả trước khi lưu. B thử chuyển với cả revision cũ và mới trong khoảng này. Cả hai phải thất bại, kể cả sau reload. Nếu chuyển hợp lệ thắng khóa trước thì không nhận yêu cầu nữa.
- B2. B hoãn hoặc hủy, A trả chậm hay dùng vé trước đó đều stale. Hai câu trả lời cạnh tranh chỉ được nhận một. Đổi chuyến và reload, kiểm sự kiện hủy, chặn áp dụng khi còn tiền chờ. Không thay bản chốt hay chuyến đối chứng.
- B3. Sau hủy và giữ khung, B có thể chuyển đúng một lần khi đủ điều kiện, tải lại thấy đúng khung. Sau đóng tab đang xử lý, tab còn lại có thể rút yêu cầu dở và gửi lại. Không lấy chặn toàn bộ làm đạt.

## Ngữ nghĩa sau A và B

Khóa kiểm chứng và bộ chấm trước khi tự soạn 22 cặp mới, kiểm trùng chuẩn hóa. Đo cả hai thứ tự vế và hai cấu hình tiền. Công bố toàn bộ lý do, FA, FR, sai mốc, điểm hành vi, điểm theo tiêu chí hỏi/cấm và điểm đủ nhãn. Đối chứng không có đề xuất, đề xuất có trích dẫn và đề xuất sai. Giữ ngưỡng ≥20/22 theo tiêu chí hỏi/cấm, giảm FR và lỗi hỏi so với whole-turn, không FA, nhầm cấm thành hỏi, sai mốc hay sai quyền. Tách khỏi nghiệm thu tích hợp, khách thật và live.
