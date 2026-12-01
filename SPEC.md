# NonLa Wander — Đặc tả sản phẩm đã duyệt

Tài liệu dùng để triển khai và nghiệm thu. Trạng thái code của repo trên máy phát triển cần được đối chiếu riêng.

## 1. Mục tiêu và phạm vi

Giúp khách Việt khám phá món ăn, hoạt động, địa điểm và sự kiện ở Hà Nội, rồi lập lịch trước chuyến đi. Khách có thể hoàn thành toàn bộ hành trình bằng thao tác thủ công hoặc sử dụng AI bất kỳ lúc nào trong chuyến. Thiết kế ưu tiên điện thoại, gợi cảm giác cẩm nang đi bộ Hà Nội. Prototype dùng một tập nhỏ địa điểm demo quanh Hồ Gươm, Phố cổ và Cửa Nam. Đi bộ là phương tiện tính được trong phạm vi ban đầu. Giao diện cần thể hiện phạm vi dữ liệu và phương tiện được hỗ trợ.

## 2. Chuyến đi và đầu vào

Tạo chuyến từ Home hoặc My Projects. Mỗi chuyến có một lịch theo giờ, các mục đã lưu, một cuộc trò chuyện và tiến độ lập lịch AI riêng. Mỗi bước mở chuyến có một quyết định.

1. Chọn ngày và giờ bắt đầu, kết thúc theo giờ Hà Nội. Kết thúc phải sau bắt đầu. Giữ dữ liệu đã nhập và bước hiện hành khi tải lại.
2. Chọn Tự xếp lịch hoặc Nhờ AI lập lịch. Cả hai mở cùng lịch nháp trống. Lựa chọn thứ hai mở ngay công cụ Lập lịch cùng AI. Cho quay lại sửa thời gian trước khi chọn cách lập lịch. Chuyến đã thiết lập mở thẳng vào lịch.

Khách có thể đổi tên chuyến và lưu địa điểm hoặc trải nghiệm trước khi có ngày. Số người là số nguyên dương, mặc định 1 khi chưa có giá trị. Ngân sách ₫/người áp dụng cho cả chuyến. Lập lịch cùng AI dùng thời gian đã chọn và thu thập số người, vibe, món/hoạt động, khu vực, ngân sách mỗi người, phương tiện và các địa điểm muốn ghé. Chat tiếp nhận câu hỏi tự do về chuyến. Đi bộ là phương tiện hiện có dữ liệu để tính.

## 3. Khám phá và thư viện

Home, My Projects và Library dùng thanh điều hướng chung trên đầu trang. Trong chuyến, Thư viện mở cạnh lịch trên desktop và có lối quay về lịch trên màn hình hẹp. Khách tìm bằng từ khóa tiếng Việt có hoặc không dấu. Dữ liệu demo cho biết khu vực, giá, thời lượng và giờ mở cửa khi có.

Lưu một trải nghiệm ghi nhận ý muốn thử. Lưu một địa điểm ghi nhận nơi cụ thể. Hai danh sách lưu riêng và có thể giữ mục khi chuyến chưa có thời gian. Khách chọn một địa điểm cụ thể trước khi đưa trải nghiệm vào lịch. Khi chọn Thêm vào lịch, giữ địa điểm và chuyến đã chọn qua các bước còn thiếu. Tạo một lượt mới hoặc gắn địa điểm vào sự kiện hiện có tùy điểm bắt đầu của thao tác.

### Nhập thử dữ liệu có nguồn

II.7 lưu nguồn và ngày đối chiếu theo từng mục trong `public/library-sources.js`. [Công văn 2935 của Sở Văn hóa và Thể thao Hà Nội](https://sovhtt.hanoi.gov.vn/wp-content/uploads/2025/07/cv-2935-svhtt-qlnt.pdf), đối chiếu ngày 26/11/2026, xác nhận Nhà hát Lớn Hà Nội ở số 1 Tràng Tiền, phường Cửa Nam. Mục giữ ID `nha-hat-lon`. Chi phí và giờ mở cửa chưa biết. Thời lượng ghé ngoài 35 phút và tọa độ là dữ liệu ước tính của ứng dụng. Liên kết Chụp ảnh thuộc dữ liệu demo trước đó.

Công văn cũng ghi giờ được chấp thuận của suất Lũy đá bất tử tại Nhà hát Lớn lúc 20:00 ngày 27/07/2025 theo giờ Hà Nội. Library hiển thị đây là lịch công bố. Giờ kết thúc, giá vé và việc suất diễn có thực sự diễn ra chưa được xác nhận. Suất chỉ hiện khi giờ bắt đầu thuộc khoảng ngày đang lọc và chưa thể thêm vào lịch cố định qua Library hay AI. Bốn suất tháng 12/2026 vẫn mang nhãn Sự kiện demo.

II.7.e lưu ảnh đại diện tách khỏi nguồn xác minh dữ liệu. Ảnh mặt tiền Nhà hát Lớn của [The Hanoian trên Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Nh%C3%A0_h%C3%A1t_L%E1%BB%9Bn_H%C3%A0_N%E1%BB%99i_-_2022-09-02_02.jpg) được thu nhỏ sang WebP và giữ giấy phép [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Suất Lũy đá bất tử dùng cùng ảnh với chú thích “Địa điểm tổ chức” cho đến khi có poster đủ quyền sử dụng. Trên thẻ, ảnh chiếm khung 3:2 cạnh thông tin. Poster giữ toàn khung khi thu nhỏ và có ảnh lớn trong chi tiết. Mục thiếu ảnh dùng biểu tượng có sẵn. Ảnh thẻ tải khi gần khung nhìn và có dự phòng khi lỗi. Chat dùng thumbnail cho gợi ý địa điểm có ảnh.

Khi nhập đợt mới, phân loại nguồn theo chi nhánh, món hoặc hoạt động, và suất. Đối chiếu tên và địa chỉ trước khi sửa khóa ID hiện có trong `sourcedPlaces`. Một chi nhánh khác địa chỉ dùng khóa riêng. Mỗi suất dùng khóa riêng trong `sourcedSessions`, giữ khóa khi cập nhật cùng một suất và dẫn tới ID đúng nơi tổ chức. Cập nhật cùng khóa thay thông tin của mục hiện có. Nguồn ghi tên trang hoặc đơn vị, URL, ngày kiểm tra ISO và các trường đã đối chiếu. Chỉ cập nhật quan hệ món, hoạt động và phường khi có căn cứ. `cost` là chi phí dự kiến cho một người trong cả lượt ghé, `price` của suất là giá vé mỗi người. Giá từng món ghi riêng trong đối chiếu nguồn. Giá chưa biết để trống, giá miễn phí dùng `0`. Chạy `npm test` sau mỗi đợt nhập.

### Sự kiện theo ngày

Library có mục Sự kiện. Từ điều hướng chính, mặc định lọc từ hôm nay theo giờ Hà Nội đến hết ngày thứ 30 tiếp theo. Từ trong chuyến, mặc định dùng các ngày có trong khung chuyến. Một suất xuất hiện nếu giao với khoảng ngày đang xem, kể cả khi kéo qua nửa đêm. Quay lại từ chi tiết giữ khoảng ngày. Mỗi thẻ hiện tên, ngày, giờ, nơi tổ chức, cộng với giá vé mỗi người, miễn phí hoặc chưa biết giá.

Địa điểm và suất có ID riêng. Hai suất cùng tên có thể cùng địa điểm nhưng khác giờ và giá. Khi thêm vào nháp, tạo một lượt có ID riêng và tham chiếu ID suất. Chi tiết có lối về địa điểm nếu đã liên kết. Cho chọn hoặc tạo chuyến từ Library chung. Khi vào từ chuyến, giữ chuyến đã mở. Suất đang chọn được giữ qua bước thiết lập và tải lại.

Dữ liệu minh họa mang nhãn Sự kiện demo. Bộ II.6 gồm Hòa nhạc cuối tuần tại Nhà hát Lớn ngày 18/12/2026 lúc 17:30–19:00 và 19:30–21:00, Ký ức phố cổ miễn phí tại Nhà cổ 87 Mã Mây ngày 19/12 lúc 16:00–17:00 và Đêm nghệ thuật chưa biết giá vé từ 23:30 ngày 19/12 đến 00:30 ngày 20/12. Các giờ, chương trình và vé của bộ này là dữ liệu minh họa. Chuyến mẫu chạy từ 16:00 ngày 18/12 đến 02:00 ngày 20/12/2026, theo giờ Hà Nội.

### Phường hành chính và bản đồ

II.5 mở ba phường trung tâm: Hoàn Kiếm (00070), Cửa Nam (00082) và Ba Đình (00004). Tên và mã theo [Nghị quyết 1656/NQ-UBTVQH15](https://congbao.chinhphu.vn/tai-ve-van-ban-so-1656-nq-ubtvqh15-45110-56820?format=pdf) và [Quyết định 19/2025/QĐ-TTg](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45430/57438-1-2025919-92019-2025-qd-ttg.pdf), áp dụng từ 01/07/2025. Hồ Gươm và Phố cổ tiếp tục là nhãn khu vực du lịch của Library và dữ liệu chuyến cũ. Không tự chuyển nhãn du lịch thành phường.

Bản đồ dùng [dữ liệu OpenStreetMap theo ODbL](https://www.openstreetmap.org/copyright), tải ngày 26/11/2026. Tệp `public/assets/hanoi-wards.geojson` lưu các vòng biên ghép từ đoạn biên trong ba quan hệ, giữ nguyên tọa độ WGS84. Nguồn từng phường là [Hoàn Kiếm, quan hệ 19331651 phiên bản 13](https://www.openstreetmap.org/relation/19331651), [Cửa Nam, quan hệ 19331653 phiên bản 15](https://www.openstreetmap.org/relation/19331653) và [Ba Đình, quan hệ 19331652 phiên bản 16](https://www.openstreetmap.org/relation/19331652). Các đoạn được cập nhật lần lượt đến 24/11, 24/11 và 21/11/2026. Tệp có thể tải lại độc lập, dùng làm bản đồ tham khảo. Khi hình học không tải được, danh sách tên và chi tiết vẫn dùng được.

Phường của các mục demo Hoàn Kiếm được đối chiếu bằng tọa độ với ba vùng này. Với các mục trải dài như chợ đêm hoặc dạo hồ, phường tương ứng với điểm ghé demo. Ví dụ kiểm chứng độc lập gồm [Đền Ngọc Sơn trong kế hoạch 37/KH-UBND](https://datafiles.hanoi.gov.vn/gov-hni/6249/VanBan/2026/1/26/KH-37-2026.pdf) và [Chợ Đồng Xuân trong phụ lục kế hoạch cải tạo chợ](https://datafiles.hanoi.gov.vn/gov-hni/6244/VanBan/2026/3/23/PL2KH-116-2026.pdf). Phường Cửa Nam có Nhà hát Lớn Hà Nội tại số 1 Tràng Tiền, đối chiếu [văn bản của Sở Văn hóa và Thể thao](https://sovhtt.hanoi.gov.vn/wp-content/uploads/2025/07/cv-2935-svhtt-qlnt.pdf). Mục này dùng thời lượng demo để tham quan bên ngoài, giá và giờ mở cửa để trống. Ba Đình chưa có mục demo đã xác minh. Kem Tràng Tiền chưa gán phường vì mục Library cũ chưa ghi chi nhánh. Chi tiết phường chỉ liên kết tới các mục Library có căn cứ.

## 4. Hỏi ý kiến AI và Lập lịch cùng AI

Hai công cụ mặc định chạy luật cục bộ. Chế độ AI ở bước 1.7 gửi tối đa 8 ứng viên từ Library đã lọc theo yêu cầu, kèm thời gian chuyến, số người, ngân sách, phường ưu tiên và các khung đã bận. Chỉ gửi suất có đủ giờ và nằm trọn trong chuyến. Model trả 2–3 phương án khác tập ID khi đủ ứng viên, hoặc 1 khi chỉ có 1 ứng viên. Máy chủ và trình duyệt kiểm tra mọi ID theo đúng danh sách đã gửi. Lịch và các thời điểm áp dụng do bộ tính lịch quyết định. Desktop mở một panel bên phải lịch tại một thời điểm. Trên màn hình hẹp, panel mở toàn màn hình và khi đóng trả về đúng chuyến, ngày đang xem và nút đã mở công cụ.

### Hỏi ý kiến AI

Hội thoại tự do lưu theo từng chuyến. Câu hỏi tư vấn, kể cả câu có chữ “thêm”, chỉ nhận câu trả lời. Lệnh rõ về một đối tượng mở bản xem trước. Chỉ bấm Áp dụng vào nháp mới ghi sau khi bộ tính lịch kiểm tra lại. Hỏi lại khi thiếu tên nơi, ngày, giờ hoặc có nhiều đối tượng phù hợp. Khi xung đột, nêu lý do và giữ nháp. Khi ghi thành công, nêu thay đổi và cho hoàn tác. Đề xuất dùng để cân nhắc giữ cách xem trước và kiểm tra lại lịch trước khi ghi.

Với câu hỏi về sự kiện, chat liệt kê các suất giao với thời gian chuyến và liên kết chi tiết. Lệnh thêm đủ thông tin dùng cùng thao tác kiểm tra và lưu như Library. Khi còn nhiều suất cùng tên phù hợp, hỏi khách chọn giờ. Khi khách nêu nhiều tên, chat liệt kê các chương trình kèm giờ và hỏi chọn suất trước khi ghi. Câu hỏi so sánh hoặc tư vấn chỉ trả thông tin và giữ nguyên nháp.

Nếu khách nêu ngày cụ thể, chat khớp theo ngày bắt đầu của suất ở Hà Nội, kể cả khi kiểm tra ứng viên ngoài khung chuyến. Ngày, thứ và giờ đều phải khớp trước khi thêm. Các suất khác có thể xuất hiện dưới dạng liên kết để khách tự xem. Bộ lọc theo ngày của Library vẫn dựa trên phần thời gian giao nhau.

Trong Hỏi ý kiến AI, khách chọn model từ danh sách ứng dụng có thể chạy. Bản local dùng Demo cục bộ hoặc model do cấu hình máy chủ bật, lưu lựa chọn theo chuyến và trở về mặc định nếu model đã lưu mất khả dụng. Dấu + nhận một tệp văn bản UTF-8 dạng .txt hoặc .md, tối đa 100 KB (100.000 byte) mỗi tin nhắn. Sau khi gửi, lịch sử giữ tên tệp và kết quả đối chiếu. Nội dung được đọc trong trình duyệt và dùng cho lần gửi đó. Demo đối chiếu tên địa điểm trong tệp với Library. Chỉ lời nhắn của khách có thể yêu cầu sửa lịch. Nếu ghi hội thoại thất bại, bản đang soạn vẫn có thể sửa, gỡ tệp hoặc gửi lại trong phiên hiện tại. Khi gửi lệnh sửa lịch qua chat, ghi thay đổi lịch và hội thoại cùng nhau.

### Lập lịch cùng AI

Dùng thời gian chuyến đã chọn. Mỗi bước hiển thị một câu hỏi, tiến độ và giá trị đã có để sửa. Vibe có thể chọn nhiều mục. Câu hỏi phường dùng chung bộ chọn với mục Phường ưu tiên trong lịch nháp. Với câu mở, nhập qua + Khác và giữ các lựa chọn đã chọn. Bấm Xác nhận để đi tiếp, Quay lại để sửa, hoặc Bỏ qua ở bước tùy chọn. Tiến độ và câu trả lời lưu riêng theo chuyến, kể cả khi chuyển công cụ hoặc tải lại.

Trong bộ chọn, mở tên hoặc vùng trên bản đồ để xem chi tiết. Nút Ưu tiên phường này thêm phường, mỗi pill có thể bỏ riêng. Không ưu tiên khu vực xóa lựa chọn hiện tại. Trong câu hỏi AI, lựa chọn tự lưu như câu trả lời và chỉ Xác nhận mới sang bước kế. Trong tùy chỉnh chuyến, Xác nhận lưu lựa chọn. Lưu sở thích chỉ cập nhật chuyến đang mở, giữ nguyên cả lịch nháp lẫn bản chốt. Lựa chọn mới thay quyền ưu tiên của nhãn du lịch cũ mà vẫn giữ khả năng đọc dữ liệu cũ.

Chat và bộ lập lịch đẩy ứng viên thuộc bất kỳ phường đã chọn lên trước trong nhóm phù hợp với yêu cầu. Mỗi ứng viên gửi model có mã, tên và trạng thái phường riêng. Chỉ xếp điểm đã xác minh vào trong hoặc ngoài phường ưu tiên. Điểm thiếu căn cứ hiện “Chưa xác minh phường”. Khi chuyến không ưu tiên phường nào, phường đã xác minh được gửi dưới trạng thái trung lập. Model chọn dữ kiện theo ID ứng viên. Ứng dụng dựng lý do từ dữ kiện khớp Library và dùng dữ kiện đã biết khi trích dẫn không hợp lệ. Phương án vẫn được xem trước nếu qua bộ tính lịch. Nếu thiếu điểm phù hợp hoặc không thể xếp theo khung giờ và điều kiện lịch, có thể dùng điểm ngoài các phường ưu tiên và nêu lý do. Giờ mở cửa thường chỉ để tham khảo.

Nút cuối Xem phương án chỉ chuẩn bị phương án và hiện giờ, chặng thay đổi cùng chi phí mỗi người và cả nhóm. Xác nhận áp dụng vào nháp mới ghi. Nếu lịch đã đổi, đưa ra tác động mới và chờ một lần xác nhận khác. Đọc nháp mới nhất và kiểm tra bằng bộ tính lịch thủ công trước khi ghi. Giữ sự kiện tự tạo, ưu tiên gắn địa điểm phù hợp vào sự kiện chưa có nơi, giữ ID và giờ nếu vừa. Báo sự kiện mới, địa điểm đã gắn và nhu cầu chưa xếp được. Xác nhận lặp lại cho cùng lượt chỉ trả kết quả đã có. Có thể hoàn tác lần lập lịch vừa áp dụng. Bản chốt chỉ thay khi khách chốt lại.

Khi khách chọn Xem sự kiện hoặc nêu một suất phù hợp ở câu hỏi món và hoạt động, bộ demo xét các suất theo phường ưu tiên, khung chuyến và xung đột. Thiếu suất phù hợp thì ghi rõ lý do trong kết quả.

## 5. Lịch theo giờ

Một ngày một cột trên desktop. Chuyến 2–7 ngày hiện các ngày của chuyến. Chuyến dài hơn chia trang tối đa bảy ngày, có nhãn khoảng ngày và nút trước/sau. Mobile hiện một ngày và dải chọn ngày. Làm mờ phần ngày đầu/cuối nằm ngoài khung chuyến. Chỉ ghi sự kiện trong khung hợp lệ.

Thanh công cụ chuyến gồm Tạo sự kiện, Thư viện, Hỏi ý kiến AI và Lập lịch cùng AI, ở bên trái trên desktop. Tạo bằng nút hoặc kéo chọn giờ. Sự kiện có tên, danh mục, giờ bắt đầu và kết thúc với thời lượng dương. Danh mục gồm Tham quan, Ăn uống, Cà phê, Giải trí, Di chuyển, Nghỉ ngơi và Khác. Vị trí là tùy chọn. Khách có thể tạo “Ăn trưa” trước rồi gắn quán, giữ ID và khung giờ khi vừa. Nếu chưa vừa, hiển thị tác động và xin xác nhận trước khi đổi giờ.

Di chuyển là sự kiện có khung giờ đi lại riêng. Cho nhập điểm đi và điểm đến nếu biết. Với hai lượt ghé và một sự kiện Di chuyển trùng chặng, dùng thời gian đã dành cho chặng một lần. Chặng đi bộ ước tính giữa hai nơi dùng dữ liệu hiện có. Thời gian ước tính để ở trạng thái chưa xác định khi thiếu hai đầu chặng.

Chi phí mỗi người và cả nhóm dùng cùng chi phí lượt ghé. Ghi số người, số lượt chưa biết giá và phân biệt miễn phí. Khách tự sửa số người hoặc ngân sách ngay cạnh phần tổng kết chi phí. Giờ mở cửa thường là cảnh báo. Giờ sự kiện cố định là mốc kiểm tra. Chuyến cũ đưa các lượt ghé lên lịch theo chính ngày giờ đã tính.

## 6. Chỉnh lịch và quyền thao tác của AI

Menu mỗi sự kiện có Sửa, Đổi ngày/giờ, Nhân bản và Xóa. Desktop cho kéo thẻ sang ngày/giờ khác, kéo mép để thay thời lượng và xem trước giờ khi kéo. Bàn phím và cảm ứng dùng biểu mẫu tương đương. Nhân bản sinh ID mới. Hoàn tác tác động vào chuyến hiện hành.

Thao tác tay và demo dùng cùng bộ lệnh tạo, sửa, gắn hoặc thay địa điểm, dời, đổi thời lượng, nhân bản và xóa. Kiểm tra sự kiện trùng nhau, phạm vi chuyến, ngân sách, thời lượng ghé, chặng đi và mốc cố định trước khi ghi. Nếu từ chối, nêu xung đột và giữ dữ liệu cũ. Khi áp dụng đề xuất, kiểm tra lại nháp mới nhất. Thay đổi dữ liệu liên quan yêu cầu duyệt lại. Đổi tên chuyến không làm mất hiệu lực của đề xuất.

Suất từ Library giữ nguyên giờ bắt đầu, kết thúc và nơi tổ chức. Chỉ thêm khi toàn bộ thời lượng nằm trong khung chuyến và qua kiểm tra trùng lịch, chặng đi bộ và ngân sách. Chặn kéo, sửa hoặc nhân bản suất. Cùng một suất chỉ được thêm một lần trong mỗi nháp. Có thể xóa hoặc hoàn tác. Chi phí vé mỗi người tính theo ID suất để hai suất tại cùng nơi có giá riêng. Vé chưa biết đi vào số lượt thiếu giá. Khi chốt, lưu giá vé và số người cùng bản chốt.

## 7. Lưu và mở lại

Nháp, cuộc trò chuyện và tiến độ lập lịch AI tự lưu trên trình duyệt. Đề xuất đang chờ không sửa lịch. Chốt lịch giữ phiên bản theo giờ cùng số người và giá tại thời điểm chốt. Các chỉnh sửa sau đó chỉ ghi nháp. Chỉ thao tác Cập nhật lịch đã chốt mới thay bản chốt. Đăng nhập và lưu theo tài khoản thuộc giai đoạn sau.

## 8. Ngân sách OpenAI khi deploy thử

Ngân sách API là 50 USD cho toàn đợt thử, dành 45 USD cho ứng dụng và 5 USD dự phòng. Hosting, bản đồ và cơ sở dữ liệu tính riêng. Backend kiểm tra phần đã tiêu cùng chi phí đang giữ chỗ trước mỗi lượt gọi. Giữ chỗ theo ước tính chặn trên phù hợp với model và giới hạn đầu ra, thực hiện nguyên tử khi có nhiều yêu cầu đồng thời. Quyết toán theo usage thực tế. Khi chưa xác định được một lượt lỗi có bị tính phí hay không, giữ khoản ước tính để đối soát. Từ chối lượt gọi nếu ngân sách còn lại không đủ. Luồng thủ công vẫn hoạt động.

Sổ chi phí SQLite của Wander giữ riêng từng lượt gọi chat và lập lịch, gộp vào cùng trần live 45 USD. Lần gọi thử lại giữ chỗ riêng. Tắt LLM hoặc lỗi dịch vụ vẫn dùng luật cục bộ. Ghi số lượt, token vào/ra và chi phí theo công cụ. Giả lập có sổ theo dõi riêng với phí thực bằng 0. Đo chi phí trung bình cho một chuyến có dùng AI để ước tính sức phục vụ. Model, giá và quy mô tập ứng viên là cấu hình triển khai cần đo. Các số 8 ứng viên, 3 gợi ý hoặc 3 tuyến tạm là giá trị thử nghiệm.

## 9. Nghiệm thu và đánh giá

| Tình huống | Kỳ vọng |
|---|---|
| Luồng thủ công | Tạo chuyến → chọn thời gian → tạo Ăn trưa → dời giờ → gắn quán giữ ID → thêm chặng Di chuyển → tải lại → chốt → sửa nháp. Không phát sinh lượt gọi AI. |
| Một ngày, ba ngày không trọn và trên bảy ngày | Đúng số cột, dải ngày và phân trang. Phần ngoài khung được làm mờ và không lưu được sự kiện. |
| Chuyến đã lưu từ trước | Hiện các lượt ở giờ đã tính. Sau khi sửa và tải lại, thấy cùng một lịch. Chuyến khác giữ nguyên. |
| Hỏi ý kiến AI | Câu tư vấn có chữ “thêm” giữ nguyên nháp. Lệnh đủ thông tin ghi đúng sự kiện nếu hợp lệ. Giữ hội thoại theo chuyến và cho hoàn tác. |
| Lập lịch cùng AI | Sửa câu trả lời rồi tải lại tiếp tục đúng bước. Xác nhận cuối áp dụng một lần trên nháp mới nhất. Giữ sự kiện thủ công và bản chốt. |
| Hai chuyến với hai phường ưu tiên | Cùng yêu cầu Chụp ảnh, Hoàn Kiếm và Cửa Nam xếp các điểm khác nhau lên đầu. Khi chọn Ba Đình và chưa có điểm phù hợp, nêu lý do và đề xuất ngoài phường. |
| Chọn phường và quay lại | Xem phường thứ ba không làm đổi lựa chọn. Bỏ riêng một phường, tải lại, quay lại bước cũ và kiểm tra chuyến khác cùng bản chốt. |
| Đính kèm cùng thẻ với ba câu lệnh | Hỏi chỉ trả lời. Cân nhắc cho xem tác động. Lệnh thêm rõ ràng cập nhật đúng nháp nếu hợp lệ. |
| Sửa lịch trong lúc AI đang xử lý | Đề xuất cũ không đưa điểm vừa bỏ trở lại. Đổi tên đơn thuần vẫn cho áp dụng. Chuyến khác không bị tác động. |
| Thiếu giá, thiếu giờ hoặc API lỗi | Giờ mở cửa là tham khảo. Tổng tiền thể hiện phần thiếu. Khách tiếp tục tự xếp. |
| Thêm suất theo ngày | Thêm đúng suất 19:30–21:00, tải lại giữ ID, giờ và giá. Bấm lại không tạo trùng. Từ chối nếu chuyến kết thúc lúc 20:00 hoặc có hẹn lúc 20:15. Hoàn tác giữ bản chốt và chuyến khác. |
| Suất qua nửa đêm | Lọc ngày 20/12 vẫn thấy suất bắt đầu 23:30 ngày 19/12. Giá chưa biết được đếm riêng với vé miễn phí. |
| Chốt rồi chỉnh tiếp | Mở lại thấy bản chốt và nháp đúng trạng thái. Chỉ xác nhận cập nhật mới thay lịch chốt. |
| Nhiều yêu cầu gần trần 45 USD | Tổng đã chi và đã giữ chỗ không vượt trần ứng dụng. Chức năng thủ công vẫn dùng được. |

Đánh giá gợi ý theo hai cách trên cùng dữ liệu và đầu vào: luật đơn giản và có LLM. Đo tỷ lệ ID hợp lệ, mức phù hợp với ý định, lý do có căn cứ, thời gian phản hồi và token. Thử đổi riêng vibe để kiểm tra lý do hoặc thứ tự có phản ánh mong muốn mới. Các ca trên là tiêu chí cần chạy khi triển khai.
