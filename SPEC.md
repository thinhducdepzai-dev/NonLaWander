# NonLa Wander · Yêu cầu MVP

NonLa là web lập lịch đi chơi cá nhân hóa tại Hà Nội cho người Việt và khách quốc tế. Khách có thể tìm một nơi thật, xếp thành chuyến, điều chỉnh và mở lại lịch mà không cần AI. Ưu tiên điện thoại và những khu vực có thể đi bộ giữa các điểm. Nêu rõ phạm vi dữ liệu và phương tiện tính được.

[Trạng thái](#trạng-thái) · [Chuyến đi](#chuyến-đi) · [Explore](#explore) · [Lịch theo giờ](#lịch-theo-giờ) · [Trợ lý](#trợ-lý) · [Điều kiện phát hành](#điều-kiện-phát-hành) · [Tra cứu](#tra-cứu)

## Trạng thái

| Mức | Phạm vi |
|---|---|
| Đã triển khai | Home, My Projects, tìm và lưu địa điểm, lịch theo giờ, hai công cụ AI, kho chuyến trong trình duyệt, API danh mục và màn duyệt JSON v1. Khả năng dùng một tính năng còn tùy dữ liệu có trong kho đang mở. |
| Đã nghiệm thu sandbox | D9–D11b thử giao nhận, hiệu lực và phục hồi trong kho riêng. D11b.2 mở rộng từ 20 lên 77 địa điểm thật trong gói ký, chạy qua `npm run explore`. Tách bộ lọc vé khỏi giá trọn lượt. Khu vực theo ghim dùng ba ranh giới có sẵn, không suy phường cho điểm bên ngoài. Chưa có đồng bộ production. |
| MVP còn thiếu | Mở rộng độ phủ, ảnh và dữ kiện hữu ích, đánh giá chất lượng đề xuất trên dữ liệu thật, kiểm chứng trên thiết bị thật và nghiệm thu bản phát hành. Phục vụ khách quốc tế là mục tiêu, chưa xác nhận giao diện đa ngôn ngữ hoàn chỉnh. |
| Sau MVP | Tài khoản khách, đồng bộ theo tài khoản, chia sẻ chuyến, mạng xã hội riêng và ứng dụng mobile. Đăng nhập quản trị hiện tại chỉ phục vụ duyệt dữ liệu. |

## Chuyến đi

1. Tạo từ Home hoặc My Projects. Mỗi chuyến có ID ổn định, tên sửa được, nháp, bản chốt, mục đã lưu, cuộc trò chuyện và tiến độ lập lịch riêng. Có thể lưu ý tưởng và địa điểm ngay cả khi chưa biết ngày đi.
2. Nhập ngày, giờ bắt đầu và kết thúc theo Asia/Ho_Chi_Minh. Kết thúc phải sau bắt đầu. Giữ dữ liệu và bước đang làm qua tải lại. Cho quay lại sửa khoảng thời gian.
3. Chọn Tự xếp lịch hoặc Nhờ AI lập lịch. Cả hai dùng cùng lịch nháp, ban đầu trống. Lựa chọn thứ hai mở công cụ lập lịch. Khách có thể chuyển sang thao tác tay bất cứ lúc nào.
4. Số người là số nguyên dương, mặc định một. Ngân sách chuyến tính bằng đồng mỗi người cho toàn chuyến. Cho chỉnh số người và ngân sách cạnh phần tổng tiền.

## Explore

**D13 · Sandbox.** Chạy `npm run explore` từ Wander độc lập sau `npm ci`. 105 điểm hiện mặc định, 42 có ảnh, 2 điểm nghi đóng vẫn giữ ID. Máy chủ dev và start giữ chế độ riêng. Giữ 107 ID của D12.4. Kiểm chữ ký gói tình trạng và ảnh gắn với đúng dữ liệu gốc. Tạm ẩn chi nhánh có bằng chứng bất lợi, chặn gợi ý và lượt ghé mới, giữ nguyên lịch cũ kèm cảnh báo. Chưa xác minh khác với đang mở. Khi hết hạn, dấu hiệu hoạt động trở về chưa xác minh. Mở lại phải có căn cứ đúng chi nhánh. Tối đa bốn ảnh có quyền kèm tác giả, nguồn, giấy phép. Tách ảnh tại nguồn, nhúng có phép do khách chủ động tải và tìm ảnh theo địa điểm. Liên kết không tính vào độ phủ ảnh.

**D11c · Explore.** Ưu tiên ảnh thật, không gian, hoạt động, vị trí và liên kết tham khảo trên 77 điểm. Giá tùy chọn, không đặt chỉ tiêu độ phủ giá. Chỉ áp dụng trần khi khách yêu cầu. Thiếu giá vẫn được xem và thêm tay, không đủ căn cứ để xác nhận tổng trong ngân sách. Wander có thể ra mắt trước khi Discovery tự động hóa hoàn toàn. D11 hoàn tất phạm vi kỹ thuật MVP sandbox với gói D11c, chưa sẵn sàng production. Còn 49 điểm thiếu ảnh, cần kiểm tra độ mới, hoàn thiện tự động hóa và quy trình cập nhật production. Truy vấn phức tạp vẫn có thể bỏ sót điểm phù hợp.

Tên khách nhìn thấy là **Explore**. Giữ `#library`, API, khóa lưu trữ và tên module cũ để đọc lại chuyến. Điều hướng chung nối Home, My Projects và Explore. Trong chuyến, cho mở cạnh lịch trên desktop, trên màn hình hẹp trả về đúng chuyến, ngày và vị trí thao tác.

Ưu tiên địa điểm thật, đa dạng, có ảnh đúng chi nhánh. Tìm tiếng Việt có hoặc không dấu, lọc nhóm, xem danh sách, bản đồ và chi tiết. Hiện tên, khu vực, địa chỉ, hoạt động, giá, giờ, mô tả, ảnh và liên kết theo dữ kiện có căn cứ. Hiện nguồn, ngày đối chiếu và giới hạn quan trọng. Phân biệt link trực tiếp với truy vấn tìm kiếm. Không dùng Google Maps API hoặc YouTube.

- Chế độ thật chỉ cho khám phá, gợi ý và tạo lượt mới từ danh mục hợp lệ. Kho rỗng hoặc lỗi đọc phải báo rõ. Không lấy điểm mẫu, phiên cũ hay cache lịch sử để bù. Dữ liệu lịch sử vẫn giúp đọc lại chuyến.
- Cho dùng dataset khởi tạo có nguồn và quyền phù hợp. Phải nhận diện đúng nơi, có vị trí đủ phân biệt chi nhánh và truy được nguồn. READY dùng cho mục đích đã xét. PARTIAL được hiển thị với giới hạn, cho tự thêm khi đã cảnh báo. LEAD và QUARANTINE ở nội bộ. Chưa có ảnh, giá hay giờ không tự làm mất quyền hiển thị.
- Kiểm tra độ tin cậy riêng với quyền sử dụng. Không suy diễn giá, lịch mở cửa, tiện ích, vị trí hay độ phù hợp từ thông tin thiếu hoặc mâu thuẫn. Ghim tâm vùng chỉ để định hướng. Không tính khoảng cách khi thiếu tọa độ.
- Lưu trải nghiệm là lưu ý định. Phải chọn chi nhánh cụ thể trước khi xếp. Giữ riêng hai danh sách đã lưu. Khi thêm, giữ điểm và chuyến qua các bước thiết lập. Cho tạo lượt mới hoặc gắn nơi vào sự kiện sẵn có.
- Với sự kiện, lọc theo khoảng ngày giao nhau, kể cả qua nửa đêm. Mặc định từ hôm nay đến hết ngày thứ 30 tiếp theo hoặc theo ngày của chuyến. Giữ bộ lọc khi quay lại. Suất có ID, nơi, giờ và giá vé riêng. Một địa điểm có thể có nhiều suất. Không tự sinh lịch diễn từ giờ mở cửa.

## Lịch theo giờ

Desktop hiển thị một cột mỗi ngày, chia trang tối đa bảy ngày và ghi rõ khoảng đang xem. Điện thoại hiện một ngày và dải chọn ngày. Làm mờ phần ngoài khung chuyến. Cho tạo bằng nút hoặc kéo chọn. Có biểu mẫu tương đương cho bàn phím và cảm ứng.

Mỗi lượt ghé có **Visit ID** độc lập với địa điểm, suất và tên hiển thị. Có tên, danh mục, giờ bắt đầu, kết thúc và thời lượng dương. Vị trí có thể bổ sung sau. Các nhóm gồm Tham quan, Ăn uống, Cà phê, Giải trí, Di chuyển, Nghỉ ngơi và Khác.

- Sửa, thay nơi, kéo thả, dời ngày giờ và đổi thời lượng giữ ID. Nhân bản sinh ID mới. Xóa và hoàn tác đúng lượt. Gắn nơi vào hẹn giữ khung nếu vừa. Nêu tác động và xin xác nhận nếu phải đổi giờ ngoài quyền đã cho.
- Dùng chung kiểm tra lịch cho thao tác tay và AI. Kiểm tra phạm vi, trùng giờ, thời lượng, chặng, mốc cố định và ngân sách trước khi ghi. Báo cụ thể chỗ vướng. Giờ mở cửa là tham khảo. Thời lượng ước tính trong Explore sandbox không khóa thao tác tay.
- Chỉ tính chặng đi bộ một lần nếu đã có mục Di chuyển tương ứng. Cho nhập nơi đi và đến. Không bảo đảm kịp giờ nếu chưa tính được chặng.
- Suất cố định phải nằm trọn trong chuyến và qua các kiểm tra. Giữ ID suất cùng Visit ID, chặn trùng, kéo, sửa và nhân bản. Cho xóa rồi chọn lại.
- Tách giá món, vé, workshop, giá nhóm và giá trọn lượt mỗi người. Hiện phần đã biết, tổng nhóm khi có căn cứ và số lượt thiếu giá. Giá chưa biết khác miễn phí. Vé chuẩn được báo riêng, không tính hai lần.
- Tự lưu nháp theo chuyến. Chốt giữ lịch, số người và giá tại lúc chốt. Chỉnh tiếp, làm mới nguồn hoặc thu hồi dữ kiện không viết lại bản chốt. Chỉ khách chủ động cập nhật lịch đã chốt mới thay phiên bản đó. Giữ khả năng mở lịch cũ theo ngày giờ đã tính và hoàn tác sau tải lại khi còn hợp lệ.

## Trợ lý

**Hỏi ý kiến AI** giữ hội thoại, tham chiếu, model và quyền sửa theo chuyến. Mặc định **Luôn hỏi trước khi sửa**, kể cả chuyến cũ. Xem trước và xác nhận một lần cho cả nhóm thay đổi, gồm cả lệnh Hoàn tác trong chat. **Tự áp dụng vào nháp** chỉ dành cho lệnh đơn rõ ràng, hợp lệ và hoàn tác được. Thay đổi nhiều lượt vẫn phải xem trước. Tìm, hỏi thông tin, tư vấn và mô phỏng chỉ đọc. Khách tự chốt.

Khi thiếu thông tin, hỏi từng bước, giữ câu trả lời khi quay lại, cho bỏ qua sở thích tùy chọn. Tiếp theo không cấp quyền ghi. Chọn theo thứ tự giờ của lượt có địa điểm rồi giữ Visit ID. Mơ hồ, xung đột, thay đổi quyền hoặc nháp khác phiên bản đều dừng. Kiểm tra lại nguồn, lịch, quyền và khóa ghi trước khi lưu. Chỉ báo thành công khi có biên nhận. Xem [hợp đồng công cụ](docs/architecture.md#điều-phối-và-quyền-sửa-nháp).

**Lập lịch cùng AI** dùng thời gian đã chọn và hỏi lần lượt số người, vibe, món hoặc hoạt động, phường, ngân sách, phương tiện và nơi muốn ghé. Xem phương án chỉ tính tác động. Xác nhận áp dụng mới ghi. Giữ các hẹn thủ công. Nếu nháp mới thay đổi tác động thì cho xem lại và xác nhận lại.

Cả hai công cụ chọn từ ID hợp lệ. Xét bằng chứng đúng nhánh và ràng buộc của khách trước khi tự xếp. Điểm có thể hiển thị vẫn có thể thiếu căn cứ để đề xuất. Với gói Explore, tự xếp cần giờ phù hợp và giá trọn lượt khi có trần. Nêu nhu cầu chưa đáp ứng. Ưu tiên phường đã chọn, giải thích khi phải tìm ngoài vùng. Không coi sở thích là điều kiện đã xác minh.

LLM chỉ đề xuất. Ứng dụng giữ quyền, tính lịch và chặn phản hồi muộn. Khi model lỗi, dùng phần đã kiểm tra, luật cục bộ hoặc hỏi lại. Khách vẫn tự xếp được. Trần OpenAI chung hai repo là **45 USD**, gồm giữ chỗ, retry và phí chưa rõ. Phải được duyệt trước khi phát sinh chi phí.

### Truy xuất Explore trong chuyến

Với gói Explore có nhãn theo nguồn, tìm kiếm và bước tìm ứng viên của Hỏi ý kiến AI dùng chung điều kiện trên từng chi nhánh. Ghép tên, địa bàn, món, hoạt động, đặc điểm và tiện ích đã ghi nhận. Điều kiện bắt buộc phải cùng khớp. “Ưu tiên” chỉ đổi thứ tự khi còn điều kiện chính. Có thể loại một tên hoặc loại cơ sở rõ ràng. Thiếu dữ liệu không chứng minh sự vắng mặt của một tiện ích. Khi chưa hiểu điều kiện bắt buộc, trả rỗng hoặc hỏi lại.

Gợi ý tránh mưa dựa vào không gian trong nhà, không bảo đảm cả hành trình có mái che. Chỗ ngồi ngoài trời cần thông tin cụ thể hơn nhãn ngoài trời. Kết quả khám phá chưa xác nhận còn chỗ, giờ hay tổng chi phí. Giữ kiểm tra lịch, quyền ghi và biên nhận riêng. Phạm vi nghiệm thu là truy xuất cục bộ trên sandbox, chưa nghiệm thu hội thoại phức tạp với model thật.

Khi chỉ khám phá, trả thẻ đúng tiêu chí ngay cả lúc lịch kín. Hỏi thông tin theo thẻ dùng đúng chi nhánh và nêu rõ phần chưa biết. Khi khách yêu cầu khớp lịch, thử giờ và chặng trước khi đề xuất. Chọn xem một thẻ chưa cho phép ghi. Khi khách yêu cầu áp dụng, kiểm lại dữ kiện, lịch và quyền theo chuyến. Sau khi hủy câu hỏi, lời đổi ý mơ hồ không được tự hoàn tác lần chỉnh tay.

## Điều kiện phát hành

Wander có thể ra mắt với dataset khởi tạo được phép sử dụng khi Discovery chưa tự động hóa hoàn toàn. Mục tiêu mở rộng là 50–100 địa điểm thật, ưu tiên nhiều nhu cầu trong vùng đi được thành chuyến. Không đòi đối tác xác thực, chữ ký doanh nghiệp hay admin duyệt từng điểm. Giữ chữ ký nội bộ Discovery → Wander cho phát hành tự động. Phải kiểm tra luồng khách, quyền dữ liệu, an toàn lưu lịch và độ tin cậy của bản phát hành thực tế. Kết quả sandbox không cấp quyền xuất bản.

## Tra cứu

[Kiến trúc và Agent](docs/architecture.md) · [Quy tắc dữ kiện](docs/data-policy.md) · [Tích hợp](docs/integration.md) · [Nghiệm thu](docs/testing.md) · [Đối chiếu SPEC cũ](docs/history/index.md) · [Chạy thử](README.md)

### W3 · Đối chứng Agent trong Explore

`npm run explore` và `npm run explore:ai` khi không có cờ live dùng mock. Giữ Demo cục bộ làm lựa chọn ban đầu. Máy chủ thử riêng dùng gói D13 đã ký, không có quyền duyệt Library. Chỉ bật OpenAI khi được duyệt đúng phạm vi. Lỗi, hết lượt hoặc phí chưa rõ phải giữ khả năng thao tác tay và báo giới hạn khi cần model. Thẻ duy nhất không cần xếp hạng. Tham chiếu thứ tự lịch chỉ dùng các lượt gắn địa điểm theo giờ. Model không cấp quyền ghi.

Pilot W3 tách khỏi trải nghiệm thủ công. So sánh sáu đầu vào cố định với Low và Medium, không retry, tối đa 12 lượt và 1 USD trong trần chung 45 USD. Không dùng kết quả mock để kết luận chất lượng model. Xem [rubric](scripts/w3/rubric.md) và [cách thử](docs/testing.md#w3).

Đã đo W3 trên `db8f79a` (21/12/2026), 12 lượt GPT-5.4 mini, 0,044244 USD. Cả sáu lượt phân tích ý định đều không qua kiểm tra. Ba lượt Medium hết 900 token. Khi phát lại trong Explore, luật cục bộ đạt 3/6, Low 2/6, Medium 3/6 gồm một ca dùng luật dự phòng. Chưa có bằng chứng để đổi mặc định. Giữ 2.10a.6 mở cho đến khi xử lý được tham chiếu lượt ghé, điều kiện bắt buộc và câu hỏi tiếp nối có căn cứ. Chưa nghiệm thu hội thoại live đầu cuối.
