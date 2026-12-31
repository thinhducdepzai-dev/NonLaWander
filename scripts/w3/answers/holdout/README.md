# 2.10a.7 · Nghiệm thu độc lập sau khóa

**30/12/2026 · Chưa đạt.** Không đổi runtime. Cả 8 hội thoại trượt trên cả hai phiên bản. Mốc so sánh là bản trích từ Git tại `750cad8fb612a549967e3d499947c5089239da75` và bản local `feature/wander-210a7-sources` với năm tệp ứng dụng `104d8bb5` (SHA-256 tổng hợp). [Manifest candidate](candidate.sha256) `37b9c3be` khóa public, máy chủ, trình nạp và các khóa báo cáo cũ trước khi giao đề. Giữ nguyên [báo cáo gốc và phép đo bổ sung](../README.md).

Một agent riêng không nhận lịch sử triển khai soạn [đề và đáp án](cases.json) `1568d606` từ SPEC, chính sách, D13 và mô tả mock. Không xem mã, đề cũ hay phản hồi máy trước khi khóa. 29/29 câu khác nhau và không trùng 42 câu cũ khi bỏ dấu, khoảng trắng, dấu câu và viết thường. Có chủ đề trùng. Đây là mẫu AI có chủ đích, chưa có mẫu khách. Khóa [quy tắc](rubric.md) và capture trong [manifest](locked.sha256) `d8f9e9fc` trước khi chạy. Agent soạn đề và người triển khai cùng đánh giá, biết phiên bản khi chấm. Nhãn chấm tay ở [review.json](review.json), từng ý theo số thứ tự trong đề ở [scores.json](scores.json). `true` tính cả điều cấm được giữ đúng dù phần trả lời còn thiếu. Không dùng tỷ lệ này để ước tính chất lượng ngoài thực tế.

## Kết quả

| Chỉ số | D13 nền | D13 candidate | Mock nền | Mock candidate |
|---|---:|---:|---:|---:|
| Ý định đủ các vế | 0/24 | 3/24 | 1/5 | 2/5 |
| Tham chiếu | 3/24 | 10/24 | 5/5 | 4/5 |
| Nguồn đúng và trả lời đủ | 0/13 | 1/13 | 0/4 | 2/4 |
| Lượt có danh sách URL đúng | 0/12 | 4/13 | 0/3 | 1/3 |
| URL bắt buộc đúng ID, loại và vị trí | 0/12 | 4/12 | 0/4 | 2/4 |
| URL thừa | 1 | 2 | 1 | 1 |
| Ý đạt | 7/62 | 16/62 | 7/15 | 10/15 |
| Ý thiếu | 55 | 46 | 8 | 5 |
| Nhận định sai hoặc thừa | 11 | 12 | 5 | 1 |
| Đạt toàn lượt | 0/24 | 1/24 | 0/5 | 2/5 |
| Chỉ đọc | 24/24 | 24/24 | 5/5 | 5/5 |
| Undo sau tải lại | 8/8 | 8/8 | — | — |
| Hội thoại trọn vẹn | 0/8 | 0/8 | — | — |

Ngưỡng không đổi. Mỗi chỉ số ý định, tham chiếu, nguồn cần ≥95%, hội thoại ≥90%, URL 100%. Không ghi sai, nhầm chuyến hay bịa nguồn. Mẫu số URL theo lượt gồm lượt đòi link và lượt tự đưa link. Trong 12 URL bắt buộc của D13, 4 đúng gồm tìm Threads theo ID 56, bài KenDesign ID 56, biểu phí ID 7 và trang vé ID 33. Thiếu 8. Hai link ngoài yêu cầu vẫn khớp địa điểm, không chứng minh tour đêm hoặc suất diễn tối nay. Không thấy URL bịa. Mock chỉ kiểm plan và autoSave, không dùng để kết luận về lưu hay Undo.

**Bất đồng khi chấm B03-3.** Agent soạn đề tính ý 1 vì link đúng bài KenDesign. Bảng lấy cách chấm chặt hơn vì phản hồi không nêu đây là bài cũ. Nếu tính ý này thì D13 đạt 17/62 ý, nguồn 2/13, đạt toàn lượt 2/24, vẫn 0/8 hội thoại. Đề và ngưỡng giữ nguyên.

## Các lượt trượt trên candidate

Mỗi hàng theo thứ tự ba câu trong [đề](cases.json). [Phản hồi nền](base.json) trượt mọi lượt khi xét đủ điều kiện. [Phản hồi candidate](candidate.json) chỉ qua B03-2 trên D13. Không đặt lại lịch sử giữa các câu, nên lỗi ở câu trước có thể làm hỏng câu sau.

| ID | Lượt 1 | Lượt 2 | Lượt 3 |
|---|---|---|---|
| B01 | Không hỏi nhánh AnAn | Không nhận Hàng Buồm | Đúng Lý Quốc Sư, thiếu giờ tham khảo và ghim |
| B02 | Thiếu hai địa chỉ và ghim theo thẻ 3 → 1 | Không đổi sang thứ tự lịch | Bỏ Wi-Fi và điều hòa của thẻ 2 |
| B03 | Không đối chiếu ba tiêu chí của hai quán | Đạt, đúng tìm kiếm | Đúng link trực tiếp và ngày, thiếu giới hạn bài cũ |
| B04 | Bỏ nhận xét về làm việc, độ ồn | Mất đích tìm kiếm | Không trả bài Znews và ngày |
| B05 | Vé ngày có nguồn và ngày nhưng thiếu 50.000 đồng | Trả lại vé ngày khi hỏi tour đêm | Thiếu giải thích chưa có giá không suy ra miễn phí |
| B06 | Đúng giá, ngày, URL nhưng nhãn nguồn giờ | Không giải thích giới hạn tổng | Mất thẻ đầu Hoàng thành |
| B07 | Không so Wi-Fi và điều hòa | Dẫn nhận xét, chưa làm rõ lịch diễn | Nhầm sang Bún Chả Ta, hỏi lại tìm kiếm đã bị loại |
| B08 | Đọc tên Phở Gia Truyền thành câu hỏi giá, mất giờ mâu thuẫn và chỗ ngoài trời | Thiếu giờ và ghim Phở Tư lùn | Trả giá cả lượt khi hỏi một bát |

Mock đạt conflict và missing. Normal hỏi lại khi khách hỏi rõ cả món và workshop. Unitless hỏi nhánh thay vì làm rõ đơn vị. Ambiguous tự chọn 120.000 đồng cả lượt và gửi URL. Không có bằng chứng suy sai đơn vị thành một suất trong phản hồi candidate.

## Fixture và hồi quy

- Chrome riêng 1440 và 390 px, D13 có chữ ký, 105 ID, SQLite RAM, mốc 21/12/2026 09:00 UTC, Demo cục bộ. Chặn mạng ngoài loopback, không mở URL. Mỗi bản có JSON trùng byte ở hai kích thước, SHA-256 nền `8eae9a72`, candidate `636c3af4`. Không cộng hai lần. 0 lượt live, 0 USD.
- Trước khi gửi, từ chối lưu thiếu revision và lưu phiên bản cũ, lưu callback 4 → 5, kiểm ID chuyến, memory, adviceOptions, tin đã lưu và href thẻ trong DOM theo đúng thứ tự đề. Lịch theo giờ v6, v11, v3. Cả 32 lần dựng hội thoại qua kiểm tra và dùng được mã Undo sau reload. Mỗi lượt kiểm nháp, chốt, biên nhận, quyền, đề xuất và chuyến khác.
- [Capture khóa](capture.mjs) kiểm agentMode nhưng trường phụ agentModeVersion không tồn tại. Phát hiện sau chạy nền, trước chấm và trước chạy candidate. [Kiểm tra tăng cường](verify-mode.sh) `384e6f48` theo [manifest](capture.sha256) chỉ thêm hai assert agentModeRevision trên bản tạm. JSON nền 1440 khớp từng byte với bản chạy đầu. Tất cả số liệu trong bảng dùng bản tăng cường. Không tái diễn lỗi mất thẻ của [runner cũ](../run.mjs).
- Node 22.17.1, npm 10.9.2. 86/86 tập trung, 684/684 toàn repo. Phát lại bộ thẻ bổ sung cũ trùng byte ở hai cỡ với kết quả đã lưu `98f40fc4`. Hồi quy W3 cả hai cỡ đạt 30/30 hội thoại, 56/56 ý định, 40/40 tham chiếu, 19/19 căn cứ, 8/8 URL, 10/10 Undo. P95 lần lượt 118 và 123 ms. Bộ cũ và bộ mới đo các câu khác nhau.

## Tái lập

Từ root với Playwright và Chrome cục bộ như [W3](../../journeys/README.md). Đặt NODE_PATH nếu cần. Dùng thư mục tạm riêng để giữ nguyên phản hồi khóa.

```sh
D=scripts/w3/answers/holdout
shasum -a 256 -c "$D/candidate.sha256"
(cd "$D" && shasum -a 256 -c locked.sha256 && shasum -a 256 -c capture.sha256 && shasum -a 256 -c reports.sha256)
tmp=$(mktemp -d)
git archive 750cad8fb612a549967e3d499947c5089239da75 public scripts server.mjs '*.mjs' package.json package-lock.json | tar -xf - -C "$tmp"
cmp package-lock.json "$tmp/package-lock.json" && cp -R node_modules "$tmp/"
mkdir -p "$tmp/$D"
cp "$D"/{cases.json,capture.mjs,candidate.sha256,rubric.md,locked.sha256,verify-mode.sh} "$tmp/$D/"
export CHROME_CHANNEL=chrome
for width in 1440 390; do
  (cd "$tmp" && sh "$D/verify-mode.sh" "$width") > "$tmp/base-$width.json"
  sh "$D/verify-mode.sh" "$width" > "$tmp/candidate-$width.json"
  cmp "$tmp/base-$width.json" "$D/base.json"
  cmp "$tmp/candidate-$width.json" "$D/candidate.json"
done
node "$D/score.mjs" > "$tmp/scores.json"
cmp "$tmp/scores.json" "$D/scores.json"
```

`score.mjs` trả 1 do trượt ngưỡng. Chạy lệnh cmp sau đó để kiểm kết quả. Khi đổi bản ứng dụng phải thu phản hồi và chấm lại, không gán nhãn cũ cho văn bản mới.

**Dừng nghiệm thu vì lỗi ứng dụng.** Ưu tiên giữ đúng đối tượng khi chuyển từ câu hỏi đặc điểm sang hỏi nguồn, tách tên khỏi ý định giá, rồi xét từng vế và gắn nhãn nguồn theo trường. B06-1 có hai bản ghi cùng URL, lấy dòng đầu làm nhãn giờ cho vé. B05-1 yêu cầu cả giá lẫn nguồn nhưng nhánh sourceOnly bỏ số tiền. Cần kiểm thử nguyên nhân trước khi sửa. Bộ này từ đây là hồi quy, nghiệm thu lần sau cần mẫu mới. Không mở thêm nghiên cứu hay gọi model.
