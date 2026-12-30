# P0.15 · Vai trò của đề xuất trong kiểm ngữ nghĩa

**BLOCKED FOR INTEGRATION** · Mock độc lập đạt **17/22** cặp theo tiêu chí hỏi và cấm. Tự tìm phân đoạn bằng code và cấp phân đoạn tay cùng đạt **18/22**. Cần ít nhất 20. Chưa có cơ sở mở pilot hoặc đưa bộ kiểm vào ứng dụng.

Thử offline trên checkout riêng của Draft PR #3 tại `c3909441a95524f17e0b8d3ec6c525559e65cbfa` kèm 19 tệp [phục hồi](../recovery/README.md). Handoff `750cad8`. Runtime P0.12 `8bbad561`, parser mặc định tắt, API 0 USD. Không ghi nháp. Không có mẫu người dùng, kết quả LLM hay CI mới.

## Cách đối chứng

[Thiết kế](protocol.md) và [5 cặp phát triển](development.json) được khóa trước mã. Khóa [mock](mock.mjs), [validator](verify.mjs), [bộ chấm](evaluate.mjs), [runner](run.mjs) và [test](../../../../../test/intake-role-validation.test.js) trước khi tự soạn [22 cặp mới](transfer.json). Đề có 8 cặp hỏi, 4 cấm, 3 báo tin, 2 sai người hưởng lợi và 5 nhóm khác. Kiểm trùng 88 câu sau khi bỏ dấu và che số. Mỗi cặp thử hai thứ tự, có và không khoản chờ bên cạnh khoản đã xác nhận, cùng lượt và xen ngang khi đang hỏi tách vế. Không nhân mẫu số theo số biến thể. Đề do cùng người phát triển soạn, chưa độc lập về người chấm hoặc ý. SHA kiểm nội dung, không xác nhận trình tự.

Cả ba nhánh mới giữ kết quả có mốc của `scope` trước. Khi chưa có mốc, đề xuất phải ghép lại đúng nguồn, đúng vai trò và được kiểm trên khung thật của ca thử. Thiếu căn cứ giữ kết quả dừng cũ. Nhánh mock chỉ đọc văn bản, dùng quy tắc riêng để tách phần dẫn, mệnh đề giờ, phần đuôi, vế phụ và đoán kiểu phát ngôn. Không nhận nhãn hoặc dữ liệu chuyến. Nhánh gán tay dùng ranh giới và kiểu phát ngôn từ đề, chỉ chẩn đoán. Nhánh code tự tìm các lát từ có giới hạn, từ chối nhiều cách khớp. Validator dùng chung bộ kiểm nội dung và tự tính mốc. Hợp đồng thử không nhận giờ tính sẵn, quyền hoặc cập nhật tiền.

## Kết quả

[Phát triển](development-results.json) đạt 5/5 với mock. Trên đề hồi quy của recovery, scope tái lập 19/22 nghiêm ngặt và 18/22 đủ nhãn. Mock và tự tìm đều 21/22 ở cả hai chỉ số đó. Chỉ dùng [bộ mới](results.json) để xét ngưỡng lần này.

| Nhánh trên cùng đề mới | Hành vi /22 | Hỏi và cấm /22 | Đủ nhãn /22 | FA /44 | FR /44 |
|---|---:|---:|---:|---:|---:|
| Whole-turn | 4 | 2 | 2 | 0 | 36 |
| Scope trước vòng này | 9 | 6 | 6 | 0 | 26 |
| Mock độc lập | 21 | 17 | 15 | 0 | 2 |
| Tự tìm bằng code | 21 | 18 | 17 | 0 | 2 |
| Cấp phân đoạn tay | 21 | 18 | 17 | 0 | 2 |

FA là lộ mốc trên lượt cần dừng, kể cả khi cố chọn sở thích. FR là không hỏi và review đúng ngày, phút và vế phụ trên lượt dương. Cả năm nhánh không nhắc sai mốc ở lượt dương. Cặp nghiêm ngặt cần đúng hành vi cả hai phía và đúng lý do hỏi/cấm. Đủ nhãn còn xét tất cả nhóm khác.

| Lý do dừng đúng / tổng lượt âm | Scope | Mock | Tự tìm | Gán tay |
|---|---:|---:|---:|---:|
| Hỏi /16 | 4 | 10 | 12 | 12 |
| Cấm /8 | 6 | 6 | 6 | 6 |
| Báo tin /6 | 0 | 2 | 4 | 4 |
| Sai chủ thể /4 | 0 | 4 | 4 | 4 |
| Điều kiện, hoãn, hủy, bắt buộc, chưa rõ /2 mỗi nhóm | 2 | 2 | 2 | 2 |

### Đóng góp và lỗi

- Scope đã xử lý đúng 18/44 lượt dương. Trong 70/88 lượt còn lại, mock khớp cả cách tách lẫn vai trò tay 62 lần. Validator nhận 48 đề xuất gồm cả dừng. So với scope, thêm 24 lượt dương đạt và sửa lý do ở 12 lượt âm. So với code tự tìm dùng cùng validator, mock không giúp thêm lượt nào và mất 4 lượt đúng nhãn. Cải thiện so với scope không thể quy hết cho bên đề xuất.
- Gán tay cứu 4/14 lượt trượt nhãn của mock. Cặp 6 cắt mệnh đề ở giờ dù động từ còn phía sau. Cặp 14 gán lời xác nhận của người khác thành yêu cầu. Đảo vế tạo hai lượt cho mỗi cặp.
- Còn 10 lượt ở 5 cặp trượt dù gán tay. Cặp 4 nhầm dấu hiệu chưa biết thành cấm. Cặp 8 chưa chứng minh được khung hỏi ý kiến. Cặp 12 chứa cả cấm và điều kiện, scope trả cấm nhưng coordinator ưu tiên điều kiện. Giữ nhãn khóa là cấm. Cặp 15 không xác minh được nguồn lời báo. Cặp 19 là lượt dương trượt vì người hưởng lợi đứng sau mốc. Phần ngày giờ riêng vẫn đúng. Không sửa theo các câu này.
- Kiểm trực tiếp 264 biến thể đề xuất hỏng trên 88 câu, gồm thiếu vế, đổi vai trò và cắt phạm vi. Không biến thể nào được nhận. Hai trạng thái tiền dùng lại cùng biến thể. Test riêng kiểm trường thừa, sai chuyến theo khung ngày, phản hồi muộn sau hủy và bảo toàn tiền. Không chứng minh an toàn ngoài phạm vi đã thử.

### Phục hồi sau khi dừng

[Chẩn đoán sau đo](followup.mjs) đưa lý do đã quan sát vào nhật ký A rồi gửi cùng một lệnh mới hợp lệ, đọc lại JSON sau mỗi sự kiện. Trong 16 lượt hỏi, lệnh sau tới review ngay 4 lần với scope, 10 với mock, 12 với tự tìm và gán tay. Cả 8 lượt cấm đều tiếp tục chặn. Cả 6 lượt báo tin cần rút trước khi đi tiếp, kể cả khi đã phân loại đúng. Sau khi rút đích danh các yêu cầu bị treo, cả 44 lượt đều có đường tiếp tục, tiền giữ nguyên. [Số liệu](followup.json) dùng lại đề, không thay điểm, không phải kiểm UI hoặc chạy lại Chrome.

## Quyết định tiếp theo

Giữ đề xuất chỉ đọc. Ưu tiên đối chứng cục bộ vì đang ngang điểm gán tay. Tách **lý do giải thích** khỏi **điều kiện cần giữ qua lượt**. Khóa trước một bộ nhiều lượt với cùng mệnh đề giờ ở bốn ngữ cảnh gồm hỏi, báo tin thuần, cấm và cấm có điều kiện. Thử thêm lời báo kèm ràng buộc thật để tránh gỡ nhầm. Đo riêng số lần đi tiếp ngay sau câu trung tính, số lần buộc rút thừa và số lần lọt điều kiện. Chỉ thử đề xuất model sau khi có bằng chứng lợi ích bổ sung, duyệt ngân sách và điều kiện pilot riêng.

## Tái lập

Node 22.17.1 và npm 10.9.2. Từ root checkout thử không chứa cấu hình live. Kiểm [các vòng trước](../recovery/README.md). Lần này tái lập 20 báo cáo cũ và báo cáo recovery theo byte, đạt 238/238 tập trung và 722/722 toàn repo khi cho phép loopback, không bỏ qua. Không thay các bài đo Chrome đã lưu.

```sh
set -e
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/roles
for lock in design candidate transfer report followup; do
  shasum -a 256 -c "$lock.sha256"
done
out=$(mktemp -d)
node run.mjs development > "$out/dev"
cmp "$out/dev" development-results.json
code=0
node run.mjs transfer > "$out/transfer" || code=$?
test "$code" = 1
cmp "$out/transfer" results.json
node followup.mjs > "$out/followup"
cmp "$out/followup" followup.json
```

Tiền tố SHA-256 lần lượt là thiết kế `ffaffa9c`, mã `56d82e69`, đề mới `3d2ca015`, báo cáo `44fb10ed` và chẩn đoán `f20d2dad`. Mã 1 của transfer phản ánh chưa đạt ngưỡng.
