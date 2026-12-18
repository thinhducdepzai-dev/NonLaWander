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

### Món và vibe từ Discovery · 2.1a

[JSON v1](docs/library-handoff-v1.md) có thể bàn giao món, hoạt động và vibe kèm URL, loại căn cứ và trích đoạn của đúng chi nhánh. Sau khi admin duyệt, Library tìm được địa điểm theo tên, món hoặc vibe có dấu hay không dấu. Mục chi tiết hiển thị bằng chứng và nguồn. Lô đã lưu thiếu trường mới vẫn mở được. Ghi chú tự do giữ để tham khảo.

Chat và bộ lập lịch lọc theo bằng chứng khớp với yêu cầu. Đề xuất gửi model mang dữ kiện nguồn của đúng ID. Khi đưa ra lý do, Wander dùng URL từ dữ liệu đã duyệt. Giữ cách xác nhận ghi nháp của hai công cụ hiện hành.

### Đối chiếu giá giữa các lô · 2.1b

Mỗi mức giá đã duyệt lưu cùng URL và ngày đối chiếu của nguồn, kể cả khi cùng URL báo mức mới. Màn duyệt mặc định giữ giá đang dùng và cho admin chọn giá của lô mới nếu có xung đột. Library hiển thị nguồn của giá đang dùng và các mức khác đã ghi nhận. Giá được chọn dùng cho nháp, còn bản chốt giữ giá đã lưu khi chốt. Giá của Library cũ vẫn đọc được và ghi cần đối chiếu lại nếu nguồn chưa gắn được chính xác với mức giá.

### Duyệt thủ công Library dùng chung · 2.5

Máy chủ là nơi ghi Library đã duyệt. Trình duyệt gửi lô JSON v1 và lựa chọn của người duyệt. Máy chủ lấy danh tính và quyền `library:review` từ phiên đã xác thực, đối chiếu chi nhánh và mức giá trên danh mục mới nhất, rồi ghi cả danh mục và quyết định trong cùng giao dịch SQLite. Mỗi quyết định lưu ứng viên và nguồn lúc duyệt, ID Library đích, ID người duyệt và thời điểm ghi. Tái duyệt cùng chi nhánh giữ ID, dữ kiện món/vibe, nguồn giá theo mức và ghim đã chỉnh. Ứng viên fixture bị chặn khi ghi.

Các phiên đọc danh mục công bố trên máy chủ. Kho cũ tiếp tục phục vụ các địa điểm chỉ có trong hồ sơ ban đầu. Cùng một ID thì dữ liệu máy chủ được ưu tiên. Quyết định duyệt và hồ sơ người duyệt chỉ lưu ở máy chủ, còn chuyến tiếp tục lưu riêng ở trình duyệt. Google OpenID Connect dành cho localhost dùng phiên SQLite, với ID Google của Thịnh cấu hình phía máy chủ và cấp quyền qua terminal. Backend kiểm tra quyền hiện hành ở mỗi yêu cầu ghi. Phiên vẫn hợp lệ sau khi bị gỡ `library:review` nhận `403` ở yêu cầu ghi tiếp theo. Khi thiếu cấu hình Google, màn duyệt ở chế độ xem trước. Xem [cấu hình localhost](README.md#google-openid-connect-trên-localhost).

### Tách dữ liệu thử khỏi Library dùng thường · 2.8a

Library, tìm kiếm, bản đồ, shortlist của hai công cụ AI và gợi ý bằng luật dùng địa điểm đã duyệt từ SQLite dùng chung. Kho trống hiển thị trạng thái trống. Lỗi đọc có thông báo riêng và cho tải lại để thử. Chế độ chạy model độc lập với nguồn địa điểm. Launcher pilot và CI bật dữ liệu mẫu trong phiên thử riêng. Kho SQLite thử có dấu nhận diện và không được xuất bản qua máy chủ thường.

Danh mục mẫu tích hợp, dữ liệu Library cũ và bản đọc dùng chung đã lưu trong trình duyệt chỉ giúp nhận diện lượt ghé, địa điểm đã lưu, bản chốt và ghim thuộc hồ sơ cũ. Chỉ quyết định duyệt đủ căn cứ mới đưa địa điểm vào danh mục dùng chung. Khách vẫn thao tác trên lịch chuyến. Bản ghi thiếu nguồn cần đối chiếu riêng trên bản sao trước khi duyệt ở 2.8b.

### Sự kiện theo ngày

Library có mục Sự kiện. Từ điều hướng chính, mặc định lọc từ hôm nay theo giờ Hà Nội đến hết ngày thứ 30 tiếp theo. Từ trong chuyến, mặc định dùng các ngày có trong khung chuyến. Một suất xuất hiện nếu giao với khoảng ngày đang xem, kể cả khi kéo qua nửa đêm. Quay lại từ chi tiết giữ khoảng ngày. Mỗi thẻ hiện tên, ngày, giờ, nơi tổ chức, cộng với giá vé mỗi người, miễn phí hoặc chưa biết giá.

Địa điểm và suất có ID riêng. Hai suất cùng tên có thể cùng địa điểm nhưng khác giờ và giá. Khi thêm vào nháp, tạo một lượt có ID riêng và tham chiếu ID suất. Chi tiết có lối về địa điểm nếu đã liên kết. Cho chọn hoặc tạo chuyến từ Library chung. Khi vào từ chuyến, giữ chuyến đã mở. Suất đang chọn được giữ qua bước thiết lập và tải lại.

Dữ liệu minh họa mang nhãn Sự kiện demo. Bộ II.6 gồm Hòa nhạc cuối tuần tại Nhà hát Lớn ngày 18/12/2026 lúc 17:30–19:00 và 19:30–21:00, Ký ức phố cổ miễn phí tại Nhà cổ 87 Mã Mây ngày 19/12 lúc 16:00–17:00 và Đêm nghệ thuật chưa biết giá vé từ 23:30 ngày 19/12 đến 00:30 ngày 20/12. Các giờ, chương trình và vé của bộ này là dữ liệu minh họa. Chuyến mẫu chạy từ 16:00 ngày 18/12 đến 02:00 ngày 20/12/2026, theo giờ Hà Nội.

### Phường hành chính và bản đồ

II.5 mở ba phường trung tâm: Hoàn Kiếm (00070), Cửa Nam (00082) và Ba Đình (00004). Tên và mã theo [Nghị quyết 1656/NQ-UBTVQH15](https://congbao.chinhphu.vn/tai-ve-van-ban-so-1656-nq-ubtvqh15-45110-56820?format=pdf) và [Quyết định 19/2025/QĐ-TTg](https://congbaocdn.chinhphu.vn/CongBaoCP/VanBan/2025/6/45430/57438-1-2025919-92019-2025-qd-ttg.pdf), áp dụng từ 01/07/2025. Hồ Gươm và Phố cổ tiếp tục là nhãn khu vực du lịch của Library và dữ liệu chuyến cũ. Không tự chuyển nhãn du lịch thành phường.

Bản đồ dùng [dữ liệu OpenStreetMap theo ODbL](https://www.openstreetmap.org/copyright), tải ngày 26/11/2026. Tệp `public/assets/hanoi-wards.geojson` lưu các vòng biên ghép từ đoạn biên trong ba quan hệ, giữ nguyên tọa độ WGS84. Nguồn từng phường là [Hoàn Kiếm, quan hệ 19331651 phiên bản 13](https://www.openstreetmap.org/relation/19331651), [Cửa Nam, quan hệ 19331653 phiên bản 15](https://www.openstreetmap.org/relation/19331653) và [Ba Đình, quan hệ 19331652 phiên bản 16](https://www.openstreetmap.org/relation/19331652). Các đoạn được cập nhật lần lượt đến 24/11, 24/11 và 21/11/2026. Tệp có thể tải lại độc lập, dùng làm bản đồ tham khảo. Khi hình học không tải được, danh sách tên và chi tiết vẫn dùng được.

Phường của các mục demo Hoàn Kiếm được đối chiếu bằng tọa độ với ba vùng này. Với các mục trải dài như chợ đêm hoặc dạo hồ, phường tương ứng với điểm ghé demo. Ví dụ kiểm chứng độc lập gồm [Đền Ngọc Sơn trong kế hoạch 37/KH-UBND](https://datafiles.hanoi.gov.vn/gov-hni/6249/VanBan/2026/1/26/KH-37-2026.pdf) và [Chợ Đồng Xuân trong phụ lục kế hoạch cải tạo chợ](https://datafiles.hanoi.gov.vn/gov-hni/6244/VanBan/2026/3/23/PL2KH-116-2026.pdf). Phường Cửa Nam có Nhà hát Lớn Hà Nội tại số 1 Tràng Tiền, đối chiếu [văn bản của Sở Văn hóa và Thể thao](https://sovhtt.hanoi.gov.vn/wp-content/uploads/2025/07/cv-2935-svhtt-qlnt.pdf). Mục này dùng thời lượng demo để tham quan bên ngoài, giá và giờ mở cửa để trống. Ba Đình chưa có mục demo đã xác minh. Kem Tràng Tiền chưa gán phường vì mục Library cũ chưa ghi chi nhánh. Chi tiết phường chỉ liên kết tới các mục Library có căn cứ.

## 4. Hỏi ý kiến AI và Lập lịch cùng AI

Hai luồng hiện hành ở bước 1.7 dùng quy tắc xác nhận dưới đây. Quyền tự ghi nháp của Agent theo chuyến được đặc tả riêng ở mục 2.7a.

Hai công cụ mặc định chạy luật cục bộ. Chế độ AI ở bước 1.7 gửi tối đa 8 ứng viên từ Library đã lọc theo yêu cầu, kèm thời gian chuyến, số người, ngân sách, phường ưu tiên và các khung đã bận. Chỉ gửi suất có đủ giờ và nằm trọn trong chuyến. Model trả 2–3 phương án khác tập ID khi đủ ứng viên, hoặc 1 khi chỉ có 1 ứng viên. Máy chủ và trình duyệt kiểm tra mọi ID theo đúng danh sách đã gửi. Lịch và các thời điểm áp dụng do bộ tính lịch quyết định. Desktop mở một panel bên phải lịch tại một thời điểm. Trên màn hình hẹp, panel mở toàn màn hình và khi đóng trả về đúng chuyến, ngày đang xem và nút đã mở công cụ.

### Hỏi ý kiến AI

Hội thoại tự do lưu theo từng chuyến. Câu hỏi tư vấn, kể cả câu có chữ “thêm”, chỉ nhận câu trả lời. Lệnh rõ về một đối tượng mở bản xem trước. Chỉ bấm Áp dụng vào nháp mới ghi sau khi bộ tính lịch kiểm tra lại. Hỏi lại khi thiếu tên nơi, ngày, giờ hoặc có nhiều đối tượng phù hợp. Khi xung đột, nêu lý do và giữ nháp. Khi ghi thành công, nêu thay đổi và cho hoàn tác. Đề xuất dùng để cân nhắc giữ cách xem trước và kiểm tra lại lịch trước khi ghi.

Với câu hỏi về sự kiện, chat liệt kê các suất giao với thời gian chuyến và liên kết chi tiết. Lệnh thêm đủ thông tin dùng cùng thao tác kiểm tra và lưu như Library. Khi còn nhiều suất cùng tên phù hợp, hỏi khách chọn giờ. Khi khách nêu nhiều tên, chat liệt kê các chương trình kèm giờ và hỏi chọn suất trước khi ghi. Câu hỏi so sánh hoặc tư vấn chỉ trả thông tin và giữ nguyên nháp.

Nếu khách nêu ngày cụ thể, chat khớp theo ngày bắt đầu của suất ở Hà Nội, kể cả khi kiểm tra ứng viên ngoài khung chuyến. Ngày, thứ và giờ đều phải khớp trước khi thêm. Các suất khác có thể xuất hiện dưới dạng liên kết để khách tự xem. Bộ lọc theo ngày của Library vẫn dựa trên phần thời gian giao nhau.

Trong Hỏi ý kiến AI, khách chọn model từ danh sách ứng dụng có thể chạy. Bản local dùng Demo cục bộ hoặc model do cấu hình máy chủ bật, lưu lựa chọn theo chuyến và trở về mặc định nếu model đã lưu mất khả dụng. Dấu + nhận một tệp văn bản UTF-8 dạng .txt hoặc .md, tối đa 100 KB (100.000 byte) mỗi tin nhắn. Sau khi gửi, lịch sử giữ tên tệp và kết quả đối chiếu. Nội dung được đọc trong trình duyệt và dùng cho lần gửi đó. Demo đối chiếu tên địa điểm trong tệp với Library. Chỉ lời nhắn của khách có thể yêu cầu sửa lịch. Nếu ghi hội thoại thất bại, bản đang soạn vẫn có thể sửa, gỡ tệp hoặc gửi lại trong phiên hiện tại. Khi gửi lệnh sửa lịch qua chat, ghi thay đổi lịch và hội thoại cùng nhau.

**2.10a.1 · Mức suy luận.** Khi chọn OpenAI trong menu model của Hỏi ý kiến AI, khách chọn Nhanh (`low`), Cân bằng (`medium`) hoặc Kỹ hơn (`high`). Lựa chọn lưu theo chuyến và khôi phục sau tải lại. Chuyến chưa có cài đặt dùng Cân bằng. Mỗi tin nhắn giữ mức đã chọn lúc gửi qua mọi lượt model và retry. Đổi mức chỉ tác động từ tin nhắn kế tiếp. Lệnh cục bộ như áp dụng phương án giữ 0 lượt model.

**2.10a.2 · Tiến độ Agent.** Dưới tin nhắn, khách có thể mở dòng trạng thái để xem các thao tác đã chạy cho lượt đó. Chat ghi nhận thao tác của bộ điều phối và kết quả lưu nháp có biên nhận. Mỗi chuyến giữ lịch sử riêng, gồm cả các lượt dùng luật cục bộ.

**2.10a.3 · Bộ nhớ theo chuyến.** Mỗi lần lưu hội thoại cập nhật cùng bản ghi chuyến một nhóm tham chiếu có phiên bản, thứ tự phương án đã hiển thị và lượt ghé vừa thay đổi. Hội thoại cũ đọc được mà không di trú khi mở. Agent giữ mục tiêu, tiêu chí từng bước, phạm vi ngân sách và tham chiếu nguồn. Hủy giải phóng lựa chọn đang chờ. Thứ tự cũ chỉ dùng để hỏi lại, quyền ghi vẫn cần phương án hiện hành và kiểm tra lịch, Library, biên nhận. Hoàn tác khôi phục tham chiếu theo ID lượt ghé. Hàm tạo context chỉ chiếu các trường cần thiết, tối đa 8 KiB JSON UTF-8, từ chối câu chứa dấu hiệu xác thực hoặc quá dài. Chưa gửi context này tới model.

**2.10a.4 · Phân luồng chat.** Giữ câu gốc, bản NFC có dấu và khóa tìm kiếm riêng. Phân luồng cục bộ, hỏi lại, cần phân tích ý định hoặc dự phòng. Câu hỏi và phủ định không tự ghi lịch. Quyết định phân luồng không cấp quyền ghi. Chưa gọi model phân tích ý định. Context lấy tối đa ba tin khách cùng yêu cầu trong giới hạn hiện hành.

**2.10a.5 · Phân tích ý định.** Chat dùng Responses API với JSON Schema strict v1 khi cần phân tích sâu. Context giới hạn 8 KiB theo chuyến. Parser và xếp hạng dùng chung sổ, tính cả retry theo requestId (2 lượt đơn giản, 4 lượt nhiều bước). Mức suy luận chốt khi gửi. Kết quả chỉ dùng để hỏi rõ hoặc tra cứu qua Agent cục bộ, không cấp quyền ghi. Bỏ kết quả khi chuyến, nháp hoặc hội thoại đã thay đổi. Lỗi hoặc hết hạn mức thì giữ nháp và hỏi lại. Điều phối nhiều ý và so sánh đầy đủ thuộc bước sau.

**2.10a.5.4 · Đối chứng offline.** Chat mặc định dùng v1. Chỉ backend thử nghiệm chọn `intentVersion: 'v2'`. V2 tách ID theo loại, kiểm tra trích dẫn, đơn vị, phạm vi, thay đổi tiêu chí và yêu cầu làm rõ. Runner chấm payload trong RAM và chỉ lưu bản lọc. Chat cũ chỉ nhận yêu cầu làm rõ từ nhánh v2. Kết quả parser không cấp quyền ghi lịch. Chạy `node scripts/intent/pilot.mjs --v2` với 24 câu đã khóa, Low/900, retry 0 và SQLite tạm. Nhánh này chặn live, không xếp hạng, giữ trần 1 USD trong 45 USD. Chờ nghiệm thu trước khi đổi mặc định.

**2.10a.5.5a · Đánh giá độc lập.** `node scripts/intent/pilot.mjs --batch A` diễn tập 24 câu đối chứng, `--batch B` kiểm tra 60 câu độc lập. Chỉ gửi câu có cả nhãn và route thực tế là llm_intent. Mỗi đợt dùng manifest riêng, Low/900, retry 0, tối đa 24 hoặc 60 lượt và 1 USD trong trần chung 45 USD. Mặc định dùng mock và SQLite tạm. Live cần Thịnh duyệt từng đợt, checkout sạch, cờ live và xác nhận đúng mã đợt. Không tự chuyển đợt, không xếp hạng hay ghi lịch. Chấm theo scripts/intent/rubric.md và score.mjs, tách kết luận ngữ nghĩa khỏi validator. V1 vẫn mặc định.

Backend kiểm tra mức được phép của model cấu hình trước khi giữ chỗ rồi gửi `reasoning.effort` sang Responses API. Request đời cũ thiếu trường tiếp tục dùng mặc định của model. Cả ba mức dùng cùng giới hạn 900 token đầu ra, gồm token suy luận, và cùng mức giữ chỗ 0,606075 USD/lượt. Khi phản hồi chưa hoàn tất do hết token, ghi usage vào sổ nếu có và dùng luật cục bộ.

### Lập lịch cùng AI

Dùng thời gian chuyến đã chọn. Mỗi bước hiển thị một câu hỏi, tiến độ và giá trị đã có để sửa. Vibe có thể chọn nhiều mục. Câu hỏi phường dùng chung bộ chọn với mục Phường ưu tiên trong lịch nháp. Với câu mở, nhập qua + Khác và giữ các lựa chọn đã chọn. Bấm Xác nhận để đi tiếp, Quay lại để sửa, hoặc Bỏ qua ở bước tùy chọn. Tiến độ và câu trả lời lưu riêng theo chuyến, kể cả khi chuyển công cụ hoặc tải lại.

Trong bộ chọn, mở tên hoặc vùng trên bản đồ để xem chi tiết. Nút Ưu tiên phường này thêm phường, mỗi pill có thể bỏ riêng. Không ưu tiên khu vực xóa lựa chọn hiện tại. Trong câu hỏi AI, lựa chọn tự lưu như câu trả lời và chỉ Xác nhận mới sang bước kế. Trong tùy chỉnh chuyến, Xác nhận lưu lựa chọn. Lưu sở thích chỉ cập nhật chuyến đang mở, giữ nguyên cả lịch nháp lẫn bản chốt. Lựa chọn mới thay quyền ưu tiên của nhãn du lịch cũ mà vẫn giữ khả năng đọc dữ liệu cũ.

Chat và bộ lập lịch đẩy ứng viên thuộc bất kỳ phường đã chọn lên trước trong nhóm phù hợp với yêu cầu. Mỗi ứng viên gửi model có mã, tên và trạng thái phường riêng. Chỉ xếp điểm đã xác minh vào trong hoặc ngoài phường ưu tiên. Điểm thiếu căn cứ hiện “Chưa xác minh phường”. Khi chuyến không ưu tiên phường nào, phường đã xác minh được gửi dưới trạng thái trung lập. Model chọn dữ kiện theo ID ứng viên. Ứng dụng dựng lý do từ dữ kiện khớp Library và dùng dữ kiện đã biết khi trích dẫn không hợp lệ. Phương án vẫn được xem trước nếu qua bộ tính lịch. Nếu thiếu điểm phù hợp hoặc không thể xếp theo khung giờ và điều kiện lịch, có thể dùng điểm ngoài các phường ưu tiên và nêu lý do. Giờ mở cửa thường chỉ để tham khảo.

Nút cuối Xem phương án chỉ chuẩn bị phương án và hiện giờ, chặng thay đổi cùng chi phí mỗi người và cả nhóm. Xác nhận áp dụng vào nháp mới ghi. Nếu lịch đã đổi, đưa ra tác động mới và chờ một lần xác nhận khác. Đọc nháp mới nhất và kiểm tra bằng bộ tính lịch thủ công trước khi ghi. Giữ sự kiện tự tạo, ưu tiên gắn địa điểm phù hợp vào sự kiện chưa có nơi, giữ ID và giờ nếu vừa. Báo sự kiện mới, địa điểm đã gắn và nhu cầu chưa xếp được. Xác nhận lặp lại cho cùng lượt chỉ trả kết quả đã có. Có thể hoàn tác lần lập lịch vừa áp dụng. Bản chốt chỉ thay khi khách chốt lại.

Khi khách chọn Xem sự kiện hoặc nêu một suất phù hợp ở câu hỏi món và hoạt động, bộ demo xét các suất theo phường ưu tiên, khung chuyến và xung đột. Thiếu suất phù hợp thì ghi rõ lý do trong kết quả.

### 2.4 · Quyền công cụ và ngân sách cho Agent 2.7b

| Phạm vi | Đang có | Cần triển khai ở 2.7b |
|---|---|---|
| Chuyến và phiên bản nháp | Giao diện lấy chuyến đang mở từ kho trình duyệt và đối chiếu chuyến khi phản hồi AI trở về. `createTripStore` đọc theo ID, kiểm tra bản ghi và tính lại bằng `calendarCommand` hoặc `planCalendarDraft` trước khi so dấu kiểm của phương án xem trước. Backend kiểm tra cấu trúc đầu vào và ID trong danh sách ứng viên gửi model. | Bộ điều phối ở Wander lấy `tripId` từ chuyến đang mở đã được kho xác nhận, rồi gắn yêu cầu, lựa chọn và kết quả công cụ vào cặp `tripId` + `requestId`. Trước mỗi công cụ và khi nhận kết quả bất đồng bộ, bộ điều phối kiểm tra phạm vi đó và quyền của công cụ. Nếu model hoặc nội dung đầu vào chỉ định chuyến khác, từ chối trước khi đọc hay ghi chuyến đó. |
| Kiểm tra và ghi lịch | Xem trước dùng bộ tính lịch. Chat và bộ lập lịch hiện ghi sau xác nhận. Bộ lập lịch lưu biên nhận cùng nháp, có hoàn tác và trả lại biên nhận khi xác nhận lặp trong cùng tiến độ đã lưu. Bản chốt được cập nhật qua thao tác riêng. | Đọc lịch, tìm Library và thử xếp chỉ đọc hoặc tính trên bản sao. Tư vấn luôn chỉ đọc lịch. Cổng ghi của kho chuyến kiểm tra lại `tripId`, quyền lập lịch, lựa chọn của khách và phiên bản nháp mới nhất. Khi đủ lựa chọn, chỉ ghi nếu toàn bộ phương án qua kiểm tra giờ, chặng đi, xung đột và ngân sách. |
| Lượt model và chi phí | Backend giữ khóa API, dùng sổ SQLite Wander và giữ chỗ riêng cho mỗi lần gọi, kể cả retry. Sổ hiện thống kê theo công cụ và chế độ chạy. | Bộ điều phối đếm lượt công cụ. Backend kiểm tra trần lượt model và gắn mỗi lần giữ chỗ với yêu cầu và lượt xử lý tương ứng, kể cả retry. Lấy chi phí từ sổ Wander để cộng dồn qua các tin nhắn của cùng yêu cầu. |

**Phiên bản và biên nhận.** Cổng ghi so phiên bản dựa trên dữ liệu ảnh hưởng đến lịch, gồm khung chuyến, các lượt ghé, mốc cố định và cấu hình tính lịch liên quan. Đổi tên chuyến giữ hiệu lực phương án. Khi phiên bản lệch, thử lại trên nháp mới nhất và kiểm tra lại các dữ kiện Library đã dùng. Nếu tác động đổi hoặc phát sinh xung đột, giữ lựa chọn còn hợp lệ và hỏi đúng phần bị ảnh hưởng trước khi lưu. Kho chuyến tuần tự hóa bước đọc, kiểm tra và ghi với các thao tác sửa nháp của cùng chuyến, kể cả ở tab khác. Một yêu cầu lập lịch chỉ có một lần ghi thành công. Lưu nháp, biên nhận và mã hoàn tác trong cùng lần ghi. Kiểm tra mã áp dụng ổn định theo chuyến và yêu cầu trước khi thử ghi lại. Cùng mã và cùng phương án trả biên nhận đã lưu, kể cả sau tải lại. Cùng mã với nội dung khác bị từ chối. Lỗi lưu giữ nháp cũ và chưa báo thành công. Agent chỉ ghi nháp. Lịch sử hội thoại và thao tác cập nhật bản chốt có luồng riêng.

**Giới hạn qua các lượt chờ.** Mỗi lượt xử lý đơn giản tối đa **3 lượt công cụ và 2 lượt model**. Lượt nhiều bước tối đa **8 lượt công cụ và 4 lượt model**. Mỗi lần thử lại tính vào loại lượt tương ứng. Khi chờ khách chọn hoặc trả lời, lưu `requestId`, `turnId`, lựa chọn, kết quả đã kiểm tra và phần còn thiếu theo chuyến để tiếp tục sau tải lại. Câu trả lời thực sự tiếp nối mở lượt mới trong cùng yêu cầu. Tải lại hoặc gửi lại cùng thao tác giữ bộ đếm của lượt cũ.

Trước mỗi lần gọi model, backend kiểm tra giới hạn lượt rồi giữ chỗ nguyên tử trong trần live chung **45 USD** theo mục 8. Chốt theo usage nếu có. Khoản đang giữ hoặc chưa rõ phí vẫn tính vào trần. Khi tạm dừng, giữ chi phí đã ghi theo yêu cầu. Phần việc chưa gọi model xét số dư khi tiếp tục. Khi hết lượt hoặc không đủ số dư, dừng lượt tương ứng và retry, trả phần đã kiểm tra, nêu phần thiếu và cho tiếp tục bằng luật hoặc thủ công. Chỉ ghi nháp khi đã đủ lựa chọn và phương án hoàn chỉnh qua kiểm tra.

**Ranh giới hai repo.** Discovery tìm, đối chiếu chi nhánh và bàn giao ứng viên qua [JSON v1](docs/library-handoff-v1.md). Wander dùng Library đã duyệt để lọc ứng viên, kiểm tra lịch và dựng lý do từ dữ kiện của đúng ID Library. Model có thể chọn dữ kiện từ danh sách đã gửi. Trước khi dùng lý do hoặc ghi lịch, Wander đối chiếu với Library hiện hành và lấy URL, loại căn cứ, ngày đối chiếu nếu có từ bản ghi đã duyệt. Khi mất căn cứ, bỏ lý do và URL đó, dùng dữ kiện còn xác minh được. Nếu căn cứ đã mất ảnh hưởng lựa chọn hoặc làm phương án chưa thể kiểm tra, hỏi lại trước khi ghi. Luồng Agent không gọi Discovery trong lúc lập lịch.

**Ca nghiệm thu bổ sung cho 2.7b.** Dùng fixture offline và theo dõi số lần gọi công cụ, model và ghi nháp.

| Ca | Kỳ vọng |
|---|---|
| Sai chuyến | Đang ở A, lệnh công cụ nêu B hoặc kết quả của A về sau khi đã mở B. Từ chối lệnh sai phạm vi hoặc bỏ kết quả về muộn. Không đọc hay ghi B và không áp phương án cũ vào A. |
| Nháp vừa đổi | Trong lúc chờ chọn quán, người dùng thêm hẹn trùng giờ. Kho đọc nháp mới và bộ tính lịch chỉ ra phần vướng. Hỏi lại về bữa tối, giữ lịch hẹn và các lựa chọn còn hợp lệ. Đổi tên chuyến đơn thuần vẫn cho dùng phương án đã kiểm tra. |
| Gửi lặp | Gửi lại cùng mã áp dụng và phương án sau tải lại. Trả cùng biên nhận và mã hoàn tác, không gọi model hay ghi nháp thêm. Cùng mã với phương án đã sửa bị từ chối. |
| Hết ngân sách giữa chừng | Sau khi khách trả lời, số dư sổ không đủ cho lượt model tiếp theo hoặc lần retry. Giữ chi phí đã ghi cùng yêu cầu, trả phần đã kiểm tra và nêu phần còn thiếu. Không gửi lượt bị từ chối và giữ nháp khi còn bước chưa kiểm tra. |
| Mất dữ kiện nguồn | Gỡ căn cứ món của quán C giữa lúc gợi ý và áp dụng. Bỏ lý do và URL đã mất. Nếu khách chọn dựa trên món đó, hỏi lại và giữ nháp. Nếu mất chi tiết phụ, dùng dữ kiện còn đúng và thử xếp lại. |

### 2.7a · AI Agent theo chuyến

**Đang có.** Chat dùng luật để nhận diện câu hỏi và lệnh sửa lịch. Lập lịch cùng AI dùng bộ câu hỏi theo thứ tự cố định. Cả hai có thể đưa danh sách rút gọn từ Library cho model chọn theo ID. Bộ tính lịch kiểm tra và xem trước tác động. Khách xác nhận trước khi ứng dụng ghi vào nháp. Mỗi chuyến lưu hội thoại, nháp và bản chốt riêng trên trình duyệt.

**Cần xây.** Agent dùng một vòng lặp theo chuyến đang mở. Mục này đặc tả hành vi và quyền công cụ. Thiết kế giao diện thuộc Giai đoạn 3.

1. **Đầu vào.** Nhận tin nhắn hoặc lựa chọn của khách, mục đích tham khảo hay lập lịch và ID chuyến đang mở. Đọc ngữ cảnh chuyến trước khi quyết định bước tiếp theo. Giữ các lựa chọn còn hợp lệ qua nhiều lượt trong cùng chuyến.
2. **Quyết định.** Nếu yêu cầu quá rộng, hỏi từng câu về thông tin có thể thay đổi kết quả, như vibe hoặc loại địa điểm. Dùng lại ngày, số người và sở thích đã biết. Nhận đáp án gợi ý, **Khác** và câu trả lời tự do. Khi rõ yêu cầu, tìm trong Library và thử xếp vào nháp hiện tại.
3. **Gọi công cụ và quan sát.** Dùng ID từ kết quả Library và đọc kết quả bộ tính lịch trước khi đề xuất. Nếu trùng giờ hoặc khoảng trống không đủ cho chặng đi, hỏi lại ngay về điểm đang vướng. Nêu mốc giờ hoặc chặng cụ thể, chỉ đưa phương án sửa đã kiểm tra và giữ các lựa chọn còn hợp lệ. Hỏi lại nếu chưa có phương án khả thi.
4. **Đầu ra.** Đưa danh sách đúng chi nhánh để khách chọn hoặc trả lời trong chat. Câu hỏi tham khảo chỉ đọc lịch, kể cả khi hỏi thử một phương án. Trong luồng lập lịch, khi khách chọn đủ cho phạm vi đang xếp, đọc lại phiên bản nháp và kiểm tra toàn bộ phương án. Nếu hợp lệ, tự ghi một lần và hiện Hoàn tác. Nếu nháp vừa đổi làm thay đổi tác động hoặc có xung đột mới, đưa kết quả kiểm tra mới cho khách quyết định trước khi ghi. Khách cập nhật bản chốt bằng thao tác riêng.

Discovery bàn giao ứng viên để duyệt qua [JSON v1](docs/library-handoff-v1.md). Agent tìm trong Library của Wander và dùng ID Library, kể cả với mục demo có nhãn. Danh sách dẫn đến đúng chi nhánh, có nguồn, ảnh được phép hiển thị và giá theo người khi có. Link ảnh tham khảo giữ ở dạng liên kết. Phân biệt giá chưa biết với miễn phí và giữ trạng thái phường chưa xác minh. Dùng bằng chứng có cấu trúc ở 2.1a để lọc theo món và vibe. Khi thiếu dữ liệu, báo giới hạn của Library và hỏi khách có muốn đổi tiêu chí.

**Giới hạn xử lý.** Phân loại theo số việc, mức phụ thuộc giữa các việc và xung đột với lịch. Lượt đơn giản có tối đa **3 lượt công cụ và 2 lượt model**. Lượt nhiều bước có tối đa **8 lượt công cụ và 4 lượt model**. Retry tính vào giới hạn tương ứng. Khi cần khách chọn hoặc trả lời, tạm dừng và tiếp tục từ trạng thái đã có ở lượt sau. Chi phí cộng dồn theo cùng yêu cầu qua nhiều tin nhắn và vẫn chịu trần Wander ở mục 8. Khi chạm trần, trả phần đã kiểm tra, nêu phần còn thiếu. Chỉ tự ghi khi đã đủ lựa chọn cần thiết và lịch qua kiểm tra.

**Dời giờ và việc phát sinh.** Agent có thể tự xê dịch khoảng 5–10 phút cho điểm đang xếp mới hoặc lượt khách đã cho phép linh hoạt, trong khung khách yêu cầu và sau khi thử xếp thành công. Nếu cần dời lượt đã có mà chưa được phép hoặc cần đổi khung đã nêu, hỏi ngay. Đưa phương án đã kiểm tra, như giữ giờ và đổi sang quán gần hơn, hoặc giữ quán và lùi giờ. Giữ các lựa chọn khác còn hợp lệ. Xếp quanh cuộc hẹn cố định hoặc việc đột xuất có giờ bắt buộc. Nếu thiếu địa điểm làm ảnh hưởng chặng sau, hỏi đúng địa điểm đó. Nếu vẫn xung đột, hỏi khách muốn đổi, bỏ hay giữ mục nào.

**Ngân sách và dữ kiện chưa xác minh.** Ngân sách chuyến áp dụng cho cả chuyến như mục 2. Mức khách nêu riêng cho một bữa áp dụng thêm cho bữa đó.

- **“Quanh 200k/người”** là mục tiêu mềm. Ưu tiên gần 200.000 ₫ với biên độ MVP ±15% (170.000–230.000 ₫/người). Trong vùng này, cân nhắc độ phù hợp, quãng đường và chất lượng nguồn.
- **“Tầm 200–300k/người”** ưu tiên phương án trong khoảng. Có thể đưa lựa chọn rẻ hơn nếu phù hợp và ghi rõ giá. 300.000 ₫/người là trần tự xếp đến khi khách nới.
- **“Tối đa 200k/người”** đặt trần cứng 200.000 ₫/người.
- Có thể đưa quán chưa xác minh giá vào danh sách. Nếu khách chọn quán đó cho bữa có ngân sách, hỏi khách chấp nhận giá chưa rõ hay muốn đổi sang quán có giá. Khi giá còn thiếu, chỉ báo phần chi phí đã biết. Nếu chưa biết thời gian di chuyển và có mốc sát phía sau, hỏi trước khi tự ghi. Dữ kiện thiếu nguồn giữ trạng thái “chưa xác minh”.

| Công cụ | Đầu vào | Kết quả | Quyền và logic dùng lại |
|---|---|---|---|
| Đọc ngữ cảnh chuyến | ID chuyến đang mở và ngày đang xét | Khung giờ Hà Nội, phiên bản nháp, mốc cố định, ngân sách, số người, phương tiện, sở thích và lựa chọn đã có | Chỉ đọc đúng chuyến qua `createTripStore` và `calendarOf` |
| Tìm Library | Món, vibe, khu vực, khung ngày/giờ và chi phí | ID địa điểm hoặc suất, chi nhánh, giờ, thời lượng, giá và trạng thái thiếu dữ liệu, nguồn, ảnh nếu có | Chỉ đọc danh mục đã duyệt. Dùng bộ lọc Library, phường và sự kiện hiện có |
| Thử xếp hoặc thử sửa | Phiên bản nháp, ID đã chọn, khung giờ, phương tiện và ngân sách | Phương án, thay đổi giờ, chặng đi, chi phí người/nhóm, cảnh báo và xung đột cụ thể | Chỉ đọc và tính trên bản sao. Dùng `calendarCommand`, `calendarLegs` và `calendarCosts`. Giờ mở cửa thường là thông tin tham khảo |
| Ghi nháp | Chuyến đang mở, phương án khách đã chọn, phiên bản đã kiểm tra và mã áp dụng ổn định | Biên nhận thay đổi và mã hoàn tác, hoặc lỗi nháp mới/xung đột/lưu thất bại | Chỉ ghi nháp của chuyến đó trong luồng lập lịch. Dùng bộ tính lịch và cơ chế lưu của `createTripStore`. Ghi thay đổi và biên nhận trong cùng một lần lưu. Cùng mã áp dụng chỉ trả lại biên nhận, kể cả sau tải lại |
| Hoàn tác | ID chuyến, mã hoàn tác và yêu cầu của khách | Khôi phục nháp trước lần ghi hoặc báo đã có chỉnh sửa mới hơn | Chỉ ghi nháp đúng chuyến. Dùng `undoCalendar` và kiểm tra mã trước khi khôi phục |

Mỗi lần gọi công cụ ghi đầu vào cần thiết, kết quả, quyền đọc/ghi, ID chuyến và phiên bản nháp liên quan để đối chiếu. Mục 2.4 quy định nơi kiểm tra quyền, lưu biên nhận và giữ giới hạn qua nhiều tin nhắn. Mỗi lượt model giữ chỗ qua sổ Wander theo mục 8. Khi hết giới hạn hoặc gặp lỗi, khách vẫn có thể tiếp tục bằng luật hoặc thao tác thủ công.

**Ca nghiệm thu 2.7.** Dùng fixture offline cho cùng một ngày trong chuyến, với café 14:00–15:00 → hoạt động → lẩu hoặc nướng từ 19:00, ngân sách 200.000–300.000 ₫/người. Café A, hoạt động B và quán nướng C là các mục thử có ID riêng. Bản chốt và chuyến khác phải giữ nguyên trong mọi ca.

| Ca | Tin nhắn hoặc lựa chọn mẫu | Quyết định mong đợi | Trạng thái lịch sau cùng |
|---|---|---|---|
| Mơ hồ | “Xếp giúp mình một buổi đi chơi.” | Dùng lại ngày, số người và sở thích đã có. Hỏi một câu về vibe hoặc loại địa điểm, nhận đáp án gợi ý, Khác hoặc nhập tự do | Nháp giữ nguyên |
| Đã rõ | “Tìm café 14–15h, sau đó hoạt động nhẹ, từ 19h ăn lẩu hoặc nướng, 200–300k/người.” | Xử lý nhiều bước vì giờ các điểm phụ thuộc nhau. Đưa lựa chọn đã kiểm tra, có nguồn, ảnh và giá khi có | Nháp giữ nguyên đến khi khách chọn đủ |
| Tham khảo | “Nếu chọn quán nướng C lúc 19h thì có kịp đi từ hoạt động B không?” | Thử xếp và trả lời về giờ, chặng đi và chi phí đã biết | Nháp giữ nguyên |
| Trùng lịch | “Chọn café A lúc 14h”, khi một lượt đã có lúc 14:30–15:10 chưa được phép dời | Hỏi ngay về phần trùng giờ. Chỉ đưa cách xử lý đã thử bằng bộ tính lịch và chờ khách quyết định nếu cần đổi khung hoặc dời lượt đã có | Nháp giữ nguyên cho đến khi khách quyết định |
| Linh hoạt | “Xếp hoạt động B khoảng 16h, bắt đầu trong 16:00–16:30”, khi 16:08 là giờ phù hợp | Có thể chọn 16:08 sau khi thử xếp, vì vẫn trong khung đã cho | Khi đủ lựa chọn, nháp ghi B lúc 16:08 |
| Hai điểm quá xa | “Giữ hoạt động B đến 18:50 và quán C lúc 19h”, khi chặng cần 25 phút | Hỏi ngay về khoảng trống 10 phút. Thử giữ giờ và chọn quán gần hơn hoặc giữ quán C và lùi giờ trước khi đề xuất | Nháp giữ nguyên, giữ các lựa chọn chưa vướng |
| Việc đột xuất | “Mình phải dự cuộc hẹn 18:30–19:00 trước bữa tối”, chưa có địa điểm | Giữ khung hẹn và hỏi địa điểm để tính chặng tới quán. Nếu vẫn vướng, hỏi khách muốn đổi, bỏ hay giữ mục nào | Giữ mốc hẹn trong phương án, chưa ghi nháp khi còn vướng |
| Nháp vừa đổi | “Chọn quán C”, sau khi thao tác khác vừa thêm lịch hẹn lúc 19h | Đọc lại nháp, phát hiện trùng và hỏi lại về bữa tối | Giữ lịch hẹn mới, chưa ghi phương án cũ |
| Mục tiêu mềm | “Quanh 200k/người”, có các phương án 205k, 225k và 235k | Ưu tiên biên độ 170–230k/người. So 205k và 225k theo độ phù hợp, chặng đi và nguồn | Chưa ghi đến khi khách chọn đủ |
| Ngân sách khoảng | “Tầm 200–300k/người”, có các phương án 185k, 250k và 310k | Ưu tiên 250k. Có thể đưa 185k nếu phù hợp và ghi rõ giá. Xếp 310k cần khách nới trần | Có thể ghi phương án 185k hoặc 250k khi đủ lựa chọn và qua kiểm tra |
| Trần cứng | “Tối đa 200k/người”, có phương án 195k và 205k | Đưa phương án 195k nếu khả thi. Loại phương án 205k khỏi kết quả tự xếp | Chỉ ghi phương án hợp lệ trong trần |
| Thiếu giá | “Chọn quán C cho bữa nướng tối đa 200k/người”, khi chưa xác minh giá quán C | Ghi rõ trạng thái và hỏi khách chấp nhận giá chưa rõ hay muốn quán có giá | Giữ nháp trong lúc chờ trả lời |
| Thiếu thời gian đi | “Rời hoạt động B lúc 18:50 và tới quán C lúc 19h”, khi chưa xác minh được chặng | Nêu chặng chưa xác minh và hỏi trước khi tự ghi vì mốc đến sát giờ | Giữ nháp và các lựa chọn chưa vướng |
| Chọn đủ | “Lấy café A 14–15h, hoạt động B và quán nướng C lúc 19h”, với tổng giá thử 250.000 ₫/người | Kiểm tra phiên bản nháp, khung giờ, chặng và tổng giá. Ghi cả ba mục trong một lần và hiện Hoàn tác | Tải lại vẫn có đúng ba mục mới. Hoàn tác khôi phục nháp trước đó |
| Gửi lặp | Gửi lại thao tác chọn đủ cho cùng phương án sau tải lại | Trả lại biên nhận đã lưu | Vẫn chỉ có một lần cập nhật, không sinh thêm lượt ghé |
| Chạm trần | Mock tra café cho việc đơn giản, rồi xếp cả buổi cho việc nhiều bước. Mỗi ca có retry và còn một bước thiếu | Dừng ở giới hạn 3 công cụ/2 model hoặc 8 công cụ/4 model tương ứng. Trả phần đã kiểm tra, nêu phần thiếu. Khi khách trả lời, tiếp tục từ trạng thái cũ và cộng dồn chi phí | Giữ nháp trong lúc còn thiếu lựa chọn hoặc kiểm tra |

## 5. Lịch theo giờ

Một ngày một cột trên desktop. Chuyến 2–7 ngày hiện các ngày của chuyến. Chuyến dài hơn chia trang tối đa bảy ngày, có nhãn khoảng ngày và nút trước/sau. Mobile hiện một ngày và dải chọn ngày. Làm mờ phần ngày đầu/cuối nằm ngoài khung chuyến. Chỉ ghi sự kiện trong khung hợp lệ.

Thanh công cụ chuyến gồm Tạo sự kiện, Thư viện, Hỏi ý kiến AI và Lập lịch cùng AI, ở bên trái trên desktop. Tạo bằng nút hoặc kéo chọn giờ. Sự kiện có tên, danh mục, giờ bắt đầu và kết thúc với thời lượng dương. Danh mục gồm Tham quan, Ăn uống, Cà phê, Giải trí, Di chuyển, Nghỉ ngơi và Khác. Vị trí là tùy chọn. Khách có thể tạo “Ăn trưa” trước rồi gắn quán, giữ ID và khung giờ khi vừa. Trong luồng hiện hành, nếu chưa vừa, hiển thị tác động và xin xác nhận trước khi đổi giờ. Agent theo chuyến dùng quyền dời giờ ở mục 2.7a.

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

### D9 · Nhập tự động vào Library thử

`library-d9-offline.mjs` tạo kho SQLite mới trong thư mục tạm, đánh dấu NLWT và khởi tạo bảng D9 riêng. Chỉ backend thử có khóa công khai Ed25519 và danh mục chứng từ giả lập cài sẵn. Không gắn handler HTTP, phiên Google hay cấu hình kho thật. Quyền dịch vụ chỉ gửi quyết định, không thể gửi lệnh rollback. Kho thường vẫn chặn pilot và fixture.

`library-d9-contract.mjs` kiểm tra chữ ký, danh tính dịch vụ, đích, schema, policy, nhánh, phiên bản, hạn, chứng từ từng trường và lõi name/address/city/topic. Chỉ APPROVE và PARTIAL_APPROVE được chuyển qua JSON v1 nội bộ với ID pilot ổn định. Không nhận giá món làm chi phí lượt ghé. Giá thiếu để trống. Dữ kiện không gửi lại được giữ nếu còn hạn. Phủ định có chứng từ mới được lưu theo đúng tiện ích. Không tự đổi danh tính, địa chỉ hay hợp nhất ID mơ hồ.

Giao dịch BEGIN IMMEDIATE ghi snapshot, quyết định, biên nhận, lịch sử trường và phiên bản. Phát lại cùng thông điệp hợp lệ trả biên nhận cũ. Khôi phục cục bộ phiên bản liền trước tạo phiên bản mới. Thay đổi bên ngoài snapshot làm dừng ghi. Nháp và bản chốt trong hồ sơ trình duyệt giữ nguyên, giá nháp hiển thị theo danh mục hiện hành, giá đã chốt theo snapshot chuyến. Chỉ thử liên repo bằng `node scripts/d9-check.mjs ../NonLaWander-main` từ Discovery có D9. Chưa cấp phép production.

### D10 · Hiệu lực và thu hồi tại kho thử

Bộ nhận D9 thử đối chiếu riêng thông báo đóng cửa, tạm nghỉ hoặc chuyển địa chỉ có chữ ký với chủ thể, nhánh, văn bản và thời hạn của chứng từ cài trước. Thu hồi trường cần quyết định D6 bị bác và bản ghi thu hồi độc lập đúng tham chiếu, ID và thời điểm. Quyết định từ chối thông thường, thiếu dữ liệu hay lỗi mạng không đủ căn cứ thu hồi. Chỉ khôi phục từ chứng từ mới sau ngày chặn, cùng danh tính. Địa chỉ mới cần xác minh lại danh tính riêng.

Đọc Library lọc theo giờ hiện tại ngay cả trước lần quét kế tiếp. Tính lại toàn bộ giá và chứng từ giá từ trường còn hạn. Thiếu lõi thì ngừng gợi ý. Chuyến cũ giữ ID, giá chốt và cảnh báo. Cache cũ chỉ phục vụ nhận dạng. Ghi sổ theo phiên bản, quét hạn trong giao dịch, chỉ rollback lần thêm hoặc sửa gần nhất còn hợp lệ. Đối soát chữ ký cũ chỉ trả biên nhận khớp toàn bộ thông điệp đã ghi. Không có API ghi, lịch chạy nền hay kho production mới.

### D11b · Kho thử riêng cho ID địa điểm thật

Bộ nhận D9 dùng chung giao dịch, biên nhận và lịch sử D10 với một chế độ riêng do createRealSandbox tạo. Chỉ mở tệp test.sqlite do hệ thống tạo dưới thư mục tạm wander-d11, có dấu kho thử. Xác thực Ed25519 theo khóa đã cài trước, schema nonla.d11.sandbox.v1, issuer discovery:d11:sandbox và audience chứa hash manifest cùng định danh ngẫu nhiên của kho. Không cấp API hoặc đường dẫn ghi production.

Danh mục nguồn cài độc lập phải khớp ID live hoặc curated, chứng từ chủ thể, liên hệ với chi nhánh, URL, nội dung, quyền, phạm vi từng trường và thời gian. Chỉ nhận hồ sơ đơn chi nhánh đủ lõi, giữ giới hạn kiểu trường D9. ID gốc nằm trong sổ nhánh. Bản chiếu Library mang tiền tố pilot:d11 để bị chặn ở kho thường. Giữ giá không rõ ở trạng thái chưa biết. Thu hồi, kiểm tra lại, chống trùng và rollback dùng cùng quy tắc D10. Chạy d11-check.mjs từ Discovery để thử lịch trong bộ nhớ với dữ liệu giả lập.

D11b nhận thêm bản ghi có cấu trúc dùng riêng trong sandbox. Chữ ký bao gồm tham chiếu băm cả bộ chứng từ, thời điểm đọc, nhánh, quyền và phiên bản dữ liệu. Hạn tính từ lần đối chiếu độc lập đã khóa theo D6, giới hạn thêm bởi quyền và thời điểm kết thúc suất. Dữ kiện chưa xác minh không được chuyển thành giá 0 hoặc giờ mở cửa. Bản chiếu giữ dữ kiện từng trường, tọa độ có căn cứ, giờ tham khảo, suất có mốc bắt đầu và kết thúc, URL và phiên bản. Vé ban ngày tiêu chuẩn được ước tính riêng cho lượt trong giờ và còn hạn, chưa xét miễn giảm. Không thay chi phí trọn lượt hoặc tổng ngân sách bằng vé. Lưu giá vé riêng theo lượt khi chốt và bảo toàn khi thu hồi. ID D11 như D9 phải đọc lại từ sandbox trước khi ghi lịch. Khi mất nguồn chỉ dùng cache để nhận diện chuyến cũ.

Bản cập nhật có cấu trúc D11b là ảnh chụp đầy đủ các trường còn căn cứ. Không kế thừa vé hay giờ cũ bị tranh chấp và không rollback để khôi phục trường bị tranh chấp. Biên nhận cách ly giữ mã nguyên nhân đã ký khi có. Các thay đổi này chỉ áp dụng cho sandbox.

### D11b.1 · Explore trên máy cá nhân

Tên hiển thị là Explore. Giữ route `#library`, API đọc v1, ID nhánh, ID lượt ghé và kho chuyến cũ. Chạy `npm run explore` với hai repo cạnh nhau, mở `http://127.0.0.1:4311/#library`. Chế độ này xác minh chữ ký Ed25519 nội bộ, đối tượng nhận, phiên bản, hash dataset, liên kết nhánh và ảnh rồi nạp SQLite trong RAM chỉ đọc. Tắt quyền ghi, OAuth, dữ liệu demo và provider trả phí. Khách cần dùng lại cùng trình duyệt và địa chỉ để thấy lịch đã lưu.

READY và PARTIAL là điều kiện hiển thị riêng cho sandbox. Dữ kiện bản đồ có ngày và nguồn, ghim tâm vùng không xác nhận cửa vào. Giờ chỉ tham khảo. Tự xếp theo giờ cần khung phù hợp, có giới hạn chi phí thì cần giá trọn lượt. Khi tự thêm, khách chọn thời lượng và thấy cảnh báo dữ liệu thiếu. Tách vé chuẩn còn căn cứ khỏi tổng chi phí. Nguồn thay đổi không viết lại bản chốt. D6.1, luồng nhập JSON v1 và bản phát hành production giữ nguyên.
