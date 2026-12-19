# Dữ liệu khách được thấy và dữ liệu dùng để xếp

## Explore D11c

Ưu tiên ảnh đúng chi nhánh, vibe, hoạt động, vị trí và liên kết. Ảnh cũ chỉ cho biết cảnh lúc chụp. Giữ tác giả, giấy phép, liên kết, thay đổi và hash. Dùng biểu tượng khi thiếu ảnh. Mỗi đặc điểm có nguồn và loại căn cứ trong `explore.features`. Phân biệt thẻ bản đồ, quan sát từ ảnh, thông tin cơ sở, nhận xét và gợi ý biên tập. Gợi ý dùng để khám phá và ưu tiên mềm, không tạo `topicEvidence`. Không suy từ tên, nhóm hay Wi-Fi. Đường dẫn do website giới thiệu có thể chỉ thuộc thương hiệu. Link tìm kiếm sinh từ tên và địa chỉ nằm riêng ngoài nguồn.

Giá tùy chọn, không đặt KPI độ phủ. Chỉ kiểm trần theo yêu cầu khách. Không loại điểm thiếu giá khi duyệt danh sách thông thường. Khi có trần, cần giá trọn lượt để tự xếp. Thiếu giá khác miễn phí, vé vẫn tính riêng.

## Danh mục hiện hành

Dùng `public/shared-library.js` và `public/data.js`. Kiểm tra ID, phiên bản và trạng thái khi đồng bộ. Tên, ghim hoặc giá từng lưu chỉ giúp hiển thị lịch sử nếu nguồn mới không còn mục đó. Không mượn dữ kiện đã rút để tạo đề xuất. Khi nguồn đổi giữa đề xuất và ghi, thử lại trên dữ liệu mới. Mất căn cứ quyết định thì hỏi lại, mất thông tin phụ thì bỏ phần đó.

| Dữ kiện | Cho xem | Cho dùng |
|---|---|---|
| Tên, vị trí | Nhánh truy nguyên được và có quyền hiển thị | Đúng ID ở lần đọc mới nhất. Không gộp theo tên thương hiệu |
| Món, hoạt động, vibe | Ghi rõ căn cứ, nguồn và tính chủ quan | `topicEvidence` đúng nhánh, không lấy ghi chú chung làm chứng cứ |
| Giờ | Tham khảo hoặc chưa rõ | Không khẳng định đang mở. Với Explore cần cửa sổ phù hợp để tự xếp. Suất cần mốc riêng |
| Giá | Đơn vị, phạm vi, nguồn, mốc đối chiếu | Giá cả lượt mỗi người mới dùng cho tổng. Tách vé chuẩn, miễn giảm và tour khác. Không suy từ món hoặc combo |
| Ảnh, liên kết | Chỉ dùng ảnh đúng chủ thể và giấy phép. Link tham khảo ghi rõ đích | Không dùng ảnh, mạng xã hội hay URL đơn độc để xác nhận giá, tiện ích hoặc quyền |
| Tọa độ | Ghim khi có căn cứ. Tâm vùng có cảnh báo | Không suy ra lối vào, quãng đường hoặc khu vực chưa xác minh |

[Quy tắc JSON v1](library-handoff-v1.md) quy định trường tùy chọn, nguồn, ảnh và giá. Quyền lưu, hiển thị, chuyển cho model và dùng thương mại phải được kiểm tra riêng. Giữ attribution bản đồ và từng ảnh, kể cả khi có bản sao local. Không gửi dữ liệu chuyến cho nhà cung cấp bản đồ.

## Tiền và lịch

Mỗi mức giá đã duyệt lưu cùng URL và ngày đối chiếu của nguồn, kể cả khi cùng URL báo mức mới. Màn duyệt mặc định giữ giá đang dùng và cho admin chọn giá của lô mới nếu có xung đột. Library hiển thị nguồn của giá đang dùng và các mức khác đã ghi nhận. Giá được chọn dùng cho nháp, còn bản chốt giữ giá đã lưu khi chốt. Giá của Library cũ vẫn đọc được và ghi cần đối chiếu lại nếu nguồn chưa gắn được chính xác với mức giá.

Áp ngân sách chuyến và trần riêng từng bữa cùng lúc. Cách hiểu trong Agent:

- **“Quanh 200k/người”** là mục tiêu mềm. Ưu tiên gần 200.000 ₫ với biên độ MVP ±15% (170.000–230.000 ₫/người). Trong vùng này, cân nhắc độ phù hợp, quãng đường và chất lượng nguồn.
- **“Tầm 200–300k/người”** ưu tiên phương án trong khoảng. Có thể đưa lựa chọn rẻ hơn nếu phù hợp và ghi rõ giá. 300.000 ₫/người là trần tự xếp đến khi khách nới.
- **“Tối đa 200k/người”** đặt trần cứng 200.000 ₫/người.
- Có thể đưa quán chưa xác minh giá vào danh sách. Nếu khách chọn quán đó cho bữa có ngân sách, hỏi khách chấp nhận giá chưa rõ hay muốn đổi sang quán có giá. Khi giá còn thiếu, chỉ báo phần chi phí đã biết. Nếu chưa biết thời gian di chuyển và có mốc sát phía sau, hỏi trước khi tự ghi. Dữ kiện thiếu nguồn giữ trạng thái “chưa xác minh”.

Việc khách chấp nhận thông tin thiếu không biến giá thành số hay xác nhận đủ tiền. Trong Explore, lập lịch tự động theo trần phải loại ứng viên thiếu giá trọn lượt. `standardAdmissions` kiểm tra vé, đơn vị, khoảng giờ và hạn trước khi ghi phần vé riêng. Đọc lại bản chốt bằng giá và vé đã lưu. Không thay đổi lịch sử do giá hiện tại.

## Phường và nền bản đồ

II.5 mở ba phường trung tâm: Hoàn Kiếm (00070), Cửa Nam (00082) và Ba Đình (00004). Tên và mã theo [Nghị quyết 1656/NQ-UBTVQH15](https://congbao.chinhphu.vn/tai-ve-van-ban-so-1656-nq-ubtvqh15-45110-56820?format=pdf) và [Quyết định 19/2025/QĐ-TTg](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45430/57438-1-2025919-92019-2025-qd-ttg.pdf), áp dụng từ 01/07/2025. Hồ Gươm và Phố cổ tiếp tục là nhãn khu vực du lịch của Library và dữ liệu chuyến cũ. Không tự chuyển nhãn du lịch thành phường.

Bản đồ dùng [dữ liệu OpenStreetMap theo ODbL](https://www.openstreetmap.org/copyright), tải ngày 26/11/2026. Tệp `public/assets/hanoi-wards.geojson` lưu các vòng biên ghép từ đoạn biên trong ba quan hệ, giữ nguyên tọa độ WGS84. Nguồn từng phường là [Hoàn Kiếm, quan hệ 19331651 phiên bản 13](https://www.openstreetmap.org/relation/19331651), [Cửa Nam, quan hệ 19331653 phiên bản 15](https://www.openstreetmap.org/relation/19331653) và [Ba Đình, quan hệ 19331652 phiên bản 16](https://www.openstreetmap.org/relation/19331652). Các đoạn được cập nhật lần lượt đến 24/11, 24/11 và 21/11/2026. Tệp có thể tải lại độc lập, dùng làm bản đồ tham khảo. Khi hình học không tải được, danh sách tên và chi tiết vẫn dùng được.

Phường của các mục demo Hoàn Kiếm được đối chiếu bằng tọa độ với ba vùng này. Với các mục trải dài như chợ đêm hoặc dạo hồ, phường tương ứng với điểm ghé demo. Ví dụ kiểm chứng độc lập gồm [Đền Ngọc Sơn trong kế hoạch 37/KH-UBND](https://datafiles.hanoi.gov.vn/gov-hni/6249/VanBan/2026/1/26/KH-37-2026.pdf) và [Chợ Đồng Xuân trong phụ lục kế hoạch cải tạo chợ](https://datafiles.hanoi.gov.vn/gov-hni/6244/VanBan/2026/3/23/PL2KH-116-2026.pdf). Phường Cửa Nam có Nhà hát Lớn Hà Nội tại số 1 Tràng Tiền, đối chiếu [văn bản của Sở Văn hóa và Thể thao](https://sovhtt.hanoi.gov.vn/wp-content/uploads/2025/07/cv-2935-svhtt-qlnt.pdf). Mục này dùng thời lượng demo để tham quan bên ngoài, giá và giờ mở cửa để trống. Ba Đình chưa có mục demo đã xác minh. Kem Tràng Tiền chưa gán phường vì mục Library cũ chưa ghi chi nhánh. Chi tiết phường chỉ liên kết tới các mục Library có căn cứ.

Đây là nguồn gốc bộ ranh giới và ví dụ thử. Bản đồ Explore dùng Leaflet, giữ danh sách khi nền không tải. Tách lựa chọn phường khỏi việc chỉ mở xem. Ứng viên OSM chưa được gán phường đáng tin vẫn có thể xem theo vị trí.

## Sự kiện và lịch sử

Explore có mục Sự kiện. Từ điều hướng chính, mặc định lọc từ hôm nay theo giờ Hà Nội đến hết ngày thứ 30 tiếp theo. Từ trong chuyến, mặc định dùng các ngày có trong khung chuyến. Một suất xuất hiện nếu giao với khoảng ngày đang xem, kể cả khi kéo qua nửa đêm. Quay lại từ chi tiết giữ khoảng ngày. Mỗi thẻ hiện tên, ngày, giờ, nơi tổ chức, cộng với giá vé mỗi người, miễn phí hoặc chưa biết giá.

Địa điểm và suất có ID riêng. Hai suất cùng tên có thể cùng địa điểm nhưng khác giờ và giá. Khi thêm vào nháp, tạo một lượt có ID riêng và tham chiếu ID suất. Chi tiết có lối về địa điểm nếu đã liên kết. Cho chọn hoặc tạo chuyến từ Explore chung. Khi vào từ chuyến, giữ chuyến đã mở. Suất đang chọn được giữ qua bước thiết lập và tải lại.

Giữ nhãn demo trong môi trường thử. Ví dụ II.6, nguồn sự kiện II.7, ngày đối chiếu, ảnh và ngoại lệ cũ nằm tại [bản lưu](history/SPEC-D11b.1.txt), dòng 24–32 và 62. Đó không phải danh sách suất hiện hành.
