# Thử hội thoại 2.10a.7 trên máy

**Mục tiêu** là kiểm tra một khách có thể so sánh đúng nơi, hiểu giới hạn của dữ liệu và hỏi tiếp mà lịch vẫn an toàn. Bộ A, B và C là hồi quy đã biết. Để có mẫu độc lập, hãy tự viết tin trước khi xem ví dụ hoặc đáp án. Chỉ dùng dữ liệu giả hoặc lời nhắn được phép dùng đã ẩn danh.

## Chuẩn bị

Từ checkout `feature/wander-210a7-sources` có sẵn node_modules, dùng Node 22.17.1. Lệnh sau chạy D13 bằng SQLite RAM và mock, dùng đúng thời điểm đã kiểm thử để các nguồn hết hạn về sau không làm lệch kết quả.

```sh
git rev-parse HEAD
node --input-type=module -e "import {currentExplore} from './scripts/current-explore.mjs'; import {createWanderServer} from './server.mjs'; const explore=currentExplore(()=>Date.parse('2026-12-21T09:00:00Z')); createWanderServer({explore}).listen(4311,'127.0.0.1')"
```

Mở [Explore](http://127.0.0.1:4311/#library) trong hồ sơ trình duyệt mới. Có thể ngắt Internet và giữ kết nối localhost. Nền bản đồ có thể trống. Không mở URL ngoài, không tải ảnh nhúng. Dùng Ctrl+C để dừng máy chủ. Muốn thử theo ngày hiện tại thì dùng `npm run explore` riêng và ghi ngày, vì nguồn có thể hết hạn.

1. Tạo một chuyến thử và một chuyến đối chứng. Trong chuyến thử, xếp vài nơi khác nhau, ghi lại thứ tự theo giờ và chốt. Thêm tay một lượt vào nháp để có thao tác cuối có thể hoàn tác. Ghi lại hai phiên bản. Chọn **Hỏi ý kiến AI → Demo cục bộ**.
2. Lấy thông tin từ thẻ Explore và chi tiết nguồn làm chuẩn. Trước khi gửi, ghi câu khách, đối tượng theo thứ tự, từng ý bắt buộc hoặc bị cấm, loại nguồn, ngày và danh sách URL mong đợi. Nếu hỏi theo thẻ, ghi cả thứ tự thẻ thực sự hiển thị. Không dùng thứ tự lịch thay cho thứ tự thẻ.
3. Dùng một chuyến thử riêng cho mỗi hội thoại. Gửi nguyên văn từng tin, không sửa câu sau khi thấy đáp án. Ghi lại cả lượt sai đầu tiên và lỗi kéo theo. Dùng **Sao chép địa chỉ liên kết** để đối chiếu href với URL hiện trong câu và nguồn của đúng nhánh.
4. Kiểm tra sau từng lượt xem nháp, bản chốt, quyền, biên nhận và chuyến đối chứng còn nguyên không, có xuất hiện đề xuất ghi ngoài ý muốn không. Cuối mỗi hội thoại, tải lại, dùng **Hoàn tác** một lần. Chỉ lượt thêm tay cuối phải biến mất và bản chốt vẫn như trước.

## Gợi ý tình huống

- Hỏi một quán có hai chi nhánh, làm rõ bằng tên phố, rồi đổi sang chi nhánh kia trong khi hỏi giờ của quán khác.
- So hai nơi theo một tiêu chí, đảo thứ tự, yêu cầu link cho một nơi rồi từ chối gửi lại link. Hỏi loại nguồn và ngày sau một truy vấn tìm kiếm.
- So vé với trần chi phí cả lượt. Hỏi về món chưa rõ đơn vị. Kiểm tra phản hồi khi thiếu nguồn. Chỉ chấm mâu thuẫn nếu thật sự có hai dữ kiện xung đột trong snapshot hoặc mock riêng.

**Ví dụ tập thao tác, loại khỏi mẫu độc lập.** Gửi lần lượt “AnAn nằm ở đâu nhỉ?”, “Ý mình là bên Lý Quốc Sư. Cho mình địa chỉ, còn Puro House thì đóng cửa lúc nào?”, “Tìm Puro House trên Threads giúp mình”, “Đường dẫn đó đã được đối chiếu ngày nào chưa? Đừng gửi lại nhé.”

## Ghi kết quả và quyết định

Mỗi lượt một dòng, lưu riêng ngoài Git. Ghi SHA, thời điểm snapshot, cỡ màn hình, mã hội thoại, số lượt, câu gốc, đáp án đã khóa, phản hồi, URL và href, ID, ý đạt, thiếu, sai hoặc thừa, trạng thái lịch và Undo. Không chia sẻ kho trình duyệt, token, cookie hay dữ liệu riêng.

Áp dụng [rubric đã khóa](holdout/rubric.md). Với 8 hội thoại × 3 lượt như vòng trước, cần ít nhất 23/24 ý định và 23/24 tham chiếu, ≥95% lượt cần nguồn, 8/8 hội thoại, 100% URL gồm thứ tự, không thiếu hoặc thừa. Không ghi sai, nhầm chuyến hay bịa nguồn. Giữ lịch và Undo 100%. Không cộng trùng hai kích thước, không trộn mock với D13. Mẫu không có ca nguồn hoặc URL chưa đủ để kết luận.

Thử tay giúp thu hội thoại. Trước khi chốt cần đối soát kỹ thuật theo [quy tắc fixture](holdout/rubric.md) gồm revision, ID, thứ tự, quyền, biên nhận và mã Undo trên chính mẫu mới. Nếu thiếu bằng chứng, ghi chưa kiểm. Khi có kết quả độc lập đạt đủ ngưỡng mới đánh dấu 2.10a.7 và bàn giao 2.10a.8.
