# Kiến trúc Wander

Đọc phần liên quan đến thay đổi. [SPEC](../SPEC.md) quy định hành vi. [Tích hợp](integration.md) phân biệt ba đường nhận dữ liệu.

## Chuyến và giao dịch

`public/app.js` khôi phục route, chuyến và điểm đang thêm. `public/trips.js` tạo kho theo trình duyệt, đọc lịch cũ qua `calendarOf` và tuần tự hóa thay đổi. `public/calendar-view.js` điều phối biểu mẫu, panel và lệnh lịch. Khi chuyển chuyến hoặc rời màn hình, bỏ kết quả lưu về muộn. Dùng cùng origin và hồ sơ khi thử tải lại.

`public/calendar.js` dùng phút theo lịch dân sự Hà Nội. Tách ngày/giờ địa phương với timestamp chứng từ. `calendarCommand` kiểm tra trên bản sao, `calendarLegs` kiểm chặng và `calendarCosts` tính phần đã biết. `public/planner.js` còn phục vụ lịch theo buổi, đi bộ và chuyển đổi lịch cũ. Đừng lấy quy tắc loại trùng của bộ xếp cũ làm khóa lượt ghé. Một nơi có thể được ghé nhiều lần.

**Phiên bản và biên nhận.** Cổng ghi so phiên bản dựa trên dữ liệu ảnh hưởng đến lịch, gồm khung chuyến, các lượt ghé, mốc cố định và cấu hình tính lịch liên quan. Đổi tên chuyến giữ hiệu lực phương án. Khi phiên bản lệch, thử lại trên nháp mới nhất và kiểm tra lại các dữ kiện Explore đã dùng. Nếu tác động đổi hoặc phát sinh xung đột, giữ lựa chọn còn hợp lệ và hỏi đúng phần bị ảnh hưởng trước khi lưu. Kho chuyến tuần tự hóa bước đọc, kiểm tra và ghi với các thao tác sửa nháp của cùng chuyến, kể cả ở tab khác. Một yêu cầu lập lịch chỉ có một lần ghi thành công. Lưu nháp, biên nhận và mã hoàn tác trong cùng lần ghi. Kiểm tra mã áp dụng ổn định theo chuyến và yêu cầu trước khi thử ghi lại. Cùng mã và cùng phương án trả biên nhận đã lưu, kể cả sau tải lại. Cùng mã với nội dung khác bị từ chối. Lỗi lưu giữ nháp cũ và chưa báo thành công. Agent chỉ ghi nháp. Lịch sử hội thoại và thao tác cập nhật bản chốt có luồng riêng.

## Quyền chat

| Ý khách | Phạm vi |
|---|---|
| Hỏi, phủ định, so sánh, nếu thử, hỏi giá thẻ vừa chọn | Đọc, trả lời có căn cứ hoặc hỏi lại. Giữ lịch. |
| Từ chối đề xuất đang chờ | Thu hồi đề xuất và lựa chọn liên quan trong hội thoại. Giữ nháp, bản chốt, biên nhận và quyền Hoàn tác trước đó. |
| Xác nhận đề xuất bằng chat | Chỉ nhận lời đồng ý rõ ràng cho đề xuất đang xem. Đối chiếu phiên bản hội thoại khi ghi, cùng mã đề xuất, thao tác và phiên bản nháp. Không lấy câu chọn địa điểm làm xác nhận sửa lịch. |
| Cân nhắc phương án | Tính thử và nêu tác động. Chờ khách chọn hoặc áp dụng. |
| Hỏi thử dời một lượt rồi nhắc lại giờ vừa xem | Mô phỏng thành công lưu `movePreview` riêng theo chuyến. Nếu lời tiếp theo vừa nhắc giờ đó vừa yêu cầu dời, đối chiếu lượt chat ngay trước, phiên bản, quyền, Visit ID và giờ bắt đầu. Chỉ tạo đề xuất để duyệt. Đồng ý với giờ đơn thuần chưa đủ để sửa. |
| Đổi ý sau khi bị chặn | Phân giải lại vai trò giữ và dời từ câu mới. Nếu vị trí vượt số lượt có địa điểm, báo số lượt và hỏi lại. Không tự thay bằng lượt cuối. |
| Dời một lượt kèm lời dặn không chỉnh lượt khác | Giữ nguyên mệnh đề gốc, phân giải từng Visit ID. Nếu hiểu đủ thì chỉ mô phỏng và báo lỗi từ bộ kiểm lịch. Câu hỏi ở cuối cũng giới hạn toàn bộ thao tác ở mức xem thử. |
| Dừng chỉnh sửa rồi xem giờ | Thu hồi đề xuất đang chờ và đọc giờ từ nháp hiện tại. Nếu lời dừng đã rõ thì vẫn thu hồi khi câu hỏi sau đó chưa rõ. Không hoàn tác thay đổi đã lưu. |
| Lệnh chỉnh rõ đúng lượt hoặc đã chọn đủ trong luồng được phép | Đối chiếu quyền, danh mục, phiên bản, ràng buộc rồi ghi một lần. Giữ bản chốt. |
| Hỏi tiếp về nhiều lần ghé cùng nơi | Chỉ dùng nhóm vừa hiển thị khi xác định được một chi nhánh, các Visit ID theo giờ còn khớp, quyền và nháp còn hiệu lực. Nếu không rõ “sau” hay “sáu”, hỏi thứ tự. |
| Đổi tiêu chí khi đang xem Explore | Tìm lại theo đặc điểm có căn cứ, tách điều kiện bắt buộc và ưu tiên. Không sửa lịch. |
| Có nhiều lượt cùng tên, thiếu thông tin, tác động mới | Hỏi đúng phần vướng, giữ lựa chọn hợp lệ. Cùng tên chưa xác định Visit ID. |

Trong Hỏi ý kiến AI, khách chọn model từ danh sách ứng dụng có thể chạy. Bản local dùng Demo cục bộ hoặc model do cấu hình máy chủ bật, lưu lựa chọn theo chuyến và trở về mặc định nếu model đã lưu mất khả dụng. Dấu + nhận một tệp văn bản UTF-8 dạng .txt hoặc .md, tối đa 100 KB (100.000 byte) mỗi tin nhắn. Sau khi gửi, lịch sử giữ tên tệp và kết quả đối chiếu. Nội dung được đọc trong trình duyệt và dùng cho lần gửi đó. Demo đối chiếu tên địa điểm trong tệp với Explore. Chỉ lời nhắn của khách có thể yêu cầu sửa lịch. Nếu ghi hội thoại thất bại, bản đang soạn vẫn có thể sửa, gỡ tệp hoặc gửi lại trong phiên hiện tại. Khi gửi lệnh sửa lịch qua chat, ghi thay đổi lịch và hội thoại cùng nhau.

Với câu hỏi về sự kiện, chat liệt kê các suất giao với thời gian chuyến và liên kết chi tiết. Lệnh thêm đủ thông tin dùng cùng thao tác kiểm tra và lưu như Library. Khi còn nhiều suất cùng tên phù hợp, hỏi khách chọn giờ. Khi khách nêu nhiều tên, chat liệt kê các chương trình kèm giờ và hỏi chọn suất trước khi ghi. Câu hỏi so sánh hoặc tư vấn chỉ trả thông tin và giữ nguyên nháp.

Nếu khách nêu ngày cụ thể, chat khớp theo ngày bắt đầu của suất ở Hà Nội, kể cả khi kiểm tra ứng viên ngoài khung chuyến. Ngày, thứ và giờ đều phải khớp trước khi thêm. Các suất khác có thể xuất hiện dưới dạng liên kết để khách tự xem. Bộ lọc theo ngày của Library vẫn dựa trên phần thời gian giao nhau.

## Từ tin nhắn đến phương án

- `public/calendar-ai.js` hiển thị và điều phối theo chuyến. `public/chat-routing.js` tách luật cục bộ, hỏi lại, phân tích sâu và dự phòng. Giữ câu tiếng Việt gốc, NFC và khóa tìm riêng. Giữ tham chiếu có phiên bản, thứ tự thẻ, lượt vừa đổi, mục tiêu từng bước, nguồn và phạm vi tiền trong bản ghi chuyến. Hội thoại cũ đọc được. Hủy giải phóng lựa chọn. Hoàn tác khôi phục tham chiếu theo ID. Danh sách cũ chỉ giúp hỏi lại.
- `public/intent.js` và `wander-ai.mjs` dùng schema strict v1 mặc định khi cần phân tích. Chỉ chiếu dữ liệu cần thiết theo chuyến, tối đa 8 KiB JSON UTF-8, tối đa ba tin khách cùng yêu cầu, loại đầu vào quá dài hoặc có dấu hiệu xác thực. Kiểm schema, ngữ nghĩa, loại ID, quyền và độ mới khi trả về. V2 do backend chọn riêng trong thử nghiệm. Kết quả parser chỉ hỗ trợ hiểu, tìm hoặc hỏi rõ. Parser không cấp quyền ghi.
- `public/trip-agent.js` và `public/agent-schedule.js` chọn phạm vi công cụ. Đọc lịch và phương án khi cần, tra danh mục hiện hành, thử lịch, ghi nháp hoặc hoàn tác theo đúng mã. Ghi dấu vết quyền, kết quả và phiên bản đủ để đối chiếu, tránh dữ liệu nhạy cảm. Câu hỏi mơ hồ cần một câu hỏi tiếp có thể đổi kết quả, nhận cả lựa chọn Khác.
- Xếp hạng gửi tối đa 8 ứng viên đã lọc, khung chuyến, giờ bận, số người, tiền và phường ưu tiên. Mục tiêu 2–3 phương án khác tập ID nếu đủ, một nếu chỉ có một. Đối chiếu ID ở cả hai phía. Dựng lý do từ dữ kiện của đúng ID, bỏ trích dẫn không hợp lệ. Bộ tính lịch quyết định giờ. Bỏ phản hồi muộn, hủy hoặc sai chuyến, nháp, hội thoại.

**Dời giờ và việc phát sinh.** Agent có thể tự xê dịch khoảng 5–10 phút cho điểm đang xếp mới hoặc lượt khách đã cho phép linh hoạt, trong khung khách yêu cầu và sau khi thử xếp thành công. Nếu cần dời lượt đã có mà chưa được phép hoặc cần đổi khung đã nêu, hỏi ngay. Đưa phương án đã kiểm tra, như giữ giờ và đổi sang quán gần hơn, hoặc giữ quán và lùi giờ. Giữ các lựa chọn khác còn hợp lệ. Xếp quanh cuộc hẹn cố định hoặc việc đột xuất có giờ bắt buộc. Nếu thiếu địa điểm làm ảnh hưởng chặng sau, hỏi đúng địa điểm đó. Nếu vẫn xung đột, hỏi khách muốn đổi, bỏ hay giữ mục nào.

## Lập lịch theo câu hỏi

Trước bước chọn ngày, `trip-intake.js` lưu bản xem trước theo phiên bản. Khoản tiền chưa rõ phạm vi chỉ tồn tại dưới dạng `pendingBudget` và chưa cho dùng khung chuyến. Giữ giờ từng ngày và sở thích qua lượt hỏi lại. Khi đủ dữ kiện, khách vẫn phải chọn dùng khung rồi chọn có áp dụng các giới hạn này ở bước số người hay không.

Khi sửa giờ một ngày, [intake-frame.js](../public/intake-frame.js) tách đích, buổi, hành động, giờ, giới hạn dưới hoặc độ xấp xỉ và hướng thay đổi. `dayFrame` giữ trích dẫn. `resolveStart` đối chiếu ngày và khung giờ với bản xem trước hiện tại rồi trả vị trí và phút. Chỉ thay một phần tử trong `starts`. Giờ xấp xỉ được nêu rõ là gợi ý. Hỏi lại khi còn điều kiện chưa hiểu hoặc hướng thay đổi mâu thuẫn. Phạm vi tiền được xử lý riêng, không tự nhân mức theo ngày. Khoản mới hợp lệ thay khoản chờ cũ. Khi thay thế không rõ, không dùng một câu trả lời về thời hạn để tự chọn số tiền.

**P0 · Trích xuất cho bản xem trước.** Biểu mẫu gọi `previewTurn` sau khi đã có khung ngày. Luật cục bộ chạy trước. Chỉ xét một giờ khởi hành chính xác hoặc phạm vi của khoản đang chờ khi bản xem trước chưa thay đổi và chưa thể dùng. Backend phải công bố khả năng `intake` qua status. Nhánh này mặc định tắt. Trong chế độ OpenAI, cờ riêng `NONLA_INTAKE_PARSER=structured` cần duyệt phí trước khi bật. Demo Explore vẫn mock. Mỗi lượt mới dùng Low/900, không retry, qua sổ và hạn mức chung. Không dùng khóa pilot cũ làm quyền chạy.

Backend dựng ngữ cảnh từ câu hiện tại, số ngày và đơn vị tiền đang chờ. Không chuyển lịch sử, ID chuyến thật hay số tiền đã lưu vào prompt. [Bộ phân giải](../public/intake-parser.js) kiểm schema, trích dẫn nguyên văn không chồng lấn, từ còn lại, ngày tương đối, giờ và phạm vi tiền. Sai chỉ số ngày, thiếu căn cứ hay còn điều kiện lạ thì dùng phản hồi hỏi lại. Luôn lấy tiền, đơn vị và khung từ trạng thái cục bộ. Chỉ trả đề xuất xem trước. Trước lưu kiểm lượt gửi, nội dung, chuyến và revision, rồi kho chuyến kiểm lại revision dưới khóa trình duyệt. Vẫn cần chọn dùng khung và lựa chọn giới hạn khi lập lịch.

**P0.6 · Trạng thái và quyền chuyển bước.** `previewTurn` xử lý đề xuất cục bộ hoặc trích dẫn đã kiểm tra trước khi xét quyền. `budgetPaused` và `departurePaused` nằm ngoài khung. Đổi giờ hợp lệ vẫn cập nhật đúng ngày trong lúc treo tiền. Xác nhận tiền không tự gỡ yêu cầu hoãn giờ. Khi đổi giờ rõ ràng, kể cả nhắc lại đúng giờ cũ, chỉ giải quyết phần giờ. Lời không hiểu không cấp quyền chuyển bước.

Nếu số tiền và người chịu chi rõ, chỉ hoãn thời hạn thì giữ `state.pendingBudget` để tương thích với bản lưu và bộ chấm. Không nhân mức ngày. Khi khoản thay thế còn điều kiện, giữ nguyên toàn bộ khung trước lượt đó, đặt `needsQuote` và yêu cầu báo lại số tiền cùng đơn vị hoặc bỏ ngân sách. Nếu chỉ hoãn phạm vi của tổng cũ thì có thể xác nhận lại phạm vi. Hàm `intakeTurn` chỉ dành cho bên gọi giữ dữ liệu khung, không lưu cờ hội thoại qua lượt.

[Giao diện, kho chuyến và bước lập lịch](../public/intake-policy.js) dùng chung `usableIntake`. Chỉ các trường ngày, giờ, người, trần đã xác nhận và sở thích được phép đi tiếp. Chặn khi còn khoản chờ, điều kiện khởi hành hoặc cờ tạm dừng kể cả khi dữ liệu lưu báo `ready`. Vẫn kiểm phiên bản tại kho và khi lấy giới hạn. Việc nhập tay ngày tháng không dùng giới hạn chưa duyệt.

**P0.7 · Tham chiếu trong bản xem trước.** Sau khi nhận một giờ, `reference` lưu ngày và phút đã giải quyết, gắn với ID chuyến, phiên bản kế tiếp cùng hai biên thời gian. Chỉ lượt ngay sau được dùng ngày đó làm mốc. Tính độ lệch trước hoặc sau tại máy rồi kiểm khung. Không suy ngày từ chỉ số model. Không lấy mốc từ lượt hỏi lại hoặc từ lượng tiền đang chờ.

Khi giờ có điều kiện, `pendingDeparture` lưu chủ đề, số liên từ, ngày và phút ở máy. Nếu có một thay đổi độc lập hợp lệ về tiền hoặc ngày khác, `suspendedDeparture` có thể giữ điều kiện cho đúng một lượt nữa. Phải nhắc lại đúng ngày, phút và rút đủ điều kiện. Sau một chỉnh giờ khác, cần thêm lời xác định giờ cố định hoặc tuyên bố bỏ qua cả hai khả năng. Khi tạm gác một ngày, chỉ cho đề xuất giờ của ngày khác nếu phần gác chỉ rõ ngày đang chờ. Không lấy trích dẫn từ phần đã gác. Đề xuất mới độc lập vẫn cần kiểm mọi ràng buộc.

`budgetWait` chỉ giữ chủ đề chờ trong chuyến và phiên bản hiện tại, tối đa qua một lần chỉnh giờ và một lần hoãn tiền. Sau khi rút yêu cầu chờ, phải có khoản tiền mới đủ người chịu chi và kỳ áp dụng. Không lấy lại số cũ. Lượt ghép ngày và tiền cũng phải qua kiểm số ngày và các mệnh đề quanh khoản tiền. Các mốc này không được gửi vào prompt, không phải giới hạn lập lịch và không là biên nhận đồng ý.

**P0.8 · Kiểm thông tin theo vai trò.** Với một giờ rõ ràng và một sở thích độc lập, `departureParts` kiểm đủ chủ thể, thái độ, hành động và nhịp đi. Local và bộ kiểm trích dẫn dùng cùng phần lệnh còn lại. Động từ có thể lặp trong sở thích, nhưng phải có bằng chứng duy nhất bên trong lệnh. Chỉ phản hồi sở thích về nhịp đi, không đổi ngày khác hoặc lưu mục tiêu giả.

`validQuote` kiểm phần dẫn ngay trong mệnh đề có tiền và phần theo sau. `supportedContext` kiểm mệnh đề riêng trước và sau, kể cả khi khách hẹn xác định thời hạn sau. Đại từ sở hữu không đổi mức mỗi người thành mức nhóm. Khoản chờ chỉ nhận kỳ chung khi người chịu chi và cả khoảng khớp. Mức theo ngày đi chơi vẫn chờ tổng. Phần chưa xác minh có thể khiến hệ thống hỏi lại dù ý khách hợp lệ.

**P0.9 · Dấu tiếng Việt và người chịu chi.** Dùng chuỗi không dấu để tìm ứng viên. Khi có thể nhầm “mỗi người” với “mọi người”, “mời người” hoặc “mới người”, kiểm lại nguyên văn NFC trước khi cập nhật hoặc giải quyết khoản chờ. Nếu chỉ có “moi nguoi” thì hỏi lại. Cụm chỉ tập thể có thể xác nhận kỳ của quỹ nhóm khi có đầy đủ hành động dùng chung, đối tượng và khoảng áp dụng. “Chừa” chỉ mang vai trò hành động trong phần dẫn vào khoản tiền. “Chưa” vẫn ngăn xác nhận.

**[P0.11 · Giờ xuất phát](../scripts/w3/intake/shared/README.md).** Cả parser cục bộ và bộ kiểm trích dẫn dùng `departureAction` để gắn nơi ở với hành động, `departurePreference` để xác minh chủ thể và sở thích, `departureVeto` để giữ yêu cầu chờ. “Rời” cần nơi xuất phát xác định. Giờ đến hoặc rời lượt ghé không cấp giờ bắt đầu ngày. Mệnh đề phụ phải có đủ bằng chứng độc lập. Không lấy nhãn model làm căn cứ bỏ qua một phần yêu cầu.

Khi ngày đang có điều kiện, nhắc lại lệnh đổi giờ không đủ để rút điều kiện. Local giữ nguyên giờ và chủ đề chờ, gắn lại với phiên bản tiếp theo khi hỏi xác nhận. Bộ kiểm từ chối đề xuất cùng ngày nếu thiếu căn cứ bỏ điều kiện. Phạm vi tiền vẫn độc lập. Chỉ chuyển khung khi qua `usableIntake` và người dùng chọn. [Đối chứng P0.10](../scripts/w3/intake/boundary/README.md) và schema mệnh đề vẫn dùng riêng cho nghiên cứu offline.

**[P0.12 · Định tuyến bản xem trước](../scripts/w3/intake/contribution/README.md).** Khi luật đầu tiên chưa giải quyết, kiểm lời rút đúng chủ đề trước khi dừng vì điều kiện. Với một ngày trực tiếp, hành động khởi hành rõ và giờ cụ thể, lấy trích dẫn tại máy rồi dùng cùng `resolveIntake` và `resolveStart`. Vế dư chưa hiểu vẫn chặn. Giữ tuyến đề xuất cho tham chiếu phức tạp và nguồn xuất phát khi phù hợp. `collectiveAllocation` phân giải thời hạn phân bổ của quỹ nhóm đang chờ, không chia lại số tiền. Không cấp quyền ghi từ kết quả định tuyến.

**[P0.13 · Kiểm mệnh đề phụ](../scripts/w3/intake/clause-validation/README.md).** Chỉ chạy offline. Mỗi vế giữ trích dẫn gốc và bằng chứng theo vai trò. Kiểm đầy đủ chủ thể, thái độ, hoạt động và nhịp hoặc buổi trước khi xét giờ cụ thể ở vế chính. Hai đường phân giải phải đồng ý về ngày và phút. Từ chối ngữ cảnh đang chờ. Chỉ trả nhãn chẩn đoán, không nối vào previewTurn hay hợp đồng backend.

**[P0.14 · Hỏi lại](../scripts/w3/intake/clarification/README.md).** Thử nghiệm chỉ đọc giữ mốc ngày giờ trong một câu hỏi dùng một lần, tách khỏi khung. Khi câu trả lời đến, đối chiếu lại chuyến, phiên bản, dữ liệu và việc đã chuyển sang lịch. Lựa chọn sở thích vẫn có thể trái với điều kiện hoặc yêu cầu hủy trong lời gốc. Chưa cho dùng kết quả để sửa bản xem trước hay chuyển bước.

**[P0.15 · Xung đột ngữ nghĩa](../scripts/w3/intake/conflict-resolution/README.md).** Chỉ thử offline. So lại đề xuất với toàn câu và vai trò từng vế. Không coi lựa chọn sở thích là rút lời hủy, hoãn hay điều kiện. Tách dữ kiện đã xác minh, khoản chờ và lý do cần nói lại. Cổng mô phỏng chặn dùng cả khung ready cũ, không nối vào ứng dụng. Hai tab dùng bộ nhớ chung vẫn có thể nhắc mốc cũ nếu một tab đang hỏi ranh giới khi tab khác đổi ý. Đối chứng thu hồi vé trước phân luồng chưa chứng minh lưu được ý mới. Không tích hợp.

**[P0.15 · Phiên hội thoại chung](../scripts/w3/intake/conflict-resolution/revision/README.md).** Thử riêng revision theo chuyến: thu hồi vé và ghi ý mới trước khi phân luồng. Vé chỉ dùng một lần trên đúng ảnh chụp chuyến và chứng cứ. Nếu lượt trước chỉ thiếu dấu phân cách, kiểm nguyên chữ và phủ quyết trước khi được xem ý mới; không nhắc mốc cũ. Xác minh vai trò vế phụ từ câu nguồn, giữ tiền chờ và tiền đã xác minh riêng. Không cấp quyền, lưu bền hoặc nối trình duyệt. Transfer chưa đạt ngưỡng.

**[P0.15 · Toàn câu](../scripts/w3/intake/conflict-resolution/whole-turn/README.md).** Giữ phiên chung và kiểm phủ quyết trước khi xét riêng lời yêu cầu và nhịp sinh hoạt. Phần dẫn yêu cầu và nội dung phải ghép lại đúng nguồn. Nhịp chỉ mô tả thói quen, không cấp mốc giờ. Lời báo hay trích dẫn không đủ để xếp lịch. Lệnh trần vẫn phụ thuộc ngữ cảnh lập lịch giả định của đề. Đạt ngưỡng offline không cấp quyền ghi hoặc tích hợp.

**[P0.15 · Hỏi hay yêu cầu](../scripts/w3/intake/conflict-resolution/boundary/README.md).** Kiểm khung hỏi cùng toàn bộ mệnh đề giờ. Hỏi xác nhận chỉ đổi lý do dừng, không mở review; phủ quyết thật vẫn giữ. Lời nhờ cần xác minh người hưởng lợi và mốc, còn “khi” chỉ được coi là nhịp trong vế so sánh đầy đủ. Chưa đạt ngưỡng khi chấm cả lý do. Không có đường lưu bền hay cấp quyền mới.

[Bộ kiểm thử nghiệm](../scripts/w3/intake/routing/shadow.mjs) dùng [schema mệnh đề](../scripts/w3/intake/context/clauses.mjs) để đối chứng ngoại tuyến. Phân biệt `day` chỉ ngày khởi hành với `daily` chỉ mức mỗi ngày. `allocation` có thể trích số tiền, cả cụm người chịu chi và kỳ trong một mệnh đề. So với dữ liệu tự tính và quyết định local. Không cấp quyền chuyển, không nối schema vào ứng dụng. Tuyến model hiện hành chỉ nhận một đề xuất giờ hoặc làm rõ thời hạn của khoản đang chờ, không gửi số tiền mới.

Trong lịch đã có lượt ghé, mô phỏng theo vị trí tương đối đi qua `relativeTrial` và kiểm tra lịch hiện hành. Khi khách muốn giữ hai đầu, lượt được mô phỏng phải nằm giữa chúng. Không đưa kết quả sang đề xuất ghi.

Dùng thời gian chuyến đã chọn. Mỗi bước hiển thị một câu hỏi, tiến độ và giá trị đã có để sửa. Vibe có thể chọn nhiều mục. Câu hỏi phường dùng chung bộ chọn với mục Phường ưu tiên trong lịch nháp. Với câu mở, nhập qua + Khác và giữ các lựa chọn đã chọn. Bấm Xác nhận để đi tiếp, Quay lại để sửa, hoặc Bỏ qua ở bước tùy chọn. Tiến độ và câu trả lời lưu riêng theo chuyến, kể cả khi chuyển công cụ hoặc tải lại.

Trong bộ chọn, mở tên hoặc vùng trên bản đồ để xem chi tiết. Nút Ưu tiên phường này thêm phường, mỗi pill có thể bỏ riêng. Không ưu tiên khu vực xóa lựa chọn hiện tại. Trong câu hỏi AI, lựa chọn tự lưu như câu trả lời và chỉ Xác nhận mới sang bước kế. Trong tùy chỉnh chuyến, Xác nhận lưu lựa chọn. Lưu sở thích chỉ cập nhật chuyến đang mở, giữ nguyên cả lịch nháp lẫn bản chốt. Lựa chọn mới thay quyền ưu tiên của nhãn du lịch cũ mà vẫn giữ khả năng đọc dữ liệu cũ.

Chat và bộ lập lịch đẩy ứng viên thuộc bất kỳ phường đã chọn lên trước trong nhóm phù hợp với yêu cầu. Mỗi ứng viên gửi model có mã, tên và trạng thái phường riêng. Chỉ xếp điểm đã xác minh vào trong hoặc ngoài phường ưu tiên. Điểm thiếu căn cứ hiện “Chưa xác minh phường”. Khi chuyến không ưu tiên phường nào, phường đã xác minh được gửi dưới trạng thái trung lập. Model chọn dữ kiện theo ID ứng viên. Ứng dụng dựng lý do từ dữ kiện khớp Library và dùng dữ kiện đã biết khi trích dẫn không hợp lệ. Phương án vẫn được xem trước nếu qua bộ tính lịch. Nếu thiếu điểm phù hợp hoặc không thể xếp theo khung giờ và điều kiện lịch, có thể dùng điểm ngoài các phường ưu tiên và nêu lý do. Giờ mở cửa thường chỉ để tham khảo.

Nút cuối Xem phương án chỉ chuẩn bị phương án và hiện giờ, chặng thay đổi cùng chi phí mỗi người và cả nhóm. Xác nhận áp dụng vào nháp mới ghi. Nếu lịch đã đổi, đưa ra tác động mới và chờ một lần xác nhận khác. Đọc nháp mới nhất và kiểm tra bằng bộ tính lịch thủ công trước khi ghi. Giữ sự kiện tự tạo, ưu tiên gắn địa điểm phù hợp vào sự kiện chưa có nơi, giữ ID và giờ nếu vừa. Báo sự kiện mới, địa điểm đã gắn và nhu cầu chưa xếp được. Xác nhận lặp lại cho cùng lượt chỉ trả kết quả đã có. Có thể hoàn tác lần lập lịch vừa áp dụng. Bản chốt chỉ thay khi khách chốt lại.

Khi khách chọn Xem sự kiện hoặc nêu một suất phù hợp ở câu hỏi món và hoạt động, bộ demo xét các suất theo phường ưu tiên, khung chuyến và xung đột. Thiếu suất phù hợp thì ghi rõ lý do trong kết quả.

Desktop mở một panel bên phải tại một thời điểm. Màn hẹp trả về đúng nút đã mở công cụ. Lệnh lưu từ chat phải giữ hội thoại và lịch đồng bộ. Nếu lưu thất bại, giữ nội dung đang soạn để sửa hoặc gửi lại.

## Model và hạn mức

**Mức suy luận.** Khi chọn OpenAI trong menu model của Hỏi ý kiến AI, khách chọn Nhanh (`low`), Cân bằng (`medium`) hoặc Kỹ hơn (`high`). Lựa chọn lưu theo chuyến và khôi phục sau tải lại. Chuyến chưa có cài đặt dùng Cân bằng. Mỗi tin nhắn giữ mức đã chọn lúc gửi qua mọi lượt model và retry. Đổi mức chỉ tác động từ tin nhắn kế tiếp. Lệnh cục bộ như áp dụng phương án giữ 0 lượt model.

**Tiến độ Agent.** Dưới tin nhắn, khách có thể mở dòng trạng thái để xem các thao tác đã chạy cho lượt đó. Chat ghi nhận thao tác của bộ điều phối và kết quả lưu nháp có biên nhận. Mỗi chuyến giữ lịch sử riêng, gồm cả các lượt dùng luật cục bộ.

Tiến độ theo tripId và lượt chat, phát tại thao tác thật. Không mô phỏng bằng đồng hồ, không lộ suy luận, giải phóng ô nhập cả khi lỗi. Chọn model theo khả năng backend. Chế độ dữ liệu và model độc lập trừ sandbox Explore cố định mock.

**Giới hạn qua các lượt chờ.** Mỗi lượt xử lý đơn giản tối đa **3 lượt công cụ và 2 lượt model**. Lượt nhiều bước tối đa **8 lượt công cụ và 4 lượt model**. Mỗi lần thử lại tính vào loại lượt tương ứng. Khi chờ khách chọn hoặc trả lời, lưu `requestId`, `turnId`, lựa chọn, kết quả đã kiểm tra và phần còn thiếu theo chuyến để tiếp tục sau tải lại. Câu trả lời thực sự tiếp nối mở lượt mới trong cùng yêu cầu. Tải lại hoặc gửi lại cùng thao tác giữ bộ đếm của lượt cũ.

Phân biệt giới hạn lượt công cụ ở client với giới hạn model theo yêu cầu tại backend. Giữ nguyên mã khi tải lại hoặc gửi lặp. `public/agent-limits.js` và `wander-ai.mjs` là điểm kiểm tra. Parser và xếp hạng cùng tính lượt. Một câu tiếp nối có turnId mới vẫn chịu giới hạn model của requestId. Backend thường có thể thử lại một lần với lỗi tạm thời. Pilot có thể tắt retry riêng.

Backend kiểm tra mức được phép của model cấu hình trước khi giữ chỗ rồi gửi `reasoning.effort` sang Responses API. Request đời cũ thiếu trường tiếp tục dùng mặc định của model. Cả ba mức dùng cùng giới hạn 900 token đầu ra, gồm token suy luận, và cùng mức giữ chỗ 0,606075 USD/lượt. Khi phản hồi chưa hoàn tất do hết token, ghi usage vào sổ nếu có và dùng luật cục bộ.

Đây là cấu hình snapshot `gpt-5.4-mini-2026-03-17` tại mốc D11b.1. Kiểm lại mã và giá trước phép đo mới. Dùng sổ SQLite chung cho hai repo, đơn vị phần triệu USD. Trong giao dịch trước dispatch, kiểm hành động, lượt, phần đã quyết toán, giữ chỗ và phí chưa rõ trong trần 45 USD cùng hạn mức con. Quyết toán một lần khi có usage. Không mặc định lỗi HTTP miễn phí. Tách mock và live. Khóa ở backend. Không dùng `.env.local` thật để thử.

## Điều phối và quyền sửa nháp

| Thao tác | Đầu vào → kết quả | Chặn hoặc phục hồi | Quyền |
|---|---|---|---|
| Đọc | tripId, lịch, ngữ cảnh → phiên bản, Visit ID, lựa chọn theo thứ tự | Sai chuyến, tham chiếu cũ hoặc trùng tên thì chọn lại | Đọc |
| Tìm | Câu NFC, tiêu chí bắt buộc, ưu tiên, loại trừ → ID từ Explore | Không khớp thì hỏi điều kiện muốn đổi. Không tự bỏ tiêu chí | Đọc |
| Tra cứu | ID đã chọn, loại thông tin → dữ kiện và nguồn cùng chi nhánh | Thiếu giá hoặc nguồn thì nêu phần chưa biết | Đọc |
| Thử lịch | Lệnh hoặc các bước đề xuất → thời gian, chặng, chi phí và tác động | Xung đột, giờ cố định, thiếu căn cứ để kiểm ngân sách thì dừng, hỏi lại | Đọc |
| Áp dụng | Đề xuất đã xác nhận hoặc lệnh đơn trực tiếp, phiên bản, nguồn → lịch và biên nhận | Đọc lại trong khóa. Quyền, lịch hoặc dữ kiện đổi thì yêu cầu kiểm tra lại | Một lần vào nháp |
| Hoàn tác | ID thay đổi gần nhất, quyền hiện tại → lịch trước đó và biên nhận hoàn tác | ID cũ hoặc lịch đã khác thì dừng | Nháp hiện tại |

Trong chat, phân luồng cục bộ ưu tiên lệnh có ID, lựa chọn, hủy và Hoàn tác. Với Explore, truy vấn rõ dùng chung bộ truy xuất. Có thể xếp hạng shortlist bằng model đã chọn. Với câu khó, khi có model dùng parser đã kiểm tra, không đưa ý định từ model thẳng vào lệnh ghi. Sai schema, lỗi mạng hoặc hết lượt thì báo giới hạn, dùng luật an toàn hoặc hỏi lại. Không thêm vòng gọi model trong bộ điều phối. Các bước hỏi thêm về lượt ghé, giờ và hoạt động buổi chiều dùng lựa chọn hoặc nhập tự do. Khi không có dữ kiện thay thế, giữ nháp.

`public/agent-execution.js` tách quyền khỏi Web Locks và khả năng tạo phương án của Agent. Khi gửi, giữ mã yêu cầu, chuyến, chế độ, số lần đổi chế độ, phiên bản lịch và ID hoàn tác. Khi xác nhận, so khớp đề xuất đang lưu và thao tác thực tế. Kiểm tra lại sau khi đọc danh mục. Đổi quyền thu hồi đề xuất. Không tự chuyển đề xuất cũ sang nháp mới. Lệnh lặp không thay đổi giờ không sinh biên nhận mới. Lập lịch cùng AI và thao tác tay giữ quy trình xác nhận riêng.

Trong Explore, `exploreIntent` phân biệt tìm thẻ với yêu cầu thử lịch. Với tìm kiếm đơn thuần, Agent dừng sau tìm và xếp hạng, giữ thứ tự thẻ và dấu vết dữ kiện. Khi áp dụng thẻ, thử lại đúng ID trên danh mục và nháp mới nhất rồi đi qua cùng lệnh ghi. Khi còn nhiều thẻ chưa chọn, hỏi lại. Với khung tự do, thử thêm mốc mở cửa và thời điểm đủ thời gian đi bộ. Mỗi mốc vẫn phải qua lệnh lịch. Không áp dụng các mốc bổ sung cho giờ chính xác hoặc giờ đã chọn.

Khi tìm theo nhiều đặc điểm, `explore-retrieval.js` kiểm từng điều kiện bắt buộc trên cùng chi nhánh. Tên quán không thay cho bằng chứng về đặc điểm. Thứ tự thẻ đã hiển thị chỉ dùng để phân giải câu hỏi tiếp theo. Khi khách hỏi thử một giờ cụ thể, `trip-agent.js` cần một thẻ duy nhất hoặc thẻ đã chọn, kiểm lại dữ kiện và mô phỏng đúng giờ. Kết quả `trialOnly` không sinh đề xuất ghi, kể cả khi còn chỗ. Muốn thêm vào nháp sau đó, khách cần nêu rõ địa điểm và giờ.

Khi hỏi giờ trên nháp, “giữa” cần một lượt chính giữa duy nhất, “áp chót” cần ít nhất hai lượt. Tính trên các lượt gắn địa điểm theo giờ, kể cả khi trùng chi nhánh. Hỏi lại nếu số lượt khách nêu không khớp hoặc chưa rõ danh sách. Các vị trí tương đối này chỉ dùng để đọc. Đếm lượt thiếu giá trọn lượt bằng `calendarCosts` sau khi đọc lại danh mục.

Yêu cầu thử dời theo vị trí tương đối dùng cùng thứ tự để mô phỏng trên bản sao. Chỉ nhận một giờ chính xác và một đích duy nhất. Nếu khách bảo vệ hai đầu lịch, hai lượt đó vẫn được tính khi xác định vị trí nhưng không thể là đích dời. Dừng khi có nhiều danh sách, còn yêu cầu chờ, đích cố định hoặc mệnh đề chưa hiểu. Kết quả chỉ để xem, kể cả trong chế độ tự áp dụng.

Khi mô phỏng, hai đích nối trực tiếp bằng “và” có thể dùng chung động từ giữ. Kiểm lại từng đoạn trong câu gốc và từng Visit ID. Không suy ra lệnh dời hay xóa từ đích đứng riêng. Lời đổi ý đi kèm một yêu cầu phủ định rõ ràng dừng yêu cầu đang chờ và giữ nguyên nháp.

### Chọn công cụ khi câu có nhiều cách hiểu

- Giữ câu gốc bên cạnh khóa tìm kiếm đã bỏ dấu. Phân biệt từ đệm với tên đặc điểm, số lượng với giờ, và câu giới thiệu bối cảnh với điều kiện cần kiểm. Khi tìm mới sau khi bỏ một bộ lọc, phải có ngữ cảnh duyệt thẻ và một yêu cầu tìm đầy đủ. Nếu còn điều kiện bắt buộc chưa có bằng chứng thì giữ kết quả rỗng.
- Xác định tập tham chiếu trước khi tính thứ tự. Giá lượt ăn uống dùng các lượt thuộc nhóm ăn uống. Một lần ghé lặp dùng danh sách Visit ID vừa hiển thị còn đúng phiên bản. Nếu thứ tự nhóm khác thứ tự toàn lịch, chặn bộ chỉnh sửa cũ chỉ biết toàn lịch. Không dùng thứ tự thẻ để dời lượt.
- Nếu thiếu giờ, lưu đích cùng phiên bản nháp và kiểm lại ở lượt trả lời. Lệnh mới có giờ viết cách, lệnh có nhiều đích giữ và lệnh theo lần ghé lặp đều cần duyệt. Chỉ một đích được dời. Đề xuất phải qua mô phỏng, kiểm xung đột và kiểm lại khi duyệt.
- Ở nhánh dự phòng Demo, yêu cầu về lịch hoặc dữ kiện còn thiếu đích dẫn tới câu hỏi làm rõ. Tìm kiếm tự do cần dấu hiệu tìm nơi, tên chi nhánh hoặc đặc điểm trong danh mục. Khi truy lỗi, đối chiếu cả `routing`, `analysis.semantic`, `steps`, lệnh chờ và biên nhận. Một câu trả lời giống nhau có thể xuất phát từ nhiều đường xử lý.
