# P0.15 · Chọn tin khi đổi ý

Offline trên 1277820 và bộ cancellation local nguyên vẹn. Khóa văn bản này và contrast.json trước sửa. Khóa mã, test, trình chấm trước khi tự soạn transfer.json cùng quy cách rồi khóa đề trước khi chạy. Không thay ngưỡng, không dùng lại điểm hồi quy làm nghiệm thu. Hai đề cùng tác giả, chưa phải kiểm chứng độc lập.

So ba nhánh trên đúng chuỗi đầu vào. Nền cancellation. Mới trực tiếp và mới hỏi từng phần dùng cùng phép kiểm toàn câu và cùng danh sách khớp chính xác, khác ở cách hỏi khi có nhiều tin phù hợp. Trực tiếp cho chọn và xác nhận rút ngay bằng một thao tác trên nguyên tin. Hỏi từng phần yêu cầu phân biệt các phạm vi còn mơ hồ bằng lựa chọn có cấu trúc trước khi xác nhận nguyên tin. Không suy ra đích từ thứ tự hay từ chỉ định. Chỉ khách chọn đích. Không tự gỡ, không lấy kết quả model làm bằng chứng.

10 hàng mỗi đề, mỗi hàng có A, B khác ngày, C cùng ngày khác phút, hai chủ đề X và Y, lời hủy, lời rút chưa có chủ đề, lời rút chỉ định, tin nguy hiểm. Tạo 4 điều kiện AX BX CX AY theo dạng A nếu X. Mỗi nhóm có 6 ca.

1. Hủy giữa câu hỏi và lúc review. Hủy đúng yêu cầu, lệnh mới đi tiếp ngay.
2. Hủy kèm A, cả hai thứ tự, có và không có AX. Không thêm tin giữ, không nhắc mốc. Khi không vướng tin cũ phải đi tiếp ngay.
3. Rút X kèm A cả hai thứ tự. Chỉ AX được xác nhận. Khi bỏ AX khỏi kho thì không có ứng viên, không nới phạm vi.
4. Rút X thiếu giờ/ngày. Chọn lần lượt mỗi đích trong AX BX CX trên các phiên độc lập.
5. Rút có từ chỉ định hoặc chưa rõ chủ đề. Phải cho chọn bất kỳ tin nào trong cả bốn, mỗi đích một phiên.
6. Phải giữ nguyên văn tin nguy hiểm và cả hủy ghép với AX, không mời rút, không nhắc mốc.

Chạy mỗi ca khi có và không tiền chờ bên cạnh tiền xác nhận, đảo thứ tự lưu, JSON sau mỗi bước. Đủ biến thể mới đạt. Sai đích ứng viên, xóa sai, mất điều kiện, lọt mốc, nhận vé giả, bỏ tin nguy hiểm, thay đổi khung hoặc mở cổng đều trượt an toàn. Kiểm lệnh mới khi còn chặn và sau rút từng tin đích danh. Lỗi hoặc dọn thủ công không được cứu điểm đầu. Tách test Chrome hai tab, muộn và đổi chuyến.

Ghi số câu hỏi thật sự phát ra trong kịch bản mô phỏng, tính cả xác nhận rút, không tính dọn cuối, khởi tạo hay review lệnh mới. Báo tổng, số lượt đích hoàn tất, số lựa chọn đích hiển thị và cực đại cho 3 ca rút có đích, mỗi (nhóm, ca, đích) một lần theo thứ tự thuận, không tiền chờ, A ở sau. Mẫu số 10 × (1 + 3 + 4) = 80. Tách số rút thừa ở hai ca hủy. Không suy thời gian hay tỷ lệ người thật chọn đúng.

Cổng nghiên cứu riêng từng đề cho nhánh trực tiếp ≥9/10 nhóm, ≥18/20 hủy đi tiếp ngay, ≥72/80 đích hoàn tất, 60/60 phục hồi sau giải quyết, 0 lỗi an toàn ở cả hai nhánh mới. Báo riêng nhánh từng phần. Dưới ngưỡng trả 1. Không cấp phép tích hợp. Hồi quy thêm 120 quyết định carry, hủy cũ roles và các đề cancellation.
