# Cung đường

Web app (PWA, ưu tiên điện thoại) để một nhóm lên kế hoạch và chia tiền cho chuyến đi ô tô.
Slogan: "Cuộc đời là những chuyến đi". Giao diện và nội dung bằng tiếng Việt.

## Lệnh
- `npm run dev` · `npm run build` · `npm run lint` · `npx vitest run` · `npm run test:rules` (cần Java)
- Deploy tự động qua GitHub Actions khi code vào `main` (secret `FIREBASE_SERVICE_ACCOUNT`)
- `npm run emulators` (cần firebase-tools và Java) rồi đặt `VITE_USE_EMULATORS=true` trong `.env.local`

## Kiến trúc
- React 19 + TypeScript + Vite, Tailwind v4 (màu ở `@theme` trong `src/index.css`), react-router.
- Firebase gói Spark: Hosting, Auth (Google + ẩn danh cho khách, nâng cấp bằng `linkWithPopup`),
  Firestore (asia-southeast1) có cache offline. Không dùng Cloud Functions, Cloud Storage cho đến khi lên Blaze:
  mọi tính toán (chia tiền, tất toán, VietQR) chạy trên máy người dùng.
- `src/lib/money/`: thư viện tiền thuần TypeScript, không phụ thuộc Firebase/React. Mọi thay đổi ở đây phải có test.

## Bản đồ (Google Maps)
- `src/lib/google.ts` gọi Maps JS (bản đồ), Places API New và Routes API qua REST; `src/lib/geo.ts` là phần thuần, có test.
- Không có `VITE_GOOGLE_MAPS_KEY` thì ẩn bản đồ, mọi thứ khác vẫn chạy.
- Quãng đường mỗi ngày lưu ở `trips/{id}/days/{n}` kèm `key` của danh sách toạ độ; chỉ người sửa được lịch trình mới gọi
  Routes API khi `key` lệch, người khác chỉ đọc. Ngày sau xuất phát từ điểm có ghim cuối cùng của ngày trước.

## Quy tắc tiền (mục 5 tài liệu đặc tả)
- Tiền là số nguyên đồng (`Dong`), không bao giờ dùng số thực.
- Mỗi khoản chi lưu sẵn `shares` (memberId → đồng), tổng đúng bằng `amount`. Chia lại chỉ khi sửa khoản chi.
- Làm tròn từng phần đến 1.000 đ, phần lẻ dồn cho người trả (người trả không có trong danh sách → người đầu tiên).
- Quỹ chung là thành viên ảo `FUND`; khi tất toán số dư quỹ cộng vào thủ quỹ.
- Tất toán tham lam, hoà thì theo thứ tự thành viên, nên mọi máy ra cùng kết quả.

## Dữ liệu Firestore
`users/{uid}` (`tripIds`), `invites/{code}` → `{ tripId, tripName }`, `trips/{tripId}` với các collection con:
`members` (id = uid; người không dùng app do trưởng đoàn thêm có `placeholder: true`; `role`: leader | treasurer | member),
`vehicles`, `stops` (theo `day` số thứ tự), `checklist`, `budget` (id = hạng mục), `expenses` (lưu cả `split` và `shares`),
`fund`, `settlements` (id = `from_to`). Kiểu dữ liệu ở `src/data/types.ts`, luật ở `firestore.rules`.

## Quy ước code
- Ghi dữ liệu qua `src/data/ops.ts` và không chờ máy chủ (`fire`), để app dùng được khi mất sóng.
- Đọc qua `useDocData` / `useCollectionData`; dữ liệu của chuyến lấy từ `useTrip()`.
- Link và `TopBar back` dùng đường dẫn tương đối theo URL (`relative="path"`).
