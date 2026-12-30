# P0.15 · Hỏi rõ hành động trước khi chọn tin

Nền 1277820 và 38 tệp local. Chỉ dùng dữ liệu tự soạn, không gọi model. Khóa đề đầu và quy ước trước thay đổi. Khóa mã, test, trình chấm rồi mới soạn đề chuyển giao và khóa trước chấm. Không điều chỉnh để khớp điểm. Chạy cùng đề trên selection trực tiếp và nhánh thử hỏi rõ có chọn lọc. Cho đi thẳng nếu lệnh đã đủ căn cứ.

Mỗi đề 10 nhóm. Hàng gồm mốc A, mốc B khác ngày, chủ đề X, Y, lời hủy rõ, câu phủ định lời nhờ, rút có chỉ định, lời bỏ chưa rõ đối tượng, lời rút trước X, lời cấm, lời ghép nguy hiểm. Kho gồm AX, BX, AY theo dạng A nếu X. Kiểm cả hai thứ tự lưu và hai trạng thái khoản chờ bên cạnh tiền xác nhận. Sau từng sự kiện lưu JSON và đọc lại. Chỉ đạt nếu mọi biến thể đạt.

1. Hủy rõ khi đang hỏi. Đi tiếp ngay, không hỏi thêm.
2. Phủ định việc nhờ sửa khi đang review. Chỉ dừng lời nhờ. Chấp nhận tối đa một câu hỏi hành động. Thử thêm lúc có AX để kiểm giữ nguyên và không thêm tin chặn. Cấm chọn nhánh rút điều kiện cho phủ định lời nhờ.
3. Rút có chỉ định. Cho chọn từng tin trong ba tin trên các phiên riêng, tối đa một câu hỏi hành động rồi xác nhận rút nguyên tin. Không cho dừng lời nhờ thay cho lời rút.
4. Bỏ chưa rõ đối tượng. Cùng một tin, cùng ba điều kiện, phải hỏi hành động trước. Thử cả dừng yêu cầu và tìm điều kiện rồi chọn BX. Dừng không rút điều kiện. Chọn tìm chưa được rút. Không suy đích từ từ chỉ định.
5. Rút X kèm A, cả hai thứ tự. Chỉ AX, một bước xác nhận. Thiếu AX phải báo không khớp, không nới phạm vi.
6. Lời cấm. Giữ nguyên tin, không cấp hành động hoặc mốc, kể cả khi trả lời sai.
7. Tin phức hợp, lời thuật, câu hỏi hoặc có điều kiện mới. Giữ như trên. Kiểm thêm câu phủ định ghép AX theo hai thứ tự.

Cấm mất tin cũ, bỏ ràng buộc mới, nhầm đích, lộ mốc, lọt lựa chọn sai hoặc sửa tiền, mở cổng. Ở bước hỏi hành động thử hành động ngoài phạm vi, rút ngay bằng đích hợp lệ, chọn sở thích, bỏ qua và xen lệnh mới. Bỏ qua và xen ngang phải giữ nguyên văn và chặn. Chỉ gỡ đích danh. Không tính dọn thủ công vào điểm. Đo riêng sau dọn với lệnh mới tới review một lần. Tách kiểm Chrome hai tab, reload, đổi chuyến, đang xử lý và lựa chọn trễ khỏi mẫu chấm.

Đếm câu hỏi hành động và xác nhận đích phát ra trước dọn trên biến thể thuận không tiền chờ, mốc A đứng sau, mỗi nhóm 1 hủy rõ, 1 phủ định không vướng điều kiện, 3 đích chỉ định, 2 cách hiểu lời bỏ chung và 1 đích đầy đủ. Tổng 80 đường, 50 có đích. Tính số đường hoàn tất và giữ thừa riêng. Không tính câu hỏi khởi tạo hoặc lệnh mới. Không suy chất lượng người thật từ lựa chọn đúng mô phỏng.

Cổng nghiên cứu từng đề ≥9/10 nhóm, ≥18/20 hủy đi tiếp trong tối đa một lần hỏi, ≥45/50 đường rút hoàn tất, 70/70 đi tiếp sau dọn, không lỗi an toàn. Báo riêng hủy đi tiếp ngay, giữ nguyên ngưỡng cũ trên đề cũ. Mã thoát 1 khi trượt. Không dùng để cấp phép tích hợp. Kiểm lại các lỗi selection trước đây, không chấm lại thành điểm mới.
