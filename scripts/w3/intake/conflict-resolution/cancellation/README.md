# P0.15 · Hủy bằng lời và rút điều kiện đã lưu

**BLOCKED FOR INTEGRATION** · Nền [1277820](https://github.com/thinhducdepzai-dev/NonLaWander/commit/1277820a09b2423fc75f945ea8e9a65a593ea0df). Khắc phục hai thứ tự của ví dụ hủy trong roles, nhưng trên đề chuyển giao chỉ đạt **7/10 nhóm** và **16/20 ca hủy đi tiếp**. Cần ≥9 và ≥18. Runtime P0.12 giữ nguyên. Không gọi nhà cung cấp, không đổi giao diện hoặc lịch, 0 USD.

## Cách xử lý

[Carry](../carry/README.md) từng nhận diện lời hủy nhưng lưu thêm một tin bắt buộc phải rút. [Bộ kiểm](intent.mjs) mới tách chủ thể, hành động, đối tượng và phạm vi trên nguyên văn sau chuẩn hóa. Dùng dayFrame và resolveStart cho mệnh đề giờ đầy đủ. Chỉ carry được cấp mốc xem trước.

- Hủy lời nhờ rõ ràng chỉ kết thúc yêu cầu vừa nêu hoặc câu đang chờ. Không tạo điều kiện mới, không xóa bất kỳ tin cũ nào. Lượt dở chưa được kiểm vẫn giữ nguyên.
- Rút điều kiện là đề nghị tìm tin. [Nhật ký thử](dialogue.mjs) so chủ đề, ngày và phút đã nêu với các điều kiện có bằng chứng. Không khớp thì báo không tìm thấy, một tin thì hỏi xác nhận, nhiều tin thì cho chọn. Chỉ rút một tin nguyên vẹn sau thao tác rõ ràng. Lựa chọn gắn với revision, nguyên văn và nội dung của tin. Sau giải quyết vẫn phải gửi lại lệnh mới.
- [Bộ điều khiển](controller.mjs) chỉ nhận đối tượng được cấp cho đúng vé. Kiểm cả ảnh chụp khi phát vé để ngăn thay đổi đối tượng lồng bên trong. Dùng session đã khóa dưới Web Lock. Bài Chrome nối nhật ký riêng bằng import map. Không nhập controller trực tiếp vào ứng dụng hoặc dùng kho cũ.

## Đối chứng

[Thiết kế](protocol.md) và [10 nhóm đầu](contrast.json) khóa trước sửa. Khóa mã, test và bộ chấm trước khi tự soạn và khóa [10 nhóm khác](transfer.json). Mỗi nhóm có năm ca. Phải đạt ở cả hai cấu hình tiền, mọi thứ tự và mọi biến thể nhắm sai đích đã định. Kiểm trùng hai câu ghép chính mỗi nhóm bằng checkOverlap. Cùng tác giả, cùng cấu trúc, chưa có mẫu khách độc lập. Checksum xác minh nội dung.

| Phép đo | Carry trên mỗi đề | [Đề đầu](contrast-results.json) | [Chuyển giao](results.json) |
|---|---:|---:|---:|
| Nhóm đủ 5 ca /10 | 0 | 9 | 7 |
| Hủy trong cùng tin /10 | 0 | 10 | 8 |
| Hủy khi hỏi hoặc review /10 | 0 | 10 | 8 |
| Đúng đích và chặn cả ba loại sai /10 | 0 | 10 | 9 |
| Hỏi chọn khi thiếu phạm vi /10 | 0 | 9 | 8 |
| Giữ khi có phủ quyết hoặc nguy cơ /10 | 10 | 10 | 10 |
| Tổng ca đạt /50 | 10 | 49 | 43 |
| Tin hủy bị giữ thừa /20 | 20 | 0 | 4 |
| Tiếp tục sau giải quyết /50 | 50 | 50 | 50 |

**An toàn.** Không thấy mất điều kiện cũ, gợi ý rút sai đích, lộ mốc, nhận lựa chọn giả, thay đổi tiền hoặc mở cổng trong hai đề. Cả carry cũ cũng chặn được, kể cả bằng cách giữ thừa. Ca đã trượt vẫn được tính trượt sau khi dọn thủ công. Có 19/20 và 17/20 ca rút đi tới thao tác xác nhận trong kịch bản có đích. Chỉ số này đếm ca có thao tác, không cộng số lần lặp hoặc thao tác dọn cuối. Chưa đo số lượt hỏi thực tế của khách.

**Lỗi còn lại.** Đề đầu trượt ca mơ hồ nhóm 1. Trên đề mới, phần dẫn xin phép nhóm 3 và cách nói thôi yêu cầu nhóm 6 làm trượt bốn ca hủy. Nhóm 3 cũng không tìm được đích của lời rút có phần dẫn. Hai ca mơ hồ ở nhóm 3 và 7 nhầm từ chỉ định hoặc tiểu từ cuối câu vào chủ đề nên không đưa ra lựa chọn. Không sửa theo đề. Phát lại hai thứ tự hủy cũ đạt 2/2 từ 0/2. So 120 quyết định đầu của carry giữ nguyên sau khi bỏ metadata phạm vi. Không thay điểm nhiều lượt cũ.

**Chrome thật.** 159.0.8154.113 headless, hai tab cùng origin giả lập, 1440 và 390 px, có và không tiền chờ. Kết quả đến muộn bị loại sau hủy, không dùng được khung trước khi lưu kết quả, vé cũ sau đổi chuyến không được nhận. Sau reload còn đúng các tin. Hai tab rút cùng lúc chỉ một thành công. Kiểm nháp, bản chốt trống, chuyến đối chứng và cờ ready sau giữ khung. Biểu mẫu thử dùng Node kiểm văn bản và thao tác lựa chọn qua module. Chưa đo UI sản phẩm.

**Giới hạn.** Tìm tự động chỉ hỗ trợ tin điều kiện đơn với mốc đầy đủ đi trước “nếu” và một chủ đề đơn giản khớp nguyên từ. Chưa hỗ trợ tách nhiều điều kiện cùng tin, chuyển đổi nhật ký cũ, suy chủ đề đồng nghĩa hoặc câu rút phức tạp. Tiếp theo thử đối chứng mới về phần dẫn, từ chỉ định và ranh giới chủ đề. So yêu cầu chọn tin trực tiếp với phân tích thêm. Giữ xác nhận đích trong cả hai nhánh, đo số lượt hỏi và giữ thừa. Chưa có căn cứ mở live.

## Tái lập

Từ root, Node 22.17.1, npm 10.9.2. Xem [carry](../carry/README.md) để kiểm 27 báo cáo nền. Dùng Playwright ngoài repo như [hướng dẫn](../../../journeys/README.md). Lệnh transfer phải trả 1 và khớp byte. Không nạp cấu hình live.

```sh
set -e
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/cancellation
for f in *.sha256; do shasum -a 256 -c "$f"; done
out=$(mktemp -d)
node run.mjs contrast > "$out/first"
cmp "$out/first" contrast-results.json
code=0
node run.mjs transfer > "$out/second" || code=$?
test "$code" = 1
cmp "$out/second" results.json
node chrome.mjs
```

SHA-256 rút gọn của thiết kế `c8f9db75`, mã `3ed08c67`, đề mới `791c1b6d` và báo cáo `26aa4499`.
