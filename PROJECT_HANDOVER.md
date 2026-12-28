# NonLa · Bàn giao hiện tại

<a id="start"></a>
**28/12/2026 · W3 Recovery đang mở.** Mục tiêu MVP là giúp khách tự tạo, chỉnh sửa và mở lại chuyến Hà Nội bằng hội thoại. **P0.6 chưa đạt ngưỡng 36/40 hội thoại nhiều lượt.** Chưa có mẫu người dùng độc lập. Parser tích hợp mặc định tắt. W3 chưa nghiệm thu.

## Bắt đầu tại đây

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), [kiến trúc](docs/architecture.md), [checklist](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1) và [kế hoạch W3](https://app.notion.com/p/442acf4c099e81059dd3eb201ffef8ed). Chỉ mở báo cáo chuyên đề khi cần.
2. Xác minh repo, nhánh, HEAD, diff, staged và tệp mới. Sao lưu trước khi sửa. Nếu thiếu thay đổi local, tìm đúng bản làm việc trước khi chạy. Không tạo lại khóa để bỏ qua sai lệch.
3. Dùng Node 22.17.1, npm 10.9.2. Đọc [kết quả và cách chạy P0.6](scripts/w3/intake/safety/README.md) rồi kiểm [hồi quy](docs/testing.md). CLI pilot cũ chỉ khớp runtime tại SHA cũ. Không đổi khóa.

| Repo | Nhánh và SHA mã đã kiểm | Trạng thái |
|---|---|---|
| Wander | `handoff/w3-x08-20261226` · `10776b9a725ccf2678dbd32509a75eda6efff71d` | [Draft PR #2](https://github.com/thinhducdepzai-dev/NonLaWander/pull/2). Commit tài liệu và báo cáo đi sau mã. Xác minh HEAD, remote và CI của đúng SHA trước khi tiếp tục. |
| Discovery | `main` · `dff8d63193cace0247c557d809f79b0404f6b89d` | Giữ nguyên tệp bàn giao Devin và `output/` ngoài Git. Chỉ sửa khi được giao. |

<a id="w3"></a>
## Bằng chứng và giới hạn

Runtime P0.6 `4ddf8a82`. Mốc Git `3b18f1b` chứa runtime P0.4 `e3effe7b` và bộ P0.5 khóa `3bc062b9`. Runtime và khóa là tiền tố SHA-256, khác Git SHA. Giữ nguyên ba đề. Tất cả phép đo lại là hồi quy trên đề đã biết.

| Phép đo | Kết quả gần nhất |
|---|---|
| [40 câu đơn tự soạn](scripts/w3/intake/pilot/RESULTS.md) | **21/40**. Đúng 8/15 đổi giờ, 3/15 phạm vi tiền, 10/10 cần dừng. Cả 19 lỗi giữ nguyên bản xem trước. Chỉ 11/30 yêu cầu thay đổi thành công. |
| Kỹ thuật offline P0.6 | 102/102 tập trung, `npm test` 586/586. Kiểm riêng Undo với sự kiện đã chốt qua tải lại kho, chặn duyệt cũ, sai chuyến và phát lại. |
| [P0.5 lần đầu](scripts/w3/intake/multiturn/README.md) | Local 2/40 và 53/160 lượt. Mock 6/40 và 73/160 lượt. 3 thay đổi sai mỗi nhánh. Nút mở sai 3 lượt local và 4 lượt mock. |
| [P0.6 trên bộ P0.5](scripts/w3/intake/safety/README.md) | Local 4/40, 70/160 lượt. Mock 16/40, 109/160 lượt. Hai kích thước khớp. Mỗi nhánh chặn 10/10 bản cũ, không thấy đổi sai hoặc mở nút sai. Bốn điểm chặn ưu tiên đúng. Chỉ mock đi hết cả H03, H07, H05, M03. |
| [Hồi quy P0.1 và P0.3](scripts/w3/intake/safety/README.md) | Không mất lượt cũ. Local 6/24 và 20/40. Mock 24/24 và 40/40. Không gộp với bộ P0.5. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Thứ tự tiếp tục

1. P0.7 đề xuất đo riêng lỗi kiểm chứng bằng [34 lần trượt đầu](scripts/w3/intake/safety/FIRST-MISS.md) và các lượt còn lại. Tách câu rút điều kiện, đích tương đối và bổ nghĩa chưa kiểm chứng. Giữ quyền trong code. Thử schema trích dẫn theo mệnh đề ở chế độ chỉ đọc, thêm cặp phản chứng trước khi mở rộng. Không sửa theo câu đề. Kiểm thêm lượt nhập ngày kèm tiền và mệnh đề lồng nhau.
2. Thu câu từ năm người chưa xem đề theo [phiếu](scripts/w3/intake/pilot/PARTICIPANT.md) và [quy trình ẩn danh](scripts/w3/intake/pilot/RUBRIC.md). Chưa thu mẫu. Chỉ chấm offline, không đưa câu khách vào Git hoặc API.
3. [Pilot intake](scripts/w3/intake/pilot/RESULTS.md) đã hết 12 lượt Low/900, 0,014266 USD. Sổ khi đó còn 43,240313 USD sau dự phòng 1,212150 USD. Khung mới đạt 8/8 giả lập chỉ đọc. Không gửi lại. [Pilot tiếp theo](scripts/w3/intake/safety/README.md) cần SHA sạch đã qua CI, kiểm giá và ngân sách chung 45 USD, duyệt riêng. Vòng P0.6 tốn 0 USD.
4. Chỉ đóng W3 khi có bằng chứng độc lập và live theo checklist. Ý định, tham chiếu và nguồn từng chỉ số ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hay bịa nguồn. Pilot nhỏ chưa đủ nghiệm thu.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Tách người chịu chi với thời hạn. Không tự nhân tiền theo ngày. Giữ khoản chờ khi chỉ đổi giờ. [Cổng dùng khung](public/intake-policy.js) chặn nếu có khoản chờ hoặc hoãn giờ, hoãn tiền dù cờ sẵn sàng bật. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

<a id="mvp"></a>
## Lời nhắn khi cần chuyển chat

> Tiếp tục W3 Recovery P0.7 trên nhánh handoff trong bảng. Đọc từ đầu PROJECT_HANDOVER.md và các tài liệu bắt buộc, kiểm Git, CI và giữ mọi thay đổi local. Bắt đầu từ báo cáo safety và FIRST-MISS, phân loại các lượt còn sai bằng phản chứng mới trước khi mở rộng schema. Kiểm lại 24/40/40 offline, quyền chuyển, duyệt cũ, bản chốt có sự kiện và Undo. Không sửa khóa, không chạy API thật, không tự commit, push, merge hoặc deploy.

## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
