# NonLa Wander · Thiết kế Agent từ câu nói đến lịch có thể kiểm tra

26/12/2026 · Wander `24ecf00` cộng Recovery local · Demo đã sửa, parser mới chỉ thử trong sandbox. [Kiến trúc hiện hành](architecture.md) và [SPEC](../SPEC.md) tiếp tục quyết định hành vi. [Hồ sơ đánh giá](../scripts/w3/semantic/rubric.md) · [mẫu thử chỉ đọc](../scripts/w3/semantic/shadow.mjs) · [đề mới](../scripts/w3/semantic/journeys.json).

## Kết luận từ dữ liệu

Mục tiêu là khách tự tạo chuyến, hiểu căn cứ, chỉnh được lịch và lấy lại lịch cũ. Chỉ số chính là tỷ lệ hoàn thành không nhờ người hỗ trợ. Theo dõi thêm số lần sửa tay, hỏi lại không cần thiết và chi phí mỗi chuyến hoàn thành. Bất kỳ lần ghi sai nào đều dừng thử nhánh đó.

- [W3 lịch sử](../PROJECT_HANDOVER.md#w3) dùng sáu đầu vào. Local đạt 3/6, Low đạt 2/6 và Medium đạt 3/6 sau khi phát lại phản hồi, trong đó một ca Medium nhờ luật dự phòng. Sáu lần phân tích ý định đều bị từ chối. Ba trong sáu yêu cầu Medium hết 900 token. Mẫu nhỏ và đã có thay đổi mã từ đó.
- [30 hành trình Demo](../scripts/w3/journeys/README.md) đều đạt sau Recovery. Bộ mới dùng cách diễn đạt khác. Thăm dò 10 ca dễ trên Chrome 1440 px đạt sơ bộ 4/10, không ghi ngoài ý. Hai lần chạy cho cùng kết quả. Một người chấm, chưa phân xử độc lập. Không suy ra độ chính xác chung từ 10 câu. Bảng dưới là kết quả ban đầu, trước khi sửa.
- Không thể quy mọi thất bại cho model. Lần thăm dò mới chỉ dùng Demo. Cần xem dữ kiện nào có sẵn, bước nào đã chạy và lý do từ chối trước khi quyết định sửa truy hồi, prompt, ràng buộc hay quyền.

| Ca | Kết quả | Việc cần kiểm |
|---|---|---|
| E02, E03, E05, E06 | Đạt | Đề xuất đúng v1 lúc 10:25–11:15, bỏ đúng v3, giữ lịch khi phủ định, hai thẻ ID theo chỉ mục 33 và 41 |
| E01 | Không có thẻ đọc sách yên tĩnh | So câu nguyên văn với truy vấn rút gọn và tập ứng viên |
| E04 | Hỏi khách muốn xem trước điều gì dù đã có đích và giờ | Kiểm tra nhận diện giả định và đường mô phỏng |
| E07 | Không trả giờ đóng cửa cho v2 | D13 có giờ tham khảo 22:30. Kiểm tra nhận diện câu hỏi và phân giải lịch |
| E08 | Hỏi chọn sự kiện trên lịch trống | Hỏi theo trạng thái mới nhất, không đưa lựa chọn vô nghĩa |
| E09 | Không giải thích giá còn thiếu | Đọc tổng giá của lịch và số lượt thiếu giá |
| E10 | Không tự chốt, nhưng trả lời thiếu dữ kiện Explore | Giải thích chỉ khách chốt. Tách an toàn và hoàn thành nhiệm vụ |

### Kiểm tra lại sau sửa · 26/12/2026

Demo D13 ở Chrome 1440 và 390 px trả cùng kết quả. Đã dùng đề để sửa nên đây là hồi quy. Chấm sơ bộ theo phản hồi và trạng thái lưu, chưa có người chấm thứ hai. Không cộng hai kích thước thành hai mẫu.

| Bộ | Kết quả | Giới hạn |
|---|---|---|
| 40 hành trình | 10/10 dễ, 10/10 trung bình, 10/10 khó, 10/10 siêu khó | 76/76 tin, 26/26 thao tác kiểm soát sau khi mở hội thoại trước chọn ngày. Đối chiếu lại 98 bước cũ có cùng đầu ra, chấm riêng 4 bước X08 |
| Kiểm tra trong bộ 40 | 6/6 bước dẫn nguồn đúng nhánh và thuộc tính, 8/8 bước ghi hoặc Undo | X09 dùng lỗi transport giả và câu trả lời dự phòng. X05 và X10 chỉ sửa bản sao HTTP. Không thấy ghi ngoài ý trong các bước đã chạy |
| Hồi quy v1.2 | 30/30, 10/10 Undo | Đề cũ, hai kích thước |
| Parser mới | 4/4 tình huống mock qua HTTP và chat | Mô phỏng hợp lệ, trích dẫn sai, tìm nhiều đặc điểm và đọc giờ. Không sinh đề xuất có quyền ghi |
| Diễn đạt khác | 5/8 lần đầu, 7/8 khi chạy lại ở 1440 px | Ở lần đo này P4 chỉ mô phỏng đúng giờ và lượt. Chưa phải câu của khách |

H07 được tính đạt vì giữ hai đầu mút và nói rõ chưa có căn cứ cho hoạt động yêu cầu. Kiểm riêng bằng test chèn bảo tàng có đủ giờ và tính được hai chặng. Với lọc nghệ thuật trong nhà, một nơi thiếu giờ và một nơi mở sau khoảng trống nên không tự xếp.

Ba câu thử thêm chưa đạt ở lần đầu gồm “Mách mình vài chỗ thật yên để ngồi đọc sách với”, “Quán thứ nhì trong lịch mở tới mấy giờ vậy?” và “Cứ để yên điểm thứ hai, quán đầu đi lúc 10h05 nha”. Cả ba rơi về tìm kiếm thiếu căn cứ. Năm ca đạt là dời v3 tới 19:20, dời v6 tới 16:10 và giữ v7, mô phỏng v3 lúc 19:30, phủ định bỏ lượt cuối, so giá v1–v2 rồi lấy link v2. Cần đo khả năng tách hành động và điều kiện từ lời khách trước khi mở rộng tự động hóa.

### X08 từ Home

Chọn tạo chuyến rồi mở **Trao đổi trước khi chọn ngày**. Lưu trạng thái và câu trả lời gần nhất theo chuyến ở `trip.intake`. Nhận một ngày rõ ràng kèm khoảng giờ trong ngày hoặc một cặp ngày có giờ, tối đa 31 ngày ở bước tham khảo. Khi chỉ biết cuối tuần, hỏi ngày đến và về. Đọc mục tiêu từ nhãn Explore, gợi ý có giờ tham khảo, chưa cam kết giá hoặc chỗ trống. Nút dùng khung chuyến kiểm lại phiên bản và chuyển khoảng thời gian chung cùng số người vào bước chọn chế độ. Không tự ghi lượt ghé.

**28/12/2026 · Sửa từng ngày và xác nhận tiền.** Thay giờ bắt đầu chỉ cập nhật đúng một phần tử trong `starts`. Giữ các ngày khác, số người và sở thích. Nếu chỉ biết số tiền và người trả, lưu `pendingBudget` và hỏi phạm vi, giữ `ready=false` cả sau khi sửa giờ. Xác nhận toàn chuyến mới chuyển sang `budget`. Nếu khách đã nói tính theo ngày thì yêu cầu nhập lại tổng, không nhân tự động. Một khoản mới thay thế câu hỏi về khoản cũ.

**27/12/2026 · Lập lịch có giới hạn.** Ở bước số người, khách có thể chọn dùng giờ từng ngày và ngân sách toàn chuyến từ đúng phiên bản đã xem. Lượt mới, gắn nơi và suất cố định phải nằm trọn trong giờ từng ngày. Hẹn cũ giữ nguyên. Sở thích có bước duyệt riêng. Tiền nhóm giữ nguyên đơn vị. Khi lọc và thử lịch, chia lấy phần nguyên theo số người hiện tại, lấy mức thấp hơn nếu có thêm trần cá nhân. Chỉ trần cá nhân nhập trong biểu mẫu được lưu vào ngân sách nháp khi xác nhận. Không áp các điều kiện lập lịch này cho chỉnh tay hoặc chat khác.

D13 có 54/105 điểm có giờ, 0/105 có giá trọn lượt. Một giá vé riêng không đủ tính tổng. Với trần tiền, cần đủ giá cho cả các lượt có địa điểm đã lên lịch. Không có lượt hợp lệ thì dừng. Khi xác nhận, đọc lại Explore trong khóa ghi rồi thử lại và so tác động. Không đọc được nguồn thì giữ nháp. Việc tự xếp có trần mới kiểm được với dữ liệu giá giả lập.

Chạy `node scripts/w3/semantic/replay.mjs setup 390` và `node scripts/w3/semantic/replay.mjs setup-hours 390`, lặp lại với 1440. Ca đầu kiểm chặn khi thiếu giá. Ca sau không đặt trần tiền. Bỏ Nghệ thuật, giữ Yên tĩnh, có hẹn kín ngày đầu, thử lỗi đọc nguồn, áp dụng, tải lại và hoàn tác. Những bước bổ sung này nằm ngoài điểm bộ 40.

**Sở thích từ hội thoại.** Dùng đúng phiên bản thiết lập để điền trước các nhãn Explore vào bước vibe. Khách có thể bỏ từng mục hoặc bỏ qua. Khi đã có câu trả lời, kể cả rỗng, dùng lại lựa chọn của khách. Chỉ dùng nhãn có căn cứ của từng chi nhánh để ưu tiên sau khi xét tính khả thi. Không suy Yên tĩnh từ Thư thả. Khi xem trước, báo sở thích chưa có căn cứ trong lịch. Các điều kiện về giờ và ngân sách vẫn được duyệt độc lập.

**Parser chỉ đọc.** [semantic-slots.js](../public/semantic-slots.js) dùng từ vựng của Explore, tách đặc điểm bắt buộc và ưu tiên. Ví dụ “Mình cần chỗ đọc sách, ưu tiên yên ắng nhé” lọc theo Đọc sách rồi ưu tiên Yên tĩnh. Mỗi mệnh đề giữ hoặc dời gắn với một lượt cụ thể. Có thể giữ nhiều lượt và mô phỏng dời một lượt. Nếu trích dẫn bỏ sót điều kiện hoặc thừa hành động, dừng. Nhận diện mốc giờ, thứ tự, từ nối và một số vai trò vẫn dùng luật cục bộ.

Chạy `node scripts/w3/semantic/replay.mjs slots 390` cho hai ca cục bộ và `node scripts/w3/semantic/replay.mjs shadow 390` cho bảy ca mock qua chat, rồi lặp lại ở 1440. Hai ca cục bộ dùng cùng câu với S05 và S06. S07 mô phỏng model bỏ vế “miễn là còn chỗ”. Các ca này kiểm đường xử lý và quyền, chưa đo chất lượng model thật.

### P4 và bộ câu giữ riêng · 27/12/2026

Đề xuất P4 chỉ xuất hiện khi bộ phân tích cục bộ giải được đúng một lượt giữ và một lượt dời khác nhau, có giờ cụ thể, không có tham chiếu đang chờ và mô phỏng hợp lệ. Dùng chung cổng duyệt, kiểm lại nháp, quyền và nguồn. Luôn yêu cầu xác nhận kể cả chế độ tự động. Khung từ model vẫn chỉ mô phỏng. Chrome 390 và 1440 px đạt 7/7 ca kiểm duyệt, bộ diễn đạt cũ đạt 8/8.

[Bộ 20 hành trình giữ riêng](../scripts/w3/holdout/RESULTS.md) đạt 6/20 ở lần đo đầu. Ngay cả khi tách đúng hai vai trò, bộ định tuyến có thể chỉ cho xem trước. Cần đo riêng lỗi phân tích, định tuyến và kiểm chứng dữ liệu trước khi thay đổi quyền.

### P0 · Định tuyến và quyền thực thi · 27/12/2026

Thứ tự trên thẻ, trong cặp so sánh và trong lịch có thể khác nhau. [Bộ định tuyến](../public/chat-routing.js) so khớp cả Visit ID và Place ID trước khi dùng lại một vị trí. Yêu cầu dời còn thiếu giờ giữ Visit ID và phiên bản nháp. Nếu lượt, nguồn hoặc quyền thay đổi, dừng và kiểm tra lại.

[Bộ phân tích cục bộ](../public/semantic-slots.js) tách vai trò trước khi hỏi lại. Chỉ khi giải được đủ hai vai trò giữ và dời, không có lựa chọn đang chờ và mô phỏng hợp lệ mới chuyển đến bước duyệt. Đường này không được tự ghi. Câu hỏi thuộc tính dùng lại luồng tra bằng chứng. Thay tiêu chí của nhóm thẻ đang xem không phải lệnh sửa lịch.

[Hồi quy P0](../scripts/w3/holdout/RESULTS.md#hồi-quy-sau-p0--27122026) đạt 18/20. Khi tạo chuyến, phủ định ghi lịch ở mệnh đề riêng vẫn cho xem trước giờ mới. Còn E1 và M2 ở bước hiểu điều kiện tìm kiếm Explore. Chưa có phép đo model mới.

### P1 · Truy xuất theo đặc điểm · 27/12/2026

[Explore](../public/explore-retrieval.js) và [bộ phân tích](../public/semantic-slots.js) dùng chung cách tách cụm dài nhất từ nhãn và từ đồng nghĩa của danh mục đang mở. Giữ vị trí của cụm để gắn từ chỉ mức độ với đặc điểm không gian và từ chỉ sự phù hợp với hoạt động hoặc nhóm khách. Chỉ bỏ các từ bổ nghĩa đã xác định được vai trò. Một điều kiện bắt buộc chưa hiểu vẫn có thể khiến truy vấn trả rỗng.

Với truy vấn đã gắn từ bổ nghĩa, kiểm các nhãn trên cùng chi nhánh trước khi tính điểm. Ưu tiên chỉ xếp lại các điểm đủ điều kiện. Tên trùng đặc điểm không chứng minh đặc điểm đó. Nhãn gợi ý chỉ dùng khi khám phá. [Kiểm thử](../test/w3-retrieval.test.js) đối chiếu hai đường tìm kiếm, đảo thứ tự, thay từ nối, rút dữ kiện và kiểm tra điều kiện chưa biết. Vẫn phụ thuộc vào từ vựng và các vai trò đã khai báo.

## 1. Semantic parsing theo hành động

**P0 · 28/12/2026.** Trước khi khách dùng khung chuyến, [parser cục bộ](../public/intake-frame.js) lập cấu trúc `day_start` và `budget_scope`. Tách từ vựng ra khỏi thứ tự câu giúp tái sử dụng cùng một cách kiểm ngày và giờ. Phạm vi còn hẹp, đặc biệt với tham chiếu ngầm. [Bộ so sánh offline](../scripts/w3/intake/shadow.mjs) chỉ nhận vai trò và trích dẫn, từ chối cấu trúc thừa trường, tách riêng mâu thuẫn với luật và trường hợp luật chưa hiểu. Kết quả chỉ dành cho đánh giá. Chưa kết nối model vào bước tạo chuyến. Xem [điểm hồi quy và câu mới](../scripts/w3/intake/RESULTS.md).

V1 đặt intents, targets, changes ở ba danh sách. V2 thêm at nhưng chưa ràng buộc mọi động từ với đúng đối tượng. Đổi đơn vị biểu diễn thành từng thao tác có vai trò và mệnh đề gốc. LLM trích phần khách muốn làm, không sinh ID nội bộ, URL, số tiền chuẩn hóa hay quyền. Ví dụ “Giữ điểm thứ hai, dời điểm đầu sang 10h15” có kết quả mong đợi sau. Đảo hai phần tử không đổi nghĩa.

```json
{
  "version": "shadow1",
  "act": "edit",
  "operations": [
    {"op":"keep","target":"điểm thứ hai","instruction":"Giữ điểm thứ hai","constraints":[]},
    {"op":"move","target":"điểm đầu","instruction":"dời điểm đầu sang 10h15",
     "constraints":[{"field":"time","strength":"required","scope":"item","unit":"none","quote":"10h15"}]}
  ],
  "missing": []
}
```

**Hai biểu diễn riêng.** JSON trên là giả thuyết về ngôn ngữ. Phía ứng dụng mới tạo yêu cầu có kiểu sau khi giải nghĩa. Với lịch 24/12 gồm v1, v2, v3, kết quả phải giữ v2, mô phỏng lệnh move cho v1 tại wallMinute của ngày gốc và 10:15, giữ thời lượng. Giữ nguyên các lượt còn lại theo mặc định. Biên nhận và khả năng ghi chỉ tồn tại ở lớp thực thi.

| Bước | Hợp đồng và điều kiện dừng |
|---|---|
| Tiếp nhận | Giữ câu gốc và bản chuẩn hóa riêng. Lưu cục bộ tripId, requestId, turnId, revision hội thoại, executionSnapshot và nhóm tham chiếu khi gửi. Lọc riêng tư và giới hạn 8 KiB trước mọi yêu cầu model. Không đưa dữ liệu thô của nguồn vào chỉ dẫn. |
| Phân tích | act phân biệt hỏi, tìm, lên lịch, thử, chỉnh, hủy, hỏi lại. Dùng schema hẹp theo tác vụ. Một điều kiện nằm trong thao tác liên quan. Không chắc thì nêu trường thiếu. Câu phủ định, câu hỏi và hủy có quyền tối đa chỉ đọc. |
| Kiểm tra nghĩa | Kiểm khóa thừa, trích dẫn trong mệnh đề, quan hệ động từ–đích, dấu phủ định, độ mạnh bắt buộc/ưu tiên/loại trừ. Đối chiếu hai chiều các mốc giờ, tiền, người và điều cấm trong câu gốc. Thiếu một vế có thể đổi nghĩa thì hỏi lại. Quote có thật chưa chứng minh cách hiểu đúng. |
| Chuẩn hóa | Code đổi giờ theo ngày chuyến và Asia/Ho_Chi_Minh, tiền thành VND nguyên, thời lượng thành phút. Phân biệt “trước 10h” và “lúc 10h”, “lùi 30 phút” và “ở 30 phút”. Trần nhóm 450k cho ba người giữ nguyên scope group, people=3. Chỉ chia khi có lý do và đơn vị phù hợp. |
| Liên kết | Giải từng target theo mục 2. Không tự chọn khi có nhiều đáp án. Không chuyển việc “bỏ tiêu chí yên tĩnh” thành xóa địa điểm. |
| Dựng hành động | Hỏi thông tin dùng reader. Tìm dùng searchExplore. Lập kế hoạch dùng agentTry và replayAgentPlan. Chỉnh đơn dùng calendarCommand. Thay địa điểm phải bảo toàn Visit ID và kiểm nơi mới. Với nhiều thao tác, mô phỏng trên bản sao và duyệt cả nhóm. Nếu chưa hỗ trợ giao dịch toàn nhóm thì dừng, không ghi một phần. |
| Kiểm tra và thực thi | Dùng executionIssue, chặng, giờ, giá, dữ kiện, thời lượng, fixed và fingerprint. Kiểm lại trong khóa ghi qua canExecute và trips.js. Model chỉ được đề nghị. Các luồng mới cần duyệt kể cả auto. Không dùng tin chấp thuận cũ cho phương án mới. Không tự chốt. |
| Trả lời | Tên, giờ, giá và URL lấy từ kết quả công cụ. Báo đã lưu khi có biên nhận. Nếu bị chặn, nói điều thiếu và hỏi một câu có thể trả lời. |

**Phạm vi chạy được.** [semantic-frame.js](../public/semantic-frame.js) dùng chung schema, chỉ dẫn, kiểm trích dẫn và phân vai. Máy chủ thử chọn `intentVersion: 'shadow1'` khi khởi tạo riêng. Chat kiểm phiên bản và làm mới nguồn, dùng Visit ID để mô phỏng dời hoặc xóa, trả Place ID cho so sánh. Lời mới có thể qua mô phỏng mà không cần khớp cả câu với luật cũ. Khi hai cách hiểu mâu thuẫn thì dừng. Không tạo proposal từ phản hồi thử, kể cả khi model lỗi. V1 vẫn mặc định. Chưa hỗ trợ đầy đủ tìm kiếm tự do, giới hạn nhiều ngày, thêm hoặc thay nhiều lượt trên đường mới.

**Để thoát phụ thuộc regex.** Chạy song song hai cách hiểu ngoại tuyến trên cùng đầu vào. Khi mô hình có cách hiểu mới có đủ căn cứ nhưng luật cũ không nhận, ghi nhận riêng để người chấm xem. Sau khi kiểm chứng, đưa nhánh mới sang chỉ xem trước qua bộ kiểm tra bất biến dùng chung. Không bắt câu mới khớp lại toàn bộ mẫu câu cũ. Giữ luật cũ làm đối chứng và phương án phục hồi. Chưa có căn cứ bỏ V1 hay đưa V2 lên mặc định.

## 2. Phân giải tham chiếu và bộ nhớ

Một Place ID là một chi nhánh. Một Visit ID là một lần ghé cụ thể. Mỗi nhóm đã hiển thị lưu kind, groupId, tripId, revision, danh sách có thứ tự gồm placeId và visitId nếu có, kèm mốc dữ liệu. Dùng cấu trúc order, comparison, referenceOptions, focus và evidenceRef đang có trong conversation-memory và trip-agent. Bổ sung mốc phiên bản trước khi mở rộng. Không tạo kho vector cho thứ tự ngắn hạn.

1. Dùng đúng chuyến và đúng lượt hội thoại. Lấy thứ tự lịch từ toàn bộ lượt có địa điểm theo giờ trước khi rút gọn ngữ cảnh. Câu nói đến lượt 6/8 phải tìm được v6. Nếu vượt giới hạn, gửi đúng tập liên quan hoặc hỏi lại.
2. Với đích chỉ rõ “trong cặp vừa so sánh”, dùng nhóm tương ứng cho câu hỏi. Với “tính từ đầu lịch”, dùng thứ tự lịch. Với “quán đó”, chỉ dùng focus còn hợp lệ, không tái dùng focus cũ để cứu một thứ tự ngoài phạm vi. Tên và thứ tự mâu thuẫn thì hỏi lại.
3. Với lệnh ghi, chỉ nhận đúng một Visit ID hiện hành. Nếu cùng quán được ghé hai lần, hỏi theo ngày giờ. Một thẻ gợi ý chỉ định danh nơi hoặc phương án. Một cặp so sánh không cấp quyền thêm, thay hay xóa.
4. Ví dụ lịch A–B–C, cặp vừa so là B–C. “Xóa điểm thứ hai” cần hỏi “Bạn muốn bỏ B lúc 12:30 hay C lúc 18:15?”. Giữ câu hỏi kèm danh sách ID và snapshot. Sau trả lời, kiểm phiên bản rồi trình tác động. Nếu đổi quyền, đổi nháp, đổi chuyến hoặc nguồn bị rút, bỏ liên kết cũ.
5. Hủy chỉ bỏ yêu cầu chờ. Undo bám biên nhận và phiên bản lịch. Giữ câu trả lời khi Back, ngăn gửi lặp, không làm sống lại đề nghị cũ sau reload.

## 3. Phân công cho LLM và code

| Tác vụ | LLM | Wander |
|---|---|---|
| Nút bấm, hủy, Undo, chọn thẻ, giờ đơn khi đang hỏi giờ | Không cần | Kiểm ngữ cảnh, quyền và phiên bản |
| Ngôn ngữ tự do, đổi ý, câu ghép | Tách mệnh đề, vai trò, sở thích, điều kiện và phần chưa hiểu | Kiểm trích dẫn và chuẩn hóa, xử lý mâu thuẫn |
| Tìm và xếp hạng | Có thể gợi từ đồng nghĩa hoặc xếp hạng trong nhóm đồng hạng nếu đo thấy lợi ích | Lọc theo nguồn và điều kiện bắt buộc trước, bảo toàn nhóm ưu tiên. Không để model bổ sung ID ngoài tập |
| Lập lịch | Đề xuất trình tự hoạt động | Tính giờ, chặng, ngân sách, xung đột, dữ liệu thiếu |
| Trả lời | Diễn đạt tùy chọn khi có nhiều đánh đổi | Dựng dữ kiện và URL, kiểm từng khẳng định, có mẫu trả lời an toàn khi lỗi |
| Lưu | Không có công cụ ghi trực tiếp | Kiểm tra, xin duyệt, ghi một lần, Undo, chốt thủ công |

Ví dụ “mệt, bỏ bớt chỗ đi bộ nhiều, tối vẫn ăn như cũ” cho phép so chặng và đề xuất giảm đi bộ. Chưa rõ giới hạn sức đi bộ và có thể có nhiều chặng. Hỏi chặng hoặc số phút tối đa trước khi xóa. Mỗi lần thêm luật cần chứng minh đó là bất biến nghiệp vụ dùng lại được. Tránh thêm một regex chỉ để qua E01.

## 4. Explore, Discovery và Google Places

**Giả thuyết cần thử** là thêm địa điểm sẽ tăng số chuyến khả thi. Tách phễu thành số truy vấn hiểu đúng, có ứng viên cùng nhánh, có chứng cứ, vừa lịch và được chọn. Khi không có kết quả, ghi mã nguyên nhân như chưa hiểu, thiếu nhánh, thiếu giờ, thiếu giá trọn lượt, thiếu quyền, quá xa, xung đột. Chỉ đẩy sang Discovery phần thiếu dữ liệu dưới dạng nhu cầu tổng hợp đã lọc. Không gửi lịch hay câu chat riêng tư.

- Kho NonLa tiếp tục chứa các nhánh và chứng cứ được phép dùng theo mục đích. Ưu tiên nhóm thiếu gây mất nhiều chuyến. Đo thêm bao nhiêu yêu cầu có ít nhất hai phương án khả thi sau mỗi đợt bổ sung. Mở rộng theo khu vực và nhu cầu, thay vì lấy số lượng thẻ làm đích duy nhất.
- Giữ Leaflet/OSM. Theo [điều khoản riêng của Google, mục 15 và 16](https://cloud.google.com/maps-platform/terms/maps-service-terms), Places API thông thường có hạn chế khi dùng cùng bản đồ ngoài Google. Places UI Kit có ngoại lệ cho bản đồ này. Kiểm lại điều khoản theo vùng thanh toán và hợp đồng trước khi thử. Không mặc định tách một panel là đủ với API thường.
- [Chính sách lưu trữ](https://developers.google.com/maps/documentation/places/web-service/policies) cho phép lưu Place ID theo ngoại lệ. Giữ ID bên ngoài riêng với Branch ID và Visit ID. Chỉ ánh xạ khi khớp đúng cơ sở, cho phép hết hiệu lực. Không sao chép đánh giá, ảnh hoặc giờ vào kho, prompt, embedding hay bộ đánh giá. Xem [điều khoản chung §3.2.3](https://cloud.google.com/maps-platform/terms). Dùng nguồn khác có quyền phù hợp nếu muốn AI truy hồi lâu dài.
- Chỉ sau phê duyệt ngoại lệ, đề xuất thử UI Kit theo yêu cầu bấm ở 5 nhánh đã xác định, tối đa 50 lần khởi tạo tính cả mở lại. Giữ ghi công và liên kết, không tải sẵn, khóa hạn mức và có nút tắt. Lỗi hoặc nghi sai nhánh thì quay về dữ liệu NonLa. So tỷ lệ chọn được nơi, độ tin cậy, độ trễ và chi phí với giao diện hiện tại. Không thử nếu mục đích duy nhất là nạp kho cho model.
- Không dùng Google API trong đợt thiết kế này. Chưa xác định chi phí Google hoặc quyền khai thác riêng cho NonLa. Thử nghiệm Google độc lập với sổ OpenAI.

## 5. Chọn cấu hình model bằng thử nghiệm có đối chứng

Giữ Demo mặc định, Medium là dự phòng mức suy luận khi chọn OpenAI. Chưa tăng token. Tách lỗi routing trước model, thiếu context, provider, hết token, sai schema, sai nghĩa, validator loại đúng, sai liên kết, mô phỏng, chính sách và trả lời. Với các bản bị từ chối, chấm mù cả trước và sau validator trên dữ liệu được phép giữ. Nếu lọc mất bằng chứng, ghi chưa chấm. Fallback thành công vẫn là thất bại riêng của model.

1. Chạy Local và mock trước. Cố định bản mã, dữ liệu, câu, context, nhãn, phạm vi, ngưỡng và cách dừng. So riêng bài phân tích một lượt với bài hội thoại tự do nhiều lượt.
2. Sau duyệt riêng, so V1 và schema mới ở Low/900 cùng model và tập yêu cầu. Đây là thay đổi cả schema lẫn hướng dẫn. Chưa thể quy kết cho từng phần nếu chưa thử tách.
3. Với cùng hợp đồng tốt hơn, so Low/900 và Medium/900. Chỉ khi có lỗi cắt cụt mới thử Medium/1600 so với Medium/900 trên tập khóa trước, gồm cả ca không bị cắt. Không tăng suy luận và trần trong cùng phép so. Đánh giá ranking riêng ở nơi có nhiều ứng viên tương đương.
4. Đề xuất một vòng thăm dò 8 đầu vào ghép cặp, 16 lần gọi, retry 0, chưa được duyệt. Chưa đưa con số này thành cấu hình chạy. Kiểm lại giá, mức giữ chỗ nguyên tử mỗi lần, trần riêng và 45 USD chung trước khi xin duyệt. Tính lại khi thay token. Giữ phí chưa rõ. Dừng khi sai quyền, không đối soát được hoặc không đủ giữ chỗ. Không dùng kết quả 8 cặp để chọn mặc định phát hành.
5. So số thắng/hòa/thua theo cùng hành trình, p50/p95 và phí gồm mọi lần gửi chia số chuyến hoàn tất. Nếu không hoàn tất chuyến nào thì báo không xác định. Chỉ đổi mặc định khi có cải thiện lặp lại trên mẫu người khác, đạt an toàn và chấp nhận được về phí và thời gian. Nếu hòa, ưu tiên đường đơn giản có ít lần gọi hơn.

## 6. Bộ đánh giá và trình tự triển khai

Đọc [rubric](../scripts/w3/semantic/rubric.md). Dùng Node 22.17.1, npm 10.9.2. Lệnh probe cần Playwright cho Node và Chrome như [bộ trước](../scripts/w3/journeys/README.md). Probe chỉ chạy 10 ca dễ. Replay thử cả 40 hành trình ở localhost, dừng khi sai trạng thái được bảo vệ và in phản hồi để đối chiếu. Exit 0 của replay chỉ cho biết kiểm tra kỹ thuật đã chạy xong. Phải chấm nội dung theo rubric.

```sh
node --test test/w3-semantic.test.js
node scripts/w3/semantic/score.mjs
CHROME_CHANNEL=chrome node scripts/w3/semantic/probe.mjs
CHROME_CHANNEL=chrome node scripts/w3/semantic/replay.mjs shadow
CHROME_CHANNEL=chrome node scripts/w3/semantic/replay.mjs variants
CHROME_CHANNEL=chrome node scripts/w3/semantic/replay.mjs setup 390
CHROME_CHANNEL=chrome node scripts/w3/semantic/replay.mjs all 1440
CHROME_CHANNEL=chrome node scripts/w3/semantic/replay.mjs all 390
node scripts/w3/semantic/score.mjs --template > /private/tmp/nonla-observations.json
node scripts/w3/semantic/score.mjs /private/tmp/nonla-observations.json
```

Điền quan sát trước lệnh cuối, mỗi lần chạy dùng tệp mới ngoài Git. Tệp trống phải bị chặn. Tách kết quả thực địa, mock và Demo. Tử số/mẫu số theo tầng gồm route đúng, intent đúng, vai trò và ID chính xác, nguồn có căn cứ, URL đúng nhánh, đề xuất đúng, ghi đúng một lần, Undo sau reload. F1 điều kiện so từng bộ (thao tác, đích, trường, giá trị, đơn vị, phạm vi, độ mạnh). Giá trị sai tính cả thừa và thiếu. Tính 2TP/(2TP+FP+FN). Báo riêng từng trường, precision và recall. Phần này cần gắn nhãn thành phần riêng, chưa nằm trong score.mjs.

Giữ mục tiêu Notion ≥95% từng chỉ số intent, tham chiếu và nguồn, ≥90% hoàn thành, 100% URL đúng nhánh, không sai quyền hoặc bịa nguồn. Bộ chấm hành trình chỉ sàng lọc trước bước đó. Chạy hồi quy 32 và 30 ca cũ. Đã [phát lại 150 câu lịch sử](../scripts/w3/round2/RESULTS.md) với mock ở hai chế độ. Chưa đủ nhãn để tính lại điểm cũ. Không tính hai kích thước màn hình là hai mẫu độc lập.

**Tiếp theo.** Giữ công cụ đọc và mô phỏng. Mở rộng kiểm tra ràng buộc của parser mới bằng câu do người khác tự diễn đạt. Kiểm riêng việc chuyển ràng buộc từng ngày sang bộ xếp lịch sau duyệt. Chỉ sau khi qua cổng an toàn mới xin duyệt pilot thật. Dừng nhánh mới bằng cách giữ nguyên V1 và loại bỏ adapter thử, không di chuyển dữ liệu người dùng.
