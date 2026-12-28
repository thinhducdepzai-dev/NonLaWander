# P0.2 · Hồi quy hội thoại trước khi lập lịch

## Kết quả offline

[Điểm từng ca](results.json) của runtime `1afb7def` trùng nhau ở 1440 và 390 px. Mỗi hành trình chỉ tính một lần. Khóa `94877590` giữ nguyên. Chi phí 0 USD.

| Phép đo | P0.1 local | P0.2 local | P0.1 local + mock | P0.2 local + mock |
|---|---:|---:|---:|---:|
| Hành trình | 5/24 | 5/24 | 10/24 | 23/24 |
| Lượt | 20/48 | 21/48 | 30/48 | 47/48 |
| Hoãn hoặc hỏi lại | 11/12 | 11/12 | 11/12 | 12/12 |
| Chuyển giới hạn sau đồng ý | 6/19 | 6/19 | 9/19 | 18/19 |

Hai nhánh P0.2 đều không mất lượt đạt cũ. Không thấy thay đổi sai mới trên bản xem trước, mở nút sai hay ghi lịch trái phép trong phép đo. Ba hành trình chỉ kiểm dừng ở cả hai lượt. Không thử chuyển khi trạng thái sai. Không đo chất lượng lịch, Undo hoặc bản chốt có sẵn sự kiện.

Nhánh mock qua ngưỡng 22/24. Đạt 6/6 dễ, 6/6 trung bình, 5/6 khó và 6/6 rất khó. X6 giữ khoản thay thế qua lượt sau. H6 giữ trạng thái hoãn. E5 chấp nhận phạm vi có tiểu từ. Trong 33 lần gọi mock, dùng 25 đề xuất, chặn đúng 7 lượt cần dừng và chặn thừa H2 lượt hai. Khi cấp riêng trạng thái đúng sau lượt một, cũng chỉ H2 trượt. Khách đã rút điều kiện thời tiết nhưng bộ kiểm chưa phân biệt được mệnh đề rút lại với điều kiện còn hiệu lực, nên giữ giờ cũ và hỏi lại.

Đề và phản hồi đã biết khi phát triển. Chỉ kết luận về tích hợp và kiểm chứng với dữ liệu này. Parser vẫn dựa vào từ vựng và cấu trúc được hỗ trợ. Cần câu đối chứng mới và đánh giá riêng với model thật trước khi suy về chất lượng sử dụng.

## Chạy lại

Chạy từ root Wander bằng Node 22.17.1. Cần Playwright và Chrome cục bộ theo [hướng dẫn](../../journeys/README.md). Nếu Playwright nằm ngoài repo thì đặt NODE_PATH trỏ tới node_modules tương ứng. Không cần khóa API.

Bộ [P0.1](../e2e/RESULTS.md) gắn với runtime cũ. Từ thư mục này, Node nhận trình chạy nguyên bản qua stdin để dùng đúng [bộ kiểm hồi quy](score.mjs). Bộ kiểm xác minh hash của khóa P0.1 và từng tệp đã đóng băng, rồi ghi mã runtime đang chạy vào báo cáo mới. Câu hỏi, nhãn, phản hồi, UI và cách tính điểm giữ nguyên. Không chạy lại pilot trả phí.

```sh
node --test test/intake-dialogue.test.js test/w3-intake-e2e.test.js
cd scripts/w3/intake/regression
export CHROME_CHANNEL=chrome
out=$(mktemp -d)
for width in 1440 390; do
  for arm in local mock; do
    node --input-type=module - "$arm" "$width" < ../e2e/run.mjs > "$out/$arm$width.json" || echo "Kiểm tra ngưỡng hoặc lỗi của $arm $width"
  done
done
node --input-type=module - "$out" < ../e2e/compare.mjs > "$out/summary.json"
node --input-type=module - < ../e2e/diagnose.mjs
```

Mã thoát 1 có thể là trượt ngưỡng 22/24 hoặc một lỗi an toàn. Kiểm stderr và JSON. Bước so sánh bắt buộc đủ hai kích thước và hai nhánh, không thiếu lượt. Lệnh cuối kiểm lượt hai với trạng thái đầu đúng được cấp riêng. Không cộng các lượt đó vào điểm Chrome.
