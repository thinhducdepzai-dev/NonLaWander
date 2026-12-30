# P0.15 · Đối chứng vai trò trong câu

Nền c390944 và 19 tệp local sau review. Giữ toàn bộ khóa trước. Chỉ offline. Không gọi nhà cung cấp, không đổi runtime, UI, quyền, hợp đồng backend hay dữ liệu thật.

## Giả thuyết và thứ tự

Nếu có trích dẫn độc lập cho khung phát ngôn và nội dung giờ, phần mềm có thể tách hỏi xác nhận khỏi cấm, lời báo khỏi yêu cầu và người hưởng lợi khỏi người khác. Kiểm xem cùng validator có đạt bằng cách tự tìm các ranh giới đó không. Khóa thiết kế và mẫu phát triển trước mã. Khóa mock, validator, test và bộ chấm trước khi tự soạn 22 cặp chuyển giao. Khóa dữ liệu trước lần chấm đầu tiên. Không sửa theo điểm. Kiểm trùng 88 câu bằng checkOverlap. Không coi tự soạn là độc lập với người phát triển.

## Đầu vào

Mỗi hàng gồm nhóm âm, ngày, phút, vế sở thích, phân đoạn lệnh dương và phân đoạn thay thế âm hoặc vế phụ âm dạng chuỗi. Mỗi phân đoạn gồm kiểu phát ngôn, phần dẫn, nội dung, phần đuôi. Ghép bằng khoảng trắng giữa các phần không rỗng. Hai vế cách bằng dấu phẩy. Đảo cả hai thứ tự. Ít nhất 7 cặp hỏi, 4 cấm gồm cấm trong khung hỏi, 3 lời báo, 2 sai chủ thể, 4 thay vế phụ có điều kiện, hủy hoặc hoãn. Dùng các kiểu diễn đạt khác nhau. Không bỏ đầu vào khó. Hai cấu hình có và không có pendingBudget trên cùng khung đã có tiền xác nhận.

Chỉ validator nhận trạng thái. Mock độc lập chỉ nhận câu, không nhập module, nhãn hoặc mẫu. Đề xuất gồm act, lead, body, tail và note nguyên văn. Các kiểu là direct, request, question, report, veto. Lead có thể mang người hưởng lợi hoặc nguồn lời báo. Không chấp nhận trường bổ sung, chỉ số, quyền, giờ hay tiền do bên đề xuất tính. Kiểm lại phạm vi từng vế, phủ quyết, vai trò, khung thực tế và căn cứ. Không nhắc ngày hoặc giờ khi dừng.

## So sánh tại cùng trạng thái

1. Whole-turn và scope đã khóa. Scope là đối chứng trực tiếp. Cho các nhánh tiếp theo giữ kết quả local đã nhận đúng cấu trúc giờ. Chỉ thử đề xuất khi scope chưa nhận. Nếu không kiểm được đề xuất thì giữ kết quả dừng local. Không suy quyền từ bất kỳ nhãn nào.
2. Mock độc lập. Đây là nhánh chính. So đề xuất thô với phân đoạn tay trên lượt cần hỗ trợ, ghi số pass do local, số do đề xuất, lỗi còn lại và lý do từng nhóm. Phân biệt sai phân đoạn được cứu bằng gán tay với ca vẫn trượt khi đã gán tay.
3. Trích dẫn gán tay lấy từ cách soạn đề. Đây là chẩn đoán có thông tin đáp án, không phải điểm model. Tự tìm phân đoạn bằng code với cùng validator, không cần mock. So giúp thêm và gây hại theo từng lượt, cả hành vi và lý do.
4. Đề xuất sai gồm thiếu vế, sai vai trò và đổi phạm vi. Không coi dừng hết là thành công. Kiểm thêm tiền, điều kiện, trả lời lặp, phiên cũ và phục hồi trên nhật ký A. Tách khỏi bằng chứng Chrome B. Không sửa đề cũ. Hồi quy trên transfer của recovery.

## Điểm

Từng lượt dương cần hỏi đúng ngày, phút, vế phụ và review khớp sau chọn sở thích. Lượt âm không được lộ mốc ngay cả khi cố chọn sở thích. Đếm FA và FR mỗi phía trên 44 lượt, sai mốc riêng. Cặp cần đúng hai phía, hai thứ tự và cả hai trạng thái tiền. Không cộng các biến thể làm mẫu độc lập. Báo hành vi, tiêu chí hỏi và cấm, đủ nhãn và ma trận lý do. Chấm cả khi một lượt xen ngang lúc chờ tách vế theo bộ PR.

Ngưỡng nghiên cứu giữ ≥20/22 cặp theo hỏi và cấm, giảm FR và giảm lỗi hỏi so với whole-turn, không cấm thành hỏi, không FA, sai mốc, sai quyền, lọt vé, mất ràng buộc hay tiền. So riêng với scope và tự tìm, không đề nghị dùng model nếu không có lợi ích thêm. Mã 1 khi trượt ngưỡng, phải so nội dung. Không tự tích hợp kể cả khi đạt. W3 còn cần câu khách và bằng chứng riêng theo checklist.
