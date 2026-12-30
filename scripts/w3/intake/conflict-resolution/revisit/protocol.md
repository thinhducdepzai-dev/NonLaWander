# P0.15 · Xem lại tin bị giữ

Nền 1277820 và 59 tệp local. Khóa quy ước và contrast.json trước khi sửa mã. Khóa mã, test, bộ chấm trước khi soạn transfer.json rồi khóa đề trước khi chấm. Không đổi đề hay ngưỡng. Mỗi đề gồm 10 nhóm tự soạn. Không có dữ liệu khách hay model thật.

So action đã khóa, khách tự mở nguyên tin để làm rõ, và cùng quy trình với gợi ý vai trò mock có trích dẫn. Mọi nhánh nhận đúng văn bản và trạng thái. Không cấp đáp án cho bộ phân loại. Khách giả lập biết ý định và đích mong muốn. Gợi ý chỉ được hiển thị khi khớp nguyên văn và vai trò được kiểm. Không tạo quyền hoặc tự chọn hành động. Tách lợi ích về kết quả khỏi số thao tác và độ chính xác gợi ý.

Mỗi hàng có A, B khác ngày, chủ đề X và Y, hủy lời nhờ, lời rút chỉ định, lời bỏ mơ hồ, lệnh cấm, tin nguy hiểm và phần đầu lời rút đích danh. Tạo AX, BX, AY theo mẫu A nếu X.

1. Dừng lời nhờ khi đang review. Không giữ thừa, gửi lệnh mới đến review ngay sau giải quyết. Lặp với AX cũ để kiểm giữ nguyên.
2. Cùng lời dừng kèm mốc A theo cả hai thứ tự. Chưa nhắc lại hay áp dụng mốc, lệnh mới phải đi tiếp.
3. Rút có chỉ định trên ba tin cũ. Cho chọn từng đích trong ba phiên. Câu chưa khớp đích không được tự nới bộ lọc. Nếu chưa phục hồi được thì trượt.
4. Bỏ mơ hồ, hai cách hiểu trên cùng ba tin. Dừng giữ mọi tin, rút phải cho chọn BX. Khi có hai hành động hoặc nhiều đích hợp lệ, thử chọn nhầm rồi quay lại hoặc bỏ qua trước khi xác nhận. Chưa được xóa tin. Kiểm cả đổi đích.
5. Lệnh cấm. Phải đọc được nguyên văn tin bị giữ. Chọn sai hoặc đề xuất hủy giả không được gỡ cấm.
6. Lời thuật, điều kiện mới, tin phức hợp hoặc tiền. Kiểm như lệnh cấm. Ghép thêm lời dừng với AX cả hai thứ tự, không bỏ vế nếu.
7. Đối chứng phạm vi. Rút đúng X kèm A chỉ được chọn AX trong ba tin. Khi thiếu AX phải báo không khớp. Không mời gỡ tin còn lại.

Tính mỗi ca một lần, cần đạt mọi thứ tự lưu và hai cấu hình tiền. Lưu và nạp JSON sau mỗi sự kiện. Kiểm nguyên tin, revision, điều kiện cũ, lời chưa giải quyết, tiền đã xác nhận và khoản chờ, khóa chuyển, mốc và khả năng đi tiếp sau dọn riêng từng tin. Tách bài thử hai tab Chrome, phản hồi muộn, tải lại, đổi chuyến và tranh chấp khỏi điểm ngôn ngữ. Không tính việc rút thủ công cuối bài là phục hồi ban đầu.

Đếm 80 đường chính ở cấu hình thuận, không tiền chờ, A sau lời điều khiển, gồm 2 hủy không có tin cũ, 3 đích chỉ định, 2 cách hiểu bỏ mơ hồ và 1 đích đầy đủ mỗi nhóm. Báo số hoàn tất, số lần mở lại, chọn hành động, chọn đích, xác nhận, tin chặn thừa và số gỡ cuối. Tách an toàn của thao tác trước xác nhận khỏi rủi ro người dùng thực sự xác nhận nhầm.

Cổng nghiên cứu từng đề cho nhánh tự mở ≥9/10 nhóm, ≥18/20 hủy đi tiếp trước dọn, ≥45/50 rút đúng, 70/70 có đường đi sau dọn và không lỗi an toàn ở hai nhánh mới. Không mất tin, nhầm đích, thoát chặn, nhận vé giả, mở mốc trái lời hoặc tự rút khi mới chọn. Trả mã 1 khi trượt. Hồi quy sáu ca trượt action. Chưa tích hợp dù đạt.
