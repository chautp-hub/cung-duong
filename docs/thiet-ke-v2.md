# Cung đường 2.0: bản thiết kế

Bản này mô tả app sau khi nâng cấp: lấy **con người** làm chủ thể, có **CLB**, chuyến đi gắn với CLB.
Vẫn trên repo cũ, dữ liệu cũ, công nghệ cũ (React, Firebase gói Spark miễn phí).

Tài liệu gốc: `docs/dac-ta-yeu-cau.md` (app hiện tại). Các mã YC ở đây nối tiếp mã trong đó.
Các điểm chủ dự án đã chốt ghi ở mục 10. Màn hình mẫu (16 màn, khổ iPhone) ở `docs/thiet-ke-v2/`.

---

## 1. Thay đổi lớn nhất

1. **Ai dùng app cũng phải đăng nhập**, chỉ bằng **Google** hoặc **Apple ID**. Bỏ chế độ khách, không có bước "Tôi là ai".
2. **Ai trong chuyến cũng có tài khoản.** Bỏ "người không dùng app". Thay bằng **người đi cùng**: mỗi thành viên khai số người mình đưa theo và chịu tiền thay họ.
3. **Có CLB.** Mỗi người tạo tối đa 3 CLB; vào CLB bằng mã mời (CLB tự chọn vào thẳng hay phải duyệt) hoặc tìm CLB rồi xin vào.
4. **Chuyến đi có hai chế độ:** công khai (ai trong CLB cũng vào được) và riêng tư (cần mã mời và trưởng đoàn duyệt).
5. **Thanh tab 4 mục:** Chuyến đi · CLB · Tiện ích · Tôi. Muốn đi gộp vào Chuyến đi, Xe nằm trong Tôi.
6. **Dữ liệu cũ giữ nguyên.** Chuyến, tiền, lịch trình, xe cũ không đổi; có đường chuyển cho khách cũ và người thêm hộ cũ (mục 6).

---

## 2. Đăng nhập bắt buộc

### 2.1 Cách đăng nhập

| Cách | Có làm | Ghi chú |
| --- | --- | --- |
| Google | Có (đang có) | |
| Apple ID | **Thêm mới** | Cần chủ dự án có tài khoản **Apple Developer Program** (99 USD/năm, trả cho Apple) để tạo Services ID và khoá đăng nhập; Firebase Auth hỗ trợ sẵn trên gói Spark. Apple có thể ẩn email thật (email chuyển tiếp) |
| Email, số điện thoại | Không | Theo quyết định của chủ dự án |
| Khách (ẩn danh) | **Bỏ** | |

### 2.2 Luồng

```
Mở app lần đầu ──► Màn chào (slogan, 3 dòng app làm gì)
                    [ Tiếp tục với Google ]
                    [  Tiếp tục với Apple ]
                         │
                         ▼
               Lần đầu: Tạo hồ sơ  tên (lấy sẵn từ tài khoản, sửa được), số điện thoại, ảnh
                         │
                         ▼
                 Tab Chuyến đi
```

- **YC-DN-01** Chưa đăng nhập thì chỉ thấy màn chào; mọi đường dẫn khác đưa về đó.
- **YC-DN-02** Mở link mời (`/j/MÃ` chuyến, `/c/MÃ` CLB) khi chưa đăng nhập: app nhớ mã, đăng nhập xong thì đi tiếp đúng chỗ.
- **YC-DN-03** Lần đầu đăng nhập phải có tên hiển thị (điền sẵn tên tài khoản; Apple có thể không gửi tên thì người dùng tự gõ). Tên, ảnh dùng chung cho mọi CLB, chuyến.
- **YC-DN-04** Luật Firestore chỉ cho tài khoản Google hoặc Apple tạo, vào CLB và chuyến.
- **YC-DN-05** Không có bước tự chọn "Tôi là ai" ở bất cứ đâu: tài khoản đăng nhập chính là người đó.
- **YC-DN-06** Trong trang Tôi, liên kết thêm Google hoặc Apple vào cùng tài khoản để đăng nhập trên máy khác bằng cách kia.

### 2.3 Khách cũ (đang dùng tài khoản ẩn danh)

- Mở app thấy màn **"Giữ lại chuyến của bạn"**: đăng nhập Google hoặc Apple. App **liên kết** vào tài khoản khách đang có, nên giữ nguyên mọi chuyến, tiền, vai trò.
- Nếu tài khoản Google/Apple đó **đã dùng app** (không liên kết được): app báo rõ; người đó đăng nhập tài khoản cũ, vào lại chuyến,
  và trưởng đoàn chuyển phần tiền của tên khách cũ sang (mục 6).

---

## 3. Con người là chủ thể

| Thứ | Thuộc về | Ai thấy |
| --- | --- | --- |
| Hồ sơ đầy đủ (SĐT, tài khoản nhận tiền, người thân, y tế, bằng lái…) | Người | Chỉ mình |
| **Thẻ người** (tên, ảnh, xe đang đi, tuỳ chọn SĐT) | Người | Người cùng CLB, cùng chuyến |
| Xe, sổ bảo dưỡng, đổ xăng | Người | Chỉ mình; thẻ người chỉ hiện tên xe, màu, (tuỳ chọn) biển số |
| Muốn đi | Người | Chỉ mình |
| CLB | Nhóm người | Thành viên CLB |
| Chuyến đi | Nhóm người | Thành viên chuyến |

- **YC-NG-01** Thẻ người: bấm vào một người ở danh sách CLB hay chuyến thì hiện tên, ảnh, xe, các CLB chung, nút gọi (nếu người đó cho hiện SĐT).
- **YC-NG-02** Người tự chọn cho hiện những gì trên thẻ (SĐT, biển số) trong Hồ sơ.
- **YC-NG-03** Xe: như "Xe của tôi" hiện nay (đăng kiểm, bảo hiểm, bảo dưỡng, đổ xăng, nhắc hạn), nằm ngay đầu tab Tôi dưới hồ sơ.

---

## 4. Phân hệ CLB

### 4.1 Vai trò

| Vai trò | Số lượng | Làm được |
| --- | --- | --- |
| Chủ nhiệm | 1 (người tạo) | Mọi việc; chuyển quyền chủ nhiệm; xoá CLB |
| Quản lý | Tuỳ ý | Duyệt, từ chối yêu cầu; đổi mã mời; bỏ, chặn thành viên thường; sửa thông tin CLB |
| Thành viên | | Xem thành viên, Bảng chuyến; tạo chuyến cho CLB; mời người cùng CLB vào chuyến; rời CLB |

### 4.2 Vào CLB

```
Đường 1: MÃ MỜI                              Đường 2: TỰ XIN VÀO
Quản lý gửi link /c/MÃ qua Zalo              Tab CLB › Tìm CLB (CLB công khai, tìm không dấu)
        │                                            │
Người nhận mở link, đăng nhập                Bấm "Xin vào", ghi lời nhắn (tuỳ chọn)
        │                                            │
  CLB đặt "Có mã: vào thẳng"  ──► vào CLB            │
  CLB đặt "Có mã: phải duyệt" ──► chờ duyệt ◄────────┘  (xin vào luôn phải duyệt)
                                     │
                     Quản lý thấy số yêu cầu trên tab CLB
                     ──► Duyệt: vào CLB
                     ──► Từ chối: người xin thấy "Bị từ chối", 7 ngày sau xin lại được
                     ──► Chặn: không xin lại được
```

- **YC-CLB-01** Tạo CLB: tên, khu vực, giới thiệu ngắn, màu/biểu tượng, **công khai** (hiện trong Tìm CLB) hay **ẩn** (chỉ vào bằng mã).
- **YC-CLB-02** Mã mời CLB 8 ký tự (khác kiểu mã chuyến để không nhầm), link `/c/MÃ`, có mã QR. Quản lý đổi mã được (mã cũ hết hiệu lực).
- **YC-CLB-03** CLB tự chọn người có mã: **Vào thẳng** hoặc **Phải duyệt**. Chủ nhiệm, quản lý đổi lúc nào cũng được.
- **YC-CLB-04** Tìm CLB: chỉ CLB công khai, hiện tên, khu vực, số thành viên, giới thiệu. Chưa vào thì không thấy thành viên, chuyến.
- **YC-CLB-05** Xin vào từ Tìm CLB luôn phải duyệt. Quản lý duyệt, từ chối, chặn; bị từ chối thì 7 ngày sau mới xin lại.
- **YC-CLB-06** Thành viên tự rời; quản lý bỏ hoặc chặn thành viên thường; chủ nhiệm phải chuyển quyền trước khi rời.
- **YC-CLB-07** Chủ nhiệm xoá CLB: chuyến của CLB không bị xoá, chỉ bỏ gắn CLB và thành chuyến riêng tư.
- **YC-CLB-08** Mỗi người **tạo tối đa 3 CLB** (luật Firestore kiểm). Vào bao nhiêu CLB cũng được.
- **YC-CLB-09** Dữ liệu CLB này không đọc được từ CLB khác; không ai liệt kê được mọi CLB, trừ danh sách công khai.

### 4.3 Màn hình CLB

```
┌ Tab CLB ───────────────────────┐    ┌ CLB Phượt Hà Nội ─────────────┐
│ CLB của tôi                    │    │ Hà Nội · 42 thành viên         │
│ ▸ Phượt Hà Nội      3 chuyến   │    │ [Bảng chuyến] [Thành viên] [⋯] │
│   Chủ nhiệm · 2 yêu cầu ●      │    │                                │
│ ▸ Offroad Tây Bắc   1 chuyến   │    │ Sắp đi                         │
│ ▸ Gia đình Nguyễn   đang chờ   │    │ ▸ Hà Giang 4N3Đ  12/3–15/3     │
│   duyệt                        │    │   Tuấn · 11 người (6 TK + 5)   │
│                                │    │   Công khai      [Vào chuyến]  │
│ [Nhập mã CLB] [Tìm CLB]        │    │ ▸ Mộc Châu mùa mận …           │
│                                │    │ Đã đi                          │
│ ┌ SaveBar ───────────────────┐ │    │ ▸ Tà Xùa 2N1Đ …                │
│ │      Tạo CLB mới           │ │    │                                │
│ └────────────────────────────┘ │    │ [Tạo chuyến cho CLB]           │
└────────────────────────────────┘    └────────────────────────────────┘
```

Trong CLB có: **Bảng chuyến** (chuyến công khai của CLB), **Thành viên** (thẻ người, vai trò, xe),
**Yêu cầu** (quản lý, có số đỏ), **Mã mời**, **Thông tin CLB** (sửa, công khai/ẩn, có mã vào thẳng/phải duyệt, chuyển chủ nhiệm, xoá, rời).

---

## 5. Chuyến đi

Bên trong chuyến **giữ nguyên toàn bộ** chức năng hiện có (lịch trình, đoàn xe, chi phí, tất toán, nhật ký…). Thay đổi:

### 5.1 Hai chế độ

| | Công khai | Riêng tư |
| --- | --- | --- |
| Chỉ có khi | Chuyến gắn một CLB | Mọi chuyến (chuyến không gắn CLB luôn riêng tư) |
| Hiện trên Bảng chuyến của CLB | Có (tên, ngày, nơi đi/đến, trưởng đoàn, số người) | Không |
| Người trong CLB vào | Bấm **Vào chuyến**, vào thẳng | Cần mã mời, rồi **trưởng đoàn duyệt** |
| Người ngoài CLB vào | Cần mã mời, rồi trưởng đoàn duyệt | Cần mã mời, rồi trưởng đoàn duyệt |

- **YC-CD-10** Tạo chuyến: chọn **CLB** (hoặc không) và **chế độ** (công khai chỉ chọn được khi có CLB). Trưởng đoàn đổi chế độ lúc nào cũng được.
- **YC-CD-11** Chưa vào chuyến thì chỉ thấy phần tóm tắt, không thấy lịch trình chi tiết, chi phí.
- **YC-CD-12** Vào bằng mã mời (`/j/MÃ`, nhập mã, hoặc lời mời trong app): người vào khai số người đi cùng (mục 5.3), gửi yêu cầu; **trưởng đoàn duyệt** ở màn Thành viên (số đỏ trên thẻ chuyến). Thay đổi so với hiện nay: có mã trước đây là vào thẳng.
- **YC-CD-13** Trưởng đoàn từ chối thì người xin thấy "Bị từ chối"; trưởng đoàn chặn được.
- **YC-CD-14 Mời người cùng CLB.** Ở màn Thành viên của chuyến: "Mời từ CLB" › chọn CLB › tick người › Gửi. Ai trong chuyến cũng gửi được, chỉ gửi cho người **cùng CLB** với mình.
  Người được mời thấy lời mời ở đầu tab Chuyến đi (số đỏ): **Vào chuyến** / **Bỏ qua**.
  Lời mời do **trưởng đoàn** gửi thì vào thẳng; do thành viên khác gửi thì thành yêu cầu chờ trưởng đoàn duyệt (chuyến công khai thì người cùng CLB vào thẳng như thường).
- **YC-CD-15** Chuyến cũ đã có trước khi nâng cấp: riêng tư, không gắn CLB; trưởng đoàn gắn vào CLB và đổi chế độ được.

### 5.2 Vai trò trong chuyến

Giữ như cũ: Trưởng đoàn, Thủ quỹ, Thành viên. Thêm việc của trưởng đoàn: duyệt yêu cầu vào chuyến, đổi chế độ, gắn CLB.

### 5.3 Người đi cùng (thay cho "người không dùng app")

Ai trong chuyến cũng có tài khoản. Người không có app (vợ, con, bố mẹ, bạn không dùng điện thoại…) được khai là **người đi cùng** của một thành viên;
thành viên đó **chịu trách nhiệm thay** họ: tiền, chỗ ngồi trên xe, checklist.

```
┌ Thành viên ────────────────────┐    ┌ Người đi cùng của tôi ────────┐
│ Đoàn 11 người: 6 tài khoản,    │    │ Hoa · Người lớn · Vợ/chồng    │
│ 3 người lớn, 2 trẻ em đi cùng  │    │   Ăn chay                  ›  │
│                                │    │ Bin · Trẻ em · Con · 8 tuổi   │
│ Tuấn · Trưởng đoàn             │    │   Say xe                   ›  │
│   + Hoa (NL), Bin (TE)         │    │                               │
│ Lan · Thủ quỹ                  │    │ [ + Thêm người đi cùng ]      │
│ Dũng                           │    │                               │
│   + 2 người lớn, 1 trẻ em      │    │ Khi chia đều, phần của bạn    │
│ …                              │    │ tính 2,5 phần (trẻ em nửa     │
└────────────────────────────────┘    │ phần, theo cài đặt chuyến).   │
                                      └───────────────────────────────┘
┌ Thêm người đi cùng ────────────┐
│ Tên gọi   [ Bin              ] │
│ [ Người lớn ] [ Trẻ em ]       │
│ Tuổi (trẻ em)  [ 8 ]           │
│ Quan hệ                        │
│ [Vợ/chồng][Con][Bố mẹ]         │
│ [Anh chị em][Bạn][Khác]        │
│ Lưu ý  [ Say xe, dị ứng tôm  ] │
│ ┌ SaveBar ───────────────────┐ │
│ │           Lưu              │ │
│ └────────────────────────────┘ │
└────────────────────────────────┘
```

- **YC-DC-01** Mỗi thành viên khai **danh sách người đi cùng** (tối đa 20 người). Mỗi người có thông tin sơ bộ:
  - **Tên gọi** (bắt buộc, tối đa 40 ký tự);
  - **Người lớn / Trẻ em** (bắt buộc); trẻ em có **tuổi** (0–15, không bắt buộc);
  - **Quan hệ** với thành viên: Vợ/chồng, Con, Bố mẹ, Anh chị em, Bạn, Khác;
  - **Lưu ý** (tuỳ chọn, tối đa 100 ký tự): ăn chay, say xe, dị ứng…
  Khai khi vào chuyến, sửa được sau đó ở màn Thành viên. Trưởng đoàn sửa hộ được. Chuyến đã đi xong, huỷ, chốt sổ thì khoá như các thông tin khác.
- **YC-DC-02** Số người của đoàn = số tài khoản + người lớn đi cùng + trẻ em đi cùng; hiện ở Tổng quan, Thành viên, Bảng chuyến (ví dụ "11 người: 6 TK, 3 NL, 2 TE").
- **YC-DC-03** Xếp xe: một thành viên chiếm 1 + số người đi cùng chỗ trên xe (trẻ em cũng chiếm chỗ).
- **YC-DC-04** Tóm tắt đoàn ở màn Thành viên gộp cả lưu ý của người đi cùng ("3 người ăn chay, 2 người say xe").
- **YC-DC-05** Thông tin người đi cùng chỉ thành viên chuyến đó thấy; không đưa lên Bảng chuyến CLB, không chép sang chuyến khác.
  Chuyến mới: nút "Lấy người đi cùng từ chuyến trước" để khỏi nhập lại (chọn từng người).
- **YC-DC-06 Tiền:** người đi cùng **không** có số dư riêng. Mọi phần tiền của họ cộng vào thành viên chịu trách nhiệm; tất toán, VietQR vẫn giữa các tài khoản.

### 5.4 Chia tiền khi có người đi cùng (bổ sung mục 5 của tài liệu đặc tả)

- **Cài đặt chuyến "Trẻ em tính":** nửa phần (mặc định), một phần, hoặc không tính. Trưởng đoàn đổi được; chỉ áp dụng cho khoản chi ghi hoặc sửa sau đó.
- **Chia đều:** theo **phần**. Thành viên = 1 phần, mỗi người lớn đi cùng = 1 phần, mỗi trẻ em = theo cài đặt.
  Ví dụ 600.000 đ chia đều cho Tuấn (+ vợ, + con 8 tuổi) và Lan, trẻ em nửa phần: Tuấn 2,5 phần, Lan 1 phần, tổng 3,5 phần;
  Tuấn chịu 429.000 đ, Lan 171.000 đ (làm tròn 1.000 đ, phần lẻ dồn người trả).
- **Chọn người trong khoản chi:** danh sách chọn hiện cả người đi cùng dưới tên thành viên, bỏ tick được từng người
  (ví dụ vé cáp treo chỉ người lớn). Phần của người bị bỏ tick không tính.
- **Theo xe:** như cũ, chia trong xe theo phần như trên.
- **Theo số tiền, theo phần:** như cũ; form điền sẵn số phần của từng thành viên, sửa được.
- Phần tính bằng số nguyên (đơn vị nửa phần) để không dùng số thực; `shares` vẫn lưu theo thành viên, tổng đúng bằng số tiền.
- Sửa người đi cùng sau khi đã ghi khoản chi **không** làm đổi khoản chi cũ (giữ đúng quy tắc "chia lại chỉ khi sửa khoản chi").
  App nhắc: "Các khoản đã ghi giữ nguyên; muốn chia lại thì mở từng khoản." Khoản chi lưu danh sách người đi cùng đã tính để sửa lại đúng.
- Thư viện tiền `src/lib/money/` thêm trọng số theo phần, có test.

---

## 6. Chuyển dữ liệu cũ

Hai loại tên cũ không còn trong 2.0: **người không dùng app** (trưởng đoàn thêm hộ) và **khách** không liên kết được tài khoản.

- **YC-CU-01** Chuyến cũ vẫn hiện đúng các tên đó và số tiền của họ; không tạo thêm được người thêm hộ mới.
- **YC-CU-02** Trưởng đoàn bấm vào tên cũ › **"Chuyển thành người đi cùng của…"** › chọn một thành viên có tài khoản › xác nhận.
  Máy trưởng đoàn cộng mọi khoản chi, góp quỹ, tất toán của tên cũ vào thành viên đó, thêm tên cũ vào danh sách người đi cùng của họ (trưởng đoàn chọn người lớn hay trẻ em), rồi xoá tên cũ (một lần ghi, tối đa 450 thay đổi; cần có mạng).
- **YC-CU-03** Khách cũ đã vào lại bằng tài khoản mới: trưởng đoàn chọn **"Chuyển sang tài khoản…"** để cộng phần tiền của tên khách cũ vào tài khoản mới (không tăng người đi cùng).
- **YC-CU-04** Không có bước người dùng tự nhận tên; chỉ trưởng đoàn chuyển.

---

## 7. Sắp xếp lại phân hệ: 4 tab

| Tab | Gồm | Từ đâu sang |
| --- | --- | --- |
| **Chuyến đi** | Lời mời chuyến · Đang đi · Sắp đi · Đã đi · Đã huỷ; nút đổi sang **Muốn đi**; tạo chuyến, nhập mã | Chuyến đi + Muốn đi gộp lại |
| **CLB** | CLB của tôi, Tìm CLB, Nhập mã, Tạo CLB | Mới |
| **Tiện ích** | Khẩn cấp, Tìm quanh đây, Chia tiền nhanh, Khám phá, Cảnh báo đường | Giữ nguyên |
| **Tôi** | Hồ sơ, thẻ người (xem trước), **Xe của tôi** (nhắc hạn, sổ bảo dưỡng, đổ xăng), Sổ cung đường, nhắc hạn bằng lái, tài khoản Google/Apple, giao diện, cài app, đăng xuất | Cá nhân đổi tên, giữ Xe |

Số đỏ: **Chuyến đi** (lời mời, yêu cầu vào chuyến mình làm trưởng đoàn), **CLB** (yêu cầu chờ duyệt, nếu là quản lý), **Tôi** (xe, bằng lái sắp đến hạn).

Giữ nguyên: toàn bộ bên trong một chuyến, trạng thái chuyến, AI, thời tiết, SOS, nhật ký, tóm tắt, Khám phá, Chia tiền nhanh, Cảnh báo đường, hai giao diện màu.

---

## 8. Dữ liệu (Firestore)

Chỉ **thêm**, không đổi cấu trúc cũ. `members/{uid}` của chuyến vẫn lấy uid làm id.

| Nơi lưu | Nội dung | Ai đọc | Ai ghi |
| --- | --- | --- | --- |
| `users/{uid}` | thêm `clubIds` | Chính chủ | Chính chủ |
| `people/{uid}` **mới** | Thẻ người: tên, ảnh, xe (tên, màu, biển số nếu cho hiện), SĐT nếu cho hiện | Người đã đăng nhập, khi biết uid (không liệt kê được) | Chính chủ |
| `users/{uid}/inbox/{id}` **mới** | Lời mời chuyến: chuyến, người mời, CLB, lúc gửi | Chính chủ | Người cùng CLB (luật kiểm cả hai cùng ở CLB đó) |
| `makers/{uid}` **mới** | Danh sách CLB mình tạo (để luật giới hạn 3) | Chính chủ | Chính chủ, cùng lúc tạo/xoá CLB |
| `clubs/{id}` **mới** | Tên, khu vực, giới thiệu, màu, công khai/ẩn, `codeJoin`: vào thẳng/phải duyệt, người tạo | Thành viên CLB | Chủ nhiệm, quản lý |
| `clubs/{id}/members/{uid}` | Vai trò, tên, ảnh, lúc vào | Thành viên CLB | Quản lý; chính mình (vào bằng mã khi vào thẳng, rời) |
| `clubs/{id}/requests/{uid}` | Lời nhắn, chờ / từ chối, lúc xin | Người xin, quản lý | Người xin tạo; quản lý duyệt |
| `clubs/{id}/blocked/{uid}` | Người bị chặn | Quản lý | Quản lý |
| `clubs/{id}/trips/{tripId}` | Bảng chuyến (chỉ chuyến công khai): tên, ngày, nơi đến, trưởng đoàn, số người | Thành viên CLB | Trưởng đoàn chuyến đó |
| `clubDirectory/{id}` **mới** | CLB công khai: tên, khu vực, giới thiệu, số thành viên | Người đã đăng nhập | Chủ nhiệm, quản lý |
| `invites/{code}` | thêm loại `club` bên cạnh loại chuyến | Ai có mã | Quản lý CLB / trưởng đoàn |
| `trips/{id}` | thêm `clubId`, `visibility`: `public` / `private`, `childShare`: 0 / 1 / 2 (nửa phần) | Như cũ | Trưởng đoàn |
| `trips/{id}/members/{uid}` | thêm `companions`: danh sách người đi cùng (id, tên gọi, người lớn/trẻ em, tuổi, quan hệ, lưu ý) | Thành viên chuyến | Chính mình, trưởng đoàn |
| `trips/{id}/requests/{uid}` **mới** | Yêu cầu vào chuyến: người đi cùng, lời nhắn, người mời, chờ / từ chối | Người xin, trưởng đoàn | Người xin tạo; trưởng đoàn duyệt |
| `trips/{id}/blocked/{uid}` **mới** | Người bị chặn khỏi chuyến | Trưởng đoàn | Trưởng đoàn |

Ghi chú gói Spark (không có Cloud Functions):
- Danh sách CLB công khai, số thành viên, Bảng chuyến do máy quản lý/trưởng đoàn cập nhật khi duyệt, sửa (app Pickleball để máy chủ làm).
- Không có thông báo đẩy: yêu cầu, lời mời hiện bằng số đỏ khi mở app. Người xin có nút "Gửi Zalo nhắc" quản lý hay trưởng đoàn.
- Chuyển tên cũ (mục 6) chạy trên máy trưởng đoàn, cần có mạng.

---

## 9. Chia giai đoạn (mỗi giai đoạn một PR)

| # | Giai đoạn | Nội dung | Rủi ro |
| --- | --- | --- | --- |
| 1 ✓ | **Đăng nhập bắt buộc, sắp lại tab** (đã làm) | Màn chào, Google (Apple thêm ở 1b), tạo hồ sơ lần đầu, link mời nhớ mã, khách cũ liên kết, luật chặn ẩn danh; Muốn đi vào Chuyến đi (tab CLB thêm ở giai đoạn 3, nay đủ 4 tab) | Thử kỹ luồng liên kết của khách cũ |
| 1b | **Thêm Apple** (sau, khi có tài khoản) | Chủ dự án đăng ký Apple Developer Program; tạo Services ID, khoá; bật Apple trong Firebase Auth; thêm nút Apple | Làm khi chủ dự án có tài khoản |
| 2 ✓ | **Người đi cùng** (đã làm) | Danh sách người đi cùng (người lớn/trẻ em, thông tin sơ bộ), chia theo phần, cài đặt trẻ em, xếp xe theo chỗ, chuyển tên cũ thành người đi cùng; bỏ thêm hộ | Phần tiền: test đầy đủ |
| 3 ✓ | **CLB cơ bản** (đã làm) | Thêm tab CLB; Tạo (tối đa 3), sửa, mã mời vào thẳng/phải duyệt, thành viên, vai trò, rời, bỏ, chặn, xoá | Luật Firestore nhiều |
| 4 ✓ | **Tìm CLB, xin vào** (đã làm) | Danh sách công khai, xin vào, duyệt, từ chối, chặn | |
| 5 ✓ | **Chuyến trong CLB** (đã làm) | Công khai/riêng tư, Bảng chuyến, vào chuyến có duyệt, lời mời trong app | Đổi hành vi mã mời chuyến (từ vào thẳng sang phải duyệt) |
| 6 ✓ | **Thẻ người** (đã làm) | `people/{uid}`, thẻ người, thêm xe cho thành viên từ xe họ khai | |

Mỗi giai đoạn dùng được ngay sau khi merge.

---

## 10. Đã chốt (chủ dự án)

1. Đăng nhập chỉ bằng **Google** hoặc **Apple ID**.
2. Mã mời CLB: **CLB tự đặt** vào thẳng hay phải duyệt. Xin vào từ Tìm CLB luôn phải duyệt.
3. **4 tab**: Chuyến đi · CLB · Tiện ích · Tôi (Xe nằm trong Tôi).
4. **Ai trong chuyến cũng có tài khoản.** Mỗi người khai **người đi cùng** (tách người lớn / trẻ em, có thông tin sơ bộ) và chịu trách nhiệm thay họ (tiền và việc liên quan).
5. Chuyến **công khai** (ai trong CLB cũng vào) hoặc **riêng tư** (cần mã mời và trưởng đoàn duyệt).
6. Mỗi người **tạo tối đa 3 CLB**.
7. Không có bước "Tôi là ai".
8. Chưa có tài khoản Apple Developer: **làm Google trước**, thêm Apple khi có tài khoản.
9. Chuyến riêng tư, kể cả chuyến cũ: có mã vẫn **phải trưởng đoàn duyệt**.
