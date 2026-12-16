# HOLO Gaming — ghi chú cho Claude

- Phần mềm quản lý **quán game / phòng net**, dựng từ khuôn nhóm tính giờ HOLO Bida. Nghiệp vụ và mã quy
  tắc (BR-T tính giờ, BR-W số dư hội viên, BR-M tiền, BR-C ca, BR-K kiểm soát, BR-R báo cáo) ở `docs/02-dac-ta.md`.
- Tên bảng giữ theo khuôn: máy = `dining_tables`, cấu hình máy = `table_types`, khu = `areas`; giao diện
  gọi là máy / cấu hình / khu. Giá theo khu: `COALESCE(areas.rate_plan_id, table_types.rate_plan_id)` (BR-T11).
- **Lõi tính giờ** là hàm thuần ở `packages/shared/src/timing.ts`. Máy chủ: `apps/server/src/app/play.ts`
  (phiên, đoạn chơi, tạm dừng, chuyển máy, chỉnh giờ), `money.ts` (cọc, thanh toán, hóa đơn, ca),
  **`wallet.ts`** (nạp, khuyến mãi nạp, hoàn, điều chỉnh, trừ số dư, mốc hết tiền, tự dừng, bù giờ).
- Số dư: `members.balance` (chính, hoàn được) + `bonus_balance` (khuyến mãi), CHECK >= 0; mọi thay đổi qua
  `applyTxn` ghi `wallet_txns`. Phiên trừ số dư (`dining_sessions.wallet = 1`) không trừ tiền liên tục:
  phần đã dùng tính lại từ timeline (`walletSpent`), trừ thật khi thanh toán (khuyến mãi trước).
  Hết tiền: `enforceSession` dừng giờ tại mốc tìm nhị phân (`firstOver`), chạy mỗi 15 giây (`main.ts`) và
  trước mọi thao tác / đọc phiên. Không thêm bộ đếm trong bộ nhớ.
- Đồng hồ **không** có bộ đếm trong bộ nhớ: thời gian luôn suy ra từ mốc lưu trong `play_segments` /
  `play_pauses`. Mốc do máy chủ ghi (`ctx.now()`); giao diện bù lệch giờ bằng `serverNow` (`apps/web/src/lib/clock.ts`).
- Mỗi đoạn chơi chụp bảng giá vào `plan_json` lúc bắt đầu; hóa đơn chụp `bill_json` lúc chốt.
- Thao tác tạo dữ liệu mang `clientKey` (web: `useStableKey`); chỉ mục duy nhất chống mở trùng máy và hai
  phiên trừ số dư của cùng hội viên.
- Monorepo pnpm: `apps/server` (Fastify 5 + node:sqlite), `apps/web` (React 19 + Vite 7 + Tailwind 4),
  `packages/shared` (alias `@gaming/shared`).
- Tên kỹ thuật `GamingHoloAI`; tiền tố biến `GM_`; cổng 48050; localStorage `gm.`; cookie `gmsid`. Xem `docs/03-ke-hoach.md`.
- Node 26 portable trên máy dev: `export PATH="/d/ai_code/pos_local/.tools/node:$PATH"` (dạng `D:/` không
  chạy trong Git Bash). `npx` không chạy với node portable: dùng `pnpm exec vitest run <file>`.
- Kiểm tra trước khi commit: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`. Test đặt tên theo mã BR.
- Giao diện tiếng Việt qua `t()`; câu mới phải có bản tiếng Anh: `node scripts/i18n.mjs missing f.json` rồi `merge f.json`.
- Mọi route API ở `apps/server/src/http/routes.ts`; kiểm quyền bằng `requirePerm` theo `packages/shared/src/roles.ts`.
- Tiền lưu số nguyên đồng. Thời gian lưu mili-giây UTC; khung giờ bảng giá theo múi giờ quán.
- Migration chỉ thêm mới trong `db/migrations.ts`, không sửa migration đã phát hành.
- Máy chủ đọc `index.html` một lần lúc khởi động: build lại web thì phải khởi động lại máy chủ.
- Không font-weight 800 (dùng 700). Không nhúng khóa / mật khẩu mặc định vào mã. Giấy phép & miễn trừ
  bắt buộc (MIEN-TRU-TRACH-NHIEM / DIEU-KHOAN-BO-SUNG / SECURITY + ô đồng ý Thiết lập lần đầu).
- Bản 0.1 **không** điều khiển máy trạm (khóa / mở máy thật): chỉ ghi nhận phiên trong phần mềm.
