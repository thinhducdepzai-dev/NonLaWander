# P0.15 · Phiên hội thoại chung và kiểm vế phụ

**BLOCKED FOR INTEGRATION.** Transfer mới đạt 19/22 cặp tổng hợp, cần 20. FA 0/44, FR 6/44; không có vé cũ dùng được hay dữ kiện thất lạc trong 88 lượt xen ngang ở mỗi cấu hình tiền. Không nối runtime hoặc mở W3/P0.16. Không dùng live, API 0 USD.

## Những thay đổi được đo riêng

- **Phiên chung.** Trước khi xét nhánh trả sớm, tăng revision của chuyến và lưu nguyên văn tin mới, trích dẫn và ảnh chụp chuyến. Vé gắn với chủ vé, revision hội thoại, tripId, revision của khung và ảnh chụp cả chứng cứ. Chọn lại sở thích không rút hủy, hoãn, điều kiện hay phần chưa hiểu. Nếu tin cũ chờ dấu phân cách, người trả lời phải tách nguyên chữ phần đó trước khi được xem ý mới hợp lệ; không nhắc mốc cũ.
- **Kiểm vế phụ riêng.** Dùng trích dẫn từ P0.13, kiểm lại vai trò, quan hệ và đủ chữ từ câu thật. Không gọi bộ kiểm cũ với khung bị bỏ tiền. Xác minh ngày/phút qua hai đường hiện có, giữ nguyên khoản chờ và khoản đã xác minh trong ảnh chụp; review không cấp quyền. Thêm phép ghép các vai trò liền nhau giới hạn 18 từ rồi mới cho phép một chủ thể có chứng cứ ngay trước hành động.
- **Giới hạn.** Bộ nhớ mô phỏng đồng bộ, lịch sử chưa thu gọn; không có giao dịch, lưu bền hoặc điều phối giữa các tiến trình trình duyệt. Reload/đổi màn dựa vào tín hiệu vô hiệu vé rõ ràng. Không đo khôi phục sau mất store, đổi ngữ cảnh rồi quay lại mà không quan sát được, hoặc mở lại hội thoại đã bị phủ quyết. Hai đường phân giải dùng chung parser nên không phải hai nguồn độc lập.

[Thiết kế](protocol.md) và sáu cặp chẩn đoán khóa trước khi viết bản mới. [Candidate](candidate.sha256) khóa trước 22 cặp transfer. Test cùng lượt và khi tab B xen ngang; mỗi cặp chạy cả hai thứ tự ở nhánh dương/âm. Kết quả giống nhau khi chạy lại với khoản nhóm chờ; không cộng các lần chạy thành mẫu độc lập. Cặp đạt khi đúng cả hai phép thử. Câu hỏi ở phép xen ngang tính từ khi gửi B, không tính bước khởi tạo A hoặc replay.

## Kết quả

| Bản | Cặp cùng lượt /22 | FA /44 | FR /44 | Hỏi +/− cùng lượt | Cặp xen ngang /22 | Hỏi +/− xen ngang |
|---|---:|---:|---:|---:|---:|---:|
| P0.14 | 3 | 20 | 18 | 32/26 | — | — |
| P0.15 đã khóa | 5 | 0 | 34 | 50/50 | 0 | 88/88 |
| Phiên chung | 5 | 0 | 34 | 50/46 | 5 | 54/44 |
| Thêm nhân chứng | 9 | 0 | 26 | 50/46 | 9 | 62/44 |
| Ghép vai trò | 16 | 0 | 12 | 50/46 | 16 | 76/44 |
| Gắn chủ thể lệnh | 19 | 0 | 6 | 50/46 | 19 | 82/44 |

Xen ngang: bản cũ lọt vé cũ và không lưu B trong 88/88 lượt; FR ở ý B 44/44. Bốn bản có phiên chung không lọt vé, không mất B, FA 0/44 và FR bằng phép cùng lượt. Trên bộ lỗi đã biết, chặn 16/16 biến thể gốc; tổng cộng chặn 64/64 biến thể đối kháng và review đúng 8/8 biến thể dương, không phải mẫu độc lập.

Transfer: nhóm phủ định, hoãn và chưa rõ đạt 1/2 cặp mỗi nhóm; tám nhóm còn lại đạt 2/2 mỗi nhóm. Hai câu lệnh dương trượt vì cụm báo giờ đến không phân giải như một yêu cầu. Bốn câu dương trượt ở cụm so nhịp với thói quen hoặc đầu buổi, không do khoản chờ. [Đối chứng cụm](probe.md) sau khóa nhận 7/8 cụm dương và 0/8 cụm âm; chỉ hỗ trợ giả thuyết, không cấp review hay đổi điểm. Bộ chống trùng câu đầy đủ loại ứng viên trùng; probe cụm chỉ kiểm 16 cụm khác nhau sau chuẩn hóa để không tự khớp các mảnh trong tệp khóa.

Hồi quy: đề P0.15 đầu vẫn 22/22; transfer P0.15 cũ 9 → 15/16, FR 14 → 2/32. Transfer P0.14 cũ 7 → 9/12, FR 10 → 6/24 (P0.14 là 8/24). Nhân chứng cho lại 16/20 dương từng trượt trên bộ 12 cặp, với hoặc không khoản chờ, trước khi thêm ghép vai trò. P0.13 kiểm lại 40/40 dương và 26/30 transfer, FA 0/40 và 0/30; đề đầu P0.14 còn FR 10/24 với tiêu chí mới, FA 0/24. Điểm chẩn đoán mới không thay 12 báo cáo đã khóa. Không có câu người dùng độc lập.

## Tái lập

Dùng Node 22.17.1/npm 10.9.2. Tái lập đủ 12 báo cáo, P0.12 mock/local và runtime hash theo [P0.15 gốc](../README.md) trước. Sau đó:

```sh
set -e
node --test test/intake-conflict-revision.test.js
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/revision
out=$(mktemp -d)
for lock in design candidate transfer probe-code probe report; do
  sha256sum -c "$lock.sha256"
done
node run.mjs development > "$out/development"
cmp "$out/development" development-results.json
status=0
node run.mjs transfer > "$out/transfer" || status=$?
test "$status" = 1
cmp "$out/transfer" transfer-results.json
node probe.mjs > "$out/probe"
cmp "$out/probe" probe-results.json
```

| Khóa | SHA-256 |
|---|---|
| Thiết kế | 81f91456034cda4fce2690438f735592eff7fb6ef773257ba85b02f2de716af1 |
| Candidate | 376f27f0251266497d9acce0d07bd54e9b68bec656ba30e42357306437db9064 |
| Transfer | d5df8fea29ea386b581ff967d3b8cc0a3801b2e12ee20d7997597082277d12cb |
| Báo cáo | 9d2c35e9556a61620308bcbf8b4fd99d81b2a00f203348f8d136d1086afda020 |
