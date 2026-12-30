# NonLa · Bàn giao hiện tại

<a id="start"></a>
**30/12/2026 · W3 Recovery chưa nghiệm thu.** Mục tiêu MVP là tạo, sửa và mở lại chuyến Hà Nội bằng hội thoại. Review độc lập PR #3 đã tái lập nghiên cứu P0.15. **Giữ Draft, chưa merge handoff, chưa tích hợp hoặc mở P0.16.** Runtime P0.12 và parser mặc định tắt được giữ nguyên. Chưa có dữ liệu người dùng hay live mới.

## Bắt đầu tại đây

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

## Thứ tự tiếp tục

1. Giữ [P0.12](scripts/w3/intake/contribution/README.md). Thu 5 bộ [phiếu](scripts/w3/intake/routing/PARTICIPANT.md) tự nguyện theo [quy trình](scripts/w3/intake/routing/README.md#quy-trình-thử-độc-lập), hiện 0/40 câu. Chấm offline trước khi phát triển theo lỗi, không đưa phản hồi vào Git hoặc API.
2. Tiếp tục **trong P0.15** từ checkout riêng. Khóa đối chứng mới về hủy tin vừa gửi và rút điều kiện đã lưu. Thử hai điều kiện cùng lúc, đổi chủ đề, ngày, giờ, phiên bản và đổi chuyến ở tab khác. Đích chưa rõ thì cho chọn đích danh. Đếm số lượt phải hỏi thêm, rút thừa, mất điều kiện và đi tiếp. Giữ validator kiểm phạm vi, trạng thái và quyền. Không vá từng câu, đổi khóa hoặc dùng hồi quy để xét tích hợp.
3. Hủy phương án live trên D2 và P1. Chỉ lập pilot mới trên đầu vào tổng hợp còn cần định tuyến. Khóa hợp đồng, SHA sạch, CI và lượt thử. Kiểm giá, sổ chung 45 USD và dự phòng 1,212150 USD trước khi xin duyệt. Mọi quyền cũ đã hết. Review P0.13–15 tốn 0 USD.
4. Chỉ đóng W3 khi có bằng chứng độc lập và live theo checklist. Ý định, tham chiếu và nguồn từng chỉ số ≥95%, hội thoại ≥90%, URL đúng nhánh 100%, không ghi sai, nhầm chuyến hay bịa nguồn. Pilot nhỏ chưa đủ nghiệm thu.

<a id="agent"></a>
## Quyết định cần giữ

- [Parser](public/intake-frame.js) tách ngày, buổi, hành động, giờ và bằng chứng. [Bản xem trước](public/trip-intake.js) giữ sở thích, giờ từng ngày và khoản chờ. Sở thích giờ đi chỉ được phản hồi, không lưu thành ràng buộc. Kiểm cả phần dẫn và phần sau khoản tiền. Giữ dấu khi kiểm phủ định và người chịu chi. Tách người chịu chi với thời hạn. Schema mệnh đề chỉ thử offline, ứng dụng không gửi khoản mới đến model. Không tự nhân tiền theo ngày. Giữ khoản chờ khi chỉ đổi giờ. Mốc ngày gắn chuyến, phiên bản và giờ, chỉ dùng cho lượt liền sau. Rút điều kiện phải đúng chủ đề, ngày và giờ. [Cổng dùng khung](public/intake-policy.js) chặn nếu có khoản chờ hoặc hoãn giờ, hoãn tiền dù cờ sẵn sàng bật. Khách chọn dùng khung rồi mới chọn áp dụng giới hạn.
- LLM chỉ đề xuất. Pilot không nối vào nháp. Phần mềm phân giải Visit ID cho lượt ghé, Place ID cho chi nhánh, mô phỏng và kiểm nguồn, lịch mới nhất, tripId, quyền, phiên bản và khóa ghi. Mặc định duyệt trước. Chỉ lệnh đơn rõ ràng, hợp lệ và hoàn tác được mới có thể tự áp dụng khi khách bật. Chỉ báo ghi thành công khi có biên nhận. Chỉ khách chốt.
- [Explore D13](docs/data-policy.md) là sandbox, 105 điểm hiện, 2 ẩn. Thiếu giá trọn lượt thì không tự xếp dưới trần tiền. Không trộn demo, không dùng Google Maps API hay YouTube. Đổi [hợp đồng giao nhận](docs/integration.md) phải kiểm cả hai repo và ghi hai SHA.
- Thử bằng mock và SQLite tạm. Không dùng sổ chính hay production cho test. Giữ khóa, cookie và dữ liệu riêng ngoài Git và báo cáo.

## Lời nhắn khi cần chuyển chat

> Tiếp tục W3 P0.15 sau đối chứng giữ ràng buộc qua lượt. Đọc bàn giao trên handoff, AGENTS.md, SPEC.md, kiến trúc, kiểm thử, checklist và roadmap. Bảo toàn local. Xác minh nhánh checkpoint/w3-p015-recovery-20261230 kế thừa c390944 và base 750cad8. Đọc phần review và báo cáo recovery, roles, carry. Giữ đề khóa, tách mô phỏng khỏi kiểm chứng trình duyệt. Chưa mở P0.16, gọi live, commit, push, merge hoặc deploy khi chưa duyệt.

<a id="mvp"></a>
## Sau W3

Trước thử MVP với 5–10 người, cần bản cố định có CI xanh, nguồn và quyền ảnh hợp lệ, HTTPS, cách tắt AI và quay lui. Kiểm luồng tạo → tìm → xếp → sửa → Undo → chốt → mở lại trên máy thật. Giải thích lưu theo trình duyệt và origin, xin phép thu phản hồi và có cách xóa dữ liệu.

**Duy trì bàn giao.** Sau mỗi milestone, thay các mục đã cũ bằng trạng thái đã kiểm, gộp phần trùng và chuyển chi tiết sang báo cáo chuyên đề. Kiểm diff, tệp mới, bí mật, liên kết, test và CI trước khi đề xuất commit/push và đổi chat. Không đưa kỹ năng, workspace hay skills-lock vào commit W3. Tách rõ phần chưa đạt.
