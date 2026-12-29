# Kiểm thử Wander theo ảnh hưởng

Chọn nhóm sát thay đổi. Dùng Node 22.17.1, npm 10.9.2, SQLite tạm hoặc bản sao, hồ sơ trình duyệt riêng. Không nạp khóa hay sổ thật. Thay đổi tài liệu chỉ cần kiểm tra đường dẫn, tính đúng của lệnh, quy tắc liên quan và `git diff --check`.

| Thay đổi | Chạy từ Wander | Nghiệm thu |
|---|---|---|
| Lịch, lưu, mở lại | `node --test test/calendar.test.js test/trips.test.js test/library-events.test.js` | Đúng Visit ID, trùng giờ, mốc cố định, chuyến cũ và chuyến đối chứng |
| Chat và quyền | `node --test test/trip-agent.test.js test/wander-ai.test.js test/intent*.test.js` | Câu tư vấn, phủ định, chọn, ghi một lần, thử lại, sai ID, lỗi và hết lượt |
| Danh mục và quyền ghi | `node --test test/library-*.test.js` và các test `.mjs` liên quan | Nguồn đúng nhánh, giá, ghim, chặn fixture và phiên thiếu quyền |
| Gói có chữ ký | `node --test test/explore.test.js test/library-d9.test.js test/library-d11.test.js` | Gói bị sửa phải bị chặn. Kiểm lại cả cặp repo với dữ liệu được phép |
| Phạm vi rộng hoặc trước bàn giao logic lõi | `npm test` | Ghi số đạt, lỗi, bỏ qua và SHA thực tế |

## Hành trình khách

Dùng `npm run explore` khi cần gói thật. Thử 1440 và 390 px nếu ảnh hưởng tương tác. Tìm không dấu, lọc nhóm, mở bản đồ và chi tiết, kiểm tra ảnh, giấy phép và liên kết. Tạo chuyến từ Explore, thêm từ lịch, gắn vào hẹn, dời rồi hoàn tác, chốt, sửa nháp, đóng và mở lại. So Visit ID và bản chốt sau khi mô phỏng thay đổi nguồn. Dùng hồ sơ mới để kiểm tra không rò điểm mẫu. Xem [mốc D11b.1](history/index.md).

Kiểm tra chuyến một ngày, ba ngày không trọn, trên bảy ngày. Thử suất qua nửa đêm, suất trùng, thiếu giờ kết thúc, vé miễn phí và chưa rõ. Đổi số người, ngân sách và hai phường ưu tiên ở hai chuyến. Kiểm tra điểm thiếu phường và tọa độ. Tự thêm PARTIAL phải thấy giới hạn. Có trần thì tự xếp không được coi thiếu giá là miễn phí.

## Agent

Kiểm tra phản hồi chậm bằng mock, đổi chuyến và hai tab. So tiến độ với thao tác thật, biên nhận và số lần ghi. Không báo thành công khi lưu lỗi. Áp dụng cục bộ không gọi model. Thử đủ ba mức suy luận, đổi mức lúc chờ, request cũ, retry, response incomplete, thiếu usage và giữ chỗ đồng thời sát trần. So lịch trước/sau và bộ đếm từng yêu cầu.

Giữ các ca nghiệm thu chi tiết ở bản [SPEC đóng băng](history/SPEC-D11b.1.txt), dòng 132–140, 176–195 và 225–244. Dùng các ca làm đầu vào, áp dụng quyền hiện hành trong [kiến trúc](architecture.md). Tham khảo [pilot Agent](agent-pilot-2.7e.md), [rubric Intent](../scripts/intent/rubric.md) và [hiệu năng](performance-baseline-2.6.md) khi đúng việc. Lệnh live lịch sử không cấp quyền mới.

Đối chứng Intent V2 dùng `node scripts/intent/pilot.mjs --batch A` cho 24 câu đối chứng hoặc `--batch B` cho 60 câu độc lập. Mặc định mock, SQLite tạm. Chỉ đi qua parser khi cả nhãn và phân luồng thực sự cho phép. Tách batch, manifest và kiểm tra mã. Không xếp hạng, không ghi nháp, không đổi model mặc định. So validation gốc, shadow và chấm ngữ nghĩa riêng trên payload trong RAM. Chỉ lưu bản lọc. Xem giới hạn đã khóa tại bản lưu dòng 96–102. Không chạy lại pilot live theo hướng dẫn cũ.

## Khi đổi hợp đồng

Thử bộ đọc bằng `npm run library:review -- examples/library-handoff-v1.json`. Chạy replay từ Discovery theo `docs/testing.md` của repo đó. Đối chiếu cả bản ghim khi ảnh hưởng tương thích. Ghi rõ nếu thiếu checkout hoặc job bị bỏ qua. Không dùng kết quả của lệnh chỉ đọc để kết luận đã xuất bản.

## W3

- [Pilot chỉ đọc](../scripts/w3/intake/pilot/RESULTS.md) đã kết thúc ở `70fb83a`. Giữ nguyên khóa. CLI cũ sẽ từ chối runtime mới, kể cả `--offline`. Test dùng 12 hash yêu cầu chụp trước thay đổi, kiểm lại từng nội dung khi chạy transport giả. Không cấp lại lượt hay sửa khóa để chạy tiếp.
- [P0.15](../scripts/w3/intake/conflict-resolution/README.md) dùng `node --test test/intake-conflict-resolution.test.js`. Kiểm khóa và so đủ năm báo cáo theo README. Transfer và race đều phải trả 1 và khớp nội dung. Tách điểm theo cặp, lỗi nhắc sai, từ chối nhầm, kiểm chứng bổ sung và lỗi vé cũ liên tab. Mô phỏng bộ nhớ không kiểm đồng bộ trình duyệt.
- [P0.15 phiên chung](../scripts/w3/intake/conflict-resolution/revision/README.md) chạy `node --test test/intake-conflict-revision.test.js`. Tái lập 12 báo cáo cũ và ba báo cáo mới, transfer mới trả 1. Chấm cùng lượt và xen ngang, cả có và không tiền chờ. Không gộp biến thể hay coi reload mô phỏng là test trình duyệt.
- [P0.15 toàn câu](../scripts/w3/intake/conflict-resolution/whole-turn/README.md) chạy `node --test test/intake-conflict-whole-turn.test.js`. Sau 15 báo cáo trên, kiểm năm khóa, so byte development, transfer và archive (đều trả 0). Kiểm cả hai thứ tự, khi A đang hỏi tách vế và khi không xen ngang. Tách câu dừng do chưa hiểu khỏi nhận biết lời báo. Không dùng hồi quy để thay điểm transfer.
- [P0.15 hỏi hay yêu cầu](../scripts/w3/intake/conflict-resolution/boundary/README.md) chạy `node --test test/intake-conflict-boundary.test.js`. So byte hai báo cáo mới sau 18 báo cáo trước. Transfer trả 1 theo điểm nghiêm ngặt (đúng hành vi và lý do hỏi/cấm), dù đạt theo hành vi. Test tệp tạm chỉ khôi phục đầu vào chưa trả lời và chặn dùng lại vé trong mô phỏng, không kiểm đồng bộ tab thật.
- [P0.14](../scripts/w3/intake/clarification/README.md) chạy `node --test test/intake-clarification.test.js`, kiểm khóa và tái lập bốn báo cáo. Tách điểm hỏi đúng vế khỏi nhận lệnh. Bộ sau khóa trả mã 1 vì còn mâu thuẫn, phải so cả kết quả.
- [P0.13](../scripts/w3/intake/clause-validation/README.md) dùng `node --test test/intake-clause-validation.test.js`, kiểm khóa rồi phát lại baseline, run và transfer. Tách kết quả nhận đúng, dừng đúng và trượt dù được cấp trích dẫn. Không dùng điểm chẩn đoán để nghiệm thu ứng dụng.
- [P0.12](../scripts/w3/intake/contribution/README.md) chạy `node --test test/intake-contribution.test.js` và `node scripts/w3/intake/contribution/verify.mjs mock`, sau đó đổi đối số thành `local`. So tại cùng lịch sử với mock, tắt model và bằng chứng lỗi. Kiểm cả ba bộ Chrome. Chỉ phát lại P0.11 trên Git `3cb2bcf`.
- [P0.11](../scripts/w3/intake/shared/README.md) dùng `node --test test/intake-shared.test.js` và `node scripts/w3/intake/shared/replay.mjs`. Chạy đối chứng local, mock bỏ qua điều kiện và kiểm thẳng trích dẫn. So khung và cổng cả khi còn khoản chờ. Phát lại Chrome 24/40/40 theo đúng runtime và hai kích thước. Chỉ chạy trình tái lập của P0.10 ở runtime cũ.
- [P0.10](../scripts/w3/intake/boundary/README.md) khóa P0.9. Chạy `run.mjs` cho đối chứng trích dẫn, `probe.mjs` cho thử nghiệm chỉ dùng văn bản và `journeys.mjs` để kiểm khung cùng quyền chuyển ở 24/40/40 hành trình. Tách số đo bộ kiểm khỏi ứng dụng, mock và dữ liệu khách. Không có đường gọi live.
- [P0.9](../scripts/w3/intake/routing/README.md) chạy lại ba bộ Chrome và các cặp [P0.7](../scripts/w3/intake/context/README.md), [P0.8](../scripts/w3/intake/validation/README.md). Dùng `node --test test/*intake*.test.js test/agent-execution.test.js`. Tách lỗi định tuyến, trích dẫn, từ chối nhầm, sai khung và mở nút sai. `dry.mjs` chỉ dựng yêu cầu trong bộ nhớ và không có cờ live. Phiếu người thử dùng trình chấm riêng, không đưa câu khách vào Git, log hay API.
- [P0.6](../scripts/w3/intake/safety/README.md) chạy lại ba đề khóa 24/40/40 theo hai kích thước. Đối chiếu 34 lần trượt đầu tiên và kiểm riêng Undo trên bản chốt có sự kiện bằng `node --test test/intake-safety.test.js test/agent-execution.test.js`. Các lần đo lại đều là hồi quy.
- [Đánh giá nhiều lượt P0.5](../scripts/w3/intake/multiturn/README.md) khóa runtime P0.4 trước khi soạn 40 hành trình mới, 160 lượt, 10 ca đổi tab. Chạy `node --test test/w3-intake-multiturn.test.js` để kiểm bộ chấm. Không gộp với bộ 40 đối chứng P0.3.
- [Hồi quy P0.4](../scripts/w3/intake/recovery/README.md) kiểm hai khóa P0.1 và P0.3 trên runtime mới. Dùng `node --test test/intake-recovery.test.js` cho hoãn, đổi chủ thể, điều kiện và tải lại. Không sửa tệp trong hai bộ đã khóa.
- [Đối chứng P0.3](../scripts/w3/intake/contrast/README.md) khóa runtime P0.2, kiểm 20 cặp đổi và giữ, chạy riêng 40 hành trình với local và mock. Xem điểm cặp, lỗi mở nút và sai lệch trạng thái, tách chẩn đoán khỏi Chrome. Kiểm khóa và bộ chấm bằng `node --test test/w3-intake-contrast.test.js`.
- [Hồi quy P0.2](../scripts/w3/intake/regression/README.md) dùng lại bộ P0.1 trên mã ứng dụng mới. Chạy riêng hai nhánh local và mock, không chỉnh khóa gốc.
- [P0.1](../scripts/w3/intake/e2e/RESULTS.md) khóa runtime và đề trước lần đo đầu. Dùng Chrome offline local và mock cho cùng 24 hành trình ở 1440 và 390 px. Chạy `node --test test/w3-intake-e2e.test.js` để kiểm bộ chấm. Giữ riêng điểm tích hợp, điểm model và phép thử cấp trạng thái đúng giữa chừng.
- P0 kiểm đường biểu mẫu → HTTP → bản xem trước bằng `node scripts/w3/intake/structured-browser.mjs` với [Chrome và Playwright](../scripts/w3/journeys/README.md). Dùng server loopback, chặn ngoài origin và trả [fixture tự dựng](../scripts/w3/intake/structured-fixtures.mjs). Kiểm M01, H01, E06, M06, H06 ở 1440 và 390 px, tải lại và nút dùng khung. Thử cả lỗi model, phí, tham chiếu và chuyển bước bằng `node --test test/structured-intake.test.js test/w3-intake-pilot.test.js test/trip-intake.test.js test/intake-frame.test.js test/w3-intake.test.js test/w3.test.js`. Không dùng fixture để tính độ chính xác LLM.
- [12 hành trình về ngày, giờ, tiền và mô phỏng](../scripts/w3/intake/RESULTS.md) dùng cùng trình chạy với bộ giữ riêng. Kiểm logic, so trích dẫn giả lập và kiểm khóa bằng `node --test test/intake-frame.test.js test/trip-intake.test.js test/w3-tool-routing.test.js test/w3-intake.test.js`. Chạy Chrome riêng ở 1440 và 390 px theo hướng dẫn trong báo cáo. Đo bổ sung 16 câu đơn bằng `node scripts/w3/intake/probes.mjs --regression`. Giữ cả các ca trượt trong báo cáo.
- [Vòng 3 trên P0.5](../scripts/w3/round3/RESULTS.md) gồm 40 hành trình mới, 67 lượt. Kiểm khóa bằng `node --test test/w3-round3.test.js`. Chạy riêng ở 1440 và 390 px rồi so đủ các quan sát. Giữ điểm lần đầu, mọi lần sau chỉ tính hồi quy.
- [40 hành trình bốn mức](agent-recovery-design.md#6-bộ-đánh-giá-và-trình-tự-triển-khai) dùng `node scripts/w3/semantic/replay.mjs all 1440` hoặc `all 390` với Chrome và Playwright như bộ 30. Dùng `shadow` để thử riêng parser giả lập. So từng bước với rubric trước khi chạy score.mjs. Ca thiếu vẫn giữ trong mẫu số.
- [30 hành trình offline](../scripts/w3/journeys/README.md) dùng Demo và Chrome, gồm tham chiếu sau tải lại, giá và nguồn, quyền ghi, Undo, bản chốt và chuyến đối chứng. Chạy `node --test test/w3-journeys.test.js` để kiểm khóa và logic chấm. Chạy trình duyệt riêng theo hướng dẫn trong bộ đề.

- `npm run w3` dùng adapter có transport giả, SQLite tạm. `npm run w3 -- --preflight` chỉ đọc cấu hình và số dư chung trên máy Thịnh. `npm run explore:ai` mở sandbox mock ở cổng 4313. Chạy `node --test test/w3.test.js`.
- Chỉ sau duyệt riêng, chạy pilot bằng `npm run w3 -- --live --start --confirm=w3` trên checkout sạch đã commit. Khi đã có pilot, dùng `--resume` thay `--start` trên cùng SHA và sổ. Không xóa bảng hoặc khởi tạo lại. Lỗi chưa quyết toán cần đối soát trước khi tiếp tục.
- Dùng thử tương tác cần duyệt riêng, độc lập với 12 lượt pilot. `npm run explore:ai -- --live --confirm=w3-manual` cho phép tối đa 6 lượt cộng dồn, tối đa 1 USD và cùng trần 45 USD. Chọn OpenAI trong menu. Không gửi nội dung riêng tư. Dừng bằng Ctrl+C. Khi thiếu điều kiện, mở lại không có cờ live. Cả hai lệnh live lấy cấu hình từ .env.local trong checkout hoặc repo Wander chính trên Mac, không đưa khóa ra trình duyệt.
