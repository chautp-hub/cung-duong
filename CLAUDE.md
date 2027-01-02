# Cung đường

Web app (PWA, ưu tiên điện thoại) để một nhóm lên kế hoạch và chia tiền cho chuyến đi ô tô.
Slogan: "Cuộc đời là những chuyến đi". Giao diện và nội dung bằng tiếng Việt.

## Lệnh
- `npm run dev` · `npm run build` · `npm run lint` · `npx vitest run` · `npm run test:rules` (cần Java)
- Deploy tự động qua GitHub Actions khi code vào `main` (secret `FIREBASE_SERVICE_ACCOUNT`)
- `npm run emulators` (cần firebase-tools và Java) rồi đặt `VITE_USE_EMULATORS=true` trong `.env.local`

## Quy trình PR
- Chủ dự án tự merge; không merge qua API.
- Mỗi lúc chỉ có **một** PR đang mở. Trước khi làm việc mới, xem PR đang mở
  (`gh api "repos/chautp-hub/cung-duong/pulls?state=open"`): còn PR chưa merge thì làm tiếp trên nhánh đó
  (gộp `main` mới nhất vào), đẩy thêm commit, sửa tiêu đề và mô tả PR để liệt kê đủ mọi thay đổi. Chỉ mở PR mới khi
  không còn PR nào đang mở. Không để nhiều PR nối tiếp nhau dễ quên, bỏ sót.

## Kiến trúc
- React 19 + TypeScript + Vite, Tailwind v4 (màu ở `@theme` trong `src/index.css`), react-router.
- Firebase gói Spark: Hosting, Auth (chỉ Google, bắt buộc từ bản 2.0: `AuthGate` trong `src/auth/Gate.tsx` chặn mọi màn khi chưa đăng nhập,
  bắt tạo hồ sơ có tên lần đầu; không có chế độ khách, không có bước "Tôi là ai". Khách ẩn danh cũ liên kết bằng `linkWithPopup`;
  luật `person()` chặn tài khoản ẩn danh tạo, vào chuyến. Thiết kế 2.0 ở `docs/thiet-ke-v2.md`),
  Firestore (asia-southeast1) có cache offline. Bản chạy thật dùng `authDomain` = `cungduong.web.app` (Hosting có sẵn `/__/auth/handler`)
  để khung đăng nhập Google hiện tên miền của app; OAuth client phải có redirect URI `https://cungduong.web.app/__/auth/handler`.
  Service worker không được trả `index.html` cho `/__/` (`navigateFallbackDenylist` trong `vite.config.ts`), nếu không khung đăng nhập hiện chính app. Không dùng Cloud Functions, Cloud Storage cho đến khi lên Blaze:
  mọi tính toán (chia tiền, tất toán, VietQR) chạy trên máy người dùng.
- `src/lib/money/`: thư viện tiền thuần TypeScript, không phụ thuộc Firebase/React. Mọi thay đổi ở đây phải có test.

## Bản đồ (OpenStreetMap, không cần key)
- Google Maps Platform không thanh toán được từ Việt Nam, nên dùng dịch vụ OSM miễn phí:
  nền bản đồ OpenFreeMap vẽ bằng MapLibre GL (`src/trip/mapBase.ts`, nhãn ưu tiên `name:vi`),
  tìm địa điểm Photon, tính đường OSRM của FOSSGIS (`src/lib/osm.ts`). `src/lib/geo.ts` là phần thuần, có test.
- Máy chủ dùng chung, không có SLA: gọi ít (gõ có độ trễ), lỗi thì app vẫn chạy, chỉ thiếu bản đồ/km.
- Nút "Mở Google Maps" chỉ là link chỉ đường, không cần key.
- Điểm dừng: `name` là nội dung (Xuất phát, Nghỉ ăn trưa…), `place` là vị trí (`place.name` là tên chỗ; điểm dừng cũ
  không có `place.name` thì `name` là tên chỗ, dùng `placeName()`), `link` là link Google Maps người dùng dán.
  Vị trí chọn bằng tìm tên, dán link (`parseMapsLink`) hoặc chạm bản đồ (`PickMap`). Link rút gọn maps.app.goo.gl
  không đọc được toạ độ trong trình duyệt (không có máy chủ riêng), nên lấy tên trong đoạn chia sẻ để tìm.
- Quãng đường mỗi ngày lưu ở `trips/{id}/days/{n}` kèm `key` của danh sách toạ độ; chỉ người sửa được lịch trình mới
  gọi OSRM khi `key` lệch, người khác chỉ đọc. Ngày sau xuất phát từ điểm có ghim cuối cùng của ngày trước.

## Giao diện (bộ "Cột cây số")
- Màu trong `@theme` (`src/index.css`): `road` nhựa đường (đầu trang, nút chính), `km` đỏ cột cây số (dấu hiệu app, tab đang chọn),
  `line` vàng vạch kẻ đường, `sign` xanh biển chỉ dẫn (link), `go` tiền được nhận, `amber-ink` tiền phải trả.
- Chữ Barlow; tiêu đề và con số dùng lớp `display` (Barlow Condensed). Không viết hoa toàn bộ nhãn.
- Cỡ chữ theo máy (Apple HIG, Dynamic Type): gốc `html` 17px, trên iPhone/iPad là `-apple-system-body` (theo Cài đặt › Cỡ chữ).
  Cỡ chữ và chiều cao viết bằng rem = px / 17 (`text-[0.8824rem]` là 15px); `--spacing` tính lại theo gốc 17 nên mặc định đúng từng px như cũ
  và giãn theo khi chữ to. Viền, bo góc, độ rộng tối đa giữ px. Riêng thanh tab giữ cỡ px (nhãn tab không to theo, như HIG) và
  vị trí `SaveBar aboveTabs` tính bằng px theo chiều cao thanh tab. Không viết `text-[Npx]` mới.
- Vùng chạm tối thiểu 44px (`h-11`): Chip, Segmented, nút cạnh ô nhập. Viền ô nhập dùng màu `field` (≥ 3:1 trên nền trắng).
- Chữ to (Dynamic Type) không được làm chữ đè nhau, tràn khỏi nút hay gãy từng chữ. Hàng có tên và số tiền/nút: tên `min-w-[min(100%,7rem)] flex-1`,
  số tiền `whitespace-nowrap`, hàng `flex-wrap` để số tiền xuống dòng. Bố cục cần đổi hẳn khi chữ to (ba ô số liệu Tổng quan, nút ngày Lịch trình,
  thẻ Tiện ích, nút Chỉ đường) dùng container query theo rem (`@container` + `@max-[15rem]:`): rem tính theo cỡ chữ gốc nên chỉ bật khi khung hẹp
  so với chữ, cỡ thường giữ nguyên. Biểu tượng trong thẻ giữ cỡ px. Kiểm tra ở 320px, 375px và chữ gốc 25px.
- `BottomSheet` có thanh kéo, nút Đóng, vuốt xuống để đóng; bỏ `onClose` khi đang ghi để không đóng được.
- `KmPost` (`src/ui.tsx`) là cột cây số; chuyến đi ở trang chủ là biển chỉ dẫn xanh; `.road-line` là vạch vàng đứt quãng.
- Hạn chế khung thẻ bo góc lặp lại: ưu tiên danh sách có đường kẻ, phân cấp bằng cỡ chữ.
- Giao diện thứ hai "Núi rừng" (`[data-theme='forest']` trong `index.css`, `src/lib/theme.ts`, bảng chọn `src/ThemePicker.tsx`):
  cùng tên biến màu, chỉ đổi giá trị (rừng thông, sông Nho Quế, lúa chín), thêm dải núi trên `.road-line` và nền đầu trang chuyển màu.
  Chọn trong trang Cá nhân; lựa chọn lưu ở localStorage `cd.theme`; `index.html` đặt `data-theme` trước khi vẽ. Màu mới luôn dùng biến, không viết mã màu cứng.

## Quy tắc tiền (mục 5 `docs/dac-ta-yeu-cau.md`)
- Tiền là số nguyên đồng (`Dong`), không bao giờ dùng số thực.
- Người đi cùng (`src/lib/companions.ts`, có test; giao diện `src/trip/Companions.tsx`): chia đều, theo xe tính theo nửa phần nguyên
  (`split.units` / `SplitContext.units`: thành viên 2, người lớn đi cùng 2, trẻ em theo `trip.childShare`: nửa phần 1, một phần 2, không tính 0).
  `split.with` giữ id người đi cùng đã tính. Khoản chi cũ không có `units` thì mỗi người 1 phần. `shares` vẫn theo thành viên.
- Mỗi khoản chi lưu sẵn `shares` (memberId → đồng), tổng đúng bằng `amount`. Chia lại chỉ khi sửa khoản chi.
- Làm tròn từng phần đến 1.000 đ, phần lẻ dồn cho người trả (người trả không có trong danh sách → người đầu tiên).
- Quỹ chung là thành viên ảo `FUND`; khi tất toán số dư quỹ cộng vào thủ quỹ.
- "Quỹ còn" hiển thị (Chi phí, Quỹ chung, Thêm) là `money.fundAfter` = tổng góp − tổng chi (mọi khoản, ai trả cũng tính); âm thì ghi "Quỹ thiếu". `money.fundLeft` (tổng góp − khoản trả bằng quỹ) là tiền quỹ thủ quỹ đang cầm, chỉ dùng trong số dư.
- Tất toán tham lam, hoà thì theo thứ tự thành viên, nên mọi máy ra cùng kết quả.
- Trưởng đoàn chọn cách tất toán (`trip.settleVia`): `treasurer` (mặc định, `settleViaTreasurer`: ai âm chuyển cho thủ quỹ, ai dương được thủ quỹ chuyển lại) hoặc `pairs` (`settle`). Chưa chọn mà đã có khoản xác nhận (chuyến cũ) thì coi là `pairs`. Đã có khoản xác nhận thì không đổi cách nữa.

## Dữ liệu Firestore
`users/{uid}` (`tripIds`, `tripAsks`), `invites/{code}` → `{ tripId, tripName }`, `trips/{tripId}` với các collection con:
`members` (id = uid; `role`: leader | treasurer | member; `companions`: người đi cùng, đọc qua `readCompanions`; người không dùng app cũ có `placeholder: true`,
không tạo mới được, trưởng đoàn chuyển bằng `MergeOld` trong `Members.tsx` → `mergeWrites` (`src/lib/mergeMember.ts`, có test) → `mergeMember`),
`vehicles`, `stops` (theo `day` số thứ tự), `checklist`, `budget` (id = hạng mục), `expenses` (lưu cả `split` và `shares`),
`fund`, `settlements` (id = `from_to`). Kiểu dữ liệu ở `src/data/types.ts`, luật ở `firestore.rules`.

## Quy ước code
- Không dùng `<select>`. Chọn một trong nhiều (người, ngân hàng, hạng bằng) dùng `Picker` (`src/ui.tsx`: khung từ đáy, ảnh đại diện, ô tìm không dấu khi trên 7 lựa chọn); ít lựa chọn ngắn dùng `Chip` hoặc `Segmented`. Nhãn của nhóm chip là `<span>`, không bọc trong `Field` (`<label>` bấm vào sẽ chọn chip đầu).
- Ô nhập có nút đi kèm cùng hàng (mã mời, thêm món, thêm người…): nút `h-12! w-24! shrink-0` cho cao bằng ô (`inputCls` là `h-12`, nút mặc định 52px).
- Nút Lưu/Ghi/Tạo của form đặt trong `SaveBar` (`src/ui.tsx`): thanh dính ở đáy màn, luôn thấy khi cuộn (như Hồ sơ). Form trong `Card` dùng `inCard`; màn có thanh tab của chuyến dùng `aboveTabs` (Chi phí: Thêm khoản chi; Tổng quan: nút chuyển trạng thái Bắt đầu, Kết thúc, Khôi phục…; đặt ở cuối màn vì kèm khoảng trống chống che).
  Màn form trong chuyến (`moi`, `sua`, `thong-tin`) ẩn thanh tab (`isForm` trong `TripLayout`). Ô sửa nhanh nằm gọn trong thẻ (Ngân sách, Thành viên, Góp quỹ) giữ nút tại chỗ.
- Khoản chi mới mặc định người trả là thủ quỹ, không có thủ quỹ thì trưởng đoàn (`treasurerId`).
- Nút quay lại (`TopBar back`) và sau khi lưu form dùng `useGoBack` (`src/useGoBack.ts`): về đúng màn trước như nút Back của máy;
  giá trị `back` chỉ là trang dự phòng khi mở thẳng bằng link. Không `navigate(cha, { replace })` sau khi lưu.
- Tab của chuyến (Lịch trình, Đoàn xe, Chi phí) không có nút quay lại; link từ màn khác (ô ở Tổng quan) mở tab thì thêm `{...FROM_LINK}`
  và tab đó dùng `back={useTabBack()}` để hiện nút quay lại, giống các màn con như Quỹ chung.
- Ghi dữ liệu qua `src/data/ops.ts` và không chờ máy chủ (`fire`), để app dùng được khi mất sóng.
- Đọc qua `useDocData` / `useCollectionData`; dữ liệu của chuyến lấy từ `useTrip()`.
- Link và `TopBar back` dùng đường dẫn tương đối theo URL (`relative="path"`).

## Xe của tôi
- `users/{uid}/cars/{id}` (`src/lib/cars.ts`, màn `/xe`): biển số, loại xe (`BODY_TYPES`), màu (`CAR_COLORS`), công suất (mã lực), lít/100 km, hạn đăng kiểm, bảo hiểm TNDS, thân vỏ.
  Sửa, thêm xe là màn riêng `/xe?sua=<id|moi>` (quay lại về danh sách); sửa xe dùng `update` để giữ `odo`, `upcoming`, `fuelReal`.
  Trang Cá nhân nhắc hạn trong 30 ngày hoặc đã quá (số việc hiện trên tab Cá nhân). Không có máy chủ gửi thông báo (gói Spark), nên nhắc thật bằng tệp
  `.ics` thêm vào Lịch của máy (báo trước 30 và 7 ngày).
- Trưởng đoàn thêm xe vào chuyến từ "Xe của tôi" (`Vehicle.carId`, `Vehicle.fuel`); Tổng quan ước tính số lít xăng theo km.
- Sổ bảo dưỡng (`/xe/:carId`, `users/{uid}/cars/{carId}/logs`, `src/lib/service.ts`): độc lập với chi phí chuyến đi.
  Mỗi lần ghi có ngày, số km, loại việc, chi phí, gara, hẹn lần sau (km và/hoặc ngày, gợi ý sẵn theo loại).
  Sau mỗi lần sửa sổ, `upcoming` và `odo` được tính lại và lưu lên xe, để trang Cá nhân nhắc mà không đọc cả sổ
  (nhắc khi còn 30 ngày hoặc 1.000 km).
- Nhật ký đổ xăng (tab Đổ xăng trong `/xe/:carId`, `users/{uid}/cars/{carId}/fuel`, `src/lib/fuel.ts`): số km, số tiền, số lít,
  đầy bình hay không. Mức tiêu hao thực tế tính kiểu đổ đầy bình: giữa hai lần đầy, tổng lít (cộng cả lần đổ dở) / số km.
  Trung bình 5 quãng gần nhất lưu lên xe ở `fuelReal`; thêm xe vào chuyến thì dùng `fuelReal`, chưa có mới dùng số khai `fuel`.

## Đoàn xe và SOS
- `trips/{id}/live/{uid}`: vị trí đang chia sẻ (`src/trip/liveShare.ts`, chạy cấp module nên vẫn gửi khi đổi tab, giữ màn hình sáng
  bằng Wake Lock). Ghi tối đa mỗi 20 giây, khi đi được 100 m hoặc 90 giây một lần (`shouldSend`) để nằm trong hạn mức Spark.
  Trình duyệt không đọc GPS khi tắt màn hình hay chạy nền: đây là giới hạn của PWA, không sửa được bằng code.
- Vị trí cũ hơn 5 phút coi là mất tín hiệu; từ 3 xe trở lên, xe cách xe gần nhất quá 3 km bị báo "cách đoàn" (`src/lib/convoy.ts`).
- `trips/{id}/alerts`: SOS. Giữ nút 1,5 giây để gửi; băng đỏ hiện ở mọi màn của chuyến (`SosAlerts` trong `TripLayout`).
  Người báo có nút gọi 112/115/113 và SMS soạn sẵn link vị trí (đi được khi không có 3G/4G) cho từng người thân trong hồ sơ
  (`profile.contacts`, hồ sơ cũ chỉ có `users/{uid}.emergencyPhone` vẫn đọc được); SĐT thành viên ở `members/{uid}.phone`.
  Bật "gửi kèm khi SOS" trong hồ sơ thì tin SOS có thêm `medical` (nhóm máu, dị ứng…), chỉ hiện trong băng SOS.
- Màn Khẩn cấp `/khan-cap` (`src/screens/Emergency.tsx`, ngoài chuyến, đầu Tiện ích): toạ độ GPS đang theo dõi (`coordText`, đọc cho tổng đài),
  chép, xem bản đồ; gọi 112/113/114/115 (chỉ số quốc gia chắc chắn, không thêm số cứu hộ địa phương); SMS soạn sẵn (`helpText`, có test)
  cho từng người thân trong hồ sơ hoặc người khác. Tin SMS viết không dấu cho vừa một tin (có dấu chỉ 70 ký tự). Không ghi gì lên Firestore.

## Nhật ký (đường đã đi, ảnh)
- Đang chia sẻ vị trí thì `liveShare.ts` ghi luôn đường đi (điểm cách nhau 30 m, bỏ điểm sai số trên 100 m), lưu tạm ở
  localStorage và 3 phút gửi một lần vào `trips/{id}/tracks/{uid}_{YYYY-MM-DD}` (polyline + mốc giờ, `src/lib/journal.ts`).
- Không có Cloud Storage (gói Spark): ảnh thu nhỏ rồi lưu thẳng vào Firestore, ảnh 320px trong `photos/{id}`, ảnh 1280px
  trong `photoFull/{id}` (dưới 1 MB một document; luật chặn ảnh quá cỡ). Xem lưới chỉ tải ảnh nhỏ.
- Vị trí ảnh: GPS trong ảnh (`exifr`, tải khi cần) → điểm trên đường đã đi gần giờ chụp nhất (lệch ≤ 10 phút) → vị trí hiện tại
  nếu ảnh vừa chụp. iPhone có thể bỏ GPS khi chọn ảnh từ web; khi đó khớp theo giờ chụp.

## Tóm tắt chuyến đi
- `/t/:id/tom-tat` (`src/trip/Recap.tsx`, số liệu thuần ở `src/lib/recap.ts`): km mỗi ngày lấy GPS (đường dài nhất trong đoàn),
  ngày không ghi thì theo lịch trình; chi phí mỗi người, mỗi km, hạng mục tốn nhất. Hiện ở mục Thêm và trên Tổng quan khi chuyến đã xong.
- Ảnh chia sẻ 1080×1350 vẽ bằng canvas (`src/trip/recapPoster.ts`), màu lấy từ biến CSS của giao diện đang dùng; hình cung đường
  chiếu thẳng toạ độ (`project`), không tải bản đồ nên không vướng CORS. Ảnh nhỏ trong nhật ký là data URL nên vẽ lên canvas được.

## Cảnh báo đường
- Collection gốc `reports` (`src/lib/reports.ts`, giao diện `src/trip/RoadReports.tsx`): người đi đường báo sạt lở, ngập,
  đường xấu, thi công, tắc, sương mù tại vị trí GPS. Mọi người đăng nhập đều đọc được, không thuộc chuyến nào.
- Mỗi loại có thời hạn riêng (`REPORT_KINDS`); "Vẫn còn" gia hạn thêm, không quá 3 ngày kể từ lúc gửi. Rules chỉ cho sửa
  `still`/`gone`/`expiresAt` và chỉ thêm/bớt uid của chính mình. Hết hạn thì ẩn, không xoá (Spark không có hàm chạy nền).
- Lịch trình lọc cảnh báo cách polyline của ngày ≤ 1,5 km (`nearRoute`, kèm km tính từ đầu ngày); Đoàn xe lọc trong 30 km quanh xe
  đang chia sẻ vị trí; Tổng quan hiện dải vàng khi hôm nay có cảnh báo trên đường.

## Tìm quanh đây
- `/quanh-day` (`src/screens/Nearby.tsx`, `?loai=` chọn sẵn): cây xăng, trạm sạc, sửa xe, bệnh viện, ATM, chỗ ngủ quanh vị trí GPS,
  lấy từ OpenStreetMap qua Overpass API (miễn phí, không key; ODbL nên ghi "© OpenStreetMap"). Phần thuần `src/lib/nearby.ts`
  (có test): thẻ OSM từng loại, câu hỏi Overpass, đọc kết quả (tên `name:vi` → `name` → hãng, giờ mở, SĐT), xếp gần trước.
- `findNearby` (`src/lib/osm.ts`): 5 km, không có thì 20 km; giữ 10 phút theo ô ~1 km. Hỏi lần lượt các cách trong `OVERPASS`
  (mail.ru GET, mail.ru POST, overpass-api.de GET, private.coffee GET), mỗi lần tối đa 15 giây; cách nào trả lời được thì lần sau
  hỏi trước. Trang lỗi HTML hoặc `remark` "runtime error" coi là lỗi. Hỏng hết thì màn hình hiện lý do từng cách ("Chi tiết: …").
  Khoảng cách theo đường chim bay; "Chỉ đường" mở Google Maps. Đoàn xe (đang đi) có link sang đây.
  Máy chạy thử của Claude không gọi được Overpass: kiểm tra bằng `page.route` giả kết quả.

## Chia tiền nhanh
- `/chia-nhanh` (`src/screens/QuickSplit.tsx`, phần thuần `src/lib/quickSplit.ts` có test): chia đều một hoá đơn ngoài chuyến đi
  (tổng tiền, số người, "Tôi cùng chia / Tôi chỉ trả hộ"), ra một mã VietQR có sẵn số tiền mỗi người và nội dung `CHIA <khoản>`.
- Mỗi phần làm tròn 1.000 đ; cùng chia thì phần lẻ mình chịu, chỉ trả hộ thì làm tròn lên để không hụt. Không lưu gì lên Firestore;
  chưa có tài khoản nhận tiền trong hồ sơ thì nhập tại chỗ, có nút lưu vào hồ sơ. Gửi: ảnh QR kèm chữ qua `navigator.share` (máy không gửi được tệp thì chỉ chữ).
- Trả hộ người khác: nút − / + "Chuyển trả cho mấy người?" (chỉ hiện số) (1 đến số người phải chuyển) đổi mã QR thành k × mỗi phần, nội dung thêm `Xk`
  (`splitMessage(note, k)`, vẫn ≤ 25 ký tự). Tin gửi ghi "Trả hộ thì cộng thêm X đ mỗi người" kèm ví dụ 2, 3 người, không liệt kê hết.
  Ô số người gõ được (tới 50), giữ nút − / +.

## Muốn đi (tour, địa danh, cung đường đọc được trên mạng)
- `users/{uid}/ideas/{id}` (phần thuần `src/lib/ideas.ts` có test, màn `src/screens/Ideas.tsx`): tên, loại (Địa danh / Cung đường / Tour), link (chỉ http/https),
  ở đâu, số ngày, tháng đẹp (`months`), giá tham khảo mỗi người, ghi chú, `done` (đã đi), `tripId`. Chỉ chính mình đọc; luôn đọc qua `readIdea`.
- Danh sách: Muốn đi / Đã đi, lọc theo loại, tìm không dấu khi trên 7 mục; chỗ đang mùa đẹp (tháng hiện tại trong `months`) lên đầu, có nhãn "Đang mùa đẹp".
- Thêm `/muon-di/moi`: nút "Dán link vừa chép" (`parseShared`: link đầu tiên trong đoạn chữ, dòng đầu làm tên). Không có máy chủ nên không tự đọc
  tiêu đề trang (CORS), người dùng tự đặt tên. Android đã cài app: `share_target` trong manifest đưa nút Chia sẻ của trình duyệt, Facebook… về
  `/muon-di/moi?title&text&url`. iOS không hỗ trợ chia sẻ vào PWA, dùng nút dán.
- "Lên kế hoạch chuyến này" mở `/tao-chuyen?y=<id>`: điền sẵn tên, nơi đến, số ngày; tạo xong ghi `tripId` vào mục (hiện "Đã lên kế hoạch").

## Khám phá (chia sẻ, chép lịch trình)
- Collection gốc `templates/{tripId}` (`src/lib/templates.ts`, `src/data/templates.ts`): id = id chuyến gốc, nên mỗi chuyến
  một bản, chỉ trưởng đoàn chuyến đó đăng được, đăng lại là ghi đè (giữ `copies`). Ai đăng nhập cũng đọc; người khác chỉ tăng `copies` thêm 1.
- Chỉ chia sẻ điểm dừng (giờ, tên, vị trí, ghi chú), không có tiền, người, ảnh, link riêng. Rules không kiểm được từng phần tử
  của mảng `stops`, nên mọi chỗ đọc mẫu đều qua `normalize`/`cleanTemplateStops` trước khi hiện hoặc ghi vào chuyến.
- `/kham-pha` (danh sách, tìm không dấu), `/kham-pha/:id` (chi tiết), `/tao-chuyen?mau=id` tạo chuyến rồi chép điểm dừng
  (`copyTemplateStops`, ghi sau batch tạo chuyến để máy chủ đã thấy mình là trưởng đoàn). Nút chia sẻ ở cuối Lịch trình.
- Gợi ý soạn sẵn nằm trong code (`src/lib/curated.ts`, `curated: true`), không có trên máy chủ, không đếm lượt chép.

## Chép chuyến cũ
- Mục Thêm → "Chép thành chuyến mới" (mọi thành viên) mở `/tao-chuyen?tu=<tripId>`: điền sẵn tên, xuất phát, nơi đến, số ngày,
  quỹ chung, quyền sửa lịch trình và tên mình trong chuyến cũ; chọn ngày đi mới.
- Chọn chép lịch trình (điểm dừng, bỏ dấu đã qua, kèm `days` đã tính để khỏi gọi lại OSRM), checklist (bỏ hết dấu), ngân sách.
  Không chép thành viên, chi phí, quỹ, ảnh, đường đã đi. Phần thuần `copyWrites` (`src/lib/copyTrip.ts`, có test);
  ghi bằng `copyTripPlan` ngay sau `createTrip` (batch tối đa 450 lần ghi).

## Nhóm chức năng (thanh tab)
- Ngoài chuyến có thanh tab `AppTabs` (`src/screens/AppTabs.tsx`), bốn tab, không trộn lẫn:
  - **Chuyến đi** (`TripsShell` trong `Home.tsx`, đầu trang có hai mục): Chuyến của tôi `/` (danh sách chuyến, tạo chuyến, nhập mã mời)
    và Muốn đi `/muon-di` (`Ideas.tsx`, chỗ đọc được trên mạng, xem mục Muốn đi).
  - **CLB** `/clb` (`Clubs.tsx`, xem mục CLB); số yêu cầu đang chờ ở CLB mình quản lý hiện trên tab.
  - **Tiện ích** `/tien-ich` (`Tools.tsx`): Khẩn cấp (`/khan-cap`), Tìm quanh đây (`/quanh-day`), Chia tiền nhanh (`/chia-nhanh`), Khám phá, Cảnh báo đường quanh mình (`/canh-bao`, `RoadAlerts.tsx`).
  - **Tôi** `/ca-nhan` (`Account.tsx`; `/tai-khoan` chuyển về đây): hồ sơ, Sổ cung đường, Xe của tôi, nhắc hạn bằng lái
    và đăng kiểm/bảo dưỡng (số việc sắp đến hạn hiện trên tab), giao diện, cài app, đăng xuất.
- Trong chuyến (`/t/:id`) chỉ có chức năng của chuyến đó; mục Thêm không đặt tài khoản, cài app hay tiện ích chung.
- Màn con (Khám phá, Xe, Cảnh báo, Tạo chuyến, thêm/sửa chỗ muốn đi) không có thanh tab, quay lại bằng `TopBar back`.

## CLB (bản 2.0 giai đoạn 3, 4, 5)
- `clubs/{id}` (tên, khu vực, giới thiệu, `tint`, `listed`, `codeJoin` direct | approve, `code`, `ownerId`, `deleting`) với `members/{uid}` (`role` owner | admin | member),
  `requests/{uid}` (pending | rejected, `decidedAt`), `blocked/{uid}`. `makers/{uid}.clubs` giữ CLB mình lập (luật chặn quá 3). Mã mời `invites/{code}` `kind: 'club'` (8 ký tự;
  mã chuyến 6 ký tự) giữ `clubName`, `codeJoin` để người chưa vào đọc được. Phần thuần `src/lib/clubs.ts` (có test, `clubAbilities` là quyền theo vai trò), ghi `src/data/clubs.ts`,
  màn `src/screens/Clubs.tsx` (`/clb`, `/clb/moi`, `/clb/:id`, `/clb/:id/thong-tin`, `/c/:code`).
- Không sửa được dữ liệu người khác: `users/{uid}.clubIds` tự ghi khi lập, vào, xin vào; `useMyClubs` (`src/data/useClubs.ts`) theo dõi vai trò và yêu cầu của mình
  (luật cho đọc `members/{uid}` của chính mình khi chưa vào), chỉ đọc CLB khi đã là thành viên (đọc khi chưa vào bị từ chối thì listener dừng hẳn), tự bỏ CLB
  không còn vai trò lẫn yêu cầu sau khi hỏi lại máy chủ.
- Duyệt, chặn, chuyển chủ nhiệm là batch; xoá CLB (`deleteClub`) cần mạng, đánh dấu `deleting` rồi xoá dữ liệu con (như xoá chuyến).
- Tìm CLB `/clb/tim` (`ClubFind`): đọc `clubDirectory/{id}` (id = id CLB; tên, khu vực, giới thiệu, `tint`, `members`), tìm bằng `searchDir`. Không có máy chủ nên
  mục này do máy người dùng ghi: lập, sửa CLB (`createClub`, `updateClub`) ghi kèm hoặc xoá khi chuyển Ẩn; chủ nhiệm, quản lý mở trang CLB thì `syncDirectory` sửa cho khớp
  và đếm lại số thành viên; thành viên tự vào, tự rời chỉ được cộng, trừ 1 (`countDir`; rời thì trừ trước khi xoá mình). Xin vào từ Tìm CLB là yêu cầu có `code` rỗng,
  luật chỉ nhận khi CLB `listed`, luôn phải duyệt.
- Chuyến trong CLB (giai đoạn 5; phần thuần `src/lib/tripClub.ts` có test, ghi `src/data/tripClub.ts`, hook `src/data/useTripClub.ts`): `trip.clubId`, `clubName`,
  `mode` (đọc qua `tripMode`: không có CLB thì luôn riêng tư; luật `validClubLink`: phải ở trong CLB mới gắn). Chọn ở Tạo, Sửa chuyến (`ClubModeFields`, `src/trip/ClubMode.tsx`;
  đổi bằng `setTripClub`, xoá mục Bảng chuyến cũ).
- Bảng chuyến `clubs/{clubId}/trips/{tripId}` (`BoardEntry`): máy trưởng đoàn ghi khi mở chuyến công khai (`BoardSync` trong `TripLayout` → `syncBoard`), hiện ở
  `ClubBoard` trên trang CLB; người trong CLB vào thẳng ở `/clb/:clubId/chuyen/:tripId` (`JoinFromBoard`). Xoá chuyến thì `removeBoard` trước.
- Vào bằng mã `/j/:code` nay là yêu cầu `trips/{id}/requests/{uid}` (`member`: thông tin chép vào thành viên khi duyệt); trưởng đoàn duyệt, từ chối, chặn (`trips/{id}/blocked`)
  ở `TripRequests` (màn Thành viên). Người xin tự ghi `users/{uid}.tripAsks`; `InvitesAndAsks` (`src/screens/TripAsks.tsx`, đầu tab Chuyến đi) theo dõi yêu cầu,
  yêu cầu biến mất thì `settleTripAsk` hỏi máy chủ rồi chuyển sang `tripIds`. Đã là thành viên mà mở lại mã thì chỉ thêm lại vào `tripIds` (`rememberTrip`).
  Luật: tự thêm mình làm thành viên chỉ khi chuyến công khai và ở cùng CLB, hoặc có lời mời của trưởng đoàn (`leaderInvite`); trưởng đoàn thêm người khi có yêu cầu đang chờ.
- Lời mời trong app `tripInvites/{tripId}_{uid}` (`InviteFromClub`, chỉ mời người cùng CLB với mình; `byLeader` luật kiểm đúng vai trò): người nhận mở `/loi-moi/:tripId`
  (`JoinFromInvite`): của trưởng đoàn thì vào thẳng, của người khác thì gửi yêu cầu `via: 'invite'`. Số lời mời hiện trên tab Chuyến đi.
- Emulator chỉ tự nạp lại luật cho project chạy lệnh (`demo-cung-duong`); app chạy thử dùng id thật nên đổi luật thì khởi động lại emulator.

## Hồ sơ cá nhân
- `users/{uid}.profile` (`src/lib/profile.ts`, sửa ở `/ca-nhan/ho-so`): tên hay dùng, SĐT, tài khoản nhận tiền, 2 người thân
  khẩn cấp, y tế, bằng lái (nhắc trước 60 ngày), sở thích (`PREF_GROUPS`), ảnh đại diện (màu trong `TINTS` hoặc ảnh 160px data URL).
  Địa chỉ nhà riêng, công ty (`home`, `work`): ô Xuất phát khi tạo, sửa chuyến (`OriginField`) có nút chọn nhanh Nhà riêng / Công ty / Tự nhập;
  không chép vào member, chỉ thành `trip.origin` khi người dùng chọn.
  Chỉ chính mình đọc. Luôn đọc qua `readProfile` (lọc dữ liệu lạ, chuyển `emergencyPhone` cũ thành người thân).
- Khi tạo/vào chuyến hoặc bấm "Lấy thông tin từ hồ sơ" ở Thành viên, người dùng chọn phần nào chép vào `members/{uid}`
  (`shareOptions` → `memberFields`). Sở thích riêng tư (`PRIVATE_PREFS`, ngủ ngáy) mặc định không chép. Y tế không bao giờ chép vào member.
- Màn Thành viên hiện tóm tắt cả đoàn (`prefSummary`: "2 người ăn chay"), hạng bằng lái từng người.
- Sổ cung đường `/ca-nhan/so-cung-duong` (`src/lib/roadbook.ts`, `RoadBook.tsx`): đọc một lần mọi chuyến trong `tripIds`;
  km theo lịch trình (`days`), tỉnh đã qua so từng đoạn địa chỉ điểm dừng với 63 tỉnh thành cũ (`provincesOf`), bản đồ mọi cung đường.

## Thẻ người (bản 2.0 giai đoạn 6)
- `people/{uid}` (`PersonCard`, phần thuần `src/lib/personCard.ts` có test; `src/lib/people.ts` là màu ảnh đại diện, khác): tên, ảnh, xe (`car`: tên, kiểu, màu, biển số nếu cho hiện),
  SĐT nếu cho hiện. Ai đăng nhập cũng `get` được, không `list`; chỉ chính chủ ghi (`validPerson`). Luôn đọc qua `readPerson`.
- Không có máy chủ: thanh tab ngoài chuyến (`AppTabs` → `usePeopleSync`, `src/data/personCard.ts`) soạn thẻ từ hồ sơ, "Xe của tôi" và lựa chọn `users/{uid}.card`
  (`CardPrefs`: `showPhone`, `showPlate` mặc định tắt; `carId` rỗng là xe đầu tiên theo tên, `'none'` là không hiện xe) rồi ghi khi khác thẻ đang lưu.
- Màn `src/screens/PersonCard.tsx`: `PersonSheet` (thẻ + CLB chung: CLB của mình mà người đó có `members/{uid}`, `useCommonClubs`), `CardEdit` (`/ca-nhan/the`).
  Mở từ danh sách thành viên CLB (`MemberSheet`) và "Xem thẻ người" ở màn Thành viên của chuyến. Trưởng đoàn thêm xe từ thẻ thành viên (`MemberCars`, `Vehicle.ownerId`).

## Trạng thái chuyến, điểm dừng đã qua
- `Trip.phase` (`src/lib/phase.ts`): kế hoạch / đang đi / đã đi xong / đã huỷ. Trưởng đoàn chuyển bằng nút ở Tổng quan (`PhaseCard`,
  `phaseActions`, `phasePatch`): Bắt đầu, Kết thúc (dẫn sang Tất toán), Huỷ (ghi `cancelledAt`, `cancelReason`; link đỏ ở cuối Tổng quan, `CancelTrip`), Khôi phục, Mở lại.
  Chưa chuyển thì suy theo ngày (`tripPhase`); kế hoạch, đang đi mà đúng theo ngày thì xoá chọn tay. Đã đi xong, huỷ thì luôn
  lưu `phase` (luật dựa vào đó). Huỷ thì phải bấm.
  Chốt sổ (`status: 'settled'`) coi như đã đi xong và chỉ còn xem; huỷ thắng chốt sổ.
- Chức năng theo trạng thái ở một chỗ: `tripAbilities` (có test), lấy qua `useTrip().can`; `canEditPlan` đã gồm trạng thái.
  Kế hoạch: sửa lịch trình, AI, checklist, chưa có vị trí/SOS/nhật ký, chưa chốt sổ. Đang đi: đánh dấu đã qua, vị trí, SOS,
  nhật ký; tắt AI; không đổi ngày đi. Đã đi xong: lịch trình chỉ xem, tự tắt chia sẻ vị trí, vẫn thêm ảnh, ghi tiền, chốt sổ.
  Đã huỷ: chỉ xem, không mời; đã có khoản chi/góp quỹ thì vẫn chia tiền, chốt sổ (mất cọc).
  `can.manage` (kế hoạch, đang đi, chưa chốt sổ): sửa thông tin chuyến, xe, ngân sách, vai trò, xếp xe, người đi cùng, chuyển tên cũ, bỏ người.
  Đi xong, huỷ thì các màn trong Thêm chỉ xem; mỗi người vẫn tự sửa tên, số điện thoại, tài khoản nhận tiền (cần để tất toán).
- Màn nào chỉ còn xem thì báo bằng `LockNote` (`src/trip/LockNote.tsx`, câu soạn ở `lockText`, có test): chữ xám, cùng một kiểu
  "Chuyến đã đi xong / đã huỷ / đã chốt sổ nên không <việc>. Cần sửa thì trưởng đoàn <mở lại chuyến / khôi phục / mở lại sổ>."
  Không tự viết câu báo riêng hay khung màu cho trường hợp này (khung vàng để dành cho lỗi, cảnh báo).
- Luật Firestore chặn chuyến đã huỷ (`active()`): vào bằng mã mời, vị trí, SOS, đường đi, ảnh. Đã đi xong, huỷ hoặc chốt sổ
  (`manageable()`): lịch trình, xe, ngân sách, checklist, bỏ người, đổi `role`/`vehicleId`/`companions`, sửa tên/ngày/nơi đi/nơi đến chuyến.
  Phần theo ngày (ẩn SOS trước ngày đi…) chỉ chặn trên giao diện.
  Trang chủ xếp nhóm Đang đi / Sắp đi / Đã đi / Đã huỷ (`groupTrips`), ngày có năm (`dateRange`), kèm "xuất phát → nơi đến" (`Trip.destination`, không bắt buộc).
- `Stop.passed`: bấm "✓ Đã qua" (ai sửa được lịch trình) thì điểm dừng khoá, không sửa, không xoá; luật Firestore chặn,
  chỉ trưởng đoàn bỏ đánh dấu được (chỉ đổi `passed`, `passedAt`).
- Sửa thông tin chuyến: `/t/:id/thong-tin` (`src/trip/TripEdit.tsx`, chỉ trưởng đoàn; vào từ nút "Sửa" ở Tổng quan hoặc tab Thêm).
  Điểm dừng gắn số ngày, nên dời ngày đi thì cả lịch trình dời; rút ngắn chuyến thì điểm dừng ngày bị cắt bị ẩn, không xoá.
  Đổi tên thì đổi cả `invites/{code}.tripName` (`renameInvite`; luật chỉ cho trưởng đoàn sửa đúng trường này).

## Gửi lịch trình (Zalo, Messenger)
- Nút "Gửi" ở đầu Lịch trình (mọi thành viên): `src/trip/SharePlan.tsx`, nội dung soạn ở `planText` (`src/trip/planText.ts`, có test).
  Chữ thường, không markdown (Zalo không hiểu), cả chuyến hoặc một ngày, tuỳ chọn kèm link Google Maps từng điểm và ghi chú.
- `navigator.share` chỉ gửi `text`, không gửi `url` riêng: Zalo, Messenger lấy url làm nội dung và bỏ phần chữ.
  Không kèm link mời (link mời cho vào chuyến, xem cả chi phí).

## Thời tiết theo lịch trình
- Open-Meteo (`api.open-meteo.com`, miễn phí, không key, CC BY 4.0 nên ghi nguồn "Open-Meteo" cạnh dự báo). Chỉ có dự báo từ hôm nay
  tới 15 ngày sau (`forecastWindow`); chuyến còn xa thì báo ngày bắt đầu có dự báo.
- Phần thuần `src/lib/weather.ts` (có test): mã WMO → biểu tượng, chữ; `summarizeDay` gộp các điểm dừng đã ghim của ngày
  (chưa ghim gì thì lấy chỗ nghỉ đêm hôm trước) thành nơi xấu nhất, nhiệt độ thấp/cao nhất, cảnh báo dông, mưa to (≥ 20 mm),
  sương mù, băng giá, lạnh (< 10°C) kèm tên chỗ.
- `src/trip/useWeather.ts`: một lần hỏi cho cả chuyến (nhiều toạ độ một URL, làm tròn 0,01°), giữ 1 giờ trong bộ nhớ và
  localStorage `cd.wx`; lỗi mạng thì không hiện gì. Không lưu lên Firestore. Lịch trình hiện biểu tượng trên nút ngày (⚠️ nếu có cảnh báo)
  và dòng dự báo (`WeatherLine`) trên bản đồ. Máy chạy thử của Claude không gọi được Open-Meteo: kiểm tra bằng `page.route` giả kết quả.
- Tổng quan hiện thời tiết hôm nay (đang đi) hoặc ngày 1 (sắp đi); tin gửi Zalo (`planText`, tuỳ chọn "Kèm thời tiết")
  thêm dòng dự báo và cảnh báo dưới mỗi ngày có dự báo. Chỉ khi `can.weather` (kế hoạch, đang đi).

## Trợ lý AI
- Gemini qua Firebase AI Logic, nhà cung cấp Gemini Developer API (gói miễn phí, chạy trên Spark, không gắn thẻ).
  Phải bật AI Logic trong Firebase Console thì mới gọi được; chưa bật thì app báo "chưa được bật", mọi chức năng khác vẫn chạy.
- `src/data/ai.ts` (`askJson`) tải `firebase/ai` khi bấm hỏi; trả JSON theo khuôn (`PLAN_SCHEMA`, `CHECKLIST_SCHEMA`).
  Phần thuần ở `src/lib/ai.ts`: soạn câu hỏi, lọc kết quả (`cleanPlan`, `cleanItems`), lỗi dễ hiểu (`aiErrorText`). Kết quả AI luôn lọc như dữ liệu người lạ.
- Model mặc định `DEFAULT_AI_MODEL`, đổi bằng `VITE_AI_MODEL`. Gói miễn phí có giới hạn lượt mỗi phút/ngày (lỗi 429 → "hết lượt").
- Lịch trình (`AiPlan`, ai sửa được lịch trình): xem trước theo ngày; có ngày đã có lịch thì hỏi "Chỉ ngày còn trống / Gợi ý lại cả chuyến"
  (`redo` trong `planPrompt`). Ngày đã có lịch được chọn thì chọn "Thay lịch cũ" (xoá điểm chưa qua, mặc định khi gợi ý lại) hoặc
  "Chỉ thêm điểm mới"; luôn bỏ điểm trùng với lịch đang có và trùng nhau (`mergePlan`, có test: cùng chỗ bỏ dấu, đoạn trước dấu phẩy, và cùng tên hoặc loại); khi thêm thì tìm vị trí
  từng chỗ bằng Photon (tuần tự, tối đa 6 giây mỗi chỗ, có nút bỏ qua), không thấy thì để chưa ghim nhưng giữ tên chỗ ở
  `Stop.placeText` (hiện thay vị trí, "Chỉ đường" mở Google Maps tìm theo tên; ghim rồi thì xoá). Checklist (`AiChecklist`): bỏ món trùng với món đã có.
- AI Logic bắt buộc App Check (thiếu thì 401 "App Check token is invalid"). `ensureAppCheck` trong `src/data/ai.ts` bật App Check
  bằng Google Cloud Fraud Defense (reCAPTCHA Enterprise; reCAPTCHA v3 "Classic" đã bị Firebase bỏ), khoá web dạng score trong cùng dự án,
  `VITE_RECAPTCHA_SITE_KEY` trong `.env.production` (công khai), gọi ngay trước lần hỏi đầu nên reCAPTCHA chỉ tải khi dùng AI.
  Miễn phí 10.000 lượt đánh giá/tháng, không cần bật thanh toán; mã App Check sống 1 ngày nên mỗi người khoảng 1 lượt/ngày.

## Hướng dẫn cài app
- `src/lib/install.ts` nhận biết môi trường (đã cài, trình duyệt trong Facebook/Zalo/Messenger…, iOS, Android, máy tính)
  và giữ sự kiện `beforeinstallprompt`; `src/InstallGuide.tsx` có nút nổi, dòng trong mục Thêm và bảng hướng dẫn từng bước.
- Đã chạy dạng app thì không hiện gì. Bấm "Để sau" thì ẩn nút nổi 7 ngày (`cd.installDismissedAt`), mục Thêm vẫn còn.

## Xoá chuyến, xoá thành viên
- Trưởng đoàn xoá chuyến ở cuối mục Thêm (`src/trip/TripDanger.tsx`, `deleteTrip` trong `ops.ts`). Không có Cloud Functions,
  nên máy trưởng đoàn tự xoá từng document và cần có mạng: đánh dấu `status: 'deleting'` trước (luật cho trưởng đoàn xoá mọi
  dữ liệu con, kể cả đường đi của người khác và chi tiêu đã chốt sổ), rồi xoá các collection con, `photoFull` theo id của `photos`,
  cuối cùng là thành viên, mã mời, chuyến. Hỏng giữa chừng thì bấm xoá lại.
- Trưởng đoàn bỏ một người ra (`removeMember`); thành viên tự rời (`leaveTrip`); trưởng đoàn không tự rời được.
  Người còn có tên trong khoản chi, góp quỹ hay tất toán thì chưa xoá được (`src/lib/members.ts`), để sổ tiền không lệch.
- Không sửa được `users/{uid}.tripIds` của người khác: trang chủ của họ gặp lỗi quyền khi đọc chuyến thì tự bỏ chuyến (`forgetTripIfGone`),
  nhưng chỉ sau khi làm mới mã đăng nhập và hỏi lại máy chủ vẫn bị từ chối (lúc đăng nhập, đổi tài khoản Firestore có thể từ chối nhầm).
  Lỡ mất chuyến khỏi trang chủ thì vào lại bằng mã mời: còn là thành viên nên chỉ thêm lại vào `tripIds`, giữ vai trò.
