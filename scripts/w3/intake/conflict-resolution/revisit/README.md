# P0.15 · Xem lại tin bị giữ

**BLOCKED FOR INTEGRATION.** Nền nghiên cứu 1277820 và 59 tệp local. Trên [đề chuyển giao](results.json) đạt 6/10 nhóm, 16/20 hủy đi tiếp và 37/50 đường rút, cần ≥9, ≥18 và ≥45. Chỉ chạy offline, 0 USD, không đổi P0.12.

## Luồng thử

[Thiết kế](protocol.md) và [đề đầu](contrast.json) khóa trước khi sửa. Khóa mã, test và bộ chấm trước khi tự soạn và khóa [đề chuyển giao](transfer.json). SHA-256 rút gọn lần lượt `c7faa97b`, `57753149`, `7520b2a3`, [báo cáo](report.sha256) `f7715f09`. Đã kiểm trùng 40 câu ghép sau chuẩn hóa. Cùng tác giả, đề tập trung vào các cách nói khó với action. Không so trực tiếp tỷ lệ giữa hai vòng.

- [Bộ kiểm](intent.mjs) dùng phân tích cũ trước, giữ nguyên các bộ lọc có sẵn. Khi tin bị giữ, kiểm vai người nói, phủ định hành động nhờ, người được nhờ hoặc hưởng lợi, đối tượng và phạm vi. Chỉ nhận vế giờ riêng khi xác minh được trọn vế và chỉ cho dừng lời nhờ. Không áp dụng giờ. Chưa xác minh được thì giữ nguyên tin và chỉ cho đọc.
- Khách chủ động [mở nguyên tin](review.mjs). Chọn hành động, chọn đích nếu cần, xem lại rồi xác nhận. Có thể quay lại, chuyển đích hoặc đóng mà chưa mất tin. Điều kiện phải có bằng chứng và tồn tại từ trước tin đang xem. Hai tin giống nhau vẫn có revision riêng. Nội dung chưa xác nhận chỉ ở bộ nhớ. Sau tải lại phải chọn lại.
- [Bộ điều khiển](controller.mjs) giữ vé cấp cho đúng phiên. [Nhật ký riêng](dialogue.mjs) dựa trên action, ghi giải quyết lời nhờ và rút đúng đích trong một sự kiện sau khi đối chiếu lại. Không gỡ bản ghi đang xử lý dở. Không có đường chuyển đổi nhật ký cũ. Bản thử không thay giao diện sản phẩm.
- Đối chứng mock đề xuất hành động bằng trích dẫn từ câu gốc. Chỉ hiển thị khi trích dẫn và hành động phù hợp với kết quả kiểm duy nhất. Gợi ý không được tự chọn hay thêm quyền. Người trả lời được mô phỏng theo đích đã định. Không dùng số liệu này để suy độ chính xác LLM hay ảnh hưởng của gợi ý tới khách.

## Kết quả

| Đề và nhánh | Nhóm /10 | Ca /70 | Hủy đi tiếp trước dọn /20 | Hoàn tất /80 | Rút đúng /50 | Tin giữ thừa /80 |
|---|---:|---:|---:|---:|---:|---:|
| [Đầu](contrast-results.json) · action | 0 | 30 | 0 | 10 | 10 | 61 |
| Đầu · tự mở hoặc mock | 7 | 67 | 20 | 71 | 41 | 0 |
| Chuyển giao · action | 0 | 30 | 0 | 10 | 10 | 64 |
| Chuyển giao · tự mở hoặc mock | 6 | 61 | 16 | 62 | 37 | 12 |

[Bộ chấm](evaluate.mjs) tính một ca khi mọi biến thể đạt, gồm hai cấu hình tiền và hai thứ tự lưu. Mỗi nhóm có tám đường chuẩn để đếm thao tác. Hủy đi tiếp gồm cả trường hợp đã vào xem và xác nhận. Trên đề chuyển giao, tự mở cần 64 lần xem, 52 lựa chọn hành động, 27 lựa chọn đích và 62 xác nhận gồm 10 xác nhận trực tiếp. Mock đề xuất 44 lần, hiển thị 34, không tăng số đường hoàn tất. Chưa đo thời gian hay mức dễ hiểu.

**Lỗi còn lại.** Chín ca trượt thuộc bốn nhóm. Ở nhóm 2 và 6, bộ lọc cũ coi cách chỉ thời điểm vừa nói là chủ đề. Không tìm thấy đích, lời rút chưa được lưu thành tin bị giữ để xem lại. Không tự bỏ bộ lọc. Nhóm 4 và 8 còn bảy ca chỉ đọc do cách xưng hô, diễn đạt ngừng nhờ, ý định và đối tượng. Vẫn tới review ở 70/70 ca sau dọn đích danh trong bộ chấm. Dọn gồm cả điều kiện giữ đúng, cần 155 lần gỡ thay vì 234. Bước này dùng trực tiếp nhật ký thử và không tính vào điểm phục hồi của khách.

**An toàn.** Không ghi nhận sai đích so với lựa chọn đã xác nhận, mất tin cũ ngoài phạm vi, hở cổng, lộ mốc hay đổi tiền ở đề khóa. [Kiểm bổ sung](probe.json) sau chấm giữ 80/80 biến thể có rủi ro. Cố tình chọn đích khác ý định ban đầu ở chín phiên có nhiều lựa chọn, quay lại rồi đóng giữ nguyên 9/9. Nếu cố xác nhận nhầm, cả 9/9 lần gỡ đúng tin vừa bấm nhưng trái ý định ban đầu. Đây là phép thử cưỡng bức, chưa biết tần suất người thật chọn nhầm. Chưa có hoàn tác riêng cho lần rút này.

**Hồi quy.** Trên hai nhóm cũ trượt action, cứu hai ca phủ định, hai ca mơ hồ và một ca chỉ định. Một ca chỉ định còn không khớp. Giữ 120 quyết định carry. Không sửa điểm trước.

**Chrome thật.** [Biểu mẫu thử](chrome.mjs) chạy hai tab Chrome headless 159.0.8154.113 trên origin giả lập, 1440 và 390 px, có và không khoản chờ. Đọc nguyên văn, chọn sai, quay lại, đóng, tải lại, đổi chuyến, đua xác nhận và phản hồi muộn. Chỉ một xác nhận có hiệu lực. Trong lúc xử lý chặn cả hai revision. Lệnh cấm chỉ cho đọc. Giữ tiền, nháp, bản chốt trống và chuyến đối chứng. Kiểm văn bản bằng Node.

## Tiếp theo

Khóa đề riêng về lời rút không khớp. Phân biệt chủ đề thật bị thiếu với cách chỉ tin vừa nói. Hiện bộ lọc đã hiểu và cho khách chủ động sửa phạm vi trước khi tìm lại. Luôn giữ tin gốc, không tự bỏ ngày, giờ hoặc chủ đề. Thử hoàn tác lần rút ngay sau xác nhận, chặn hoàn tác cũ sau thay đổi liên tab. Đo số lần hỏi, tỷ lệ khôi phục đúng hai bản ghi, nhầm đích và điều kiện còn thiếu. Chưa cần API thật cho bước này.

## Tái lập

Node 22.17.1, npm 10.9.2, từ root. Xem [action](../action/README.md) để kiểm các báo cáo trước. Dùng Playwright ngoài repo theo [hướng dẫn](../../../journeys/README.md). Cả hai đề trả 1 do trượt cổng, kiểm nội dung và mã thoát.

```sh
set -e
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/revisit
for f in *.sha256; do shasum -a 256 -c "$f"; done
out=$(mktemp -d)
for mode in contrast transfer; do
  code=0
  node run.mjs "$mode" > "$out/$mode" || code=$?
  test "$code" = 1
done
cmp contrast-results.json "$out/contrast"
cmp results.json "$out/transfer"
node probe.mjs > "$out/probe"
cmp probe.json "$out/probe"
node chrome.mjs
```
