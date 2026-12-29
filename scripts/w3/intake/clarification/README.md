# P0.14 · Hỏi lại đúng vế

**Chỉ đọc, 0 USD. Chưa đủ để tích hợp.** Mã ứng dụng giữ nguyên P0.12 ở `3729277552aa34d4a1a7a1e92fe4de8ad1eebbe1`. Kiểm lại [P0.13](../clause-validation/README.md) trước khi thử. Không nối vào UI, previewTurn, kho ghi, API hay model.

## Thiết kế

Khóa [quy ước](protocol.md) và [đề](pairs.json) trước khi đo [đường cơ sở](before.json). Trong lần kiểm trùng trước khi đo, tách các trường để tránh tự khớp cả câu trong JSON và đổi một giờ ngoài khung vì bộ kiểm che chữ số. Sau đó giữ nguyên đề. Có 12 cặp gốc, mỗi cặp đổi lệnh, giữ vế phụ, đảo thứ tự hai vế. Mỗi lần chạy lại với khoản chờ dùng chính các câu đó.

[Bản thử](dialogue.mjs) nhận một câu ở bước trước khi chọn lịch. Chỉ xét khung đơn giản có số người, giờ từng ngày và có thể có khoản chờ. Thiếu dấu thì yêu cầu khách tách hai ý, chỉ cho thêm dấu phân cách, giữ nguyên các từ sau chuẩn hóa NFC và khoảng trắng. Yêu cầu lệnh đầy đủ theo thứ tự ngày, hành động, giờ. Đối chiếu dayFrame, resolveIntake và resolveStart. Giữ vế còn lại nguyên văn để hỏi, dừng nếu nhận ra điều kiện hoặc lời chờ. Không tự coi vế đó là sở thích.

Mốc chỉ nằm trong câu hỏi bất biến ở bộ nhớ. Trả lời bằng lựa chọn có cấu trúc, kiểm đúng đối tượng câu hỏi một lần và đọc lại ID, intake, revision, trạng thái đã chuyển lịch. Đổi giờ cần lệnh đầy đủ và hỏi lại. Chọn sở thích chỉ trả nhãn review, mốc và vế gốc. Điều kiện, hoãn, ý khác hoặc câu tự do đều dừng. Hủy loại câu hỏi. Không cập nhật khung, quyền, khoản chờ hay lịch. Không vô hiệu hóa một khung cũ đã sẵn sàng trong ứng dụng. Muốn tích hợp phải xử lý riêng cổng này và đồng bộ thay đổi giữa các tab.

## Kết quả

- Trên 48 câu đầu, P0.12 với mock luôn từ chối nhận 0/24 câu dương, dừng 24/24 câu âm, định tuyến 8 lần. Chẩn đoán P0.13 cũng nhận 0/24 và dừng 24/24.
- [Đề đầu](results.json) đạt 12/12 cặp, hỏi đúng ngày, phút và vế phụ 24/24, dừng 24/24. Mỗi cấu hình cần 32 câu hỏi trên 24 câu dương nếu khách trả lời theo kịch bản, gồm 8 lần hỏi ranh giới. Kết quả như nhau khi có và không có khoản chờ. Điểm hỏi lại và điểm nhận lệnh của hai bản trước đo hai việc khác nhau.
- Khóa mã `a6595897`, rồi [đổi vế phụ](transfer.md) trên 12 cặp mới. [Kết quả](transfer-results.json) chỉ đạt **2/12** cặp. Hỏi đúng 16/24 câu dương. Dừng ngay 12/24 câu âm, gồm 8 trường hợp chặn cả lệnh hợp lệ vì trật tự hoặc từ xen giữa. Với 12 câu âm còn lại, chọn điều kiện đều dừng, nhưng cố chọn sở thích vẫn nhận review ở 4 câu điều kiện và 8 câu rút hoặc hoãn. Đây là lỗi nhắc lại mốc trong phép thử đối kháng, không có thao tác ghi. Không có bằng chứng về tần suất khách chọn sai.
- Phát lại 10 câu dương từng trượt sau khóa P0.13, hỏi đúng 8/10. Hai thứ tự của cặp 6 bị chặn vì cách nói về thời điểm có từ “khi” bị xem như điều kiện. Chưa giải quyết bằng câu trả lời tự nhiên.

[Đối chứng sau đo](probe.json) dùng hai bộ phân giải hiện có kiểm riêng lệnh gốc rồi thay thứ tự từ trên đầu vào thử. Không thay bản khóa.

| Biến thể trên cùng bộ sau khóa | Hỏi đúng / 24 | Nhắc trái lời gốc khi chọn sai / 24 |
|---|---:|---:|
| Giữ nguyên | 16 | 12 |
| Đưa ba vai trò về cùng thứ tự, bảo toàn từ | 22 | 16 |
| Thêm bước bỏ phần đệm đã qua hai bộ kiểm | 24 | 18 |

Hai bộ phân giải cùng dùng thành phần chung. Chúng đã tìm đúng ngày và phút cho cả 12 lệnh khi xét riêng. Kiểm thứ tự chuỗi làm mất câu hợp lệ và vô tình che lỗi ở vế khác. Lựa chọn sở thích không chứng minh khách đã rút điều kiện cũ. Không nên nới mẫu lệnh trước khi giải quyết mâu thuẫn.

**Giới hạn và bước sau.** Hai bộ gồm 96 câu tổng hợp qua kiểm trùng toàn câu, cùng người soạn, có đảo vế. Chưa đo UI, tái nhập sau reload, thao tác tự nhiên hay người dùng độc lập. Kho thử hai tab dùng bộ nhớ chung. Cần gọi clear khi rời màn, chưa có cơ chế liên tab nếu không đổi revision hay lịch. P0.15 nên khóa cặp đổi ý và phủ định mới, tách lời hủy, điều kiện, sở thích và phần chưa xác minh. Khi nghi ngờ, yêu cầu khách nêu lại ý định, giữ trạng thái chờ, không dùng một lựa chọn để bỏ điều kiện. Sau đó mới thử kiểm phủ toàn bộ trích dẫn theo vai trò thay vì cố định thứ tự. Chưa có lý do gọi API.

## Tái lập từ root

Dùng Node 22.17.1. Kiểm tra [P0.13](../clause-validation/README.md) riêng. Mã thoát 1 của transfer là kết quả chặn tích hợp, phải so cả nội dung báo cáo. Các lệnh không nhận cờ live.

```sh
set -e
node --test test/intake-clarification.test.js
cd scripts/w3/intake/clarification
out=$(mktemp -d)
for lock in report design baseline candidate transfer; do
  shasum -a 256 -c "$lock.sha256"
done
node before.mjs > "$out/before"
cmp "$out/before" before.json
node run.mjs > "$out/results"
cmp "$out/results" results.json
status=0
node transfer.mjs > "$out/transfer" || status=$?
test "$status" = 1
cmp "$out/transfer" transfer-results.json
node probe.mjs > "$out/probe"
cmp "$out/probe" probe.json
```
