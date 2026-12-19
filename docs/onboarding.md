# Hướng dẫn trong ứng dụng (Product Tour / Onboarding)

Module `apps/web/src/onboarding/` hướng dẫn từng bước ngay trên màn hình. Gồm:

- hành trình liền mạch qua các màn chính;
- tour riêng từng màn;
- checklist người mới ở Tổng quan;
- trang **Hướng dẫn** để xem lại;
- khung **Có gì mới** theo số phiên bản.

Module chép từ HOLO POS (`D:/ai_code/pos_local`, bản gốc, đọc `docs/onboarding.md` ở đó để biết chi tiết từng file),
qua HOLO Karaoke (cùng khuôn Bida). Chỉ phần riêng của quán game / phòng net được viết lại.

## Nguyên tắc

- **Không đụng nghiệp vụ.** Không sửa server, API hay DB. Phía giao diện chỉ thêm:
  - thuộc tính `data-tour="..."`;
  - `OnboardingProvider` trong `App.tsx`, route `/guide`;
  - mục menu **Hướng dẫn**;
  - checklist ở Tổng quan, thẻ bật/tắt ở Cài đặt;
  - thuộc tính `tour` của `Card`, `Tabs` (`components/ui.tsx`).
- **Lỗi không lan ra app.** Thiếu phần tử thì bỏ bước. Màn lỗi thì bỏ màn và đi tiếp.
- **Chạy offline.** Driver.js (MIT) đóng gói cùng app.
- **Trạng thái lưu ở `localStorage`**, khóa `holo.onb.v1:gaming:main:<userId>`.
- **Không có tour** ở màn Thiết lập lần đầu và Đăng nhập (hai màn này nằm ngoài Provider).
- **Theo màu chủ đạo.** Popover lấy màu từ `--accent-raw-*` (khuôn Bida) và theo chế độ tối (`[data-theme='dark']`).
- **Tắt được.** Tắt trong Cài đặt, hoặc tắt khi build bằng `VITE_HOLO_ONBOARDING=off pnpm build`.

## Phần riêng của HOLO Gaming

| File | Nội dung |
| --- | --- |
| `adapter.ts` | `APP_ID = 'gaming'`, `APP_NAME = 'HOLO Gaming'`, quán cố định `main`, văn bản `docs/HUONG-DAN-NHANH.txt`. |
| `tours/index.ts` | 13 tour, hành trình `journey-full`, checklist 6 việc. |
| `facts.ts` | Dữ kiện checklist từ các API GET có sẵn: `/shop`, `/tables`, `/menu/items`, `/wallet/txns?kind=topup`, `/invoices?kind=sale`. |
| `i18n.en.ts` | Bản tiếng Anh. Test báo nếu thiếu câu nào. |
| `scripts/tour-e2e.ts` | Biến môi trường `GM_E2E_*`, mặc định `http://127.0.0.1:48050`. |

### Hành trình theo vai trò

Thứ tự nghiệp vụ của quán: cài đặt → máy và giá giờ → đồ ăn uống → hội viên nạp tiền → mở máy tính giờ →
quầy pha chế, ra đồ → ca thu ngân, thanh toán → báo cáo. Màn nào vai trò không có quyền thì tự bỏ qua.

| Vai trò | Các màn |
| --- | --- |
| Chủ quán | Tổng quan → Cài đặt quán → Máy & bảng giá → Thực đơn → Hội viên & số dư → Sơ đồ máy → Quầy pha chế → Ra đồ → Ca thu ngân → Thanh toán → Báo cáo |
| Quản lý | Tổng quan → Máy & bảng giá → Thực đơn → Hội viên & số dư → Sơ đồ máy → Quầy pha chế → Ra đồ → Ca thu ngân → Thanh toán → Báo cáo |
| Thu ngân | Bắt đầu → Hội viên & số dư → Sơ đồ máy → Ra đồ → Ca thu ngân → Thanh toán |
| Phục vụ | Bắt đầu → Sơ đồ máy → Ra đồ |
| Quầy pha chế | Bắt đầu → Quầy pha chế → Ra đồ |

- Hành trình tự hiện một lần cho chủ quán ở lần đăng nhập đầu.
- Nút ❓ có hai lựa chọn: "Từ màn này đến hết" và "Chỉ màn này".
- Trang Hướng dẫn có "Xem toàn bộ từ đầu" và "Tiếp tục từ chỗ dừng".

### Checklist người mới (chỉ chủ quán)

1. Điền thông tin quán (đã có số điện thoại hoặc địa chỉ).
2. Khai báo máy và bảng giá giờ.
3. Thêm đồ ăn uống, đồ cho thuê.
4. Nạp tiền cho hội viên đầu tiên.
5. Mở máy và thanh toán lượt chơi đầu tiên.
6. Xem báo cáo doanh thu (xong khi đã mở màn Báo cáo).

Năm việc đầu tự đánh dấu theo dữ liệu thật của quán.

## Kiểm thử

```bash
TZ=UTC pnpm test        # gồm apps/web/src/onboarding/onboarding.test.ts (thứ tự hành trình, checklist, data-tour có trong mã)
# Trên app đang chạy (Edge có sẵn; tài khoản thử, không dùng dữ liệu thật):
GM_E2E_URL=http://127.0.0.1:48050 GM_E2E_USER=chu GM_E2E_PASS=... GM_E2E_USER2=thungan GM_E2E_PASS2=... \
  GM_E2E_SHOTS=thu-muc-anh node scripts/tour-e2e.ts
```

Script e2e chỉ đọc, không ghi dữ liệu. Nó chạy trên cả máy tính và điện thoại:

- kiểm tra từng selector;
- chạy hết từng tour;
- chạy hành trình từ đầu, từ màn giữa và tiếp tục từ chỗ dừng;
- chụp ảnh.

Muốn các bước có điều kiện cũng được kiểm tra, cần có sẵn dữ liệu: một máy đang chơi để có ô máy đang chơi,
và một món quầy đã làm xong để có danh sách Ra đồ.

## Thêm tour

1. Viết một `TourDef` trong `tours/index.ts`.
2. Gắn `data-tour` vào màn tương ứng.
3. Thêm câu tiếng Anh vào `i18n.en.ts`.
4. Nếu tour thuộc hành trình, thêm id của nó vào `FULL_JOURNEY.tourIds` đúng thứ tự nghiệp vụ.
5. Sửa phần test thứ tự hành trình trong `onboarding.test.ts`.
