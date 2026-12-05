# Cung đường

*Cuộc đời là những chuyến đi.*

App lên kế hoạch và chia tiền cho chuyến đi ô tô cùng nhóm: lịch trình, ngân sách, ghi chi tiêu,
quỹ chung, tất toán bằng mã VietQR.

## Chạy thử

```bash
npm install
cp .env.example .env.local   # điền cấu hình Firebase, hoặc để VITE_USE_EMULATORS=true
npm run dev
npx vitest run
```

## Triển khai

```bash
npm install -g firebase-tools
firebase login
firebase use --add            # chọn project Firebase thật
npm run deploy
```
