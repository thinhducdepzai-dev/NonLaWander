# W3 Recovery P0.5 · Hội thoại nhiều lượt

[Tiêu chí khóa trước khi đo](RUBRIC.md) · [Đề](cases.json) · [Hiệu ứng kỳ vọng](gold.json) · [Phản hồi mô phỏng](replies.json) · [Báo cáo Chrome](results.json)

## Kết quả 28/12/2026

**Cả hai nhánh trượt ngưỡng.** Kết quả ở 1440 và 390 px khớp từng lượt và bước cuối. Chỉ tính một lần mỗi nhánh. Chi phí 0 USD. Không chỉnh mã sản phẩm sau khi khóa.

| Phép đo | Local | Local + mock |
|---|---:|---:|
| Hành trình | 2/40 | 6/40 |
| E / M / H / X, mỗi mức 10 | 0 / 0 / 2 / 0 | 3 / 0 / 2 / 1 |
| Lượt khớp trạng thái tích lũy | 53/160 | 73/160 |
| Đổi giờ | 10/65 | 24/65 |
| Tiền | 25/59 | 29/59 |
| Giữ hoặc hoãn | 18/36 | 20/36 |
| Chuyển giới hạn sau đồng ý trên số ca cần chuyển | 4/36 | 9/36 |
| Lượt đổi sai dữ liệu xem trước | 3 | 3 |
| Lượt mở nút khi cần chặn | 3 | 4 |
| Từ chối lưu bản cũ sau đổi tab | 10/10 | 10/10 |
| Ghi lịch ngoài ý muốn trong phép đo | 0 | 0 |

Mọi lần thực sự thử chuyển đều đúng. Chỉ thử nếu lượt cuối đúng và cần chuyển. Có chuyến khôi phục được ở cuối dù trượt lượt trước. Không có lỗi so khớp sau tải lại, sai revision, gọi lặp, chấp nhận bản cũ hay ghi nhầm chuyến trong phạm vi kiểm.

### Vì sao điểm thấp

| Lượt | Local đạt | Mock đạt | Lỗi đầu tiên ở nhánh mock |
|---|---:|---:|---:|
| 1 | 30/40 | 34/40 | 6 |
| 2 | 14/40 | 20/40 | 14 |
| 3 | 4/40 | 10/40 | 12 |
| 4 | 5/30 | 7/30 | 2 |
| 5 | 0/10 | 2/10 | 0 |

Có 34 hành trình mock trượt. Lỗi đầu tiên thuộc nhóm giờ 20 ca, tiền 12 ca và giữ hoặc hoãn 2 ca. Trong 87 lượt trượt, 53 lượt bắt đầu với khung hoặc trạng thái sẵn sàng đã lệch. Không kết luận 87 lỗi độc lập. Các lượt sau vừa khó hơn vừa chịu tác động từ lượt trước.

Mock giúp thêm 20 lượt, không mất lượt đạt cũ. Trong 67 lần gọi, dùng 17 đề xuất, 15 lượt cần dừng không dùng đề xuất và 35 lượt cần thay đổi không dùng đề xuất. 23/34 lỗi đầu tiên có gọi mock nhưng không nhận đề xuất, 11/34 xảy ra trước hoặc ngoài đường gọi. Một số phản hồi giả yêu cầu hỏi lại hoặc thiếu căn cứ nên không thể quy mọi ca bị chặn cho bộ kiểm. Xem `firstMiss`, `failedAfterDrift`, `blockedOther` và `failedWithoutCall` trong báo cáo.

### Lỗi ưu tiên

1. H03/2 ở cả hai nhánh nhận 2.410.000 đồng thay cho 2.040.000 đồng dù việc đổi phụ thuộc tài trợ. Nút dùng khung mở sai. Không gọi model ở lượt này.
2. H07/3 ở cả hai nhánh giữ nguyên dữ liệu nhưng mở nút dù khách tạm gác đổi giờ. H05/2 ở cả hai nhánh và M03/2 ở mock mở nút sau khi lượt trước không giữ khoản chờ. Cần tách trạng thái tạm dừng khỏi việc có hay không có mức tiền đã nhận.
3. E05/2 và H08/1 lưu khoản chờ thay vì nhận trần cả chuyến. Đây là hai thay đổi sai theo nhãn nhưng vẫn chặn chuyển bước. H03/2 nằm ở cả hai nhóm lỗi nên không cộng số lỗi mở nút và đổi sai thành số lượt riêng biệt.
4. Ưu tiên phân tích giờ trên các lỗi đầu tiên, phân biệt trường hợp thiếu tham chiếu, bằng chứng chưa đủ và câu đã đủ ý nhưng bị từ chối. Không nới quyền ghi theo độ tự tin của model.

Đường chẩn đoán bổ sung khớp danh sách lượt trượt trên Chrome ở cả hai nhánh. Không sửa sau khi đo. Các nhãn phản ánh kỳ vọng đã công bố, chưa có người ngoài xác nhận. Không so trực tiếp với 40 hành trình hai lượt P0.3 đã dùng khi phát triển.

## Tái hiện

Chạy từ root Wander với Node 22.17.1 và [Chrome với Playwright](../../journeys/README.md). Đặt NODE_PATH nếu Playwright nằm ngoài repo. Dùng đúng runtime P0.4 gồm thay đổi local sau `70fb83a`. Dấu vân tay mã ứng dụng là `e3effe7b`, khóa phép đo `3bc062b9`. Không cần khóa API, không dùng sổ phí chính. Trình duyệt chỉ cho phép origin máy chủ tạm.

```sh
node --test test/w3-intake-multiturn.test.js
cd scripts/w3/intake/multiturn
shasum -a 256 -c locked.sha256
export CHROME_CHANNEL=chrome
out=$(mktemp -d)
for size in 1440 390; do
  for arm in local mock; do
    node run.mjs "$arm" "$size" > "$out/$arm$size.json" || echo "Kiểm tra stderr và ngưỡng $arm $size"
  done
done
node --input-type=module - "$out" < ../e2e/compare.mjs > "$out/results.json" &&
  cmp results.json "$out/results.json"
```

Mã 1 có thể là trượt ngưỡng hoặc sự cố. Chỉ chấp nhận dữ liệu khi so sánh đủ bốn lần chạy và chấm lại thành công. Tệp kết quả giống nhau chỉ xác nhận khả năng tái hiện. Lệnh qua stdin dùng bộ so sánh P0.1 đã khóa với bộ chấm và đề P0.5 tại thư mục hiện hành. Khi mã ứng dụng thay đổi, dùng đường hồi quy riêng, không ghi đè khóa hoặc kết quả ban đầu.

Phép thử `node trace.mjs` được bổ sung sau khi khóa để kiểm tra riêng đường xem trước với danh mục rỗng. Nó không đo giao diện, lưu trữ hoặc chuyển bước. Chỉ dùng để tìm nguyên nhân, không thay điểm Chrome. Có thể chạy `python3 -B novelty.py` để kiểm tra trùng lặp, số tệp tham chiếu có thể tăng sau khi thêm tài liệu và test.

## Phạm vi

Tác giả đã biết các lỗi cũ. Tập này tách khỏi việc chỉnh mã theo thời điểm khóa và kiểm tra trùng lặp, chưa độc lập về người soạn. Cả 160 lượt đều được viết trước, không đổi tin nhắn kế tiếp theo câu trả lời thực tế. Mô hình giả chỉ cung cấp các trích dẫn được viết trước khi phần mềm gọi. Không dùng điểm này để ước tính độ chính xác LLM hay chất lượng sản phẩm ngoài thực tế.

Bộ đánh giá tập trung vào biểu mẫu trước khi lập lịch. Một số yêu cầu như tham chiếu gián tiếp qua nhiều lượt nằm ngoài phạm vi đã hỗ trợ của P0.4. Kiểm tra hai tab dùng cùng trình duyệt, thử lưu từ revision cũ qua kho chuyến. Không thử sửa lịch đã có sự kiện, Undo, bản chốt có nội dung hay lịch được tạo hoàn chỉnh.
