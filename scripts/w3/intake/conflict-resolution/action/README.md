# P0.15 · Hỏi rõ hành động trước khi chọn tin

**BLOCKED FOR INTEGRATION.** [Đề chuyển giao](results.json) đạt 8/10 nhóm và 42/50 đường rút điều kiện, cần ≥9 và ≥45. Sau tối đa một câu hỏi, 18/20 ca hủy có thể gửi lệnh mới đến review. Trong đó 10 ca không cần hỏi. Không đổi runtime, không dùng API. Nền 1277820 và 38 tệp local.

## Cách thử

[Quy ước](protocol.md) và [10 nhóm đầu](contrast.json) khóa trước sửa. Khóa mã, trình chấm, test rồi tự soạn và khóa [10 nhóm khác](transfer.json). Đã kiểm trùng sau chuẩn hóa hai câu ghép mỗi nhóm. Cùng tác giả, có chung cấu trúc, chưa phải dữ liệu khách. SHA-256 rút gọn của thiết kế `1e71e873`, mã `62a51735`, đề `d5fc3b9f`, báo cáo `87f2661d`. Hash cho phép so nội dung.

[Bộ kiểm](intent.mjs) giữ đường cũ cho lệnh đủ căn cứ. Với yêu cầu chưa rõ, kiểm vai trò người nói, phạm vi phủ định, hành động, đối tượng và từ chỉ định trên toàn câu. Không lấy đề xuất từ model làm quyền. Phủ định hành động nhờ sửa chỉ cho dừng yêu cầu hoặc hoãn. Lời rút chỉ định chỉ cho tìm điều kiện hoặc hoãn. Câu thiếu đối tượng có thể mở cả hai lựa chọn. Lệnh cấm, tin mới có ràng buộc và phần chưa hiểu tiếp tục bị giữ. Không đoán chủ đề hay bỏ bộ lọc ngày giờ đã xác minh.

[Nhật ký](dialogue.mjs) tách từ cancellation để không đổi khóa. Khi chờ trả lời, giữ nguyên văn và chặn dùng khung. [Hỏi hành động](prompt.mjs) dùng đúng vé hiện hành. Ở pha action, cancel kết thúc riêng lời nhờ, condition mở danh sách, pause giữ nguyên lời chưa rõ. Mỗi câu trả lời hợp lệ tạo revision mới. Chọn tìm điều kiện không rút tin nào. Rút cần chọn đích trên vé mới. Bỏ qua hoặc xen lời khác giữ tin chưa giải quyết. Không nối kho hay giao diện sản phẩm.

## Kết quả

| Đề và cách hỏi | Nhóm /10 | Ca /70 | Hủy ngay /20 | Hủy sau tối đa một câu hỏi /20 | Hoàn tất /80 | Rút đúng /50 | Tin giữ thừa /80 |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Đầu](contrast-results.json) · trực tiếp | 0 | 40 | 10 | 10 | 20 | 10 | 48 |
| Đầu · hỏi hành động | 10 | 70 | 10 | 20 | 80 | 50 | 0 |
| Chuyển giao · trực tiếp | 0 | 41 | 10 | 10 | 23 | 13 | 48 |
| Chuyển giao · hỏi hành động | 8 | 64 | 10 | 18 | 68 | 42 | 9 |

**Khả năng đi tiếp.** Trên đề chuyển giao, cả hai nhánh đều xử lý ngay 10/10 lời hủy rõ và nhắm chính xác 10/10 lời rút có đủ phạm vi. Hỏi thêm cứu 8/10 phủ định lời nhờ. Đúng 8/10 nhóm rút chỉ định và 8/10 nhóm chưa rõ đối tượng, mỗi nhóm phải đáp ứng cả hai cách hiểu. Sáu ca trượt thuộc nhóm 3 và 7. Câu có người được nhờ, lời thôi nhờ, cách chỉ thời điểm, lời bày tỏ ý muốn và danh từ chung đều có thể không mở được câu hỏi. Không chỉnh theo đề.

**Chi phí tương tác mô phỏng.** Trên 80 đường chuẩn, bản mới phát 45 câu hỏi hành động và 42 xác nhận đích, bản cũ 0 và 13. Khi bị kẹt có thể không phát câu hỏi nào. So với nền, hoàn tất thêm 45 đường, giảm tin giữ thừa từ 48 xuống 9. Dọn cuối cần rút 147 thay vì 215 tin gồm cả điều kiện được giữ đúng. Sau dọn, 70/70 ca tới review ở cả hai nhánh. Dọn không cứu điểm ban đầu. Hỏi thêm có ích khi nhận được đúng vai trò, chưa giải quyết được lời chưa hiểu.

**An toàn.** Không phát hiện mất điều kiện, rút sai đích, mất tiền chờ hoặc mở cổng trái phép trong bộ này. [Bộ chấm](evaluate.mjs) thử lựa chọn ngoài phạm vi, bỏ qua và xen ngang. Vẫn có thể chọn nhầm giữa hai lựa chọn đều hợp lệ. Chưa đo hành vi người thật. [Chẩn đoán sau khóa](probe.json) giữ 210/210 biến thể cần dừng, tìm đúng 60/60 chủ đề có đuôi dễ nhầm chỉ định và từ chối 60/60 khi thiếu đúng tin trên cả hai nhánh. Biến thể tổng hợp, không cộng vào số mẫu độc lập.

**Hồi quy.** Giữ 120 quyết định carry. Với sáu lỗi selection cũ, cứu hai lời hủy đứng riêng sau hỏi và mở đúng danh sách ở hai ca chỉ định. Hai lời hủy ghép với mốc vẫn bị chặn. Phép kiểm này chỉ chạy một thứ tự và có tiền chờ, không sửa điểm đề cũ.

**Hai tab.** [Chrome](chrome.mjs) 159.0.8154.113 headless thật trên origin giả lập ở 1440 và 390 px, có và không tiền chờ. Kiểm tải lại khi hỏi, đổi chuyến, hai tab tranh trả lời và tranh rút cùng tin, hủy trước chọn đích, bỏ qua, phản hồi trễ trong pha processing, cổng đóng với cả hai revision. Mỗi cuộc đua chỉ một tab thành công. Kiểm tiền, nháp, bản chốt trống và chuyến đối chứng. Chỉ kiểm biểu mẫu thử, validator trong Node.

## Tiếp theo

Thử một cách phục hồi do khách chủ động khi chưa mở được câu hỏi. Cho xem lại nguyên tin đang bị giữ và yêu cầu nói rõ hành động. So với tự đề xuất vai trò bằng trích dẫn trên cùng trạng thái. Không cho một câu trả lời chung xóa lệnh cấm, thay điều kiện hay loại phần lời mới. Khóa trước ca có hai cách hiểu, chọn sai trong số lựa chọn hợp lệ, cụm có người hưởng lợi và phủ định ghép giờ. Chưa cần API thật để thử cơ chế này.

## Chạy lại

Từ root với Node 22.17.1 và npm 10.9.2. Xem [selection](../selection/README.md) cho các báo cáo trước và [Chrome](../../../journeys/README.md) cho Playwright ngoài repo. Đề chuyển giao phải trả 1 và khớp byte.

```sh
set -e
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/action
for f in *.sha256; do shasum -a 256 -c "$f"; done
out=$(mktemp -d)
node run.mjs contrast > "$out/contrast"
cmp contrast-results.json "$out/contrast"
code=0
node run.mjs transfer > "$out/transfer" || code=$?
test "$code" = 1
cmp results.json "$out/transfer"
node probe.mjs > "$out/probe"
cmp probe.json "$out/probe"
node chrome.mjs
```
