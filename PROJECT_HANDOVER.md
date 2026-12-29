# NonLa · Bàn giao hiện tại

<a id="start"></a>
**30/12/2026 · W3 Recovery đang mở.** Mục tiêu MVP là giúp khách tự tạo, chỉnh sửa và mở lại chuyến Hà Nội bằng hội thoại. **P0.15 · BLOCKED FOR INTEGRATION.** Vòng kiểm lý do hỏi/cấm mới đạt 19/22 cặp nghiêm ngặt. Chưa kiểm chứng trên câu khách hoặc đồng bộ trình duyệt thật. Ứng dụng giữ P0.12, parser mặc định tắt. Chưa nghiệm thu W3.

## Bắt đầu tại đây

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), [kiến trúc](docs/architecture.md), [checklist](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1) và [kế hoạch W3](https://app.notion.com/p/442acf4c099e81059dd3eb201ffef8ed). Chỉ mở báo cáo chuyên đề khi cần.
2. Xác minh repo, nhánh, HEAD, diff, staged và tệp mới. Sao lưu trước khi sửa. Nếu thiếu thay đổi local, tìm đúng bản làm việc trước khi chạy. Không tạo lại khóa để bỏ qua sai lệch.
3. Dùng Node 22.17.1, npm 10.9.2. Đọc [P0.15 hỏi hay yêu cầu](scripts/w3/intake/conflict-resolution/boundary/README.md) và [kiểm thử](docs/testing.md). Chạy báo cáo cũ trên đúng runtime. Không đổi khóa.

| Repo | Nhánh và SHA mã đã kiểm | Trạng thái |
|---|---|---|
| Wander | `devin/w3-p015-semantic-conflict-resolution` từ `handoff/w3-x08-20261226` tại `750cad8fb612a549967e3d499947c5089239da75` | [Draft PR #3](https://github.com/thinhducdepzai-dev/NonLaWander/pull/3) chỉ có nghiên cứu, test và tài liệu. Xác minh HEAD và CI theo SHA nhánh. |
| Discovery | `main` · `dff8d63193cace0247c557d809f79b0404f6b89d` | Giữ nguyên tệp bàn giao Devin và `output/` ngoài Git. Chỉ sửa khi được giao. |

<a id="w3"></a>
## Bằng chứng và giới hạn

Runtime P0.12 `8bbad561`, [khóa báo cáo](scripts/w3/intake/contribution/report.sha256) `f6e93ab2`. [Báo cáo P0.13](scripts/w3/intake/clause-validation/report.sha256) `d69624ed`. P0.14 dùng [đề](scripts/w3/intake/clarification/design.sha256) `3becb446`, [mã thử](scripts/w3/intake/clarification/candidate.sha256) `a6595897`, [báo cáo](scripts/w3/intake/clarification/report.sha256) `e8aebd8a`. P0.15 dùng [đề](scripts/w3/intake/conflict-resolution/design.sha256) `3a5c20f1`, mã thử `cf8e42e9`, transfer `1806c8b7`, báo cáo `68ff6096` và đối chứng hai tab `e1f63192`. Đây là tiền tố SHA-256, khác Git SHA. Giữ nguyên đề, nhãn, mock và khóa.

| Phép đo | Kết quả gần nhất |
|---|---|
| Kiểm thử kỹ thuật | 220/220 tập trung, `npm test` 704/704 offline có loopback. Gồm Undo với sự kiện đã chốt, chặn duyệt cũ, sai chuyến và phát lại. |
| [P0.15 hỏi hay yêu cầu](scripts/w3/intake/conflict-resolution/boundary/README.md) | Thiết kế `37d78e24`, candidate `316712ef`, transfer `94ba5b79`, báo cáo `c3863f91`. 19/22 cặp nghiêm ngặt, 21/22 theo hành vi, FA 0/44, FR 2/44. Đúng 14/18 câu hỏi và 10/10 câu cấm. Không thay điểm vòng trước. |
| [P0.15 toàn câu](scripts/w3/intake/conflict-resolution/whole-turn/README.md) | Thiết kế `80d2b618`, candidate `7a75fcd4`, transfer `ea23d3f2`, báo cáo `116643ed`, hồi quy `4fe19daf`. 20/22 cặp, FA 0/44, FR 4/44. Bỏ sót lời nhờ có “giúp tôi” và nhịp có “mọi khi”. 20/44 câu âm dừng vì chưa xác minh đủ. Không lọt vé cũ hay mất ý mới trong mô phỏng. |
| [P0.15 phiên chung](scripts/w3/intake/conflict-resolution/revision/README.md) | Thiết kế `81f91456`, candidate `376f27f0`, transfer `d5df8fea`, báo cáo `9d2c35e9`. 19/22 cặp, FA 0/44, FR 6/44, không lọt vé cũ hay mất ý mới trên 88 biến thể xen ngang mỗi cấu hình tiền. Không đạt ngưỡng 20/22. |
| [P0.15 gốc](scripts/w3/intake/conflict-resolution/README.md) | 22/22 cặp đầu, transfer 9/16, FA 0/32, FR 14/32. Vé cũ lọt 16/16 biến thể dù cổng đóng. Giữ nguyên kết quả này; không thay bằng điểm phiên chung. |
| [P0.14 chỉ đọc](scripts/w3/intake/clarification/README.md) | Đề đầu hỏi đúng 24/24, dừng 24/24, cần 32 câu hỏi cho 24 câu dương. Có khoản chờ cho cùng kết quả. Sau khóa hỏi đúng 16/24, dừng ngay 12/24. Chọn sai vẫn nhắc mốc ở 4 câu điều kiện và 8 câu hủy hoặc hoãn. Nới thứ tự từ tăng hỏi đúng lên 22 và nhắc trái lời gốc lên 16. Bộ sau khóa trả mã 1 đúng theo báo cáo. Không có quyền ghi. |
| [P0.13 chỉ đọc](scripts/w3/intake/clause-validation/README.md) | Sau khóa nhận 20/30, dừng 30/30. Cấp trích dẫn tay vẫn trượt cùng 10 câu. P0.14 hỏi đúng 8/10 trong số đó. Chỉ đo trên câu tự soạn với lựa chọn giả lập. |
| [Đóng góp tại cùng trạng thái](scripts/w3/intake/contribution/results.json) | Trên lịch sử mock, 81/134 → 58/74 lần trích dẫn giúp lượt hiện tại từ trượt thành đạt. 16 lần còn lại đã đúng khi bỏ gọi. Trên lịch sử local, 51/75 can thiệp có ích, 10 vẫn trượt khi khung trước lệch. Không suy ra độ chính xác hoặc phí thật. |
| [Đối chứng ứng dụng P0.12](scripts/w3/intake/contribution/contrasts.json) | 8/8 đầu vào pilot cũ không cần model. 168/168 local và mock. Trong 192 tổ hợp khác, 64/96 yêu cầu hợp lệ, giữ đúng 96/96. Vẫn trượt 32/32 nhóm diễn đạt lạ kể cả khi cấp trích dẫn cho lệnh chính. |
| [Chrome P0.12 đã lưu, 1440 và 390 px](scripts/w3/intake/contribution/README.md) | Local 7/24, 28/40 (11/20 cặp), 21/40. Cả ba dưới ngưỡng. Mock 24/24, 40/40, 40/40. Không mở sai. Bộ nhiều lượt chặn phiên cũ 10/10 mỗi nhánh. Còn 12 ca giờ và 7 ca kỳ trượt đầu tiên ở local. Dùng verify.mjs vì runner hai lượt dùng chung ngưỡng 22. |
| Hồi quy hẹp | P0.7 đạt 21/24 local và 24/24 mock. P0.8 đạt 16/16 cả hai. [40 câu đơn](scripts/w3/intake/pilot/RESULTS.md) vẫn 21/40 local, gồm 8/15 giờ, 3/15 kỳ và 10/10 cần dừng. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Tái lập offline

- Kiểm toàn bộ khóa và so byte 7 báo cáo P0.13–14, 5 báo cáo P0.15 theo [cách chạy](scripts/w3/intake/conflict-resolution/README.md). Transfer P0.14, transfer và race P0.15 phải trả mã 1 đúng nội dung. Không sửa khóa hay bỏ qua lỗi khác.
- Tái lập thêm ba báo cáo [phiên chung](scripts/w3/intake/conflict-resolution/revision/README.md); transfer cũng trả 1. Kết quả đối chứng cụm chỉ nhịp không thay điểm transfer.
- Kiểm năm khóa và so byte ba báo cáo [toàn câu](scripts/w3/intake/conflict-resolution/whole-turn/README.md), đều trả 0. Không cộng kết quả ở hai cấu hình tiền hoặc hai thứ tự thành mẫu độc lập.
- Kiểm bốn khóa và so byte hai báo cáo [hỏi hay yêu cầu](scripts/w3/intake/conflict-resolution/boundary/README.md); transfer trả 1 với nội dung đã khóa, không thay bằng điểm theo hành vi.
- Dùng `npm ci` khi cần. Chạy test tập trung rồi toàn repo với localhost. Kiểm báo cáo Chrome P0.12 đã lưu bằng verify.mjs, không coi là chạy lại Chrome. Không đổi runtime, UI, Discovery, quyền ghi hoặc gọi live. CI xanh chỉ xác nhận kiểm thử kỹ thuật.

## Thứ tự tiếp tục

1. Giữ [P0.12](scripts/w3/intake/contribution/README.md). Thu 5 bộ [phiếu](scripts/w3/intake/routing/PARTICIPANT.md) tự nguyện theo [quy trình](scripts/w3/intake/routing/README.md#quy-trình-thử-độc-lập), hiện 0/40 câu. Chấm offline trước khi phát triển theo lỗi, không đưa phản hồi vào Git hoặc API.
2. Dừng ở nghiên cứu offline và chuyển Astra review ngữ pháp tổ hợp của câu hỏi/phủ quyết và phạm vi chủ thể lời nhờ. Còn thiếu đối chứng độc lập và bằng chứng giữ ý xen ngang, phiên và khoản chờ khi tải lại hoặc đồng bộ trình duyệt thật. Kiểm tệp tạm không thay được kiểm đó. Không tích hợp hoặc mở P0.16.
3. Hủy phương án live trên D2 và P1. Chỉ lập pilot mới trên đầu vào tổng hợp còn cần định tuyến. Khóa hợp đồng, SHA sạch, CI và lượt thử. Kiểm giá, sổ chung 45 USD và dự phòng 1,212150 USD trước khi xin duyệt. Mọi quyền cũ đã hết. P0.13–15 tốn 0 USD.
4. Chỉ đóng W3 khi có bằng chứng độc lập và live theo checklist. Ý định, tham chiếu và nguồn từng chỉ số ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hay bịa nguồn. Pilot nhỏ chưa đủ nghiệm thu.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Sở thích giờ đi chỉ được phản hồi, không lưu thành ràng buộc. Kiểm cả phần dẫn và phần sau khoản tiền. Giữ dấu khi kiểm phủ định và người chịu chi. Tách người chịu chi với thời hạn. Schema mệnh đề chỉ thử offline, ứng dụng không gửi khoản mới đến model. Không tự nhân tiền theo ngày. Giữ khoản chờ khi chỉ đổi giờ. Mốc ngày gắn chuyến, phiên bản và giờ, chỉ dùng cho lượt liền sau. Rút điều kiện phải đúng chủ đề, ngày và giờ. [Cổng dùng khung](public/intake-policy.js) chặn nếu có khoản chờ hoặc hoãn giờ, hoãn tiền dù cờ sẵn sàng bật. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

## Lời nhắn khi cần chuyển chat

> Tiếp tục W3 Recovery sau P0.15. Đọc PROJECT_HANDOVER.md, AGENTS.md, SPEC.md, kiến trúc, checklist và roadmap W3. Kiểm Git, giữ thay đổi local, không trộn UI và skill. Xác minh runtime 8bbad561 và scripts/w3/intake/conflict-resolution/report.sha256 cùng race-report.sha256. Tái lập P0.13–15 offline, giữ đề khóa và tách chẩn đoán khỏi hành vi ứng dụng. Làm theo thứ tự trên. Chưa gọi API thật, commit, push, merge hay deploy khi chưa duyệt.

<a id="mvp"></a>
## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
