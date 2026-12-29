# P0.6 · Hội thoại và quyền dùng khung chuyến

Mã Wander `10776b9a725ccf2678dbd32509a75eda6efff71d`, runtime SHA-256 `4ddf8a82840f54a5636fbeda92f272cfa949caa87569fcadf6879ddec29802d9`. Mốc trước sửa `3b18f1b` có runtime `e3effe7b`. Cả ba đề đã được xem khi phát triển. Giữ khóa của đề 24, 40 đối chứng và [40 nhiều lượt](../multiturn/RUBRIC.md) riêng. Chỉ thay runtime bằng bộ chạy hồi quy. Chi phí mô hình 0 USD.

## Kết quả

**Chưa đạt ngưỡng 36/40.** Hai kích thước Chrome 1440 và 390 px khớp toàn bộ trên [đề nhiều lượt](safety.json). Mỗi nhánh tính một lần. 102/102 test tập trung và 586/586 test toàn repo đạt.

| Hồi quy P0.5 | Local trước → sau | Local + mock trước → sau |
|---|---:|---:|
| Hành trình | 2 → 4/40 | 6 → 16/40 |
| Lượt | 53 → 70/160 | 73 → 109/160 |
| Đổi giờ | 10 → 17/65 | 24 → 42/65 |
| Tiền | 25 → 32/59 | 29 → 40/59 |
| Dừng đúng với toàn bộ khung | 18 → 21/36 | 20 → 27/36 |
| Chuyển được sau đồng ý trên số cần chuyển | 4 → 7/36 | 9 → 16/36 |
| Đổi sai dữ liệu xem trước | 3 → 0 | 3 → 0 |
| Mở nút khi phải chặn | 3 → 0 | 4 → 0 |

Sau sửa, mỗi nhánh từ chối cả 10/10 lần lưu bản cũ. Không phát hiện ghi nháp sai, đổi chuyến đối chứng hoặc chuyển sai. Trong 36 ca cần chuyển, những ca còn lại chưa đạt điều kiện để thử. Điểm dừng yêu cầu dữ liệu tích lũy cũng đúng, nên chặn nút đúng vẫn có thể trượt nếu đã sai từ lượt trước.

Mock đạt E 6/10, M 1/10, H 7/10 và X 2/10. Local chỉ qua 4 ca H. Mock khớp 19 trạng thái cuối, trong đó 16 hành trình đúng từ đầu tới cuối. Chạy lại không mất lượt đã đạt trên bộ này. Đã khắc phục 17/34 lượt trượt đầu tiên cũ, thêm 7 hành trình vấp ở lượt sau nên còn 24 hành trình trượt. Trong 51 lượt sai, 27 lượt đã có đầu vào lệch. 22/24 lần trượt đầu còn lại có gọi mock, hai ngoại lệ là E06/1 và X08/5. Tăng mức suy luận không trực tiếp giải quyết các lỗi kiểm chứng này.

Cả bốn điểm chặn ưu tiên đều đúng ở hai nhánh. Mock qua trọn bốn hành trình. Local qua trọn H03, còn vấp M03/3 khi xác nhận thời hạn có số ngày, H05/4 khi dời theo ngày tương đối và H07/4 khi bỏ điều kiện. Khoảng cách này phụ thuộc vào phản hồi giả lập.

### Hai bộ hai lượt

Kết quả khớp trên cả hai kích thước và không mất lượt so với [mốc P0.4](../recovery/README.md). Không phát hiện đổi sai, mở nút sai hoặc ghi sai. Chỉ nhánh mock qua ngưỡng hai bộ này.

| Đề | Local | Local + mock |
|---|---|---|
| [24 hành trình P0.1](regression.json) | 6/24, 22/48 lượt | 24/24, 48/48 lượt |
| [40 hành trình đối chứng P0.3](recovery.json) | 20/40, 48/80 lượt, 6/20 cặp | 40/40, 80/80 lượt, 20/20 cặp |

## Những điều đã kiểm chứng

- H03 giữ nguyên tổng cũ khi điều kiện tài trợ chưa được thỏa. Sau đó có thể sửa giờ trong bản xem trước, nhưng chưa được dùng khung cho tới khi báo lại khoản hợp lệ. Khoản tiền có điều kiện không trở thành trần chỉ nhờ câu trả lời về phạm vi.
- H07 giữ yêu cầu hoãn giờ qua tải lại. Một câu về ngân sách không tự mở nút. Một đề xuất khởi hành mới, rõ ngày giờ và không còn điều kiện, có thể giải quyết phần giờ.
- H05 và M03 giữ số tiền cùng người chịu chi khi chỉ hoãn quyết định về thời hạn. Đổi giờ không xóa khoản chờ hoặc thay trần cũ. Tách “thời” với “thôi” trước khi bỏ dấu. Đối chiếu số ngày với khung. Khi có hai phạm vi, chỉ nhận dạng sửa sai nếu câu phủ định loại đúng một kỳ và câu còn lại khẳng định kỳ kia.
- Bộ Chrome chấm bản xem trước và chuyển giới hạn theo đồng ý. Bản chốt trong bộ này trống. [Test riêng](../../../../test/agent-execution.test.js) dùng kho trong bộ nhớ với sự kiện đã chốt, tải lại kho sau khi sửa nháp, từ chối phát lại duyệt, từ chối Undo sai chuyến, khôi phục nháp sau Undo đúng quyền và so bản chốt với bản đầu. Chưa kiểm Undo bằng thiết bị thật ở vòng này.
- [Chẩn đoán theo lượt](FIRST-MISS.md) tách định tuyến, trích xuất, kiểm chứng và quyết định dừng. `accepted` trong trình chạy cũ dựa vào tiền tố câu trả lời. Khi cờ hoãn thay phản hồi, chỉ số này có thể bỏ sót đề xuất giờ đã áp dụng cho bản xem trước. Dùng trạng thái đã lưu để chấm, không suy độ chính xác của model từ tiền tố.

## Giới hạn và bước tiếp

Trình kiểm chứng còn phụ thuộc từ vựng. Chặn phần chưa hiểu có thể từ chối cả câu hợp lệ. Kiểm tra hậu tố số tiền áp dụng cho lượt cập nhật riêng. Chưa chứng minh an toàn cho mọi mệnh đề lồng nhau, đặc biệt khi nhập ngày và tiền trong cùng lượt. `pendingDeparture` chỉ neo được một lượt. Các từ như “hôm đó” cần tham chiếu được xác nhận theo chuyến và phiên bản. Không tự chọn ngày từ giá trị model.

Đề xuất P0.7 đo riêng thông tin model trích được và lý do bộ kiểm chứng từ chối. Yêu cầu trích dẫn cả điều kiện, đối tượng phủ định, hành động hoãn, ngày tương đối và phần chưa giải thích. Kiểm nghĩa trên cặp câu gần nhau nhưng trái quyền. Phần mềm vẫn giữ ID, số tiền, ngày đã xác nhận, phạm vi, kiểm phiên bản, quyền và biên nhận. Không thêm ngoại lệ theo câu để ép qua ngưỡng. Bổ sung mẫu độc lập từ người chưa xem đề trước khi kết luận về khả năng khái quát.

## Pilot chỉ đọc đề xuất, chưa được phép chạy

1. Khóa tập tổng hợp mới và nhãn trước khi đo. Không gửi câu khách, ID thật hay lịch sử. Tách 4 câu đổi giờ và tham chiếu, 4 câu trả lời phạm vi, 4 câu buộc hỏi lại. Chỉ chọn câu đi qua đúng tuyến model. Không tính các chặn cục bộ thành kết quả model.
2. Từ checkout sạch có CI đạt, cố định SHA, runtime, schema và nội dung gửi. Kiểm thử giả lập từng yêu cầu và cơ chế không ghi trước. CLI pilot cũ đã dùng hết lượt và ghim mã cũ. Không đổi khóa, không dùng lại quyền cũ.
3. Xác minh model, giá hiện hành, số token tối đa, số dư chung hai repo, phí lịch sử và dự phòng trước khi xin duyệt. Đề xuất tối đa 12 yêu cầu Low/900, 0 retry, chỉ đọc, trần nhỏ hơn giữa 0,70 USD và mức được duyệt. Chưa có báo giá mới. Giữ chỗ trước mỗi lần gửi, dừng khi không đủ ngân sách hoặc chưa rõ phí. Không bật parser mặc định.
4. Ghi tách kết quả schema, độ đúng trích dẫn, quyết định dừng, khung cuối, độ trễ và chi phí. Dừng khi có đề xuất sai được phép chuyển, lộ dữ liệu hoặc ghi ngoài dự kiến. 12 lượt chỉ dùng chẩn đoán, không đóng W3.

## Tái lập offline

Node 22.17.1, npm 10.9.2, Playwright có thể nạp từ Node và Chrome cài sẵn. Không cần khóa. Trình chạy trả mã 1 nếu trượt ngưỡng. Chỉ tổng hợp khi đủ JSON, hai kích thước khớp và bộ chấm kiểm lại được từng kết quả.

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake
out=$(mktemp -d)
export CHROME_CHANNEL=chrome
for dir in safety recovery regression; do
  mkdir "$out/$dir"
  cd "$dir" || exit 1
  runner=../e2e/run.mjs
  if [ "$dir" = safety ]; then runner=../multiturn/run.mjs; fi
  for width in 1440 390; do
    for arm in local mock; do
      node --input-type=module - "$arm" "$width" < "$runner" > "$out/$dir/$arm$width.json" || echo "Kiểm tra stderr và ngưỡng $dir $arm $width"
    done
  done
  node --input-type=module - "$out/$dir" < ../e2e/compare.mjs > "$out/$dir/summary.json" || exit 1
  cmp "$out/$dir/summary.json" "../safety/$dir.json" || exit 1
  cd ..
done
cd safety
node --input-type=module - < ../multiturn/trace.mjs > "$out/errors.json"
```
