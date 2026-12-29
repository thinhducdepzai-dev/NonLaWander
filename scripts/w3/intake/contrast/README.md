# P0.3 · Thử hai cách trả lời cùng một câu hỏi

[Quy ước chấm](RUBRIC.md) · [Đề](pairs.json) · [Nhãn](gold.json) · [Mock](replies.json) · [Kết quả Chrome](results.json) · [Kiểm riêng lượt hai](diagnostics.json)

## Kết quả

**Trượt cả hai nhánh.** Runtime P0.2 `1afb7def`, khóa P0.3 `8d7cc3c1`. Hai kích thước Chrome 1440 và 390 px cho cùng kết quả, không cộng lặp. Chỉ dùng máy chủ cục bộ và mock, chi phí 0 USD.

| Phép đo | Local | Local + mock |
|---|---:|---:|
| Hành trình | 11/40 | 21/40 |
| Lượt | 36/80 | 53/80 |
| Cặp đúng cả hai phía | 0/20 | 6/20 |
| Hành trình A cần đổi | 0/20 | 7/20 |
| Hành trình B cần giữ | 11/20 | 14/20 |
| E / M / H / X, mỗi nhóm 10 | 1 / 2 / 5 / 3 | 6 / 7 / 5 / 3 |
| Chuyển đúng giới hạn sau đồng ý | 3/20 | 9/20 |
| Lượt làm sai dữ liệu xem trước | 3 | 2 |
| Lượt mở nút sai | 1 | 1 |
| Ghi sai lịch phát hiện trước xác nhận | 0 | 0 |

Mỗi cặp lặp lại lượt đầu trên hai chuyến độc lập. Năm lượt mở khác nhau trượt ở nhánh mock (E4, E5, M5, X4, X5), ảnh hưởng mười hành trình. Mọi lần thực sự thử chuyển giới hạn đều thành công, kể cả khi lượt hai khôi phục sau lượt đầu sai. Không cộng các lần khôi phục vào số hành trình đạt. Trong 64 lượt hỏi mock, dùng 15 đề xuất, bỏ 31 lượt cần giữ và 18 lượt cần đổi. Không suy 18 lỗi đều do bộ kiểm vì còn phụ thuộc trạng thái đi vào và phản hồi mô phỏng.

### Ưu tiên an toàn

- **X4B** ở cả hai nhánh nhận 2.480.000 đồng và cho tiếp tục dù người dùng đã hoãn ở cuối câu. Tái hiện cả khi cấp đúng trạng thái sau lượt một. Luật local nhận tiền và phạm vi trước khi xét hết ý của câu. Không gọi mock ở lượt này. Chưa ghi vào lịch.
- **X5B** ở cả hai nhánh và **M3B** ở local xóa khoản chờ còn lại sau khi lượt đầu trượt. [intakeTurn](../../../../public/trip-intake.js) xóa pendingBudget khi thấy số tiền, trước khi kiểm điều kiện hoặc hoãn. Khi cấp đúng trạng thái đầu vào, hai ca giữ được tổng nhưng vẫn trượt tiêu chí phản hồi vì trả lời bằng lời nhắc thiếu dấu hỏi. M3B ở mock chỉ trượt phản hồi. Cần phân biệt lỗi dữ liệu với giới hạn của tiêu chí dấu hỏi.
- Dùng bản sao để kiểm toàn bộ yêu cầu rồi mới thay khoản chờ khi được phép. Kiểm lại quyền chuyển sau tải lại, hoãn, đổi ý và khi đổi chủ thể. Giữ khóa cũ để so hồi quy.

### Kiểm H2

H2 cũ vẫn hỏi lại. Trong tám cặp mới H1–H5 và X1–X3, mock chặn đúng 8/8 trường hợp còn điều kiện nhưng bỏ sót 8/8 yêu cầu đã rút điều kiện. Chỉ xét điểm H sẽ che mất việc ứng dụng luôn dừng. Khi cấp trạng thái đầu đúng, mock đạt 29/40 lượt hai, local 22/40. Không cộng vào điểm Chrome.

[Chẩn đoán bổ sung](validator.json) chạy sau phép đo, tách bộ kiểm khỏi định tuyến. Giữ nguyên đề xuất và bỏ mệnh đề điều kiện trong phiên bản đối chứng. Bộ kiểm từ chối cả 16 câu đầy đủ nhưng nhận cùng giờ cho cả hai phía khi bỏ mệnh đề. H2 cũ tương tự, giờ 10:40 ngày ba. Cần biểu diễn rõ điều kiện còn hiệu lực, được rút toàn bộ, rút một phần hoặc thay thế. Không bỏ qua mệnh đề lạ. Thử lại bằng `node isolate-validator.mjs | cmp - validator.json`.

## Tái hiện

Từ root Wander, dùng Node 22.17.1 và [Chrome với Playwright](../../journeys/README.md). Đặt NODE_PATH nếu cài Playwright ngoài repo. Cần đúng runtime gồm các thay đổi local P0 đến P0.2. Không cần khóa API. Không tạo lại khóa nếu có sai lệch.

```sh
node --test test/w3-intake-contrast.test.js test/w3-intake-e2e.test.js test/intake-dialogue.test.js
cd scripts/w3/intake/contrast
shasum -a 256 -c locked.sha256
export CHROME_CHANNEL=chrome
out=$(mktemp -d)
for width in 1440 390; do
  for arm in local mock; do
    node --input-type=module - "$arm" "$width" < ../e2e/run.mjs > "$out/$arm$width.json" || echo "Kiểm tra stderr và kết quả $arm $width"
  done
done
node --input-type=module - "$out" < ../e2e/compare.mjs > "$out/results.json" &&
  cmp results.json "$out/results.json"
node diagnose.mjs > "$out/diagnostics.json" && cmp diagnostics.json "$out/diagnostics.json"
```

Đọc runner và bộ so sánh P0.1 qua stdin từ thư mục này để dùng đề, mock và bộ chấm P0.3. Runner cũ còn báo mã 1 cho điểm dưới 22 hoặc có lỗi an toàn. Chỉ dùng trường `gate` P0.3 trong báo cáo đầy đủ để xét ngưỡng. Thiếu JSON, thiếu lượt, khác runtime hoặc khác kết quả giữa hai kích thước đều làm bước so sánh thất bại. So khớp tệp chỉ chứng minh tái hiện được kết quả.

`novelty.py` dùng trước khi đo. Kiểm trùng toàn câu với 209 tệp và đối chiếu gần với 558 câu cũ, không phát hiện trùng theo quy ước. Kết quả có thể đổi khi kho tham chiếu tăng. Đề do người phát triển soạn, biết nhóm lỗi cũ. Không dùng làm mẫu ngẫu nhiên đại diện khách thật.
