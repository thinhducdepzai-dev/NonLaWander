# NonLa · Bàn giao hiện tại

<a id="start"></a>
**28/12/2026 · W3 Recovery đang mở.** Mục tiêu MVP là giúp khách tự tạo, chỉnh sửa và mở lại chuyến Hà Nội bằng hội thoại. Điểm nghẽn hiện tại là hiểu câu tiếp nối về ngân sách và giờ khởi hành. **Bước kế tiếp là thu câu độc lập và chờ duyệt pilot chỉ đọc.** Chưa được duyệt gọi API thật, commit, push hay triển khai.

## Bắt đầu tại đây

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), [kiến trúc](docs/architecture.md), [checklist](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1) và [kế hoạch W3](https://app.notion.com/p/442acf4c099e81059dd3eb201ffef8ed). Chỉ mở báo cáo chuyên đề khi cần.
2. Xác minh repo, nhánh, HEAD, diff, staged và tệp mới. Sao lưu trước khi sửa. Nếu thiếu thay đổi local, tìm đúng bản làm việc trước khi chạy. Không tạo lại khóa để bỏ qua sai lệch.
3. Dùng Node 22.17.1, npm 10.9.2. Từ root Wander chạy `node scripts/w3/intake/pilot/run.mjs --offline` và so với [baseline](scripts/w3/intake/pilot/baseline.json). Các lệnh khác ở [testing](docs/testing.md).

| Repo | Nhánh và HEAD đã kiểm tại máy | Trạng thái |
|---|---|---|
| Wander | `handoff/w3-x08-20261226` · `13558ca3646163bc718444f8e9b9d0059ba45e20` | Có thay đổi chưa stage và tệp mới, gồm parser, pilot và test. Clone HEAD riêng sẽ thiếu mã. Chưa có CI cho bản local. |
| Discovery | `main` · `dff8d63193cace0247c557d809f79b0404f6b89d` | Giữ nguyên tệp bàn giao Devin và `output/` ngoài Git. Chỉ sửa khi được giao. |

<a id="w3"></a>
## Bằng chứng và giới hạn

Mã ứng dụng `a50cbdc4` và [mã yêu cầu](scripts/w3/intake/pilot/manifest.sha256) `45e0af52` là tiền tố SHA-256, khác Git SHA. Các tập dưới đây có mục đích riêng, không cộng điểm.

| Phép đo | Kết quả gần nhất |
|---|---|
| [40 câu đơn tự soạn](scripts/w3/intake/pilot/RESULTS.md) | **21/40**. Đúng 8/15 đổi giờ, 3/15 phạm vi tiền, 10/10 cần dừng. Cả 19 lỗi giữ nguyên bản xem trước. Chỉ 11/30 yêu cầu thay đổi thành công. |
| [Hồi quy Demo trên Chrome](scripts/w3/intake/RESULTS.md) | Vòng 2 đạt 40/40, vòng 3 đạt 39/40, ghi và Undo 9/9 ở vòng 3. Khởi tạo chuyến 12/12, câu bổ sung 11/16. X06 vẫn hỏi phạm vi tiền nhóm dù nhãn cũ kỳ vọng toàn chuyến. |
| Kỹ thuật offline | `npm test` 530/530, tập trung 24/24. Pilot mới có 12/12 biên nhận mock, phí 0 USD. Chưa đo pilot mới bằng model thật hoặc câu khách. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Thứ tự tiếp tục

1. Thu câu từ năm người chưa xem đề, mỗi người tám tình huống. Dùng [phiếu](scripts/w3/intake/pilot/PARTICIPANT.md) và [quy trình ẩn danh](scripts/w3/intake/pilot/RUBRIC.md). Chưa thu mẫu. Chấm offline riêng, không đưa câu khách vào Git hoặc API.
2. Đề xuất duyệt [pilot](scripts/w3/intake/pilot/run.mjs) trên tám câu giả lập đã khóa. Bốn cặp V1 và parser mới về giờ, thêm bốn câu tiền chỉ dùng parser mới vì V1 cần số tiền trong lượt hiện tại. GPT-5.4 mini Low/900, tối đa 12 lượt tuần tự, không retry. Cần checkout sạch đã commit và duyệt phí riêng. Kiểm lại giá, snapshot, số dư và khoản chưa rõ trước khi gửi. Trần đề xuất 0,70 USD trong 45 USD chung hai repo, giữ chỗ 0,606075 USD mỗi lượt. Dừng khi không đối soát được. Chỉ tiếp tục từ checkpoint cùng SHA và sổ.
3. So trích xuất trước và sau validation, sai đích, hỏi lại, độ trễ và phí. Ưu tiên tham chiếu gián tiếp, phủ định, đổi ý và phạm vi tiền. Giữ nguyên nhãn đã khóa, tránh vá từng câu. Kiểm thêm hội thoại nhiều lượt, hai chuyến, hai tab, đổi quyền, lỗi provider và Undo sau tải lại.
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
