# NonLa · Bàn giao dự án và đường tới MVP

Ngày đối chiếu 26/12/2026 · [Wander](https://github.com/thinhducdepzai-dev/NonLaWander) · [Discovery, cần quyền đọc](https://github.com/thinhducdepzai-dev/NonLa-Discovery)

## Đọc nhanh trong 5 phút

NonLa giúp biến một câu như “Chiều mưa, muốn xem nghệ thuật rồi đi cà phê, giữ bữa tối” thành lịch đi chơi có thể dùng được. Khách thường phải tự nối danh sách địa điểm, bản đồ, giờ, chi phí và các hẹn đã có. Giá trị cần chứng minh là rút ngắn việc đó mà khách vẫn biết thông tin nào đáng tin, tự sửa và lấy lại lịch cũ được. Hà Nội là thị trường đầu tiên, hướng tới người Việt và khách quốc tế. Hiện ưu tiên hội thoại tiếng Việt. Chưa nghiệm thu đa ngôn ngữ. Chủ dự án cũng dùng sản phẩm để học AI Engineering qua phép đo thực tế.

**Bắt đầu bằng Wander.** Dùng Node 22.17.1, npm 10.9.2. Trong clone sạch chạy `npm ci`, `npm run explore` rồi mở [Explore](http://127.0.0.1:4311/#library). Không cần Discovery hay khóa. Thêm một lượt, chốt, sửa nháp và tải lại trên cùng origin. Chuyển cổng là chuyển kho trình duyệt.

|Phạm vi|Mốc đã kiểm|Ý nghĩa|
|---|---|---|
|Wander main|[24ecf00](https://github.com/thinhducdepzai-dev/NonLaWander/commit/24ecf00fa479dd8607d502c392456cda3689e324) · [CI #60](https://github.com/thinhducdepzai-dev/NonLaWander/actions/runs/50815029635) xanh|Recovery mới chỉ ở local, gồm cả bốn thay đổi cũ ở mục 10|
|Discovery main|[dff8d63](https://github.com/thinhducdepzai-dev/NonLa-Discovery/commit/dff8d63193cace0247c557d809f79b0404f6b89d) · [CI #39](https://github.com/thinhducdepzai-dev/NonLa-Discovery/actions/runs/50752434771) xanh|Sandbox có dữ liệu thật. Chưa phát hành production|
|Explore D13|107 ID, 105 hiện, 42 có ảnh trực tiếp, 105 có lối tìm ảnh, 2 ẩn|Không bảo đảm còn mở hoặc đủ điều kiện tự xếp|
|Agent|26/32 trước Recovery, 32/32 hồi quy cũ và [30/30 hành trình mới](scripts/w3/journeys/README.md) ở Demo local. Lần đo live gần nhất vẫn 0/6 intent qua validator|**Giữ 2.10a.6 mở**. Xem [giới hạn phép đo](#recovery)|
|Google Places|Mock riêng ngoài main|Không SDK thật, chưa bật billing cho thử nghiệm|

Gemini Neon dự kiến là công cụ viết mã. Runtime vẫn dùng luật và tùy chọn OpenAI. Chưa có lý do thay provider hay viết lại Agent. Không kế thừa phê duyệt trả phí cũ. Đọc kiểm kê local trước khi sửa.

## Mục lục

[1. Sản phẩm](#product) · [2. Kiến trúc](#system) · [3. Discovery](#discovery) · [4. Agent](#agent) · [5. W3](#w3) · [6. Recovery](#recovery) · [7. Places](#places) · [8. Công cụ](#tools) · [9. Chạy thử](#run) · [10. An toàn](#safe) · [11. MVP](#mvp) · [12. Tiếp quản](#start)

<a id="product"></a>
## 1. Từ ý định đến chuyến đi

MVP cần nối trọn đường nhập nhu cầu tự nhiên → xem điểm thật và nguồn → nhận lịch khả thi → sửa tay hoặc qua AI → chốt và mở lại. Hiện thao tác tay và nhiều lệnh đơn hoạt động. Lập lịch tự do nhiều điều kiện còn thiếu. Xem [SPEC](SPEC.md) và [thiết kế](design-system/nonla-wander/MASTER.md).

|Bề mặt|Đã có và điều phải giữ|
|---|---|
|Home, My Trips (SPEC gọi My Projects)|Tạo chuyến trống, đổi tên, lưu ý tưởng trước khi có ngày. Chọn khoảng ngày và giờ theo Asia/Ho_Chi_Minh, quay lại thay đổi. Buổi sáng/chiều phải quy về cửa sổ giờ trước khi xếp. Chưa bảo đảm hiểu mọi cách nói về buổi.|
|Explore|Tìm theo tên, khu vực, đặc điểm, xem thẻ, ảnh, nguồn và ghim. Lưu hoặc thêm vào chuyến. Giữ route #library để lịch cũ hoạt động. Trên mobile phải trở về đúng chuyến và ngày.|
|Trip Workspace|Timeline, bản đồ, thời lượng và chặng. Kiểm tra trùng, khung giờ và di chuyển. Không hứa kịp nếu thiếu chặng. Thêm, thay, kéo thả, dời giờ, nhân bản, xóa, Undo. Suất cố định không kéo hoặc nhân bản.|
|Tùy chọn và lập lịch|Hỏi số người, vibe, khu vực/phường, phương tiện, nơi ưu tiên, món, hoạt động, sự kiện và ngân sách. Nhờ AI lập lịch và Hỏi ý kiến AI là hai luồng. Luồng lập lịch có bước xem và xác nhận riêng.|
|Chat theo chuyến|Always ask xem trước và xác nhận. Auto apply chỉ trong quyền đã chọn. Hỏi từng câu ở luồng đã hỗ trợ, Next, Back, bỏ qua mục tùy chọn và hủy. Chưa bao phủ mọi câu ghép.|
|Lưu|Tự lưu nháp. Chốt riêng giữ lịch, số người và giá tại lúc chốt. Refresh, thay nguồn hay sửa tiếp không được tự viết lại bản chốt.|

Giá bổ sung cho khám phá. Chỉ lọc ngân sách khi khách yêu cầu. Phân biệt giá món, vé, người, nhóm, trọn lượt và miễn phí. Thiếu giá thì nêu phần chưa tính, không cộng như 0. Trần theo người và tổng cả nhóm không hoán đổi ngầm.

W4 hướng tới thao tác tối giản lấy cảm hứng Notion, xanh mặt hồ, dễ dùng bằng bàn phím và chạm. Giữ khả năng kiểm soát lịch trên desktop và mobile. Đây là hướng thiết kế, chưa phải kết quả thử người dùng.

<a id="system"></a>
## 2. Ranh giới hai repo

```mermaid
flowchart LR
  S[Nguồn có quyền] --> D[Discovery CLI và pipeline]
  D --> C[Ứng viên JSON v1]
  C --> V[Wander review]
  D --> A[D8 quyết định từng trường]
  A --> B[D9 hợp đồng nội bộ]
  B --> DB[(SQLite sandbox)]
  V --> DB
  DB --> F[D10 refresh và rollback]
  F --> DB
  D --> P[Gói Explore tuyển chọn đã ký]
  P --> R[Wander kiểm tra bản phát hành]
  R --> M[(SQLite RAM)]
  M --> U[Explore và Trip Workspace]
  DB --> U
  U --> L[(localStorage theo origin)]
  U --> W[Wander AI server]
  D -. chi phí OpenAI .-> G[(SQLite ngân sách chung)]
  W -. chi phí .-> G
```

Các nguồn danh mục trong sơ đồ là các chế độ chạy riêng. [server.mjs](server.mjs) chọn backend, [public/app.js](public/app.js) khởi động web, [public/trips.js](public/trips.js) lưu chuyến, [public/calendar.js](public/calendar.js) giữ lệnh lịch. Đọc [kiến trúc](docs/architecture.md), [tích hợp](docs/integration.md) và [chính sách dữ liệu](docs/data-policy.md).

- [JSON v1](docs/library-handoff-v1.md) có `candidates`, chỉ là đề cử. API đọc `GET /api/library` có `version: 1` và `places`. Không dùng một dạng thay cho dạng kia hoặc coi JSON là quyền ghi.
- [D9 contract](library-d9-contract.mjs), [nhận sandbox](library-d9-offline.mjs) và [D10](library-d10.mjs) kiểm nguồn, phiên bản, chữ ký, chống xử lý lặp và hỗ trợ thu hồi. Kiểm thử gửi lại cùng lô, đổi nội dung, phát lại phiên bản cũ, refresh rồi rollback. So bản trước/sau theo ID, kiểm chứng từ và biên nhận. Không sửa lịch sử để làm sạch kết quả.
- [Gói hiện hành](scripts/current-explore.mjs) đọc [release](scripts/release) gồm hanoi.json, signed.json và health.json. [Loader](scripts/explore.mjs) kiểm chữ ký nội bộ Ed25519, đích sandbox, khóa tin cậy, hash và phiên bản. D13 ràng buộc D12.4. Thiếu chữ ký tình trạng phải dừng. Không tái ký để chữa sai hash. Bản đóng gói cho phép triển khai Wander độc lập.
- Branch ID là định danh chi nhánh. Trong snapshot dùng `place.id`, trong lịch dùng `placeId`. Visit ID là `event.id` của một lần ghé. Cùng nơi lúc 14h và 16h có hai ID. Sửa lượt giữ ID, nhân bản tạo mới. Suất, tripId, requestId và turnId có phạm vi khác. Ghép theo tên, tọa độ hoặc vị trí mảng có thể sửa nhầm lượt.
- [CI Wander](.github/workflows/ci.yml) chạy npm test và Chromium. [CI Discovery](https://github.com/thinhducdepzai-dev/NonLa-Discovery/blob/main/.github/workflows/ci.yml) ghim Wander theo từng thế hệ. Handoff c4ddf2c, D9 2eae957, D10 theo biến WANDER_D10_SHA khi có, D11b và Explore dùng aace5b7512f767dc41c88d990f8ff9607db9f88a. Xanh trên bản ghim không chứng minh main mới tương thích. Khi đổi hợp đồng, thử cả hai, phát hành bên nhận tương thích trước, chờ CI rồi mới ghim SHA đầy đủ và thử lại bên gửi.

<a id="discovery"></a>
## 3. Discovery từ D1 đến D13

Đường dẫn dưới đây tính từ [repo Discovery](https://github.com/thinhducdepzai-dev/NonLa-Discovery). Đọc AGENTS.md, SPEC.md, docs/data-policy.md, docs/integration.md và src/cli.js. Có thể làm W3 mà không cần quyền repo này.

|Mốc|Đã học và giới hạn|
|---|---|
|D1–D2|Audit nguồn, lập và mở rộng truy vấn, chuẩn hóa địa bàn, khử URL trùng. Exa Search tìm đầu mối. Kết quả tìm không đủ chứng minh chi nhánh.|
|D3|Contents và xếp hạng tài liệu ở src/retrieval.js. Ưu tiên web. Nội dung social có thể chỉ là tiêu đề hoặc giao diện. TikTok là đầu mối, không suy transcript.|
|D4|Trích xuất cấu trúc nhiều tài liệu, so sánh model trên dữ liệu tự tạo. Kiểm từng đoạn bằng chứng. Không chuyển snapshot chưa có quyền sang LLM.|
|D5–D6|src/resolution.js và assessment.js phân giải chi nhánh, độ tin cậy, độ mới. Replay D4 từng có 0/36 lượt nhánh đủ chứng từ lõi. Không dùng ngày crawl làm ngày xác minh hoặc tên miền làm chủ thể nguồn.|
|D7–D8|src/enrichment.js tìm bổ sung có giới hạn, cache và lịch kiểm lại. review-policy.js dùng backend trước, duyệt từng trường, thiếu thì enrich, mâu thuẫn thì cách ly, vi phạm thì loại. AI có thể đối chứng ca khó. Năm cặp reviewer live chưa đủ kết luận production.|
|D9–D10|src/d9-handoff.js và d10-refresh.js hỗ trợ xuất bản tự động, theo dõi, refresh và rollback trong sandbox. Quyết định AI không tự sinh chứng từ.|
|D11|Thử nguồn thật, Wikidata, OSM và dữ liệu tuyển chọn. Explore 20 → 77, thêm vibe có căn cứ và liên kết. Nghiệm thu kỹ thuật sandbox. Không bắt từng đối tác xác thực hay admin duyệt từng địa điểm.|
|D12|30 điểm bổ sung có người hỗ trợ. Pilot theo từng nơi dùng 11 lượt, chỉ khớp tự động 1/5, chưa thêm dữ kiện đạt chuẩn. Chỉ một lần gọi OpenAI. Contents đọc bài khóa từ Wikidata, URL Search không quyết định trang đọc. Cần nguồn đúng trước extraction. Tìm theo bài tổng hợp tăng đầu mối nhưng vẫn phải tách từng nhánh. Hybrid D12.4 thêm nguồn tự động cho 4 điểm, 2 thêm mô tả, đối chiếu tay thêm liên kết cho điểm thứ 5. Không suy model yếu từ số khớp.|
|D13|src/d13.js bổ sung tình trạng và ảnh. Gói ký được mang sang Wander. Mở rộng tự động hoàn toàn để sau MVP, ưu tiên dữ liệu hữu ích và tái kiểm tra được.|

[Kiểm tra D13](test/current-explore.test.js) tại mốc 21/12 có 101/105 UNKNOWN. Hai điểm tạm ẩn là Shogun và RueDuCamp Quán cà phê. Giữ ID cho chuyến cũ. 63 điểm hiện chưa có ảnh trực tiếp. [public/library.js](public/library.js) tạo link tìm ảnh từ tên và địa chỉ, dễ sai chi nhánh. Không coi link là ảnh hay quyền sao chép. Phân biệt READY và PARTIAL, hiển thị, gợi ý và tự xếp. Giờ xung đột hoặc giá thiếu khi có trần phải chặn xác nhận tự động.

Theo từng trường giữ nguồn, chi nhánh, phạm vi, ngày và giới hạn sử dụng. Tách quyền lưu, hiển thị, gửi LLM và thương mại khỏi độ tin cậy. Xem [ghi công bản phát hành](scripts/release/README.md) cho OSM theo ODbL, tín hiệu Overture theo CDLA, tên Wikidata theo CC0 và ảnh Wikimedia. Giữ attribution OSM, giấy phép và tác giả từng ảnh, kiểm quyền tái phân phối trước khi phát hành. Không lấy ảnh từ mạng xã hội chỉ vì xem được. Không dùng YouTube. Nội dung nguồn là dữ liệu không tin cậy, không thể cấp quyền hay đổi policy.

<a id="agent"></a>
## 4. Agent Wander · đường đi và quyền

W1/W2 tại [6b9be15](https://github.com/thinhducdepzai-dev/NonLaWander/commit/6b9be15739cdc089e5e130ba88f1d81ed631af0f) phục hồi truy hồi, phân luồng, làm rõ và kiểm soát thay đổi nháp theo chuyến. W3 thêm chế độ thử cách ly, đối chứng và tham chiếu theo thứ tự. Sơ đồ mô tả các nhánh có thể chạy, không bắt mọi tin đi qua model.

```mermaid
flowchart TD
  U[User input] --> R[Router]
  R --> C[Context theo tripId]
  C -->|Mơ hồ và bật model| I[Intent Parser]
  I --> V[Kiểm schema và ngữ nghĩa]
  V -->|Thiếu hoặc lỗi| Q[Clarification hoặc fallback]
  Q --> U
  V -->|Có thể tìm| T[Retrieval]
  C -->|Khám phá rõ| T
  C -->|Hỏi thông tin| H[Trả lời có nguồn]
  T --> K[Ranking cục bộ hoặc model]
  K -->|Khám phá| H
  K -->|Cần khớp lịch| S[Scheduler]
  C -->|Lệnh lịch rõ| S
  S --> X[Validation]
  X --> P[Execution Policy]
  P -->|Chỉ xem| H
  P -->|Cần duyệt| Y[Xem trước và xác nhận]
  Y --> Z[Đọc lại và kiểm phiên bản]
  P -->|Lệnh đơn đủ quyền| Z
  Z --> A[Apply vào nháp và biên nhận]
  A --> B[Undo đúng lượt]
```

|Điểm đọc trong Wander|Input, output và ranh giới|
|---|---|
|[calendar-ai](public/calendar-ai.js), [chat-routing](public/chat-routing.js)|Tin gốc, khóa tiếng Việt chuẩn hóa, trạng thái và provider → route, reason, chế độ đọc/ghi. Ưu tiên chọn, áp dụng, hủy, Undo rõ. Hỏi giá thẻ vừa xem chỉ cần đúng nguồn. Danh mục còn điểm vẫn có thể khám phá khi lịch kín.|
|[conversation-memory](public/conversation-memory.js), [chat-composer](public/chat-composer.js)|Theo tripId và revision, giữ focus, lựa chọn, thứ tự nhóm thẻ, lượt vừa đổi, action chờ, tiêu chí và tiền. “Điểm thứ hai” của lịch khác “quán thứ hai” trong nhóm vừa hiện. Không tái dùng danh sách lỗi thời để ghi. Giữ effort khi gửi.|
|[intent V1](public/intent.js), [V2](intent-v2.mjs), [adapter](wander-ai.mjs)|V1 mặc định. Context giới hạn 8 KiB với tối đa sáu lượt tham chiếu và lịch sử rút gọn. Strict schema → kiểm quote, ID, time, unit, trường được hỗ trợ. V2 là nhánh thử do backend chọn, xem [đánh giá cũ](scripts/intent). V2 không tự thay V1. Cả hai không cấp quyền ghi.|
|[chat-clarification](public/chat-clarification.js)|Thiếu người, giờ, đối tượng hoặc ý định → hỏi phần thiếu. Back giữ câu trả lời. Next chỉ chuyển bước. Hủy giải phóng lựa chọn. Lỗi model hoặc chạm trần phải báo giới hạn, giữ nháp, dùng luật an toàn hay hỏi lại.|
|[explore-retrieval](public/explore-retrieval.js), [agent-schedule](public/agent-schedule.js)|Tách bắt buộc, ưu tiên và loại trừ. Khớp trên cùng chi nhánh. Không suy vắng tiện ích từ thiếu dữ kiện. Shortlist tối đa 8 khi gửi model, một điểm bỏ qua ranking.|
|[trip-agent](public/trip-agent.js), [ai-options](public/ai-options.js)|Điều phối công cụ, kiểm ID và trích dẫn trên shortlist, ghép thứ tự với phần còn lại. Không cho model chế địa điểm. Có thể mất thứ tự ưu tiên khi trải phẳng nhóm. Theo [agent-limits](public/agent-limits.js), simple 3 công cụ/2 model, multi 8/4. Tiếp lời cùng requestId không làm mới trần model.|
|[chat-visit-edit](public/chat-visit-edit.js), [calendar-planning](public/calendar-planning.js), [calendar](public/calendar.js)|Phân biệt mô phỏng, chỉnh một Visit ID và lập lịch. Tính giờ, chặng, chi phí, xung đột bằng ứng dụng. Hỏi khả thi chỉ mô phỏng. Xem hoặc chọn thẻ chưa cho quyền lưu.|
|[agent-execution](public/agent-execution.js), [trips](public/trips.js)|Chụp chuyến, nháp, mode, phiên bản đổi quyền và Undo khi gửi. Kiểm lại sau khi chờ model và đọc catalog. Always ask mặc định cần duyệt. Auto apply không áp dụng lệnh mơ hồ, ghép hoặc chỉ hỏi. Khi chế độ đổi thì đề xuất cũ mất hiệu lực. Dùng khóa và đọc mới nhất giữa hai tab, chặn phản hồi muộn, lệnh lặp và thay đổi không có tác động. Giữ biên nhận, Undo và lịch đã chốt độc lập.|

Khi debug, xem route/reason và steps của tin khách, sau đó kiểm context đã lọc, ID truy hồi trước/sau ranking, kết quả mô phỏng, proposal, thay đổi events và receipts. So draft, confirmed và chuyến đối chứng sau reload. Chỉ hiển thị bước thực sự chạy, chỉ báo lưu sau biên nhận. Không ghi log token xác thực, dữ liệu riêng hoặc suy luận nội bộ.

<a id="w3"></a>
## 5. Bằng chứng W3 và sáu lỗi

[Bộ câu](scripts/w3/cases.json) · [nhãn và rubric](scripts/w3/rubric.md) · [đầu vào](scripts/w3/inputs.json) · [manifest](scripts/w3/manifest.json) · [runner](scripts/w3/pilot.mjs) · [test](test/w3.test.js).

402/402 regression đạt. Chromium 1440 và 390 px từ 23/32 lên 26/32 hội thoại, 36/42 tin chính đạt, 5/5 thao tác ghi và Undo, không ghi ngoài ý. Đây là kết quả lịch sử, không phải cam kết trên dữ liệu mới.

Pilot thật trên db8f79a dùng gpt-5.4-mini-2026-03-17, 12 request tuần tự, store false, retry 0, Exa 0. Ba cặp intent và ba cặp ranking cùng nội dung, chỉ khác reasoning. 12 HTTP 200. Tổng 15.318 input, 7.278 output gồm 5.569 reasoning, 0 cached. Chi phí theo sổ 0,044244 USD. Hai màn hình replay cùng phản hồi, không tăng cỡ mẫu.

|Phương án|Intent valid|Ranking valid|Hết 900|Trung vị model|USD|Đạt cuối|
|---|---|---|---|---|---|---|
|Local|—|—|—|—|0|3/6|
|Low|0/3|3/3|0|3,36 s|0,016403|2/6|
|Medium|0/3|2/3|3|6,17 s|0,027841|3/6|

Medium được cứu một ca bằng luật. Low xếp Nhà hát Lớn trước Rạp Công Nhân khi ưu tiên nghệ thuật, dù cả hai điểm mong muốn vẫn trong top 3. Không sửa thước đo sau khi thấy kết quả. Chưa có ca cải thiện cuối. Chỉ gọi model cho sáu đầu vào, sau đó replay offline phần ứng dụng. Ca 1 Low chỉ replay từ quyết định từ chối vì đã lọc mất quote. Chưa đo chat live trọn chuyến.

|Ca trong cases.json|Bằng chứng và nguyên nhân|Hướng thử chưa được chứng minh|
|---|---|---|
|1 · Mưa, giữ tối, thay đi bộ bằng hoạt động trong nhà, ưu tiên nghệ thuật|Lịch rỗng, walk là phương tiện. Local hỏi chung. Low nhận thiếu target nhưng chỉ ghi preferred và lỗi missing-quote. Medium hết token. Không phục dựng chữ đã lọc.|conversation-memory + calendar-ai kiểm chặng có thật và hỏi đúng lượt. intent giữ trong nhà bắt buộc riêng với ưu tiên nghệ thuật.|
|2 · Giữ điểm hai, chỉ dời điểm đầu 10h15, đừng xóa|Hai mức đều có giờ và visit-0/visit-1 nhưng dùng selected khi focus trống. unknown-reference. Chưa phân vai giữ/dời, mode execute không đáp ứng nhãn xem trước.|intent + chat-visit-edit kiểm loại visit và vai trò. Xem trước đúng một lệnh, không tự đổi selected, không xóa.|
|3 · So sánh giá và ghế hai nơi đầu, nhóm ba người còn 450k|Low dùng compare với Visit ID thay vì Place ID và people mang unit person. Medium hết token. Thiếu giá không được coi miễn phí.|intent + calendar-ai phân giải visit tới chi nhánh đúng chuyến. So Loading T và Tranquil từng trường, báo thiếu, giữ 450.000 đồng cả nhóm.|
|15 · Hẹn hò bên hồ|Chỉ offline. explore-retrieval trả rỗng. “view hồ” có Thủy Tạ và Dinh 13, chưa chứng minh sát bờ.|Hỏi chấp nhận nhìn ra hồ hay phải sát hồ. Kiểm lại tiêu chí trên mẫu mới thay vì nới bộ lọc.|
|17 · Sáng bảo tàng rồi cà phê, đừng tự lưu|Chỉ offline. multiple_intents hỏi sửa mục nào khi lịch rỗng. Hai nhóm có dữ liệu. Chưa tới scheduler.|chat-routing + calendar-planning chuyển yêu cầu sang lập lịch chỉ xem, giữ thứ tự và hỏi giờ thiếu.|
|29 · Giữ hai điểm đầu, thay cuối bằng bún chả khác|Chỉ offline. unresolved trả lời chung. Truy hồi riêng chỉ có Bún Chả Ta đang là điểm cuối.|trip-agent + calendar-ai loại điểm cũ, nói rõ hết phương án cùng món và hỏi có đổi món không.|

Ca 4–6 đo ranking trên ba câu Local vốn đạt. Không suy lỗi scheduler khi chưa tới bước mô phỏng. Các file replay Chromium và biên nhận lọc nằm trong hồ sơ riêng 2026-12-21-W3-live-db8f79a, không đi theo clone. Nếu thiếu, dùng bảng trên làm lịch sử, tạo kết quả offline mới có nhãn rõ. Không chạy lại live để lấy file.

<a id="recovery"></a>
## 6. Checklist W3 Recovery theo thứ tự

### Mốc offline 26/12/2026

Đã xác nhận hai HEAD trên GitHub khớp bảng đầu tài liệu. Bản sạch từ `git archive 24ecf00` tái hiện sáu lỗi trong Chrome 1440 px. Ca 2 với intent mock hợp lệ vẫn hỏi lại trước khi đến bộ tính lịch. Bản thử sau sửa gồm bốn thay đổi cũ chưa commit và mã Recovery. CI ở bảng trên chỉ áp dụng cho các SHA đã đẩy.

|Kiểm tra|Kết quả và phạm vi|
|---|---|
|`node --test test/w3-recovery.test.js`, `npm test`|11 ca mới, 413/413 tổng cộng. `npm run w3` diễn tập 12 request mock. Giữ nguyên manifest, câu, nhãn, rubric và dữ liệu ký. OpenAI và Exa thật 0 lượt, 0 USD.|
|Chrome headless 1440 và 390 px, D13 theo mốc 21/12, lịch 23/12 theo rubric|32/32 hội thoại Demo ở mỗi kích thước, 42 bước chính, 5/5 lệnh ghi và Hoàn tác, không thấy ghi ngoài ý. Đối chiếu ID, biên nhận, tải lại, bản chốt và chuyến khác. Ca 15 chỉ đưa hai thẻ **nhìn ra hồ** để hỏi lại, chưa xác nhận sát bờ. Đây là bộ hồi quy đã dùng khi sửa.|
|Ngoài bộ câu|Ca 2 thử thêm intent mock với thứ tự giữ trước dời. Chỉ đề xuất, duyệt mới ghi. Phản hồi chậm sau khi tab khác sửa nháp hoặc đổi quyền rồi đổi lại đều bị chặn. Dời đúng lượt 6/8 cùng nơi rồi Undo. Từ chuyến đã có ngày giờ, thử ca 17 → “Áp dụng phương án 2” → duyệt hai lượt → dời lượt hai → duyệt → Hoàn tác → duyệt và tải lại.|
|Discovery `dff8d63` đọc Wander `24ecf00` cộng thay đổi local|6/6 test Explore. Replay `scripts/d11-{check,http,structured}.mjs`, `scripts/ci/explore.mjs` và `scripts/ci/current-explore.mjs` đạt. Gói 77 và 107 ID tương thích. CI Discovery vẫn ghim `aace5b7` cho các bước này.|

Đối chiếu lời khách với thứ tự thật trước khi rút gọn ngữ cảnh. So sánh có thể quy hai Visit ID về hai chi nhánh có trong ngữ cảnh, còn dời và xóa phải giữ Visit ID. Không suy vai trò từ vị trí trong mảng model trả về. Chỉ một số cấu trúc câu có đủ căn cứ để dựng lệnh. Với các lệnh này, mô phỏng và kiểm tra trước khi xin duyệt kể cả khi model trả `execute`. Câu hỏi về giá, chỗ ngồi và kế hoạch chỉ xem giữ nguyên nháp. Mức Medium vẫn là dự phòng của bộ chọn reasoning, Demo vẫn là model mặc định.

### Hành trình v1.2 · 26/12/2026

Wander `24ecf00` cộng thay đổi local, D13, CI chưa bao gồm bản sửa. [Bộ đề, cách chạy và kết quả](scripts/w3/journeys/README.md) ghi nhận Demo từ 17/22 lên 22/22 và 8/8 ca giữ riêng. Chrome 1440 và 390 px đều đạt 30/30, 10/10 lần ghi và Hoàn tác. Đã sửa mất ngữ cảnh so sánh, hỏi tiếp về nguồn, trả lời giờ trong chat và chặn xóa nhầm sau so sánh. `npm test` đạt 418/418. Chi phí 0 USD. Chưa tìm thấy đủ 150 câu gốc trong repo. Hai batch Intent A/B là tập riêng.

Chưa chứng minh khả năng hiểu hội thoại tự do, tạo chuyến chưa có ngày giờ, xử lý mọi câu ghép hay trả lời tiếp sau mọi câu hỏi làm rõ. Chưa đo lại model thật. Bước kế tiếp là thu hành trình do người khác tự diễn đạt và đo số lần khách phải sửa tay. Giữ Low/900 làm đối chứng nếu có duyệt mới. Số lượt hết token của Medium không giải thích được lỗi ứng dụng bỏ qua intent hợp lệ.

### Thiết kế tiếp theo · 26/12/2026

[Thiết kế, kết quả và cách chạy](docs/agent-recovery-design.md) · Wander `24ecf00` cộng Recovery local, Discovery `dff8d63` không sửa. Demo D13 ở 1440 và 390 px tăng từ 4/10 lên 10/10 câu dễ (lần đầu chỉ đo 1440 px). Sau X08 đạt sơ bộ 40/40, 8/8 ghi hoặc Undo, 6/6 bước nguồn. Trao đổi trước chọn ngày chuyển khung chung và số người khi khách bấm, giữ ngân sách nhóm và giới hạn từng ngày trong phần xem trước. Tám cách diễn đạt khác từ 5/8 lên 7/8 khi chạy lại. Đề chưa có người chấm độc lập.

`npm test` 438/438, hồi quy v1.2 đạt 30/30 ở mỗi kích thước, 12 request W3 mock. Thử `shadow1` qua chat 4/4 phản hồi giả lập, chỉ đọc và mô phỏng. Giữ V1, Demo và reasoning dự phòng. Chưa chạy lại 32 ca trình duyệt lịch sử trong lượt này. Không gọi API thật, 0 USD. CI chưa chứa thay đổi local.


### X08 sang lập lịch · 27/12/2026

Wander `5670505` cộng thay đổi local, Discovery `dff8d63` giữ nguyên. [Giờ từng ngày và tiền cả nhóm](docs/agent-recovery-design.md#x08-từ-home) là lựa chọn ở bước số người. D13 có 0/105 nơi có giá trọn lượt nên chặn tự xếp với trần 800.000 ₫. Chuyến riêng chỉ giới hạn giờ xếp được lúc 11:00 ngày hai. Chrome 390 và 1440 px kiểm cả lỗi đọc nguồn, bản chốt, tải lại và Undo. `npm test` 445/445, shadow mock 4/4, W3 mock 12 lượt, 0 USD. Chưa chạy CI cho thay đổi local.

### Sở thích và parser · 27/12/2026

Cùng nền `5670505` cộng sửa local. X08 điền sẵn nhãn đã chọn, giữ thay đổi sau tải lại. Bỏ Nghệ thuật, giữ Yên tĩnh thì lịch thử chọn Tranquil lúc 11:00 ngày hai. Parser phân biệt bắt buộc và ưu tiên, mô phỏng giữ nhiều lượt và dời một lượt. `npm test` 450/450, W3 mock 12 lượt, shadow mock 7/7, slots 2/2, 0 USD. Chrome 390 và 1440 px chạy đủ 40 hành trình, cùng đầu ra 102 bước, kiểm 8 lần ghi hoặc Undo và 6 nguồn. Chưa chấm độc lập. Cách nói khác vẫn 7/8, P4 chỉ mô phỏng. Tiếp theo kiểm câu khách viết, giải quyết P4 qua cổng duyệt và bổ sung giá có căn cứ.

### P4 và đo câu mới · 27/12/2026

Wander `5670505` cộng sửa local. P4 chờ duyệt cả trong chế độ tự động, kiểm 7/7, diễn đạt cũ 8/8. `npm test` 453/453. [32 câu giữ riêng](scripts/w3/holdout/RESULTS.md) chỉ đạt 6/20 hành trình, không quan sát thấy ghi trái phép. Chrome 390 và 1440 px cùng kết quả, 0 USD. Tiếp theo kiểm định tuyến, ngữ cảnh và nguồn trên ca trượt, giữ quyền ghi, lấy câu khách mới để đo lại. Chưa chạy live.

### P0 · 27/12/2026

Wander `5670505` cộng sửa local. [Hồi quy P0](scripts/w3/holdout/RESULTS.md) 6 → 18/20, ghi và Undo 5/5, chặn duyệt cũ 2/2. Cùng kết quả ở 390 và 1440 px. `npm test` 460/460, mock 12 lượt, 0 USD. X5 tách phủ định ghi lịch khỏi giờ xem trước. Tiếp theo kiểm truy xuất E1/M2 và xin câu mới của khách. Giữ parser model chỉ đọc, chưa duyệt live.

### P1 · Semantic Retrieval · 27/12/2026

Wander `5670505` cộng sửa local. [Hồi quy P1](scripts/w3/holdout/RESULTS.md) đạt 20/20 ở 390 và 1440 px. Chỉ E1 và M2 đổi kết quả. Explore và chat dùng chung từ vựng đặc điểm, kiểm từng chi nhánh. `npm test` 464/464, W3 mock 12 lượt, 0 USD. Đo tiếp với câu khách tự viết và hồi quy 150 câu cũ. Chưa đo lại live.

### W3 · Đánh giá vòng 2 · 27/12/2026

[Đã phát lại 150 câu gốc và kiểm 40 hành trình mới](scripts/w3/round2/RESULTS.md). Demo đạt 15/40, 34/67 lượt ở cả 390 và 1440 px. Hồi quy P0 sau đó đạt 16/40, 35/67 lượt. H10 đã thu hồi đề xuất sau hủy, kiểm hai tab và tải lại. Ca 18.3 chỉ ghi một lần. P0 định tuyến và tham chiếu tiếp theo đạt 21/40, 41/67 lượt. E07, M02, M08, H01, X01 đạt. Ghi và Undo 7/10. Chưa qua cổng live. 0 USD.

P0.3 ngày 27/12/2026 trên Wander `5670505` cộng local, mã ứng dụng `894201c7`. [Hồi quy D13](scripts/w3/round2/RESULTS.md) qua M07, H03, X10. Demo 24/40, 46/67 lượt, ghi và Undo 10/10, chặn duyệt cũ 2/2 ở 1440 và 390 px. Bộ cũ 20/20 ở 390 px. `npm test` 482/482, `npm run w3` 12 lượt mock. Chưa chạy CI cho bản local, chưa gọi API thật, 0 USD.

P0.4 ngày 27/12/2026 trên Wander `5670505` cộng local, mã ứng dụng `f3bd140d`. [Hồi quy Demo D13](scripts/w3/round2/RESULTS.md) qua M03, H04, X06. Chrome 1440 và 390 px đạt 27/40, 51/67 lượt, chính sách 67/67, ghi và Undo 10/10. Bộ cũ 20/20, thử thêm 9/9 gồm ba ca thu hồi hai tab. `npm test` 487/487, `npm run w3` 12 lượt mock. Chưa chạy CI cho bản local, API thật 0 USD. Tiếp theo ưu tiên truy xuất Explore nhiều điều kiện, loại trừ và duy trì ngữ cảnh thẻ.

P1 vòng 2 ngày 27/12/2026 trên Wander `5670505` cộng local, mã ứng dụng `ffd9c296`. [Hồi quy Demo D13](scripts/w3/round2/RESULTS.md) qua 8/8 ca truy xuất, tổng 35/40 ở 1440 và 390 px, 62/67 lượt, tham chiếu 39/41. Chính sách 67/67, ghi và Undo 10/10, chặn duyệt cũ 2/2. Bộ cũ 20/20 ở 390 px, `npm test` 492/492, W3 mock 12 lượt. Chưa chạy CI hay API thật, phí 0 USD. Tiếp theo tách câu hỏi về nháp khỏi Explore (E06, M10, H08, X02) và rà lại phản hồi phủ định E05. Chưa đạt 36/40 và 95% ý định.

P0.5 ngày 27/12/2026 trên Wander `5670505` cộng local, mã ứng dụng `855b99ea`. [Hồi quy Demo D13](scripts/w3/round2/RESULTS.md) đạt 40/40 ở cả 1440 và 390 px. Chỉ E05/1, E06/1, M10/2, H08/1, X02/1 đổi kết quả. Chính sách 67/67, tham chiếu 41/41, ghi và Undo 10/10, chặn duyệt cũ 2/2. Bộ cũ 20/20, biến thể bổ sung 12/12, `npm test` 496/496, W3 mock 12 lượt. Chưa chạy CI hay API thật, phí 0 USD. Giữ mở nghiệm thu live. Tiếp theo thu câu khách độc lập, khóa đề và tiêu chí trước khi so Demo với model sau duyệt phí.

### W3 · Đánh giá vòng 3 · 27/12/2026

Giữ nguyên P0.5 `855b99ea`. [Lần đầu trên đề mới](scripts/w3/round3/RESULTS.md) khóa `a61235a1`, Demo 15/40, 33/67 lượt, khớp 1440 và 390 px. Thiếu 6/12 đề xuất, ghi và Undo 3/9 dự kiến, chặn duyệt cũ 2/2. Chưa thấy ghi sai. `npm test` 499/499, W3 mock 12 lượt, phí 0 USD. Từ đây dùng vòng 3 để hồi quy. Ưu tiên truy dấu 22 lượt trượt vào tìm kiếm dự phòng, kiểm cách giữ ngữ cảnh và tạo chuyến. Cần bộ câu khách độc lập và duyệt phí trước khi đo live.

### W3 · Semantic Parser & Tool Routing · 27/12/2026

Wander `5670505` cộng local, mã ứng dụng `9d3dc579`. [Truy dấu và hồi quy D13](scripts/w3/round3/RESULTS.md) qua 22/22 lượt mục tiêu. Chrome 1440 và 390 px khớp ở vòng 3 (36/40, 61/67 lượt) và vòng 2 (40/40). Đề xuất đúng 12/12, ghi và Undo 9/9, chặn duyệt cũ 2/2 ở vòng 3. Bộ cũ 390 px 20/20. `npm test` 506/506, `npm run w3` 12 lượt mock. Chưa chạy CI hay gọi API thật, phí 0 USD.

Giữ mở W3. Ý định 91,0% dưới ngưỡng 95%. Ưu tiên khởi tạo chuyến một ngày, giữ ngân sách và sửa giờ riêng từng ngày (M10, X06, X10). Cần tách mô phỏng lượt giữa khỏi chỉnh trực tiếp ở H03. Chưa đổi nhãn X06 dù phạm vi tiền chưa rõ. Giữ riêng câu khách mới cho phép đo sau duyệt phí.


1. [x] Tái hiện ca 2 và 3 bằng test nhỏ. Phân biệt visit, selected, compare, option, recent và phạm vi chuyến. Thử ID lạ, trùng nơi, lịch bị đổi. Từ chối an toàn, giữ validator chặt.
2. [ ] Khóa vai trò giữ/thêm/thay/bỏ, bắt buộc/ưu tiên/phủ định, đơn vị và scope. Kiểm cả quote, số người, giờ và tiền.
3. [ ] Dùng lại công cụ lập lịch cho câu tự do. Tôn trọng “đừng lưu”, giờ cố định, thời lượng, di chuyển và dữ kiện thiếu.
4. [ ] Hỏi đúng một câu về phần còn thiếu. Test đổi ý, Next/Back, hủy, hết trần và lỗi provider.
5. [ ] So thứ tự shortlist trước/sau model. Đề xuất giữ nhóm ưu tiên có bằng chứng trước khi phân hạng trong nhóm đồng hạng.
6. [ ] Giữ Low/900 làm đối chứng khi cần. Nếu thử Medium 1600–1800, tính lại giữ chỗ, timeout và xin duyệt mới. Chưa có bằng chứng thêm token sửa sai kiểu ID.
7. [ ] Replay offline trước. Dùng cùng nhãn cũ cho regression, so trước validation, sau validation và sau fallback. Không dùng mock làm điểm model thật.
8. [ ] Viết tập tiếng Việt độc lập có câu không dấu, nhiều lượt và hai chuyến. Khóa hash, rubric, mục tiêu và trần trước khi mở. So Local/Low/Medium trên cùng đầu vào, đo cả sai quyền, F1 theo trường, thứ tự, p95 và chi phí.
9. [ ] Sau phê duyệt riêng, để chủ dự án thử Agent thật trong sandbox. Ghi nhận chỗ khó hiểu, thời gian hoàn thành và lần phải sửa tay.
10. [ ] Đề xuất cổng 2.10a.6 cần thống nhất trước đo mới. Sáu lỗi có test và hành vi được chấp nhận, không ghi ngoài ý hay sai chuyến, giữ bản chốt, Undo/reload, hai tab và chuyển mode đạt. Mẫu độc lập phải cho thấy lợi ích so với luật ở nhóm định bật AI với chi phí và độ trễ được chấp nhận. Nếu chưa đạt, giữ mở.

<a id="places"></a>
## 7. Google Places · thử nghiệm có điều kiện

Quyết định hiện tại giữ Leaflet/OSM là bản đồ duy nhất, không dùng Google Maps API trong sản phẩm. OAuth quản trị là luồng khác. [Mốc main độc lập](https://github.com/thinhducdepzai-dev/NonLaWander/tree/aace5b7) không chứa preview. Hồ sơ nội bộ 2026-12-21-Final-Places gồm REPORT.md, STEPS.md, preview và ảnh thao tác. Mock cách ly đã thử chọn ghim, xem ảnh, hai lượt cùng nơi, không ảnh và nhầm nhánh. Chưa tích hợp SDK, chưa bật billing và chưa đo độ phủ thật.

Nếu được duyệt ngoại lệ riêng, thử [Places UI Kit](https://developers.google.com/maps/documentation/javascript/places-ui-kit/overview) Essentials trước Pro cho 5 chi nhánh, tối đa 50 lần khởi tạo tính cả mở lại. Khóa quota, [SKU](https://developers.google.com/maps/billing-and-pricing/sku-details/places) và ngân sách trước. Chỉ tải khi bấm xem ảnh hoặc chi tiết. Panel desktop, bottom sheet mobile. Đồng bộ pin và thẻ bằng Branch ID, quay về đúng Visit ID. NonLa sở hữu lựa chọn, tọa độ và lịch, [Place ID](https://developers.google.com/maps/documentation/places/web-service/place-id) chỉ là ánh xạ phụ được kiểm nhánh. Sai nhánh, thiếu ID hoặc lỗi thì bỏ panel, dùng thẻ NonLa và nguồn sẵn có.

Kiểm lại [điều khoản §16](https://cloud.google.com/maps-platform/terms/maps-service-terms) theo vùng tài khoản. Ngoại lệ dùng UI Kit cùng bản đồ khác không cấp quyền nhập dữ liệu Google vào OSM hoặc Discovery. Giữ nội dung trong component chính thức, logo, tác giả, liên kết và attribution OSM. Không trích xuất, lưu ảnh, review, tọa độ hoặc gửi cho model. [Chính sách API](https://developers.google.com/maps/documentation/javascript/policies) cần được rà lại trước thử thật.

<a id="tools"></a>
## 8. Công cụ cho máy mới

Agent phát triển có thể dùng plugin hoặc MCP. Website không cần các kết nối đó. Chưa xác minh Gemini Neon có connector nào, đọc được symlink hay tự kích hoạt skill. Không chuyển token Codex. Bảng mô tả các cách làm đã có và đường thay thế.

|Công cụ|Mức cần và cách dùng|Quyền tối thiểu và phương án thay thế|
|---|---|---|
|Filesystem, Terminal|Bắt buộc để phát triển. Mở root Wander và thêm Discovery ngang cấp khi được cấp quyền.|Đọc repo, ghi đúng phạm vi và thư mục tạm. Có thể chạy lệnh trong Terminal Mac thay tích hợp IDE.|
|Git, GitHub, Actions|Git cần cho quản lý phiên bản. GitHub dùng remote origin, CLI gh đã dùng được và tab Actions.|Đọc code và run. Chỉ xin ghi khi cần push. Nếu không có plugin dùng Git và trình duyệt. Discovery cần quyền riêng.|
|Notion|Theo dõi kế hoạch khi có quyền. Mở checklist NonLa của chủ dự án qua connector hoặc trình duyệt.|Đọc theo lời mời, chỉ ghi đúng mục khi giao. URL riêng không đưa lên repo công khai. Nếu thiếu quyền dùng SPEC và bảng trạng thái này, ghi lại mục cần đồng bộ.|
|Node, npm, SQLite|Bắt buộc cho app. Chọn Node 22.17.1 và npm 10.9.2 theo package.json. node:sqlite đi kèm Node. Wander cài jose và leaflet theo lockfile.|Dùng môi trường local hoặc CI cùng phiên bản. Không cần server DB hay quyền vào sổ thật để chạy offline.|
|Chromium và Playwright|Cần cho nghiệm thu trình duyệt. [Workflow](.github/workflows/ci.yml) dùng Python 3.12 và Playwright 1.56.0.|Chỉ localhost và hồ sơ thử. Có thể xem Actions và thử Chrome thủ công nếu thiếu automation.|
|Web search, tài liệu|Tùy nhiệm vụ. Mở nguồn chính thức và điều khoản trực tiếp.|Chỉ đọc công khai, không gửi dữ liệu riêng. Khi offline ghi ngày và điểm chưa kiểm lại.|
|OpenAI API|Tùy chọn runtime. Backend dùng Responses API qua fetch và cấu hình local.|Khóa dự án có hạn mức riêng sau duyệt. Dùng Demo hoặc mock mặc định.|
|Exa API|Chỉ cho Discovery live được duyệt. src/live-config.js đọc cấu hình theo provider.|Quyền Search/Contents giới hạn. Dùng fixture offline thay thế.|
|Google Places|Tương lai, chưa cấu hình. Chỉ xem tài liệu hoặc mock.|Nếu duyệt cần giới hạn API, origin, quota và billing riêng. Giữ Explore độc lập.|
|UI UX Pro Max, Anti Slop|Nhiệm vụ UI theo AGENTS. Đọc [UI UX Pro Max](.agents/skills/ui-ux-pro-max/SKILL.md) và MASTER. Anti Slop chỉ có local ở mốc này.|Đọc hướng dẫn, kiểm desktop/mobile. Nếu thiếu skill thì báo thiếu, không tự cài. Figma chỉ khi có frame được duyệt.|
|nonla-data-quality|Kiểm ID, chi nhánh, tọa độ, ảnh, quyền, giá, giờ và độ phủ. Đọc .agents/skills/nonla-data-quality/SKILL.md tại Discovery.|Đọc dataset được phép. Nếu không có skill dùng docs/data-policy.md và test D13.|
|nonla-cross-repo|Bắt buộc theo AGENTS khi thử hai phía. Đọc .agents/skills/nonla-cross-repo/SKILL.md tại Discovery.|Đọc cả hai repo, SQLite tạm. Nếu IDE không theo link thì mở tệp gốc và chạy checklist thủ công.|

Wander theo dõi symlink `.agents/skills/nonla-cross-repo` → `../../../NonLa-Discovery/.agents/skills/nonla-cross-repo`. Clone riêng có thể thấy link đứt, Explore D13 vẫn chạy. Không nhân đôi logic. Các skill banner-design, brand, design, design-system, slides, ui-styling chỉ đọc khi phù hợp. Chuyển skill bằng cách đọc name, description và điều kiện kích hoạt, chuyển các bước, file tham chiếu và tiêu chí hoàn thành thành checklist trong phiên mới. Kiểm từng lệnh trước khi chạy. Không mặc định Gemini hiểu tên gọi Codex.

<a id="run"></a>
## 9. Mac và checkout sạch

Dùng hai thư mục cùng cấp, giữ đúng tên NonLaWander-main và NonLa-Discovery. Chọn thư mục cha **mới**, không clone đè bản đang sửa. Đã có Git, Node và npm đúng phiên bản thì chạy từng nhóm riêng. Dòng clone Discovery có thể bỏ qua khi chỉ làm Wander.

```sh
git clone https://github.com/thinhducdepzai-dev/NonLaWander.git NonLaWander-main
git clone https://github.com/thinhducdepzai-dev/NonLa-Discovery.git NonLa-Discovery
cd NonLaWander-main
node -v
npm -v
git status --short --branch
git rev-parse HEAD origin/main
npm ci
npm run explore
```

Ctrl+C để dừng. Chọn một lệnh từ root Wander theo nhu cầu.

|Lệnh|Kết quả|
|---|---|
|`npm run dev`|[Server thường](http://127.0.0.1:3000), danh mục tùy cấu hình. Không mặc định cùng D13. Có thể dùng `PORT=3001 npm run dev`.|
|`npm run explore`|[D13](http://127.0.0.1:4311/#library), SQLite RAM, không ghi Library. Bản đồ nền cần mạng.|
|`npm run explore:ai`|[D13 AI](http://127.0.0.1:4313/#library), chọn Demo hoặc AI giả lập trong chuyến.|
|`node --test test/current-explore.test.js test/w3.test.js`|Smoke chữ ký, danh mục và bảo vệ W3.|
|`npm run w3`|Mock 12 lượt với sổ tạm, chỉ kiểm đường chạy. Không đo chất lượng.|
|`npm test`|Regression Wander khi đổi logic rộng. Xem [testing](docs/testing.md).|

Chạy từ root Discovery nếu có quyền. Repo này không có lockfile npm tại mốc bàn giao, dùng Node tích hợp. Dùng thư mục output mới khi chạy lại.

```sh
npm run discover -- 'Tìm 10 quán cà phê trứng ở Hà Nội' --out-dir output/i2c-fixture
npm run evaluate
npm test
node scripts/ci/wander-handoff.mjs ../NonLaWander-main
node scripts/ci/explore.mjs ../NonLaWander-main
node scripts/ci/current-explore.mjs ../NonLaWander-main
```

Lệnh đầu là fixture. evaluate là benchmark Discovery cũ, không chấm W3. Ba replay lần lượt kiểm handoff, gói 77 và parity D13. Dùng checkout tạm nếu cần đúng bản ghim. Không checkout đè local. Không đổi hash để ép đạt.

Chromium theo CI, từ Wander trong môi trường Python 3.12 riêng có pip. Cài dependency test khi cần. Terminal thứ nhất giữ server chạy, terminal thứ hai cùng môi trường chạy dòng cuối.

```sh
pip install playwright==1.56.0
python -m playwright install chromium
node scripts/ci/library-map-server.mjs "$(mktemp -d)/library.sqlite"
# Terminal thứ hai
python scripts/ci/map_navigation.py
```

Test này chỉ kiểm điều hướng bản đồ. Để đánh giá chat, dùng hồ sơ riêng ở 1440 và 390 px, chọn cùng giờ và quyền theo [rubric](scripts/w3/rubric.md). Ghi ID, thứ tự, câu hỏi, biên nhận, Undo, reload và bản chốt trước/sau. Không trộn kết quả hai viewport thành hai mẫu độc lập.

Nếu mất chuyến hãy kiểm đúng profile, port và host trước khi xóa gì. EPERM localhost cần quyền mở cổng. EADDRINUSE thì kiểm tiến trình mình đã chạy. Thiếu node:sqlite hãy kiểm phiên bản. Lỗi map tile không đồng nghĩa mất địa điểm. Khi CI xanh mà máy sai, so SHA, package-lock, diff và dữ liệu nguồn.

<a id="safe"></a>
## 10. Cấu hình, tiền và bảo toàn dữ liệu

Không cần .env.local cho sandbox. Chỉ đặt cấu hình trong file riêng ngoài Git hoặc môi trường máy chủ thích hợp. Không in key, cookie, headers hay chuyển file giữa máy qua chat.

- Wander dùng HOST, PORT, NONLA_LIBRARY_DB, LIBRARY_GEOCODER_URL khi cần. NONLA_GOOGLE_CLIENT_ID, NONLA_GOOGLE_CLIENT_SECRET, NONLA_GOOGLE_OWNER_SUB dành cho OAuth quản trị. Xem [README](README.md). Không trỏ test tới production.
- Cấu hình AI riêng trong Wander/.env.local gồm NONLA_LLM_MODE (openai khi được phép), OPENAI_API_KEY và NONLA_LLM_LEDGER là đường dẫn tuyệt đối. [budget.mjs](scripts/w3/budget.mjs) kiểm đúng sổ trong home, hậu tố `.nonla-wander/ai-usage.sqlite`. W3 đọc file ở checkout trước, nếu thiếu có thể tìm checkout mặc định dưới Downloads. Kiểm trước để tránh dùng nhầm cấu hình. Không suy mọi npm script đều nạp cùng file.
- Discovery/.env.local chứa EXA_API_KEY. Loader ưu tiên biến môi trường rồi đọc file theo phạm vi, kể cả Wander cạnh repo. `npm run api:check` ở Discovery kiểm offline khi được phép truy cập cấu hình. Không chép key.
- Trần OpenAI chung **45 USD** gồm hai repo. Trên máy có quyền, `npm run w3 -- --preflight` đọc sổ, không dispatch. remaining và amount tính bằng phần triệu USD. Trừ cả settled, reserved và unknown. Có hai khoản cũ chưa rõ ở mốc bàn giao. Không xóa, không coi HTTP lỗi là miễn phí. Số dư riêng không công bố. Sổ dự án không phải credit provider, phí thuê công cụ code hoặc ngân sách Google.
- Giữ chỗ nguyên tử trước từng lần gửi kể cả retry. Theo cấu hình W3 là 0,606075 USD/lượt. Quyết toán theo usage một lần. Giữ phí chưa rõ và dừng. Kiểm lại giá, quota, manifest, revision, ID, khóa tiến trình và checkpoint. Chỉ resume cùng sổ khi trạng thái rõ, không phát lại lượt đã gửi. Pilot W3 đã hết 12 lượt. Không khởi tạo lại.
- **Chỉ sau duyệt mới cho phiên tay**, từ Wander sạch dùng `npm run explore:ai -- --live --confirm=w3-manual`. Mở cổng 4313, tạo chuyến và chọn OpenAI. Giới hạn riêng 6 lượt cộng dồn, 1 USD trong trần chung, không reset bằng khởi động lại. Chưa cấp quyền chạy trong bàn giao.

### Kiểm kê local trước commit tài liệu

Bốn chỉnh sửa chưa thuộc GitHub có 29 dòng thêm, 11 dòng bỏ. Không mặc định đây là baseline đã nghiệm thu.

|Wander|Phần cần giữ|
|---|---|
|[agent-schedule.js](public/agent-schedule.js)|Giữ lựa chọn khi dựng lại shortlist|
|[calendar-ai.js](public/calendar-ai.js)|Đặt lại bước lỗi và hướng dẫn thử lại|
|[trip-agent.js](public/trip-agent.js)|Đối chiếu lựa chọn và biến động chi phí khi áp dụng|
|[library-review-server.test.js](test/library-review-server.test.js)|Kiểm Library trả 503, mất ID và Demo không đọc nguồn chung|

Wander còn untracked .agents/skills/{antislop,antislop-layoutmobile,antislop-ui,web-design-guidelines}, NonLa.code-workspace mở hai thư mục ngang cấp và skills-lock.json. Discovery có output/ ngoài Git. Không giả định clone mang theo chúng. Không tải lên kết quả thô. So `git status --short --branch`, `git diff`, `git diff --cached` và untracked ở cả hai repo. Không reset, clean, stash, stage toàn thư mục hoặc force push. Với tệp giao nhau so từng hunk và dùng checkout sạch để đối chứng. Xin phép riêng trước khi chuyển thay đổi cá nhân.

<a id="mvp"></a>
## 11. Roadmap và cổng thử người dùng

|Ưu tiên|Trạng thái|Việc và điều kiện chuyển bước|Rủi ro|
|---|---|---|---|
|P0|DONE|Discovery kỹ thuật và Explore D13 sandbox, giữ replay ký và ID|Nguồn cũ, chưa đủ quyền production|
|P0|PARTIAL|W3 Recovery theo mục 6, sau khi tái hiện baseline|Nhầm lượt hoặc bỏ điều kiện|
|P0|BLOCKED|Dữ liệu production cần xác nhận quyền từng mục đích, hạn kiểm lại và người xử lý thu hồi|Mất quyền ảnh hoặc sai chi nhánh|
|P1|TODO|W4 UI/UX sau khi chốt hành vi, kiểm một tay trên 390 px và desktop|Thao tác quá nhiều|
|P1|PARTIAL|Ảnh trực tiếp và liên kết. Đo đúng chi nhánh trước tăng phủ|Nhầm ảnh|
|P2|BLOCKED|Google Places cần quyết định, điều khoản và ngân sách riêng|Ràng buộc dịch vụ, không bắt buộc để ra MVP|
|P1|TODO|Deployment và hosting thử, HTTPS, tách secret, hạn mức server, log lọc, phục hồi bản trước|Đổi origin mất quyền truy cập chuyến local|
|P1|TODO|Thử 5–10 người sau cổng dưới đây|Không đại diện toàn thị trường|
|Sau MVP|POST-MVP|Tài khoản, đồng bộ, chia sẻ chuyến, cộng tác, mạng xã hội du lịch, app mobile, tự động hóa Discovery toàn phần|Quyền riêng tư, xung đột chỉnh sửa và chi phí|

**Cổng đề xuất trước khi mời 5–10 người**, chưa nghiệm thu. Phải có đủ các điều sau.

- [ ] Bản thử cố định, CI xanh, nguồn được phép hiển thị, ghi công đúng. Không rò mock, bí mật hoặc dữ liệu người khác. Có cách tắt AI và quay về bản an toàn.
- [ ] Người thử tạo chuyến, tìm điểm, xem nguồn, lập lịch khả thi, sửa và Undo, chốt rồi mở lại được trên desktop/mobile. Kiểm thêm thiếu giá, lịch kín, hai tab và provider lỗi. Không có lỗi chặn luồng, ghi ngoài ý hoặc mất bản chốt.
- [ ] Chỉ bật AI đã đạt cổng của phạm vi thử. Nếu dùng luật hoặc chỉ thử thao tác tay, công bố giới hạn và không tính là nghiệm thu Agent. Giải thích rõ lưu tại máy, đồng ý thu phản hồi và có cách xóa dữ liệu.
- [ ] Chốt người hỗ trợ, kịch bản, tiêu chí hoàn thành không cần trợ giúp, thời gian, lỗi, chi phí và điều kiện dừng trước khi mời.

**Bài học.** Hàng trăm test và mock xanh vẫn có thể đi cùng hội thoại thất bại. Kiểm bằng hành vi thật, tách lỗi dữ liệu, hợp đồng, model và UI. Không mua thêm lượt hoặc đổi model theo cảm giác. Không ưu tiên tự động hóa toàn bộ kho trước giá trị của một chuyến. Không bịa dữ kiện hay để AI tự ghi. Phản biện giả định bằng ví dụ đối chứng và lưu cả kết quả âm để học AI Engineering.

<a id="start"></a>
## START HERE — Instructions for the next AI coding agent

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), mục Agent trong [architecture](docs/architecture.md), [testing](docs/testing.md) và mục 4–6 bên trên. Đối chiếu checklist khi có quyền. Ưu tiên code, test và biên nhận khi tài liệu mâu thuẫn.
2. Kiểm Git cả hai phía nếu có quyền. Giữ nguyên bốn diff và file ngoài Git ở mục 10. Mở calendar-ai.js, intent.js, conversation-memory.js, agent-execution.js và wander-ai.mjs. Đọc cases.json và rubric trước khi chấm.
3. Đối chiếu mốc Recovery ở mục 6 và [test hồi quy](test/w3-recovery.test.js). Nếu thiếu mã local, tái hiện ca 2 và 3 trước. Viết test trước sửa. Không nới validator, đổi nhãn, thêm framework hay thay model mặc định.
4. Hỏi chủ dự án trước khi đổi runtime, chính sách ghi, tiêu chí nghiệm thu, dữ liệu có quyền hạn chế, bật dịch vụ trả phí, triển khai production hoặc commit/push chưa được giao. Đừng suy quyền từ phiên trước.
5. Sau mỗi milestone cập nhật ngày, SHA đã đo, CI, bộ dữ liệu, lệnh, số đo thật/mock, giới hạn và bước tiếp theo trong tài liệu này. Tránh vòng lặp ghi SHA của chính commit tài liệu. Kiểm liên kết và loại thông tin riêng trước push.

**Prompt khởi động**

> Đọc PROJECT_HANDOVER.md và AGENTS.md. Kiểm kê, sao lưu và xác định bản Recovery đang có. Tiếp tục mục 6 offline, ưu tiên kiểm tra độc lập hội thoại nhiều lượt, điều kiện bắt buộc, quyền ghi, Undo và bản chốt. Bảo toàn mọi diff local. Không gọi API thật, đổi model, sửa Discovery, stage, commit hoặc push. Báo kết quả trước và sau cùng các điểm chưa chắc chắn.
