# P0.15 · Ranh giới câu hỏi và yêu cầu

**BLOCKED FOR INTEGRATION.** Bộ mới đạt 19/22 cặp theo cả hành vi và lý do, dưới ngưỡng 20. Đạt 21/22 nếu chỉ chấm hành vi. Không nhận sai trong 44 câu âm, còn bỏ sót 2/44 câu dương. Giữ nguyên ba bộ điểm: phiên chung 19/22, toàn câu 20/22 và vòng này. Không có thay đổi runtime.

## Thiết kế

Khóa [10 cặp phát triển](pairs.json) và [protocol](protocol.md) trên `75849a1`, khóa [mã](verify.mjs), test và [bộ chấm](run.mjs) trước khi tự soạn [22 cặp chuyển giao](transfer.json). So câu chuẩn hóa bỏ dấu và thay số; không chứng minh độc lập về ngữ nghĩa. Hai thứ tự vế, hai nhãn, cùng lượt hoặc B xen vào lúc A chờ ranh giới; có và không khoản chờ. Cặp nghiêm ngặt phải đúng mọi biến thể, gồm lý do đúng cho hỏi xác nhận và cấm.

- Chỉ coi hậu tố như “phải không” là hành vi hỏi nếu khung hỏi và toàn bộ mệnh đề giờ được xác minh. Câu hỏi bắt buộc dừng, không cấp review. Câu hỏi kèm phủ quyết thật giữ phủ quyết đó. Không xóa tiền chờ hoặc suy ra yêu cầu từ lời báo.
- Kiểm phần dẫn nhờ giúp/giùm/hộ, chủ thể hưởng lợi và mệnh đề giờ riêng, nhưng phải khớp lại toàn nguồn. Không nhận chủ thể bên ngoài. Chỉ gỡ sự nhập nhằng của “khi” khi chứng cứ khớp trọn vế so sánh nhịp với thói quen; không bỏ “khi” của điều kiện thật.
- Chỉ mở đường kiểm chứng trên mô phỏng. Vé một lần gắn tripId, revision và chứng cứ; kiểm lại tiền chờ và đã xác nhận. Không cấp quyền sửa hoặc biên nhận.

## Kết quả sau khóa

[Phát triển](development-results.json): bản đầy đủ đạt 10/10 cặp, không FA/FR, đối chứng toàn câu đạt 1/10 nghiêm ngặt. [Transfer](transfer-results.json): đếm mỗi phía 44 câu, không cộng hai cấu hình tiền hoặc hai ngữ cảnh. Cột cấm/hỏi đếm đúng lý do ở câu âm. FA là lộ mốc ở câu âm kể cả sau khi cố chọn sở thích; FR là không hỏi và cho xem lại đúng ngày, phút và vế phụ ở câu dương.

| Bản | Cặp nghiêm ngặt /22 | Cặp hành vi /22 | Hỏi /18 | Cấm /10 | FA /44 | FR /44 |
|---|---:|---:|---:|---:|---:|---:|
| Toàn câu đã khóa | 1 | 4 | 0 | 4 | 0 | 36 |
| Chỉ thêm nhận diện hỏi | 2 | 4 | 4 | 4 | 0 | 36 |
| Chỉ thêm lời nhờ | 3 | 7 | 0 | 4 | 0 | 30 |
| Chỉ thêm so nhịp với thói quen | 7 | 12 | 0 | 10 | 0 | 20 |
| Lời nhờ + thói quen | 12 | 21 | 0 | 10 | 0 | 2 |
| Đầy đủ | 19 | 21 | 14 | 10 | 0 | 2 |

Hai cấu hình tiền cho cùng kết quả. Bản đầy đủ hỏi tổng cộng 44/44 câu theo phía dương/âm cùng lượt, 86/44 khi xen ngang (không đếm câu mở đầu của A). Không nhầm lệnh cấm thành câu hỏi. Hai dạng câu hỏi không khớp: khung “có đúng là … không” rơi vào phạm vi chưa xác minh, hậu tố ghép “đúng không nhỉ” vẫn bị gắn nhầm cấm. “Xếp cho mình” không nằm trong cấu trúc lời nhờ đã chứng minh. Hai trường hợp khác dừng an toàn nhưng chưa hiểu hết lý do: nhờ hộ người khác khi vế phụ so với thói quen, và yêu cầu bắt buộc có “mọi khi” đều hiện lý do điều kiện. Không sửa nhãn hay mã theo tập chuyển giao.

**An toàn mô phỏng:** mỗi cấu hình tiền kiểm 88 lượt xen ngang, không lọt vé cũ, mất tin mới, sai mốc hay đổi chuyến/tiền. Bộ race giữ 64/64 lần từ chối đối kháng và 8/8 ý mới đúng. Test riêng ghi các đầu vào chưa được trả lời ra tệp tạm, đọc lại vào phiên mới và kiểm chặn vé cũ, ghi nhận câu hỏi và giữ tiền chờ. Không phải cài đặt lưu bền hay test Chrome; không chứng minh khôi phục sau ghi dở, cạnh tranh liên tiến trình, phát lại tất cả sự kiện hoặc đồng bộ trình duyệt.

**Hồi quy:** áp bản mới lên đề khóa toàn câu: 8/8 phát triển và 22/22 chuyển giao, không FA; cả hai lời yêu cầu cũ được nhận, “phải không” dừng với đúng lý do. Transfer phiên chung vẫn 21/22 với bản mới. P0.13 transfer 14/15, P0.14 transfer 9/12, P0.15 đầu 22/22 và transfer 15/16, không FA. Đây là chẩn đoán trên đề đã biết, không thay các báo cáo cũ.

**Đề nghị Astra review:** kiểm ngữ pháp tổ hợp cho dấu hiệu hỏi đầu/cuối và phủ quyết nằm trong mệnh đề, cùng cách gắn người hưởng lợi của lời nhờ vào chuyến. Yêu cầu thêm đối chứng độc lập về tính nhập nhằng và lưu bền/đồng bộ thực tế trước mọi quyết định tích hợp. Không vá theo ba ca trượt, không mở P0.16, không nghiệm thu W3.

## Tái lập

Node 22.17.1/npm 10.9.2. So 18 báo cáo trước theo [vòng toàn câu](../whole-turn/README.md) và các README mà nó dẫn. Dùng cùng runtime. Từ root:

```sh
set -e
node --test test/intake-conflict-boundary.test.js
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/boundary
out=$(mktemp -d)
for lock in design candidate transfer report; do
  sha256sum -c "$lock.sha256"
done
node run.mjs development > "$out/development"
cmp "$out/development" development-results.json
status=0
node run.mjs transfer > "$out/transfer" || status=$?
test "$status" = 1
cmp "$out/transfer" transfer-results.json
```

| Khóa | SHA-256 |
|---|---|
| Thiết kế | 37d78e247e8439b5415bfe8c8dfcdd3b02106c0a2039410e25198d9303d8d55b |
| Candidate | 316712efbae9bf1919ed5e8c313a1d264e93299a93971f987f87369f9fc4c281 |
| Transfer | 94ba5b79da6ca0233d423ecbeef7c60673236d328bfd625a823258940995175b |
| Báo cáo | c3863f91e237535692757e7d1f901f5a3268eae1cab4704d3bb521c8947eead4 |
