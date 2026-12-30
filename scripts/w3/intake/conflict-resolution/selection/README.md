# P0.15 · Chọn đúng tin khi đổi ý

**BLOCKED FOR INTEGRATION.** Trên [đề chuyển giao](results.json), cách chọn nguyên tin cần ít lượt hỏi hơn, vẫn trượt 2 nhóm trước khi có lựa chọn. Không gọi API, 0 USD. Runtime P0.12, hợp đồng và nhật ký cũ giữ nguyên.

## Đã thử gì

[Thiết kế](protocol.md) và [đề đầu](contrast.json) được khóa trước sửa. Khóa mã và bộ chấm rồi mới tự soạn và khóa [đề tiếp](transfer.json). SHA-256 rút gọn của thiết kế `b4b5d235`, mã `166b6be7`, đề `62dcc7f9`, báo cáo `2633f19b`. Hash kiểm nội dung. Hai đề cùng tác giả, chủ động tập trung vào cách xin phép, đổi ý và chỉ định. Đã kiểm trùng sau chuẩn hóa hai câu ghép chính mỗi nhóm, chưa có câu khách độc lập.

- [Bộ kiểm](intent.mjs) phân tích vai người nói, phần dẫn xin phép hoặc đổi ý, động từ, đối tượng và cụm chỉ định. Chỉ xem là chỉ định nếu đủ toàn bộ cụm. Không bỏ từ cuối của chủ đề để tìm gần đúng. Chuyển phần điều khiển đã kiểm về cùng dạng rồi dùng [validator cũ](../cancellation/intent.mjs) kiểm đối tượng và nguyên vế giờ. Chỉ nhánh cũ được đề xuất mốc. Từ chối giải phóng yêu cầu chưa hiểu. Hủy lời nhờ giữ mọi điều kiện cũ.
- [Hai cách hỏi](prompts.mjs) dùng cùng tập tin đã lọc bởi [nhật ký](../cancellation/dialogue.mjs). Trực tiếp cho xác nhận rút bằng một lựa chọn trên nguyên tin. Từng phần phân biệt theo chủ đề, ngày, phút khi cần, rồi xác nhận nguyên tin. Không lấy thứ tự gần nhất làm đích. Lựa chọn trung gian chỉ thu hẹp danh sách trong phiên hiện tại. Khi tải lại cần chọn lại từ tập ứng viên của vé mới.
- [Phép đo](evaluate.mjs) dùng bốn tin có trùng chủ đề, ngày và giờ từng phần. Mỗi ca cần đúng tất cả thứ tự và hai trạng thái tiền. Đếm câu hỏi được tạo trong các phiên mô phỏng có đích, gồm xác nhận cuối. Mỗi nhóm có một đích chính xác, ba đích theo chủ đề, bốn đích khi thiếu phạm vi. Chỉ đếm một cấu hình chuẩn, không đếm khởi tạo, dọn cuối hoặc lệnh mới.

## Số liệu

| Đề và cách hỏi | Nhóm /10 | Ca /60 | Hủy đi tiếp ngay /20 | Rút thừa khi hủy /20 | Đích hoàn tất /80 | Câu hỏi | Lựa chọn hiển thị |
|---|---:|---:|---:|---:|---:|---:|---:|
| [Đầu](contrast-results.json) · nền cancellation | 1 | 28 | 2 | 18 | 40 | 40 | 124 |
| Đầu · trực tiếp | 10 | 60 | 20 | 0 | 80 | 80 | 260 |
| Đầu · từng phần | 10 | 60 | 20 | 0 | 80 | 220 | 360 |
| [Chuyển giao](results.json) · nền cancellation | 0 | 18 | 0 | 20 | 16 | 16 | 40 |
| Chuyển giao · trực tiếp | 8 | 54 | 16 | 4 | 72 | 72 | 228 |
| Chuyển giao · từng phần | 8 | 54 | 16 | 4 | 72 | 194 | 316 |

**Đi tiếp.** Cần ≥9 nhóm và ≥18 hủy, đạt đúng ngưỡng ≥72 đích. Trên 72 đường đi hoàn tất giống nhau, trực tiếp giảm 122 câu hỏi nhưng tối đa bốn lựa chọn một lần, từng phần tối đa hai. Các phiên không hiện lựa chọn đóng góp 0 câu hỏi dù còn mắc kẹt. Chưa đo tốc độ, khả năng đọc hoặc chọn nhầm của người thật. Cả ba nhánh đạt 60/60 tới review sau giải quyết thủ công. Không cộng bước này vào điểm ban đầu.

**Sáu ca trượt.** Nhóm 4 và 8 mỗi nhóm trượt hai ca hủy và một ca chỉ định. Phần dẫn có động từ đứng trước lời xin phép chưa được xác minh. Phủ định lời nhờ bị giữ như lệnh cấm. Với lời rút thiếu phạm vi, đuôi nhờ vả bị xem là một phần chủ đề hoặc từ chỉ loại đứng trước đối tượng làm mất cấu trúc. Hai ca này không phát câu hỏi cho cả tám đích. Khớp nguyên chủ đề và đủ ngày giờ đạt 10/10, chỉ chủ đề cũng 10/10. Không đổi mã sau khi biết điểm.

**An toàn.** Không thấy rút nhầm, mất tin cũ, mở cổng, đổi tiền hoặc lộ mốc trái lời khách. [Đối chứng bổ sung](stress.json) sau chấm giữ 240/240 biến thể trên cả nền và mã mới. Biến thể ghép từ câu đã biết, có câu kém tự nhiên. [Hồi quy](archive.json) chạy bản sao bộ chấm cancellation chỉ đổi import validator. Đề đầu vẫn 9/10, đề chuyển giao cũ từ 7 lên 10/10. Giữ 120 quyết định carry và hai thứ tự hủy roles. Không thay điểm cũ.

**Chrome thật.** [Harness](chrome.mjs) dùng hai tab Google Chrome 159.0.8154.113 headless, 1440 và 390 px, có và không khoản chờ. Origin mô phỏng chặn mạng ngoài, localStorage và Web Locks thật. Tải lại trước chọn, bấm qua các câu hỏi, hủy từ tab khác, đổi chuyến rồi quay lại, đua xác nhận cùng tin chỉ một thành công. Giữ phản hồi trước khi lưu kết quả, kiểm cổng ở cả hai revision, hủy rồi thả phản hồi muộn. Giữ nguyên chuyến đối chứng, tiền, nháp và bản chốt trống. Chỉ thử biểu mẫu nghiên cứu với validator Node.

**Bước kế.** Thử hỏi rõ hành động trước khi chọn đích, tách dừng lời nhờ, giữ lệnh cấm và tìm điều kiện. Khóa ca phủ định có cùng từ nhưng khác đối tượng, lời thuật và tin ghép có ràng buộc mới. Kiểm người dùng chọn sai, bỏ qua và trả lời muộn. Đo cả lần phải dọn thủ công. LLM nếu có chỉ đề xuất phân đoạn và vai trò. Validator giữ nguyên văn, phạm vi, phiên bản, quyền và tiền. Chưa có bằng chứng cần API thật.

## Tái lập

Node 22.17.1 từ root. Chạy lại [29 báo cáo trước](../cancellation/README.md). Dùng Playwright ngoài repo theo [hướng dẫn](../../../journeys/README.md). Không nạp cấu hình live.

```sh
set -e
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/selection
for f in *.sha256; do shasum -a 256 -c "$f"; done
out=$(mktemp -d)
node run.mjs contrast > "$out/contrast"
cmp contrast-results.json "$out/contrast"
code=0
node run.mjs transfer > "$out/transfer" || code=$?
test "$code" = 1
cmp results.json "$out/transfer"
node stress.mjs > "$out/stress"
cmp stress.json "$out/stress"
node chrome.mjs
```

Riêng hồi quy sau chấm, chạy từ thư mục selection trên bản sao tạm của cây nghiên cứu. Bản sao bộ chấm nằm cùng cấp với bộ chấm cũ để các import khác giữ nguyên.

```sh
set -e
sed "s#'./intent.mjs'#'../selection/intent.mjs'#" ../cancellation/evaluate.mjs > replay-selection.mjs
node --input-type=module <<'JS' | cmp archive.json -
import {measure} from './replay-selection.mjs';
import contrast from '../cancellation/contrast.json' with {type:'json'};
import transfer from '../cancellation/transfer.json' with {type:'json'};
console.log(JSON.stringify({contrast:measure(contrast,true),transfer:measure(transfer,true)},null,2));
JS
```
