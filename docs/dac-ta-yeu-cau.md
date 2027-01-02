# Cung đường: đặc tả yêu cầu

*Cuộc đời là những chuyến đi.*

Tài liệu này mô tả app làm gì, cho ai và theo những quy tắc nào. Nó viết theo những gì app đã có tính đến
tháng 12/2026, để người mới (hoặc chính chủ dự án sau một thời gian) hiểu nhanh và lấy làm căn cứ khi thêm,
sửa chức năng. Chi tiết kỹ thuật (tên tệp, cấu trúc code) nằm ở `CLAUDE.md`; tài liệu này chỉ nói đến khi cần.

Mỗi yêu cầu có mã (ví dụ **YC-CP-03**) để dễ nhắc tới trong PR, issue.

## Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Người dùng và vai trò](#2-người-dùng-và-vai-trò)
3. [Tổng quan chức năng](#3-tổng-quan-chức-năng)
4. [Yêu cầu chức năng](#4-yêu-cầu-chức-năng)
5. [Quy tắc tiền](#5-quy-tắc-tiền)
6. [Yêu cầu phi chức năng](#6-yêu-cầu-phi-chức-năng)
7. [Ràng buộc và dịch vụ bên ngoài](#7-ràng-buộc-và-dịch-vụ-bên-ngoài)
8. [Dữ liệu](#8-dữ-liệu)
9. [Ngoài phạm vi và giới hạn đã biết](#9-ngoài-phạm-vi-và-giới-hạn-đã-biết)
10. [Thuật ngữ](#10-thuật-ngữ)

---

## 1. Giới thiệu

### 1.1 Mục đích

Một nhóm bạn, gia đình hay đồng nghiệp đi chơi bằng ô tô (thường là phượt cung đường núi phía Bắc) cần:
lên lịch trình chung, biết đi bao nhiêu km mỗi ngày, ghi ai trả gì, cuối chuyến biết ai chuyển cho ai bao nhiêu.
Hiện họ dùng nhóm Zalo, bảng tính và tin nhắn rời rạc. Cung đường gom việc đó vào một app trên điện thoại,
dùng được cả lúc mất sóng trên đèo.

### 1.2 Đối tượng

- Người Việt, dùng điện thoại là chính (iPhone và Android), không rành công nghệ.
- Có người lớn tuổi, bật chữ to trong cài đặt máy.
- Không phải ai trong đoàn cũng chịu cài app hay tạo tài khoản.

### 1.3 Phạm vi

- Web app dạng PWA (cài được lên màn hình chính như app thật), giao diện và nội dung bằng tiếng Việt.
- Địa chỉ chạy thật: `https://cungduong.web.app`.
- Chạy trên Firebase gói miễn phí (Spark), không có máy chủ riêng (xem mục 7).

---

## 2. Người dùng và vai trò

| Vai trò | Là ai | Làm được |
| --- | --- | --- |
| Khách cũ | Tài khoản ẩn danh tạo trước bản 2.0 (không còn tạo mới) | Xem, ghi chuyến đã vào; phải liên kết Google mới tạo, vào chuyến mới |
| Người dùng | Đăng nhập Google (bắt buộc từ bản 2.0) | Như khách, dữ liệu theo tài khoản, đổi máy không mất |
| Trưởng đoàn | Người tạo chuyến (`role: leader`) | Sửa thông tin chuyến, chuyển trạng thái, xếp xe, đặt vai trò, sửa hộ người đi cùng, chuyển tên cũ, bỏ người, chọn cách tất toán, chốt sổ, xoá chuyến |
| Thủ quỹ | Thành viên được trưởng đoàn giao (`role: treasurer`) | Giữ quỹ chung; mặc định là người trả khoản chi mới; nhận và chuyển lại tiền khi tất toán qua thủ quỹ |
| Thành viên | Người đã vào chuyến (`role: member`) | Xem chuyến, ghi chi tiêu, góp quỹ, sửa lịch trình nếu trưởng đoàn cho phép, chia sẻ vị trí, gửi SOS |
| Người đi cùng | Vợ, con, bố mẹ… không dùng app, do một thành viên khai (`members.companions`, bản 2.0) | Không có số dư riêng; thành viên khai chịu tiền, chỗ trên xe thay |
| Người không dùng app (cũ) | Trưởng đoàn thêm hộ trước bản 2.0 (`placeholder: true`); không thêm mới được | Chỉ có tên; trưởng đoàn chuyển thành người đi cùng của một thành viên |

---

## 3. Tổng quan chức năng

### 3.1 Ngoài chuyến: bốn tab (bản 2.0)

| Tab | Đường dẫn | Nội dung |
| --- | --- | --- |
| Chuyến đi | `/`, `/muon-di` | Hai mục: Chuyến của tôi (Đang đi / Sắp đi / Đã đi / Đã huỷ, tạo chuyến, nhập mã mời) và Muốn đi (tour, địa danh, cung đường đọc được trên mạng) |
| CLB | `/clb`, `/c/:mã` | CLB của tôi (kể cả đang chờ duyệt, bị từ chối), nhập mã CLB, lập CLB mới (tối đa 3); Tìm CLB; trang CLB: thành viên, yêu cầu, mã mời |
| Tiện ích | `/tien-ich` | Khẩn cấp, Tìm quanh đây, Chia tiền nhanh, Khám phá, Cảnh báo đường |
| Tôi | `/ca-nhan` | Hồ sơ, Sổ cung đường, Xe của tôi, nhắc hạn, giao diện, cài app, đăng xuất |

### 3.2 Trong một chuyến (`/t/:id`)

Thanh tab riêng: **Tổng quan · Lịch trình · Đoàn xe · Chi phí · Thêm**. Mục Thêm gồm: Thông tin chuyến,
Thành viên & xe, Checklist, Tất toán, Quỹ chung, Ngân sách, Nhật ký, Tóm tắt chuyến, Chép thành chuyến mới,
Chia sẻ lên Khám phá, Xoá chuyến. Trong chuyến chỉ có chức năng của chuyến đó.

---

## 4. Yêu cầu chức năng

### 4.1 Tài khoản và hồ sơ (TK)

- **YC-TK-01** (bản 2.0) Ai dùng app cũng phải đăng nhập Google; chưa đăng nhập chỉ thấy màn chào. Không có chế độ khách, không có bước "Tôi là ai". Mở link mời rồi đăng nhập là vào tiếp đúng chuyến đó.
- **YC-TK-02** Lần đầu đăng nhập phải có tên hiển thị (điền sẵn tên Google), số điện thoại không bắt buộc.
- **YC-TK-03** Khách cũ (tài khoản ẩn danh) thấy màn "Giữ lại chuyến của bạn": liên kết Google giữ nguyên chuyến, tiền, vai trò. Google đó đã dùng app thì chọn Google khác, hoặc vẫn đăng nhập và vào lại chuyến bằng mã mời. Chọn "Để sau" thì chỉ xem chuyến cũ, không tạo, vào chuyến mới (luật Firestore chặn). Đăng nhập Apple thêm khi có tài khoản Apple Developer.
- **YC-TK-04** Hồ sơ cá nhân: tên hay dùng, số điện thoại, tài khoản nhận tiền (ngân hàng, số TK, tên chủ TK), 2 người thân khẩn cấp, thông tin y tế (nhóm máu, dị ứng, bệnh nền), bằng lái (hạng, hạn), sở thích, ảnh đại diện, địa chỉ nhà riêng và công ty.
- **YC-TK-05** Hồ sơ chỉ chính mình đọc. Khi tạo hoặc vào chuyến, người dùng chọn phần nào chép vào chuyến; sở thích riêng tư mặc định không chép; y tế không bao giờ chép.
- **YC-TK-06** Nhắc hạn bằng lái trước 60 ngày.

### 4.2 Chuyến đi (CD)

- **YC-CD-01** Tạo chuyến: tên, ngày đi, ngày về (tối đa 60 ngày), nơi xuất phát (chọn nhanh Nhà riêng / Công ty / tự nhập), nơi đến (không bắt buộc), tên mình trong đoàn, có dùng quỹ chung hay không.
- **YC-CD-02** Mỗi chuyến có mã mời 6 ký tự và link mời; gửi qua Zalo hoặc sao chép. Người nhận mở link, nhập tên là vào.
- **YC-CD-03** Trạng thái chuyến: Kế hoạch / Đang đi / Đã đi xong / Đã huỷ. Mặc định tự theo ngày đi, về; trưởng đoàn chuyển tay bằng nút Bắt đầu, Kết thúc, Huỷ (ghi lý do), Khôi phục, Mở lại.
- **YC-CD-04** Mỗi trạng thái mở, khoá chức năng theo một bảng chung (ví dụ: Kế hoạch thì có AI, chưa có SOS; Đang đi thì có vị trí, SOS, không đổi ngày đi; Đã đi xong thì lịch trình chỉ xem, vẫn ghi tiền, chốt sổ; Đã huỷ thì chỉ xem, vẫn chia được tiền cọc).
- **YC-CD-05** Màn nào bị khoá thì báo bằng một câu thống nhất: "Chuyến đã … nên không …. Cần sửa thì trưởng đoàn …".
- **YC-CD-06** Trưởng đoàn sửa tên, ngày, nơi đi, nơi đến. Dời ngày thì cả lịch trình dời theo; rút ngắn thì điểm dừng của ngày bị cắt được ẩn, không xoá.
- **YC-CD-07** Chép chuyến cũ thành chuyến mới: chọn chép lịch trình, checklist, ngân sách; không chép người, tiền, ảnh.
- **YC-CD-08** Trưởng đoàn xoá chuyến (xoá hết dữ liệu, không khôi phục, cần có mạng). Thành viên tự rời chuyến; trưởng đoàn không tự rời được.
- **YC-CD-09** Người còn tên trong khoản chi, góp quỹ hay tất toán thì chưa bỏ ra khỏi chuyến được.

### 4.3 Lịch trình và bản đồ (LT)

- **YC-LT-01** Lịch trình chia theo ngày; mỗi điểm dừng có giờ, nội dung (Xuất phát, Nghỉ ăn trưa…), vị trí, ghi chú, link Google Maps.
- **YC-LT-02** Chọn vị trí bằng tìm tên, dán link hoặc đoạn chia sẻ từ Google Maps, hoặc chạm lên bản đồ.
- **YC-LT-03** Mỗi ngày hiện bản đồ có đường đi, tổng km và thời gian lái; điểm dừng có cột cây số tính từ đầu ngày.
- **YC-LT-04** Nút "Chỉ đường" và "Mở Google Maps" mở ứng dụng bản đồ của máy, không cần khoá API.
- **YC-LT-05** Trưởng đoàn chọn cho thành viên sửa lịch trình hay không.
- **YC-LT-06** Khi đang đi, bấm "✓ Đã qua" để khoá điểm dừng; chỉ trưởng đoàn bỏ đánh dấu được.
- **YC-LT-07** Gửi lịch trình qua Zalo, Messenger dạng chữ thường (cả chuyến hoặc một ngày), tuỳ chọn kèm link bản đồ, ghi chú, thời tiết. Không kèm link mời.
- **YC-LT-08** Lịch trình hiện cảnh báo đường (sạt lở, ngập…) cách tuyến đường của ngày không quá 1,5 km.

### 4.4 Thời tiết (TT)

- **YC-TT-01** Dự báo thời tiết cho từng ngày của chuyến trong khoảng 15 ngày tới, theo các điểm dừng đã có vị trí.
- **YC-TT-02** Cảnh báo dông, mưa to, sương mù, băng giá, lạnh dưới 10°C kèm tên chỗ.
- **YC-TT-03** Chuyến còn xa thì báo ngày bắt đầu có dự báo. Lỗi mạng thì không hiện gì, không chặn chức năng khác.

### 4.5 Trợ lý AI (AI)

- **YC-AI-01** Gợi ý lịch trình theo mong muốn của đoàn (nơi đến, số ngày, sở thích), xem trước theo ngày rồi mới thêm.
- **YC-AI-02** Gợi ý lại không được tạo điểm dừng trùng với lịch đang có; người dùng chọn "Thay lịch cũ" hoặc "Chỉ thêm điểm mới".
- **YC-AI-03** Gợi ý checklist đồ mang theo, bỏ món đã có.
- **YC-AI-04** Kết quả AI luôn được lọc như dữ liệu người lạ. Hết lượt miễn phí hay chưa bật thì báo dễ hiểu, các chức năng khác vẫn chạy.
- **YC-AI-05** Chỉ dùng AI khi chuyến đang ở trạng thái Kế hoạch.

### 4.6 Đoàn xe, SOS và nhật ký (DX)

- **YC-DX-01** Khi đang đi, mỗi người bật chia sẻ vị trí; bản đồ đoàn xe hiện vị trí từng xe, báo xe mất tín hiệu (quá 5 phút) và xe cách đoàn (quá 3 km, từ 3 xe trở lên).
- **YC-DX-02** Chia sẻ vị trí giữ màn hình sáng và ghi tiết kiệm (tối đa 20 giây một lần) để nằm trong hạn mức miễn phí.
- **YC-DX-03** SOS: giữ nút 1,5 giây để gửi; băng đỏ hiện ở mọi màn của chuyến cho cả đoàn. Người báo có nút gọi 112/113/115 và SMS soạn sẵn link vị trí cho người thân trong hồ sơ (đi được khi không có 3G/4G).
- **YC-DX-04** Tuỳ chọn gửi kèm thông tin y tế trong tin SOS.
- **YC-DX-05** Nhật ký: tự ghi đường đã đi khi đang chia sẻ vị trí; thêm ảnh, ảnh tự gắn đúng chỗ trên đường đi theo GPS trong ảnh hoặc giờ chụp.
- **YC-DX-06** Tóm tắt chuyến: km mỗi ngày, chi phí mỗi người, mỗi km, hạng mục tốn nhất; tạo ảnh 1080×1350 có hình cung đường để khoe lên mạng.

### 4.7 Chi phí (CP)

- **YC-CP-01** Ghi khoản chi: số tiền, hạng mục (Xăng dầu, Phí BOT, Lưu trú, Ăn uống, Vé & khác), nội dung, ai trả (một thành viên hoặc quỹ chung), ngày của chuyến.
- **YC-CP-02** Cách chia: chia đều cho những người chọn, theo xe, theo số tiền từng người, theo phần. Chia đều và theo xe tính theo phần: thành viên 1 phần, người lớn đi cùng 1 phần, trẻ em đi cùng nửa phần / một phần / không tính (cài đặt chuyến "Trẻ em đi cùng khi chia đều tính"); bỏ tick được từng người đi cùng trong khoản chi.
- **YC-CP-03** Khoản chi mới mặc định người trả là thủ quỹ, không có thủ quỹ thì trưởng đoàn.
- **YC-CP-04** Màn Chi phí hiện tổng cả đoàn đã chi, quỹ còn, phần của mình, mình cần trả thêm hay được nhận lại bao nhiêu; danh sách khoản chi theo ngày, lọc theo hạng mục.
- **YC-CP-05** Ngân sách theo hạng mục, so với số đã chi.
- **YC-CP-06** Quỹ chung: ghi từng lần góp (ai, bao nhiêu, ngày); hiện quỹ còn hoặc quỹ thiếu.

### 4.8 Tất toán (TA)

- **YC-TA-01** Tính ai chuyển cho ai bao nhiêu để mọi người cân nhau (quy tắc ở mục 5).
- **YC-TA-02** Trưởng đoàn chọn cách: qua thủ quỹ (mặc định, mỗi người chỉ giao dịch với thủ quỹ) hoặc chuyển thẳng (ít lần chuyển nhất). Đã có khoản xác nhận thì không đổi cách.
- **YC-TA-03** Mỗi lần chuyển có mã VietQR điền sẵn số tiền và nội dung, quét bằng app ngân hàng nào cũng được.
- **YC-TA-04** Người nhận (hoặc trưởng đoàn) bấm "Xác nhận đã nhận".
- **YC-TA-05** Người sẽ được nhận tiền mà chưa có tài khoản nhận tiền thì được nhắc ở màn Thành viên.
- **YC-TA-06** Trưởng đoàn chốt sổ khi chuyến đã đi xong; chốt rồi không ai thêm, sửa khoản chi; mở lại sổ được.

### 4.9 Thành viên, xe, checklist (TV)

- **YC-TV-01** Danh sách thành viên theo xe, vai trò, tài khoản nhận tiền, hạng bằng lái, sở thích; tóm tắt cả đoàn ("2 người ăn chay").
- **YC-TV-02** Trưởng đoàn thêm xe (tên, biển số, hoặc lấy từ Xe của tôi), xếp người vào xe, đặt thủ quỹ. Không còn thêm hộ người không dùng app: mỗi thành viên khai **người đi cùng** (tối đa 20; tên, người lớn/trẻ em, tuổi, quan hệ, lưu ý) khi tạo, vào chuyến hoặc ở màn Thành viên; trưởng đoàn sửa hộ được; có "Lấy từ chuyến trước". Số người cả đoàn ghi "11 người: 6 TK, 3 NL, 2 TE"; xe đếm cả người đi cùng; lưu ý của người đi cùng gộp vào "Cả đoàn lưu ý".
- **YC-TV-05** Trưởng đoàn chuyển tên cũ: người không dùng app thành người đi cùng của một thành viên; khách cũ đã vào lại bằng tài khoản mới thì chuyển phần tiền sang tài khoản đó. Mọi khoản chi, góp quỹ, tất toán cộng sang người nhận, số dư cả đoàn giữ nguyên; cần có mạng.
- **YC-TV-03** Mỗi người tự sửa tên, số điện thoại, tài khoản nhận tiền của mình, kể cả khi chuyến đã khoá.
- **YC-TV-04** Checklist đồ mang theo, có mẫu "đi đường núi" và gợi ý AI; đánh dấu đã chuẩn bị.

### 4.10 Khám phá (KP)

- **YC-KP-01** Trưởng đoàn chia sẻ lịch trình của chuyến lên Khám phá (chỉ điểm dừng; không tiền, người, ảnh).
- **YC-KP-02** Ai đăng nhập cũng xem, tìm (không dấu) và chép lịch trình thành chuyến mới của mình; đếm lượt chép.
- **YC-KP-03** Có sẵn vài lịch trình gợi ý soạn trong app.

### 4.11 Muốn đi (MD)

- **YC-MD-01** Lưu chỗ muốn đi: tên (bắt buộc), loại (Địa danh / Cung đường / Tour), link bài viết hoặc trang tour, ở đâu, số ngày, tháng đẹp, giá tham khảo mỗi người, ghi chú.
- **YC-MD-02** Nút "Dán link vừa chép" tách link và lấy dòng đầu làm tên. Trên Android đã cài app, chia sẻ link từ trình duyệt, Facebook… thẳng vào app.
- **YC-MD-03** Danh sách Muốn đi / Đã đi, lọc theo loại, tìm khi nhiều mục; chỗ đang mùa đẹp lên đầu, có nhãn "Đang mùa đẹp".
- **YC-MD-04** "Lên kế hoạch chuyến này" mở Tạo chuyến điền sẵn tên, nơi đến, số ngày; tạo xong mục đó ghi đã lên kế hoạch và có link sang chuyến.
- **YC-MD-05** Chỉ chính mình xem được danh sách này.

### 4.12 Tiện ích (TI)

- **YC-TI-01** Khẩn cấp: toạ độ GPS hiện tại (đọc cho tổng đài), chép, xem bản đồ; gọi 112, 113, 114, 115; SMS soạn sẵn kèm vị trí cho người thân hoặc người khác. Không lưu gì lên máy chủ.
- **YC-TI-02** Tìm quanh đây: cây xăng, trạm sạc, sửa xe, bệnh viện, ATM, chỗ ngủ quanh vị trí, xếp gần trước, có giờ mở, số điện thoại, chỉ đường.
- **YC-TI-03** Chia tiền nhanh (ngoài chuyến): nhập tổng tiền, số người, "Tôi cùng chia / Tôi chỉ trả hộ", ra mã VietQR mỗi người một phần; hỗ trợ một người trả hộ nhiều người; gửi ảnh QR kèm chữ.
- **YC-TI-04** Cảnh báo đường: báo sạt lở, ngập, đường xấu, thi công, tắc, sương mù tại vị trí hiện tại; người khác bấm "Vẫn còn" hoặc "Hết rồi"; tự hết hạn (tối đa 3 ngày).

### 4.13 Xe của tôi (XE)

- **YC-XE-01** Lưu xe: tên, biển số, loại thân xe, màu, công suất, mức tiêu hao, hạn đăng kiểm, bảo hiểm TNDS, bảo hiểm thân vỏ.
- **YC-XE-02** Nhắc hạn trong 30 ngày; số việc sắp đến hạn hiện trên tab Cá nhân; thêm nhắc vào Lịch của máy bằng tệp `.ics`.
- **YC-XE-03** Sổ bảo dưỡng: ngày, số km, việc làm, chi phí, gara, hẹn lần sau; nhắc khi còn 30 ngày hoặc 1.000 km.
- **YC-XE-04** Nhật ký đổ xăng: tính mức tiêu hao thực tế giữa hai lần đổ đầy; dùng số này để ước tính xăng cho chuyến.

### 4.14 Sổ cung đường (SC)

- **YC-SC-01** Tổng hợp mọi chuyến đã đi: số chuyến, tổng km, các tỉnh đã đặt chân tới, bản đồ mọi cung đường.

### 4.15 Câu lạc bộ (CLB)

- **YC-CLB-01** Mỗi người lập tối đa 3 CLB (người lập là chủ nhiệm); vào CLB của người khác không giới hạn. CLB có tên, khu vực, giới thiệu, màu huy hiệu, Ẩn (chỉ vào bằng mã) hay Công khai (hiện trong Tìm CLB).
- **YC-CLB-02** Mã mời 8 ký tự, link `/c/<mã>`, QR, gửi Zalo, chép; đổi mã thì mã cũ hết hiệu lực. CLB tự chọn người có mã "Vào thẳng" hay "Phải duyệt".
- **YC-CLB-03** Phải duyệt: người xin kèm lời nhắn; chủ nhiệm, quản lý duyệt, từ chối (7 ngày sau mới xin lại được) hoặc chặn. Người xin thấy CLB "Đang chờ duyệt" ở tab CLB và huỷ được.
- **YC-CLB-04** Vai trò: chủ nhiệm (một người) đặt, bỏ quản lý, chuyển chủ nhiệm, xoá CLB; quản lý sửa thông tin, mời, duyệt, bỏ và chặn thành viên thường; ai cũng tự rời được trừ chủ nhiệm (phải chuyển quyền trước). Người bị chặn không vào, không xin vào được cho đến khi được bỏ chặn.
- **YC-CLB-06** Tìm CLB (`/clb/tim`): CLB công khai, tìm không dấu theo tên, khu vực, giới thiệu, đông người lên trước; hiện tên, khu vực, số thành viên, giới thiệu, không thấy thành viên. Xin vào từ đây luôn phải duyệt (kể cả CLB đặt mã "vào thẳng"), kèm lời nhắn; yêu cầu ghi "Từ Tìm CLB" hay "Có mã".
- **YC-CLB-05** Xoá CLB cần mạng, chạy trên máy chủ nhiệm (không có Cloud Functions): xoá yêu cầu, người bị chặn, thành viên, mã mời rồi CLB; hỏng giữa chừng thì bấm lại. Tab CLB tự bỏ CLB đã xoá, đã rời, bị bỏ khỏi danh sách.

- **YC-CLB-07** Chuyến của CLB: khi tạo, sửa chuyến, trưởng đoàn chọn CLB mình đang ở (hoặc không) và chế độ Công khai / Riêng tư (công khai chỉ khi có CLB; chuyến cũ là riêng tư, không gắn CLB). Chuyến công khai hiện ở mục "Chuyến của CLB" trên trang CLB (tên, ngày, nơi đến, trưởng đoàn, số người); người trong CLB bấm Vào chuyến là vào thẳng. Trang CLB có nút "+ Tạo chuyến" (chọn sẵn CLB, công khai).
- **YC-CLB-08** Vào bằng mã mời (`/j/<mã>`) nay là **gửi yêu cầu**: người xin khai tên, thông tin chép vào thành viên, người đi cùng; trưởng đoàn duyệt, từ chối (7 ngày sau xin lại) hoặc chặn ở màn Thành viên; trang chủ của trưởng đoàn có số đỏ "n xin vào" trên chuyến. Người xin thấy chuyến "Đang chờ trưởng đoàn duyệt" ở đầu tab Chuyến đi, huỷ được; duyệt xong chuyến tự hiện.
- **YC-CLB-09** Mời từ CLB: ai trong chuyến cũng mời được người cùng CLB với mình (màn Thành viên › Mời từ CLB › tick người › Gửi). Người được mời thấy lời mời ở đầu tab Chuyến đi (số đỏ trên tab): Vào chuyến / Bỏ qua. Lời mời của trưởng đoàn thì vào thẳng; của người khác thì thành yêu cầu chờ duyệt.

- **YC-NG-01** Thẻ người: bấm vào một người ở danh sách thành viên CLB (ai cũng bấm được; quản lý có thêm nút quản lý) hoặc "Xem thẻ người" ở màn Thành viên của chuyến
  thì hiện tên, ảnh, xe đang đi (tên, kiểu, màu), các CLB chung, nút gọi và biển số nếu người đó cho hiện. Người chưa mở app bản mới thì chỉ hiện tên, ảnh đã biết.
- **YC-NG-02** Tôi › Thẻ người: chọn xe hiện trên thẻ (hoặc không hiện xe), bật tắt hiện số điện thoại, biển số (mặc định tắt), xem trước thẻ.
- **YC-NG-04** Trưởng đoàn thêm xe cho chuyến từ thẻ của thành viên ("+ Xe của Tuấn: Xpander" ở mục Xe), tự xếp người đó vào xe.

### 4.16 Cài app và giao diện (GD)

- **YC-GD-01** Hướng dẫn cài lên màn hình chính theo từng môi trường (iPhone, Android, máy tính, trình duyệt trong Facebook/Zalo); đã cài thì không nhắc.
- **YC-GD-02** Hai giao diện: "Cột cây số" (mặc định) và "Núi rừng"; chọn ở trang Cá nhân, nhớ trên máy.

---

## 5. Quy tắc tiền

Đây là phần không được sai: mọi máy trong đoàn phải ra cùng một con số.

1. **Số nguyên đồng.** Tiền luôn là số nguyên đồng, không bao giờ dùng số thực.
2. **Phần của mỗi người lưu sẵn.** Mỗi khoản chi lưu luôn phần của từng người (`shares`), tổng đúng bằng số tiền khoản chi. Chỉ chia lại khi sửa khoản chi đó, để đổi quy tắc về sau không làm lệch sổ cũ.
3. **Làm tròn.** Mỗi phần làm tròn đến 1.000 đ; phần lẻ dồn cho người trả (người trả không nằm trong danh sách chia thì dồn cho người đầu tiên).
4. **Quỹ chung là một "thành viên ảo".** Khoản chi trả bằng quỹ ghi người trả là quỹ. Khi tất toán, số dư của quỹ cộng vào thủ quỹ (người đang cầm tiền quỹ).
5. **Quỹ còn** hiển thị cho mọi người = tổng góp − tổng chi (mọi khoản, ai trả cũng tính); âm thì ghi "Quỹ thiếu".
6. **Tiền quỹ thủ quỹ đang cầm** = tổng góp − các khoản trả bằng quỹ; chỉ dùng khi tính số dư.
7. **Số dư mỗi người** = đã trả (gồm góp quỹ) − phần phải chịu. Dương là được nhận lại, âm là phải trả thêm.
8. **Tất toán tham lam:** ghép người âm nhiều nhất với người dương nhiều nhất cho tới khi hết; hoà thì theo thứ tự thành viên, nên mọi máy ra cùng kết quả.
9. **Hai cách tất toán:** qua thủ quỹ (ai âm chuyển cho thủ quỹ, ai dương được thủ quỹ chuyển lại) hoặc chuyển thẳng. Chuyến cũ chưa chọn mà đã có khoản xác nhận thì coi là chuyển thẳng.
10. **Chia theo phần khi có người đi cùng** (bản 2.0): phần tính bằng số nguyên nửa phần (`split.units`: thành viên 2, người lớn đi cùng 2, trẻ em 1 / 2 / 0); khoản chi lưu cả id người đi cùng đã tính (`split.with`). Người đi cùng không có số dư riêng: `shares` vẫn theo thành viên. Sửa người đi cùng hay cài đặt trẻ em không đổi khoản chi đã ghi.
11. **Chia tiền nhanh** (ngoài chuyến): mỗi phần làm tròn 1.000 đ; "cùng chia" thì phần lẻ mình chịu; "chỉ trả hộ" thì làm tròn lên để không hụt.

Mọi thay đổi ở phần tính tiền phải có test tự động.

---

## 6. Yêu cầu phi chức năng

### 6.1 Thiết bị và cài đặt

- **YC-PF-01** Ưu tiên điện thoại; màn rộng nhất vẫn giữ khổ điện thoại (khoảng 450 px) ở giữa.
- **YC-PF-02** Chạy tốt từ màn 320 px; cài được lên màn hình chính iPhone, Android.

### 6.2 Dùng khi mất sóng

- **YC-PF-03** Mọi thao tác ghi (chi tiêu, lịch trình, góp quỹ…) không chờ máy chủ: ghi vào bộ nhớ máy trước, có sóng thì tự gửi.
- **YC-PF-04** Dịch vụ bên ngoài (bản đồ, thời tiết, tìm quanh đây) lỗi thì app vẫn chạy, chỉ thiếu phần đó.
- **YC-PF-05** SOS và màn Khẩn cấp có đường SMS, gọi điện, không phụ thuộc 3G/4G.

### 6.3 Dễ dùng, trợ năng

- **YC-PF-06** Chữ theo cỡ chữ của máy (Dynamic Type trên iPhone). Chữ to không được đè nhau, tràn khỏi nút hay gãy từng chữ; kiểm tra ở 320 px, 375 px và chữ gốc 25 px.
- **YC-PF-07** Vùng chạm tối thiểu 44 px; viền ô nhập đủ tương phản (≥ 3:1).
- **YC-PF-08** Không dùng hộp chọn kiểu `<select>`: chọn một trong nhiều dùng bảng chọn từ đáy màn (có tìm không dấu khi nhiều lựa chọn), ít lựa chọn dùng nút.
- **YC-PF-09** Nút Lưu của form luôn thấy ở đáy màn khi cuộn. Nút quay lại về đúng màn trước như nút Back của máy.
- **YC-PF-10** Thao tác xoá hoặc không hoàn tác được phải hỏi lại. Lỗi hiện ngay cạnh chỗ thao tác.
- **YC-PF-11** Tôn trọng cài đặt "Giảm chuyển động" của máy.

### 6.4 Ngôn ngữ và giao diện

- **YC-PF-12** Toàn bộ chữ bằng tiếng Việt, câu ngắn, rõ, không thuật ngữ kỹ thuật; không viết hoa toàn bộ nhãn.
- **YC-PF-13** Bộ nhận diện "Cột cây số": màu nhựa đường, đỏ cột cây số, vàng vạch kẻ đường, xanh biển chỉ dẫn; chữ Barlow. Màu khung vàng chỉ dành cho lỗi, cảnh báo.

### 6.5 Riêng tư và bảo mật

- **YC-PF-14** Dữ liệu chuyến chỉ thành viên chuyến đó đọc được; hồ sơ, xe, Muốn đi chỉ chính chủ đọc được. Luật truy cập kiểm tra ở máy chủ (Firestore rules), có test tự động.
- **YC-PF-15** Mọi dữ liệu đọc từ máy chủ, từ người khác hay từ AI đều được lọc trước khi hiện hoặc ghi lại (link chỉ nhận http/https, giới hạn độ dài).
- **YC-PF-16** Không gửi thông tin y tế ra ngoài chuyến trừ khi người dùng bật gửi kèm khi SOS.

### 6.6 Chi phí vận hành

- **YC-PF-17** Nằm trong hạn mức miễn phí của Firebase Spark: ghi vị trí thưa, giữ kết quả dịch vụ ngoài trong bộ nhớ đệm, không gọi lặp.

---

## 7. Ràng buộc và dịch vụ bên ngoài

### 7.1 Ràng buộc

- Firebase gói Spark (miễn phí): Hosting, Auth, Firestore (Singapore). Không có Cloud Functions, Cloud Storage, nên:
  - mọi tính toán (chia tiền, tất toán, VietQR) chạy trên máy người dùng;
  - ảnh thu nhỏ rồi lưu thẳng vào Firestore (dưới 1 MB một bản ghi);
  - không có máy chủ gửi thông báo đẩy; nhắc hạn bằng tệp lịch `.ics`;
  - không tự đọc nội dung trang web khác (ví dụ tiêu đề bài viết) vì trình duyệt chặn.
- Google Maps Platform không thanh toán được từ Việt Nam, nên bản đồ dùng dịch vụ OpenStreetMap miễn phí.

### 7.2 Dịch vụ dùng

| Dịch vụ | Dùng cho | Ghi chú |
| --- | --- | --- |
| OpenFreeMap + MapLibre | Nền bản đồ | Miễn phí, không khoá |
| Photon | Tìm địa điểm theo tên | Miễn phí |
| OSRM (FOSSGIS) | Tính đường, km, thời gian lái | Miễn phí, không SLA |
| Overpass API | Tìm quanh đây | Miễn phí; ghi "© OpenStreetMap" |
| Open-Meteo | Thời tiết | Miễn phí; ghi nguồn "Open-Meteo" |
| Gemini qua Firebase AI Logic | Trợ lý AI | Gói miễn phí, cần App Check (reCAPTCHA Enterprise) |
| VietQR (chuẩn NAPAS) | Mã QR chuyển khoản | Tạo trên máy, không gọi máy chủ |

Các dịch vụ dùng chung không có cam kết chất lượng: gọi ít, chịu lỗi, app vẫn chạy khi chúng hỏng.

---

## 8. Dữ liệu

| Nơi lưu | Nội dung | Ai đọc |
| --- | --- | --- |
| `users/{uid}` | Danh sách chuyến, chuyến đang xin vào (`tripAsks`), CLB (`clubIds`), hồ sơ | Chính chủ |
| `users/{uid}/cars` (+ `logs`, `fuel`) | Xe, sổ bảo dưỡng, đổ xăng | Chính chủ |
| `users/{uid}/ideas` | Chỗ muốn đi | Chính chủ |
| `invites/{code}` | Mã mời → chuyến hoặc CLB (`kind: 'club'`) | Ai đăng nhập tra được một mã |
| `clubs/{id}` (+ `members`, `requests`, `blocked`) | CLB, thành viên, yêu cầu vào, người bị chặn | Thành viên CLB (yêu cầu, chặn: chủ nhiệm, quản lý; người xin đọc yêu cầu của mình) |
| `makers/{uid}` | CLB mình đã lập (tối đa 3) | Chính chủ |
| `people/{uid}` | Thẻ người: tên, ảnh, xe, SĐT và biển số nếu cho hiện | Ai đăng nhập cũng đọc được khi biết uid (không liệt kê được); chỉ chính chủ ghi |
| `clubs/{id}/trips/{tripId}` | Bảng chuyến: chuyến công khai của CLB (tóm tắt) | Thành viên CLB |
| `trips/{id}/requests`, `trips/{id}/blocked` | Yêu cầu vào chuyến, người bị chặn | Trưởng đoàn (người xin đọc yêu cầu của mình) |
| `tripInvites/{tripId}_{uid}` | Lời mời vào chuyến trong app | Người mời, người được mời |
| `clubDirectory/{id}` | CLB công khai: tên, khu vực, giới thiệu, màu, số thành viên | Ai đăng nhập |
| `trips/{id}` | Thông tin chuyến | Thành viên |
| `trips/{id}/members, vehicles, stops, days, checklist, budget, expenses, fund, settlements` | Dữ liệu chuyến | Thành viên |
| `trips/{id}/live, alerts, tracks, photos, photoFull` | Vị trí, SOS, đường đi, ảnh | Thành viên |
| `templates/{tripId}` | Lịch trình chia sẻ lên Khám phá | Ai đăng nhập |
| `reports/{id}` | Cảnh báo đường | Ai đăng nhập |

Chi tiết từng trường ở `src/data/types.ts` và các tệp trong `src/lib/`; luật truy cập ở `firestore.rules`.

---

## 9. Ngoài phạm vi và giới hạn đã biết

- Không có thông báo đẩy (cần máy chủ, gói trả phí).
- Trình duyệt không đọc GPS khi tắt màn hình hay app chạy nền: chia sẻ vị trí cần để màn hình sáng. Đây là giới hạn của web app.
- iPhone không cho web app nhận nội dung chia sẻ từ app khác; dùng nút dán.
- Link Google Maps rút gọn (`maps.app.goo.gl`) không đọc được toạ độ; app lấy tên chỗ trong đoạn chia sẻ để tìm.
- Không có chat trong chuyến (đoàn đã dùng Zalo); app gửi lịch trình sang Zalo thay vì làm chat riêng.
- Không đặt phòng, đặt tour, thanh toán trong app.
- Không hỗ trợ nhiều loại tiền tệ; chỉ đồng Việt Nam.

---

## 10. Thuật ngữ

| Từ | Nghĩa |
| --- | --- |
| Chuyến | Một chuyến đi của một đoàn, có ngày đi, ngày về |
| Điểm dừng | Một chỗ trong lịch trình của một ngày |
| Quỹ chung | Tiền cả đoàn góp trước, thủ quỹ giữ và chi |
| Tất toán | Tính và chuyển tiền để mọi người cân nhau cuối chuyến |
| Chốt sổ | Khoá phần tiền của chuyến, không thêm, sửa khoản chi nữa |
| Mã mời | 6 ký tự để vào chuyến |
| Khách cũ | Tài khoản ẩn danh tạo trước bản 2.0 |
| PWA | Web app cài được lên màn hình chính như app thật |
| VietQR | Chuẩn mã QR chuyển khoản liên ngân hàng ở Việt Nam |
