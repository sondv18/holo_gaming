# 02 · Đặc tả nghiệp vụ và kỹ thuật — HOLO Gaming

Tiền lưu **số nguyên đồng**. Thời gian lưu **mili-giây UTC**; khung giờ của bảng giá, "ngày", giờ mở
cửa tính theo **múi giờ của quán** (cài đặt). Máy chủ luôn tự tính lại tiền, không tin số do giao diện
gửi lên. Test đặt tên theo mã quy tắc (`tests/*.test.ts`, `packages/shared/src/*.test.ts`).

---

## 1. Khu, cấu hình máy, máy
- Khu (`areas`): tên, thứ tự, **bảng giá riêng của khu** (`rate_plan_id`, có thể trống) — khu thường,
  khu VIP, phòng thi đấu. Cấu hình máy (`table_types`): tên (Phổ thông, Cao cấp…), mô tả cấu hình
  `spec` (CPU, card đồ họa, RAM, màn hình) + **bảng giá mặc định**.
- Máy (`dining_tables` — giữ tên bảng của khuôn): khu, cấu hình, tên, thứ tự, `active`, `locked` +
  `lock_reason` (máy lỗi, bảo trì), `needs_cleaning`.
- **BR-T11 Giá theo khu.** Bảng giá áp cho máy = bảng giá của khu nếu khu có, ngược lại bảng giá của cấu
  hình máy. Bảng giá được chụp vào đoạn chơi lúc bắt đầu đoạn (sửa giá không ảnh hưởng đoạn đang chạy).
- Trạng thái máy **suy ra**: có đoạn chơi đang chạy → *Đang chơi*; phiên mở đang tạm dừng → *Tạm dừng*;
  phiên mở đã dừng giờ → *Chờ thanh toán* (dừng vì hết số dư → *Hết tiền*); `needs_cleaning` → *Chờ dọn*;
  `locked` → *Tạm khóa* (hiện lý do); còn lại *Trống*.
- **BR-P06** Thanh toán xong (hoặc chuyển máy) máy cũ chuyển *Chờ dọn*; người có quyền `clean.confirm`
  xác nhận dọn xong thì máy về *Trống*. Máy chưa dọn / tạm khóa không mở được. Không khóa máy đang có
  khách (chuyển khách sang máy khác trước).

## 2. Bảng giá giờ (`rate_plans`)
| Trường | Ý nghĩa |
|---|---|
| `basePricePerHour` | Giá giờ thường (ngoài mọi khung) |
| `bands[]` | Khung giá: tên, ngày áp dụng (bit 0 = CN … bit 6 = T7), `startMin`–`endMin` (phút trong ngày, giờ địa phương), giá / giờ, cờ cao điểm |
| `roundingMinutes`, `roundingMode` | Làm tròn tổng thời gian theo bội số phút: `up` / `nearest` / `down` |
| `minMinutes` | Thời gian tính tối thiểu mỗi phiên |
| `graceMinutes` | Chơi dưới số phút này không tính tiền giờ (mở nhầm máy); 0 = tắt |
| `pausePolicy`, `maxPauseMinutes` | `none` không cho tạm dừng · `free` tự do · `limited` tối đa N phút / phiên |
| `amountRound` | Làm tròn tiền giờ của phiên tới bội số (ví dụ 1.000đ) |

- **BR-T02** Khung giá trong cùng một ngày không được chồng lấn; `startMin < endMin`; khung qua nửa
  đêm khai báo thành hai dòng. Bảng giá sai bị từ chối khi lưu.
- Sửa bảng giá **không** ảnh hưởng đoạn chơi đang chạy: mỗi đoạn chụp (snapshot) bảng giá lúc bắt đầu
  vào `play_segments.plan_json`. Mọi lần sửa ghi nhật ký giá trị trước / sau.

## 3. Phiên tính giờ (lõi khuôn nhóm tính giờ)
Dữ liệu: `dining_sessions` (phiên, `timer_state` running / paused / stopped, `client_key`, `member_id`),
`play_segments` (máy, `started_at`, `ended_at`, `end_reason` pause / move / stop, `plan_json`),
`play_pauses` (`started_at`, `ended_at`, lý do), `time_adjustments` (đoạn, trường, cũ, mới, lý do, người).

- **BR-T01 Chống mở trùng máy.** Chỉ mở được máy trống. Cơ sở dữ liệu có chỉ mục duy nhất: mỗi máy tối
  đa một đoạn đang chạy, mỗi phiên tối đa một đoạn đang chạy — hai máy bấm cùng lúc thì một bên nhận lỗi
  `TABLE_BUSY`. Gửi lại cùng `clientKey` (mất mạng, bấm hai lần) trả lại phiên đã mở, không mở phiên mới.
- **BR-T03 Tách đoạn giá.** Tiền giờ tính bằng cách cắt mỗi đoạn chơi thành các **lát**: cắt tại mép
  khung giá, tại **nửa đêm địa phương** (qua ngày áp khung của ngày mới, theo thứ trong tuần) và tại lúc
  **chuyển máy**. Mỗi lát một đơn giá. Hóa đơn gộp lát cùng máy + khung + đơn giá thành một dòng.
- **BR-T04 Làm tròn.** Làm tròn áp trên **tổng thời gian cả phiên** (không làm tròn từng lát, tránh cộng
  dồn tiền làm tròn), theo bảng giá của đoạn **cuối**. Phần chênh dồn vào lát cuối (giá lúc khách dừng
  chơi); bớt thì trừ ngược từ lát cuối. Tiền mỗi lát = giá giờ × thời gian / 1 giờ, làm tròn tới đồng;
  tổng làm tròn tới `amountRound`.
- **BR-T05 Tối thiểu và miễn phí.** Tổng < `graceMinutes` → 0đ. Ngược lại tổng < `minMinutes` → tính
  bằng `minMinutes`. Hóa đơn ghi rõ quy tắc đã áp.
- **BR-T06 Tạm dừng.** Đóng đoạn đang chạy (`end_reason = pause`), mở bản ghi tạm dừng. `none` → chặn
  (`PAUSE_NOT_ALLOWED`); `free` → không giới hạn; `limited` → mỗi phiên được tạm dừng tối đa
  `maxPauseMinutes`, phần vượt **tính tiền như đang chơi** (khi tiếp tục, đoạn mới bắt đầu từ
  `lúc tạm dừng + phần miễn phí còn lại`; trong lúc đang tạm dừng, phần vượt hiện như một đoạn ảo để tiền
  tạm tính đúng). Hết hạn mức thì không tạm dừng được nữa. Dừng giờ khi đang tạm dừng: tự tiếp tục rồi dừng.
- **BR-T07 Chuyển máy.** Đóng đoạn ở máy cũ (`end_reason = move`), mở đoạn mới ở máy mới với bảng giá của
  máy mới; máy cũ *Chờ dọn*. Giờ đã chơi ở máy cũ giữ giá cũ. Phải tiếp tục đồng hồ trước khi đổi.
  Làm tròn / tối thiểu vẫn tính trên **tổng** phiên.
- **BR-T08 Đồng hồ theo giờ máy chủ.** Mọi mốc do máy chủ ghi (`ctx.now()`), giao diện không gửi giờ.
  Sơ đồ máy và phiên trả `serverNow`; giao diện tính độ lệch đồng hồ máy khách và tự đếm giây từ mốc đã
  lưu, nên đồng hồ trên mọi máy như nhau dù máy khách sai giờ.
- **BR-T09 Khôi phục đồng hồ.** Không có bộ đếm trong bộ nhớ: thời gian chơi luôn = Σ(kết thúc hoặc
  bây giờ − bắt đầu) của các đoạn. Máy chủ khởi động lại / máy trạm mất mạng: đồng hồ tiếp tục đúng.
  Giao diện báo mất kết nối, thao tác gửi lại an toàn nhờ `clientKey`.
- **BR-T10 Chỉnh giờ.** Cần quyền `time.adjust` và lý do (≥ 3 ký tự). Chỉnh giờ bắt đầu / kết thúc của
  một đoạn; không vượt quá hiện tại, không chồng đoạn trước / sau, không chỉnh giờ kết thúc của đoạn
  đang chạy. Lưu `time_adjustments` (cũ, mới, người, lý do) và nhật ký thao tác.
- Dừng giờ (`stop`) là thao tác lặp lại an toàn (gọi hai lần không lỗi). *Chơi tiếp* mở đoạn mới.

## 4. Gọi đồ & quầy
- Món (`menu_items`): nhóm, giá, đơn vị, trạm, `kind` = `drink` / `food` / `rental` (thuê tay cầm, tai nghe…) /
  `other`, `no_prep` (bia, nước chai, đồ cho thuê không cần pha chế), còn / hết.
- Mỗi đợt gọi chọn **trừ số dư** (`pay_mode = wallet`, chỉ trong phiên trừ số dư) hoặc **trả tiền khi
  thanh toán** (`cash`); dòng món giữ `pay_mode` (BR-W08).
- **BR-O01** Gọi đồ thêm một **đợt** (`order_rounds`) có `clientKey` chống gửi trùng; chỉ phần mới gửi
  xuống quầy. Giá chốt lúc gọi.
- **BR-O02** Mỗi dòng theo dõi số lượng theo trạng thái `qty` / `done_qty` / `served_qty` / `void_qty`.
  Giảm số lượng / hủy phần chưa làm cần `order.edit`; hủy phần đã làm cần `order.void` + lý do (hao hụt).
- **KDS-04/05/07** (giữ từ HOLO Eat) Quầy đánh dấu làm xong từng phần; nhân viên xác nhận đã mang ra.

## 5. Tiền
- **BR-M01** Bill = tiền giờ (BR-T03..T07) + tiền đồ − ưu đãi hội viên − giảm giá − cọc. Thanh toán khi
  đồng hồ còn chạy thì máy chủ tự dừng giờ và tính theo giờ máy chủ.
- **BR-M02 Cọc.** Thu cọc trong phiên (cần ca thu ngân, BR-C01), mỗi lần một bản ghi `payments` kind
  `deposit`. Khi thanh toán cọc được trừ vào bill; cọc lớn hơn tiền phải trả thì **hoàn phần thừa bằng
  tiền mặt** (bản ghi `refund`).
- **BR-M03 Giảm giá.** Giảm giá tay cần quyền `order.price` và **lý do**; lưu nhật ký.
- **BR-M04 Chia tiền nhóm.** Một hóa đơn nhiều dòng thanh toán, mỗi dòng có người trả, hình thức
  (tiền mặt / chuyển khoản / QR / thẻ), số tiền. Tổng phải ≥ số còn phải thu; tiền mặt thừa là tiền thối.
- **BR-M05 Hóa đơn bất biến.** Thanh toán chốt hóa đơn (`invoices`, ảnh chụp `bill_json`); về sau đổi
  bảng giá, giá món hay thời gian trôi không làm đổi hóa đơn.
- **BR-M06 Chống thu hai lần.** Thanh toán mang `clientKey`; gửi lại trả về hóa đơn cũ.
- **BR-M07 Hội viên.** Hội viên có % giảm tiền giờ và % giảm tiền đồ, áp tự động khi phiên có gắn hội
  viên; tìm theo tên / số điện thoại / mã thẻ.
- Sau thanh toán phiên đóng, máy *Chờ dọn* (BR-P06).

## 5b. Tài khoản hội viên có số dư (riêng HOLO Gaming, `apps/server/src/app/wallet.ts`)
Dữ liệu: `members.balance` (số dư chính — tiền khách nạp, hoàn được) và `members.bonus_balance` (số dư
khuyến mãi — tặng khi nạp / bù giờ, không hoàn), cả hai có **CHECK >= 0** ở tầng dữ liệu; sổ giao dịch
`wallet_txns` (kind `topup` / `spend` / `refund` / `adjust` / `comp`, thay đổi số dư chính `amount`,
thay đổi khuyến mãi `bonus`, số dư sau, tiền thật vào / ra quầy `cash_amount` theo `method`, ca, phiên,
hóa đơn, ghi chú, người, lúc, `client_key` duy nhất); khuyến mãi nạp `topup_promos`.

- **BR-W01 Nạp tiền.** Quyền `wallet.topup`; cần ca thu ngân (BR-C01); tiền thật vào ca theo hình thức.
  Gửi lại cùng `clientKey` không nạp trùng.
- **BR-W02 Khuyến mãi nạp.** Mỗi lần nạp áp **một** chương trình: chương trình đang bật có mức nạp tối
  thiểu cao nhất mà số nạp đạt tới; tặng = tặng cố định + ⌊số nạp × % / 100⌋, cộng vào số dư khuyến mãi.
  Không cộng dồn nhiều chương trình. Chương trình phải có % hoặc số tặng > 0. Quyền `promo.manage`.
- **BR-W03 Chặn âm.** Số dư không bao giờ âm (CHECK + kiểm tra nghiệp vụ, lỗi `INSUFFICIENT_BALANCE`).
  Mở máy trừ số dư cần số dư đủ cho **thời gian tính tối thiểu** của bảng giá (ít nhất 1 phút); chơi
  tiếp / tiếp tục / chuyển máy cần đủ ít nhất 1 phút. Mỗi hội viên tối đa **một phiên trừ số dư đang
  mở** (chỉ mục duy nhất, lỗi `WALLET_IN_USE`). Phiên trừ số dư không đổi hội viên được.
- **BR-W04 Trừ dần theo giờ chơi, cảnh báo, tự dừng khi hết tiền.** Phần trừ số dư của phiên tại thời
  điểm t = tiền giờ(t) − ưu đãi giờ hội viên + món trừ số dư − ưu đãi đồ. Còn lại = số dư chính +
  khuyến mãi − phần trừ. Tiền giờ không giảm theo thời gian nên **mốc hết tiền** = thời điểm nhỏ nhất
  mà phần trừ vượt số dư (tìm nhị phân trên hàm tính tiền, độ chính xác 1 ms). Giao diện hiện số dư còn
  lại và "chơi được thêm"; còn dưới `walletWarnMinutes` (cài đặt, mặc định 10) → cảnh báo đỏ. Khi vượt,
  máy chủ **dừng giờ tại mốc ngay trước khi vượt** (không phải lúc phát hiện), `stop_reason = funds`,
  ghi nhật ký `wallet.exhausted`. Kiểm tra chạy: mỗi 15 giây, trước khi trả sơ đồ máy / phiên / hóa đơn
  tạm tính và trước mọi thao tác trên phiên — nên máy chủ tắt hay mất mạng lâu vẫn không tính quá số dư.
  Nạp thêm rồi *Chơi tiếp* mở đoạn mới. (Khóa máy trạm thật khi hết tiền cần agent — giai đoạn 3.)
- **BR-W05 Hoàn số dư.** Quyền `wallet.refund`, lý do ≥ 3 ký tự, cần ca; chỉ hoàn **số dư chính**
  (khuyến mãi không hoàn); không hoàn khi hội viên đang có phiên trừ số dư mở. Tiền chi ra trừ vào ca.
- **BR-W06 Điều chỉnh số dư.** Quyền `wallet.adjust`, lý do; không kèm tiền thật; không được làm âm;
  nhật ký lưu số dư trước, số điều chỉnh, lý do.
- **BR-W07 Thanh toán phiên trừ số dư.** Phần trừ số dư (BR-W04) được trừ khỏi ví, tối đa bằng số dư
  hiện có; **khuyến mãi trước, số dư chính sau**; phần thiếu (nếu có) và món trả tiền thu như khách
  lẻ. Hóa đơn ghi `wallet_amount`; sổ ví ghi giao dịch `spend` liên kết hóa đơn. Giảm giá tay chỉ trên
  phần thu tiền.
- **BR-W08 Món trừ số dư.** Chỉ phiên trừ số dư; đợt gọi bị từ chối nếu sau khi cộng đợt đó phần trừ
  vượt số dư (thời gian còn chơi được giảm tương ứng). Món trả tiền thu khi thanh toán.
- **BR-W09 Máy lỗi & bù giờ.** Chuyển máy giữ phiên (BR-T07), khóa máy lỗi kèm lý do. Bù giờ (quyền
  `time.adjust`, lý do): số phút × giá giờ hiện hành của máy (không làm tròn, không tối thiểu) cộng vào
  **số dư khuyến mãi** (kind `comp`). Khách lẻ: dùng Chỉnh giờ (BR-T10).
- **BR-W10 Đối soát.** Nạp / hoàn số dư là tiền thật qua quầy: cộng vào `byMethod` và tiền mặt phải có
  của ca; ca hiện riêng tổng nạp, tổng hoàn. Doanh thu ghi nhận khi thanh toán (phần trừ số dư nằm
  trong tổng hóa đơn), không ghi nhận lúc nạp.

## 6. Ca thu ngân
- **BR-C01** Khi bật *Bắt buộc mở ca* (mặc định), chưa mở ca thì không thu cọc / thanh toán được
  (`NO_SHIFT`). Mỗi người tối đa một ca mở.
- **BR-C02 Đối soát cuối ca.** Tiền mặt phải có = tiền đầu ca + Σ tiền mặt của ca (cọc, thu, trừ tiền
  thối / hoàn). Đóng ca nhập tiền đếm được → chênh lệch; lưu ghi chú. Ca ghi số hóa đơn, tiền theo hình
  thức. `shift.all` xem và đóng ca của người khác.

## 7. Kiểm soát chung
- **BR-K01 Nhật ký thao tác.** Ai, lúc nào, thao tác, đối tượng, giá trị cũ / mới, lý do — cho sửa bảng
  giá, chỉnh giờ, hủy món, giảm giá, điều chỉnh hóa đơn, đóng ca, chuyển máy… Màn *Nhật ký* lọc theo từ
  khóa, thời gian.
- **BR-K02 Phân quyền** theo vai trò (mục 9); giao diện ẩn theo quyền, máy chủ luôn kiểm lại.
- **BR-K03 Chứng từ điều chỉnh.** Hóa đơn đã chốt không sửa / xóa. Muốn hoàn hay thu thêm thì lập chứng
  từ điều chỉnh (`invoices.kind = adjust`, mã `DC…`, `ref_invoice_id`) — cần quyền `invoice.adjust`, lý
  do, không hoàn quá tổng hóa đơn; tạo bản ghi `payments` âm / dương trong ca hiện tại.
- **BR-K04 Chống gửi trùng.** Mọi thao tác tạo dữ liệu (mở máy, gọi đồ, cọc, thanh toán, điều chỉnh)
  mang `clientKey` giữ nguyên tới khi thành công (`useStableKey`); máy chủ có ràng buộc duy nhất.
- Tìm kiếm & lọc hóa đơn theo ngày / mã / máy / hội viên; xuất Excel báo cáo; sao lưu tự động hằng
  ngày + sao lưu ngay.

## 8. Báo cáo
- **BR-R01 Công suất máy** = giờ chơi / (số giờ mở cửa × số máy) trong kỳ, theo từng máy và tổng.
  Giờ mở / đóng cửa ở cài đặt (đóng < mở nghĩa là qua đêm).
- **BR-R02 Giờ chơi** theo khung giờ trong ngày và theo cấu hình máy.
- **BR-R03 Doanh thu** tách tiền giờ / tiền đồ / giảm giá / điều chỉnh, theo ngày; món bán chạy.
- **BR-R04 Ca thu ngân** trong kỳ; xuất Excel nhiều trang tính.
- **BR-R05 Tài khoản hội viên** trong kỳ: nạp, tặng khuyến mãi, trừ khi chơi, hoàn, bù giờ, điều chỉnh;
  **số dư hội viên đang giữ** (nghĩa vụ phải phục vụ) tại lúc xem; doanh thu phần trừ số dư.
- **BR-R06 Khách quen:** hội viên theo số lượt chơi, giờ chơi, tiền chi, tiền nạp trong kỳ (top 50).
- Sổ giao dịch số dư lọc theo hội viên / loại / ngày, xuất CSV mở bằng Excel.

## 9. Phân quyền
| Quyền | Chủ | Quản lý | Thu ngân | Phục vụ | Quầy |
|---|---|---|---|---|---|
| Sơ đồ máy, mở / dừng / chuyển máy (`table.*`) | ✓ | ✓ | ✓ | ✓ | |
| Tạm dừng (`time.pause`) | ✓ | ✓ | ✓ | ✓ | |
| Chỉnh giờ, bù giờ máy lỗi (`time.adjust`) | ✓ | ✓ | | | |
| Gọi đồ, sửa (`order.create/edit`) | ✓ | ✓ | ✓ | ✓ | |
| Hủy món đã làm (`order.void`) | ✓ | ✓ | | | |
| Giảm giá (`order.price`) | ✓ | ✓ | ✓ | | |
| Màn quầy (`bar.*`) | ✓ | ✓ | | | ✓ |
| Xác nhận mang ra (`serve.confirm`) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Thu cọc, thanh toán (`payment.process`) | ✓ | ✓ | ✓ | | |
| Điều chỉnh hóa đơn (`invoice.adjust`) | ✓ | ✓ | | | |
| Ca của mình / mọi ca (`shift.own/all`) | ✓/✓ | ✓/✓ | ✓/ | | |
| Dọn máy (`clean.confirm`) | ✓ | ✓ | ✓ | ✓ | |
| Hội viên, xem sổ số dư (`member.manage`) | ✓ | ✓ | ✓ | | |
| Nạp tiền (`wallet.topup`) | ✓ | ✓ | ✓ | | |
| Hoàn số dư (`wallet.refund`), điều chỉnh số dư (`wallet.adjust`) | ✓ | ✓ | | | |
| Khuyến mãi nạp (`promo.manage`) | ✓ | ✓ | | | |
| Báo cáo, nhật ký (`report.view`, `audit.view`) | ✓ | ✓ | | | |
| Thực đơn, máy & bảng giá (`menu/venue.manage`) | ✓ | ✓ | | | |
| Sao lưu, cài đặt, tài khoản | ✓ | | | | |

## 10. Dữ liệu (migration `apps/server/src/db/migrations.ts`)
`0001_init` (tài khoản, phiên đăng nhập, cài đặt, nhật ký) · `0002_venue` (areas, rate_plans,
table_types, dining_tables) · `0003_menu` (menu_categories, menu_items.kind, members) · `0004_sessions`
(dining_sessions, session_tables, play_segments, play_pauses, time_adjustments, order_rounds,
order_items, kitchen_item_events) · `0005_money` (shifts, invoices, payments). Migration đã phát hành
chỉ thêm mới, không sửa. · `0006_gaming_wallet` (giá theo khu, spec, lý do khóa, số dư hội viên, phiên trừ số dư, pay_mode,
wallet_amount, topup_promos, wallet_txns).
