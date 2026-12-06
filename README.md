# NonLa Wander

Prototype cẩm nang đi bộ Hà Nội bằng HTML, CSS và JavaScript thuần. Máy chủ Node phục vụ tài nguyên tĩnh. Bản chạy cục bộ dùng Node.js **22.17.1** và npm **10.9.2**.

## Chạy

```sh
npm ci
npm run dev
```

Mở [http://127.0.0.1:3000](http://127.0.0.1:3000). Có thể đổi cổng bằng `PORT=3001 npm run dev`.

```sh
npm test
```

## Duyệt kết quả Discovery và Library dùng chung

Mở [Duyệt Discovery](http://127.0.0.1:3000/library-review.html) sau khi chạy `npm run dev`. Dùng **Chọn tệp bàn giao** để xem trước JSON v1. Phiên có quyền duyệt có thể chọn mục, đối chiếu chi nhánh, chọn giá khi có xung đột rồi bấm **Duyệt và thêm vào Library**. Ứng viên mang nhãn fixture chỉ dùng để xem trước.

Máy chủ lưu danh mục và nhật ký duyệt trong SQLite. Chỉ định `NONLA_LIBRARY_DB` tới tệp SQLite bền vững ngoài thư mục `public/`, riêng với sổ chi phí AI. Ví dụ `NONLA_LIBRARY_DB=/đường/dẫn/library.sqlite npm run dev`. Nếu bỏ cấu hình, dùng kho rỗng trong bộ nhớ. Các phiên thấy cùng danh mục khi mở hoặc tải lại app. Bản đọc gần nhất chỉ dùng để mở lại địa điểm trong chuyến cũ. Library, bản đồ và hai công cụ AI dùng danh mục vừa đọc từ máy chủ. Kho trống hiện trạng thái trống. Nếu đọc lỗi, ứng dụng báo tải lại để thử lại. Nháp, lịch đã chốt, mục lưu theo chuyến và hội thoại vẫn ở trình duyệt.

### Google OpenID Connect trên localhost

Đăng ký OAuth client loại **Web application** trong Google Cloud. Nếu consent screen ở chế độ Testing, thêm tài khoản Google của Thịnh vào danh sách test users. Cấu hình **Authorized redirect URI** chính xác là `http://localhost:3000/auth/google/callback`. Mở màn duyệt tại [http://localhost:3000/library-review.html](http://localhost:3000/library-review.html). Phiên dùng hostname `localhost` và cổng `3000`. [Thiết lập Google OAuth cho web server](https://developers.google.com/identity/protocols/oauth2/web-server)

Tạo `.env.local`, đã được Git bỏ qua. Dùng đường dẫn SQLite tuyệt đối trong thư mục riêng của tài khoản local, ngoài `public/`. Không đưa client secret hoặc tệp SQLite của đợt thử vào Git.

```dotenv
HOST=127.0.0.1
PORT=3000
NONLA_LIBRARY_DB=/đường/dẫn/tuyệt/đối/library.sqlite
NONLA_GOOGLE_CLIENT_ID=
NONLA_GOOGLE_CLIENT_SECRET=
NONLA_GOOGLE_OWNER_SUB=
```

Khởi động bằng `node --env-file=.env.local server.mjs`. Khi thiếu client ID, client secret hoặc tệp SQLite bền vững, màn duyệt chỉ cho xem trước. Khi thiếu `NONLA_GOOGLE_OWNER_SUB`, có thể đăng nhập để lấy ID Google đã xác minh. Các tài khoản mới chưa có quyền duyệt.

**Cấp và thu hồi quyền**

1. Thịnh đăng nhập bằng Google và lấy **ID Google** hiển thị trên chính màn duyệt. Dùng ID này cho `NONLA_GOOGLE_OWNER_SUB` rồi khởi động lại máy chủ với cùng tệp SQLite.
2. Dùng tài khoản terminal của Thịnh để chạy các lệnh sau, thay giá trị mẫu bằng đúng ID trên. CLI chỉ thay quyền cho ID chủ đã cấu hình và từng đăng nhập Google thành công.

```sh
npm run library:permission -- grant 'ID_GOOGLE_CUA_THINH'
npm run library:permission -- revoke 'ID_GOOGLE_CUA_THINH'
```

Quyền có hiệu lực ở yêu cầu tiếp theo mà không cần đăng nhập lại. Tải lại màn duyệt để cập nhật trạng thái nút. Khi bị thu hồi, cookie vẫn xác định phiên nhưng yêu cầu ghi trả `403`. Chưa đăng nhập hoặc phiên hết hạn trả `401`. Quyền quản lý đến từ quyền truy cập terminal và các tệp local của Thịnh. Các tài khoản khác chỉ có thể xem trước, kể cả sau khi đăng nhập.

Máy chủ dùng authorization code với state, nonce và PKCE, xác minh Google ID token rồi lưu phiên 8 giờ trong SQLite. Cookie phiên dùng `HttpOnly`, `Secure` và `SameSite=Lax`. Nhật ký ghi `google:<sub>` từ phiên đã xác minh. `npm test` kiểm tra Google giả lập với token ký và quyền SQLite. Máy chủ Playwright dùng riêng xác thực tại `scripts/ci/library-review-sessions.mjs`. [Tài liệu Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)

### Library cũ trên trình duyệt

Khóa `nonla-wander-library-v1` vẫn được đọc để chuyến cũ nhận ra địa điểm và giữ ghim cũ trong hồ sơ đã lưu. Danh mục khám phá và gợi ý mới lấy từ kho dùng chung. Khi cả máy chủ và trình duyệt có cùng ID, dùng dữ liệu đã duyệt trên máy chủ. Dữ liệu cũ ở nguyên hồ sơ trình duyệt cho tới khi được đưa vào danh mục chung qua một quyết định duyệt có danh tính.

Nếu cần chia sẻ dữ liệu cũ sau khi có quyền ghi, sao lưu riêng giá trị khóa này từ hồ sơ gốc. Dùng bản sao để đối chiếu mã ứng viên, ID Library, địa chỉ, bằng chứng, mức giá đang chọn và ghim. Duyệt lại các lô nguồn còn lưu trên kho thử theo cùng thứ tự. Chọn lại mức giá có nguồn và sao chép ghim do admin chỉnh qua màn duyệt. Đối chiếu `placeId` với ID nhận được trước khi lặp lại trên kho chung. Dừng ở các mục lệch ID, sai chi nhánh hoặc thiếu lô nguồn để admin xử lý riêng. Khóa chuyến không nằm trong bản sao dùng để chuyển Library.

### Tự ghim khi duyệt

Nếu tệp v1 có tọa độ với `sources[].supports` chứa `coordinates`, máy chủ dùng tọa độ đó cho địa điểm chưa có ghim. Vị trí admin đã chỉnh được giữ khi nhập lại. Nếu thiếu tọa độ, màn duyệt có thể tra theo tên và địa chỉ ở Hà Nội. Dùng **Tìm vị trí** để thử lại trên mục đã duyệt. Khi thiếu kết quả đáng tin cậy, mục vẫn **Chờ ghim vị trí** và có nút **Đặt ghim**.

Để bật tra cứu qua máy chủ tương thích Nominatim, đặt `LIBRARY_GEOCODER_URL` thành URL endpoint `/search`. Ví dụ dành cho đợt thử local với lô nhỏ:

```sh
LIBRARY_GEOCODER_URL=https://nominatim.openstreetmap.org/search npm run dev
```

Máy chủ chỉ gửi tên và địa chỉ công khai của quán khi admin duyệt hoặc bấm tìm. Kết quả phải khớp tên, số nhà, phố và thành phố, với đúng một đối tượng. Ứng dụng ghi nguồn OpenStreetMap cho ghim tự tìm. Nếu dùng máy chủ công cộng, tuân theo [chính sách Nominatim](https://operations.osmfoundation.org/policies/nominatim/). Chỉ dùng lượng nhỏ, giữ dưới 1 yêu cầu/giây và dùng kết quả cache. Với nhập thường xuyên hoặc lô lớn, cấu hình máy chủ riêng hoặc nhà cung cấp phù hợp.

## Bản đồ địa điểm trong Library

Chọn **Bản đồ** dưới bộ lọc Library. Rê chuột, dùng bàn phím hoặc chạm ghim để xem nhanh. Các ghim gần nhau có bộ chọn từng chi nhánh. **Xem chi tiết** mở trang địa điểm. **Quay lại bản đồ** và Back khôi phục vị trí vừa xem. Địa điểm thiếu tọa độ vẫn có trong danh sách với nhãn **Chờ ghim vị trí**.

Leaflet được phục vụ cục bộ. Nền đường phố [OpenStreetMap](https://www.openstreetmap.org/copyright) tải khi xem bản đồ, cần mạng và tuân theo [chính sách tile](https://operations.osmfoundation.org/policies/tiles/). Tọa độ demo mang tính tham khảo. Mục nhập qua Discovery dùng tọa độ có bằng chứng hoặc tọa độ của chi nhánh đã khớp.

## Thử lịch mẫu

1. Từ **Lịch của tôi**, bấm **Tạo chuyến đi** rồi chọn **Lịch mẫu** để nạp ngày 27–29/11/2026. Lịch chỉ chọn sáng 27/11 (08:00–11:00) và chiều 28/11 (14:00–17:00). Ngày 29/11 nghỉ cả ngày.
2. Bấm **Xếp lịch đi bộ**. Kết quả gồm hai buổi, sáu điểm và tổng 200.000 ₫ mỗi người trên ngân sách 350.000 ₫.
3. Bấm **Chỉnh sửa** rồi chuyển Đền Ngọc Sơn xuống một vị trí. Cà phê Đinh lên đầu buổi lúc 08:00, Đền Ngọc Sơn lùi đến 08:57. Bỏ Đền Ngọc Sơn sẽ giảm tổng xuống 170.000 ₫ và báo thiếu điểm muốn ghé. Nút **Hoàn tác** khôi phục điểm vừa bỏ.
4. Nhập 100.000 ₫ vào ngân sách. Phần tóm tắt báo số tiền vượt ngay để bạn có thể bỏ bớt điểm hoặc xếp lịch lại. Các thay đổi khác của form được áp dụng qua **Xếp lịch đi bộ**.

Để thử cảnh báo giờ, chỉ giữ sáng 27/11, đặt 08:00–10:10 và chọn Phở Bát Đàn cùng Nhà cổ 87 Mã Mây làm hai điểm nhất định muốn ghé. Xếp lịch rồi chuyển Phở Bát Đàn xuống. Lượt ghé Phở Bát Đàn vượt cả 10:10 lẫn giờ đóng cửa mẫu.

## Lịch của tôi

Mỗi chuyến mới bắt đầu trống và có thể đổi tên ngay. Form, lịch nháp và thao tác hoàn tác được lưu theo chuyến trên trình duyệt. **Chốt lịch** tạo một bản riêng để xem lại. Sửa tiếp trong **Nháp** và bấm **Cập nhật lịch đã chốt** khi muốn thay bản đó.

Khi có dữ liệu hợp lệ từ phiên bản trước trên cùng trình duyệt và địa chỉ web, **Lịch của tôi** hiển thị một chuyến nháp tên **Chuyến đi đã lưu**. Khóa cũ `nonla-wander-v1` được giữ để có thể thử lại nếu lần ghi đầu thất bại.

## Dữ liệu và cách xếp

- Có 10 địa điểm mẫu quanh Hồ Gươm và Phố cổ. Tọa độ, thời lượng, chi phí, giờ mở cửa và độ đông là dữ liệu demo. Thời gian đi bộ chỉ tính giữa các điểm trong cùng buổi, từ khoảng cách ước tính theo tọa độ. Mỗi buổi bắt đầu tại điểm đầu tiên.
- Luật xếp ưu tiên các điểm nhất định muốn ghé, sau đó thêm lượt theo vibe, khu vực và quãng đi bộ. Mỗi điểm chỉ xuất hiện một lần trong chuyến. Các lượt được kiểm tra theo ngày mở cửa, toàn bộ thời lượng ghé, khung giờ và ngân sách cả lịch cho **một người**. Ứng dụng báo các buổi để trống hoặc còn nhiều thời gian chưa xếp được.
- Form và lịch lưu trong `localStorage` trên thiết bị. Có thể nhập yêu cầu riêng ở cả năm nhóm lựa chọn. Phần chữ tự do được lưu cùng form và thuật toán hiện dùng các lựa chọn có cấu trúc. Xe đạp và taxi có thể chọn trong form, còn máy xếp lịch hiện hỗ trợ tuyến đi bộ.
- `public/planner.js` lưu lịch theo buổi và lượt ghé với ID ổn định. Giờ, chi phí và cảnh báo được tính lại từ thứ tự lượt sau mỗi lệnh sửa. Mô hình `applyEdit(plan, command)` là điểm mở rộng cho kéo thả và lệnh như “Đổi quán cà phê chiều thứ Bảy”. Prototype dùng luật cục bộ, với bản đồ và tích hợp LLM hoặc Places nằm ngoài phạm vi bản đầu.

## AI cho chuyến đi · Bước 1.7

Mặc định chạy luật cục bộ. Chế độ giả lập dùng cùng API nội bộ để thử hai công cụ bằng danh mục đã duyệt. Chế độ model độc lập với nguồn dữ liệu.

Để dùng bộ mẫu, chạy launcher riêng theo [hướng dẫn pilot 2.7e](docs/agent-pilot-2.7e.md). Dùng SQLite tạm và hồ sơ trình duyệt thử. Launcher đánh dấu kho thử để `npm run dev` thông thường bỏ qua nội dung nếu được trỏ nhầm vào kho đó.

```sh
NONLA_LLM_MODE=off npm run dev
NONLA_LLM_MODE=mock npm run dev
```

- Trong **Hỏi ý kiến AI**, chọn **AI giả lập** để so sánh với **Demo cục bộ**. Câu tư vấn chỉ hiện phương án. Với một thao tác rõ ràng, đọc phần xem trước rồi chọn **Áp dụng vào nháp**.
- Ở câu cuối của **Lập lịch cùng AI**, chọn cách đề xuất, bấm **Xem phương án** và chọn phương án. Lịch chỉ thay đổi sau **Xác nhận áp dụng vào nháp**. Nếu nháp đổi trong lúc xem, ứng dụng hiện tác động mới để xác nhận lại.
- `GET /api/wander-ai/usage` trên localhost hiển thị số lượt, token, khoản đã tính, khoản đang giữ và khoản chưa rõ phí theo chế độ và công cụ. Đơn vị chi phí là phần triệu USD. Giả lập có số lượt thử và chi phí thực bằng 0.
- Cấu hình dành cho đợt nghiệm thu live riêng gồm `NONLA_LLM_MODE=openai`, `OPENAI_API_KEY` và `NONLA_LLM_LEDGER` trỏ đến một tệp SQLite lưu bền vững ngoài thư mục web. Giữ lại cùng tệp qua các lần khởi động để duy trì trần **45 USD**. Máy chủ chạy trên loopback cho mốc local này. Giá được tính theo [bảng giá GPT-5.4 mini](https://developers.openai.com/api/docs/models/gpt-5.4-mini).

## Giao diện

Hệ thiết kế được ghi tại [design-system/nonla-wander/MASTER.md](design-system/nonla-wander/MASTER.md). Tranh minh họa [public/assets/ho-guom-xanh.webp](public/assets/ho-guom-xanh.webp) được tạo và chỉnh màu nước bằng ImageGen tích hợp. Yêu cầu ảnh là phong cảnh Hồ Gươm khổ ngang với Tháp Rùa, mặt nước phản chiếu và tán cây, theo nét khắc đồng trên giấy ngà màu nâu đỏ, có chút sắc ô liu, không có chữ hay khung trang trí.


<details>
<summary>Prompt tạo tranh và chỉnh màu nước</summary>

> Create a wide horizontal landscape editorial travel guide illustration of real Hoan Kiem Lake in Hanoi, Vietnam, architecture-faithful Thap Rua (Turtle Tower): small historic Vietnamese masonry three-tier tower with a narrow dark roof, arched doors, centered on a tiny low grassy island with its foot reflected in calm lake water. Leafy mature trees frame both edges, hazy tree-lined shore in distance. Style: richly detailed old Vietnamese printmaking copperplate etching on cream paper, fine ink crosshatching with slightly worn postcard grain, chocolate-sepia and brick-red ink with very restrained muted olive touches. Strong landscape composition and authentic architecture, evocative quiet early morning. Place the tower in the right-center (55% horizontal), and keep principal shapes in center vertical 50% for a panorama crop. Fill the entire frame with the landscape and ivory-toned sky. Asset only, no graphic frame, no stamps, no typography, lettering, numbers, text, border, UI, or watermarks. Wide 3:2 image suitable for cropping to 2.1:1.


> Edit the attached exact Hoan Kiem Lake editorial engraving, preserving the framing/aspect ratio and each detail. Change ONLY the chroma of the actual lake water in the lower portion of the picture (below the distant shoreline and around, never on, the tower’s grassy island, excluding foreground tree roots and foliage on either side). Give the water a gentle, muted natural blue with a subtle aqua/teal undertone, dialing down only its yellow-sepia cast. Use a restrained, pale gray-blue with a little green, as a subtle tint on a vintage hand-colored engraving. Keep the same luminance and contrast, preserve the original water-ripple engraving lines, paper texture and underwater tower, tree, and island reflections in their original shapes and brightness. Do not change any pixel visibly outside the actual water: original sepia sky, trees, distant bank, island, Thap Rua tower, foliage, and foreground roots remain exactly the source’s original brown/cream; preserve all original linework. No color spread into foreground plants or the island, no additional objects, no framing or typography, no cropping, no relighting. Authentic watercolor print touch of cool water balanced by unchanged warm paper above. Return the full image.

</details>
