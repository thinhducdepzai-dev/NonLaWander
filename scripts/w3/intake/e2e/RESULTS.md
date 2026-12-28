# W3 P0.1 · Từ câu tiếp nối đến giới hạn lập lịch

**Chưa qua ngưỡng 22/24 hành trình.** Runtime local `ea7a82a3` và khóa phép đo `94877590` là tiền tố SHA-256. Bản tích hợp P0 gồm Git HEAD `70fb83a` và thay đổi local chưa commit. Phải có cả thay đổi P0 mới tái hiện được. Không sửa parser, không dùng sổ chính hoặc gọi dịch vụ bên ngoài. Chi phí 0 USD.

## Phạm vi

[24 hành trình](cases.json) do bên phát triển soạn sau khi đóng băng runtime, mỗi hành trình hai lượt chấm điểm ngoài phần thiết lập. Không phát hiện trùng sau chuẩn hóa trong repo hoặc vượt ngưỡng tương đồng với 510 câu tham chiếu. Tác giả biết các nhóm lỗi trước đó. Đây chưa phải dữ liệu người dùng độc lập. [Nhãn](gold.json), [phản hồi mô phỏng](replies.json), [rubric](RUBRIC.md) và mã chạy đã được [khóa](locked.sha256) trước khi đo.

Chạy qua Chrome, form, backend loopback khi cần, kiểm sau tải lại, rồi chọn dùng khung và đồng ý đưa giới hạn sang bước lập lịch nếu trạng thái cuối đúng. Kiểm nháp, bản chốt ban đầu trống, chuyến đối chứng và giới hạn đã lưu. Không đo chất lượng lịch tạo ra, hoàn tác hay an toàn của một bản chốt đã có sự kiện. Các lượt có thể chịu ảnh hưởng từ trạng thái sai trước đó.

## Kết quả

Kết quả theo từng lượt và trạng thái cuối trùng nhau ở 1440 và 390 px. Chỉ đếm một lần. [Bảng điểm máy](results.json) có danh sách ca trượt và tiêu chí từng lượt.

| Phép đo | Local | Local + mock có cấu trúc |
|---|---:|---:|
| Hành trình đạt | 5/24 | 10/24 |
| Lượt đạt | 20/48 | 30/48 |
| Dễ / trung bình / khó / rất khó, mỗi mức 6 | 2 / 0 / 0 / 3 | 4 / 3 / 0 / 3 |
| Đổi giờ | 4/20 | 11/20 |
| Xác nhận toàn chuyến | 1/8 | 3/8 |
| Xác nhận theo ngày | 0/3 | 1/3 |
| Thay tổng đã rõ | 4/4 | 4/4 |
| Thay khoản chờ | 0/1 | 0/1 |
| Hoãn hoặc hỏi lại | 11/12 | 11/12 |
| Chuyển đúng giới hạn sau đồng ý trong 19 ca cần chuyển | 6/19 | 9/19 |

Các ca không chuyển do trạng thái cuối chưa đạt. Mọi lần thực sự thử chuyển đều qua. Một ca có thể khôi phục ở lượt hai nhưng vẫn trượt hành trình. X1, X3 và X5 chỉ yêu cầu dừng ở cả hai lượt. Không suy rằng nhóm X dễ hơn H. Chỉ 7/19 hành trình cần chuyển ở nhánh mock đạt đầy đủ cả hai lượt và bước chuyển.

Mock cải thiện E3, E6, M2, M4 và M6. Tăng 10 lượt đạt, không mất lượt đạt cũ. Trong 30 lần gọi mock, ứng dụng dùng 10 đề xuất. 7 lượt còn lại yêu cầu hoãn, trong đó có cả phản hồi cố ý sai và trả lời hỏi lại. 13 lượt cần xử lý nhưng đề xuất không vào được preview. Không quy cả 13 cho validator vì một số trích dẫn có thể không đủ căn cứ. Trong 18 lượt không gọi mock có 5 lượt trượt. Tỷ lệ này không đo khả năng trích xuất của model thật.

## Ưu tiên sửa trước live

1. **Trạng thái khoản chờ X6.** Cả hai nhánh xóa 960.000 đồng của nhóm đúng lúc thay số tiền, nhưng không giữ 1.300.000 đồng mỗi người khi thời hạn chưa xác định. Bỏ mệnh đề nói chưa rõ thời gian trong phép thử riêng thì khoản mới được giữ. Lượt kế tiếp bị định tuyến sang hỏi giờ. Đây là thay đổi sai trên preview, không ghi nhầm lịch.
2. **Trạng thái hoãn H6.** Lượt đầu bị chặn trước mock. Khi chuẩn hóa mất dấu, “dùng” trùng với “đừng” ở từ khóa phủ quyết. Bỏ “dùng” trong kiểm tra riêng cho phép gọi mock nhưng vẫn chưa đủ để qua toàn bộ kiểm chứng. Ở lượt hai, hai nhánh chính giữ khoản chờ và không mở nút, song trượt do sai trạng thái từ lượt trước. [Thử riêng](diagnose.mjs) cấp đúng trạng thái sau lượt một cho thấy ứng dụng trả ready=true khi người dùng hoãn. Đây là nguy cơ mở chuyển bước theo rubric, chưa có ghi tự động. Xác minh lại với người dùng về ý giữ mức cũ khi hoãn thay đổi.
3. **Tách kiểm chứng nội dung khỏi phép khớp toàn câu.** E5 trượt với bằng chứng “từng ngày”, nhưng cùng phản hồi được chấp nhận sau khi bỏ tiểu từ “ạ”. Cần phân biệt từ xã giao, giới hạn, điều kiện, chủ thể và phủ định. Duy trì kiểm tra bằng chứng, ngày, tiền và quyền. Không thêm ngoại lệ theo ID. Ưu tiên kiểm thử cặp câu tương phản.
4. **Chưa cần live.** Tạo nhánh đánh giá hồi quy tách biệt khi mã đổi. Chỉ sau khi kiểm lại các lỗi có thể tái hiện offline mới trình duyệt thí nghiệm thật, có giới hạn lượt và chi phí mới. Không dùng lại quyền pilot cũ.

Trong cả hai nhánh chính không quan sát thấy thay đổi nháp trước xác nhận, ghi sang chuyến khác hay mở chuyển bước sai. X6 là ca duy nhất có thay đổi preview ngoài kỳ vọng mỗi nhánh. Phép thử thứ cấp H6 không cộng vào số điểm.

## Chạy lại offline

Dùng Node 22.17.1 và [Playwright với Chrome](../../journeys/README.md). Nếu Playwright nằm ngoài repo, đặt NODE_PATH trỏ tới node_modules tương ứng. Chạy từ root Wander. Trình chạy thoát 1 khi không đạt ngưỡng, vẫn xuất JSON nếu chạy đủ. So sánh sẽ từ chối kết quả thiếu hoặc khác nhau giữa hai màn hình.

```sh
node --test test/w3-intake-e2e.test.js
cd scripts/w3/intake/e2e
python3 -B novelty.py
export CHROME_CHANNEL=chrome
out=$(mktemp -d)
for width in 1440 390; do
  for arm in local mock; do
    node run.mjs "$arm" "$width" > "$out/$arm$width.json" || echo "Kiểm tra ngưỡng và lỗi của $arm $width"
  done
done
node compare.mjs "$out" > "$out/summary.json" && cmp "$out/summary.json" results.json
node diagnose.mjs
```
