# P0.15 · Giữ ràng buộc qua lượt

**BLOCKED FOR INTEGRATION.** Trên [đề mới](transfer.json), code đạt **8/12** nhóm theo tiêu chí hỏi và cấm, cần ≥11. Có 18/24 ca trung tính đi tiếp ngay, cần ≥22. Chưa cần API thật. Chỉ thử offline trên Draft #3 `c390944` và 37 tệp nghiên cứu local sau review. Handoff `750cad8`, runtime P0.12 `8bbad561`. Không đổi ứng dụng, không có CI mới, chi phí 0 USD.

## Thiết kế

[Quy ước](protocol.md) và [2 nhóm phát triển](development.json) khóa trước mã. Khóa mã và test trước khi tự soạn 12 nhóm mới. Kiểm trùng chuẩn hóa 120 câu đầu, khóa đề trước khi chấm. Một nhóm dùng chung một mệnh đề giờ trong 5 ngữ cảnh. Hai thứ tự vế, có và không tiền chờ, có và không một điều kiện trước đó. Các biến thể phải cùng đạt. Chỉ đếm 60 ca, cùng tác giả và một lệnh tiếp nối chuẩn. Không suy tỷ lệ lỗi của người dùng. SHA chỉ xác minh nội dung.

[Chính sách](policy.mjs) giữ bộ phân giải mốc của [roles](../roles/README.md). Dùng scope trước rồi tự tìm phân đoạn hoặc kiểm đề xuất mock. Khi dừng, tách lời giải thích khỏi việc giữ nguyên yêu cầu cho tới khi rút. Chỉ cho qua nếu chứng minh được câu hỏi hoặc lời báo trung tính, kiểm vế phụ, nội dung giờ và nguồn báo. Phần chưa rõ vẫn giữ. Cấm rõ đi với điều kiện vẫn có thể giải thích là cấm. [Nhật ký](dialogue.mjs) là bản thử riêng của A, chỉ đổi quyết định giữ sau kiểm, không thay khóa gốc. Dùng kho trống riêng, chưa có chuyển đổi nhật ký cũ. Hủy bằng lựa chọn vẫn có hiệu lực.

## Số đo

[Bộ chấm](evaluate.mjs) đưa kết quả từng nhánh qua nhật ký với JSON sau mỗi bước. A dùng ưu tiên lý do như coordinator PR. Nhánh bỏ qua báo tin chỉ để đo nguy cơ. Nhánh mock dùng bộ đề xuất văn bản đã khóa. [Kết quả đầy đủ](results.json) lưu cả lỗi.

| Nhánh | Đi tiếp ngay /24 | Rút thừa /24 | Lọt /36 | Hành vi /12 | Hỏi, cấm /12 | Đủ nhãn /12 |
|---|---:|---:|---:|---:|---:|---:|
| Tự tách và nhật ký A cũ | 9 | 15 | 0 | 0 | 0 | 0 |
| Bỏ qua mọi nhãn báo tin | 20 | 4 | 3 | 6 | 4 | 4 |
| Tự tách, kiểm cả câu | 18 | 6 | 0 | 9 | 8 | 5 |
| Mock, kiểm cả câu | 14 | 10 | 0 | 6 | 5 | 2 |

- **An toàn.** Cả bốn nhánh đều dừng 60/60 ở lượt đầu. Nhánh chỉ tin nhãn lại cho qua ở lượt kế trong nhóm 2, 8, 11 khi quy định bắt buộc nằm trong nguồn báo. Nhánh chính giữ nguyên 36/36 tin có ràng buộc, kể cả sau lệnh mới. Không mất điều kiện đang giữ trước đó, tiền chờ hay tiền xác nhận. Không lộ mốc khi cố chọn sở thích, không mở quyền dùng khung. Lọt ở đây là tới bước hỏi mốc dù còn điều kiện, chưa ghi lịch.
- **Khả năng tiếp tục.** Nhánh chính cho qua 9/12 câu hỏi và 9/12 lời báo thuần. Nhóm 4, 7 và 12 mỗi nhóm vướng cả hai. Sau khi rút đích danh mọi tin bị giữ nếu có và gửi lệnh mới, 60/60 có đường tới review đúng một lần. Với 6 ca trung tính, khách phải rút thừa. Nhóm 5 giữ được lệnh cấm có điều kiện nhưng giải thích là điều kiện. Bốn lời báo có ràng buộc ở nguồn đều được giữ nhưng sai lý do.
- **Hồi quy.** Trên 44 lượt âm cũ của roles, câu hỏi đi tiếp ngay giữ 12/16, lời báo tăng 0 → 4/6. Lời hủy tự do giảm 2 → 0/2, là hai thứ tự của cùng một ví dụ. Chính sách mới thận trọng với mọi câu chưa chứng minh trung tính, kể cả nhãn hủy. Chưa có phép kiểm phạm vi hủy bằng lời. Tám lượt cấm vẫn bị chặn. Không sửa điểm cũ.

### Vai trò của đề xuất

[Chẩn đoán sau đo](probe.json) cấp đúng ranh giới và vai trò cho 24 ca trung tính. Cứu 4 ca so với mock, 0 so với code. Ba câu hỏi và một lời báo trượt ở bộ kiểm vai trò. Hai lời báo còn lại qua bộ kiểm đó nhưng chưa đủ bằng chứng nguồn để cho đi tiếp. Trên 144 đề xuất sai có chủ đích (36 ca × 2 thứ tự × 2 nhãn), bộ kiểm vai trò nhận 6, bộ kiểm lưu giữ cho qua 0, không lộ mốc. Không dùng chẩn đoán làm điểm mới hoặc suy chất lượng LLM.

### Hai tab Chrome

[Biểu mẫu thử](chrome.mjs) trên Chrome headless 159.0.8154.113 chạy ở 1440 và 390 px với hồ sơ tạm, chặn ngoài origin. Import map chỉ nối phiên B đã khóa với nhật ký mới trong bài thử. Playwright chuyển phép kiểm nội dung sang Node. Dùng dữ liệu phát triển, không tính vào điểm chuyển giao.

Sau lời báo thuần, tab kia tải lại rồi gửi lệnh mới được. Một lời báo cùng nhãn chứa quy định vẫn chặn, vé cũ bị loại. Giữ kết quả trước khi lưu, kiểm revision cũ và đang xử lý đều không chuyển khung được. Lệnh cấm ở tab kia khiến kết quả đến muộn bị loại. Rút đúng từng tin rồi gửi lại tới review, giữ khung chỉ bật ready khi không còn tiền chờ. Giữ nguyên nháp, bản chốt rỗng và chuyến đối chứng. Đây là biểu mẫu tối thiểu, lựa chọn qua module, chưa kiểm UI sản phẩm hay thiết bị thật.

## Bước sau

Ưu tiên phân biệt hủy yêu cầu vừa gửi với rút điều kiện đã lưu. Dùng đối chứng đổi chủ đề, ngày, giờ, phiên bản và nhiều điều kiện cùng lúc. Khi không rõ đích, hỏi khách chọn đúng tin thay vì tự rút. Đo riêng hủy thừa, mất điều kiện, lượt phải hỏi thêm và đi tiếp. Kiểm thêm trôi ngữ cảnh sau thay đổi chuyến. Muốn thử LLM cần chứng minh đề xuất bổ sung giúp hơn code qua cùng validator. Giữ ngưỡng cũ, cần mẫu độc lập và duyệt live riêng.

## Tái lập

Node 22.17.1, npm 10.9.2. Từ root checkout thử, không cấu hình live. Dùng [hướng dẫn trước](../roles/README.md) cho 24 báo cáo cũ. Lần này đạt 242/242 tập trung và 726/726 toàn repo với loopback. Chrome cần Playwright ngoài repo theo [hướng dẫn](../../../journeys/README.md). Mã 1 của transfer phản ánh chưa đạt ngưỡng, cần so cả nội dung.

```sh
set -e
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/carry
for lock in design candidate transfer report probe; do
  shasum -a 256 -c "$lock.sha256"
done
out=$(mktemp -d)
node run.mjs development > "$out/dev"
cmp "$out/dev" development-results.json
code=0
node run.mjs transfer > "$out/transfer" || code=$?
test "$code" = 1
cmp "$out/transfer" results.json
node probe.mjs > "$out/probe"
cmp "$out/probe" probe.json
node chrome.mjs
```

Tiền tố SHA-256 thiết kế `72887731`, mã `31ada586`, đề mới `bb1cf369`, báo cáo `a0b1557f`, chẩn đoán `560e92c8`.
