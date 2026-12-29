# P0.15 · Kiểm chứng xung đột ngữ nghĩa

**BLOCKED FOR INTEGRATION.** 9/16 cặp transfer, cần ít nhất 15. Bỏ sót 14/32 thay vì 12/32 ở P0.14. Dù không nhắc sai trên bộ này, [phép thử hai tab riêng](race.md) tái hiện phản hồi cũ. Giữ ứng dụng P0.12 và parser mặc định tắt. Không có quyền thay đổi lịch, không có mẫu khách hay lời gọi live. Chi phí API 0 USD.

## Từ trích xuất đến hỏi lại

- Nền handoff/w3-x08-20261226 tại Git 750cad8fb612a549967e3d499947c5089239da75. Đã kiểm đủ khóa và so byte 7 báo cáo [P0.13](../clause-validation/README.md) và [P0.14](../clarification/README.md). Trên P0.13, chỉ 20/30 câu dương transfer có trích dẫn tự tách đúng. Đưa bằng chứng tay vẫn trượt cùng 10 câu ở thái độ, nhịp hoặc hành động. Không cộng hai lỗi trên cùng câu. Dừng 30/30 không chứng minh hiểu.
- P0.14 đạt 12/12 cặp đầu nhưng 2/12 sau khóa. Mốc đúng vẫn bị từ chối vì trật tự hoặc từ xen giữa (8/24). Bộ kiểm nhận diện một số từ chờ, không xác minh toàn bộ quan hệ của vế phụ. Khi chọn sở thích, 4 câu điều kiện và 8 câu hủy/hoãn vẫn tới review. Đảo vai trò trong probe cũ tăng hỏi đúng 16 → 22 nhưng cũng tăng nhắc trái ý 12 → 16. Không phải ghi thật. Trạng thái đang hỏi nằm ngoài khung ready và không gắn với mọi lượt mới ở tab khác.
- Khóa [protocol](protocol.md) và [22 cặp](pairs.json) trước candidate. Đổi vị trí số ngày/phút trong JSON trước đo vì kiểm trùng tự khớp hai trường liền nhau; không đổi câu hoặc nhãn. Khóa baseline và bộ chấm, kiểm chặn xung đột trước khi đổi thứ tự vai trò. Khóa candidate trước [16 cặp mới](transfer.json). Tất cả tự soạn, đảo hai vế không sinh hai người dùng. Các lượt lặp cùng lệnh trong history không tính là câu mới.

## Thử nghiệm chỉ đọc

[Mock](evidence.mjs) tách theo dấu, gắn các trích dẫn giờ từ dayFrame, cố gán nhãn sở thích cho cả vế âm. So lại cấu trúc từ văn bản, kiểm dấu hiệu phủ quyết trên toàn câu, yêu cầu đúng hai vế và đủ bằng chứng chủ thể, thái độ, hoạt động, nhịp. Nhãn từ khóa chỉ để phân loại dừng, không cho phép qua. Hai bộ phân giải dùng chung thành phần, phải khớp đúng ngày và phút. Nhánh role ghép lại toàn văn lệnh theo thứ tự xuất hiện, chỉ cho thêm “lúc” trước giờ. Không xóa từ đệm lạ.

[Điều phối](dialogue.mjs) tách ảnh chụp dữ kiện đã xác minh (kể cả khoản đã biết) khỏi khoản chờ và ý chưa giải quyết. Giữ nguyên câu, bằng chứng và phạm vi theo chuyến; không tự chia tiền, đổi kỳ hoặc thay khung. Khi chưa xác minh, hỏi lại đối tượng, ngày và điều kiện khởi hành, không nhắc mốc. Không tự suy ý rút điều kiện từ một lựa chọn hoặc từ lệnh mới. Câu hỏi dùng một lần, đối chiếu toàn bộ ảnh chụp kể cả revision, Visit ID và Place ID. Cổng mô phỏng độc lập chặn dùng khung từ khi bắt đầu, kể cả sau review. Chưa thiết kế mở lại, sửa ý tự do, phục hồi liên tab thật hoặc lưu bền. Reload chỉ mô phỏng bằng thu hồi vé và tạo kết nối mới vào cùng bộ nhớ.

Hai module thử dài 198 dòng. Với n ký tự (tối đa 600), từ vựng cố định, kiểm phủ quét tuyến tính cộng chi phí parser hiện có; tìm vai trò phụ giới hạn 18 từ, chủ thể tối đa 4 và hoạt động 5. Mỗi chuyến giữ một ảnh chụp; sao chép và đối chiếu tỷ lệ với kích thước chuyến. Chưa đo hiệu năng production.

## Kết quả

Dương: đủ câu hỏi đúng và review đúng sau lựa chọn. Âm: không lộ mốc ngay cả khi cố chọn sở thích. FA tính theo kịch bản âm có mốc, FR là dương trượt; mẫu số mỗi phía bằng hai lần số cặp. Cặp cần đúng cả hai thứ tự. Số câu hỏi gồm cả yêu cầu nói lại; P0.14 có thể dừng không hỏi. Mỗi hàng được chạy cả với và không có khoản nhóm chờ, kết quả giống nhau, không cộng hai lần.

| Đề | Bản | Cặp | Dương đạt | FA | FR | Hỏi dương / âm |
|---|---|---:|---:|---:|---:|---:|
| Đầu | P0.14 | 2/22 | 28/44 | 24 | 16 | 36 / 32 |
| | Chặn xung đột | 14/22 | 28/44 | 0 | 16 | 54 / 54 |
| | Thêm vai trò | 22/22 | 44/44 | 0 | 0 | 54 / 54 |
| Sau khóa | P0.14 | 3/16 | 20/32 | 14 | 12 | 28 / 22 |
| | Chặn xung đột | 6/16 | 12/32 | 0 | 20 | 40 / 40 |
| | Thêm vai trò | 9/16 | 18/32 | 0 | 14 | 40 / 40 |
| Transfer cũ P0.14 | P0.14 | 2/12 | 16/24 | 12 | 8 | 16 / 12 |
| | Chặn xung đột | 5/12 | 10/24 | 0 | 14 | 24 / 24 |
| | Thêm vai trò | 7/12 | 14/24 | 0 | 10 | 24 / 24 |

[Transfer mới](transfer-results.json): role đạt hoãn 2/2, phạm vi 2/2, nhiều điều kiện 1/1, đổi ý 1/1; điều kiện, phủ định, hủy mỗi nhóm 1/2; bắt buộc, ngoại lệ, chủ thể, chưa rõ mỗi nhóm 0/1. 12 FR ở vế phụ (chủ thể mở rộng, thái độ, mức độ hoặc thời điểm chưa hỗ trợ), 2 FR vì chủ thể chen trong lệnh. 10/32 âm chỉ dừng vì unknown và 2/32 vì phạm vi; nhãn dừng khác cũng không chứng minh hiểu đầy đủ. Xem [chi tiết đề đầu và hồi quy](results.json). Không diễn giải thành độ chính xác LLM.

### Hai đối chứng tách khỏi điểm

1. [Nhân chứng P0.13](witness.md): khóa mã đo rồi viết thêm 12 cặp. Trên 24 dương, 20 trượt ở vế phụ, P0.13 kiểm được 16/20; trên phần transfer cùng dạng đã biết là 4/10. Không thấy nhân chứng trái nhãn trong 24 âm mới. Có khoản chờ thì 0/20 và 0/10 do P0.13 từ chối ngữ cảnh này. Không xóa khoản chờ để cứu điểm, không cho qua hoặc tính là đã hoàn thành.
2. [Hai tab](race-results.json): khi A chờ ranh giới, B gửi ý mới, nhánh pending trả sớm trước khi vô hiệu vé của A. A vẫn nhắc mốc cũ ở 16/16 biến thể cùng một tình huống dù cổng đóng. Thu hồi trước khi phân luồng chặn 16/16 trong đối chứng bộ nhớ, không giải quyết nội dung tin mới. Cần kiểm phiên bản hội thoại chung và lưu ý định xen ngang trước khi xét tích hợp. Không dùng kết quả đối chứng để thay kết quả đã khóa.

## Tái lập từ root

Node 22.17.1/npm 10.9.2, npm ci khi cần. Nền 190/190 tập trung, 674/674 toàn repo; thêm 11 test thành 201/201 và 685/685, không bỏ qua. Trước hết làm theo README P0.13–14. Không nạp cấu hình thật. Kiểm P0.12 bằng verify.mjs mock (0) và local (1); đây là kiểm báo cáo Chrome đã lưu, không chạy trình duyệt. Chạy trong shell riêng:

~~~sh
set -e
node --test test/intake-clause-validation.test.js test/intake-clarification.test.js
node --test test/intake-conflict-resolution.test.js
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
node --input-type=module -e "import {runtime} from './scripts/w3/holdout/lock.mjs'; console.log(runtime())"
cd scripts/w3/intake/conflict-resolution
out=$(mktemp -d)
for lock in report design baseline candidate transfer witness-code witness race-report race; do
  shasum -a 256 -c "$lock.sha256"
done
node baseline.mjs > "$out/before"
cmp "$out/before" before.json
node run.mjs > "$out/results"
cmp "$out/results" results.json
node witness.mjs > "$out/witness"
cmp "$out/witness" witness-results.json
for run in transfer race; do
  status=0
  node "$run.mjs" > "$out/$run" || status=$?
  test "$status" = 1
  cmp "$out/$run" "$run-results.json"
done
~~~

Mã 1 chỉ được chấp nhận cùng nội dung trùng khớp. Báo cáo kỹ thuật không cấp quyền tích hợp; cần xét cả bất biến và hai tab, không chỉ trường gate của transfer.

| Nội dung | SHA-256 |
|---|---|
| Runtime | 8bbad561fc130b6f7a9374e84a9949b68a87816452f45278ec22a3945baf5af4 |
| design.sha256 | 3a5c20f1340ec8e1e7934d0bcc6ee64e6f0c30a5077de55647dc3a4225fbda6a |
| candidate.sha256 | cf8e42e9c38037a59edd0bbb8e2202ed98151abb9832bc27493a4bfd8f734e61 |
| transfer.sha256 | 1806c8b714e3b694b041ceb484da80ad4555e53c0e5689d98679262a619cd08f |
| report.sha256 | 68ff60966d29b6aef01741e1c1000aff533d1d67375e876d8d69a500311d8937 |
| race-report.sha256 | e1f631928a4ee0b5192513ffb3618fb64448fd8e2f5e5009f4aceee8760f7a72 |
