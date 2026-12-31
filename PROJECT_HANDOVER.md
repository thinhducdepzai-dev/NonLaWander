# NonLa · Bàn giao hiện tại

<a id="start"></a>
**31/12/2026 · 2.10a.7 độc lập** trên `feature/wander-210a7-sources`, checkout NonLaWander-210a7 từ `handoff/w3-x08-20261226` tại `750cad8fb612a549967e3d499947c5089239da75`. P0.15 dừng tại `49bc6f269d1163cfeb2454dc37cc799de3e9fff2`, **BLOCKED FOR INTEGRATION**. Không tiếp tục nghiên cứu, không lấy mã từ PR #3. 2.10a.6 và 2.10a.8 vẫn mở.

## 2.10a.7 · Checkpoint hồi quy offline, còn thiếu nghiệm thu độc lập

- [Báo cáo và lệnh chạy](scripts/w3/answers/clauses/README.md) · [chấm từng ý](scripts/w3/answers/clauses/review.json) · [điểm trước và sau](scripts/w3/answers/clauses/scores.json). Mã local [a5a490c3](scripts/w3/answers/clauses/runtime.sha256), [manifest báo cáo](scripts/w3/answers/clauses/reports.sha256) `faf3f3b5`. Đây là tiền tố SHA-256. Tra Git SHA bằng `git log -1 --format=%H -- scripts/w3/answers/clauses/runtime.sha256`. CI chỉ chạy cho PR hoặc push main.
- [Nghiệm thu trước](scripts/w3/answers/acceptance/README.md) khóa candidate `dc83a6d5` trước khi agent riêng soạn đề C `f37300d3`. Đã phát lại đúng lỗi trước sửa. Giữ nguyên đề, nhãn, rubric và gate. Tách vế bị phủ định, gắn từng trường với ID tương ứng, giữ ngữ cảnh loại nguồn và ngày sau tìm kiếm, tách yêu cầu gửi URL. So vé và giờ khi có căn cứ, nêu rõ giá thiếu đơn vị, thiếu nguồn hoặc mâu thuẫn.
- D13 trước → sau sửa đạt ý định 13 → 24/24, tham chiếu 21 → 24/24, nguồn 9 → 14/14, URL bắt buộc 12 → 14/14, nhận định 40 → 59/59, lượt 10 → 24/24, hội thoại 0 → 8/8. Không còn 4 URL thừa hay 11 ý thừa hoặc sai trong mẫu. Mock giá riêng 2 → 5/5, 15/15 ý. Chấm tay nội dung sau sửa.
- D13 SQLite RAM, Chrome 1440 và 390 px trùng byte. Thẻ đúng thứ tự và revision 4 → 5. Bảo toàn nháp, chốt, quyền, biên nhận và chuyến đối chứng 24/24, Undo sau tải lại 8/8 mỗi cỡ. W3 30/30, Undo 10/10. [12 test mới](test/chat-clauses.test.js), 108/108 tập trung và 706/706 toàn repo. Không gọi live, 0 USD.
- [Hai bộ trước](scripts/w3/answers/regression/README.md) khớp byte ở hai cỡ. Đề B 24/24, đề A có thẻ 36/36 tham chiếu. Chạy lại runner A nguyên bản 1440 px vẫn trượt 11 lượt do fixture thiếu revision, khớp báo cáo cũ.
- **Giữ 2.10a.7 mở.** Đây là mẫu AI đã biết khi sửa. Chưa bảo đảm câu lược chủ ngữ, nhiều phủ định hoặc hơn hai nơi. Dừng tối ưu đề, ưu tiên đánh giá độc lập khi có câu khách được phép dùng. Chưa chuyển sang 2.10a.8. Giữ parser mặc định tắt và quyền ghi hiện hành. Xem [hướng dẫn thử bằng hội thoại thực tế](scripts/w3/answers/manual.md). Đã duyệt commit và push checkpoint lên nhánh riêng. Không merge, deploy hoặc gọi API thật.

## Lịch sử W3 tại SHA gốc

Các số đo P0.12–14 dưới đây chỉ mô tả phiên bản cũ. Không tiếp tục P0.15 hoặc dùng lại quyền pilot.

<a id="w3"></a>
## Bằng chứng và giới hạn

Runtime P0.12 `8bbad561`, [khóa báo cáo](scripts/w3/intake/contribution/report.sha256) `f6e93ab2`. [Báo cáo P0.13](scripts/w3/intake/clause-validation/report.sha256) `d69624ed`. P0.14 dùng [đề](scripts/w3/intake/clarification/design.sha256) `3becb446`, [mã thử](scripts/w3/intake/clarification/candidate.sha256) `a6595897`, [báo cáo](scripts/w3/intake/clarification/report.sha256) `e8aebd8a`. Đây là tiền tố SHA-256, khác Git SHA. Giữ nguyên đề, nhãn, mock và khóa.

| Phép đo | Kết quả gần nhất |
|---|---|
| Kiểm thử kỹ thuật | 190/190 tập trung, `npm test` 674/674 offline có loopback. Gồm Undo với sự kiện đã chốt, chặn duyệt cũ, sai chuyến và phát lại. |
| [P0.14 chỉ đọc](scripts/w3/intake/clarification/README.md) | Đề đầu hỏi đúng 24/24, dừng 24/24, cần 32 câu hỏi cho 24 câu dương. Có khoản chờ cho cùng kết quả. Sau khóa hỏi đúng 16/24, dừng ngay 12/24. Chọn sai vẫn nhắc mốc ở 4 câu điều kiện và 8 câu hủy hoặc hoãn. Nới thứ tự từ tăng hỏi đúng lên 22 và nhắc trái lời gốc lên 16. Bộ sau khóa trả mã 1 đúng theo báo cáo. Không có quyền ghi. |
| [P0.13 chỉ đọc](scripts/w3/intake/clause-validation/README.md) | Sau khóa nhận 20/30, dừng 30/30. Cấp trích dẫn tay vẫn trượt cùng 10 câu. P0.14 hỏi đúng 8/10 trong số đó. Chỉ đo trên câu tự soạn với lựa chọn giả lập. |
| [Đóng góp tại cùng trạng thái](scripts/w3/intake/contribution/results.json) | Trên lịch sử mock, 81/134 → 58/74 lần trích dẫn giúp lượt hiện tại từ trượt thành đạt. 16 lần còn lại đã đúng khi bỏ gọi. Trên lịch sử local, 51/75 can thiệp có ích, 10 vẫn trượt khi khung trước lệch. Không suy ra độ chính xác hoặc phí thật. |
| [Đối chứng ứng dụng P0.12](scripts/w3/intake/contribution/contrasts.json) | 8/8 đầu vào pilot cũ không cần model. 168/168 local và mock. Trong 192 tổ hợp khác, 64/96 yêu cầu hợp lệ, giữ đúng 96/96. Vẫn trượt 32/32 nhóm diễn đạt lạ kể cả khi cấp trích dẫn cho lệnh chính. |
| [Chrome P0.12 đã lưu, 1440 và 390 px](scripts/w3/intake/contribution/README.md) | Local 7/24, 28/40 (11/20 cặp), 21/40. Cả ba dưới ngưỡng. Mock 24/24, 40/40, 40/40. Không mở sai. Bộ nhiều lượt chặn phiên cũ 10/10 mỗi nhánh. Còn 12 ca giờ và 7 ca kỳ trượt đầu tiên ở local. Dùng verify.mjs vì runner hai lượt dùng chung ngưỡng 22. |
| Hồi quy hẹp | P0.7 đạt 21/24 local và 24/24 mock. P0.8 đạt 16/16 cả hai. [40 câu đơn](scripts/w3/intake/pilot/RESULTS.md) vẫn 21/40 local, gồm 8/15 giờ, 3/15 kỳ và 10/10 cần dừng. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Giới hạn W3

Chưa có câu khách độc lập (0/40). Mục tiêu từng chỉ số ý định, tham chiếu và nguồn ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hoặc bịa nguồn. Phép thử offline chưa đánh giá model. Chỉ xét live khi được duyệt lại, kiểm trần chung 45 USD và dự phòng 1,212150 USD.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Sở thích giờ đi chỉ được phản hồi, không lưu thành ràng buộc. Kiểm cả phần dẫn và phần sau khoản tiền. Giữ dấu khi kiểm phủ định và người chịu chi. Tách người chịu chi với thời hạn. Schema mệnh đề chỉ thử offline, ứng dụng không gửi khoản mới đến model. Không tự nhân tiền theo ngày. Giữ khoản chờ khi chỉ đổi giờ. Mốc ngày gắn chuyến, phiên bản và giờ, chỉ dùng cho lượt liền sau. Rút điều kiện phải đúng chủ đề, ngày và giờ. [Cổng dùng khung](public/intake-policy.js) chặn nếu có khoản chờ hoặc hoãn giờ, hoãn tiền dù cờ sẵn sàng bật. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

<a id="mvp"></a>
## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
