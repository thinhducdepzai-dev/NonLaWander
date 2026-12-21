# Wander nhận dữ liệu từ Discovery

Chọn đúng loại đầu vào trước khi kiểm tra. `GET /api/library` trả snapshot đọc `version: 1` với `places`. [Tệp bàn giao JSON v1](library-handoff-v1.md) chứa `candidates`. Gói ký Explore có `body` và `signature`. Không hoán đổi ba dạng này.

## Explore sandbox

`npm run explore` dùng scripts/current-explore.mjs và gói D13 độc lập trong scripts/release. Gói D12.4 chỉ được tin với phần tình trạng D13 hợp lệ trên đường này. Replay cũ qua `node scripts/explore.mjs` đọc `data/explore/hanoi.json` và `signed.json` từ repo `NonLa-Discovery` cạnh Wander. `scripts/explore.mjs` dùng khóa công khai đã ghim trong repo, xác minh Ed25519, đích `wander:explore:sandbox`, profile `d11c-osm-v1` với `explore-v3-public.pem` (vẫn đọc D11b.1 và D11b.2 bằng khóa cũ), hash dataset, ID, nhánh, phiên bản và hash ảnh. Dữ liệu nguồn đã tuyển chọn và gói ký phải cùng phiên bản. Không tái ký để bỏ qua lỗi kiểm tra.

Wander dựng SQLite trong bộ nhớ, khóa chỉ đọc, chặn ghi qua màn duyệt và tắt OAuth. Model chỉ mock, điểm hiển thị là dữ liệu thật của lô. Giữ ID cũ nếu đã đối chiếu, các điểm còn lại có ID theo loại đối tượng và mã OSM. Không tự ghép cùng tên giữa các kho. Khi bằng chứng vé hết hạn, bỏ vé khỏi snapshot mới. Nháp cần kiểm tra lại trước khi ghi. Bản chốt vẫn đọc được từ trình duyệt. Gói không tự chạy D10.

## Tương thích v1 và quyền thủ công

Đây là đường nhập riêng của máy chủ thông thường. `npm run library:review -- <tệp>` chỉ đọc. Để cấu hình màn duyệt xem [README](../README.md#google-openid-connect-trên-localhost). Không dùng phiên cá nhân làm danh tính dịch vụ.

Máy chủ là nơi ghi Library đã duyệt. Trình duyệt gửi lô JSON v1 và lựa chọn của người duyệt. Máy chủ lấy danh tính và quyền `library:review` từ phiên đã xác thực, đối chiếu chi nhánh và mức giá trên danh mục mới nhất, rồi ghi cả danh mục và quyết định trong cùng giao dịch SQLite. Mỗi quyết định lưu ứng viên và nguồn lúc duyệt, ID Library đích, ID người duyệt và thời điểm ghi. Tái duyệt cùng chi nhánh giữ ID, dữ kiện món/vibe, nguồn giá theo mức và ghim đã chỉnh. Ứng viên fixture bị chặn khi ghi.

Các phiên đọc danh mục công bố trên máy chủ. Chỉ tham chiếu kho cũ để mở lại lịch sử của hồ sơ ban đầu. Cùng một ID thì dữ liệu máy chủ được ưu tiên. Quyết định duyệt và hồ sơ người duyệt chỉ lưu ở máy chủ, còn chuyến tiếp tục lưu riêng ở trình duyệt. Google OpenID Connect dành cho localhost dùng phiên SQLite, với ID Google của Thịnh cấu hình phía máy chủ và cấp quyền qua terminal. Backend kiểm tra quyền hiện hành ở mỗi yêu cầu ghi. Phiên vẫn hợp lệ sau khi bị gỡ `library:review` nhận `403` ở yêu cầu ghi tiếp theo. Khi thiếu cấu hình Google, màn duyệt ở chế độ xem trước. Xem [cấu hình localhost](../README.md#google-openid-connect-trên-localhost).

Khi nhập lại, giữ ghim đã chỉnh, lịch sử giá và nguồn theo [quy tắc dữ liệu](data-policy.md). Không nhập fixture. Lệnh quản trị không thuộc điều kiện bắt buộc cho một điểm trong dataset khởi tạo.

## Kho thử có phiên bản

`library-d9-offline.mjs` tạo kho SQLite mới trong thư mục tạm, đánh dấu NLWT và khởi tạo bảng D9 riêng. Chỉ backend thử có khóa công khai Ed25519 và danh mục chứng từ giả lập cài sẵn. Không gắn handler HTTP, phiên Google hay cấu hình kho thật. Quyền dịch vụ chỉ gửi quyết định, không thể gửi lệnh rollback. Kho thường vẫn chặn pilot và fixture.

`library-d9-contract.mjs` kiểm tra chữ ký, danh tính dịch vụ, đích, schema, policy, nhánh, phiên bản, hạn, chứng từ từng trường và lõi name/address/city/topic. Chỉ APPROVE và PARTIAL_APPROVE được chuyển qua JSON v1 nội bộ với ID pilot ổn định. Không nhận giá món làm chi phí lượt ghé. Giá thiếu để trống. Dữ kiện không gửi lại được giữ nếu còn hạn. Phủ định có chứng từ mới được lưu theo đúng tiện ích. Không tự đổi danh tính, địa chỉ hay hợp nhất ID mơ hồ.

Giao dịch BEGIN IMMEDIATE ghi snapshot, quyết định, biên nhận, lịch sử trường và phiên bản. Phát lại cùng thông điệp hợp lệ trả biên nhận cũ. Khôi phục cục bộ phiên bản liền trước tạo phiên bản mới. Thay đổi bên ngoài snapshot làm dừng ghi. Nháp và bản chốt trong hồ sơ trình duyệt giữ nguyên, giá nháp hiển thị theo danh mục hiện hành, giá đã chốt theo snapshot chuyến. Chỉ thử liên repo bằng `node scripts/d9-check.mjs ../NonLaWander-main` từ Discovery có D9. Chưa cấp phép production.

Bộ nhận D9 thử đối chiếu riêng thông báo đóng cửa, tạm nghỉ hoặc chuyển địa chỉ có chữ ký với chủ thể, nhánh, văn bản và thời hạn của chứng từ cài trước. Thu hồi trường cần quyết định D6 bị bác và bản ghi thu hồi độc lập đúng tham chiếu, ID và thời điểm. Quyết định từ chối thông thường, thiếu dữ liệu hay lỗi mạng không đủ căn cứ thu hồi. Chỉ khôi phục từ chứng từ mới sau ngày chặn, cùng danh tính. Địa chỉ mới cần xác minh lại danh tính riêng.

Đọc Library lọc theo giờ hiện tại ngay cả trước lần quét kế tiếp. Tính lại toàn bộ giá và chứng từ giá từ trường còn hạn. Thiếu lõi thì ngừng gợi ý. Chuyến cũ giữ ID, giá chốt và cảnh báo. Cache cũ chỉ phục vụ nhận dạng. Ghi sổ theo phiên bản, quét hạn trong giao dịch, chỉ rollback lần thêm hoặc sửa gần nhất còn hợp lệ. Đối soát chữ ký cũ chỉ trả biên nhận khớp toàn bộ thông điệp đã ghi. Không có API ghi, lịch chạy nền hay kho production mới.

Bộ nhận D9 dùng chung giao dịch, biên nhận và lịch sử D10 với một chế độ riêng do createRealSandbox tạo. Chỉ mở tệp test.sqlite do hệ thống tạo dưới thư mục tạm wander-d11, có dấu kho thử. Xác thực Ed25519 theo khóa đã cài trước, schema nonla.d11.sandbox.v1, issuer discovery:d11:sandbox và audience chứa hash manifest cùng định danh ngẫu nhiên của kho. Không cấp API hoặc đường dẫn ghi production.

Danh mục nguồn cài độc lập phải khớp ID live hoặc curated, chứng từ chủ thể, liên hệ với chi nhánh, URL, nội dung, quyền, phạm vi từng trường và thời gian. Chỉ nhận hồ sơ đơn chi nhánh đủ lõi, giữ giới hạn kiểu trường D9. ID gốc nằm trong sổ nhánh. Bản chiếu Library mang tiền tố pilot:d11 để bị chặn ở kho thường. Giữ giá không rõ ở trạng thái chưa biết. Thu hồi, kiểm tra lại, chống trùng và rollback dùng cùng quy tắc D10. Chạy d11-check.mjs từ Discovery để thử lịch trong bộ nhớ với dữ liệu giả lập.

D11b nhận thêm bản ghi có cấu trúc dùng riêng trong sandbox. Chữ ký bao gồm tham chiếu băm cả bộ chứng từ, thời điểm đọc, nhánh, quyền và phiên bản dữ liệu. Hạn tính từ lần đối chiếu độc lập đã khóa theo D6, giới hạn thêm bởi quyền và thời điểm kết thúc suất. Dữ kiện chưa xác minh không được chuyển thành giá 0 hoặc giờ mở cửa. Bản chiếu giữ dữ kiện từng trường, tọa độ có căn cứ, giờ tham khảo, suất có mốc bắt đầu và kết thúc, URL và phiên bản. Vé ban ngày tiêu chuẩn được ước tính riêng cho lượt trong giờ và còn hạn, chưa xét miễn giảm. Không thay chi phí trọn lượt hoặc tổng ngân sách bằng vé. Lưu giá vé riêng theo lượt khi chốt và bảo toàn khi thu hồi. ID D11 như D9 phải đọc lại từ sandbox trước khi ghi lịch. Khi mất nguồn chỉ dùng cache để nhận diện chuyến cũ.

Bản cập nhật có cấu trúc D11b là ảnh chụp đầy đủ các trường còn căn cứ. Không kế thừa vé hay giờ cũ bị tranh chấp và không rollback để khôi phục trường bị tranh chấp. Biên nhận cách ly giữ mã nguyên nhân đã ký khi có. Các thay đổi này chỉ áp dụng cho sandbox.

Kiểm thử liên repo khi đổi schema, quyền, ID, định dạng nguồn, trạng thái vòng đời hoặc logic materialize. Xem [kiểm thử](testing.md).
