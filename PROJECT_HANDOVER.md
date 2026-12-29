# NonLa · Bàn giao hiện tại

<a id="start"></a>
**29/12/2026 · W3 Recovery đang mở.** Mục tiêu MVP là giúp khách tự tạo, chỉnh sửa và mở lại chuyến Hà Nội bằng hội thoại. **P0.12 offline.** D2 và P1 đã xử lý tại máy. 32 tổ hợp diễn đạt lạ vẫn trượt. Chưa có câu khách hoặc live mới. Parser tích hợp mặc định tắt. W3 chưa nghiệm thu.

## Bắt đầu tại đây

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), [kiến trúc](docs/architecture.md), [checklist](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1) và [kế hoạch W3](https://app.notion.com/p/442acf4c099e81059dd3eb201ffef8ed). Chỉ mở báo cáo chuyên đề khi cần.
2. Xác minh repo, nhánh, HEAD, diff, staged và tệp mới. Sao lưu trước khi sửa. Nếu thiếu thay đổi local, tìm đúng bản làm việc trước khi chạy. Không tạo lại khóa để bỏ qua sai lệch.
3. Dùng Node 22.17.1, npm 10.9.2. Đọc [kết quả và cách chạy P0.12](scripts/w3/intake/contribution/README.md), [kiểm thử](docs/testing.md). Chạy báo cáo cũ trên đúng runtime. Không đổi khóa.

| Repo | Nhánh và SHA mã đã kiểm | Trạng thái |
|---|---|---|
| Wander | `handoff/w3-x08-20261226` · P0.11 `3cb2bcf13639a32f5bb4e8d9f5856a58f8e1a7b6` | [Draft PR #2](https://github.com/thinhducdepzai-dev/NonLaWander/pull/2). Xác định SHA P0.12 bằng `git log -1 --format=%H -- scripts/w3/intake/contribution/runtime.sha256`. Đối chiếu SHA với origin và CI đúng lần chạy. Giữ riêng UI và skill đang dở. |
| Discovery | `main` · `dff8d63193cace0247c557d809f79b0404f6b89d` | Giữ nguyên tệp bàn giao Devin và `output/` ngoài Git. Chỉ sửa khi được giao. |

<a id="w3"></a>
## Bằng chứng và giới hạn

Runtime P0.12 `8bbad561`, [khóa báo cáo](scripts/w3/intake/contribution/report.sha256) `f6e93ab2`, [khóa phép đo](scripts/w3/intake/contribution/design.sha256) `d760bdeb`, [số đo trước sửa](scripts/w3/intake/contribution/before.json) `d6bc355b`. Đã tái lập trên P0.11 `167c6861`, báo cáo `4610c9a1`. Đây là tiền tố SHA-256, khác Git SHA. Giữ nguyên đề, nhãn, mock và khóa. Các bộ hồi quy đã được xem khi phát triển.

| Phép đo | Kết quả gần nhất |
|---|---|
| Kiểm thử kỹ thuật | 177/177 tập trung, `npm test` 661/661 trên bản tách riêng W3. Gồm Undo với sự kiện đã chốt qua tải lại, chặn duyệt cũ, sai chuyến và phát lại. |
| [Đóng góp tại cùng trạng thái](scripts/w3/intake/contribution/results.json) | Trên lịch sử mock, 81/134 → 58/74 lần trích dẫn giúp lượt hiện tại từ trượt thành đạt. 16 lần còn lại đã đúng khi bỏ gọi. Trên lịch sử local, 51/75 can thiệp có ích, 10 vẫn trượt khi khung trước lệch. Không suy ra độ chính xác hoặc phí thật. |
| [Đối chứng](scripts/w3/intake/contribution/contrasts.json) | 8/8 đầu vào pilot cũ không cần model. 168/168 local và mock. Trong 192 tổ hợp khác, 64/96 yêu cầu hợp lệ, giữ đúng 96/96. Vẫn trượt 32/32 nhóm diễn đạt lạ kể cả khi cấp trích dẫn cho lệnh chính. |
| [Chrome 1440 và 390 px](scripts/w3/intake/contribution/README.md) | Local 7/24, 28/40 (11/20 cặp), 21/40. Cả ba dưới ngưỡng. Mock 24/24, 40/40, 40/40. Không mở sai. Bộ nhiều lượt chặn phiên cũ 10/10 mỗi nhánh. Còn 12 ca giờ và 7 ca kỳ trượt đầu tiên ở local. Dùng verify.mjs vì runner hai lượt dùng chung ngưỡng 22. |
| Hồi quy hẹp | P0.7 đạt 21/24 local và 24/24 mock. P0.8 đạt 16/16 cả hai. [40 câu đơn](scripts/w3/intake/pilot/RESULTS.md) vẫn 21/40 local, gồm 8/15 giờ, 3/15 kỳ và 10/10 cần dừng. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Thứ tự tiếp tục

1. Giữ [P0.12](scripts/w3/intake/contribution/README.md). Thu 5 bộ [phiếu](scripts/w3/intake/routing/PARTICIPANT.md) tự nguyện theo [quy trình](scripts/w3/intake/routing/README.md#quy-trình-thử-độc-lập), hiện 0/40 câu. Chấm offline trước khi phát triển theo lỗi, không đưa phản hồi vào Git hoặc API.
2. P0.13 đề xuất kiểm chứng từng mệnh đề phụ ở chế độ chỉ đọc. Khóa cặp đối chứng sở thích, điều kiện, ngoại lệ, chủ thể khác và đổi ý trước khi sửa. Đo riêng lỗi trích dẫn và lỗi từ chối, không bỏ qua vế chưa hiểu hay thêm luật theo đề. Ưu tiên trường hợp giải quyết được mà không đổi quyền.
3. Hủy phương án live trên D2 và P1. Chỉ lập pilot mới trên đầu vào tổng hợp còn cần định tuyến. Khóa hợp đồng, SHA sạch, CI và lượt thử. Kiểm giá, sổ chung 45 USD và dự phòng 1,212150 USD trước khi xin duyệt. Mọi quyền cũ đã hết. P0.12 tốn 0 USD.
4. Chỉ đóng W3 khi có bằng chứng độc lập và live theo checklist. Ý định, tham chiếu và nguồn từng chỉ số ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hay bịa nguồn. Pilot nhỏ chưa đủ nghiệm thu.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Sở thích giờ đi chỉ được phản hồi, không lưu thành ràng buộc. Kiểm cả phần dẫn và phần sau khoản tiền. Giữ dấu khi kiểm phủ định và người chịu chi. Tách người chịu chi với thời hạn. Schema mệnh đề chỉ thử offline, ứng dụng không gửi khoản mới đến model. Không tự nhân tiền theo ngày. Giữ khoản chờ khi chỉ đổi giờ. Mốc ngày gắn chuyến, phiên bản và giờ, chỉ dùng cho lượt liền sau. Rút điều kiện phải đúng chủ đề, ngày và giờ. [Cổng dùng khung](public/intake-policy.js) chặn nếu có khoản chờ hoặc hoãn giờ, hoãn tiền dù cờ sẵn sàng bật. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

## Lời nhắn khi cần chuyển chat

> Tiếp tục W3 Recovery sau P0.12. Đọc PROJECT_HANDOVER.md, AGENTS.md, SPEC.md, kiến trúc, checklist và roadmap W3. Kiểm Git, giữ thay đổi local, không trộn UI và skill. Xác minh runtime 8bbad561 và scripts/w3/intake/contribution/report.sha256. Đánh giá mệnh đề phụ offline theo thứ tự trên. Giữ đề khóa, tách mock và live, kiểm 24/40/40, quyền chuyển, duyệt cũ, bản chốt có sự kiện và Undo. Chưa gọi API thật, commit, push, merge hay deploy khi chưa duyệt.

<a id="mvp"></a>
## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
