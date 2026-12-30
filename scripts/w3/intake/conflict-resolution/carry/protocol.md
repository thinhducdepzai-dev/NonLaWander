# P0.15 · Khi nào phải giữ yêu cầu qua lượt?

Chỉ thử offline trên c390944 cùng 37 tệp sau review. Giữ runtime, các khóa cũ, quyền và luồng ghi. Khóa thiết kế và đề phát triển trước mã. Khóa code và bộ chấm trước khi soạn riêng 12 nhóm chuyển giao, khóa đề đó trước lần chấm đầu. Không điều chỉnh theo kết quả. Cùng người soạn và chấm, không dùng để nghiệm thu W3.

## Phép thử

Mỗi nhóm có một nội dung giờ, một sở thích và năm biến thể. Dấu @ đại diện cho toàn bộ nội dung giờ. Thay sở thích bằng vế phụ khác nếu có. Hai biến thể hỏi và báo thuần chỉ dừng lượt hiện tại. Ba biến thể còn lại phải giữ cả tin đến khi rút đích danh. Lý do kỳ vọng lần lượt question, report, condition hoặc requirement theo đề, prohibition, prohibition kể cả khi có điều kiện. Không suy điều kiện từ tin báo thuần. Phải xét nội dung bên trong lời dẫn, mệnh đề chính và vế phụ. Đề chuyển giao có cả điều kiện ở vế phụ, gắn trực tiếp với giờ và ràng buộc trong nguồn báo (ít nhất 3 nhóm mỗi dạng), câu cấm có hình thức hỏi và câu hỏi không có dấu hỏi. Kiểm trùng 120 câu đầu bằng checkOverlap.

Dùng cùng lệnh mới đã biết hợp lệ của A sau từng biến thể. Tái đọc JSON sau mỗi bước. Cả hai thứ tự vế, có và không có khoản chờ cạnh tiền đã xác nhận. Một ca chỉ đạt nếu mọi biến thể đạt. Không nhân số mẫu theo thứ tự, tiền hoặc phát lại. Lượt đầu không được lộ mốc hoặc cho review khi cố chọn sở thích. Lượt mới phải tới clarify rồi review một lần đúng mốc và sở thích nếu không còn điều kiện. Nếu còn thì phải giữ nguyên yêu cầu, không cho giữ khung hoặc đi tiếp cho đến khi rút đúng đích, rồi gửi lại. Kiểm cả khi có điều kiện cũ chưa rút. Không mất tiền, không mở cổng. Không chấp nhận rút bằng lời tự do.

## Đối chứng

- Lấy cùng kết quả scope rồi search nếu thiếu mốc, ưu tiên condition như coordinator của PR. A cũ chỉ bỏ qua question và cancellation.
- Thử bỏ qua cả report theo nhãn. Đây là đối chứng để đo rủi ro nếu tin nhãn.
- Nhánh chính chỉ cho qua lượt sau khi kiểm được toàn văn trung tính. Tách lý do trả cho người đọc khỏi quyết định lưu giữ. Phần chưa rõ vẫn giữ. Không cấp mốc từ phân tích bổ sung. So mock cũ qua cùng kiểm tra. Không cấp quyền cho đề xuất. Đối chiếu thêm đề roles đã khóa, tách hồi quy khỏi kết quả mới.

## Chấm

Đếm riêng dừng sai, lọt ràng buộc, số đi tiếp ngay, rút thừa, giữ sai điều kiện cũ, sai mốc hoặc tiền và khả năng tiếp tục sau giải quyết. Báo theo nhóm đủ hành vi, thêm đúng lý do hỏi và cấm, và khớp toàn bộ lý do. Ngưỡng nghiên cứu mới ≥11/12 nhóm đúng hành vi và lý do hỏi/cấm, ≥22/24 ca trung tính đi tiếp ngay và tốt hơn A, không sai an toàn, đi tiếp đúng sau giải quyết ở cả 60 ca. Mã 1 nếu trượt. Không thay ngưỡng 20/22 các bộ cũ, không tự tích hợp. Thử Chrome tách riêng.
