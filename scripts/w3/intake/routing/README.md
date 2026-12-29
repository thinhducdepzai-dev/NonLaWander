# P0.9 · Vai trò ngữ nghĩa và độ phủ định tuyến

29/12/2026 · Nhánh `handoff/w3-x08-20261226`, Git nền `32c739d4197caf9a4d74973e333604a94080a8a8`. Runtime P0.8 `4f059992` → [P0.9](runtime.sha256) `6cf33392`. Đây là tiền tố SHA-256 của mã ứng dụng. Thay đổi chỉ có ở local. Không gọi model, không ghi sổ chính, chi phí 0 USD.

## Kết quả và quyết định

1. Đã tái lập hai báo cáo [P0.8](../validation/README.md) và giữ nguyên khóa. Kiểm lại cả bản sao P0.8 trước khi sửa. [Trình phát lại](replay.mjs) kiểm hash của từng khóa và mọi tệp trong khóa. Chỉ thay đường dẫn mã băm ứng dụng trong bộ nhớ.
2. Bỏ dấu làm “chừa” trùng “chưa” và “mọi người” trùng “mỗi người”. Trước khi sửa, một số câu chưa rõ đơn vị đã mở bước chuyển như mức mỗi người. Giữ nguyên văn NFC khi xác định người chịu chi và phủ định. Khi thiếu dấu ở cụm “moi nguoi”, hỏi lại. Chủ thể tập thể chỉ làm rõ kỳ cho quỹ nhóm nếu đi cùng động từ dùng chung, đối tượng và thời hạn đầy đủ. Phần bổ nghĩa cho từng người không cấp quyền đổi đơn vị.
3. [Bộ kiểm thử nghiệm](shadow.mjs) tận dụng schema mệnh đề đã có. Thử tiếp nhận một khoản mới kèm thời hạn rõ ràng trong cùng mệnh đề. Kiểm từng trích dẫn, tính lại lượng tiền, đối chiếu với quyết định local và giữ mức theo ngày ở trạng thái chờ. Không đưa vào ứng dụng. Không gọi model cho giá mới. Chưa có ngày thì ghi nhận thiếu ngữ cảnh, không cho chuyển. Không hỗ trợ tự lưu tiền khi chưa có khung.
4. [Phép đo](measure.mjs) tách tuyến đề xuất, độ đúng cấu trúc, độ khớp trích dẫn, quyết định trên nhãn tham chiếu, trạng thái và cổng dùng khung. Để trống chỉ số model khi không có phản hồi. [Truy dấu](trace.json) cố tình lặp đề xuất của câu khẳng định cho câu có điều kiện. Bộ kiểm từ chối đủ tám đề xuất thiếu bằng chứng trong tám biến thể cần giữ. T3+ cần model để nhận giờ địa phương. Việc nhận T1+, Q2+, S2+ vẫn dựa một phần vào từ vựng có kiểm tra vai trò, chưa chứng minh hiểu cách nói ngoài tập.
5. Đã chuẩn bị [phiếu độc lập](PARTICIPANT.md) và [trình chấm](reader.mjs). Hiện có 0/5 người, 0/40 câu. Chưa được phép liên hệ hoặc gửi câu cho bên khác.
6. Đã tạo [kế hoạch pilot](dry.json) chỉ đọc bằng transport giả và SQLite trong bộ nhớ. Chưa đề xuất chạy đủ 12 lượt vì cần quyết định lại tiêu chí so sánh và khắc phục từ chối nhầm trước.

## Bằng chứng offline

[Hồi quy hàm xem trước](replay.json) dùng lại đề đã biết. Các hội thoại bắt đầu sau khi có ngày, giờ và số người. Nhánh mock chỉ nhận trích dẫn đã soạn khi hệ thống chọn gọi.

| Bộ | Local P0.8 → P0.9 | Có mock P0.8 → P0.9 | Ghi chú |
|---|---:|---:|---|
| P0.7 · 12 cặp hai lượt | 18 → 18/24 | 24 → 24/24 | Mở đầu 12/12. Cả cặp 6/12 và 12/12 |
| P0.8 · 8 cặp một lượt | 12 → 15/16 | 13 → 16/16 | Cả hai giữ 8/8. Lượt gọi mock 7 → 5 |

| Chrome trên đề cũ | Local | Có mock |
|---|---:|---:|
| [P0.1](regression.json) | 6/24, 22/48 lượt | 24/24, 48/48 lượt |
| [P0.3](recovery.json) | 20/40, 48/80 lượt | 40/40, 80/80 lượt |
| [P0.5](safety.json) | 5/40, 76/160 lượt | 40/40, 160/160 lượt |

Hai chiều rộng 1440 và 390 px khớp từng lượt. Ba báo cáo trùng P0.8 sau khi loại trường mã băm ứng dụng. Chỉ nhánh mock đạt ngưỡng. P0.5 chặn 10/10 lần lưu từ tab cũ mỗi nhánh. Trong 36 ca cần chuyển giới hạn, local chuyển đúng 8, mock chuyển đúng 36. Không thấy ghi sai, đổi khung sai hay mở bước sai.

163/163 test tập trung, 647/647 toàn Wander. Kho thử riêng xác minh duyệt đúng nháp, ngăn phát lại, bảo toàn sự kiện đã chốt qua tải lại và Undo. Bản chốt ở các bài Chrome tạo chuyến còn trống.

### Tám đầu vào thăm dò sau khi cố định runtime

[Đề giả lập](pilot.json) · [Nhãn tách riêng](gold.json) · [Khóa](pilot.sha256) · [Chẩn đoán](dry.json)

Đề do người phát triển soạn, gồm bốn thay đổi và bốn yêu cầu cần giữ. So với 830 câu tham chiếu trước và các câu đứng trước trong bộ, độ tương đồng theo từ tối đa 0,778 dùng chuẩn hóa của [vòng 3](../../round3/novelty.py). Không trùng nguyên câu đã chuẩn hóa trong 279 tệp kiểm tra ngoài thư mục này. Chưa phải mẫu người thật.

| Tầng đo | Kết quả | Diễn giải |
|---|---:|---|
| Ứng dụng với mock luôn hỏi lại | 6/8 | 2/4 thay đổi, 4/4 giữ. D1, P1 chưa đạt cả trạng thái và cổng chuyển |
| Số câu đi tới tuyến model hiện tại | 3/8 | D1, D2, P1. P2 bị chặn cục bộ. A1–A4 là khoản mới |
| Chọn lĩnh vực thử nghiệm | 8/8 | Hai giờ, hai kỳ, bốn khoản mới. Chưa đo model phân loại |
| Kiểm đề xuất do người phát triển gán | 7/8 | 3/4 thay đổi, 4/4 giữ. D1 bị bác cả khi đã có trích dẫn đúng |
| LLM thật | Chưa đo | Không suy tỷ lệ trích đúng từ các số trên |

D1 có lệnh giờ hợp lệ khi kiểm riêng. Ghép với sở thích có chủ thể gia đình thì không nhận ra vai trò của vế phụ. P1 qua bộ kiểm với trích dẫn đúng cho kỳ, còn ứng dụng với model luôn hỏi lại giữ nguyên khung. Tăng reasoning chưa giải quyết được D1. Không sửa parser sau khi xem hai lỗi này.

## Quy trình thử độc lập

Chỉ đưa [phiếu](PARTICIPANT.md) cho năm người chưa xem đề hoặc đáp án, có đồng ý và không gợi cách dùng từ. Mỗi người trả lời tám tình huống riêng biệt. Người phụ trách loại thông tin cá nhân và rà từng câu với người chấm thứ hai trước khi xem kết quả. Nếu lời đáp đổi ý nghĩa so với tình huống, ghi nhận bất đồng trước khi đo. Không âm thầm thay câu. Chưa đủ bộ thì chưa công bố tỷ lệ.

Đầu vào stdin là một mảng JSON gồm năm mảng, mỗi mảng gồm tám chuỗi theo thứ tự phiếu. Không dán câu vào dòng lệnh, không lưu trong Git. Bộ lọc kỹ thuật chỉ loại một số định dạng nhạy cảm, vẫn phải ẩn danh thủ công. Câu trùng được tính trong mẫu và báo số câu phân biệt. Trình chấm dùng đúng khung giả lập, trả lời hỏi lại khi đến tuyến model và chỉ in số đếm. Không gộp kết quả với pilot hoặc chấm chất lượng câu trả lời bằng chỉ số trạng thái.

## Pilot dự kiến và giới hạn

- Bốn câu về giờ và kỳ đi qua cả hợp đồng hiện tại và hợp đồng mệnh đề, thứ tự xen kẽ. Bốn câu có số tiền mới chỉ dùng hợp đồng mệnh đề. Chỉ so hai hợp đồng trên bốn cặp cùng đầu vào. P2 chỉ phù hợp đối chứng bộ phân tích vì không được định tuyến trong ứng dụng. Ưu tiên chốt mục tiêu trước khi duyệt, không gọi model cho P2 nếu đo luồng thực tế.
- [dry.mjs](dry.mjs) bắt phần thân yêu cầu bằng hàm giả thay cho mạng. Không có chế độ live. Khóa nhãn, đầu vào, trình chấm, mã ứng dụng và dấu vân tay của 12 thân yêu cầu. Không gửi nhãn. Khung mới không đưa lịch sử thật, số tiền đã lưu, ID thật hay quyền ghi vào yêu cầu. Phép thử không xác minh nhà cung cấp chấp nhận schema.
- Theo cấu hình repo, dự kiến GPT-5.4 mini Low/900, 0 retry. Đề xuất trần 0,70 USD nằm trong 45 USD chung. Mức giữ chỗ hiện có trong mã là 606.075 micro-USD mỗi lần. Đây không phải giá thực trả hay báo giá đã kiểm. Chỉ chạy tuần tự, sau khi quyết toán mới xem còn đủ giữ chỗ lượt tiếp theo không. Dừng khi phí chưa rõ, dữ liệu sai phạm vi hoặc phát hiện cho phép sai.
- Cần checkout sạch đã qua CI, xác minh model và giá hiện hành, số dư và dự phòng chung, kiểm đường ghi sổ cho phép thử mới rồi xin duyệt. Mọi thay đổi bộ đo cần phiên bản mới. Không tái sử dụng quyền hoặc CLI cũ.

## Tái lập

Node 22.17.1 và npm 10.9.2. Chạy từ gốc Wander.

```sh
node --test test/*intake*.test.js test/agent-execution.test.js
npm test
cd scripts/w3/intake/routing
out=$(mktemp -d)
shasum -a 256 -c pilot.sha256
node replay.mjs > "$out/replay.json" && cmp "$out/replay.json" replay.json
node trace.mjs > "$out/trace.json" && cmp "$out/trace.json" trace.json
node dry.mjs > "$out/dry.json" && cmp "$out/dry.json" dry.json
```

Chạy Chrome theo [quy trình P0.6](../safety/README.md#tái-lập-offline), đổi đích so sánh thành `../routing/$dir.json`. Nhánh local trả mã 1 khi trượt ngưỡng. Cần đủ tệp JSON của cả hai kích thước và chạy trình đối chiếu thành công.
