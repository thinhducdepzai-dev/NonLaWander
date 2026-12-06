# 2.7e · Diễn tập pilot Agent theo chuyến

Chạy ngày 06/12/2026 trên nền `b7a88dd816ed0db0e6ed29958a3690f67dc0bb9c`. macOS 27.0.1 arm64, Node.js 22.17.1, npm 10.9.2, Python 3.13.5, Playwright 1.56.0 và Chrome headless 158.0.8127.108 ở 1440 × 900 CSS px.

## Thiết lập

Mở **Hỏi ý kiến AI** và chọn **AI giả lập**. Script dùng endpoint Wander thật với `NONLA_LLM_MODE=mock` trên cổng loopback riêng. Mỗi ca dùng một hồ sơ trình duyệt mới và một chuyến ngày 18/12/2026, 08:00–23:00 giờ Hà Nội, 1 người, đi bộ, nháp trống và bản chốt trống đã lưu. Script nạp Library thử qua kho duyệt vào SQLite tạm, kiểm tra trạng thái lịch trong kho chuyến trên trình duyệt và chặn trình duyệt tải tài nguyên ngoài app. Sổ model mock dùng SQLite trong bộ nhớ.

Launcher 2.7e mở danh mục mẫu một cách tường minh và đánh dấu SQLite là kho thử. Chế độ mock và chế độ live dùng cùng danh mục thử trên máy chủ pilot. Chạy `npm run dev` với mock hoặc OpenAI vẫn dùng danh mục đã duyệt của máy chủ thường.

Cà phê Đinh và Dạo quanh Hồ Gươm lấy từ dữ liệu demo sẵn có. Căn cứ món và vibe của Cà phê Đinh, hai chi nhánh Bếp thử và Điểm Đón Xa là fixture. Các URL `example.invalid` dùng để kiểm tra địa chỉ liên kết trong giao diện. Giá và tọa độ bổ sung chỉ dùng để thử lịch.

## Ba ca qua Chrome

### 1. Yêu cầu mơ hồ

- **Trạng thái đầu.** Chuyến mới theo thiết lập trên, chưa có lựa chọn trong chat.
- **Prompt.** “Xếp giúp mình một buổi đi chơi.”
- **Thao tác.** Chờ câu hỏi về vibe, bấm **Khác**, nhập “yên tĩnh để đọc sách”.
- **Tiêu chí đạt.** Agent hỏi một tiêu chí, chấp nhận mô tả tự do và tiếp tục cùng mã yêu cầu. Gợi ý có Cà phê Đinh và URL căn cứ của fixture. Nháp giữ nguyên ở cả ba bước.
- **Đã đạt.** Chrome thấy câu hỏi về vibe, lời mời nhập tự do và gợi ý đúng. Bản chốt giữ nguyên. Một lượt model mock.

### 2. Chọn đủ café, hoạt động và bữa tối

- **Trạng thái đầu.** Chuyến mới theo thiết lập trên. Library có hai mục cùng tên Bếp thử tại 12 và 40 Hàng Bạc, với món và nguồn riêng.
- **Prompt.** “Xếp cà phê trứng 14–15h → Dạo quanh Hồ Gươm lúc 15:30 → từ 19h ăn lẩu hoặc nướng, 200–300k/người”.
- **Thao tác.** Chọn Cà phê Đinh · 13 Đinh Tiên Hoàng, Dạo quanh Hồ Gươm, rồi Bếp thử · 12 Hàng Bạc. Tải lại, bấm **Hoàn tác** trong chat rồi tải lại lần nữa.
- **Tiêu chí đạt.** Thấy trước rằng chọn đủ sẽ tự lưu nếu lịch hợp lệ. Thẻ café và bữa tối có địa chỉ, URL nguồn đúng và thẻ bữa tối mở đúng ID Library. Nháp giữ nguyên ở 0/3, 1/3 và 2/3. Chọn cuối tạo một biên nhận và ba lượt ghé. Nháp và Hoàn tác còn dùng được sau tải lại. Bản chốt giữ nguyên sau khi lưu và hoàn tác.
- **Đã đạt.** Lịch lưu `dinh-cafe` 14:00–14:55 → `ho-guom` 15:30–16:25 → `discovery-pilot-lau` 19:00–19:45. Tổng 255.000 ₫/người, đủ giá cả ba lượt. Tải lại vẫn có đủ ba lượt. Hoàn tác và tải lại khôi phục đúng nháp ban đầu. Ba lượt model mock.

### 3. Chặng đi bộ khiến bữa tối 19:00 không khả thi

- **Trạng thái đầu.** Chuyến mới theo thiết lập trên. Trong chat đã chọn hai mục đầu của ca 2, đang chờ chọn bữa tối. Nháp chưa có cuộc hẹn 18:00.
- **Prompt.** “18h tôi phải qua đón bạn, giữ bữa tối 19h”.
- **Thao tác.** Chờ Agent hỏi nơi đón lúc 18:00, rồi nhập “Điểm Đón Xa”. Dừng ở danh sách sửa giờ bữa tối.
- **Tiêu chí đạt.** Agent hỏi đúng nơi đón, giữ hai lựa chọn đã có và để nháp, bản chốt nguyên vẹn. Dùng `calendarCommand` trên bản sao với hai lựa chọn đã giữ và mốc đón 18:00–18:05 để xác minh rằng 19:00 có xung đột đi bộ và mọi giờ được đưa ra đều hợp lệ.
- **Đã đạt.** Agent giữ mốc đón 18:00, báo không kịp 19:00 và đề xuất 19:25. Chặng cần 80 phút, trong khi từ 18:05 đến 19:00 chỉ có 55 phút. Bộ tính lịch xác nhận 19:25 hợp lệ với đủ 80 phút. Hai lựa chọn còn nguyên, nháp và bản chốt giữ nguyên, chưa có biên nhận. Bốn lượt model mock, tính cả phần chuẩn bị hai lựa chọn đầu.

## Lượt gọi và ngân sách

- **Giới hạn hiện có.** Mỗi lượt xử lý đơn giản tối đa 3 lượt công cụ và 2 lượt model. Lượt nhiều bước tối đa 8 và 4. Mỗi request đến backend có tối đa một retry và retry phải giữ chỗ lại. Sau khi khách trả lời, lượt xử lý mới có bộ đếm riêng, chi phí vẫn cộng dồn theo yêu cầu. Chrome gửi 8 request model mock (1 + 3 + 4), sổ ghi 8 lượt với 0 USD. Cùng chuỗi 8 request sẽ có tối đa 16 lượt gọi nếu request nào cũng retry. Với cả 12 thao tác chat và chọn trong kịch bản, 48 lượt là biên trên theo chính sách hiện hành nếu tất cả đều dùng hết mức nhiều bước.
- **Đề xuất pilot live.** Tối đa **12 lượt OpenAI tổng cộng, kể cả retry**, cho đúng ba ca. Mức này dựa trên 8 lượt mock thấy được và chừa 4 lượt cho retry. Đề xuất trần riêng **3,64 USD**. Lệnh gọi chỉ được gửi khi còn cả lượt và tiền giữ chỗ. Nếu chạm một trong hai mức, dừng live và ghi phần đã kiểm tra được.
- **Khoản giữ chỗ hiện tại.** Backend cấu hình `gpt-5.4-mini-2026-03-17`, giới hạn 900 token đầu ra và giữ 0,606075 USD mỗi lượt. Sáu lượt chưa đối soát giữ tổng 3,636450 USD. Lượt thứ bảy cần vượt trần nếu cả sáu khoản vẫn còn. Khi có usage, sổ thay số giữ chỗ bằng phí đã tính, vì vậy pilot cần kiểm tra số lượt riêng ngay trước khi gửi, kể cả retry.
- **Kiểm thử offline.** Dùng đường gọi OpenAI của backend với `fetcher` giả và sổ SQLite tạm đặt `limit: 3_640_000` theo đơn vị phần triệu USD. Sau sáu lần fetch giả, lần retry tiếp theo và request đầu của yêu cầu mới đều trả `budget` trước fetch. Sổ có sáu lượt chưa đối soát với 3,636450 USD, chi phí ghi nhận 0 USD.
- **Máy chủ thử 2.7e.** Launcher dùng chung adapter OpenAI và ứng dụng Wander, với transport trả fixture tại chỗ. Sổ `pilot-ai.sqlite` và kho `pilot-library.sqlite` nằm trong thư mục tạm riêng. Launcher khởi động trên cổng loopback ngẫu nhiên và in URL cùng đường dẫn sổ. `GET /api/wander-ai/usage` trả giới hạn đang áp dụng `limit: 3640000` và `maxAttempts: 12`. Số lần gọi và số tiền được giữ chỗ trong cùng giao dịch SQLite, gồm các yêu cầu đồng thời và retry.
- **Kiểm tra riêng từng trần qua HTTP.** Khi còn ngân sách, lần gửi thứ 13 trả `429 attempt-limit` trước transport, kể cả sau khi khởi động lại bằng cùng sổ. Khi mới dùng 6 lượt mà số tiền đã ghi, đang giữ và chưa rõ phí cộng thành 3,636450 USD, yêu cầu đồng thời trả `429 budget`. Lần retry cũng bị chặn sau khi khoản đang giữ chuyển sang chưa rõ phí. Một yêu cầu kiểm tra riêng trên launcher ghi 750 phần triệu USD mô phỏng vào đúng tệp mà launcher đã in ra.
- **Live.** Chạy qua Chrome với `--live` sau khi được duyệt và có `OPENAI_API_KEY` trong môi trường local. Launcher mặc định vẫn dùng fixture. Trình chạy xác nhận cấu hình trên tiến trình live vừa khởi động, gồm provider, đúng đường dẫn SQLite mới, mức giữ chỗ, trần số lượt và trần tiền, trước khi gửi chat. Cả ba ca dùng chung một sổ pilot. Nếu backend trả lỗi cuối sau retry hoặc báo chạm trần, trình chạy dừng và giữ bằng chứng đã có. Máy chủ thường dùng trần Wander 45 USD.

## Chạy lại

Tất cả lệnh chạy từ thư mục gốc Wander. Cài npm dependencies và Playwright nếu môi trường chưa có. Một lần chạy script thực hiện cả ba ca.

```sh
npm ci
python -m pip install playwright==1.56.0
CHROMIUM_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' python scripts/agent-pilot-27e.py
node --test --test-name-pattern='Agent pilot ledger' test/wander-ai.test.js
node --test test/agent-pilot-27e.test.js
node scripts/agent-pilot-27e-server.mjs
# Trong terminal khác, dùng origin mà launcher in ra
# curl http://127.0.0.1:<cong>/api/wander-ai/usage
# Dừng launcher bằng Ctrl+C trước khi chạy các lệnh bên dưới
npm test
git diff --check
```

Script mock mặc định và các bài kiểm thử tự dọn SQLite tạm. Launcher và trình chạy có giới hạn giữ tệp SQLite tạm để đối chiếu.

Trước khi dùng live có thể diễn tập cùng trình chạy và hai giới hạn bằng `--fixture`. Với pilot đã duyệt, dùng lệnh dưới đây.

```sh
CHROMIUM_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' python scripts/agent-pilot-27e.py --live
```

Trình chạy in thư mục bằng chứng. `report.json` ghi độ trễ, mã chẩn đoán, ID phương án đã kiểm tra, liệu có dùng luật, đối chiếu nháp và bản chốt, cùng các dòng sổ từng ca. `server.log` ghi trạng thái HTTP và độ trễ của từng lượt gửi OpenAI, kể cả retry. Các log bỏ qua khóa, prompt và nội dung phản hồi thô. Lệnh `--live` tạo một pilot mới.

## Điều tra ca bữa tối

Đợt live dừng sau 4 lượt, phí đã ghi 0,002652 USD, khoản giữ chỗ và khoản chưa rõ đều bằng 0. Lượt bữa tối có upstream HTTP `200`, ghi 599 token vào và 124 token ra, phí 0,001008 USD. Backend trả `502 provider`, rồi luật cục bộ đưa ra hai chi nhánh Bếp thử. Bản nháp và bản chốt giữ nguyên ở 2/3.

Backend trả `provider` trước bước thử xếp. Dòng usage đã đối soát cho biết backend đọc được JSON ngoài. Dấu vết còn lại chưa phân biệt phản hồi chưa hoàn tất, thiếu văn bản đầu ra, JSON phương án lỗi hay kết quả không qua kiểm tra. Mock tái hiện `502` khi một phương án gộp cả hai chi nhánh. Schema cũ chấp nhận cấu trúc này dù bộ kiểm tra yêu cầu hai phương án. Đã đồng bộ số phương án trong schema và chỉ dẫn tách các lựa chọn thay thế. Chưa xác nhận được nhánh nào đã xảy ra trong phản hồi thật.

Các lỗi do adapter trả `code: provider` kèm mã lý do cố định. Ví dụ `response-read` là lỗi đọc JSON ngoài, `response-shape`, `output-json` và `options-count` là lỗi cấu trúc hoặc số lượng, `candidate-id` là ID ngoài danh sách và `options-duplicate` là tập ID lặp. Vướng lịch được ghi riêng từ bộ tính lịch, ví dụ `schedule-walk` và `schedule-overlap`. Lỗi cấu trúc đã đọc được usage vẫn quyết toán đúng phí. Không thêm retry cho lỗi nội dung.

## Kết quả live

Hai lượt chạy dùng chung sổ SQLite. Độ trễ trong bảng là thời gian toàn ca trên Chrome, gồm cả thao tác và kiểm tra tải lại khi có.

| Ca | Kết quả | Độ trễ | Lượt OpenAI | Phí USD |
|---|---|---:|---:|---:|
| 1. Yêu cầu mơ hồ | Đạt ở lượt đầu. Agent hỏi vibe, tiếp tục cùng yêu cầu sau khi chọn **Khác** và nhập tự do, rồi gợi ý Cà phê Đinh kèm URL nguồn thử. Nháp và bản chốt giữ nguyên. | 5,388 giây | 1 | 0,000580 |
| 2. Chọn đủ ba mục, lượt đầu | Dừng ở bữa tối với `502 provider` sau HTTP `200` từ OpenAI. Luật cục bộ hiện hai chi nhánh Bếp thử. Nháp và bản chốt giữ nguyên tại 2/3. Chưa kiểm tra lưu và Hoàn tác ở lượt này. | 6,607 giây | 3 | 0,002072 |
| 2. Chọn đủ ba mục, chạy lại sau sửa | Đạt. Model trả hai phương án bữa tối riêng theo ID chi nhánh. Chọn Bếp thử · 12 Hàng Bạc mới ghi ba lượt ghé trong một lần, tổng 255.000 ₫/người. Tải lại thấy đủ lịch. Hoàn tác rồi tải lại khôi phục nháp ban đầu. Bản chốt giữ nguyên. | 8,151 giây | 3 | 0,002040 |
| 3. Chặng đi bộ quá xa | Đạt. Agent hỏi nơi đón lúc 18:00, giữ hai lựa chọn và ghi `schedule-walk`. Bộ tính lịch xác nhận 19:00 thiếu thời gian và 19:25 đủ 80 phút đi bộ. Nháp và bản chốt giữ nguyên. | 8,531 giây | 4 | 0,002709 |

**Tổng cộng 11/12 lượt, 0,007401 USD đã đối soát** trên trần 3,64 USD. Lượt chạy tiếp hoàn thành cả hai ca mà không phát sinh retry hay fallback. Sổ không còn khoản giữ chỗ hoặc phí chưa rõ. Kết quả sau sửa xác nhận ca bữa tối hoạt động với model thật. Quy tắc đã loại phản hồi live ban đầu vẫn chưa xác định được.

Kết quả trên được tổng hợp từ `report.json` và `resume-report.json`. Giữ báo cáo chạy, log thô và sổ SQLite trong thư mục bằng chứng local. Key nằm trong cấu hình local ngoài Git.

## Cách chạy tiếp đã dùng

Ca 2 cần chạy lại từ đầu vì hồ sơ Chrome thử đã đóng và sổ SQLite chỉ lưu lượt và phí. Dự kiến **3 lượt** cho ca 2 và **4 lượt** cho ca 3, chừa **1 lượt retry** trong 8 lượt còn lại. Ca 1 đã đạt. Phần phí còn theo sổ là **3,637348 USD**. Backend giữ nguyên trần tích lũy **3,64 USD / 12 lượt**, kể cả retry, và vẫn giữ chỗ trước từng lần gửi. Dừng nếu hết lượt, số dư thiếu khoản giữ chỗ tiếp theo, hoặc backend trả lỗi cuối.

Khi đã được duyệt chạy tiếp, dùng thư mục của sổ live cũ chứa cả `report.json` và `pilot-ai.sqlite`.

```sh
CHROMIUM_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' \
  python scripts/agent-pilot-27e.py --resume /duong/dan/thu-muc-pilot-live-cu
```

Trình chạy đối chiếu bốn lượt cũ trước khi gửi, khởi động bằng chính sổ đó và chỉ mở ca 2 rồi ca 3. Kết quả ghi `resume-report.json` và `resume-server.log`. Lệnh trên ghi lại cách đã tiếp tục pilot. Đợt live này đã hoàn tất.
