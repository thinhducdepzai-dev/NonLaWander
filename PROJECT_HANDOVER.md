# NonLa · Bàn giao hiện tại

<a id="start"></a>
**28/12/2026 · W3 Recovery đang mở.** Mục tiêu MVP là giúp khách tự tạo, chỉnh sửa và mở lại chuyến Hà Nội bằng hội thoại. **P0.5 trượt đánh giá mới trên mã P0.4.** H03/2 nhận ngân sách chưa đủ điều kiện. H07/3 mở nút khi khách hoãn. Chưa có mẫu người dùng độc lập. Parser tích hợp mặc định tắt. W3 chưa nghiệm thu.

## Bắt đầu tại đây

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), [kiến trúc](docs/architecture.md), [checklist](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1) và [kế hoạch W3](https://app.notion.com/p/442acf4c099e81059dd3eb201ffef8ed). Chỉ mở báo cáo chuyên đề khi cần.
2. Xác minh repo, nhánh, HEAD, diff, staged và tệp mới. Sao lưu trước khi sửa. Nếu thiếu thay đổi local, tìm đúng bản làm việc trước khi chạy. Không tạo lại khóa để bỏ qua sai lệch.
3. Dùng Node 22.17.1, npm 10.9.2. Đọc [điểm P0.5 và cách chạy](scripts/w3/intake/multiturn/README.md) rồi kiểm [hồi quy](docs/testing.md). CLI pilot cũ chỉ khớp runtime tại SHA cũ. Không đổi khóa.

| Repo | Nhánh và HEAD đã kiểm tại máy | Trạng thái |
|---|---|---|
| Wander | `handoff/w3-x08-20261226` · `70fb83ac7009ba063913db1696f26eae8e7cb646` | [Draft PR #2](https://github.com/thinhducdepzai-dev/NonLaWander/pull/2). [CI đạt](https://github.com/thinhducdepzai-dev/NonLaWander/actions/runs/52242928069). P0 đến P0.5 còn local, chưa có CI cho các thay đổi này. |
| Discovery | `main` · `dff8d63193cace0247c557d809f79b0404f6b89d` | Giữ nguyên tệp bàn giao Devin và `output/` ngoài Git. Chỉ sửa khi được giao. |

<a id="w3"></a>
## Bằng chứng và giới hạn

Runtime local `e3effe7b`. Mã ứng dụng pilot `a50cbdc4` và [mã yêu cầu](scripts/w3/intake/pilot/manifest.sha256) `a58d392c` là tiền tố SHA-256, khác Git SHA. Các tập dưới đây có mục đích riêng, không cộng điểm.

| Phép đo | Kết quả gần nhất |
|---|---|
| [40 câu đơn tự soạn](scripts/w3/intake/pilot/RESULTS.md) | **21/40**. Đúng 8/15 đổi giờ, 3/15 phạm vi tiền, 10/10 cần dừng. Cả 19 lỗi giữ nguyên bản xem trước. Chỉ 11/30 yêu cầu thay đổi thành công. |
| [Hồi quy Demo trên Chrome](scripts/w3/intake/RESULTS.md) | Vòng 2 đạt 40/40, vòng 3 đạt 39/40, ghi và Undo 9/9 ở vòng 3. Khởi tạo chuyến 12/12, câu bổ sung 11/16. X06 vẫn hỏi phạm vi tiền nhóm dù nhãn cũ kỳ vọng toàn chuyến. |
| Kỹ thuật offline | `npm test` 573/573, gồm 5 test bộ chấm P0.5. Chrome qua 12/12 hành trình intake, 22/22 lượt. Chưa có câu khách. |
| [P0.5 nhiều lượt](scripts/w3/intake/multiturn/README.md) | Khóa `3bc062b9`. 40 chuyến mới, 3–5 lượt. Local 2/40, 53/160 lượt. Mock 6/40, 73/160 lượt. Hai kích thước khớp, mỗi nhánh chặn 10/10 revision cũ, không phát hiện ghi lịch sai. Có lỗi xem trước. |
| [Hồi quy P0.4](scripts/w3/intake/recovery/README.md) | Đề đã biết gồm bộ 24 và 40 hai lượt. Local 6/24 và 20/40. Mock 24/24 và 40/40. Khác đề P0.5. |
| [P0 tích hợp](docs/architecture.md) | M01, H01, E06, M06, H06 đạt 5/5 trên Chrome 1440 và 390 px với phản hồi tự dựng. M06 vẫn chờ tổng. Chưa đo độ chính xác của LLM qua đường mới. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Thứ tự tiếp tục

1. P0.5 chỉ đo, chưa sửa parser. Đề xuất xử lý H03/2, H07/3, H05/2 và M03/2 trước pilot. Trong 34 lỗi đầu tiên ở mock có 20 lỗi giờ, 12 tiền, 2 cần dừng. Tách lỗi định tuyến, trích dẫn và kiểm chứng. Giữ nguyên ba khóa, dùng bộ chạy hồi quy riêng khi runtime đổi. Rà soát diff và tách skill, workspace trước khi đề xuất commit.
2. Thu câu từ năm người chưa xem đề theo [phiếu](scripts/w3/intake/pilot/PARTICIPANT.md) và [quy trình ẩn danh](scripts/w3/intake/pilot/RUBRIC.md). Chưa thu mẫu. Chỉ chấm offline, không đưa câu khách vào Git hoặc API.
3. [Pilot intake](scripts/w3/intake/pilot/RESULTS.md) đã hết 12 lượt Low/900, 0,014266 USD. Sổ khi đó còn 43,240313 USD sau dự phòng 1,212150 USD. Khung mới đạt 8/8 giả lập chỉ đọc. Không gửi lại. Lượt thật tiếp theo cần SHA sạch đã qua CI, kiểm ngân sách và duyệt riêng.
4. Chỉ đóng W3 khi có bằng chứng độc lập và live theo checklist. Ý định, tham chiếu và nguồn từng chỉ số ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hay bịa nguồn. Pilot nhỏ chưa đủ nghiệm thu.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Tách người chịu chi với thời hạn. Không tự nhân tiền theo ngày. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

<a id="mvp"></a>
## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
