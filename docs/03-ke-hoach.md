# 03 · Kế hoạch xây dựng — HOLO Gaming

Nguyên tắc:
- **Dựng từ khuôn nhóm tính giờ HOLO Bida**: sao chép nguyên, giữ đăng nhập, phân quyền, i18n, giao diện
  sáng / tối & màu, launcher Windows, bộ cài, Docker, CI, sao lưu và **lõi phiên tính giờ**; đổi bàn → máy
  (khu, cấu hình máy, giá theo khu); thêm **tài khoản hội viên có số dư**.
- **Mỗi giai đoạn kết thúc bằng một bản dùng được.**
- Quy tắc nghiệp vụ theo mã trong `02-dac-ta.md`; test đặt tên theo mã (ví dụ `BR-W04 trừ dần…`).
- Giấy phép & miễn trừ bắt buộc: `MIEN-TRU-TRACH-NHIEM.md`, `DIEU-KHOAN-BO-SUNG.md`, `SECURITY.md`, ô đồng
  ý ở màn Thiết lập lần đầu.

## Tên

| | Giá trị |
|---|---|
| Tên hiển thị | HOLO Gaming |
| Tên kỹ thuật (exe, thư mục dữ liệu, registry, mutex) | `GamingHoloAI` |
| Repo | GitHub `sondv18/holo_gaming` (chưa tạo) — thư mục máy `D:/ai_code/holo_gaming` |
| Thư mục dữ liệu Windows | `%LOCALAPPDATA%\GamingHoloAI\data` (CSDL `gaming.db`, sao lưu `gaming-*.db`) |
| Tiền tố biến môi trường | `GM_` (`GM_DATA_DIR`, `GM_WEB_DIR`, `GM_PORT`, `GM_MODE`, `GM_ALLOW_LAN`, `GM_PUBLIC_HOSTS`) |
| Khóa localStorage | `gm.` |
| Cookie phiên | `gmsid` |
| Gói | `@gaming/shared`, `@gaming/web`, `@gaming/server` |
| Cổng mặc định | 48050 |
| Ảnh Docker | `ghcr.io/sondv18/holo_gaming` |

> Đã phát hành thì **không đổi tên kỹ thuật** (thư mục dữ liệu, exe, registry) — máy đã cài sẽ mất dữ
> liệu. Chỉ đổi tên hiển thị.

## Giai đoạn 0 — Dựng khung ✅
- Sao chép HOLO Bida (bỏ node_modules, release, .git, dữ liệu) → đổi tên theo bảng trên (cả cookie phiên,
  khóa localStorage, tên file CSDL / sao lưu), phiên bản 0.1.0 ở 4 `package.json`.
- Đổi chữ ngành: bàn → máy, loại bàn → cấu hình máy, đổi bàn → chuyển máy, thuê dụng cụ → thuê thiết bị;
  biểu tượng tay cầm (favicon, màn đăng nhập, thanh bên); bản dịch tiếng Anh.
- Giữ `docs/release-notes/`.

**Xong khi:** typecheck, lint, test, build qua; đăng nhập được.

## Giai đoạn 1 — Máy + số dư hội viên + gọi đồ → bản 0.1 ✅

| STT | Màn hình | Ghi chú |
|---|---|---|
| 1 | Tổng quan | máy đang chơi, lượt & giờ chơi, doanh thu giờ / đồ, món chờ quầy |
| 2 | Sơ đồ máy | theo khu, đồng hồ theo giờ máy chủ, tiền tạm tính; máy trừ số dư hiện số dư còn & giờ còn chơi, viền đỏ khi sắp hết / *Hết tiền*; lý do khóa máy; mở máy chọn hội viên + trừ số dư (BR-T01, T08, W03, W04) |
| 3 | Phiên chơi | tạm dừng / tiếp tục / dừng / chơi tiếp / chuyển máy / chỉnh giờ / cọc; ô số dư (đã dùng, còn lại, nạp, bù giờ); gọi đồ chọn trừ số dư hay trả tiền (BR-T03..T10, W08, W09) |
| 4 | Thanh toán | tiền giờ theo đoạn, đồ, hội viên, **trừ số dư**, phần thiếu thu tiền, giảm giá + lý do, cọc, chia tiền, tiền thối (BR-M01..M07, W07) |
| 5 | Quầy / Ra đồ | giữ từ khuôn (KDS) |
| 6 | Thực đơn | đồ uống, đồ ăn, thuê thiết bị (tay cầm, tai nghe) |
| 7 | Máy & bảng giá | khu (bảng giá riêng), cấu hình máy (mô tả cấu hình, bảng giá mặc định), máy, khóa máy kèm lý do, bảng giá giờ (BR-T02, T11) |
| 8 | Hội viên & số dư | hội viên (số dư chính / khuyến mãi, nạp, hoàn, điều chỉnh); sổ giao dịch số dư lọc + CSV; khuyến mãi nạp (BR-W01, W02, W05, W06) |
| 9 | Ca thu ngân | mở / đóng ca & đối soát gồm tiền nạp / hoàn số dư (BR-C01, C02, W10) |
| 10 | Hóa đơn | tìm / lọc, xem (có dòng trừ số dư), chứng từ điều chỉnh (BR-K03) |
| 11 | Báo cáo | công suất máy, giờ chơi, doanh thu (phần trừ số dư), tài khoản hội viên, khách quen, ca, Excel (BR-R01..R06) |
| 12 | Nhật ký | ai / lúc nào / cũ–mới / lý do (BR-K01) |
| 13 | Cài đặt | giờ mở cửa, bắt buộc mở ca, **cảnh báo sắp hết số dư (phút)**, sao lưu, dữ liệu mẫu |

Dữ liệu mẫu: 3 khu (thường 8.000 đ/giờ, đêm 6.000; VIP 12.000; phòng thi đấu 20.000), 2 cấu hình, 21 máy,
thực đơn quán game, 3 hội viên, 3 khuyến mãi nạp.

**Xong khi:** typecheck, lint, test, build qua; chạy thử trên cổng 48050 với dữ liệu mẫu. ✅

## Giai đoạn 2
Khách tự đăng nhập tài khoản trên máy trạm (màn chờ, xem số dư, gọi đồ tại máy); gói chơi / combo giờ trả
trước; tích điểm & hạng hội viên; in hóa đơn khổ 58 / 80 mm; kho đồ uống & giá vốn; xuất sổ số dư dạng
Excel; bù giờ cho khách lẻ dạng phiếu; đặt máy / phòng thi đấu trước.

## Giai đoạn 3
**Agent máy trạm** (Windows service): khóa / mở máy theo phiên, tự khóa khi hết tiền, báo máy lỗi, tắt máy từ
xa; giới hạn giờ chơi theo độ tuổi; nhiều chi nhánh (số dư dùng chung, báo cáo gộp).

## Ghi chú khuôn
Lõi giữ nguyên từ HOLO Bida: `packages/shared/src/timing.ts`, `apps/server/src/app/play.ts`, `money.ts`,
migration `0004_sessions`, `0005_money`, test `tests/play.test.ts`, `tests/money.test.ts`. Phần riêng của quán
game nằm ở migration `0006_gaming_wallet`, `apps/server/src/app/wallet.ts`, `tests/wallet.test.ts`.
