# NonLa Wander

NonLa Wander giúp khách khám phá Hà Nội và lập lịch đi chơi theo từng chuyến riêng. Đọc phần liên quan trong `SPEC.md` trước khi thay đổi hành vi sản phẩm. Đối chiếu với code và test để xác định phần đã triển khai.

## 1. Phân loại nhiệm vụ

- Logic, AI Agent, backend, dữ liệu, kiểm thử, CI và tài liệu: bỏ qua toàn bộ quy trình UI. Không đọc hoặc gọi UI UX Pro Max, Anti Slop, Figma hay các skill thiết kế khác.
- Quy tắc trên áp dụng cả khi sửa JavaScript trong `public/`, xử lý hội thoại, chạy Chromium hoặc chụp ảnh nghiệm thu chức năng.
- Thiết kế, redesign hoặc đánh giá giao diện: áp dụng mục UI/UX bên dưới.
- Với nhiệm vụ hỗn hợp, chỉ sử dụng skill thiết kế cho phần công việc liên quan đến giao diện.

## 2. Quy trình làm việc

- Môi trường mục tiêu: Node.js 22.17.1 và npm 10.9.2. Tra `README.md`, `package.json` và lockfile khi cần.
- Kiểm tra repo, nhánh, `git status` và các thay đổi có sẵn trước khi sửa.
- Khi thực hiện nhiệm vụ theo kế hoạch, đọc đúng mục và tiêu chí nghiệm thu trong [Notion](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1).
- Theo luồng thực tế từ thao tác người dùng đến dữ liệu. Tái sử dụng kiến trúc và logic hiện có.
- Ưu tiên xử lý nguyên nhân gốc. Tránh hardcode theo từng câu kiểm thử, abstraction thừa và thay đổi ngoài phạm vi.
- Bảo toàn chỉnh sửa local của người dùng. Chỉ stage, commit hoặc push khi được yêu cầu rõ ràng.

## 3. Lịch trình và dữ liệu

- Sử dụng ID ổn định cho chuyến, buổi, lượt ghé, chi nhánh và phương án. Tên hiển thị có thể thay đổi.
- Nút bấm, kéo thả và chat dùng chung logic cập nhật lịch, tính thời gian, chi phí và phát hiện xung đột.
- Tách biệt đề xuất AI, lịch nháp và bản chốt. Bản chốt chỉ thay đổi qua thao tác chốt riêng.
- Kiểm tra lại quyền, phiên bản nháp và dữ kiện liên quan trước khi ghi. Bảo đảm chống ghi trùng, xử lý nhiều tab và Hoàn tác sau tải lại.
- Duy trì luồng thủ công hoạt động độc lập với AI. Bảo đảm tương thích với chuyến và dữ liệu cũ.
- Library dùng dữ liệu đã duyệt. Tách demo và fixture khỏi dữ liệu thật.
- Xác minh bằng chứng theo đúng chi nhánh. Phân biệt giá món, workshop, chi phí lượt ghé và giá chưa biết. Giờ mở cửa là thông tin tham khảo.

## 4. AI Agent và LLM

- LLM phân tích ngôn ngữ tự nhiên, đề xuất ý định và phương án. Logic ứng dụng xác thực dữ liệu, quyền và điều kiện thực thi.
- Sử dụng bộ nhớ hội thoại theo chuyến. Giữ đúng đối tượng tham chiếu, tiêu chí, phạm vi ngân sách và thao tác đang chờ.
- Giữ câu tiếng Việt gốc khi phân tích ý định. Tránh phụ thuộc quá mức vào regex hoặc mẫu câu cố định.
- Kiểm tra schema, ID, nguồn và ràng buộc trước khi sử dụng kết quả model. Bỏ phản hồi muộn, đã hủy hoặc sai phạm vi chuyến.
- Khi thiếu dữ kiện, hỏi lại hoặc nêu rõ giới hạn. Không bịa địa điểm, giá, nguồn hoặc thông tin chưa xác minh.
- Lệnh cục bộ rõ ràng ưu tiên xử lý không cần model.
- Tiến độ Agent phải phản ánh thao tác thực tế. Không hiển thị suy luận nội bộ của model.
- Đặt lời gọi OpenAI và khóa API ở backend. Mọi lượt gọi, kể cả retry, phải qua cùng cơ chế kiểm soát lượt và chi phí trong `SPEC.md`.
- Mặc định sử dụng mock. Chỉ gọi API trả phí trong phạm vi đã được người dùng duyệt.
- Giữ API key, cookie, OAuth secret và dữ liệu riêng tư ngoài Git và log.

## 5. UI/UX — Chỉ áp dụng khi làm giao diện

- Chỉ kích hoạt quy trình UI/UX khi nhiệm vụ yêu cầu thiết kế, redesign hoặc đánh giá giao diện.
- Khi sửa logic, AI, backend hoặc kiểm thử chức năng, giữ nguyên giao diện hiện có trong phạm vi có thể.
- Không tự ý redesign hoặc thay đổi phong cách giao diện ngoài phạm vi được giao.
- Khi bắt đầu nhiệm vụ thiết kế, đọc tài liệu thiết kế và yêu cầu sản phẩm hiện hành nếu có.
- Sử dụng UI UX Pro Max cho thiết kế giao diện, bố cục, responsive và tương tác.
- Sử dụng Anti Slop để đánh giá giao diện thực tế trên desktop và mobile.
- Chỉ sử dụng Figma MCP khi có tài liệu hoặc frame thiết kế được người dùng cung cấp hoặc phê duyệt.
- Khi chưa có hệ thống thiết kế, đề xuất định hướng và chờ người dùng duyệt trước khi triển khai redesign diện rộng.

## 6. Kiểm thử và bàn giao

- Chọn ca nghiệm thu tương ứng trong `SPEC.md`. Chạy test liên quan, `npm test` và `git diff --check` khi sửa code.
- Kiểm tra qua đường vào người dùng thực sự sử dụng. Với lỗi hồi quy, tái hiện trước sửa và kiểm tra lại sau sửa.
- Với thay đổi liên quan đến lưu lịch, kiểm tra tải lại, Hoàn tác và ít nhất một chuyến đối chứng.
- Dùng fixture cố định hoặc bản sao SQLite khi kiểm thử. Chỉ ghi dữ liệu thật khi được phép.
- Phân biệt kết quả mock với chất lượng model thật.
- Báo cáo ngắn gọn kết quả, file thay đổi, hạn chế còn lại và chi phí API nếu có.
- Khi làm theo Notion, cập nhật đúng nhiệm vụ được giao. Chỉ đánh dấu hoàn thành khi đủ tiêu chí nghiệm thu.