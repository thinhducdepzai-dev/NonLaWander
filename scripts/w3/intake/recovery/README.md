# P0.4 · Ngân sách và điều kiện khởi hành

[24 hành trình](results24.json) · [40 hành trình](results40.json) · [Khóa P0.1](../e2e/locked.sha256) · [Khóa P0.3](../contrast/locked.sha256)

## Kết quả

Runtime `e3effe7b` tại Wander `70fb83a` kèm thay đổi local. Chrome 1440 và 390 px cho kết quả khớp, tính một lần. Chi phí 0 USD. Hai bộ này đã được dùng khi phát triển.

| Phép đo | Local trước → sau | Local + mock trước → sau |
|---|---:|---:|
| Hành trình P0.1 | 5 → 6/24 | 23 → 24/24 |
| Lượt P0.1 | 21 → 22/48 | 47 → 48/48 |
| Hành trình P0.3 | 11 → 20/40 | 21 → 40/40 |
| Lượt P0.3 | 36 → 48/80 | 53 → 80/80 |
| Cặp P0.3 | 0 → 6/20 | 6 → 20/20 |

Không mất lượt đạt cũ. Chỉ nhánh mock qua ngưỡng cả hai bộ. Mock dùng 25/32 đề xuất ở bộ 24 và 24/55 ở bộ 40. Các lượt gọi còn lại cần dừng. Giới hạn khớp sau khi đồng ý ở 19/19 và 20/20 ca cần chuyển của nhánh mock, local đạt 7/19 và 6/20. Không thử chuyển khi trạng thái cuối sai. Hai nhánh không phát hiện đổi sai dữ liệu xem trước, mở nút sai hay ghi lịch trái phép trong phạm vi đo. Chưa kiểm Undo hoặc bản chốt đã có sự kiện bằng hai bộ này.

X4B, X5B, M3B và H2 gốc đều qua hai nhánh. Ngân sách chỉ đổi sau khi xem xét cả lượt. Khi khách hoãn, giữ dữ liệu cũ qua tải lại. H2 gốc tiếp tục đúng lúc 10:40 ngày ba sau khi rút điều kiện thời tiết. Nhánh mock phân biệt đủ tám cặp rút và giữ điều kiện ở bộ 40. Local còn bỏ sót nhiều yêu cầu, chỉ đạt 6/20 hành trình cần đổi và 14/20 hành trình cần giữ.

Phạm vi hỗ trợ vẫn giới hạn ở từ vựng, cấu trúc mệnh đề nhận diện được và điều kiện của một lượt trước. Mock dùng trích dẫn tự dựng. Không suy tỷ lệ hiểu câu khách hay chất lượng mô hình thật từ hai bộ hồi quy.

## Chạy lại

Từ root Wander dùng Node 22.17.1, [Chrome và Playwright](../../journeys/README.md). Đặt NODE_PATH khi dùng Playwright ngoài repo. Dùng máy chủ loopback và mock, không cần API key. Kiểm tra SHA-256 của đề, đáp án, phản hồi và trình chạy trước và sau mỗi lần đo. Bộ chấm được nạp từ thư mục tương ứng, dùng lại trình chạy đã khóa qua stdin.

```sh
node --test test/intake-recovery.test.js test/intake-dialogue.test.js test/intake-frame.test.js test/trip-intake.test.js test/structured-intake.test.js test/w3-intake-e2e.test.js test/w3-intake-contrast.test.js
cd scripts/w3/intake
out=$(mktemp -d)
export CHROME_CHANNEL=chrome
for dir in regression recovery; do
  mkdir "$out/$dir"
  cd "$dir"
  for width in 1440 390; do
    for arm in local mock; do
      node --input-type=module - "$arm" "$width" < ../e2e/run.mjs > "$out/$dir/$arm$width.json" || echo "Kiểm tra ngưỡng và stderr $dir $arm $width"
    done
  done
  node --input-type=module - "$out/$dir" < ../e2e/compare.mjs > "$out/$dir/summary.json" || exit 1
  cd ..
done
cmp "$out/regression/summary.json" recovery/results24.json
cmp "$out/recovery/summary.json" recovery/results40.json
```

Mã 1 có thể là điểm thấp hoặc lỗi an toàn. Cần đủ hai kích thước trên cả hai nhánh và toàn bộ dữ liệu khớp để lập báo cáo. Bộ 24 cần ít nhất 22 hành trình và không vi phạm an toàn. Bộ 40 dùng trường `gate` của P0.3, cần 36 hành trình và 18 cặp cùng các điều kiện an toàn. Không dùng mã thoát của runner cũ thay cho tiêu chí này. So khớp tệp chỉ xác nhận khả năng tái hiện.

Bộ 40 cần chạy qua cả hai lượt, bao gồm dữ liệu hội thoại của lượt đầu. Không cấp riêng trạng thái kỳ vọng từ bộ chấm cũ để đánh giá việc rút điều kiện, vì dữ liệu đó không có tham chiếu đến điều kiện vừa nêu.
