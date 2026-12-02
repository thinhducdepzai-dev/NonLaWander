# Bàn giao ứng viên địa điểm · v1

Pipeline xuất một tệp JSON UTF-8 với cấu trúc dưới đây. Tệp [ví dụ](../examples/library-handoff-v1.json) gồm một mục có nguồn thật trong repo và các mục ghi `fixture: true` để thử lệnh.

```sh
npm run library:review -- examples/library-handoff-v1.json
```

Lệnh in Markdown ra stdout theo thứ tự ứng viên và nguồn trong tệp, dùng dữ liệu Library hiện có để đối chiếu. Lệnh chỉ đọc tệp cục bộ, không mở URL và không ghi dữ liệu. Lỗi cấu trúc, mã trùng và phiên bản chưa hỗ trợ được báo qua stderr với mã thoát 1.

## Cấu trúc

| Trường cấp lô | Kiểu | Ý nghĩa |
|---|---|---|
| `version` | Bắt buộc, số `1` | Phiên bản định dạng |
| `candidates` | Bắt buộc, mảng | Một ứng viên cho mỗi nơi hoặc chi nhánh mà pipeline có thể phân biệt. Dùng `[]` nếu lô trống. |

| Trường ứng viên | Kiểu | Ý nghĩa |
|---|---|---|
| `id` | Bắt buộc, chuỗi chữ thường ASCII và số, có thể phân tách bằng `-`, `_`, `.`, `:` | Mã nguồn ổn định. Giữ mã khi sửa thông tin qua các lần giao. Mỗi mã chỉ xuất hiện một lần trong lô. Mã Library được đối chiếu riêng. |
| `name` | Bắt buộc, văn bản | Tên địa điểm hoặc tên thương hiệu nếu nguồn chỉ nhắc thương hiệu |
| `sources` | Bắt buộc, mảng có ít nhất một nguồn | Mục đầu là link thông tin trong bảng tóm tắt. Tất cả nguồn được liệt kê ở phần đối chiếu. |
| `topicEvidence` | Tùy chọn, mảng | Bằng chứng món, hoạt động hoặc vibe của chi nhánh này, theo phần dưới |
| `branch` | Tùy chọn, văn bản | Tên chi nhánh do nguồn nêu. Bỏ trường này khi nguồn chỉ nhắc thương hiệu. |
| `address` | Tùy chọn, văn bản | Địa chỉ của nơi cụ thể. Giữ nguyên số nhà, phố và phần hành chính mà nguồn cung cấp. |
| `pricePerPersonVnd` | Tùy chọn, số nguyên không âm | Chi phí cho cả lượt ghé tính theo người, đơn vị ₫. `0` là miễn phí. Giá một món có thể ghi trong `sources[].note` để người duyệt tham khảo. |
| `coordinates` | Tùy chọn, `{ "lat": số, "lon": số }` | Tọa độ WGS84, vĩ độ từ −90 đến 90, kinh độ từ −180 đến 180 |
| `image` | Tùy chọn, đối tượng | Thông tin ảnh theo phần dưới |
| `fixture` | Tùy chọn, boolean | `true` ghi rõ ứng viên là dữ liệu thử. Chỉ dùng cho ví dụ hoặc kiểm thử. |

Bỏ hẳn trường tùy chọn khi thiếu dữ liệu. Trường văn bản phải có nội dung trên một dòng. URL phải là HTTP(S), dùng mã hóa URL cho ký tự như khoảng trắng hoặc `|`, và không chứa thông tin đăng nhập. Các khóa mở rộng chưa được định nghĩa sẽ được bỏ qua.

## Nguồn và quyền dùng ảnh

- `sources[]` có `url` và `supports` bắt buộc. `supports` là danh sách các trường có giá trị mà nguồn hỗ trợ, chọn từ `name`, `branch`, `address`, `pricePerPersonVnd`, `coordinates`. Mỗi trường chỉ liệt kê một lần trong một nguồn. Có thể thêm `title`, `checkedOn` theo `YYYY-MM-DD` và `note` để chỉ vị trí hoặc giới hạn của bằng chứng. Chỉ đánh dấu `branch` khi nguồn xác định được chi nhánh. Nguồn chỉ xác minh địa chỉ dùng `"supports": ["address"]`.
- `image.referenceUrl` là URL ảnh hoặc trang chứa ảnh. Có URL này là đủ để bàn giao ảnh tham khảo.
- `image.displayPermission` chỉ cung cấp khi có căn cứ về quyền hiển thị. Ghi `basis` với giá trị `license`, `permission` hoặc `owned`, cùng `evidenceUrl` dẫn tới bằng chứng cho đúng ảnh. `license` là tên giấy phép, bắt buộc với `basis: "license"`. Ghi `author` và các điều kiện trong `note` khi cần ghi công hoặc tuân thủ điều khoản. Mục có bằng chứng vẫn chờ người duyệt kiểm tra và quyết định dùng ảnh.

## Bằng chứng món, hoạt động và vibe · 2.1a

Ứng viên có bằng chứng cần nguồn hỗ trợ tên và địa chỉ cụ thể trong `sources`. Mỗi phần tử của `topicEvidence` gồm:

| Trường | Giá trị |
|---|---|
| `kind` | `topic` cho món hoặc hoạt động. `vibe` cho mô tả không gian hoặc trải nghiệm. |
| `label` | Tên món, hoạt động hoặc cụm vibe dùng để tìm, tối đa 160 ký tự |
| `basis` | Với `topic`: `offer` khi nguồn xác nhận tại chi nhánh, `review` khi review nhắc tại chi nhánh, `roundup` khi bài tổng hợp theo món có mục riêng ghi quán và địa chỉ. Với `vibe`: `description` khi nguồn mô tả ở đúng chi nhánh. |
| `sourceUrl` | URL HTTP(S) của chính nguồn hỗ trợ bằng chứng. Có thể là URL riêng nếu nguồn chỉ xác nhận món hoặc vibe. |
| `quote` | Trích đoạn một dòng, tối đa 320 ký tự. Bắt buộc với vibe. Với bài tổng hợp, có thể ghi trích đoạn xác định mục và chi nhánh. |
| `checkedOn` | Tùy chọn, ngày kiểm tra theo `YYYY-MM-DD` |

Ví dụ từ fixture:

```json
{
  "kind": "vibe",
  "label": "yên tĩnh để đọc sách",
  "basis": "description",
  "sourceUrl": "https://example.invalid/doc-sach",
  "quote": "Không gian yên tĩnh, có góc đọc sách."
}
```

Chỉ xuất bằng chứng đã qua đối chiếu đúng chi nhánh. Snippet, menu chung và link thương hiệu giữ ở phần tham khảo. Giữ nguyên `version: 1` và danh sách trường trong `sources[].supports`. Lô cũ có thể bỏ `topicEvidence`. Wander dùng trường này sau khi admin duyệt và giữ `sources[].note` để đọc. Nếu địa điểm đích đã có địa chỉ, bước ghép bằng chứng kiểm tra địa chỉ sau chuẩn hóa. Nhập lại cùng ứng viên giữ ID và gộp bằng chứng theo chủ đề, loại căn cứ và URL.

## Đối chiếu giá giữa các lô · 2.1b

JSON v1 vẫn bàn giao một `pricePerPersonVnd` và đánh dấu các nguồn hỗ trợ mức đó trong `sources[].supports`. Khi duyệt, Wander lưu riêng mức giá, URL và ngày đối chiếu của từng nguồn. Một URL có thể có các mức khác nhau qua từng lô. Nhập lại cùng mức giá và URL giữ một bằng chứng, ưu tiên ngày đối chiếu mới nhất.

Nếu giá có nguồn khác giá đang dùng cho chi nhánh, màn duyệt hiển thị hai mức và nguồn tương ứng. Mặc định giữ giá đang dùng. Admin có thể chọn giá của lô mới trước khi duyệt. Library dùng giá đã chọn để tính lịch và hiển thị các mức đã ghi nhận cùng đúng nguồn. Dữ liệu Library cũ giữ giá đã dùng. Khi thiếu dữ liệu để gắn chính xác nguồn với giá đã lưu, hiển thị trạng thái cần đối chiếu lại. Nhập lại lô có nguồn cho đúng mức giá sẽ bổ sung bằng chứng.

## Cách đọc kết quả

- **Có thể khớp ID** khi tên và địa chỉ ứng viên đều có nguồn, và tổ hợp đó khớp duy nhất với một địa chỉ trong `sourcedPlaces`. So khớp sau khi chuẩn hóa dấu, dấu câu và nhãn số nhà đầu dòng. Đây là đề xuất ghép.
- **Ứng viên mới** khi tên và địa chỉ đều có nguồn, và chưa thấy tên hoặc địa chỉ tương ứng trong Library.
- **Cần kiểm tra thêm** khi thiếu căn cứ về tên hoặc địa chỉ, hoặc tên và địa chỉ chưa chỉ ra một ID duy nhất. Báo cáo vẫn liệt kê ID liên quan để đối chiếu. Tên trùng ở các địa chỉ khác nhau xuất hiện thành các dòng riêng.

Bên dưới bảng, mỗi trường chỉ đến nguồn `S1`, `S2` tương ứng hoặc ghi rõ còn thiếu. Có thể bàn giao giá trị để người duyệt kiểm tra tiếp bằng cách giữ trường đó và bỏ nó khỏi `supports`. Bảng tóm tắt chỉ hiện chi nhánh có nguồn hỗ trợ. Giá demo của mục Library hiển thị riêng, kể cả khi lô mới có nguồn xác minh địa chỉ cho cùng mục.
