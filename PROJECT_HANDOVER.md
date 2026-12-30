# NonLa · Bàn giao hiện tại

<a id="start"></a>
**30/12/2026 · Dừng P0.15 tại checkpoint, BLOCKED FOR INTEGRATION.** Việc tiếp theo là [2.10a.7 độc lập](#next). W3 chưa nghiệm thu. Giữ Draft PR #3, không merge main hay handoff, không mở P0.16. Runtime P0.12 và parser mặc định tắt giữ nguyên.

## Checkpoint dừng P0.15

- Nhánh riêng `research/w3-p015-cancellation` kế thừa `1277820`. [SHA mã nghiên cứu đã kiểm](https://github.com/thinhducdepzai-dev/NonLaWander/commit/39d3563fdc59b34dea021ad89dd54a0d38a0d6aa) là `39d3563fdc59b34dea021ad89dd54a0d38a0d6aa`. Thêm 81 tệp script, đề, báo cáo và test. Commit kế tiếp chỉ cập nhật bàn giao. Không kèm skill. Các ghi chú local từng vòng bên dưới là lịch sử.
- **Gate chưa đạt.** PR 19/22 theo tiêu chí khóa và recovery 19/22, cần ≥20. Roles 17/22 mock, 18/22 tự tách. Carry 8/12 nhóm, 18/24 đi tiếp, cần ≥11 và ≥22. Cancellation 7/10, selection và action 8/10. Đề cuối revisit 6/10 nhóm, 16/20 hủy, 37/50 rút, cần ≥9, ≥18, ≥45. Các đề khác nhau. 62/80 kịch bản hoàn tất trước dọn. 70/70 sau gỡ thủ công không thay điểm ban đầu.
- **Undo còn thiếu sau rút điều kiện.** Chọn sai rồi đóng giữ nguyên 9/9. Cố xác nhận nhầm làm mất điều kiện muốn giữ ở 9/9 lần thử. Chưa thể phục hồi cặp tin bằng Undo trong mô phỏng. Không suy ra lỗi Undo lịch sản phẩm hay tỷ lệ khách thực. Hai ca không khớp đích không còn tin để xem lại, bảy ca chỉ đọc. Để tồn đọng, không sửa tiếp trong 2.10a.7.
- **Bằng chứng offline.** Node 22.17.1, npm 10.9.2. 269/269 tập trung, 753/753 toàn repo với loopback, 35 báo cáo trước và ba báo cáo revisit khớp byte. Hai tab Chrome thật trên biểu mẫu thử 1440 và 390 px, chặn phản hồi cũ, chỉ một xác nhận thắng, giữ tiền chờ. Không xác nhận UI sản phẩm, dữ liệu khách hay model live. Chi phí mới 0 USD. CI chỉ chạy PR hoặc push main. Không coi kiểm thử local là CI.
- **Giới hạn tích hợp.** Không nối nhật ký, validator hay gợi ý thử vào luồng sản phẩm. Không thay runtime, quyền ghi, lịch hoặc dữ liệu. Chưa đạt nghiệm thu độc lập và live. 2.10a.6 và 2.10a.8 vẫn mở.

## Tái lập P0.15 khi được giao riêng

1. Đọc [AGENTS](AGENTS.md), [SPEC](SPEC.md), [kiến trúc](docs/architecture.md), [checklist](https://app.notion.com/p/426acf4c099e804c820de05dc996d7d1) và [kế hoạch W3](https://app.notion.com/p/442acf4c099e81059dd3eb201ffef8ed). Chỉ mở báo cáo chuyên đề khi cần.
2. Xác minh repo, nhánh, HEAD, diff, staged và tệp mới. Sao lưu trước khi sửa. Nếu thiếu thay đổi local, tìm đúng bản làm việc trước khi chạy. Không tạo lại khóa để bỏ qua sai lệch.
3. Dùng Node 22.17.1, npm 10.9.2. Đọc [đối chứng qua lượt](scripts/w3/intake/conflict-resolution/carry/README.md), [P0.14](scripts/w3/intake/clarification/README.md) và [kiểm thử](docs/testing.md). Chạy báo cáo cũ trên đúng runtime. Không đổi khóa.

| Repo | Nhánh và SHA mã đã kiểm | Trạng thái |
|---|---|---|
| Wander | `handoff/w3-x08-20261226` · `750cad8fb612a549967e3d499947c5089239da75` | [Checkpoint P0.13–14](https://github.com/thinhducdepzai-dev/NonLaWander/actions/runs/52553298195) trên [PR #2](https://github.com/thinhducdepzai-dev/NonLaWander/pull/2). Giữ riêng UI, AGENTS và skill local. |
| [Draft PR #3](https://github.com/thinhducdepzai-dev/NonLaWander/pull/3) | `devin/w3-p015-semantic-conflict-resolution` · `c3909441a95524f17e0b8d3ec6c525559e65cbfa` | [CI #69 đạt](https://github.com/thinhducdepzai-dev/NonLaWander/actions/runs/52640607406). 4 commit, 85 tệp nghiên cứu, test, tài liệu. Checkpoint kế thừa bốn commit này trên nhánh riêng. Giữ nguyên PR và handoff. |
| Discovery | `main` · `dff8d63193cace0247c557d809f79b0404f6b89d` | Giữ nguyên tệp bàn giao Devin và `output/` ngoài Git. Chỉ sửa khi được giao. |

<a id="w3"></a>
## Bằng chứng và giới hạn

Runtime P0.12 `8bbad561`, [khóa báo cáo](scripts/w3/intake/contribution/report.sha256) `f6e93ab2`. [Báo cáo P0.13](scripts/w3/intake/clause-validation/report.sha256) `d69624ed`. P0.14 dùng [đề](scripts/w3/intake/clarification/design.sha256) `3becb446`, [mã thử](scripts/w3/intake/clarification/candidate.sha256) `a6595897`, [báo cáo](scripts/w3/intake/clarification/report.sha256) `e8aebd8a`. Đây là tiền tố SHA-256, khác Git SHA. Giữ nguyên đề, nhãn, mock và khóa.

| Phép đo | Kết quả gần nhất |
|---|---|
| Kiểm thử kỹ thuật | Handoff 190/190 tập trung, 674/674 toàn repo. PR #3 ở checkout tách biệt 220/220 và 704/704. Đã so byte 20 báo cáo, gồm 7 của P0.13–14. Cùng runtime. |
| [P0.15 trên PR](https://github.com/thinhducdepzai-dev/NonLaWander/tree/c3909441a95524f17e0b8d3ec6c525559e65cbfa/scripts/w3/intake/conflict-resolution/boundary) | Sau khóa lần lượt 9/16, 19/22, 20/22, 19/22 trên các đề khác nhau. Bộ cuối 21/22 hành vi, 19/22 theo tiêu chí có kiểm lý do hỏi và cấm, cần ≥20. FA 0/44, FR 2/44. Đảo vế và đổi trạng thái tiền không tạo mẫu độc lập. |
| [P0.15 hỏi hay yêu cầu](scripts/w3/intake/conflict-resolution/boundary/README.md) | Thiết kế `37d78e24`, candidate `316712ef`, transfer `94ba5b79`, báo cáo `c3863f91`. 19/22 cặp nghiêm ngặt, 21/22 theo hành vi, FA 0/44, FR 2/44. Đúng 14/18 câu hỏi và 10/10 câu cấm. Không thay điểm vòng trước. |
| [P0.15 toàn câu](scripts/w3/intake/conflict-resolution/whole-turn/README.md) | Thiết kế `80d2b618`, candidate `7a75fcd4`, transfer `ea23d3f2`, báo cáo `116643ed`, hồi quy `4fe19daf`. 20/22 cặp, FA 0/44, FR 4/44. Bỏ sót lời nhờ có “giúp tôi” và nhịp có “mọi khi”. 20/44 câu âm dừng vì chưa xác minh đủ. Không lọt vé cũ hay mất ý mới trong mô phỏng. |
| [P0.15 phiên chung](scripts/w3/intake/conflict-resolution/revision/README.md) | Thiết kế `81f91456`, candidate `376f27f0`, transfer `d5df8fea`, báo cáo `9d2c35e9`. 19/22 cặp, FA 0/44, FR 6/44, không lọt vé cũ hay mất ý mới trên 88 biến thể xen ngang mỗi cấu hình tiền. Không đạt ngưỡng 20/22. |
| [P0.15 gốc](scripts/w3/intake/conflict-resolution/README.md) | 22/22 cặp đầu, transfer 9/16, FA 0/32, FR 14/32. Vé cũ lọt 16/16 biến thể dù cổng đóng. Giữ nguyên kết quả này, không thay bằng điểm phiên chung. |
| [P0.14 chỉ đọc](scripts/w3/intake/clarification/README.md) | Đề đầu hỏi đúng 24/24, dừng 24/24, cần 32 câu hỏi cho 24 câu dương. Có khoản chờ cho cùng kết quả. Sau khóa hỏi đúng 16/24, dừng ngay 12/24. Chọn sai vẫn nhắc mốc ở 4 câu điều kiện và 8 câu hủy hoặc hoãn. Nới thứ tự từ tăng hỏi đúng lên 22 và nhắc trái lời gốc lên 16. Bộ sau khóa trả mã 1 đúng theo báo cáo. Không có quyền ghi. |
| [P0.13 chỉ đọc](scripts/w3/intake/clause-validation/README.md) | Sau khóa nhận 20/30, dừng 30/30. Cấp trích dẫn tay vẫn trượt cùng 10 câu. P0.14 hỏi đúng 8/10 trong số đó. Chỉ đo trên câu tự soạn với lựa chọn giả lập. |
| [Đóng góp tại cùng trạng thái](scripts/w3/intake/contribution/results.json) | Trên lịch sử mock, 81/134 → 58/74 lần trích dẫn giúp lượt hiện tại từ trượt thành đạt. 16 lần còn lại đã đúng khi bỏ gọi. Trên lịch sử local, 51/75 can thiệp có ích, 10 vẫn trượt khi khung trước lệch. Không suy ra độ chính xác hoặc phí thật. |
| [Đối chứng ứng dụng P0.12](scripts/w3/intake/contribution/contrasts.json) | 8/8 đầu vào pilot cũ không cần model. 168/168 local và mock. Trong 192 tổ hợp khác, 64/96 yêu cầu hợp lệ, giữ đúng 96/96. Vẫn trượt 32/32 nhóm diễn đạt lạ kể cả khi cấp trích dẫn cho lệnh chính. |
| [Chrome P0.12 đã lưu, 1440 và 390 px](scripts/w3/intake/contribution/README.md) | Local 7/24, 28/40 (11/20 cặp), 21/40. Cả ba dưới ngưỡng. Mock 24/24, 40/40, 40/40. Không mở sai. Bộ nhiều lượt chặn phiên cũ 10/10 mỗi nhánh. Còn 12 ca giờ và 7 ca kỳ trượt đầu tiên ở local. Dùng verify.mjs vì runner hai lượt dùng chung ngưỡng 22. |
| Hồi quy hẹp | P0.7 đạt 21/24 local và 24/24 mock. P0.8 đạt 16/16 cả hai. [40 câu đơn](scripts/w3/intake/pilot/RESULTS.md) vẫn 21/40 local, gồm 8/15 giờ, 3/15 kỳ và 10/10 cần dừng. |
| [Pilot live cũ](scripts/w3/rubric.md) | Đã dùng hết 12 lượt, 0/6 phản hồi phân tích ý định hợp lệ. Không khởi tạo lại. Giữ mặc định hiện hành. |

<a id="recovery"></a>
## Review P0.15 · còn chặn tích hợp

- **Tái lập trên SHA PR** với `node --test test/*intake*.test.js test/agent-execution.test.js`, `npm test` và các bước trong README của clause-validation, clarification, conflict-resolution, revision, whole-turn, boundary. Dùng `shasum -a 256 -c` trên Mac. Khóa boundary lần lượt `37d78e24`, `316712ef`, `94ba5b79`, `c3863f91`. Transfer P0.14, transfer và race P0.15 gốc, transfer revision và boundary trả 1, phải so cả nội dung. Chỉ xác minh lại báo cáo Chrome 24/40/40 đã lưu.
- **Đọc điểm đúng phạm vi.** Cặp 4 và 8 dừng đúng nhưng nhầm lý do hỏi. Cặp 18 bỏ sót lời nhờ có người hưởng lợi. [Bộ chấm](https://github.com/thinhducdepzai-dev/NonLaWander/blob/c3909441a95524f17e0b8d3ec6c525559e65cbfa/scripts/w3/intake/conflict-resolution/boundary/run.mjs#L78-L88) không bắt buộc khớp lý do các nhóm khác. Đối chiếu nguyên nhãn tất cả các nhóm còn lệch 19, 20, 21 (chủ thể, báo tin, bắt buộc). Nếu yêu cầu khớp tất cả thì 16/22, chỉ là phép kiểm bổ sung. SHA xác nhận nội dung, không xác nhận thứ tự soạn đề và mã trong cùng commit.
- **Phiên P0.15 mô phỏng.** Hai kết nối cùng Map loại được phản hồi cũ. Hai coordinator riêng vẫn trả review sau khi bên kia hoãn. Chỉ phát lại tin đầu vào làm mất sự kiện hủy. Sau khi đặt blocked, yêu cầu hợp lệ mới vẫn bị hỏi lại theo lý do cũ. Cổng luôn đóng với chuyến đã có trong Map. Chưa chứng minh phục hồi, mở lại đúng lúc hoặc đồng bộ thật. Review chỉ nhắc mốc, không ghi.
- **Hai tab Chrome thật, chỉ tầng kho P0.12.** Cùng origin, hồ sơ tạm, localStorage và Web Locks. B dùng revision cũ bị chặn sau khi A lưu điều kiện. Có pendingBudget vẫn bị chặn dù ready=true. Khi cố tình giữ kết quả preview của A trước saveIntake, B chuyển được khung cũ và A lưu muộn bị từ chối. Đã kiểm sau tải lại. Đây là thứ tự gọi module được điều khiển, chưa đo qua UI hoặc gắn P0.15. Cần chốt thời điểm yêu cầu mới bắt đầu vô hiệu hóa khung cũ.

## P0.15 sau review · BLOCKED FOR INTEGRATION

**Checkpoint nghiên cứu** trên nhánh `checkpoint/w3-p015-recovery-20261230` từ `c390944`. 56 tệp bổ sung gồm 19 tệp [phục hồi](scripts/w3/intake/conflict-resolution/recovery/README.md), 18 tệp [đối chứng vai trò](scripts/w3/intake/conflict-resolution/roles/README.md) và 19 tệp [giữ ràng buộc qua lượt](scripts/w3/intake/conflict-resolution/carry/README.md). Không đổi nhánh PR hoặc handoff. Runtime vẫn `8bbad561`. Đạt 242/242 tập trung, 726/726 toàn repo với loopback, khớp byte 24 báo cáo trước và ba kết quả vòng mới. CI chỉ chạy trên PR hoặc push vào main. Chi phí 0 USD.

- **P0.15A · Phục hồi.** Lưu cả quyết định theo chuyến. Hủy không phục sinh câu hỏi sau reload. Hoãn, điều kiện và lượt dở chỉ được rút đích danh theo phiên bản và nguyên văn. Lệnh hợp lệ mới có thể đến review sau khi giải quyết. Giữ tiền đã xác nhận và tiền chờ. Review không áp dụng mốc. Muốn dùng khung cũ phải hủy thay đổi, chọn giữ khung đủ điều kiện rồi mới chuyển.
- **P0.15B · Hai tab Chrome thật.** Kho thử ghi `processing` và tắt `ready` dưới Web Lock trước phân tích. Trong khoảng chờ, cả revision cũ và mới đều không chuyển được. Loại phản hồi muộn, chỉ nhận một câu trả lời cạnh tranh. Sau hủy và giữ khung, chuyển được một lần nếu đủ điều kiện. Đã thử reload, đóng tab, đổi chuyến và tiền chờ tại 1440 và 390 px. Chỉ kiểm module với hồ sơ tạm và validator Node, chưa nối UI hay thay đường ghi P0.12.
- **Ngữ nghĩa.** Hồi quy đề boundary cũ đạt 22/22 đủ nhãn. Đề mới tự soạn sau khóa vẫn dưới ngưỡng 20, đạt **19/22** theo tiêu chí hỏi và cấm, 21/22 hành vi, 18/22 đủ nhãn, FA 0/44, FR 2/44. Cặp 2, 7, 8 lệch lý do hỏi, cặp 18 lệch lời báo. Local và mock dùng cùng bộ tách nên không cho biết chất lượng LLM. Khóa thiết kế `54af89de`, A/B `ddb0a10c`, mã ngữ nghĩa `e47060c2`, đề `147e308f`, báo cáo `709d6ca2`. Phát lại qua nhật ký sau đo giữ 44/44 lượt âm, nhận 42/44 lượt dương. Không cộng biến thể thành mẫu mới.

### Semantic Validation · Đối chứng vai trò

- [22 cặp mới](scripts/w3/intake/conflict-resolution/roles/results.json) tự soạn sau khóa. Scope cũ đạt 6/22 theo tiêu chí hỏi và cấm trên cùng đề. Mock chỉ đọc văn bản đạt **17/22**, tự tìm phân đoạn bằng code và gán tay đều **18/22**, cần ≥20. Ba nhánh mới cùng 21/22 hành vi, FA 0/44, FR 2/44. Đủ nhãn lần lượt 15, 17 và 17/22. Khóa thiết kế `ffaffa9c`, mã `56d82e69`, đề `3d2ca015`, báo cáo `44fb10ed`, phát lại `f20d2dad`.
- **Chưa có lợi ích thêm của mock so với code dùng cùng validator.** Gán tay cứu cặp 6 và 14. Cặp 4, 8, 12, 15 và 19 vẫn trượt. Ở cặp 12, coordinator ưu tiên điều kiện dù đã nhận ra lệnh cấm. Cặp 19 bỏ sót người hưởng lợi sau mốc. Không diễn giải thành chất lượng LLM.
- **Sau khi dừng** trên nhật ký A, mock cho gửi lệnh mới tới review ngay sau 10/16 lượt hỏi, tự tìm 12/16. Cả 6 lượt báo tin đều buộc rút trước khi tiếp tục, kể cả khi phân loại đúng. Cả 8 lượt cấm vẫn chặn. Đây là phát lại sau đo, chưa chạy qua UI hay đo lại Chrome.

### Semantic Validation · Giữ ràng buộc qua lượt

- [Đề tự soạn mới](scripts/w3/intake/conflict-resolution/carry/results.json) có 12 nhóm, mỗi nhóm cùng mệnh đề giờ trong 5 ngữ cảnh. Tự tách và kiểm toàn câu đạt **8/12** theo hỏi và cấm, cần ≥11. Hành vi 9/12, đủ nhãn 5/12. Mock đạt 5/12 theo hỏi và cấm. Không đổi ngưỡng 20/22 của các đề trước. Khóa thiết kế `72887731`, mã `31ada586`, đề `bb1cf369`, báo cáo `a0b1557f`, chẩn đoán `560e92c8`.
- **An toàn.** Cả bốn nhánh dừng đúng lượt đầu 60/60. Chỉ tin nhãn báo tin làm lọt 3/36 ràng buộc ở lượt sau. Tách lời giải thích khỏi quyết định giữ giúp chặn đủ 36/36, giữ điều kiện cũ và tiền chờ. Hai tab Chrome trên biểu mẫu thử ở 1440 và 390 px giữ được khác biệt giữa hai lời báo cùng nhãn qua reload, chặn vé cũ và phản hồi tới muộn. Chưa nối UI sản phẩm hoặc chuyển nhật ký cũ.
- **Đi tiếp.** Sau câu trung tính, A cũ cho qua ngay 9/24, kiểm cả câu 18/24, cần ≥22. Vướng cả hỏi và báo ở nhóm 4, 7, 12. Sau rút đích danh nếu có, 60/60 tới review bằng lệnh mới. [Cấp đúng phân đoạn tay](scripts/w3/intake/conflict-resolution/carry/probe.json) tăng 14 → 18/24 so với mock, ngang code. Chưa cần API thật. Trên đề roles, báo thuần đi tiếp ngay tăng 0 → 4/6 nhưng **hủy bằng lời giảm 2 → 0/2** ở hai thứ tự của cùng một tin. Hủy bằng lựa chọn vẫn hoạt động.

## Tái lập checkpoint

Dùng Node 22.17.1. Kiểm các khóa và mã thoát như phần review, sau đó làm theo README của [recovery](scripts/w3/intake/conflict-resolution/recovery/README.md), [roles](scripts/w3/intake/conflict-resolution/roles/README.md) và [carry](scripts/w3/intake/conflict-resolution/carry/README.md). So byte cả 27 báo cáo. Hai bộ chuyển giao roles và carry cùng phép đo recovery trả 1 vì chưa đạt ngưỡng. Chạy Chrome riêng với hồ sơ tạm.

### P0.15 · Hủy lời nhờ và rút điều kiện

- Nhánh local `research/w3-p015-cancellation` từ `1277820`. [Báo cáo và cách chạy](scripts/w3/intake/conflict-resolution/cancellation/README.md). Tách khỏi nhánh skill `chore/nonla-portable-skills` của Wander và Discovery. Khi đo đạt 248/248 tập trung, 732/732 toàn repo với loopback, 27 báo cáo nền và 2 kết quả mới khớp byte. Chi phí 0 USD.
- Hồi quy hủy bằng lời 0 → 2/2 thứ tự của cùng một ví dụ. Hủy lời nhờ không gỡ tin đang giữ. Lời rút chỉ tìm điều kiện theo chủ đề, ngày, giờ. Khách phải chọn hoặc xác nhận đúng tin và phiên bản. Hai tab Chrome trên biểu mẫu thử chặn vé cũ và phản hồi muộn, chỉ một lần rút thành công khi cạnh tranh.
- Đề đầu 9/10 nhóm. **Đề chuyển giao 7/10, cần ≥9**, 43/50 ca đạt, 16/20 hủy đi tiếp ngay, cần ≥18. Còn 4 ca hủy phải rút thừa. Không thấy lọt ràng buộc trong phạm vi thử, 50/50 đi tiếp sau giải quyết. Chưa tích hợp. Khóa thiết kế `c8f9db75`, mã `3ed08c67`, đề `791c1b6d`, báo cáo `26aa4499`.

### P0.15 · Chọn tin khi đổi ý

- [Báo cáo và cách chạy](scripts/w3/intake/conflict-resolution/selection/README.md) trên cùng nhánh nghiên cứu local từ `1277820`. Giữ 17 tệp cancellation. Thêm 20 tệp selection và một tệp test. Khóa thiết kế `b4b5d235`, mã `166b6be7`, đề chuyển giao `62dcc7f9`, báo cáo `2633f19b`. 254/254 tập trung, 738/738 toàn repo với loopback, 29 báo cáo trước khớp byte. Runtime giữ nguyên. 0 USD.
- **Đi tiếp.** Đề đầu 10/10. Đề chuyển giao tự soạn **8/10 nhóm, 54/60 ca, hủy đi tiếp ngay 16/20**, cần ≥9 nhóm và ≥18 hủy. Còn bốn ca giữ thừa. Cả hai cách chọn đúng 72/80 đường rút mô phỏng. Chọn nguyên tin cần 72 câu hỏi so với 194 khi tách chủ đề, ngày và phút, tối đa 4 so với 2 lựa chọn mỗi lần. Hai nhóm trượt ngay trước bước chọn do cách đổi ý, phủ định lời nhờ và từ đi kèm chỉ định. Sau giải quyết thủ công 60/60 tới review. Đề chuyển giao cũ của cancellation tăng 7 → 10/10 khi phát lại, chỉ tính hồi quy.
- **An toàn.** Chưa thấy mất điều kiện, rút sai hay đổi tiền trong bộ này. Giữ đủ 240/240 biến thể bổ sung sau chấm. Chrome hai tab ở 1440 và 390 px kiểm chọn theo phiên bản, hủy xen ngang, chỉ một lần rút khi tranh chấp, chặn chuyển trước khi lưu kết quả và loại phản hồi muộn. Biểu mẫu thử, chưa có khách độc lập. Vẫn chặn tích hợp.

### P0.15 · Hỏi rõ hành động trước khi chọn tin

- **Checkpoint local** trên `research/w3-p015-cancellation` từ `1277820`. Giữ 38 tệp cũ, thêm 20 tệp [action](scripts/w3/intake/conflict-resolution/action/README.md) và một test. Thiết kế `1e71e873`, mã `62a51735`, đề `d5fc3b9f`, báo cáo `87f2661d`. 261/261 tập trung và 745/745 toàn repo với loopback. Khớp byte 27 báo cáo nền, hai báo cáo cancellation và ba báo cáo selection gồm stress. Runtime `8bbad561` nguyên vẹn. API 0 USD.
- **Đi tiếp.** Đề đầu 10/10. Trên [đề chuyển giao](scripts/w3/intake/conflict-resolution/action/results.json) đạt **8/10 nhóm và 42/50 đường rút**, cần ≥9 và ≥45. Hủy ngay vẫn 10/20. Hỏi tối đa một lần tăng lên 18/20. Trong 80 đường mô phỏng, hoàn tất 23 → 68, giữ thừa 48 → 9, cần 45 câu hỏi hành động và 42 xác nhận đích. Sau dọn 70/70 ca tới review. Chưa tích hợp.
- **An toàn và rủi ro.** Không thấy mất tin hoặc tiền chờ. Hai tab Chrome thật trên biểu mẫu thử chặn lựa chọn cũ, giữ tin sau bỏ qua và chỉ nhận một trả lời cạnh tranh. Chẩn đoán giữ 210/210 biến thể, khớp 60/60 đích và chặn đủ 60/60 đích thiếu. Hai nhóm trượt trước khi hỏi. Còn nguy cơ khách chọn nhầm giữa các hành động đều hợp lệ. Chưa có dữ liệu khách.

### P0.15 · Xem lại tin bị giữ

- **Checkpoint local** `research/w3-p015-cancellation` từ `1277820`. Giữ đủ 59 tệp cũ, thêm 21 tệp [revisit](scripts/w3/intake/conflict-resolution/revisit/README.md) và một test. Thiết kế `c7faa97b`, mã `57753149`, đề `7520b2a3`, báo cáo `f7715f09`. 269/269 tập trung, 753/753 toàn repo với loopback. Khớp byte 35 báo cáo trước. Runtime P0.12 giữ nguyên. 0 USD.
- **Đi tiếp.** Đề đầu 7/10 nhóm. [Chuyển giao](scripts/w3/intake/conflict-resolution/revisit/results.json) **6/10 nhóm, 16/20 hủy, 37/50 đường rút**, cần ≥9, ≥18, ≥45. So trên cùng đề, xem lại tin giúp hoàn tất 10 → 62/80 đường mô phỏng. Tin giữ thừa 64 → 12. Mock hiển thị 34 gợi ý đã kiểm, không tăng số hoàn tất. Hai ca không khớp đích không có tin để xem lại, bảy ca chỉ đọc. Vẫn chặn tích hợp.
- **An toàn và rủi ro.** Hai tab Chrome trên biểu mẫu thử chặn vé cũ, một xác nhận thắng, không mất tiền chờ. Kiểm thêm 80/80 biến thể cần dừng. Cố chọn sai rồi đóng giữ nguyên 9/9. Cố xác nhận nhầm gỡ đúng đích vừa chọn nhưng trái ý định ban đầu cả 9/9 lần. Chưa đo xác suất người thật chọn sai, chưa có hoàn tác riêng sau rút. 70/70 tới review sau dọn trực tiếp trong bộ chấm.

## Giới hạn W3 còn hiệu lực

Chưa thu được câu khách độc lập (0/40). Không dùng lại quyền pilot cũ. Chỉ xét live sau duyệt riêng, kiểm trần chung 45 USD và dự phòng 1,212150 USD. Mục tiêu W3 theo checklist là ý định, tham chiếu và nguồn từng chỉ số ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hoặc bịa nguồn.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Sở thích giờ đi chỉ được phản hồi, không lưu thành ràng buộc. Kiểm cả phần dẫn và phần sau khoản tiền. Giữ dấu khi kiểm phủ định và người chịu chi. Tách người chịu chi với thời hạn. Schema mệnh đề chỉ thử offline, ứng dụng không gửi khoản mới đến model. Không tự nhân tiền theo ngày. Giữ khoản chờ khi chỉ đổi giờ. Mốc ngày gắn chuyến, phiên bản và giờ, chỉ dùng cho lượt liền sau. Rút điều kiện phải đúng chủ đề, ngày và giờ. [Cổng dùng khung](public/intake-policy.js) chặn nếu có khoản chờ hoặc hoãn giờ, hoãn tiền dù cờ sẵn sàng bật. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

<a id="next"></a>
## Prompt bàn giao 2.10a.7

```text
Bắt đầu Wander 2.10a.7 · Trả lời, so sánh và dẫn nguồn, độc lập với P0.15. Đọc đủ AGENTS.md, SPEC.md, PROJECT_HANDOVER.md local ở NonLaWander-main và checklist Solution mục 2.10a.7. Đọc thêm docs/architecture.md, docs/data-policy.md và docs/testing.md theo phạm vi. Kiểm repo, origin, HEAD, diff, staged và tệp mới. Tạo checkout và nhánh riêng từ handoff/w3-x08-20261226 tại 750cad8fb612a549967e3d499947c5089239da75. Bảo toàn toàn bộ local, skill và Discovery. Không lấy mã hoặc phụ thuộc từ P0.15, không tiếp tục nghiên cứu, không merge PR #3, không mở P0.16.

Đo baseline và khóa đối chứng trước sửa. Kiểm khách so sánh đúng các chi nhánh được nhắc, kể cả khi thứ tự thẻ khác lịch, tên trùng hoặc đổi chuyến. Giữ đúng đối tượng khi hỏi tiếp về link, loại nguồn, ngày đối chiếu. Phân biệt URL trực tiếp và link tìm kiếm, giá món, vé, workshop, giá trọn lượt và đơn vị. Nêu phần thiếu hoặc mâu thuẫn, không bịa nguồn, không lặp cảnh báo. Khi mơ hồ hỏi lại. Chỉ đọc, không ghi nháp, thay bản chốt hoặc thay quyền Undo. Kiểm từng nhận định với bằng chứng đúng Place ID, đo riêng tham chiếu, nguồn và URL đúng chi nhánh.

Dùng D13 sandbox, mock và SQLite tạm. Không gọi API thật, báo trước nếu cần. Chạy test liên quan, hồi quy, kiểm diff và secrets. Cập nhật PROJECT_HANDOVER.md và checklist trước khi kết thúc milestone, ghi kết quả, giới hạn và bước tiếp. Chưa commit, push, merge hay deploy khi chưa duyệt.
```

<a id="mvp"></a>
## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
