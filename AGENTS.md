# NonLa Wander

Phạm vi là web lập lịch theo chuyến tại Hà Nội. Chỉ sửa Discovery khi được giao.

## Cách làm

- Xác minh repo, nhánh, HEAD, `git status --short --branch`, diff, staged và tệp mới trước khi sửa. Giữ mọi chỉnh sửa khác. Chỉ stage, commit, push khi có yêu cầu rõ ràng. Nếu đẩy mã, kiểm tệp, SHA, origin và CI đúng commit.
- Đọc đúng mục [SPEC](SPEC.md) khi xét hành vi, đối chiếu code và test. Với việc theo kế hoạch, xem tiêu chí [Notion](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1), cập nhật đúng mục, chỉ tick khi đạt. Chỉ mở chuyên đề cần dùng. Lịch sử để truy quyết định, không phải hướng dẫn chạy hiện hành.
- Node 22.17.1, npm 10.9.2, JavaScript ESM. Theo phong cách tệp đang sửa, tái sử dụng module, sửa nguyên nhân, tránh hardcode và abstraction thừa. Xem [README](README.md) khi cần thiết lập.
- Logic, backend, AI, dữ liệu, CI, tài liệu và kiểm thử chức năng kể cả Chromium không kích hoạt skill thiết kế. Với việc hỗn hợp chỉ áp dụng quy trình UI cho phần thiết kế được giao.
- Riêng thiết kế hoặc đánh giá UI, đọc [hệ thiết kế](design-system/nonla-wander/MASTER.md), dùng UI UX Pro Max và Anti Slop. Figma chỉ khi có tài liệu hoặc frame được duyệt. Chốt hướng trước redesign diện rộng.

## Chọn tài liệu

- Lịch, lưu và AI → [architecture](docs/architecture.md). Dùng chung lệnh lịch. Giữ đúng tripId, Visit ID, phiên bản, quyền ghi và biên nhận. AI chỉ đề xuất. Kiểm tra nháp mới nhất, tải lại, hoàn tác và chuyến đối chứng. Chốt là thao tác riêng.
- Explore, giá, nguồn → [data-policy](docs/data-policy.md). Không trộn demo, không suy dữ kiện thiếu. Tách hiển thị và tự xếp.
- Giao nhận → [integration](docs/integration.md). Lô ứng viên theo [JSON v1](docs/library-handoff-v1.md). Dùng `$nonla-cross-repo` khi kiểm thử hai phía với Discovery cạnh repo.

## An toàn và nghiệm thu

- Mặc định offline, mock và SQLite tạm. Không ghi production, sổ chính hoặc dùng dữ liệu thật ngoài phạm vi cho phép. Giữ khóa, cookie, token và dữ liệu riêng ngoài Git, log, báo cáo. API trả phí cần phê duyệt đúng phạm vi. Trần OpenAI chung 45 USD cho cả hai repo, giữ chỗ trước mỗi lần gửi kể cả retry, giữ phí chưa rõ. Không dùng Google Maps API hoặc YouTube.
- Chọn ca theo [testing](docs/testing.md). Tài liệu hoặc sửa nhỏ không đổi hành vi chỉ cần kiểm tra tương ứng. Đổi logic thì tái hiện và chạy test liên quan, mở rộng đến `npm test` khi ảnh hưởng rộng. Đổi hợp đồng phải replay liên repo, ghi hai SHA. Chạy `git diff --check`, báo tệp, kết quả, hạn chế và chi phí. Tách bằng chứng mock, sandbox và production.
