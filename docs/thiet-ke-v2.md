# Cung đường 2.0: bản thiết kế (chờ duyệt)

Bản này mô tả app sau khi nâng cấp: lấy **con người** làm chủ thể, có **CLB**, chuyến đi gắn với CLB.
Vẫn trên repo cũ, dữ liệu cũ, công nghệ cũ (React, Firebase gói Spark miễn phí). Chưa làm gì cho tới khi chủ dự án duyệt.

Tài liệu gốc: `docs/dac-ta-yeu-cau.md` (app hiện tại). Các mã YC ở đây nối tiếp mã trong đó.

---

## 1. Thay đổi lớn nhất, tóm trong 5 dòng

1. **Ai dùng app cũng phải đăng nhập.** Bỏ chế độ khách. Mỗi người có một tài khoản, một hồ sơ, một garage xe.
2. **Có CLB.** Ai cũng tạo được CLB, vào CLB người khác bằng mã mời, hoặc tìm CLB rồi xin vào và chờ duyệt (giống app Pickleball).
3. **Chuyến đi vẫn như cũ** (tạo, mời bằng mã), thêm: chuyến có thể thuộc một CLB; người trong cùng CLB gửi lời mời chuyến cho nhau ngay trong app.
4. **Sắp lại thanh tab:** Chuyến đi · CLB · Xe · Tiện ích · Tôi. Muốn đi gộp vào Chuyến đi.
5. **Dữ liệu cũ giữ nguyên.** Chuyến, tiền, lịch trình, xe cũ không đổi. Khách cũ được mời liên kết tài khoản để giữ chuyến.

---

## 2. Đăng nhập bắt buộc

### 2.1 Cách đăng nhập

| Cách | Có làm | Lý do |
| --- | --- | --- |
| Google | Có (đang có) | Phần lớn người dùng Android, nhiều người iPhone có sẵn |
| Email + mật khẩu | **Thêm mới** | Cho người không muốn dùng Google; miễn phí trên gói Spark; có "Quên mật khẩu" gửi email đặt lại |
| Số điện thoại (mã OTP qua SMS) | Không | Firebase tính tiền SMS, phải bật thanh toán, mà thanh toán Google từ Việt Nam đang không được |
| Apple | Không (để sau) | Cần tài khoản Apple Developer 99 USD/năm |
| Khách (ẩn danh) | **Bỏ** | Theo yêu cầu: ai dùng cũng phải đăng nhập |

### 2.2 Luồng

```
Mở app lần đầu ──► Màn chào (slogan, 3 dòng app làm gì)
                    [Tiếp tục với Google]
                    [Dùng email]  ──► Đăng nhập / Tạo tài khoản / Quên mật khẩu
                         │
                         ▼
               Lần đầu: Tạo hồ sơ  tên (lấy sẵn từ Google, sửa được), số điện thoại, ảnh
                         │
                         ▼
                 Tab Chuyến đi
```

- **YC-DN-01** Chưa đăng nhập thì chỉ thấy màn chào và màn đăng nhập; mọi đường dẫn khác đưa về đó.
- **YC-DN-02** Mở link mời (`/j/MÃ` chuyến, `/c/MÃ` CLB) khi chưa đăng nhập: app nhớ mã, đăng nhập xong thì đi tiếp đúng chỗ.
- **YC-DN-03** Lần đầu đăng nhập phải có tên hiển thị (điền sẵn tên tài khoản Google). Tên, ảnh này dùng chung cho mọi CLB, chuyến (vẫn sửa riêng tên trong một chuyến được như hiện nay).
- **YC-DN-05** Không có bước tự chọn "Tôi là ai" ở bất cứ đâu: tài khoản đăng nhập chính là người đó. Vào CLB, vào chuyến là vào bằng chính tài khoản của mình, với tên trong hồ sơ.
- **YC-DN-04** Luật Firestore chặn tài khoản ẩn danh tạo CLB, tạo chuyến, vào chuyến mới.

### 2.3 Khách cũ (đang dùng tài khoản ẩn danh)

- Mở app thấy màn **"Giữ lại chuyến của bạn"**: đăng nhập Google hoặc tạo tài khoản email. App **liên kết** vào tài khoản khách đang có, nên giữ nguyên mọi chuyến, tiền, vai trò (không phải chuyển dữ liệu).
- Nếu tài khoản Google đó **đã dùng app trước đây** (không liên kết được): app báo rõ và cho chọn
  (a) dùng email khác để giữ chuyến của khách, hoặc
  (b) đăng nhập tài khoản cũ, vào lại chuyến bằng mã mời; trưởng đoàn dùng **Gộp tên** (mục 6) để chuyển phần tiền của tên khách cũ sang tài khoản này.
- Chưa liên kết thì vẫn xem được chuyến cũ nhưng không tạo, vào chuyến hay CLB mới.

---

## 3. Con người là chủ thể

Mọi thứ xoay quanh **một người**: hồ sơ của tôi, xe của tôi, CLB tôi ở, chuyến tôi đi, chỗ tôi muốn đi.

| Thứ | Thuộc về | Ai thấy |
| --- | --- | --- |
| Hồ sơ đầy đủ (SĐT, tài khoản nhận tiền, người thân, y tế, bằng lái…) | Người | Chỉ mình |
| **Thẻ người** (tên, ảnh, xe đang đi, tuỳ chọn SĐT) | Người | Người cùng CLB, cùng chuyến |
| Xe, sổ bảo dưỡng, đổ xăng | Người | Chỉ mình; thẻ người chỉ hiện tên xe, màu, (tuỳ chọn) biển số |
| Muốn đi | Người | Chỉ mình |
| CLB | Nhóm người | Thành viên CLB |
| Chuyến đi | Nhóm người | Thành viên chuyến |

- **YC-NG-01** Thẻ người: bấm vào một người ở danh sách thành viên CLB hay chuyến thì hiện tên, ảnh, xe, các CLB chung, nút gọi (nếu người đó cho hiện SĐT).
- **YC-NG-02** Người tự chọn cho hiện những gì trên thẻ (SĐT, biển số) trong Hồ sơ.
- **YC-NG-03** Xe: như "Xe của tôi" hiện nay (đăng kiểm, bảo hiểm, bảo dưỡng, đổ xăng, nhắc hạn), đưa lên thành một tab riêng.

---

## 4. Phân hệ CLB

### 4.1 Vai trò

| Vai trò | Số lượng | Làm được |
| --- | --- | --- |
| Chủ nhiệm | 1 (người tạo) | Mọi việc; chuyển quyền chủ nhiệm; xoá CLB |
| Quản lý | Tuỳ ý | Duyệt, từ chối yêu cầu; đổi mã mời; bỏ, chặn thành viên thường; sửa thông tin CLB |
| Thành viên | | Xem thành viên, bảng chuyến đi; chia sẻ chuyến; mời người cùng CLB vào chuyến; rời CLB |

### 4.2 Vào CLB: hai đường (theo cách của app Pickleball)

```
Đường 1: MÃ MỜI                          Đường 2: TỰ XIN VÀO
Quản lý gửi link /c/MÃ qua Zalo          Tab CLB › Tìm CLB (danh sách CLB công khai, tìm không dấu)
        │                                        │
Người nhận mở link, đăng nhập            Bấm "Xin vào", ghi lời nhắn (tuỳ chọn)
        │                                        │
  ┌─────┴────────────┐                    Chờ duyệt (hiện "Đang chờ duyệt" trên thẻ CLB)
  │ CLB mặc định:    │                           │
  │ vào thẳng        │                    Quản lý thấy số yêu cầu trên tab CLB
  │ CLB bật "duyệt   │                    ──► Duyệt: vào CLB
  │ cả khi có mã":   │                    ──► Từ chối: người xin thấy "Bị từ chối", xin lại sau 7 ngày
  │ chờ duyệt ───────┼──►                 ──► Chặn: không xin lại được
  └──────────────────┘
```

- **YC-CLB-01** Tạo CLB: tên, khu vực (ví dụ Hà Nội), giới thiệu ngắn, màu/biểu tượng, **công khai** (hiện trong Tìm CLB) hay **ẩn** (chỉ vào bằng mã).
- **YC-CLB-02** Mã mời CLB 8 ký tự (khác kiểu mã chuyến để không nhầm), link `/c/MÃ`, gửi qua Zalo, có mã QR. Quản lý đổi mã được (mã cũ hết hiệu lực).
- **YC-CLB-03** Tuỳ chọn "Có mã cũng phải duyệt" (mặc định tắt).
- **YC-CLB-04** Tìm CLB: chỉ CLB công khai, hiện tên, khu vực, số thành viên, giới thiệu. Không thấy thành viên, chuyến khi chưa vào.
- **YC-CLB-05** Yêu cầu: người xin có lời nhắn; quản lý duyệt, từ chối, chặn. Bị từ chối thì 7 ngày sau mới xin lại.
- **YC-CLB-06** Thành viên tự rời; quản lý bỏ hoặc chặn thành viên thường; chủ nhiệm không rời được khi chưa chuyển quyền.
- **YC-CLB-07** Chủ nhiệm xoá CLB (chuyến đi của CLB không bị xoá, chỉ bỏ gắn CLB).
- **YC-CLB-08** Mỗi người tạo tối đa 5 CLB (chống rác danh sách công khai). Vào bao nhiêu CLB cũng được.
- **YC-CLB-09** Dữ liệu CLB này không đọc được từ CLB khác; không ai liệt kê được mọi CLB trừ danh sách công khai.

### 4.3 Màn hình CLB

```
┌ Tab CLB ───────────────────────┐    ┌ CLB Phượt Hà Nội ─────────────┐
│ CLB của tôi                    │    │ Hà Nội · 42 thành viên         │
│ ▸ Phượt Hà Nội      3 chuyến   │    │ [Bảng chuyến] [Thành viên] [⋯] │
│   Chủ nhiệm · 2 yêu cầu ●      │    │                                │
│ ▸ Offroad Tây Bắc   1 chuyến   │    │ Sắp đi                         │
│ ▸ Gia đình Nguyễn   đang chờ   │    │ ▸ Hà Giang 4N3Đ  12/3–15/3     │
│   duyệt                        │    │   Tuấn · 6/8 người             │
│                                │    │   [Xem] [Xin vào chuyến]       │
│ [Nhập mã CLB] [Tìm CLB]        │    │ ▸ Mộc Châu mùa mận …           │
│                                │    │ Đã đi                          │
│ ┌ SaveBar ───────────────────┐ │    │ ▸ Tà Xùa 2N1Đ …                │
│ │      Tạo CLB mới           │ │    │                                │
│ └────────────────────────────┘ │    │ [Tạo chuyến cho CLB]           │
└────────────────────────────────┘    └────────────────────────────────┘
```

Trong CLB có: **Bảng chuyến** (chuyến của CLB và chuyến thành viên chia sẻ), **Thành viên** (thẻ người, vai trò, xe),
**Yêu cầu** (quản lý, có số đỏ), **Mã mời**, **Thông tin CLB** (sửa, công khai/ẩn, duyệt cả khi có mã, chuyển chủ nhiệm, xoá, rời).

---

## 5. Chuyến đi và CLB

Chuyến đi **giữ nguyên toàn bộ** chức năng hiện có (lịch trình, đoàn xe, chi phí, tất toán, nhật ký…). Thêm:

- **YC-CD-10 Chuyến của CLB.** Tạo chuyến từ trong CLB (hoặc chọn CLB khi tạo) thì chuyến gắn CLB đó và hiện trên Bảng chuyến của CLB.
  Thành viên CLB thấy tên, ngày, nơi đi/đến, trưởng đoàn, số người; **chưa thấy** chi phí, lịch trình chi tiết cho tới khi vào chuyến.
- **YC-CD-11 Chia sẻ chuyến lên CLB.** Chuyến tạo ngoài CLB: thành viên chuyến bấm "Chia sẻ lên CLB" (chọn CLB mình đang ở) để đưa lên Bảng chuyến.
- **YC-CD-12 Vào chuyến từ CLB.** Trên Bảng chuyến, người cùng CLB bấm "Vào chuyến": app dùng mã mời của chuyến, không phải gõ mã.
  Trưởng đoàn có thể tắt "Cho người trong CLB tự vào" thì nút đổi thành "Xin vào chuyến" và trưởng đoàn duyệt.
- **YC-CD-13 Mời người cùng CLB.** Ở màn Thành viên của chuyến: "Mời từ CLB" › chọn CLB › tick người › Gửi.
  Người được mời thấy lời mời ở đầu tab Chuyến đi (có số đỏ): **Vào chuyến** hoặc **Bỏ qua**.
- **YC-CD-14** Ai đang ở chuyến đều gửi được lời mời (như đang gửi mã qua Zalo). Chỉ gửi được cho người **cùng CLB** với mình; người lạ vẫn dùng mã mời như cũ.
- **YC-CD-15** Vào chuyến bằng mã mời vẫn như cũ, chỉ khác là phải đăng nhập trước.
- **YC-CD-16** Trưởng đoàn thêm xe cho thành viên từ thẻ người (xe người đó khai), thay vì gõ lại tên xe, biển số.

---

## 6. Gộp tên (người thêm hộ, khách cũ)

Hiện trưởng đoàn thêm hộ được "người không dùng app" (để chia tiền cho đúng). Giữ nguyên, vì vẫn cần cho trẻ em, người lớn tuổi không có app.
Thêm: **người đó sau này đăng nhập và vào chuyến bằng mã mời như mọi người**, rồi **trưởng đoàn** gộp tên thêm hộ vào tài khoản đó.
Người vào chuyến không phải tự chọn mình là ai (không có bước "Tôi là ai").

- **YC-NT-01** Ở màn Thành viên, trưởng đoàn bấm vào một tên thêm hộ › "Gộp vào thành viên…" › chọn một thành viên đã đăng nhập › xác nhận.
- **YC-NT-02** Máy trưởng đoàn chuyển mọi khoản chi, góp quỹ, tất toán của tên thêm hộ sang thành viên đó rồi xoá tên thêm hộ (một lần ghi, tối đa 450 thay đổi; cần có mạng).
- **YC-NT-03** Dùng cùng cách cho tên của khách cũ không liên kết được tài khoản (mục 2.3).

---

## 7. Sắp xếp lại phân hệ

### 7.1 Thanh tab mới (5 tab)

| Tab | Gồm | Từ đâu sang |
| --- | --- | --- |
| **Chuyến đi** | Lời mời chuyến (nếu có) · Đang đi · Sắp đi · Đã đi · Đã huỷ; nút đổi sang **Muốn đi** | Chuyến đi + Muốn đi gộp lại |
| **CLB** | CLB của tôi, Tìm CLB, Nhập mã, Tạo CLB | Mới |
| **Xe** | Xe của tôi, nhắc hạn, sổ bảo dưỡng, đổ xăng | Từ Cá nhân lên tab riêng |
| **Tiện ích** | Khẩn cấp, Tìm quanh đây, Chia tiền nhanh, Khám phá, Cảnh báo đường | Giữ nguyên |
| **Tôi** | Hồ sơ, thẻ người (xem trước), Sổ cung đường, nhắc hạn bằng lái, tài khoản đăng nhập, giao diện, cài app, đăng xuất | Cá nhân đổi tên |

Số đỏ trên tab: **Chuyến đi** (lời mời chuyến), **CLB** (yêu cầu chờ duyệt, nếu là quản lý), **Xe** (việc sắp đến hạn).

### 7.2 Giữ nguyên, không đổi

Toàn bộ bên trong một chuyến (Tổng quan, Lịch trình, Đoàn xe, Chi phí, Thêm), quy tắc tiền, trạng thái chuyến, AI, thời tiết,
SOS, nhật ký, tóm tắt chuyến, Khám phá, Chia tiền nhanh, Cảnh báo đường, hai giao diện màu.

### 7.3 Phương án khác (nếu không muốn 5 tab)

4 tab: Chuyến đi (gộp Muốn đi) · CLB · Tiện ích · Tôi (gồm Xe như hiện nay). Gọn hơn nhưng Xe khó tìm hơn.

---

## 8. Dữ liệu (Firestore)

Chỉ **thêm**, không đổi cấu trúc cũ. `members/{uid}` của chuyến vẫn lấy uid làm id.

| Nơi lưu | Nội dung | Ai đọc | Ai ghi |
| --- | --- | --- | --- |
| `users/{uid}` | thêm `clubIds` | Chính chủ | Chính chủ |
| `people/{uid}` **mới** | Thẻ người: tên, ảnh, xe (tên, màu, biển số nếu cho hiện), SĐT nếu cho hiện | Người đã đăng nhập (chỉ khi biết uid, không liệt kê được) | Chính chủ |
| `users/{uid}/inbox/{id}` **mới** | Lời mời chuyến: chuyến, người mời, CLB, lúc gửi | Chính chủ | Người **cùng CLB** (luật kiểm cả hai cùng ở CLB đó) |
| `clubs/{id}` **mới** | Tên, khu vực, giới thiệu, màu, công khai/ẩn, duyệt cả khi có mã, người tạo | Thành viên CLB | Chủ nhiệm, quản lý |
| `clubs/{id}/members/{uid}` | Vai trò, tên, ảnh, lúc vào | Thành viên CLB | Quản lý; chính mình (vào bằng mã, rời) |
| `clubs/{id}/requests/{uid}` | Lời nhắn, trạng thái chờ / từ chối, lúc xin | Người xin, quản lý | Người xin tạo; quản lý duyệt |
| `clubs/{id}/blocked/{uid}` | Người bị chặn | Quản lý | Quản lý |
| `clubs/{id}/trips/{tripId}` | Bảng chuyến: tên, ngày, nơi đến, trưởng đoàn, số người, mã mời, cho tự vào hay không | Thành viên CLB | Thành viên chuyến đó |
| `clubDirectory/{id}` **mới** | Danh sách CLB công khai: tên, khu vực, giới thiệu, số thành viên | Người đã đăng nhập | Chủ nhiệm, quản lý (máy họ tự cập nhật khi duyệt, sửa) |
| `invites/{code}` | thêm loại `club` bên cạnh loại chuyến | Ai có mã | Quản lý CLB / trưởng đoàn |
| `trips/{id}` | thêm `clubId` (tuỳ chọn), `clubJoin` (cho người trong CLB tự vào) | Như cũ | Như cũ |

Ghi chú gói Spark (không có Cloud Functions):
- Danh sách CLB công khai và số thành viên do máy quản lý cập nhật khi duyệt, bỏ người (app Pickleball để máy chủ làm việc này).
- Không có thông báo đẩy: yêu cầu, lời mời hiện bằng số đỏ khi mở app. Người xin vào CLB có nút "Gửi Zalo nhắc quản lý".
- Gộp tên chạy trên máy trưởng đoàn, cần có mạng.

---

## 9. Chia giai đoạn (mỗi giai đoạn một PR)

| # | Giai đoạn | Nội dung | Rủi ro |
| --- | --- | --- | --- |
| 1 | **Đăng nhập bắt buộc** | Màn chào, email + mật khẩu, tạo hồ sơ lần đầu, link mời nhớ mã, khách cũ liên kết, luật chặn ẩn danh; thanh tab mới 5 tab, Muốn đi vào Chuyến đi, Xe lên tab | Khách cũ: phải thử kỹ luồng liên kết |
| 2 | **CLB cơ bản** | Tạo, sửa, mã mời, vào bằng mã, thành viên, vai trò, rời, bỏ, chặn, xoá | Luật Firestore nhiều, cần test đủ |
| 3 | **Tìm CLB, xin vào** | Danh sách công khai, xin vào, duyệt, từ chối, "duyệt cả khi có mã" | |
| 4 | **Chuyến đi trong CLB** | Chuyến của CLB, Bảng chuyến, chia sẻ chuyến lên CLB, vào chuyến từ CLB, lời mời trong app | |
| 5 | **Thẻ người, gộp tên** | `people/{uid}`, thẻ người, thêm xe từ thẻ người, trưởng đoàn gộp tên thêm hộ và khách cũ vào tài khoản thật | Chuyển tiền sang tài khoản khác phải đúng tuyệt đối, cần test |

Mỗi giai đoạn dùng được ngay sau khi merge, không phải chờ làm hết.

---

## 10. Cần chủ dự án chốt

1. **Cách đăng nhập:** Google + email/mật khẩu (đề xuất). Có cần thêm gì khác không?
2. **Mã mời CLB:** vào thẳng, CLB tự bật "duyệt cả khi có mã" (đề xuất); hay như Pickleball: có mã vẫn luôn phải duyệt?
3. **Thanh tab:** 5 tab (đề xuất) hay 4 tab (mục 7.3)?
4. **Người không dùng app (thêm hộ):** giữ để chia tiền cho trẻ em, người không có điện thoại, kèm Gộp tên do trưởng đoàn làm (đề xuất); hay bỏ hẳn, ai trong chuyến cũng phải có tài khoản?
5. **Người trong CLB vào chuyến của CLB:** mặc định vào thẳng (đề xuất), trưởng đoàn tắt được.
6. **Giới hạn** mỗi người tạo tối đa 5 CLB: được không?
