# HOLO Gaming

Phần mềm quản lý **quán game / phòng net**: khu và cấu hình máy, giá giờ theo khu (khung đêm, cuối tuần), đồng hồ máy chạy theo giờ máy chủ (khôi phục sau mất kết nối), **tài khoản hội viên có số dư** — nạp tiền, khuyến mãi nạp, trừ dần theo giờ chơi, cảnh báo sắp hết, tự dừng khi hết tiền, chặn âm, hoàn số dư — chuyển máy giữ phiên, khóa máy lỗi và bù giờ, gọi đồ ăn uống trừ số dư hoặc trả tiền, ca thu ngân có đối soát tiền nạp, báo cáo công suất máy và khách quen. Chạy trên máy Windows ở quầy không cần mạng (máy khác trong quán vào qua Wi-Fi / LAN) hoặc trên VPS gắn tên miền. Bản 0.1 chưa điều khiển máy trạm (khóa / mở máy thật): chỉ ghi nhận phiên trong phần mềm.

Giấy phép: GPL-3.0-or-later. Cùng khuôn với HOLO POS, HOLO Bida và các phần mềm HOLO khác.

## Cách quán dùng

```
Nạp tiền cho hội viên (tặng khuyến mãi) → mở máy trừ số dư (hoặc khách lẻ) → đồng hồ chạy, số dư trừ dần → gọi đồ (trừ số dư / trả tiền) / chuyển máy / bù giờ → hết tiền tự dừng hoặc dừng giờ → thanh toán → dọn máy
```

Lõi phiên tính giờ (giữ từ khuôn HOLO Bida): mỗi phiên gồm các đoạn chơi (một máy, một bảng giá chốt lúc bắt đầu), tiền giờ tách lát theo khung giá / ngày / máy, làm tròn và tối thiểu trên tổng phiên. Đặc tả: [docs/02-dac-ta.md](docs/02-dac-ta.md). Kế hoạch: [docs/03-ke-hoach.md](docs/03-ke-hoach.md).

## Trạng thái

Bản 0.1: sơ đồ máy theo khu với đồng hồ và số dư còn lại, bảng giá giờ theo khu, phiên chơi (tạm dừng / dừng / chơi tiếp / chuyển máy / chỉnh giờ), hội viên & số dư (nạp, khuyến mãi nạp, hoàn, điều chỉnh, sổ giao dịch), bù giờ máy lỗi, gọi đồ + màn quầy, thanh toán trừ số dư & chia tiền, hóa đơn + chứng từ điều chỉnh, ca thu ngân & đối soát, báo cáo + Excel (tài khoản hội viên, khách quen), nhật ký thao tác, sao lưu, dữ liệu mẫu; vai trò Chủ quán / Quản lý / Thu ngân / Phục vụ / Quầy; giao diện sáng/tối, tiếng Việt/English; bản Windows và VPS. Khách tự đăng nhập trên máy trạm, agent khóa / mở máy, gói chơi, tích điểm: giai đoạn 2–3.

## Chạy khi phát triển

Cần Node 26 và pnpm 10.

```bash
pnpm install
pnpm dev          # máy chủ :48050 (tsx watch) + giao diện Vite :5180
pnpm typecheck && pnpm lint && pnpm test
pnpm build        # apps/web/dist + apps/server/dist/main.cjs
```

Chạy bản đã build:

```bash
GM_WEB_DIR=apps/web/dist node apps/server/dist/main.cjs
```

Mở trình duyệt tại địa chỉ máy chủ in ra, tạo tài khoản chủ quán.

## Cài trên VPS

```bash
curl -fsSL https://raw.githubusercontent.com/sondv18/holo_gaming/main/deploy/install.sh -o install.sh
sudo bash install.sh
```

Docker + Caddy (HTTPS tự động), sao lưu hằng ngày. Chi tiết: [docs/04-cai-dat-vps.md](docs/04-cai-dat-vps.md).

## Biến môi trường

| Biến | Ý nghĩa | Mặc định |
|---|---|---|
| `GM_DATA_DIR` | Thư mục dữ liệu (`gaming.db`, `secret.key`, log) | `%LOCALAPPDATA%\GamingHoloAI\data` hoặc `~/.local/share/GamingHoloAI/data` |
| `GM_PORT` | Cổng | 48050 (chế độ máy tự tìm cổng trống) |
| `GM_WEB_DIR` | Thư mục giao diện đã build | — |
| `GM_SECRET` | Chuỗi bí mật để mã hóa thông tin nhạy cảm (nên đặt trên VPS); nếu trống tự sinh `secret.key` | — |
| `GM_MODE` | `desktop` hoặc `server` (VPS) | desktop |
| `GM_PUBLIC_HOSTS` | Tên miền được phép (chế độ server) | — |
| `GM_SETUP_TOKEN` | Mã bắt buộc khi tạo tài khoản chủ trên VPS | sinh ngẫu nhiên, in ra log và file `setup-token.txt` |
| `GM_HOST`, `GM_ALLOW_LAN` | Địa chỉ lắng nghe (server); cho máy khác trong LAN truy cập (desktop) | 127.0.0.1 ở desktop, 0.0.0.0 ở server |
| `GM_SECURE_COOKIE`, `GM_TRUST_PROXY` | Cookie chỉ qua HTTPS; IP proxy tin cậy (sau Caddy/Nginx) | 1; loopback,uniquelocal |
| `GM_BACKUP_DIR`, `GM_BACKUP_KEEP` | Thư mục sao lưu hằng ngày; số bản giữ lại | `<dữ liệu>/backups`; 14 |

## Cấu trúc

```
apps/server     Fastify 5 + node:sqlite, API /api/v1
apps/web        React 19 + Vite + Tailwind 4 + TanStack Query
packages/shared Kiểu dữ liệu, Zod, vai trò/quyền, bản dịch
tests           Test API bằng vitest
docs            Mô tả, đặc tả, kế hoạch
```

Tài liệu chi tiết: [docs/README.md](docs/README.md).

## Miễn trừ trách nhiệm, điều khoản bổ sung, bảo mật

HOLO Gaming được cung cấp **nguyên trạng, không có bảo hành**. Tác giả chỉ chịu trách nhiệm về bản phát hành chính thức tại kho mã này; **bản do người khác sửa đổi, đóng gói lại hoặc tải từ nguồn khác thuộc trách nhiệm của người sửa đổi, phân phối**, kể cả lỗi bảo mật do họ gây ra.

- [MIEN-TRU-TRACH-NHIEM.md](MIEN-TRU-TRACH-NHIEM.md): miễn trừ trách nhiệm (tiếng Việt, có tóm tắt tiếng Anh).
- [DIEU-KHOAN-BO-SUNG.md](DIEU-KHOAN-BO-SUNG.md): điều khoản bổ sung theo Điều 7 GPL-3 (bản sửa đổi phải ghi rõ, không dùng tên và thương hiệu HOLO, bồi hoàn).
- [SECURITY.md](SECURITY.md): cơ chế bảo mật và cách báo lỗ hổng (báo riêng, không mở issue công khai).

The additional terms under GPLv3 section 7 in `DIEU-KHOAN-BO-SUNG.md` apply to this program and all modified versions.
