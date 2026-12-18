# Đối chiếu SPEC trước khi tách tài liệu

[Bản lưu nguyên byte D11b.1](SPEC-D11b.1.txt) gồm thay đổi local đã nghiệm thu ngày 18/12/2026. Các đường dẫn bên trong bản lưu tính từ gốc repo cũ. Chỉ dùng để tra cứu. Lệnh, dự toán và quyền live cũ không tự có hiệu lực. Xem [SPEC hiện hành](../../SPEC.md).

SHA-256 `9fcb4185c327e8e536605eb058cd6e79045b7e224af7ce3f34d8347b52935206`

## Mốc D11b.1

Nền Discovery `9312b1e` và Wander `c64bb26` cộng patch sản phẩm. Mẫu chọn 20 điểm từ 818 đối tượng OSM, gồm 16 mới và 4 trùng địa điểm từng xuất hiện. Nạp 20/20 từ dataset đã chọn. Một READY cho dạo bộ và 19 PARTIAL. Có 20 tọa độ, 15 địa chỉ đường và số, 11 giờ tham khảo, 6 ảnh, một vé riêng và chưa có giá trọn lượt. Không dùng kết quả này thay cho mốc D11b 0/7 và 0/5.

Ba lịch thủ công gồm hẹn hò quanh hồ, văn hóa kết hợp ăn uống và đi chơi giới hạn 100.000 đồng mỗi người. Đã thử trên Chromium 1440 và 390 px. Giữ Visit ID, hoàn tác và bản chốt khi mô phỏng nguồn rút điểm. Lịch giới hạn tiền chỉ chứng minh cảnh báo đúng. Hồ sơ `2026-12-18-D11b1-explore-9312b1e` trong NonLaDiscovery-reviews.

## Bảng chuyển mục

| Dòng gốc | Mục cũ | Nơi tra chính | Cách xử lý |
|---|---|---|---|
| 1–4 | NonLa Wander — Đặc tả sản phẩm đã duyệt | [SPEC](../../SPEC.md) | Yêu cầu hiện hành tách khỏi kết quả thử |
| 5–8 | 1. Mục tiêu và phạm vi | [SPEC](../../SPEC.md) | Khách Việt và quốc tế, dữ liệu thật thay cho demo mặc định |
| 9–17 | 2. Chuyến đi và đầu vào | [SPEC](../../SPEC.md) | Giữ thời gian, ngân sách và bước tạo chuyến |
| 18–23 | 3. Khám phá và thư viện | [SPEC](../../SPEC.md) | Tên khách thấy là Explore, giữ khóa cũ |
| 24–33 | Nhập thử dữ liệu có nguồn | [Dữ kiện](../data-policy.md) | Nguồn II.7 và giấy phép chi tiết lưu tại bản gốc |
| 34–39 | Món và vibe từ Discovery · 2.1a | [Hợp đồng v1](../library-handoff-v1.md) | Giữ topicEvidence và ràng buộc đúng chi nhánh |
| 40–43 | Đối chiếu giá giữa các lô · 2.1b | [Dữ kiện](../data-policy.md) | Giữ giá theo nguồn, giá chốt và đơn vị |
| 44–49 | Duyệt thủ công Library dùng chung · 2.5 | [Tích hợp](../integration.md) | Duyệt v1 là luồng riêng, không bắt buộc với dataset |
| 50–55 | Tách dữ liệu thử khỏi Library dùng thường · 2.8a | [Dữ kiện](../data-policy.md) | Giữ ranh giới danh mục thật, mock và lịch sử |
| 56–63 | Sự kiện theo ngày | [Dữ kiện](../data-policy.md) | Giữ ID suất, ngày giao nhau và vé |
| 64–71 | Phường hành chính và bản đồ | [Dữ kiện](../data-policy.md) | Giữ mã, nguồn hình học và vùng ưu tiên |
| 72–77 | 4. Hỏi ý kiến AI và Lập lịch cùng AI | [Kiến trúc](../architecture.md) | Giữ hai công cụ và phân quyền theo ý định |
| 78–103 | Hỏi ý kiến AI | [Kiến trúc](../architecture.md) | Gộp 2.10a.1–5.5a, v1 mặc định, V2 là thử nghiệm |
| 104–115 | Lập lịch cùng AI | [Kiến trúc](../architecture.md) | Giữ câu hỏi theo bước và xác nhận cuối |
| 116–141 | 2.4 · Quyền công cụ và ngân sách cho Agent 2.7b | [Kiến trúc](../architecture.md) | Gộp quyền 2.4 với cơ chế ghi hiện tại, ma trận ca ở testing |
| 142–196 | 2.7a · AI Agent theo chuyến | [Kiến trúc](../architecture.md) | Thay trạng thái cần xây bằng ranh giới thực thi và tiêu chí, giữ ca gốc |
| 197–206 | 5. Lịch theo giờ | [SPEC](../../SPEC.md) | Lịch ngày và chặng đi |
| 207–214 | 6. Chỉnh lịch và quyền thao tác của AI | [SPEC](../../SPEC.md) | Giữ ID, mốc cố định và kiểm tra khi sửa |
| 215–218 | 7. Lưu và mở lại | [SPEC](../../SPEC.md) | Giữ riêng nháp và bản chốt |
| 219–224 | 8. Ngân sách OpenAI khi deploy thử | [Kiến trúc](../architecture.md) | Chỉ 45 USD chung có hiệu lực, không cộng dự trù |
| 225–245 | 9. Nghiệm thu và đánh giá | [Kiểm thử](../testing.md) | Đối chứng, luồng tay, Agent và xung đột |
| 246–253 | D9 · Nhập tự động vào Library thử | [Tích hợp](../integration.md) | Kho offline và chữ ký thử |
| 254–259 | D10 · Hiệu lực và thu hồi tại kho thử | [Tích hợp](../integration.md) | Hiệu lực, thu hồi, khôi phục |
| 260–269 | D11b · Kho thử riêng cho ID địa điểm thật | [Tích hợp](../integration.md) | Kho thử đúng đích, tách khỏi production |
| 270–274 | D11b.1 · Explore trên máy cá nhân | [Tích hợp](../integration.md) | Explore tĩnh trong RAM |
