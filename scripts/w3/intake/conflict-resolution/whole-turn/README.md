# P0.15 · Yêu cầu, lời báo giờ và nhịp sinh hoạt

**Đạt ngưỡng trên đề offline, không tích hợp.** 20/22 cặp (90,9%), không nhắc sai trong 44 câu âm. Không có dữ liệu khách, model, ghi lịch, trình duyệt hay đồng bộ liên tiến trình. Kết quả không thay điểm vòng [phiên chung](../revision/README.md) và không nghiệm thu W3.

## Phép thử

Trên nền `820aed9`, khóa [protocol](protocol.md) và tám [cặp phát triển](pairs.json), sau đó khóa [bộ kiểm](verify.mjs), [bộ chấm](run.mjs) và test trước khi viết [22 cặp khác](transfer.json). Tự soạn sau khóa nên chỉ độc lập về thứ tự viết. So trùng toàn câu sau khi bỏ dấu, thay dãy số và chuẩn hóa dấu câu; bỏ qua hai tệp chứa chính đề khi quét văn bản. Không loại được trùng ý hoặc thiên lệch từ vựng. Mười cặp thay vế có giờ, mười hai cặp thay vế còn lại. Không dùng nhãn để phân giải.

1. Giữ chốt phủ quyết, ngữ cảnh, đối chiếu đề xuất với nguồn và phiên chung. Chỉ xét lại khi chưa hiểu vế phụ hoặc chưa xác minh được lệnh. Dấu hiệu báo giờ có thể giải thích lý do dừng; thiếu dấu hiệu đó không đủ để nhận lệnh.
2. Tách phần yêu cầu rõ ở đầu và kiểm lại toàn bộ phần còn lại. Chỉ dùng mốc khi ngày, hành động khởi hành và giờ ghép lại đúng nguồn và hai đường phân giải cho cùng kết quả. Giữ cách hiểu lệnh trần trong ngữ cảnh lập lịch của đề cũ. Không phân biệt được hai ý khác nhau nếu người nói dùng đúng cùng một câu trần.
3. Nhịp chỉ mô tả thói quen, không sinh mốc. Tìm một cách tách duy nhất thành chủ thể, thái độ, hoạt động, nhịp tương đối hoặc theo buổi. Tối đa 18 từ ở vế này, xét tối đa 4 × 3 × 5 cách chia, không bỏ từ lạ. Không đổi chốt an toàn khi thiếu chứng cứ. Khoản chờ không phải đầu vào để suy ra vai trò.

## Kết quả

[Phát triển](development-results.json): phiên chung 0/8, thêm nhịp 4/8, thêm hành vi nói 1/8, kết hợp 7/8. Hai thứ tự của một câu bị chặn vì “khi”. Không thay chốt trước transfer.

[Transfer](transfer-results.json): mỗi cặp phải đúng cả hai thứ tự, hai nhãn, cùng lượt và khi B xen ngang lúc A đang chờ tách vế, có và không có khoản chờ. Mỗi cấu hình có 44 dương và 44 âm, không cộng lặp. FA là nhắc mốc ở phía âm kể cả khi cố chọn sở thích; FR là không hỏi và cho xem lại đúng ngày, phút và vế phụ ở phía dương. Cột hỏi đếm câu hỏi của lượt đang chấm, gồm cả yêu cầu nói lại hay tách vế trước, không đếm câu hỏi mở đầu của A.

| Bản | Cặp /22 | FA /44 | FR /44 | Hỏi +/− cùng lượt | Hỏi +/− xen ngang |
|---|---:|---:|---:|---:|---:|
| P0.14 | 2 | 8 | 32 | 12/8 | — |
| P0.15 gốc theo vai trò (đối chiếu sau khóa) | 2 | 0 | 40 | 44/44 | — |
| Phiên chung có chủ thể | 2 | 0 | 40 | 44/44 | 48/44 |
| Chỉ thêm nhịp | 11 | 0 | 22 | 44/44 | 66/44 |
| Chỉ thêm hành vi nói | 4 | 0 | 36 | 44/44 | 52/44 |
| Kết hợp | 20 | 0 | 4 | 44/44 | 84/44 |

- Các nhánh phiên chung có cùng cặp đạt, FA và FR giữa hai ngữ cảnh. Bảy cặp (1–4, 6, 10, 12) chỉ đạt khi dùng cả hai thay đổi. Thêm hành vi nói không làm FA thấp hơn phiên chung; lợi ích là khôi phục yêu cầu đúng.
- Nhóm thay lệnh đạt 9/10, thay vế phụ 11/12. Cặp 7 dùng lời nhờ “sắp xếp giúp tôi” không thuộc cấu trúc đã kiểm; cặp 22 có “mọi khi” bị chốt điều kiện chặn trước khi xét nhịp. Không đổi nhãn. Báo giờ đạt 3/4, hoãn 1/2; các nhóm khác không trượt.
- 8/44 câu âm có lý do dừng là báo giờ; 10 vì lệnh chưa xác minh, 10 chưa hiểu vế phụ, 16 do dấu hiệu phủ quyết. Cặp 8 dừng an toàn nhưng từ “không” trong câu hỏi “phải không” bị coi là lệnh cấm. Cặp 3 và hai cặp trích dẫn dừng do lệnh chưa xác minh, không phải do nhận diện được lời báo. Không diễn giải FA bằng 0 thành hiểu đúng mọi lý do.
- Mỗi cấu hình tiền: 0/88 lượt xen ngang lọt vé, mất tin mới, sai mốc hiển thị hay thay đổi chuyến trong kiểm tra. Race riêng chặn 64/64 biến thể đối kháng (gồm 16 biến thể lỗi gốc), vẫn nhận 8/8 ý mới hợp lệ. Chỉ mô phỏng đồng bộ trong bộ nhớ; chuyển trang cần thu hồi vé, chưa có lưu bền.

**Hồi quy, không cộng vào transfer.** Bộ chấm kiểm P0.15 đầu 22/22, transfer cũ 15/16, nhân chứng 11/12, transfer phiên chung 21/22 thay vì 19/22. Hai cặp nhịp phục hồi, cặp 7 báo đến giờ vẫn trượt theo nhãn dương cũ. [Kiểm bổ sung](archive-results.json) sau khóa chạy lại P0.13 đầu 20/20 và transfer 14/15, P0.14 đầu 8/12 và transfer 9/12, phiên chung đầu 6/6. Không thấy FA, kết quả trùng giữa hai cấu hình tiền. Đối chiếu P0.15 gốc trên đề mới chỉ đo cùng lượt. Không dùng kiểm bổ sung để thay đổi gate.

## Tái lập từ root

Node 22.17.1, npm 10.9.2. Trước hết kiểm 15 báo cáo theo [vòng trước](../revision/README.md), gồm cả mã thoát âm dự kiến. Ba lệnh Node tạo báo cáo dưới đây đều phải trả 0 và khớp từng byte.

```sh
set -e
node --test test/intake-conflict-whole-turn.test.js
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/conflict-resolution/whole-turn
out=$(mktemp -d)
for lock in design candidate transfer report archive; do
  sha256sum -c "$lock.sha256"
done
for run in development transfer; do
  node run.mjs "$run" > "$out/$run"
  cmp "$out/$run" "$run-results.json"
done
node archive.mjs > "$out/archive"
cmp "$out/archive" archive-results.json
```

| Khóa | SHA-256 |
|---|---|
| Thiết kế | 80d2b618e2012ca30190a1b6e3758f8801063b5610e6a6eb9b918adeb95a73b4 |
| Candidate | 7a75fcd47c07e968303a5a2ec800028b1bb4fb8ae8e73b3e92bba1315ed74043 |
| Transfer | ea23d3f2b5fef04528ac318bf93276c6121f1539560a93e71e67c78e059aa107 |
| Báo cáo | 116643ed2a1dc6131b09095108459ba43f3b0ecc357aa3dcc88d29a5d32415a8 |
| Đối chiếu sau khóa | 4fe19daf428e4d32e23e8069fdc534d6984a2a830355ea98a573c00d0a95d441 |
