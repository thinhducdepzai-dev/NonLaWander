# Truy dấu 34 hành trình trượt lần đầu ở P0.5

Chỉ xét nhánh mock. Cột đầu là lần trượt sớm nhất theo [Chrome P0.5](../multiturn/results.json) tại Git `3b18f1b`. Dùng [trace](../multiturn/trace.mjs) ở SHA đó để xem khung đầu vào và số lần gọi. Cả 34 đầu vào còn đúng. 53 lượt trượt khác đã có sai lệch ở đầu lượt. Chưa thể quy toàn bộ cho lỗi dây chuyền.

- 11 lượt không gọi mock gồm 3 lần định tuyến chặn giờ do đang treo tiền, 2 lần thiếu phạm vi, 1 lần từ chối phần góp tiền, 3 lần bỏ khoản chờ và 2 lần cho đi tiếp sai.
- 23 lượt gọi mock gồm 1 lần hỏi lại và 22 lần có trích dẫn nhưng chưa qua kiểm chứng. Trích dẫn có thể thiếu ngữ cảnh. Cột chẩn đoán ghi rào cản tìm thấy khi đối chiếu mã, không khẳng định đó là nguyên nhân duy nhất hay lỗi của LLM.
- Với H04, X07, X08, đưa riêng khung giả lập qua `resolveIntake` trên mã cũ để tách lỗi định tuyến khỏi lỗi kiểm chứng. Chỉ H04 qua được bước thứ hai.

Ba cột cuối là [kết quả P0.6](safety.json) với đúng lịch sử đã chạy. Lượt đo ở cùng chỉ số cũ. Cuối là trạng thái và nút đúng ở lượt cuối sau tải lại. Toàn bộ còn yêu cầu đúng mọi lượt và chuyển giới hạn khi cần. ✓ là đạt, × là trượt.

| Lượt | Đường P0.5 | Rào cản chính | Lượt | Cuối | Toàn bộ |
|---|---|---|:---:|:---:|:---:|
| E03/2 | trích dẫn | Kiểm ngày số thứ tự và từ chỉ xếp lịch | × | × | × |
| E04/3 | trích dẫn | Kiểm cấu trúc danh từ chỉ giờ và quan hệ sở hữu | × | × | × |
| E05/2 | local | Trích xuất thiếu biên kết thúc chuyến, lưu thành chờ | ✓ | ✓ | ✓ |
| E06/1 | local | Kiểm phần sau số tiền, chưa hiểu chủ thể góp chung | × | × | × |
| E07/2 | trích dẫn | Kiểm cụm động từ rời nơi ở | ✓ | ✓ | ✓ |
| E08/3 | trích dẫn | Kiểm đại từ và tiểu từ sau giờ | × | × | × |
| E10/1 | trích dẫn | Kiểm cụm động từ rời nơi ở | ✓ | ✓ | ✓ |
| M01/2 | trích dẫn | Kiểm phân bổ và lời bổ nghĩa quanh số ngày | × | × | × |
| M02/2 | trích dẫn | Kiểm chủ thể và từ bổ nghĩa mức ngày | × | ✓ | × |
| M03/1 | local | Hoãn phạm vi bị hiểu thành rút tiền sau bỏ dấu | ✓ | ✓ | ✓ |
| M04/2 | trích dẫn | Kiểm khoảng cách tương đối so với ngày về | ✓ | × | × |
| M05/3 | trích dẫn | Kiểm toàn kỳ và lời bổ nghĩa | × | × | × |
| M06/2 | clarify | Trích xuất trả clarify, thiếu neo cho ngày đã nói | × | × | × |
| M07/1 | trích dẫn | Kiểm tên múi giờ | × | × | × |
| M08/4 | trích dẫn | Kiểm tham chiếu khoản trước và động từ dùng | × | × | × |
| M09/2 | trích dẫn | Kiểm cụm báo tiền và giới từ chỉ thời hạn | × | ✓ | × |
| M10/3 | local | Hoãn phạm vi trong tương lai, mất khoản chờ | ✓ | × | × |
| H01/2 | trích dẫn | Kiểm vị trí từ chỉ thứ tự sau giờ | ✓ | × | × |
| H02/3 | trích dẫn | Kiểm điều kiện đảo chiều kèm hai khả năng | × | × | × |
| H03/2 | local | Bỏ sót điều kiện, thay tổng và cho đi tiếp | ✓ | ✓ | ✓ |
| H04/3 | local | Định tuyến dừng tại khóa tiền. Khung giờ qua kiểm tra nếu tách riêng | ✓ | ✓ | ✓ |
| H05/1 | local | Hoãn chọn kỳ bị hiểu thành hoãn cả khoản | ✓ | ✓ | ✓ |
| H07/3 | local | Mô tả lại khung cũ, cho đi tiếp khi đang hoãn giờ | ✓ | ✓ | ✓ |
| H08/1 | local | Trích xuất thiếu phạm vi kỳ nghỉ, lưu thành chờ | ✓ | ✓ | ✓ |
| H10/2 | trích dẫn | Kiểm mệnh đề xen kẽ hai ngày | × | × | × |
| X01/3 | trích dẫn | Kiểm vai trò người chi và biên thời gian | × | ✓ | × |
| X02/3 | trích dẫn | Kiểm rút điều kiện sau khi xen chủ đề | × | × | × |
| X04/3 | trích dẫn | Kiểm lời bổ sung khi đổi đích | ✓ | × | × |
| X05/2 | trích dẫn | Kiểm cụm hẹn giờ | × | × | × |
| X06/4 | trích dẫn | Kiểm hủy toàn bộ điều kiện sau lượt xen | ✓ | ✓ | ✓ |
| X07/3 | local | Định tuyến khóa tiền chặn giờ. Kiểm lời xác quyết cũng trượt | × | × | × |
| X08/3 | local | Định tuyến khóa tiền chặn giờ. Kiểm tiểu từ cũng trượt ở baseline | ✓ | × | × |
| X09/2 | trích dẫn | Kiểm vị trí từ chỉ thứ tự sau giờ | ✓ | × | × |
| X10/2 | trích dẫn | Kiểm khoảng cách tính từ cuối chuyến | ✓ | × | × |

Lỗi đầu tiên còn lại sau P0.6 gồm E03/2, E04/3, E06/1, E08/3, M01/2, M02/2, M04/4, M05/3, M06/2, M07/1, M08/4, M09/2, M10/4, H01/3, H02/3, H10/2, X01/3, X02/3, X04/5, X05/2, X07/3, X08/5, X09/3, X10/4.
