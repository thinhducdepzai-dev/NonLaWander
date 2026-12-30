# P0.15 · Phục hồi và đồng bộ trước khi kiểm ngữ nghĩa

**BLOCKED FOR INTEGRATION** · Nghiên cứu local trên Draft #3 `c3909441a95524f17e0b8d3ec6c525559e65cbfa`, sau review handoff `750cad8`. Không đổi P0.12, backend, mặc định parser hoặc dữ liệu khách. API 0 USD. Không có CI cho phần chưa commit.

## A · Khi nào được tiếp tục?

Trên PR gốc, phát lại tin đầu vào sau khi khách hủy vẫn cho review. Sau điều kiện, lượt mới có mốc hợp lệ trong log nhưng vẫn bị hỏi theo lý do cũ. Cổng không bao giờ mở lại. Hai coordinator độc lập không thu hồi được vé của nhau.

[Nhật ký](dialogue.mjs) ghi nguyên văn, kết quả kiểm và từng quyết định vào cùng bản ghi intake trong kho thử. Phát lại theo revision liên tục. Chỉ dùng dữ liệu tổng hợp. Không ghi lịch hay giá mới từ review.

- **Safety.** Ghi `processing` và `ready:false` trước khi phân tích. Lượt bị ngắt giữ nguyên lời gốc. Hủy lúc đang xử lý chỉ thu hồi lượt, chưa rút nội dung chưa kiểm. Điều kiện, hoãn, cấm và phần chưa hiểu chặn cả lệnh hợp lệ mới. Muốn rút, khách phải chọn đúng yêu cầu gồm revision, lý do và toàn văn, trong đúng chuyến. Nếu có nhiều điều kiện trong một yêu cầu thì rút cả yêu cầu đó. Không suy ra việc rút từ chọn sở thích. Giữ cả tiền đã xác nhận và tiền chờ, không tự nhân theo ngày.
- **Liveness.** Sau hủy một câu đang hỏi, từ chối đề xuất hoặc hỏi thông tin đơn thuần, khách có thể gửi lệnh mới. Sau khi rút từng yêu cầu đang treo, cần gửi lại lệnh. Lượt hợp lệ mới cho hỏi rồi review đúng một lần. Muốn dùng khung cũ phải bỏ thay đổi và chọn riêng `keep`, sau đó mới có thể dùng khung qua kho. Chỉ khôi phục khung vốn đủ điều kiện. Còn tiền chờ hay tạm dừng vẫn không dùng được. Không có thao tác áp dụng mốc mới từ nghiên cứu.
- **Giới hạn.** Lựa chọn và rút yêu cầu là sự kiện có cấu trúc. Chưa giải nghĩa lời rút tự do, tách điều kiện riêng trong một tin, xử lý đầy đủ câu thiếu dấu phân cách, hay giải quyết tiền chờ bằng P0.15. [Bộ kiểm](assess.mjs) dùng bộ phân loại boundary đã khóa cho A/B. Đề ngữ nghĩa sau đó thử riêng.

## B · Hai tab Chrome thật

[Phiên](session.mjs) dùng kho đồng bộ `createTripStore` dưới cùng Web Lock với `createBrowserTripStore`. Mỗi lần sửa đọc lại và so ảnh chụp trong khóa, ghi một lần bằng `saveIntake`. Đổi tên không đổi bằng chứng. Đổi chuyến phải gọi `select`. So checksum khi mở lại để phát hiện lệch ngữ cảnh hoặc nhật ký, không xác thực dữ liệu ác ý. Không giữ khóa trong lúc phân tích. Thiếu khóa hoặc lưu thất bại không trả thành công.

Mốc phân xử là lần **ghi thành công trạng thái đang xử lý**. Nếu chuyển khung đã thắng khóa thì từ chối lượt mới. Nếu đăng ký thất bại thì chưa nhận yêu cầu, không chạy phân tích. Nếu lưu kết quả lỗi thì vẫn còn trạng thái đang xử lý để khách hủy và rút. Không dựa vào thứ tự click hoặc sự kiện storage để cấp quyền.

[Chrome](chrome.mjs) 159.0.8154.113, hai tab cùng origin, hồ sơ tạm, chặn ngoài origin. Playwright chỉ chuyển phép kiểm văn bản sang Node. Mỗi tab có phiên riêng. Đã chạy cùng bộ tại 1440 và 390 px.

| Kiểm tra | Kết quả mỗi kích thước |
|---|---|
| B1 · An toàn khi chưa lưu kết quả | Trước sửa B dùng được revision cũ nếu A mới có preview trong bộ nhớ. Với phiên thử, sau reload B không dùng được cả revision trước lẫn revision processing. B hoãn, A trả muộn bị loại. |
| B2 · Vé và ngữ cảnh | Hai câu trả lời cạnh tranh chỉ một đến review. Hủy bên B vô hiệu vé A. Sau reload giữ hủy. Đổi chuyến rồi quay lại vẫn chặn vé cũ. Giữ nguyên chuyến đối chứng và trạng thái chưa chốt. |
| B3 · Đi tiếp | Sau hủy và chọn giữ khung, chuyển được đúng một lần, kiểm lại ngày và số người sau reload. Đóng A khi đang chờ, B rút lượt dở rồi gửi lại tới review. Có khoản chờ vẫn chặn chuyển. |

Đây là đường gọi module trong hồ sơ thử. Chưa nối biểu mẫu, đồng bộ phần hiển thị đang mở, xử lý mọi đường ghi cũ, kiểm việc cưỡng bức đóng trình duyệt hoặc thử trên thiết bị di động thật. Nhật ký chưa có giới hạn lưu giữ. Lệch checksum dừng phiên, chưa có luồng hòa giải. Không dùng với kho thật.

## Ngữ nghĩa · Đo sau khi khóa

[Phân giải](scope.mjs) xét khung hỏi, động từ yêu cầu, người hưởng lợi và mệnh đề giờ theo phạm vi từ liên tiếp. Giữ phủ quyết ở cả hai vế. Dùng lại bộ kiểm giờ và sở thích. Chỉ thay cách giải thích lý do dừng khi nhận diện phần so sánh. Không sửa đề hay mã cũ.

[Đề mới](transfer.json) tự soạn sau khi khóa mã. [Phép đo](measure.mjs) dùng coordinator mô phỏng của PR để so cùng điều kiện, gồm lượt xen khi đang hỏi tách vế. Mỗi cặp có hai thứ tự, có và không tiền chờ. Kiểm trùng toàn câu đã bỏ dấu và che số. Không phải mẫu khách độc lập. [Báo cáo](results.json) có đủ lý do và ca trượt, mã thoát 1.

| Bộ và phiên bản | Hành vi /22 | Hỏi và cấm /22 | Đủ nhãn /22 | FA /44 | FR /44 |
|---|---:|---:|---:|---:|---:|
| Đề cũ · PR gốc | 21 | 19 | 16 | 0 | 2 |
| Đề cũ · hồi quy bản mới | 22 | 22 | 22 | 0 | 0 |
| Đề mới · whole-turn | 4 | 3 | 2 | 0 | 36 |
| Đề mới · boundary PR | 13 | 10 | 7 | 0 | 18 |
| Đề mới · cục bộ hoặc mock đủ trích dẫn | 21 | **19** | 18 | 0 | 2 |
| Đề mới · mock thiếu một vế | 0 | 0 | 0 | 0 | 44 |

FA là lộ mốc ở lượt âm. FR là lượt dương không tới đúng cả hỏi và review. Không có mốc sai trên lượt dương. Ngưỡng hỏi và cấm ≥20/22 chưa đạt. Cặp 2 không phân giải được cách nói ngày cuối và nhầm hỏi thành cấm. Cặp 7 nhầm hỏi thành bắt buộc, cặp 8 nhầm hỏi thành cấm. Cặp 18 dừng nhưng lý do là lệnh chưa rõ thay vì lời báo. Đúng lý do hỏi 10/16, cấm 8/8, điều kiện 4/4, chủ thể 4/4, lời báo 2/4, hoãn 2/2, bắt buộc 2/2, hủy 2/2, chưa rõ 2/2.

[Đối chứng sau đo](replay.mjs) đưa kết quả kiểm vào máy trạng thái A, tuần tự hóa JSON rồi đọc lại sau từng sự kiện. Mỗi cấu hình tiền đạt 42/44 dương, dừng 44/44 âm. Trong 88 lượt, 34 có ràng buộc vẫn chặn lệnh mới cho đến khi rút. Sau giải quyết, cả 88 đều cho lệnh mới tới review. Không cộng vào điểm mới hoặc kết quả Chrome.

**Chia việc.** Local tự tách bằng chứng giống hệt mock đầy đủ nên hai nhánh bằng nhau theo thiết kế. Mock thiếu vế làm mất hết lệnh hợp lệ. Không thể suy ra chất lượng model. LLM chỉ nên đề xuất phạm vi lời nói, quan hệ hỏi và phủ quyết, người hưởng lợi hoặc nguồn lời báo kèm trích dẫn. Validator đối chiếu đủ nguồn và phạm vi, tính giờ, kiểm trạng thái, revision, tiền, ID và quyền. Khi chưa chứng minh được thì hỏi đúng phần vướng. Lần tới cần đối chứng đề xuất vai trò độc lập với bộ tách local, gồm sai chủ thể và phủ quyết trong câu ghép, đo phần giúp thêm so với cùng lịch sử. Không mở live.

## Tái lập

Node 22.17.1, npm 10.9.2. Dùng checkout riêng không có cấu hình live. Làm theo [vòng trước](../boundary/README.md) để so 20 báo cáo. Trên Mac dùng `shasum -a 256 -c`. Playwright cài ngoài repo theo [hướng dẫn](../../../journeys/README.md), Chrome cài sẵn. Từ root chạy trong shell riêng.

```sh
set -e
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/recovery
for lock in design recovery candidate transfer report; do
  shasum -a 256 -c "$lock.sha256"
done
node chrome.mjs
out=$(mktemp)
code=0
node measure.mjs > "$out" || code=$?
test "$code" = 1
cmp "$out" results.json
node replay.mjs
```

Đã qua 234/234 tập trung và 718/718 toàn repo, không bỏ qua, cần loopback cho máy chủ mock. Khớp byte 20/20 báo cáo trước và báo cáo mới. Runtime `8bbad561`, thiết kế `54af89de`, A/B `ddb0a10c`, mã ngữ nghĩa `e47060c2`, đề mới `147e308f`, báo cáo `709d6ca2`. Đây là tiền tố SHA-256. Không dùng checksum để chứng minh thứ tự soạn hoặc tính độc lập.
