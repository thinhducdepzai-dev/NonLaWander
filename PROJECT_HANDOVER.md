# NonLa · Bàn giao hiện tại

<a id="start"></a>
**29/12/2026 · W3 Recovery đang mở.** Mục tiêu MVP là giúp khách tự tạo, chỉnh sửa và mở lại chuyến Hà Nội bằng hội thoại. **P0.11 local.** D1 qua local. Trong tám câu đã biết, đạt 7/8 khi mock luôn hỏi lại, P1 còn trượt. Chưa thu câu độc lập hoặc gọi live mới. Parser tích hợp mặc định tắt. W3 chưa nghiệm thu.

## Bắt đầu tại đây

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), [kiến trúc](docs/architecture.md), [checklist](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1) và [kế hoạch W3](https://app.notion.com/p/442acf4c099e81059dd3eb201ffef8ed). Chỉ mở báo cáo chuyên đề khi cần.
2. Xác minh repo, nhánh, HEAD, diff, staged và tệp mới. Sao lưu trước khi sửa. Nếu thiếu thay đổi local, tìm đúng bản làm việc trước khi chạy. Không tạo lại khóa để bỏ qua sai lệch.
3. Dùng Node 22.17.1, npm 10.9.2. Đọc [kết quả và cách chạy P0.11](scripts/w3/intake/shared/README.md) rồi kiểm [hồi quy](docs/testing.md). CLI pilot cũ chỉ khớp runtime tại SHA cũ. Không đổi khóa.

| Repo | Nhánh và SHA mã đã kiểm | Trạng thái |
|---|---|---|
| Wander | `handoff/w3-x08-20261226` · `32c739d4197caf9a4d74973e333604a94080a8a8` | [Draft PR #2](https://github.com/thinhducdepzai-dev/NonLaWander/pull/2). [CI đạt tại SHA này](https://github.com/thinhducdepzai-dev/NonLaWander/actions/runs/52342158812). P0.7–P0.11 chưa commit, chưa có CI. Giữ context, validation, routing, boundary, shared và test mới. Tách thay đổi UI/skill đang dở khỏi W3. |
| Discovery | `main` · `dff8d63193cace0247c557d809f79b0404f6b89d` | Giữ nguyên tệp bàn giao Devin và `output/` ngoài Git. Chỉ sửa khi được giao. |

<a id="w3"></a>
## Bằng chứng và giới hạn

Runtime P0.11 `167c6861`, khóa đối chứng `e2555c94`, baseline `b935c1fd`, [khóa báo cáo](scripts/w3/intake/shared/report.sha256) `4610c9a1`. P0.10 có runtime `6cf33392` và báo cáo `e4812994`. Đây là tiền tố SHA-256, khác Git SHA. Giữ nguyên đề, mock, nhãn và khóa. Bộ mới có tổ hợp lặp. Các bộ cũ đều đã được xem khi phát triển.

| Phép đo | Kết quả gần nhất |
|---|---|
| Kiểm thử kỹ thuật | 172/172 tập trung, `npm test` 656/656. Gồm Undo với sự kiện đã chốt qua tải lại, chặn duyệt cũ, sai chuyến và phát lại. |
| [P0.11](scripts/w3/intake/shared/results.json) | 168 đối chứng, local 118 → 168, mock 121 → 168. Năm đề xuất sai từng đổi preview đều bị chặn. 192 tổ hợp P0.10 với mock hỏi lại, đổi đúng 64/96 và giữ 96/96. Vẫn trượt 32/32 nhóm diễn đạt lạ. |
| [Hồi quy hội thoại](scripts/w3/intake/shared/README.md) | Chrome 1440 và 390 px khớp. Local 6/24, 25/40, 9/40, cả ba dưới ngưỡng. Mock 24/24, 40/40, 40/40 với 134 lần gọi giả, trước đó 150. Không mở sai. Dùng `gate.mjs` theo từng bộ vì mã thoát của runner hai lượt dùng chung ngưỡng 22. 31 hành trình nhiều lượt local trượt lần đầu ở 24 yêu cầu giờ và 7 yêu cầu kỳ. |
| Hồi quy hẹp | P0.7 đạt 19/24 local và 24/24 mock. P0.8 đạt 15/16 local và 16/16 mock. [40 câu đơn](scripts/w3/intake/pilot/RESULTS.md) vẫn 21/40 local, gồm 8/15 giờ, 3/15 kỳ và 10/10 cần dừng. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Thứ tự tiếp tục

1. Giữ [P0.11](scripts/w3/intake/shared/README.md). Thu 5 bộ [phiếu](scripts/w3/intake/routing/PARTICIPANT.md) tự nguyện theo [quy trình](scripts/w3/intake/routing/README.md#quy-trình-thử-độc-lập), hiện 0/40 câu. Chấm offline trước khi phát triển theo lỗi, không đưa phản hồi vào Git hoặc API.
2. Đo lợi ích của từng lần định tuyến. Tách yêu cầu có thể giải quyết bằng đề xuất có căn cứ khỏi ca cần hỏi lại hoặc giữ nguyên. Ưu tiên thời hạn quỹ nhóm đang chờ (P1), câu có điều kiện (D2) và 32 tổ hợp ngoài ngữ pháp. Không sửa theo từng câu. Cần giữ được các lượt đổi ngày khác, hủy và rút điều kiện đúng chủ đề.
3. Rà riêng thay đổi W3, xin duyệt commit/push rồi kiểm CI. Kế hoạch 6 lượt P0.10 đã lỗi thời vì D1 không còn gọi model. Nếu cần so hai hợp đồng trên D2 và P1, khóa lại yêu cầu và kiểm giá, sổ, dự phòng 1,212150 USD, trần chung 45 USD trước khi xin duyệt. CLI cũ đã hết quyền. P0.11 tốn 0 USD.
4. Chỉ đóng W3 khi có bằng chứng độc lập và live theo checklist. Ý định, tham chiếu và nguồn từng chỉ số ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hay bịa nguồn. Pilot nhỏ chưa đủ nghiệm thu.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Sở thích giờ đi chỉ được phản hồi, không lưu thành ràng buộc. Kiểm cả phần dẫn và phần sau khoản tiền. Giữ dấu khi kiểm phủ định và người chịu chi. Tách người chịu chi với thời hạn. Schema mệnh đề chỉ thử offline, ứng dụng không gửi khoản mới đến model. Không tự nhân tiền theo ngày. Giữ khoản chờ khi chỉ đổi giờ. Mốc ngày gắn chuyến, phiên bản và giờ, chỉ dùng cho lượt liền sau. Rút điều kiện phải đúng chủ đề, ngày và giờ. [Cổng dùng khung](public/intake-policy.js) chặn nếu có khoản chờ hoặc hoãn giờ, hoãn tiền dù cờ sẵn sàng bật. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

## Lời nhắn khi cần chuyển chat

> Tiếp tục W3 Recovery sau P0.11. Đọc PROJECT_HANDOVER.md, AGENTS.md, SPEC.md, kiến trúc, checklist và roadmap W3. Kiểm Git, giữ thay đổi local, không trộn UI và skill. Xác minh runtime 167c6861 và scripts/w3/intake/shared/report.sha256. Đánh giá đóng góp thực tế của tuyến model, ưu tiên dữ liệu độc lập nếu có. Giữ đề khóa, tách mock và live, kiểm 24/40/40, quyền chuyển, duyệt cũ, bản chốt có sự kiện và Undo. Chưa gọi API thật, commit, push, merge hay deploy khi chưa duyệt.

<a id="mvp"></a>
## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
