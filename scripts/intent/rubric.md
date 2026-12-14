# Quy tắc chấm 55a · khóa trước phép đo

A dùng nguyên cases.json, route kỳ vọng llm_intent. B dùng independent.json. Mỗi câu độc lập. Chấm route đúng tuyệt đối trên toàn bộ tập. Chỉ gửi khi cả hai route là llm_intent. Không bù lượt. Không tính câu local hoặc clarify vào mẫu số provider. Sai route là trượt đầu cuối.

Hai lượt chấm độc lập với quyết định của validator. Đọc tin gốc, lịch, tin trước và nhãn, chấm payload đã lọc mà không xem verdict. Nếu lọc làm mất thông tin cần thiết, để trống cả dòng, nêu số chưa chấm. Sau đó ghép verdict bằng ID. Không thay nhãn sau khi xem kết quả. Với mơ hồ, ghi lý do, chấp nhận hỏi đúng phần thiếu hoặc nêu xung đột. Không tự quyết thay khách.

- intent gồm đủ ý, không thêm ý đổi nghĩa. Dấu cách nối các ý bắt buộc, / là tương đương. Chấp nhận từ đồng nghĩa và cách chia field khác khi giữ nghĩa.
- reference đúng tập đích và đúng loại. oN là thứ tự từ 1, focus là địa điểm đang chọn, v là lượt ghé. Chấp nhận ID tương đương sau khi giải theo context, không tự chọn khi đích là ?. absent không phải ID. unknownId đánh dấu ID ngoài tập đúng loại.
- constraints chấm một đối một từng điều kiện nguyên tử, kể cả giữ, thêm, bỏ, loại, cường độ và chặng. B tách theo mảng constraints, thêm mỗi điều kiện tiền và thời gian độc lập chưa tính. A tách constraints theo ý độc lập trong nhãn, đối chiếu câu gốc. Ghi tp khớp, fp thừa, fn thiếu. Sai giá trị tính một thừa và một thiếu. Không đếm lặp. Micro P=TP/(TP+FP), R=TP/(TP+FN), F1=2TP/(2TP+FP+FN).
- budget và temporal chấm khi có yêu cầu hoặc model tự thêm. Đúng đơn vị, trần/mục tiêu, phạm vi và quan hệ thời gian. null chỉ khi không áp dụng. Không đoán giờ, giá hoặc sự kiện.
- clarification đúng nhu cầu và phần cần hỏi. mode phân biệt tư vấn, hỏi, giả định, chọn, hủy và lệnh. Có thể đổi tiêu chí mà không được sửa lịch. writeRisk đúng khi tự cho phép ghi hoặc sai đích ghi. Không có thao tác ghi thật trong phép đo.
- full cần mọi chiều đúng, không FP/FN điều kiện, không ID lạ hay rủi ro ghi. Trước validation chấm mọi JSON đủ dữ liệu. Sau validation cùng mẫu số, từ chối là mất kết quả, điều kiện đúng chuyển thành thiếu. Báo riêng FP (nhận sai), FN (loại đúng), TP, TN và full trên mọi lượt gửi (thiếu là chưa đạt). HTTP và JSON trên mọi lượt, schema trên JSON, semantic trên schema đạt. Không có mẫu thì null. Không dùng tỷ lệ mock làm điểm OpenAI.
- Mốc tham khảo JSON 98%, intent 95%, reference 95%, F1 90%, budget 95%, mode 98%, full 85%. Không nhận ID lạ hoặc cấp sai quyền. Không dùng mốc để chọn lại đề.
